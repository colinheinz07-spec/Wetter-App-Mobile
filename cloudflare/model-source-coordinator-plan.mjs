// Phase-1 guard only. No schedules, network requests or workflow dispatches.
// The existing data coordinator serializes workflow_dispatch runs in one
// GitHub concurrency group; these pure decisions must be integrated and tested
// against the real Worker/history adapters before any production activation.
export const DATA_REPO='colinheinz07-spec/Wetter-App';
export const DATA_WORKFLOW='model-hourly.yml';
export const EPS_REPO='colinheinz07-spec/Wetter-App-Mobile';
export const EPS_WORKFLOW='mobile-eps.yml';
const HOUR=3600000,TICK=300000,MAX_DELAY=90000;
const active=new Set(['queued','in_progress','waiting','pending','requested']);
const terminal=new Set(['completed']);
const hash=/^[a-f0-9]{64}$/;
const decision=(state,extra={})=>({state,...extra});
const time=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?Date.parse(x):null;
const slotTime=(x,step)=>Number.isSafeInteger(x)&&x>=0&&x%step===0;
const canonical=x=>typeof x==='string'&&time(x)!==null&&new Date(time(x)).toISOString()===x;
const title=/^WetterNah model control (hourly|source_probe) (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)$/;
export function modelControlRun(run){
 if(!run||typeof run!=='object'||!Number.isSafeInteger(run.id)||run.id<=0||!active.has(run.status)&&!terminal.has(run.status)||time(run.created_at)===null)return null;
 if(run.event==='pull_request')return {kind:'qa',id:run.id,status:run.status};
 if(run.event!=='workflow_dispatch'||run.head_branch!=='main'||run.repository?.full_name!==DATA_REPO||run.head_repository?.full_name!==DATA_REPO)return null;
 const match=title.exec(run.display_title||'');
 if(!match||!canonical(match[2])||run.name&&run.name!==run.display_title&&run.name!=='WetterNah central hourly forecast control')return null;
 const slot=time(match[2]),mode=match[1];
 // Titles are identity evidence, not proof of completion or dispatch.
 if(!slotTime(slot,mode==='hourly'?HOUR:TICK)||mode==='source_probe'&&(slot%HOUR===0||time(run.created_at)-slot>=MAX_DELAY)||time(run.created_at)<slot)return null;
 return {kind:mode,id:run.id,status:run.status,conclusion:run.conclusion??null,slot};
}
function classify(history){
 if(!Array.isArray(history)||history.length>100||new Set(history.map(r=>r?.id)).size!==history.length)return null;
 const known=[];
 for(const raw of history){
  const row=modelControlRun(raw);
  if(!row){
   // An unknown completed run does not reserve the current source lane. An
   // unknown potentially active run must block; cannot infer from its age.
   if(raw?.status!=='completed')return null;
   continue;
  }
  if(row.kind!=='qa')known.push(row);
 }
 // The caller must attest it queried the correctly scoped workflow/branch.
 // A serial group can have at most one running and one pending run.
 const busy=known.filter(r=>active.has(r.status));
 if(busy.length>2||busy.filter(r=>r.status==='in_progress').length>1)return null;
 return {known,busy};
}
function common({slot,now,quota,history,historyScopeVerified,claimedThrough,ambiguousUntil},step,maxDelay){
 if(!slotTime(slot,step)||!Number.isSafeInteger(now)||now<slot||now-slot>=maxDelay)return decision('invalid_or_expired_slot');
 if(!Number.isSafeInteger(quota)||quota<=100)return decision('quota_unavailable');
 if(historyScopeVerified!==true)return decision('history_unknown');
 if(claimedThrough!==null&&(!Number.isSafeInteger(claimedThrough)||claimedThrough<0))return decision('claim_state_unknown');
 if(ambiguousUntil!==null&&(!Number.isSafeInteger(ambiguousUntil)||ambiguousUntil<0))return decision('ambiguity_state_unknown');
 if(ambiguousUntil!==null&&ambiguousUntil>now)return decision('ambiguous_post_backoff');
 if(claimedThrough!==null&&claimedThrough>=slot)return decision('already_claimed');
 const parsed=classify(history);
 return parsed?{parsed}:decision('history_unknown');
}
export function sourceTickPlan(args){
 const checked=common(args,TICK,MAX_DELAY);
 if(checked.state)return checked;
 const {slot}=args;
 if(slot%HOUR===0)return decision('hourly_owns_top_of_hour');
 const {known,busy}=checked.parsed,hour=Math.floor(slot/HOUR)*HOUR;
 if(busy.some(r=>r.kind==='hourly'))return decision('mandatory_hourly_pending_or_running');
 if(known.some(r=>r.kind==='source_probe'&&r.slot===slot))return decision('source_slot_already_started');
 if(busy.length)return decision('source_already_pending_or_running');
 // A successful mandatory run for this hour in the SAME serial group is
 // essential. It rules out a hidden older pending/running hour in that
 // group even when recent history is paginated. Do not send a source POST
 // that could replace a pending mandatory hour.
 const current=known.filter(r=>r.kind==='hourly'&&r.slot===hour);
 if(current.length!==1||current[0].status!=='completed'||current[0].conclusion!=='success')return decision('hourly_completion_not_proven');
 return decision('candidate_source_dispatch',{key:'central-source/'+DATA_REPO+'/'+DATA_WORKFLOW,slot,mode:'source_probe',requiresAtomicClaimAndSecondHistoryRead:true});
}
export function hourlyPriorityPlan(args){
 const checked=common(args,HOUR,HOUR);
 if(checked.state)return checked;
 const {slot}=args,{known,busy}=checked.parsed;
 if(known.some(r=>r.kind==='hourly'&&r.slot===slot))return decision('hourly_slot_already_started');
 if(busy.some(r=>r.kind==='hourly'))return decision('older_hourly_pending_or_running');
 if(busy.some(r=>r.kind!=='source_probe'||r.slot>=slot))return decision('history_unknown');
 // Recognized source mode cannot replace the hour. The next source slot is
 // denied until this mandatory hour is terminal success; the same group
 // serializes the coordinator and the source runner must enforce expiry.
 return decision(busy.length?'candidate_hourly_enqueue_behind_older_source':'candidate_hourly_dispatch',{key:'central-hourly/'+DATA_REPO+'/'+DATA_WORKFLOW,slot,mode:'hourly',requiresAtomicClaimAndSecondHistoryRead:true});
}
// Re-evaluate the *same* planning function after successful atomic D1
// reservation. This never repeats POST after uncertain transport: the caller
// keeps the slot reserved and records a bounded ambiguity backoff. The
// second read is a new history proof, not permission to claim twice.
// Ambiguity is mode/key-scoped; a source ambiguity must never block hourly.
export function afterClaimPlan(first,secondArgs,claim){
 if(claim!==true)return decision(claim===false?'already_claimed':'claim_unavailable');
 if(!first||!first.state?.startsWith('candidate_')||first.slot!==secondArgs.slot||secondArgs.claimedThrough!==first.slot)return decision('claim_context_mismatch');
 const recheck=(first.mode==='hourly'?hourlyPriorityPlan:sourceTickPlan)({...secondArgs,claimedThrough:null});
 if(!recheck.state?.startsWith('candidate_')||recheck.key!==first.key||recheck.mode!==first.mode)return decision('second_read_blocked',{reason:recheck.state});
 return decision('one_post_authorized',{key:first.key,slot:first.slot,mode:first.mode,neverRetrySameSlot:true});
}
export function epsManifestDecision({slot,now,httpStatus,manifest,metadataBytes}){
 if(!slotTime(slot,TICK)||!Number.isSafeInteger(now)||now<slot||now-slot>=MAX_DELAY)return decision('invalid_or_expired_slot');
 const latest=Math.floor(slot/(3*HOUR))*3*HOUR,meta=manifest;
 if(httpStatus===404)return decision('candidate_eps_full_inventory',{publication:'missing',provider:'not_checked',latest,existingWorkflowMustCheckAll42:true});
 if(httpStatus!==200)return decision('eps_manifest_unknown',{provider:'not_checked',latest});
 if(!Number.isSafeInteger(metadataBytes)||metadataBytes<1||metadataBytes>4096)return decision('eps_manifest_invalid',{provider:'not_checked',latest});
 const run=time(meta?.run);
 if(meta?.schema!==1||meta?.model!=='ICON-D2-EPS'||meta?.quantity!=='T_2M'||meta?.product!=='uncalibrated-member-frequencies'||!slotTime(run,3*HOUR)||typeof meta.run!=='string'||!/(Z|\+00:00)$/.test(meta.run)||run>latest||!Array.isArray(meta.members)||meta.members.length!==20||meta.members.some((m,i)=>m!==i+1)||!Array.isArray(meta.frames)||meta.frames.length!==2)return decision('eps_manifest_invalid',{provider:'not_checked',latest});
 for(let i=0;i<2;i++){
  const f=meta.frames[i],lead=[6,12][i];
  if(f?.lead!==lead||time(f.valid)!==run+lead*HOUR||!Array.isArray(f.memberSha256)||f.memberSha256.length!==20||new Set(f.memberSha256).size!==20||f.memberSha256.some(h=>typeof h!=='string'||!hash.test(h))||!Number.isSafeInteger(f.validCells)||f.validCells<1||f.validCells>551*451)return decision('eps_manifest_invalid',{provider:'not_checked',latest});
 }
 const p=meta.packet;
 if(p?.path!=='temperature.json.gz'||!Number.isSafeInteger(p.size)||p.size<1||p.size>220000||typeof p.sha256!=='string'||!hash.test(p.sha256))return decision('eps_manifest_invalid',{provider:'not_checked',latest});
 if(run===latest)return decision('cadence_manifest_current',{run,latest,provider:'not_checked',meaning:'published metadata already covers current three-hour model cycle; not a new provider check'});
 return decision('candidate_eps_full_inventory',{publication:'behind',run,latest,provider:'not_checked',existingWorkflowMustCheckAll42:true});
}
