import webpush from 'web-push';
import {createECDH,randomBytes} from 'node:crypto';
import {createSources,normalizePlaces,planNotifications,eventTitle} from './decisions.mjs';

const prefix='/api/weather-push',pageSize=400,batchSize=5;
const encoder=new TextEncoder();
// Workers' native fetch needs its global receiver; never pass it as a detached callback.
const networkFetch=(url,options)=>globalThis.fetch(url,options);
const isolated=e=>e.PUSH_DEPLOYMENT_MODE==='isolated-read-only';
const iphoneQA=e=>e.PUSH_DEPLOYMENT_MODE==='isolated-iphone-qa';
// Registration is independent from outbound delivery. Default closed on every deployment.
const automaticDelivery=e=>!isolated(e)&&(iphoneQA(e)?e.QA_AUTOMATIC_ENABLED==='true':e.PUSH_AUTOMATIC_ENABLED==='true');
const configured=e=>!!(e.PUSH_DB&&e.PUSH_QUEUE&&e.PUSH_RATE_LIMITER&&e.VAPID_PUBLIC_KEY&&e.VAPID_PRIVATE_KEY&&e.VAPID_SUBJECT&&e.APP_ORIGIN&&e.APP_URL);
const json=(body,status=200,origin=null)=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...(origin?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{})}});
export function validSubscription(s){
 try{
  const u=new URL(s.endpoint),h=u.hostname;
  const trusted=h==='fcm.googleapis.com'||h==='updates.push.services.mozilla.com'||h==='web.push.apple.com'||h.endsWith('.push.apple.com')||h.endsWith('.notify.windows.com');
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!trusted||s.endpoint.length>2048)return false;
  const decode=v=>atob(v.replace(/-/g,'+').replace(/_/g,'/'));
  const pub=decode(s.keys.p256dh),auth=decode(s.keys.auth);
  return pub.length===65&&pub.charCodeAt(0)===4&&auth.length===16;
 }catch{return false}
}
async function identifier(request){
 const token=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];if(!token)return null;
 const hash=await crypto.subtle.digest('SHA-256',encoder.encode(token));return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
const germanTime=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const germanDate=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit'});
const germanZone=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',timeZoneName:'short'});
const localZone=d=>germanZone.formatToParts(d).find(part=>part.type==='timeZoneName')?.value;
export function warningWindow(start,end){
 const a=new Date(start*1000),b=new Date(end*1000),da=germanDate.format(a),db=germanDate.format(b);
 const az=localZone(a),bz=localZone(b),crossesOffset=az&&bz&&az!==bz;
 return da+(da.endsWith('.')?'':'.')+' '+germanTime.format(a)+(crossesOffset?' Uhr '+az:'')+'–'+(da===db?'':db+(db.endsWith('.')?'':'.')+' ')+germanTime.format(b)+' Uhr'+(crossesOffset?' '+bz:'');
}
export function payload(events,appUrl,t){
 const ordered=[...events].sort((a,b)=>b.level-a.level||a.start-b.start),first=ordered[0];
 const lines=ordered.slice(0,3).map((e,index)=>{
  const window=warningWindow(e.start,e.end),details=e.details||'Konkrete Menge bzw. Intensität nicht belastbar verfügbar';
  const detailWindow=Number.isFinite(e.detailStart)&&Number.isFinite(e.detailEnd)&&(e.detailStart!==e.start||e.detailEnd!==e.end)?' · Details für '+warningWindow(e.detailStart,e.detailEnd):'';
  const heading=index?eventTitle(e.kind,e.level)+' · ':'';
  return heading+e.placeName+' · '+(e.estimatedWindow?'ca. ':'')+window+'\n'+details+detailWindow+'\n'+(e.start<=t?'Aktiv':'Erwartet')+' · '+(e.detailType||'Gefahreneinschätzung');
 });
 const footer='\nEigene Gefahreneinschätzung, keine amtliche Warnung.';
 let body=lines[0];
 for(let i=1;i<lines.length;i++){if((body+'\n\n'+lines[i]+footer).length>930)break;body+='\n\n'+lines[i]}
 const shown=body.split('\n\n').length;
 if(ordered.length>shown)body+='\nWeitere '+(ordered.length-shown)+' Warnung(en) in der App.';
 return {title:eventTitle(first.kind,first.level),body:body+footer,url:appUrl,tag:'weather-warning',expires:Math.min(...ordered.map(e=>e.end))*1000};
}
export async function deliver(subscription,events,env,t,send=networkFetch){
 if(!validSubscription(subscription))return 'expired';
 const data=payload(events,env.APP_URL,t);
 const ttl=Math.max(1,Math.min(3600,Math.min(...events.map(e=>e.end))-t));
 return sendPayload(subscription,data,env,ttl,send);
}
function encryptedRequest(subscription,data,env,ttl){
 return webpush.generateRequestDetails(subscription,JSON.stringify(data),{TTL:ttl,urgency:'high',vapidDetails:{subject:env.VAPID_SUBJECT,publicKey:env.VAPID_PUBLIC_KEY,privateKey:env.VAPID_PRIVATE_KEY}});
}
class PushDeliveryError extends Error{
 constructor(code,status,transport){super(code);this.code=code;this.providerStatus=status;this.transport=transport;}
}
let cryptoProbe;
async function verifyEncryption(env){
 if(cryptoProbe?.key===env.VAPID_PUBLIC_KEY)return cryptoProbe.result;
 const result=(async()=>{
  try{
   const keys=createECDH('prime256v1');keys.generateKeys();
   const sub={endpoint:'https://web.push.apple.com/runtime-validation-only',keys:{p256dh:keys.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}};
   const req=encryptedRequest(sub,{test:true},env,60);
   return req.body?.length>80&&req.headers['Content-Encoding']==='aes128gcm';
  }catch(e){console.warn('push runtime encryption validation failed',e?.name||'Error',typeof e?.code==='string'&&/^[A-Z_0-9]+$/.test(e.code)?e.code:'');return false}
 })();
 cryptoProbe={key:env.VAPID_PUBLIC_KEY,result};
 return result;
}
export function transportFailure(error){
 const message=String(error?.message||'').toLowerCase();
 if(message.includes('illegal invocation')||message.includes('incorrect this'))return 'invalid_receiver';
 if(error?.name==='TimeoutError'||error?.name==='AbortError'||message.includes('timeout')||message.includes('timed out'))return 'timeout';
 if(message.includes('redirect'))return 'redirect';
 if(message.includes('header')||message.includes('body')||message.includes('requestinit'))return 'request_format';
 if(message.includes('dns')||message.includes('resolve host'))return 'dns';
 if(message.includes('certificate')||message.includes('tls')||message.includes('ssl'))return 'tls';
 return 'network';
}
export function testWarningPayload(appUrl,now=Date.now(),place='Testort'){
 const start=Math.floor(now/900000)*900+900,end=start+3600;
 return {title:'TEST · '+eventTitle('storm',5),body:'SIMULATION · '+place+' · '+warningWindow(start,end)+' (Beispielzeit)\nBeispiel: Starkregen 90–110 l/m² in 1 h, Orkanböen 150–170 km/h, Hagel 9–12 cm, starke Blitzaktivität.\nKeine reale Gefahr, kein Handlungsbedarf.',url:appUrl,tag:'weather-push-test',expires:now+300000};
}
async function sendPayload(subscription,data,env,ttl,send=networkFetch,qaSynthetic=false){
 if(!automaticDelivery(env)&&!(qaSynthetic&&iphoneQA(env)))throw new PushDeliveryError('delivery_disabled');
 if(!validSubscription(subscription))return 'expired';
 let req;
 try{req=encryptedRequest(subscription,data,env,ttl)}catch{throw new PushDeliveryError('encryption_failed')}
 const headers={...req.headers};
 for(const name of Object.keys(headers))if(name.toLowerCase()==='content-length')delete headers[name]; // Fetch calculates the length.
 let r;
 try{r=await send(req.endpoint,{method:'POST',headers,body:new Uint8Array(req.body),redirect:'manual',signal:AbortSignal.timeout(15000)})}catch(e){const transport=transportFailure(e);console.warn('push outbound transport failed',transport);throw new PushDeliveryError('provider_unreachable',undefined,transport)}
 if(r.status===404||r.status===410)return 'expired';
 if(!r.ok)throw new PushDeliveryError('provider_rejected',r.status);
 return 'accepted';
}
// Queue messages contain hashed IDs, never subscription details or locations.
async function processRow(row,env,source,t,cycle,send){
 const db=env.PUSH_DB,lease=t+240;
 if(row.last_cycle>=cycle)return true;
 const claim=await db.prepare('UPDATE subscribers SET lease=? WHERE id=? AND lease<=? AND updated=? AND last_cycle<?').bind(lease,row.id,t,row.updated,cycle).run();
 if(!claim.meta.changes){
  const latest=await db.prepare('SELECT last_cycle,updated FROM subscribers WHERE id=?').bind(row.id).first();
  return !latest||latest.last_cycle>=cycle||latest.updated!==row.updated;
 }
 try{
  const subscription=JSON.parse(row.subscription),places=JSON.parse(row.places),events=[];
  for(let i=0;i<places.length;i+=4)events.push(...(await Promise.all(places.slice(i,i+4).map(p=>source(p,t)))).flat());
  const {send:notifications,next}=planNotifications(JSON.parse(row.state),events,t,row.min_level);
  const current=await db.prepare('SELECT updated,lease FROM subscribers WHERE id=?').bind(row.id).first();
  if(!current||current.updated!==row.updated||current.lease!==lease)return true;
  if(notifications.length){
   const result=await deliver(subscription,notifications,env,t,send);
   if(result==='expired'){await db.prepare('DELETE FROM subscribers WHERE id=? AND lease=? AND updated=?').bind(row.id,lease,row.updated).run();return true;}
  }
  await db.prepare('UPDATE subscribers SET state=?,lease=0,last_cycle=? WHERE id=? AND lease=? AND updated=?').bind(JSON.stringify(next),cycle,row.id,lease,row.updated).run();
  return true;
 }catch{
  console.warn('warning-push processing failed; retry queued');
  await db.prepare('UPDATE subscribers SET lease=0 WHERE id=? AND lease=? AND updated=?').bind(row.id,lease,row.updated).run();
  return false;
 }
}
const validId=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
export async function tick(env,t=Math.floor(Date.now()/1000)){
 const cycle=Math.floor(t/300)*300;
 if(!automaticDelivery(env))return {cycle,queued:false};
 if(!configured(env))throw Error('Push configuration missing');
 await env.PUSH_QUEUE.send({type:'scan',cycle,after:''});
 return {cycle,queued:true};
}
export async function consumeMessage(env,body,t=Math.floor(Date.now()/1000),source=createSources(),send=networkFetch){
 // Acknowledge and discard paused queue jobs without touching registrations or state.
 if(!automaticDelivery(env))return true;
 if(!configured(env))throw Error('Push configuration missing');
 if(!body||!Number.isInteger(body.cycle)||body.cycle%300!==0||body.cycle>t||t-body.cycle>=600)return true;
 if(body.type==='scan'){
  if(body.after!==''&&!validId(body.after))return true;
  const {results}=await env.PUSH_DB.prepare('SELECT id FROM subscribers WHERE id>? ORDER BY id LIMIT ?').bind(body.after,pageSize).all();
  const messages=[];
  for(let i=0;i<results.length;i+=batchSize)messages.push({body:{type:'subscribers',cycle:body.cycle,ids:results.slice(i,i+batchSize).map(r=>r.id)}});
  if(results.length===pageSize)messages.push({body:{type:'scan',cycle:body.cycle,after:results.at(-1).id}});
  if(messages.length)await env.PUSH_QUEUE.sendBatch(messages);
  return true;
 }
 if(body.type!=='subscribers'||!Array.isArray(body.ids)||body.ids.length>batchSize||!body.ids.every(validId))return true;
 let done=true;
 for(const id of new Set(body.ids)){
  const row=await env.PUSH_DB.prepare('SELECT * FROM subscribers WHERE id=?').bind(id).first();
  if(row&&!await processRow(row,env,source,t,body.cycle,send))done=false;
 }
 return done;
}
export default {
 async fetch(request,env){
  if(isolated(env)){
   const check=request.method==='GET'&&new URL(request.url).pathname===prefix+'/config';
   return json({enabled:false,mode:'isolated-read-only'},check?200:503);
  }
  const url=new URL(request.url),origin=request.headers.get('Origin'),allowed=origin===env.APP_ORIGIN?origin:null;
  if(origin&&!allowed)return json({error:'Origin not allowed'},403);
  if(request.method==='OPTIONS'&&allowed)return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':allowed,'Access-Control-Allow-Methods':'GET, PUT, DELETE, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600','Vary':'Origin'}});
  if(!configured(env))return json({enabled:false,error:'Push service not configured'},503,allowed);
  if(url.pathname===prefix+'/config'&&request.method==='GET'){
   if(!await verifyEncryption(env))return json({enabled:false,error:'encryption_failed'},503,allowed);
   return json({enabled:true,publicKey:env.VAPID_PUBLIC_KEY},200,allowed);
  }
  if(url.pathname!==prefix+'/subscription'&&url.pathname!==prefix+'/test')return json({error:'Not found'},404,allowed);
  if(!allowed)return json({error:'Origin required'},403);
  const id=await identifier(request);if(!id)return json({error:'Missing subscription token'},401,allowed);
  if(!['PUT','DELETE','POST'].includes(request.method))return json({error:'Method not allowed'},405,allowed);
  if(url.pathname===prefix+'/test'){
   // Synthetic messages are a capability of the dedicated iPhone QA wrapper only.
   if(!iphoneQA(env))return json({error:'Not found'},404,allowed);
   if(request.method!=='POST')return json({error:'Method not allowed'},405,allowed);
   const t=Date.now(),db=env.PUSH_DB,row=await db.prepare('SELECT subscription,places,updated FROM subscribers WHERE id=?').bind(id).first();
   if(!row)return json({error:'No registered subscription'},404,allowed);
   const claim=await db.prepare('UPDATE subscribers SET last_test=? WHERE id=? AND updated=? AND last_test<=?').bind(t,id,row.updated,t-60000).run();
   if(!claim.meta.changes)return json({error:'Test already requested; retry after one minute'},429,allowed);
   try{
    const result=await sendPayload(JSON.parse(row.subscription),testWarningPayload(env.APP_URL,t,JSON.parse(row.places)?.[0]?.name||'Testort'),env,300,networkFetch,true);
    if(result==='expired'){await db.prepare('DELETE FROM subscribers WHERE id=? AND updated=?').bind(id,row.updated).run();return json({error:'Subscription expired'},410,allowed);}
    return json({accepted:true,delivered:false},200,allowed);
   }catch(e){return json({error:e instanceof PushDeliveryError?e.code:'test_failed',...(Number.isInteger(e?.providerStatus)?{providerStatus:e.providerStatus}:{}),...(e instanceof PushDeliveryError&&e.transport?{transport:e.transport}:{})},502,allowed);}
  }
  if(request.method==='DELETE'){await env.PUSH_DB.prepare('DELETE FROM subscribers WHERE id=?').bind(id).run();return json({enabled:false},200,allowed)}
  if(request.method!=='PUT')return json({error:'Method not allowed'},405,allowed);
  const {success}=await env.PUSH_RATE_LIMITER.limit({key:'registration:'+ (request.headers.get('CF-Connecting-IP')||id)});if(!success)return json({error:'Too many registrations'},429,allowed);
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required'},415,allowed);
  let data,places;try{if(Number(request.headers.get('Content-Length')||0)>16000)throw Error();const reader=request.body?.getReader(),decoder=new TextDecoder();let raw='',size=0;try{while(reader){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16000)throw Error();raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode()}finally{await reader?.cancel().catch(()=>{})}data=JSON.parse(raw);places=normalizePlaces(data.places);if(!validSubscription(data.subscription))return json({error:'invalid_push_subscription'},400,allowed);if(!Number.isInteger(data.minLevel)||data.minLevel<2||data.minLevel>5)throw Error()}catch{return json({error:'Invalid subscription or warning preferences'},400,allowed)}
  const t=Date.now(),sub=JSON.stringify({endpoint:data.subscription.endpoint,keys:data.subscription.keys});
  // Background re-registration of unchanged settings must not invalidate an active queue lease.
  await env.PUSH_DB.prepare('INSERT INTO subscribers(id,subscription,places,min_level,updated) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET subscription=excluded.subscription,places=excluded.places,min_level=excluded.min_level,updated=excluded.updated,lease=0,last_cycle=0 WHERE subscribers.subscription<>excluded.subscription OR subscribers.places<>excluded.places OR subscribers.min_level<>excluded.min_level').bind(id,sub,JSON.stringify(places),data.minLevel,t).run();
  return json({enabled:true},200,allowed);
 },
 async scheduled(controller,env){
  const at=controller?.scheduledTime,now=Date.now();
  if(automaticDelivery(env)&&Number.isSafeInteger(at)&&at>0&&at<=now&&now-at<300000)await tick(env,Math.floor(at/1000));
 },
 async queue(batch,env){if(isolated(env))throw Error('Isolated worker must not be bound to a queue');for(const message of batch.messages){try{if(await consumeMessage(env,message.body))message.ack();else message.retry({delaySeconds:60})}catch{console.warn('warning-push queue retry');message.retry({delaySeconds:60})}}}
};
