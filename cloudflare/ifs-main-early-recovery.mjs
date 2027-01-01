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
export async function activeCoordinatorHistory(get){
 const runs=[];for(const status of active){const r=await get(status);if(!Array.isArray(r?.workflow_runs)||!Number.isInteger(r.total_count)||r.total_count!==r.workflow_runs.length||r.total_count>=100||r.workflow_runs.some(x=>!Number.isSafeInteger(x.id)||!active.has(x.status)||!Number.isFinite(Date.parse(x.created_at))))throw Error('incomplete active history');runs.push(...r.workflow_runs);}
 return {workflow_runs:[...new Map(runs.map(r=>[r.id,r])).values()]};
}
export function validHistory(r){return Array.isArray(r?.workflow_runs)&&r.workflow_runs.every(x=>(active.has(x.status)||x.status==='completed')&&Number.isFinite(Date.parse(x.created_at)));}
export async function recoverIFSMain({report,slot,clock,remaining,peek,claim,history,dispatch}){
 const current=()=>Number.isSafeInteger(clock())&&clock()>=slot&&clock()-slot<SLOT;
 if(!Number.isSafeInteger(slot)||slot%SLOT||slot%HOUR===0||!current())return {state:'invalid_slot'};
 // Two exhaustive five-status GitHub reads and one POST need 11 external
 // subrequests. D1 calls have a separate bound. Never consume a source
 // generation claim if the external budget is short.
 for(const c of readyCandidates(report,slot)){
  if(remaining()<11)return {state:'budget_deferred'};
  const key='central-ifs-main-source-v2/'+c.id;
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
   await dispatch({slot_utc:new Date(slot).toISOString(),mode:'source_probe',probe_products:JSON.stringify([c.id])});
   return {state:'dispatch_sent_not_publication',candidate:c};
  }catch{return {state:'dispatch_or_history_failed',candidate:c};}
 }
 return {state:'unchanged_or_unknown'};
}
