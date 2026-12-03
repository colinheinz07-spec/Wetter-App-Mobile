import { timingSafeEqual } from 'node:crypto';
import worker from './worker.mjs';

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
export default {
 async fetch(request,env){
  const u=new URL(request.url),path=u.pathname.slice(API.length);
  if(!u.pathname.startsWith(API))return reply({error:'Not found'},404);
  const origin=qaOrigin(env);
  if(!origin||origin!==u.origin||!await dedicatedDB(env))return reply({enabled:false,error:'QA isolation not configured'},503);
  if(path==='config'&&request.method==='GET')return worker.fetch(request,env);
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
  if(batch.queue!==QA_NAME+'-jobs'||!qaOrigin(env)||env.QA_AUTOMATIC_ENABLED!=='true'||!await dedicatedDB(env)){
   for(const m of batch.messages)m.ack();return;
  }
  for(const m of batch.messages){
   if(!onlyApprovedDevice(m.body,env)){m.ack();continue;}
   await worker.queue({messages:[m]},env);
  }
 }
};
