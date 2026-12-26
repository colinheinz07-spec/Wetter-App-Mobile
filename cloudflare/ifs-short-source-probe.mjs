// Lightweight source hints only; the existing coordinator/importer validates actual inventory.
const HOUR=3600000,SLOT=300000;
export const SOURCE_CRON='5-55/5 * * * *';
const ACTIVE=new Set(['queued','in_progress','waiting','pending','requested']);
export function sourceSlot(controller,now){const s=controller?.scheduledTime;return controller?.cron===SOURCE_CRON&&Number.isSafeInteger(s)&&s>=0&&s%SLOT===0&&Number.isSafeInteger(now)&&now>=s&&now-s<SLOT?s:null;}
export function latestShortCycle(now){return Math.floor((now-6*HOUR)/(12*HOUR))*12*HOUR+6*HOUR;}
export function url(cycle,lead,suffix){const stamp=new Date(cycle).toISOString().replace(/[-:T]/g,'').slice(0,10);return 'https://data.ecmwf.int/forecasts/'+stamp.slice(0,8)+'/'+stamp.slice(8)+'z/ifs/0p1/oper/'+stamp+'0000-'+lead+'h-oper-fc-'+suffix+'.index';}
export async function probeHead({slot,head}){const cycle=latestShortCycle(slot),leads=[0,90,144],status=new Map(),reads=[];for(const h of leads)for(const suffix of ['sfc','pl'])reads.push([h,suffix,url(cycle,h,suffix)]);const results=await Promise.all(reads.map(async([h,suffix,address])=>{try{const r=await head(address);return[h,suffix,r.status===200?'available':r.status===404?'pending':'unknown'];}catch{return[h,suffix,'unknown'];}}));for(const h of leads){const v=results.filter(x=>x[0]===h).map(x=>x[2]);status.set(h,v.every(x=>x==='available')?'available':v.some(x=>x==='unknown')?'unknown':'pending');}const candidates=[];if(status.get(0)==='available'&&status.get(90)==='available'){candidates.push({id:'ifs-short',cycle,lead:90,fingerprint:cycle+90000});const lead=status.get(144)==='available'?144:90;candidates.push({id:'ifs-short-de',cycle,lead,fingerprint:cycle+lead*1000});}return{status:Object.fromEntries(status),candidates};}
export const modeOf=r=>/^WetterNah model control source_probe /.test(r?.display_title||'')?'source_probe':'hourly';
export function activeHistory(runs){if(!Array.isArray(runs)||runs.some(r=>!ACTIVE.has(r.status)&&r.status!=='completed'||!Number.isFinite(Date.parse(r.created_at))))throw Error('unknown history');return runs.some(r=>ACTIVE.has(r.status)&&r.event!=='pull_request');}
export function hourHistory(runs,slot){activeHistory(runs);return runs.some(r=>r.event!=='pull_request'&&modeOf(r)==='hourly'&&(ACTIVE.has(r.status)||r.event==='workflow_dispatch'&&Date.parse(r.created_at)>=slot));}
export async function sourceTick({slot,now,enabled,head,peek,claim,history,dispatch,clock=()=>now}){
 if(!enabled)return {state:'disabled'};
 if(!Number.isSafeInteger(slot)||slot%SLOT||now<slot||now-slot>=SLOT||slot%HOUR===0)return {state:'invalid_slot'};
 const stillCurrent=()=>Number.isSafeInteger(clock())&&clock()>=slot&&clock()-slot<SLOT;
 const probe=await probeHead({slot,head});const pending=[],decisions=[];
 for(const c of probe.candidates){try{const old=await peek('central-source-v1/'+c.id);if(old===null||Number.isSafeInteger(old)&&c.fingerprint>old){pending.push(c);decisions.push({id:c.id,state:'candidate'})}else decisions.push({id:c.id,state:Number.isSafeInteger(old)?'already_claimed':'invalid_lock'})}catch{decisions.push({id:c.id,state:'lock_read_failed'})}}
 if(!pending.length)return {state:'unchanged_or_unknown',probe,decisions};if(!stillCurrent())return {state:'expired_during_probe',probe,decisions};
 try{if(activeHistory(await history()))return {state:'coordinator_active',probe,decisions};if(!stillCurrent())return {state:'expired_before_claim',probe,decisions};
 const tickClaim=await claim('central-source-v1/tick',slot);if(tickClaim!==true)return {state:tickClaim===false?'tick_already_claimed':'tick_lock_unavailable',probe,decisions};
 const claims=[];for(const c of pending){if(await claim('central-source-v1/'+c.id,c.fingerprint)===true)claims.push(c)}if(!claims.length)return {state:'lock_unavailable_or_claimed',probe,decisions};
 if(activeHistory(await history()))return {state:'coordinator_became_active',probe,claims,decisions};if(!stillCurrent())return {state:'expired_before_dispatch',probe,claims,decisions};
 await dispatch({slot_utc:new Date(slot).toISOString(),mode:'source_probe',probe_products:JSON.stringify(claims.map(x=>x.id))});return {state:'dispatch_sent_not_publication',probe,claims,decisions};
 }catch{return {state:'dispatch_or_history_failed',probe,decisions}}
}
// Shadow performs HEAD only, no D1 changes nor GitHub requests.
export async function shadowTick({slot,now,enabled,head}){
 if(!enabled)return {state:'disabled'};if(!Number.isSafeInteger(slot)||slot%SLOT||slot%HOUR===0||now<slot||now-slot>=SLOT)return {state:'invalid_slot'};
 return {state:'shadow_source_hint_not_publication',probe:await probeHead({slot,head})};
}
