import { timingSafeEqual } from 'node:crypto';
import worker,{consumeMessage} from './worker.mjs';
import {radarEvents} from './decisions.mjs';

const QA_NAME='wetter-warning-qa-iphone';
const API='/api/weather-push/';
const ROLE='wetternah-iphone-qa-db-v1';
const reply=(body,status)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
function qaOrigin(env,now=Date.now()){
 const expiry=Date.parse(env.QA_TEST_EXPIRES_AT);
 if(!Number.isFinite(expiry)||expiry<=now||expiry>now+86400000)return null;
 if(env.PUSH_DEPLOYMENT_MODE!=='isolated-iphone-qa'||env.QA_AUTOMATIC_ENABLED!=='false'||!env.PUSH_DB||!env.PUSH_QUEUE||!env.PUSH_RATE_LIMITER||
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
// Explicit controlled QA stimulus, never read from or written into public weather data.
const QA_GRID={west:7.74,south:50.46,nx:11,ny:11,step:.02,scale:.01};
const RADAR_AMOUNTS=[300,550,550];
const delays=[35,55,45];
function stimulusCovers(p){return p.lon>=7.74&&p.lon<=7.94&&p.lat>=50.46&&p.lat<=50.66;}
export function controlledRadarSource(step, cycle){
 const amount=RADAR_AMOUNTS[step];
 if(!Number.isInteger(amount))throw Error('Unknown controlled radar step');
 const values=new Uint8Array(QA_GRID.nx*QA_GRID.ny*2);
 for(let i=0;i<values.length;i+=2){values[i]=amount&255;values[i+1]=amount>>8;}
 const packet={schema:1,product:'RY',intervalMinutes:5,grid:QA_GRID,time:new Date((cycle-15)*1000).toISOString(),amount:btoa(String.fromCharCode(...values))};
 return (p,t)=>radarEvents(packet,null,[p.lon,p.lat],t).map(e=>({...e,placeId:p.id,placeName:p.name,source:'Kontrolliertes Radar-TEST-Signal',detailType:'Simulation'}));
}
const guidedMessage=(id,started,step)=>({type:'guided',id,started,step});
async function guidedStatus(env){
 const row=await env.PUSH_DB.prepare('SELECT started,step FROM qa_push_scenario WHERE id=?').bind(env.QA_DEVICE_TOKEN_SHA256).first();
 const device=await env.PUSH_DB.prepare('SELECT places FROM subscribers WHERE id=?').bind(env.QA_DEVICE_TOKEN_SHA256).first();
 const places=device?JSON.parse(device.places):[];
 const registration={registered:!!device,placesCount:places.length,freilingen:places.some(stimulusCovers)};
 return row?{...registration,started:new Date(row.started*1000).toISOString(),step:row.step,state:row.step===2?'done':'running'}:{...registration,state:'ready'};
}
async function startGuided(env){
 if(env.QA_GUIDED_ENABLED!=='true')return reply({error:'Testablauf deaktiviert'},503);
 const id=env.QA_DEVICE_TOKEN_SHA256;
 const device=await env.PUSH_DB.prepare('SELECT min_level,places FROM subscribers WHERE id=?').bind(id).first();
 if(!device||device.min_level!==2)return reply({error:'Zuerst dieses iPhone registrieren und Mindestwarnstufe 2 wählen.'},409);
 if(!JSON.parse(device.places).some(stimulusCovers))return reply({error:'Freilingen auswählen und die Registrierung abwarten.'},409);
 const started=Math.floor(Date.now()/1000);
 // Allow space for phone lock and all controlled steps before the signed-off expiry.
 if(Date.parse(env.QA_TEST_EXPIRES_AT)<(started+300)*1000)return reply({error:'Testfenster läuft zu bald ab.'},409);
 const slot=await env.PUSH_DB.prepare('INSERT OR IGNORE INTO qa_push_scenario(id,started) VALUES(?,?)').bind(id,started).run();
 if(!slot.meta.changes)return reply(await guidedStatus(env),200);
 try{await env.PUSH_QUEUE.send(guidedMessage(id,started,0),{delaySeconds:delays[0]});}
 catch {
  // Do not reopen on an ambiguous enqueue failure. A recovered message
  // can still run; operator review is necessary before any retry.
  return reply({error:'Start unklar. Nicht erneut starten; bitte Dot informieren.'},502);
 }
 return reply({state:'running',step:-1,firstInSeconds:delays[0]},202);
}
async function processGuided(message,env){
 const {id,started,step}=message.body??{},now=Math.floor(Date.now()/1000);
 if(id!==env.QA_DEVICE_TOKEN_SHA256||!Number.isInteger(started)||!Number.isInteger(step)||step<0||step>=RADAR_AMOUNTS.length||
    started>now||now-started>600){message.ack();return;}
 const row=await env.PUSH_DB.prepare('SELECT started,step FROM qa_push_scenario WHERE id=?').bind(id).first();
 if(!row||row.started!==started||step<row.step){message.ack();return;}
 if(step>row.step+1){message.retry({delaySeconds:15});return;}
 if(step===row.step+1){
  const cycle=Math.floor(started/300)*300+300*(step+1);
  // Logical five-minute test ticks exercise real active-event classification and deduplication.
  const source=controlledRadarSource(step,cycle);
  const ok=await consumeMessage({...env,QA_GUIDED_PAYLOAD:'true'},
    {type:'subscribers',cycle,ids:[id]},cycle,source);
  if(!ok){message.retry({delaySeconds:20});return;}
  await env.PUSH_DB.prepare('UPDATE qa_push_scenario SET step=? WHERE id=? AND started=? AND step=?').bind(step,id,started,step-1).run();
 }
 if(step+1<RADAR_AMOUNTS.length)await env.PUSH_QUEUE.send(guidedMessage(id,started,step+1),{delaySeconds:delays[step+1]});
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
  if(path!=='subscription'||!['PUT','DELETE'].includes(request.method))return reply({error:'Not found'},404);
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
 async queue(batch,env){
  if(batch.queue!==QA_NAME+'-jobs'||!qaOrigin(env)||!await dedicatedDB(env)){
   for(const m of batch.messages)m.ack();return;
  }
  for(const m of batch.messages){
   if(m.body?.type==='guided'&&env.QA_GUIDED_ENABLED==='true'){
    try{await processGuided(m,env);}catch{m.retry({delaySeconds:20});}continue;
   }
   m.ack();
  }
 }
};
