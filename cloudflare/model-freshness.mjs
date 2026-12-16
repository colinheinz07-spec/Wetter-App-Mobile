// Independent backstop for model workflows whose GitHub schedule did not start.
// The input observations below describe published runs, not Actions success.
const RAW='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App/';
const MIN=60_000, HOUR=60*MIN;
// The Data repo runs only the two native 0.1° IFS jobs at these slots.
const NATIVE_IFS_LONG={name:'native-maps.yml',hours:[4,10,16,22],minute:17,scheduleLane:'ifs-long',supplemental:true};
// EPS is produced in the mobile repository. Audit the primary schedule only:
// a late primary and a scheduled fallback cannot be identified by timestamp alone.
const EPS_PRIMARY={name:'mobile-eps.yml',hours:[1,7,13,19],minute:21,
 scheduleLane:'eps-primary-window',supplemental:true,repository:'mobile'};

const NATIVE_IFS_PATHS={
 'generated-native-ifs/index.json':'global-map',
 'generated-native-ifs/point-index.json':'global-points',
 'generated-native-ifs-de/index.json':'germany-map'
};
const TICK=5*MIN;
const ICON_HOURS=[2,5,8,11,14,17,20,23];
const point=(model,maxHours)=>({model,path:`generated-points-${model}/point-index.json`,maxHours,minLeadHours:27});
const hourly=(model,maxHours)=>({model,path:`main/data/${model}-hourly.meta.json`,maxHours,minLeadHours:27,compact:true});
const compact=(model,maxHours,minLeadHours=240)=>({model,path:`main/data/${model}.meta.json`,maxHours,minLeadHours,compact:true});
const observe=(source)=>({...source,observeOnly:true});
const identities={'ifs-short':'IFS','aifs-ens-control':'AIFS-ENS Control'};
const native=(model,maxHours,minLeadHours,area='-de',file='index.json')=>({model,path:`generated-native-${model}${area}/${file}`,maxHours,minLeadHours});
const activeStatuses=new Set(['queued','in_progress','waiting','pending','requested']);
export const MODEL_WORKFLOWS=[
 {name:'icon-hourly.yml',hours:ICON_HOURS,minute:15,sources:[hourly('icon-d2',7),hourly('icon-eu',10)]},
 {name:'native-points.yml',hours:ICON_HOURS,minute:35,sources:[point('icon-d2',7),point('icon-eu',10)]},
 {name:'ifs-data.yml',hours:[0,6,12,18],minute:45,sources:[compact('ifs',19),observe(compact('ifs-short',13,90)),
  observe(compact('aifs',19,360)),observe(compact('aifs-ens-control',19,360))]},
 {name:'gfs-data.yml',hours:[4,10,16,22],minute:5,sources:[compact('gfs',16)]},
 // Production triggers currently use separate workflow-concurrency groups.
 // Observe this wide matrix but do not add a competing recovery event.
 {name:'native-maps.yml',hours:[1,7,13,19],minute:25,monitorOnly:true,scheduleLane:'other-native-products',sources:[
  native('icon-d2',10,48),native('icon-eu',12,120),native('ifs',19,360),native('gfs',16,384),
  native('ifs',19,240,''),native('gfs',16,240,''),
  native('ifs',19,240,'','point-index.json'),native('gfs',16,240,'','point-index.json'),
  native('icon-d2',10,48,''),native('icon-eu',12,120,''),
  native('ifs-short',13,90),native('ifs-short',13,90,''),native('ifs-short',13,90,'','point-index.json'),
  native('aifs',19,360,''),native('aifs',19,360,'','point-index.json'),
  native('aifs-ens-control',19,360,''),native('aifs-ens-control',19,360,'','point-index.json')
 ]},
];
const timeout=()=>AbortSignal.timeout(8000);
export async function inspectModelProduct(source,now=Date.now(),fetcher=fetch){
 try {
  const response=await fetcher(RAW+source.path+'?qa-model-run='+Math.floor(now/(5*MIN)),{cache:'no-store',signal:timeout()});
  if(!response.ok)return {...source,state:'unavailable',reason:'HTTP '+response.status};
  const d=await response.json(),run=Date.parse(d?.run),built=Date.parse(d?.generated);
  if(!Number.isFinite(run)||!Number.isFinite(built)||run>now||built>now+5*MIN||built<run)
   return {...source,state:'unavailable',reason:'invalid release timestamps'};
  if(d?.model!==(identities[source.model]??source.model.toUpperCase()))return {...source,state:'unavailable',reason:'unexpected model identity'};
  const hours=d?.hours,lead=source.compact ? d?.maxHour :
   Array.isArray(hours)&&hours.length>1&&hours[0]===0&&hours.every((h,i)=>Number.isInteger(h)&&(!i||h>hours[i-1])) ?
    hours.at(-1) : null;
  if(!Number.isInteger(lead)||lead<source.minLeadHours)
   return {...source,state:'unavailable',reason:'missing or insufficient forecast horizon'};
  const ageMinutes=Math.round((now-run)/MIN);
  return {...source,state:now-run>source.maxHours*HOUR?'stale':'fresh',run:new Date(run).toISOString(),
   built:new Date(built).toISOString(),ageMinutes,maxLeadHours:lead};
 } catch {return {...source,state:'unavailable',reason:'manifest could not be read'};}
}
export async function modelFreshness(now=Date.now(),fetcher=fetch){
 return Promise.all(MODEL_WORKFLOWS.map(async x=>({workflow:x.name,products:await Promise.all(x.sources.map(s=>inspectModelProduct(s,now,fetcher)))})));
}
// Account only for cycles whose primary start is due. 04:17/16:17 retry
// the previous 12Z/same-day 00Z cycle, never invent a newer expected run.
export function nativeIfsLongHealth(workflows,now){
 const cycle=new Date(now);
 if(!Number.isFinite(cycle.getTime()))return null;
 const hour=cycle.getUTCHours(),minute=cycle.getUTCMinutes();
 if(hour>22||(hour===22&&minute>=17))cycle.setUTCHours(12,0,0,0);
 else if(hour>10||(hour===10&&minute>=17))cycle.setUTCHours(0,0,0,0);
 else cycle.setUTCHours(-12,0,0,0);
 const target=cycle.getTime(),published=workflows.find(w=>w.workflow===NATIVE_IFS_LONG.name)?.products??[];
 const products=Object.entries(NATIVE_IFS_PATHS).map(([path,product])=>{
  const checked=published.find(p=>p.path===path),run=Date.parse(checked?.run);
  return {product,path,publishedRun:checked?.run??null,
   state:!Number.isFinite(run)||checked.state==='unavailable'?'unavailable':
    run<target?'behind_expected_cycle':checked.state==='stale'?'stale':'current',
   maxLeadHours:checked?.maxLeadHours??null};
 });
 return {dispatch:'monitor_only',expectedRun:cycle.toISOString(),
  sourceReadiness:'not_probed',products};
}
// GitHub has 30 minutes to start the intended schedule. Use the scheduled
// tick rather than arrival wall time so a delayed cron event keeps its slot.
export function recoverySlot(workflow,scheduledMs){
 if(!Number.isFinite(scheduledMs))return null;
 const expected=Math.floor(scheduledMs/MIN)*MIN-30*MIN,t=new Date(expected);
 return t.getUTCMinutes()===workflow.minute&&workflow.hours.includes(t.getUTCHours())?expected:null;
}
// Diagnose starts independently of publication. The audit is read-only and
// runs only at due times, even when automatic recovery is switched off.
const timelyTick=(scheduledMs,now)=>Number.isFinite(scheduledMs)&&Number.isFinite(now)&&
 now>=scheduledMs&&now-scheduledMs<5*MIN;
export async function auditModelStarts({scheduledMs,now,status}){
 if(!timelyTick(scheduledMs,now))return [];
 const due=MODEL_WORKFLOWS.flatMap(w=>{
  const slot=recoverySlot(w,scheduledMs);
  return slot!==null?[{w,slot}]:[];
 });
 // The :17 schedule has until :47 to start. Audit at the first actual
 // five-minute Worker tick, :50, but keep the evidence cutoff at :47.
 for(const w of [NATIVE_IFS_LONG,EPS_PRIMARY]){
  const delay=Math.ceil((w.minute*MIN+30*MIN)/TICK)*TICK-w.minute*MIN;
  const slot=scheduledMs-delay,t=new Date(slot);
  if(slot%MIN===0&&t.getUTCMinutes()===w.minute&&w.hours.includes(t.getUTCHours()))
   due.push({w,slot});
 }
 return Promise.all(due.map(async ({w,slot})=>{
  const row={workflow:w.name,expectedAt:new Date(slot).toISOString(),
   deadlineAt:new Date(slot+30*MIN).toISOString(),
   ...(w.scheduleLane?{expectedLane:w.scheduleLane,evidence:'event_and_start_window_only'}:{}),
   ...(w.repository?{repository:w.repository}:{})};
  try {
   const runs=w.supplemental?await status(w.name,{supplemental:true,...(w.repository?{repository:w.repository}:{})}):await status(w.name);
   if(!Array.isArray(runs)||runs.some(r=>!r||!Number.isFinite(Date.parse(r.created_at))||
      Date.parse(r.created_at)>now||typeof r.event!=='string'))return {...row,result:'unknown_run_history'};
   const inSlot=runs.filter(r=>Date.parse(r.created_at)>=slot&&Date.parse(r.created_at)<=slot+30*MIN);
   const scheduled=inSlot.filter(r=>r.event==='schedule'), alternate=inSlot.filter(r=>r.event!=='schedule');
   const started=scheduled[0]??alternate[0];
   if(started)return {...row,result:scheduled.length>1?'multiple_scheduled_starts':
    scheduled.length?'scheduled_started':'other_trigger_in_window',
    scheduledStarts:scheduled.length,otherStarts:alternate.length,firstTrigger:started.event,
    firstStartedAt:started.created_at};
   if(runs.length>=15&&!runs.some(r=>Date.parse(r.created_at)<slot))return {...row,result:'unknown_truncated_history'};
   return {...row,result:'no_start_within_30_min'};
  } catch {return {...row,result:'history_unavailable'};}
 }));
}
// The trial is a separate, explicit default-deny mode for one scheduled occurrence.
// Any partially set, malformed or conflicting opt-in disables recovery; it never
// falls through to the global flag. No HTTP request can create a trial.
export function recoveryMode(env){
 const workflow=env?.MODEL_RECOVERY_TRIAL_WORKFLOW, utc=env?.MODEL_RECOVERY_TRIAL_SLOT_UTC;
 if(workflow===undefined&&utc===undefined)return env?.MODEL_RECOVERY_ENABLED==="true"?{only:null}:null;
 if(env?.MODEL_RECOVERY_ENABLED!=="false"||typeof workflow!=="string"||
    typeof utc!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/.test(utc))return null;
 const w=MODEL_WORKFLOWS.find(x=>x.name===workflow&&!x.monitorOnly),slot=Date.parse(utc);
 if(!w||!Number.isFinite(slot)||new Date(slot).toISOString().replace(".000Z","Z")!==utc||
    recoverySlot(w,slot+30*MIN)!==slot)return null;
 return {only:{workflow,slot}};
}

function recoveryHistoryBlock(runs,slot,now){
 if(!Array.isArray(runs)||runs.some(r=>!r||(!activeStatuses.has(r.status)&&r.status!=='completed')||
     !Number.isFinite(Date.parse(r.created_at))||Date.parse(r.created_at)>now+5*MIN))
  return 'unknown_run_history';
 if(runs.some(r=>activeStatuses.has(r.status)))return 'already_running';
 if(runs.some(r=>Date.parse(r.created_at)>=slot))return 'slot_already_started';
 return null;
}

export async function recoverModels({now,scheduledMs,status,dispatch,reserve,authorize,fetcher=fetch,only=null}){
 return Promise.allSettled(MODEL_WORKFLOWS.map(async w=>{
  const slot=recoverySlot(w,scheduledMs);if(slot===null)return {name:w.name,result:'not_due'};
  if(!timelyTick(scheduledMs,now))return {name:w.name,result:'outside_tick_window'};
  if(w.monitorOnly)return {name:w.name,result:'monitor_only'};
  if(only&&(only.workflow!==w.name||only.slot!==slot))return {name:w.name,result:'outside_trial_scope'};
  const rows=await Promise.all(w.sources.filter(s=>!s.observeOnly).map(s=>inspectModelProduct(s,now,fetcher)));
  if(rows.some(x=>x.state==='unavailable'))return {name:w.name,result:'unknown_freshness'};
  if(!rows.some(x=>x.state==='stale'))return {name:w.name,result:'already_fresh'};
  const block=recoveryHistoryBlock(await status(w.name),slot,now);
  if(block)return {name:w.name,result:block};
  if(authorize){
   const denied=authorize(scheduledMs,w.name);
   if(denied)return {name:w.name,result:denied};
  }
  if(typeof reserve!=='function')return {name:w.name,result:'recovery_lock_unavailable'};
  const reserved=await reserve(w.name,slot);
  if(reserved===null)return {name:w.name,result:'recovery_lock_unavailable'};
  if(reserved===false)return {name:w.name,result:'recovery_slot_reserved'};
  if(reserved!==true)return {name:w.name,result:'recovery_lock_unavailable'};
  // Re-read uncached workflow history after the durable claim. A regular
  // schedule can start while D1 is acquiring the reservation.
  if(authorize){
   const blocked=recoveryHistoryBlock(await status(w.name,{refresh:true}),slot,now);
   if(blocked)return {name:w.name,result:blocked};
   const denied=authorize(scheduledMs,w.name);
   if(denied)return {name:w.name,result:denied};
  }
  // Keep the reservation even on an ambiguous POST error: GitHub might have
  // accepted the dispatch before the connection failed. Never retry this slot.
  await dispatch(w.name);
  return {name:w.name,result:'recovery_dispatched',slot:new Date(slot).toISOString()};
 }));
}

// Native imports use their existing GitHub lanes. The backstop adds at most
// one attempt for a product/cycle, not a second wide matrix or any heat-up job.
const nativeSpecs = [
 ['icon-d2',3,2],['icon-eu',6,3],['ifs',12,10],['ifs-short',12,8,6],
 ['gfs',6,5],['aifs',6,4],['aifs-ens-control',6,5],
 ['icon-d2-de',3,2],['icon-eu-de',6,3],['ifs-de',12,10],
 ['ifs-short-de',12,8,6],['gfs-de',6,6]
];
const nativeWorkflow='native-maps.yml';
export function nativeRecoveryTarget(scheduledMs){
 if(!Number.isSafeInteger(scheduledMs)||scheduledMs<0||scheduledMs%TICK)return null;
 const n=Math.floor(scheduledMs/TICK);
 const [product,cadence,lag,offset=0]=nativeSpecs[n%nativeSpecs.length];
 const cycle=(Math.floor((scheduledMs-(lag+offset)*HOUR)/(cadence*HOUR))*cadence+offset)*HOUR;
 const sources=MODEL_WORKFLOWS.find(w=>w.name===nativeWorkflow).sources.filter(
  s=>s.path.startsWith('generated-native-'+product+'/'));
 return {product,cycle,sources};
}
function sourcePaths(product,cycle){
 const iso=new Date(cycle).toISOString(),d=iso.slice(0,10).replaceAll('-',''),h=iso.slice(11,13),
  model=product.replace(/-de$/,'');
 if(model.startsWith('icon-')){
  const lead=model==='icon-eu'?120:48;
  return ['https://opendata.dwd.de/weather/nwp/v1/m/'+model+'/p/T_2M/r/'+
   encodeURIComponent(iso.slice(0,13)+':00')+'/s/PT'+String(lead).padStart(3,'0')+'H00M.grib2'];
 }
 if(model==='gfs'){
  const lead=product.endsWith('-de')?384:240;
  return ['https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.'+d+'/'+h+
   '/atmos/gfs.t'+h+'z.pgrb2.0p25.f'+lead+'.idx'];
 }
 const paths=[];
 if(model.startsWith('ifs')){
  const lead=model==='ifs-short'?90:product.endsWith('-de')?360:240;
  const root=d+'/'+h+'z/ifs/0p1/oper/'+d+h+'0000-'+lead+'h-oper-fc-';
  for(const field of ['sfc','pl'])paths.push([
    'https://data.ecmwf.int/forecasts/'+root+field+'.index',
    'https://storage.googleapis.com/ecmwf-open-data/'+root+field+'.index']);
 }else{
  const ensemble=model==='aifs-ens-control',folder=ensemble?'aifs-ens':'aifs-single',
    stream=ensemble?'enfo':'oper', type=ensemble?'cf':'fc';
  paths.push(['https://data.ecmwf.int/forecasts/'+d+'/'+h+'z/'+folder+'/0p25/'+stream+'/'+
    d+h+'0000-360h-'+stream+'-'+type+'.index']);
 }
 return paths;
}
// Only an active lane for the requested product blocks its recovery.
 // An unfinished plan, incomplete job list, or unknown job name fails closed.
export function activeNativeLane(jobs,product){
 if(!jobs||!Number.isSafeInteger(jobs.total_count)||!Array.isArray(jobs.jobs)||
    jobs.total_count!==jobs.jobs.length||jobs.jobs.length===0)return 'unknown_active_products';
 const plan=jobs.jobs.filter(job=>job.name==='plan');
 if(plan.length!==1||plan[0].status!=='completed'||plan[0].conclusion!=='success')return 'unknown_active_products';
 const lanes=jobs.jobs.filter(job=>job.name!=='plan');
 if(!lanes.length)return 'unknown_active_products';
 for(const lane of lanes){
  const m=/^import \(([^,()]+)(?:,\s*(-de))?\)$/.exec(lane.name);
  if(!m||!nativeSpecs.some(s=>s[0]===m[1]+(m[2]||''))||
     !activeStatuses.has(lane.status)&&lane.status!=='completed')return 'unknown_active_products';
  if(m[1]+(m[2]||'')===product&&activeStatuses.has(lane.status))return 'workflow_running';
 }
 return null;
}
export async function recoverNativeProduct({now,scheduledMs,status,activeJobs,dispatch,reserve,authorize,fetcher=fetch}){
 const target=nativeRecoveryTarget(scheduledMs);
 if(!target||!timelyTick(scheduledMs,now))return {result:'not_due'};
 const {product,cycle,sources}=target, out=result=>({product,result,expectedRun:new Date(cycle).toISOString()});
 if(!sources.length||typeof reserve!=='function'||typeof authorize!=='function')return out('unavailable');
 const check=async()=>{
  const rows=await Promise.all(sources.map(s=>inspectModelProduct(s,now,fetcher)));
  if(rows.some(r=>r.state==='unavailable'))return 'unknown_manifest';
  if(rows.every(r=>Date.parse(r.run)>=cycle))return 'already_published';
  if(rows.some(r=>now-cycle>=r.maxHours*HOUR-HOUR))return 'cycle_too_old';
  return null;
 };
 let skip=await check();if(skip)return out(skip);
 const probes=await Promise.all(sourcePaths(product,cycle).map(async (urls)=>{
  for(const url of Array.isArray(urls)?urls:[urls]){
   try{
    const r=await fetcher(url,{method:'HEAD',cache:'no-store',signal:timeout()});
    if(r.status===200)return true;
    if(![408,500,502,503,504].includes(r.status))return false;
   }catch{}
  }
  return false;
 }));
 if(!probes.every(Boolean))return out('source_not_ready');
 const active=async refresh=>{
  const runs=await status(nativeWorkflow,{supplemental:true,refresh});
  if(!Array.isArray(runs)||runs.some(r=>!r||(!activeStatuses.has(r.status)&&r.status!=='completed')))return 'unknown_history';
  const pending=runs.filter(r=>activeStatuses.has(r.status)&&r.event!=='pull_request');
  // Queued or still-planning runs have unknown lane ownership. Never guess.
  if(pending.length&&typeof activeJobs!=='function')return 'unknown_active_products';
  for(const r of pending){
   if(!Number.isSafeInteger(r.id)||r.id<=0||r.status!=='in_progress')return 'unknown_active_products';
   const block=activeNativeLane(await activeJobs(r.id,{refresh}),product);
   if(block)return block;
  }
  return authorize(scheduledMs,nativeWorkflow);
 };
 skip=await active(false);if(skip)return out(skip);
 const claimed=await reserve(nativeWorkflow+'/'+product,cycle);
 if(claimed!==true)return out(claimed===false?'already_claimed':'lock_unavailable');
 skip=await active(true);if(skip)return out(skip);
 skip=await check()||authorize(scheduledMs,nativeWorkflow);if(skip)return out(skip);
 await dispatch(nativeWorkflow,product);
 return out('recovery_dispatched');
}
