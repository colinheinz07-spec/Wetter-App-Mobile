// A ready HEAD hint is not a published forecast. Dispatch only the existing
// coordinator, which independently validates the inventory and active lanes.
const SLOT=300000,HOUR=3600000,active=new Set(['queued','in_progress','waiting','pending','requested']);
const ids=new Map([['global 240h','ifs'],['regional 360h','ifs-de']]);
export const isSourceRun=r=>r?.event==='workflow_dispatch'&&/^WetterNah model control source_probe \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(r?.display_title||'');
export function readyCandidates(report,slot){
 if(report?.state!=='read_only_source_hints_not_publication'||Date.parse(report.slot)!==slot||!Array.isArray(report.reports))return [];
 const cycle=Math.floor(slot/(12*HOUR))*12*HOUR;
 return report.reports.filter(r=>r?.family==='IFS'&&ids.has(r.product)&&Date.parse(r.run)===cycle&&r.provider==='ECMWF'&&(r.primary==='ready_hint'||r.primary==='pending'&&r.fallback==='ready_hint')).map(r=>({id:ids.get(r.product),fingerprint:cycle+(r.primary==='ready_hint'?2:1),source:r.primary==='ready_hint'?'0.1':'0.25'})).sort((a,b)=>a.id==='ifs-de'?-1:b.id==='ifs-de'?1:0);
}
// A second independent opt-in broadens only native-map lanes. Every target
// is an existing coordinator ID with a matching exact terminal source hint.
// A short ICON-EU 48h hint never admits the full 120h product. IFS-short
// incremental prefix advancement remains the validated hourly coordinator.
const NATIVE_HINTS=[
 {family:'ICON-D2',product:'native/compact/hourly/points',provider:'DWD',cadence:3,ids:['icon-d2-de','icon-d2']},
 {family:'ICON-EU',product:'native/compact',provider:'DWD',cadence:6,ids:['icon-eu-de','icon-eu']},
 {family:'GFS',product:'global 240h',provider:'NOAA',cadence:6,ids:['gfs']},
 {family:'GFS',product:'regional 384h',provider:'NOAA',cadence:6,ids:['gfs-de']},
 {family:'AIFS',product:'single 360h',provider:'ECMWF',cadence:6,ids:['aifs']},
 {family:'AIFS-ENS',product:'control 360h',provider:'ECMWF',cadence:6,ids:['aifs-ens-control']},
 {family:'IFS-Short',product:'global 90h',provider:'ECMWF',cadence:12,offset:6,ids:['ifs-short'],fallback:true},
 {family:'IFS-Short',product:'regional 144h endpoint',provider:'ECMWF',cadence:12,offset:6,ids:['ifs-short-de'],fallback:true}
];
export function readyNativeGroups(report,slot){
 if(report?.state!=='read_only_source_hints_not_publication'||Date.parse(report.slot)!==slot||!Array.isArray(report.reports))return [];
 const result=[];
 for(const row of NATIVE_HINTS){
  const hints=report.reports.filter(r=>r?.family===row.family&&r.product===row.product&&r.provider===row.provider);
  if(hints.length!==1)continue;
  const hint=hints[0],offset=(row.offset||0)*HOUR,cycle=Math.floor((slot-offset)/(row.cadence*HOUR))*row.cadence*HOUR+offset;
  if(Date.parse(hint.run)!==cycle||!Number.isSafeInteger(cycle)||cycle<0)continue;
  if(hint.primary!=='ready_hint'&&!(row.fallback&&hint.primary==='pending'&&hint.fallback==='ready_hint'))continue;
  const source=row.fallback?(hint.primary==='ready_hint'?'0.1':'0.25'):'native';
  result.push({id:row.ids[0],ids:row.ids,fingerprint:cycle+(source==='0.1'?2:1),source});
 }
 return result.sort((a,b)=>b.fingerprint-a.fingerprint||a.id.localeCompare(b.id));
}
export async function activeCoordinatorHistory(get){
 const runs=[];for(const status of active){const r=await get(status);if(!Array.isArray(r?.workflow_runs)||!Number.isInteger(r.total_count)||r.total_count!==r.workflow_runs.length||r.total_count>=100||r.workflow_runs.some(x=>!Number.isSafeInteger(x.id)||!active.has(x.status)||!Number.isFinite(Date.parse(x.created_at))))throw Error('incomplete active history');runs.push(...r.workflow_runs);}
 return {workflow_runs:[...new Map(runs.map(r=>[r.id,r])).values()]};
}
export function validHistory(r){return Array.isArray(r?.workflow_runs)&&r.workflow_runs.every(x=>(active.has(x.status)||x.status==='completed')&&Number.isFinite(Date.parse(x.created_at)));}
export async function recoverIFSMain({report,slot,clock,remaining,peek,claim,history,dispatch,allNative=false,includeIFS=true}){
 const current=()=>Number.isSafeInteger(clock())&&clock()>=slot&&clock()-slot<SLOT;
 if(!Number.isSafeInteger(slot)||slot%SLOT||slot%HOUR===0||!current())return {state:'invalid_slot'};
 // Two exhaustive five-status GitHub reads and one POST need 11 external
 // subrequests. D1 calls have a separate bound. Never consume a source
 // generation claim if the external budget is short.
 const ifs=includeIFS?readyCandidates(report,slot):[],other=allNative?readyNativeGroups(report,slot):[];
 // Keep IFS-main priority, but once its source generations are claimed,
 // admit at most one additional native group per tick. No compact/points
 // import, model vote, status or UI publication is initiated here.
 for(const c of [...ifs,...other]){
  if(remaining()<11)return {state:'budget_deferred'};
  const key=(c.ids?'central-native-source-v2/':'central-ifs-main-source-v2/')+c.id;
  let previous;try{previous=await peek(key)}catch{return {state:'lock_unavailable'}};
  if(previous!==null&&(!Number.isSafeInteger(previous)||previous>=c.fingerprint))continue;
  if(remaining()<11||!current())return {state:'budget_or_slot_deferred'};
  try{
   const check=async()=>{const r=await history();if(!validHistory(r))throw Error('unknown history');return r.workflow_runs.some(x=>x.event!=='pull_request'&&active.has(x.status))};
   if(await check())return {state:'coordinator_active'};
   if(!current())return {state:'expired_before_claim'};
   if(await claim(key,c.fingerprint)!==true)return {state:'lock_unavailable_or_claimed'};
   if(await check())return {state:'coordinator_became_active',candidate:c};
   if(!current())return {state:'expired_before_dispatch',candidate:c};
   await dispatch({slot_utc:new Date(slot).toISOString(),mode:'source_probe',probe_products:JSON.stringify(c.ids||[c.id])});
   return {state:'dispatch_sent_not_publication',candidate:c};
  }catch{return {state:'dispatch_or_history_failed',candidate:c};}
 }
 return {state:'unchanged_or_unknown'};
}
