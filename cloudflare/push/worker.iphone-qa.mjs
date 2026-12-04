import { timingSafeEqual } from 'node:crypto';
import worker,{consumeMessage} from './worker.mjs';

const QA_NAME='wetter-warning-qa-iphone';
const API='/api/weather-push/';
const ROLE='wetternah-iphone-qa-db-v1';
const reply=(body,status)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
function qaOrigin(env,now=Date.now()){
 const expiry=Date.parse(env.QA_TEST_EXPIRES_AT);
 if(!Number.isFinite(expiry)||expiry<=now||expiry>now+86400000)return null;
 if(env.PUSH_DEPLOYMENT_MODE!=='isolated-iphone-qa'||!env.PUSH_DB||!env.PUSH_QUEUE||!env.PUSH_RATE_LIMITER||
    !/^[a-f0-9]{64}$/.test(env.QA_DEVICE_TOKEN_SHA256||''))return null;
 try{
  const u=new URL(env.APP_ORIGIN);
  if(!new RegExp('^'+QA_NAME+'\\.[a-z0-9-]+\\.workers\\.dev$').test(u.hostname)||
     u.protocol!=='https:'||u.origin!==env.APP_ORIGIN||env.APP_URL!==u.origin+'/')return null;
  return u.origin;
 }catch{return null;}
}
async function dedicatedDB(env){
 try{return (await env.PUSH_DB.prepare('SELECT role FROM qa_push_identity WHERE role=?').bind(ROLE).first())?.role===ROLE;}
 catch{return false;}
}
async function allowedDevice(request, env){
 const token=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
 if(!token)return false;
 const bytes=new TextEncoder().encode(token);
 return timingSafeEqual(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),Buffer.from(env.QA_DEVICE_TOKEN_SHA256,'hex'));
}
function apple(s){
 try{const h=new URL(s.endpoint).hostname;return h==='web.push.apple.com'||h.endsWith('.push.apple.com');}
 catch{return false;}
}
function onlyApprovedDevice(body,env){
 return body?.type==='subscribers'&&Array.isArray(body.ids)&&body.ids.length===1&&body.ids[0]===env.QA_DEVICE_TOKEN_SHA256;
}
async function scheduleQA(env,t=Math.floor(Date.now()/1000)){
 if(!qaOrigin(env)||env.QA_AUTOMATIC_ENABLED!=='true'||!await dedicatedDB(env))return false;
 await env.PUSH_QUEUE.send({type:'subscribers',cycle:Math.floor(t/300)*300,ids:[env.QA_DEVICE_TOKEN_SHA256]});
 return true;
}
const GUIDED_LEVELS=[2,3,4,5,5];
const guidedMessage=(id,started,step)=>({type:'guided',id,started,step});
async function guidedStatus(env){
 const row=await env.PUSH_DB.prepare('SELECT started,step FROM qa_push_scenario WHERE id=?').bind(env.QA_DEVICE_TOKEN_SHA256).first();
 return row?{started:new Date(row.started*1000).toISOString(),step:row.step,state:row.step===4?'done':'running'}:{state:'ready'};
}
async function startGuided(env){
 if(env.QA_GUIDED_ENABLED!=='true')return reply({error:'Testablauf deaktiviert'},503);
 const id=env.QA_DEVICE_TOKEN_SHA256;
 const device=await env.PUSH_DB.prepare('SELECT min_level FROM subscribers WHERE id=?').bind(id).first();
 if(!device||device.min_level!==2)return reply({error:'Zuerst dieses iPhone registrieren und Mindestwarnstufe 2 wählen.'},409);
 const started=Math.floor(Date.now()/1000);
 // Allow space for phone lock and all four advances before the signed-off expiry.
 if(Date.parse(env.QA_TEST_EXPIRES_AT)<(started+240)*1000)return reply({error:'Testfenster läuft zu bald ab.'},409);
 const slot=await env.PUSH_DB.prepare('INSERT OR IGNORE INTO qa_push_scenario(id,started) VALUES(?,?)').bind(id,started).run();
 if(!slot.meta.changes)return reply(await guidedStatus(env),200);
 try{await env.PUSH_QUEUE.send(guidedMessage(id,started,0),{delaySeconds:25});}
 catch {
  // Do not reopen on an ambiguous enqueue failure. A recovered message
  // can still run; operator review is necessary before any retry.
  return reply({error:'Start unklar. Nicht erneut starten; bitte Dot informieren.'},502);
 }
 return reply({state:'running',step:-1,firstInSeconds:25},202);
}
async function processGuided(message,env){
 const {id,started,step}=message.body??{},now=Math.floor(Date.now()/1000);
 if(id!==env.QA_DEVICE_TOKEN_SHA256||!Number.isInteger(started)||!Number.isInteger(step)||step<0||step>4||
    started>now||now-started>600){message.ack();return;}
 const row=await env.PUSH_DB.prepare('SELECT started,step FROM qa_push_scenario WHERE id=?').bind(id).first();
 if(!row||row.started!==started||step<row.step){message.ack();return;}
 if(step>row.step+1){message.retry({delaySeconds:15});return;}
 if(step===row.step+1){
  const cycle=Math.floor(started/300)*300+300*(step+1);
  // Logical five-minute test ticks exercise real production deduplication
  // without waiting 20 minutes. These events never reach map data/UI.
  const source=(p)=>[{
   kind:'storm',level:GUIDED_LEVELS[step],start:started,end:started+3600,placeId:p.id,placeName:p.name,
   details:'TEST der Warnstufe '+GUIDED_LEVELS[step]+'; es besteht keine reale Gefahr.',
   detailType:'Simulation'
  }];
  const ok=await consumeMessage({...env,QA_GUIDED_PAYLOAD:'true'},
    {type:'subscribers',cycle,ids:[id]},cycle,source);
  if(!ok){message.retry({delaySeconds:20});return;}
  await env.PUSH_DB.prepare('UPDATE qa_push_scenario SET step=? WHERE id=? AND started=? AND step=?').bind(step,id,started,step-1).run();
 }
 if(step<4)await env.PUSH_QUEUE.send(guidedMessage(id,started,step+1),{delaySeconds:25});
 message.ack();
}
export default {
 async fetch(request,env){
  const u=new URL(request.url),path=u.pathname.slice(API.length);
  if(!u.pathname.startsWith(API))return reply({error:'Not found'},404);
  const origin=qaOrigin(env);
  if(!origin||origin!==u.origin||!await dedicatedDB(env))return reply({enabled:false,error:'QA isolation not configured'},503);
  if(path==='config'&&request.method==='GET')return worker.fetch(request,env);
  if(path==='guided'&&['POST','GET'].includes(request.method)){
   if((request.method==='POST'&&request.headers.get('Origin')!==origin)||!await allowedDevice(request,env))return reply({error:'QA test device not enrolled'},403);
   return request.method==='POST'?startGuided(env):reply(await guidedStatus(env),200);
  }
  if((path!=='subscription'||!['PUT','DELETE'].includes(request.method))&&(path!=='test'||request.method!=='POST'))return reply({error:'Not found'},404);
  if(request.headers.get('Origin')!==origin||!await allowedDevice(request,env))return reply({error:'QA test device not enrolled'},403);
  if(path==='subscription'&&request.method==='PUT'){
   // Bound body size before examining the device endpoint.
   let data;
   try{
    const reader=request.body?.getReader();
    if(!reader)throw Error('Missing request body');
    const decoder=new TextDecoder();let size=0,raw='';
    try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16000)throw Error('Body too large');raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}
    finally{await reader.cancel().catch(()=>{});}
    data=JSON.parse(raw);
   }catch{return reply({error:'Invalid test subscription body'},400);}
   if(!apple(data.subscription))return reply({error:'iPhone test requires an Apple push subscription'},400);
   const id=env.QA_DEVICE_TOKEN_SHA256;
   const existing=await env.PUSH_DB.prepare('SELECT subscription FROM subscribers WHERE id=?').bind(id).first();
   if(existing&&JSON.parse(existing.subscription).endpoint!==data.subscription.endpoint)
    return reply({error:'A different device already occupies this test slot'},409);
   return worker.fetch(new Request(u, {method:request.method,headers:request.headers,body:JSON.stringify(data)}),env).catch(e=>{
    if(String(e?.message).includes('different QA endpoint forbidden'))return reply({error:'A different device already occupies this test slot'},409);
    throw e;
   });
  }
  return worker.fetch(request,env);
 },
 async scheduled(_controller,env){await scheduleQA(env);},
 async queue(batch,env){
  if(batch.queue!==QA_NAME+'-jobs'||!qaOrigin(env)||!await dedicatedDB(env)){
   for(const m of batch.messages)m.ack();return;
  }
  for(const m of batch.messages){
   if(m.body?.type==='guided'&&env.QA_GUIDED_ENABLED==='true'){
    try{await processGuided(m,env);}catch{m.retry({delaySeconds:20});}continue;
   }
   if(env.QA_AUTOMATIC_ENABLED!=='true'||!onlyApprovedDevice(m.body,env)){m.ack();continue;}
   await worker.queue({messages:[m]},env);
  }
 }
};
