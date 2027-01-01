// Separate five-minute trigger on the existing model Worker. It does not
// mutate model source probes, publication fields or the imagery producer.
const MIN=60_000,TICK=5*MIN,OFFSET=MIN,MAX_TRIGGER_OFFSET=MIN;
const active=new Set(['queued','in_progress','waiting','pending','requested']);
export const IMAGERY_CRON='1-56/5 * * * *';
const TARGET={repo:'colinheinz07-spec/Wetter-App',workflow:'live-imagery.yml'};
const KEY='central-imagery/'+TARGET.repo+'/'+TARGET.workflow;
export function scheduledImagerySlot(controller,now){
 const time=controller?.scheduledTime;
 if(controller?.cron!==IMAGERY_CRON||!Number.isSafeInteger(time)||time<OFFSET||!Number.isSafeInteger(now)||time>now)return null;
 const slot=Math.floor((time-OFFSET)/TICK)*TICK+OFFSET;
 return time-slot<MAX_TRIGGER_OFFSET&&now-slot<TICK?slot:null;
}
export async function imageryForSlot({slot,now,enabled,github,reserve,clock=()=>now,log=()=>{}}){
 const emit=state=>{const r={target:TARGET.repo+'/'+TARGET.workflow,state,slot:Number.isSafeInteger(slot)?new Date(slot).toISOString():null};log(r);return r;};
 if(!enabled)return emit('disabled');
 const valid=at=>Number.isSafeInteger(slot)&&slot>=OFFSET&&(slot-OFFSET)%TICK===0&&Number.isSafeInteger(at)&&at>=slot&&at-slot<TICK;
 if(!valid(now)||!valid(clock()))return emit('invalid_or_expired_slot');
 const history=async()=>{
  const r=await github(TARGET,'GET');
  if(!Array.isArray(r?.workflow_runs)||r.workflow_runs.some(x=>!Number.isSafeInteger(x?.id)||typeof x.event!=='string'||(!active.has(x.status)&&x.status!=='completed')||!Number.isFinite(Date.parse(x.created_at))))throw Error('invalid history');
  if(r.workflow_runs.some(x=>x.event!=='pull_request'&&active.has(x.status)))return 'already_running';
  if(r.workflow_runs.some(x=>x.event!=='pull_request'&&Date.parse(x.created_at)>=slot))return 'already_started';
  return null;
 };
 try{
  let block=await history();if(block)return emit(block);
  if(!valid(clock()))return emit('expired_before_claim');
  const claimed=await reserve(KEY,slot);
  if(claimed!==true)return emit(claimed===false?'already_claimed':'lock_unavailable');
  block=await history();if(block)return emit(block);
  if(!valid(clock()))return emit('expired_before_dispatch');
  // One POST per persistent slot, even if an error leaves its outcome unknown.
  // Existing publisher validates true observation time and does not commit unchanged data.
  await github(TARGET,'POST',{});return emit('dispatch_sent_not_publication');
 }catch{return emit('failed_or_unknown');}
}
