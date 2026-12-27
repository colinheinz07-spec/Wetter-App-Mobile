// Read-only source hints for existing wetter-model-hourly */5 trigger.
// No dispatch, publication, new clock, or model vote. Provider cooldown uses
// the preexisting D1 lock as an optional high-water mark, not a new table.
const H=3600000,T=300000,DWD='https://opendata.dwd.de/weather/nwp/v1/m/',NOAA='https://noaa-gfs-bdp-pds.s3.amazonaws.com/',EC='https://data.ecmwf.int/forecasts/';
export const sourceFamilies=['ICON-D2','ICON-EU','ICON-D2-RUC','ICON-D2-EPS','IFS','IFS-Short','GFS','AIFS','AIFS-ENS'];
const cycle=(at,h,offset=0)=>(Math.floor((at-offset*H)/(h*H))*h+offset)*H;
const stamp=t=>new Date(t).toISOString().replace(/[-:T]/g,'').slice(0,10);
const iso=t=>new Date(t).toISOString();
const pad=(n,w)=>String(n).padStart(w,'0');
const dwd=(model,field,t,h,member)=>DWD+model+'/p/'+field+'/r/'+encodeURIComponent(iso(t).slice(0,16))+(member?'/e/'+pad(member,2):'')+'/s/PT'+pad(h,3)+'H00M.grib2';
const gfs=(t,h)=>{const s=stamp(t);return NOAA+'gfs.'+s.slice(0,8)+'/'+s.slice(8)+'/atmos/gfs.t'+s.slice(8)+'z.pgrb2.0p25.f'+pad(h,3)+'.idx'};
const ecmwf=(t,h,{model='ifs',res='0p1',stream='oper',type='fc',suffix='' }={})=>{const s=stamp(t);return EC+s.slice(0,8)+'/'+s.slice(8)+'z/'+model+'/'+res+'/'+stream+'/'+s+'0000-'+h+'h-'+stream+'-'+type+suffix+'.index'};
export function sourcePlan(slot){
 if(!Number.isSafeInteger(slot)||slot<0||slot%T!==0)return [];
 const c3=cycle(slot,3), c6=cycle(slot,6), c1=cycle(slot,1), long=cycle(slot,12), short=cycle(slot,12,6);
 const row=(family,product,provider,run,checks,fallback=null)=>({family,product,provider,run,checks,fallback});
 const ifs=(family,product,t,h)=>row(family,product,'ECMWF',t,[0,h].flatMap(lead=>['-sfc','-pl'].map(suffix=>ecmwf(t,lead,{suffix}))),[0,h].map(lead=>ecmwf(t,lead,{res:'0p25'})));
 return [
  row('ICON-D2','native/compact/hourly/points','DWD',c3,[dwd('icon-d2','T_2M',c3,0),dwd('icon-d2','TOT_PREC',c3,48)]),
  row('ICON-EU','native/compact','DWD',c6,[dwd('icon-eu','T_2M',c6,0),dwd('icon-eu','TOT_PREC',c6,120)]),
  row('ICON-EU','hourly/points','DWD',c3,[dwd('icon-eu','T_2M',c3,0),dwd('icon-eu','TOT_PREC',c3,48)]),
  // The gust sentinel is the previous run's completed +1h interval valid at c1.
  // The current run's zero-duration maximum may contain placeholders.
  row('ICON-D2-RUC','analysis','DWD',c1,[dwd('icon-d2-ruc','T_2M',c1,0),dwd('icon-d2-ruc','CLCT',c1,0),dwd('icon-d2-ruc','U_10M',c1,0),dwd('icon-d2-ruc','V_10M',c1,0),dwd('icon-d2-ruc','VMAX_10M',c1-H,1)]),
  row('ICON-D2-RUC','hail','DWD',c1,[dwd('icon-d2-ruc','DEMAX_HAIL_S',c1,0),dwd('icon-d2-ruc','DEMAX_HAIL_S',c1,27)]),
  row('ICON-D2-EPS','member hint (not complete EPS)','DWD',c3,[dwd('icon-d2-eps','T_2M',c3,12,1),dwd('icon-d2-eps','T_2M',c3,12,20)]),
  ifs('IFS','global 240h',long,240),ifs('IFS','regional 360h',long,360),
  ifs('IFS-Short','global 90h',short,90),ifs('IFS-Short','regional 144h endpoint',short,144),
  row('GFS','global 240h','NOAA',c6,[gfs(c6,0),gfs(c6,240)]),row('GFS','regional 384h','NOAA',c6,[gfs(c6,0),gfs(c6,384)]),
  row('AIFS','single 360h','ECMWF',c6,[0,360].map(h=>ecmwf(c6,h,{model:'aifs-single',res:'0p25'}))),
  row('AIFS-ENS','control 360h','ECMWF',c6,[0,360].map(h=>ecmwf(c6,h,{model:'aifs-ens',res:'0p25',stream:'enfo',type:'cf'})))
 ];
}
// Count only fixed diagnostic categories, never raw errors, URLs or response headers.
const failureType=e=>e?.name==='TimeoutError'?'timeout':e?.name==='AbortError'?'aborted':e?.name==='TypeError'&&/Invalid redirect value|fetch_redirect_error/.test(String(e?.message))?'redirect_option_unsupported':e?.name==='TypeError'?'network_type_error':'request_error';
const cooldown=(response,now)=>{const header=response.headers?.get?.('Retry-After');const wait=header&&(/^\d+$/.test(header)?Number(header)*1000:Date.parse(header)-now);return Math.min(8640000000000000,now+Math.max(300000,Number.isFinite(wait)?wait:900000))};
export async function allSourceShadow({slot,now,head,peekCooldown=async(_provider)=>null,writeCooldown=async(_provider,_until)=>{},clock=()=>now}){
 if(!Number.isSafeInteger(slot)||slot<0||slot%T||!Number.isSafeInteger(now)||now<slot||now-slot>=T)return {state:'invalid_slot'};
 const plan=sourcePlan(slot),cache=new Map(),reports=[],providers=['DWD','ECMWF','NOAA'],providerState={},failureTypes={};let requests=0;
 const failure=type=>{failureTypes[type]=(failureTypes[type]||0)+1;};
 // Each provider runs serially, different providers concurrently: never
 // start another request to a provider after its first explicit block.
 await Promise.all(providers.map(async provider=>{
  let blockedUntil=0,reason=null;
  try{const x=await peekCooldown(provider);if(x!==null&&(!Number.isSafeInteger(x)||x<0||x>8640000000000000))throw Error();blockedUntil=x??0;}catch{blockedUntil=Infinity;reason='cooldown_unknown';}
  const check=async url=>{
   if(blockedUntil>now)return reason||'provider_backoff';
   if(cache.has(url))return cache.get(url);
   if(requests>=40)return 'budget_exhausted';if(clock()<slot||clock()-slot>=T-10000)return 'tick_deadline';
   requests++;let r,state;
   try{r=await head(url);}catch(e){state='unknown';failure(failureType(e));}
   if(r){
    const retry=r.headers?.get?.('Retry-After');if([401,403,429].includes(r.status)||retry){failure([401,403,429].includes(r.status)?'http_'+r.status:'retry_after');state='blocked';blockedUntil=cooldown(r,now);reason='provider_backoff';try{await writeCooldown(provider,blockedUntil)}catch{}}
    else {state=r.status===200?'available':r.status===404?'pending':'unknown';if(state==='unknown')failure(r.status>=300&&r.status<400?'redirect_response':'unexpected_http_status');}
   }
   if(!r&&!state)failure('invalid_response');
   cache.set(url,state||'unknown');return state||'unknown';
  };
  const test=async urls=>{const states=[];for(const url of urls)states.push(await check(url));
   return {state:states.every(s=>s==='available')?'ready_hint':states.some(s=>!['available','pending'].includes(s))?'unknown':'pending',states:Object.fromEntries([...new Set(states)].map(s=>[s,states.filter(v=>v===s).length]))};};
  for(const p of plan.filter(p=>p.provider===provider)){
   const primary=await test(p.checks),fallback=primary.state==='pending'&&p.fallback?await test(p.fallback):{state:'not_checked',states:{}};
   reports.push({family:p.family,product:p.product,provider,run:iso(p.run),primary:primary.state,fallback:fallback.state,primaryChecks:primary.states,fallbackChecks:fallback.states});
  }
  providerState[provider]={blockedUntil:Number.isFinite(blockedUntil)&&blockedUntil>now?iso(blockedUntil):null,reason:reason||null};
 }));
 return {state:'read_only_source_hints_not_publication',slot:iso(slot),requests,providerState,failureTypes,reports:plan.map(p=>reports.find(r=>r.family===p.family&&r.product===p.product))};
}