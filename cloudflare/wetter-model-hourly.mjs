import {reserveRecoverySlot} from './model-recovery-lock.mjs';
const HOUR=3600000, active=new Set(['queued','in_progress','waiting','pending','requested']);
const CRON='0 * * * *', MAX_TRIGGER_OFFSET=60000;
export function scheduledHour(controller,now){
 const timestamp=controller?.scheduledTime;
 if(controller?.cron!==CRON||!Number.isSafeInteger(timestamp)||timestamp<0||!Number.isSafeInteger(now)||timestamp>now)return null;
 const slot=Math.floor(timestamp/HOUR)*HOUR;
 return timestamp-slot<MAX_TRIGGER_OFFSET&&now-slot<HOUR?slot:null;
}
export const TARGETS=[
 {repo:'colinheinz07-spec/Wetter-App',workflow:'model-hourly.yml',inputs:slot=>({slot_utc:new Date(slot).toISOString()})},
 {repo:'colinheinz07-spec/Wetter-App-Mobile',workflow:'mobile-eps.yml',inputs:_slot=>({})}
];
export async function fullHour({slot,now,enabled,github,reserve,log=_record=>{}}){
 if(!enabled)return {status:'disabled',results:[]};
 if(!Number.isSafeInteger(slot)||slot%HOUR!==0||now<slot||now-slot>=HOUR)return {status:'invalid_or_expired_hour',results:[]};
 const results=await Promise.all(TARGETS.map(async t=>{
  const label=t.repo+'/'+t.workflow,finish=state=>{const r={target:label,state,slot:new Date(slot).toISOString()};log(r);return r;};
  const get=async()=>{
   const r=await github(t,'GET');
   if(!Array.isArray(r?.workflow_runs)||r.workflow_runs.some(x=>!active.has(x.status)&&x.status!=='completed'||!Number.isFinite(Date.parse(x.created_at))))throw Error('invalid history');
   if(r.workflow_runs.some(r=>active.has(r.status)&&r.event!=='pull_request'))return 'already_running';
   if(r.workflow_runs.some(r=>r.event==='workflow_dispatch'&&Date.parse(r.created_at)>=slot))return 'already_started';
   return null;
  };
  try{
   let block=await get();
   if(block)return finish(block);
   const claimed=await reserve('central-hourly/'+label,slot);
   if(claimed!==true)return finish(claimed===false?'already_claimed':'lock_unavailable');
   block=await get();
   if(block)return finish(block);
   await github(t,'POST',t.inputs(slot));
   return finish('dispatched');
  }catch{return finish('failed');}
 }));
 return {status:results.some(r=>['failed','lock_unavailable'].includes(r.state))?'degraded':'checked',results};
}
async function github(env,t,method,inputs){
 const endpoint='https://api.github.com/repos/'+t.repo+'/actions/workflows/'+t.workflow+(method==='POST'?'/dispatches':'/runs?branch=main&per_page=15');
 const r=await fetch(endpoint,{method,signal:AbortSignal.timeout(12000),cache:'no-store',headers:{Authorization:'Bearer '+env.GITHUB_TOKEN,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'WetterNah-model-hourly'},...(method==='POST'?{body:JSON.stringify({ref:'main',inputs})}:{})});
 if(!r.ok)throw Error('GitHub API '+r.status);
 if(Number(r.headers.get('x-ratelimit-remaining')??0)<=100&&method==='GET')throw Error('GitHub quota unavailable');
 return r.status===204?null:r.json();
}
export default {
 async fetch(request,env){
  if(request.method!=='GET'||new URL(request.url).pathname!=='/health')return new Response('Not found',{status:404});
  const configured=!!env.GITHUB_TOKEN&&typeof env.MODEL_RECOVERY_DB?.prepare==='function',enabled=env.MODEL_HOURLY_ENABLED==='true';
  return Response.json({status:enabled&&configured?'configured':'not_enabled',enabled,configured,cron:'0 * * * *',targets:TARGETS.map(t=>t.repo+'/'+t.workflow),note:'Configured does not prove publication. Check the coordinator publication report.'},{status:enabled&&configured?200:503,headers:{'Cache-Control':'no-store'}});
 },
 async scheduled(controller,env){
  const now=Date.now(),slot=scheduledHour(controller,now);
  const report=await fullHour({slot,now,enabled:env.MODEL_HOURLY_ENABLED==='true',
   github:(t,method,inputs)=>github(env,t,method,inputs),reserve:(key,slot)=>reserveRecoverySlot(env.MODEL_RECOVERY_DB,key,slot),
   log:r=>console.log('weather-model-hourly',JSON.stringify(r))});
  console.log('weather-model-hourly-summary',JSON.stringify({...report,scheduledTime:Number.isSafeInteger(controller?.scheduledTime)?controller.scheduledTime:null,slot}));
  if(report.status==='degraded')throw Error('One or more central model triggers failed');
 }
};
