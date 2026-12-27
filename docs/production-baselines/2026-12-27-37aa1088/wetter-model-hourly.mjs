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
// Availability sentinels only. The hourly coordinator/importers remain the sole publishers.
const SOURCE_CRON='*/5 * * * *',SOURCE_SLOT=300000;
const sourceCycle=(at,h,offset=0)=>Math.floor((at-offset*HOUR)/(h*HOUR))*h*HOUR+offset*HOUR;
const sourceISO=t=>new Date(t).toISOString();
const sourcePad=(n,w=2)=>String(n).padStart(w,'0');
function sourceDwd(id,run,field,lead,member){
 return 'https://opendata.dwd.de/weather/nwp/v1/m/'+id+'/p/'+field+'/r/'+encodeURIComponent(sourceISO(run).slice(0,16))+(member?'/e/'+sourcePad(member):'')+'/s/PT'+sourcePad(lead,3)+'H00M.grib2';
}
function sourceEc(run,model,res,stream,kind,lead,suffix=''){
 const s=sourceISO(run).replace(/[-:T]/g,'').slice(0,10);
 return 'https://data.ecmwf.int/forecasts/'+s.slice(0,8)+'/'+s.slice(8)+'z/'+model+'/'+res+'/'+stream+'/'+s+'0000-'+lead+'h-'+stream+'-'+kind+suffix+'.index';
}
function sourceGfs(run,h){const s=sourceISO(run).replace(/[-:T]/g,'').slice(0,10);return 'https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.'+s.slice(0,8)+'/'+s.slice(8)+'/atmos/gfs.t'+s.slice(8)+'z.pgrb2.0p25.f'+sourcePad(h,3)+'.idx';}
export function sourcePlan(slot){
 if(!Number.isSafeInteger(slot)||slot<12*HOUR||slot%SOURCE_SLOT)throw Error('invalid source slot');
 const rows=[],add=(family,run,product,lead,url)=>rows.push({family,run:sourceISO(run),product,lead,url});
 for(const [id,cadence,last] of [['icon-d2',3,48],['icon-eu',6,120]]){
  const run=sourceCycle(slot,cadence);
  for(const [field,h] of [['T_2M',0],['TOT_PREC',last]])add(id,run,field,h,sourceDwd(id,run,field,h));
 }
 const eu=sourceCycle(slot,3);add('icon-eu',eu,'TOT_PREC-hourly',48,sourceDwd('icon-eu',eu,'TOT_PREC',48));
 const ruc=sourceCycle(slot,1);
 for(const field of ['T_2M','U_10M','V_10M'])add('icon-d2-ruc',ruc,field,0,sourceDwd('icon-d2-ruc',ruc,field,0));
 add('icon-d2-ruc',ruc-HOUR,'VMAX_10M',1,sourceDwd('icon-d2-ruc',ruc-HOUR,'VMAX_10M',1));
 const eps=sourceCycle(slot,3);
 for(const h of [6,12])add('icon-d2-eps',eps,'T_2M-20',h,sourceDwd('icon-d2-eps',eps,'T_2M',h,20));
 for(const {family,run,leads} of [{family:'ifs',run:sourceCycle(slot,12),leads:[240,360]},{family:'ifs-short',run:sourceCycle(slot,12,6),leads:[90,144]}]){
  for(const lead of leads)for(const [res,suffix] of [['0p1','-sfc'],['0p1','-pl'],['0p25','']])add(family,run,res+suffix,lead,sourceEc(run,'ifs',res,'oper','fc',lead,suffix));
 }
 const run6=sourceCycle(slot,6);
 for(const [family,model,stream,kind] of [['aifs','aifs-single','oper','fc'],['aifs-ens-control','aifs-ens','enfo','cf']])for(const lead of [0,360])add(family,run6,'0p25',lead,sourceEc(run6,model,'0p25',stream,kind,lead));
 for(const lead of [0,240,384])add('gfs',run6,'0p25',lead,sourceGfs(run6,lead));
 if(rows.length!==30||new Set(rows.map(r=>r.url)).size!==rows.length)throw Error('source budget mismatch');
 return rows;
}
export function scheduledSourceSlot(controller,now){
 const t=controller?.scheduledTime;
 if(controller?.cron!==SOURCE_CRON||!Number.isSafeInteger(t)||t<0||!Number.isSafeInteger(now)||t>now)return null;
 const slot=Math.floor(t/SOURCE_SLOT)*SOURCE_SLOT;
 return t-slot<MAX_TRIGGER_OFFSET&&now-slot<SOURCE_SLOT?slot:null;
}
export async function inspectModelSources({slot,now,enabled,head,clock=()=>now}){
 if(!enabled)return {state:'disabled',requests:0};
 const live=t=>Number.isSafeInteger(slot)&&slot>=12*HOUR&&slot%SOURCE_SLOT===0&&Number.isSafeInteger(t)&&t>=slot&&t-slot<SOURCE_SLOT;
 if(!live(now))return {state:'invalid_slot',requests:0};
 const rows=sourcePlan(slot),results=[];
 for(let i=0;i<rows.length;i+=4){
  if(!live(clock()))return {state:'expired',requests:results.length,results};
  results.push(...await Promise.all(rows.slice(i,i+4).map(async({url,...r})=>{
   let status=null;try{status=(await head(url)).status}catch{}
   return {...r,status,state:status===200?'available_hint':status===404?'pending':'unknown'};
  })));
 }
 return {state:'source_hints_only_no_import',slot:sourceISO(slot),requests:results.length,results};
}

export default {
 async fetch(request,env){
  if(request.method!=='GET'||new URL(request.url).pathname!=='/health')return new Response('Not found',{status:404});
  const configured=!!env.GITHUB_TOKEN&&typeof env.MODEL_RECOVERY_DB?.prepare==='function',enabled=env.MODEL_HOURLY_ENABLED==='true';
  return Response.json({status:enabled&&configured?'configured':'not_enabled',enabled,configured,cron:'0 * * * *',sourceProbeCron:SOURCE_CRON,sourceProbeMode:'read_only',targets:TARGETS.map(t=>t.repo+'/'+t.workflow),note:'Configured does not prove publication. Check the coordinator publication report.'},{status:enabled&&configured?200:503,headers:{'Cache-Control':'no-store'}});
 },
 async scheduled(controller,env){
  if(controller?.cron===SOURCE_CRON){
   const now=Date.now();
   const report=await inspectModelSources({slot:scheduledSourceSlot(controller,now),now,enabled:env.MODEL_HOURLY_ENABLED==='true',clock:Date.now,head:url=>fetch(url,{method:'HEAD',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6500)})});
   console.log('weather-model-source-hints',JSON.stringify({...report,scheduledTime:controller.scheduledTime}));return;
  }
  const now=Date.now(),slot=scheduledHour(controller,now);
  const report=await fullHour({slot,now,enabled:env.MODEL_HOURLY_ENABLED==='true',
   github:(t,method,inputs)=>github(env,t,method,inputs),reserve:(key,slot)=>reserveRecoverySlot(env.MODEL_RECOVERY_DB,key,slot),
   log:r=>console.log('weather-model-hourly',JSON.stringify(r))});
  console.log('weather-model-hourly-summary',JSON.stringify({...report,scheduledTime:Number.isSafeInteger(controller?.scheduledTime)?controller.scheduledTime:null,slot}));
  if(report.status==='degraded')throw Error('One or more central model triggers failed');
 }
};
