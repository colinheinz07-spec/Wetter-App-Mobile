// Independent backstop for model workflows whose GitHub schedule did not start.
// The input observations below describe published runs, not Actions success.
const RAW='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App/';
const MIN=60_000, HOUR=60*MIN;
const ICON_HOURS=[2,5,8,11,14,17,20,23];
const point=(model,maxHours)=>({model,path:`generated-points-${model}/point-index.json`,maxHours});
const hourly=(model,maxHours)=>({model,path:`main/data/${model}-hourly.meta.json`,maxHours});
const native=(model,maxHours)=>({model,path:`generated-native-${model}-de/index.json`,maxHours});
export const MODEL_WORKFLOWS=[
 {name:'icon-hourly.yml',hours:ICON_HOURS,minute:15,sources:[hourly('icon-d2',7),hourly('icon-eu',10)]},
 {name:'native-points.yml',hours:ICON_HOURS,minute:35,sources:[point('icon-d2',7),point('icon-eu',10)]},
 {name:'native-maps.yml',hours:[1,7,13,19],minute:25,sources:[native('icon-d2',10),native('icon-eu',12),native('ifs',19),native('gfs',16)]},
];
const timeout=()=>AbortSignal.timeout(8000);
export async function inspectModelProduct(source,now=Date.now(),fetcher=fetch){
 try {
  const response=await fetcher(RAW+source.path+'?qa-model-run='+Math.floor(now/(5*MIN)),{cache:'no-store',signal:timeout()});
  if(!response.ok)return {...source,state:'unavailable',reason:'HTTP '+response.status};
  const d=await response.json(),run=Date.parse(d?.run),built=Date.parse(d?.generated);
  if(!Number.isFinite(run)||!Number.isFinite(built)||run>now||built>now+5*MIN||built<run)
   return {...source,state:'unavailable',reason:'invalid release timestamps'};
  const ageMinutes=Math.round((now-run)/MIN);
  return {...source,state:now-run>source.maxHours*HOUR?'stale':'fresh',run:new Date(run).toISOString(),built:new Date(built).toISOString(),ageMinutes};
 } catch {return {...source,state:'unavailable',reason:'manifest could not be read'};}
}
export async function modelFreshness(now=Date.now(),fetcher=fetch){
 return Promise.all(MODEL_WORKFLOWS.map(async x=>({workflow:x.name,products:await Promise.all(x.sources.map(s=>inspectModelProduct(s,now,fetcher)))})));
}
// GitHub has 30 minutes to start the intended schedule. Use the scheduled
// tick rather than arrival wall time so a delayed cron event keeps its slot.
export function recoverySlot(workflow,scheduledMs){
 if(!Number.isFinite(scheduledMs))return null;
 const expected=Math.floor(scheduledMs/MIN)*MIN-30*MIN,t=new Date(expected);
 return t.getUTCMinutes()===workflow.minute&&workflow.hours.includes(t.getUTCHours())?expected:null;
}
export async function recoverModels({now,scheduledMs,status,dispatch,fetcher=fetch}){
 return Promise.allSettled(MODEL_WORKFLOWS.map(async w=>{
  const slot=recoverySlot(w,scheduledMs);if(slot===null)return {name:w.name,result:'not_due'};
  const rows=await Promise.all(w.sources.map(s=>inspectModelProduct(s,now,fetcher)));
  if(!rows.some(x=>x.state==='stale'))return {name:w.name,result:rows.every(x=>x.state==='fresh')?'already_fresh':'unknown_freshness'};
  const runs=await status(w.name);
  if(runs.some(r=>['queued','in_progress','waiting','pending','requested'].includes(r.status)))
   return {name:w.name,result:'already_running'};
  if(runs.some(r=>Date.parse(r.created_at)>=slot))
   return {name:w.name,result:'slot_already_started'};
  await dispatch(w.name);
  return {name:w.name,result:'recovery_dispatched',slot:new Date(slot).toISOString()};
 }));
}
