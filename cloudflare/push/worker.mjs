import webpush from 'web-push';
import {createSources,normalizePlaces,planNotifications,eventTitle} from './decisions.mjs';

const prefix='/api/weather-push',batchSize=10;
const encoder=new TextEncoder();
const configured=e=>!!(e.PUSH_DB&&e.VAPID_PUBLIC_KEY&&e.VAPID_PRIVATE_KEY&&e.VAPID_SUBJECT&&e.APP_ORIGIN&&e.APP_URL);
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
export function payload(events,appUrl,t){
 const fmt=v=>new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',weekday:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(v*1000));
 const ordered=[...events].sort((a,b)=>b.level-a.level||a.start-b.start),first=ordered[0];
 return {title:'Wetterwarnung · Level '+first.level,body:ordered.slice(0,3).map(e=>e.placeName+': '+eventTitle(e.kind)+' L'+e.level+' · '+(e.start<=t?'aktuell':fmt(e.start))+' bis '+fmt(e.end)).join('\n')+(ordered.length>3?'\nWeitere Warnungen in der App.':'')+'\nEigene Gefahreneinschätzung, keine amtliche Warnung.',url:appUrl,tag:'weather-warning',expires:Math.max(...ordered.map(e=>e.end))*1000};
}
export async function deliver(subscription,events,env,t,send=fetch){
 if(!validSubscription(subscription))return 'expired';
 const data=payload(events,env.APP_URL,t);
 const ttl=Math.max(1,Math.min(3600,Math.min(...events.map(e=>e.end))-t));
 const req=webpush.generateRequestDetails(subscription,JSON.stringify(data),{TTL:ttl,urgency:'high',vapidDetails:{subject:env.VAPID_SUBJECT,publicKey:env.VAPID_PUBLIC_KEY,privateKey:env.VAPID_PRIVATE_KEY}});
 const r=await send(req.endpoint,{method:req.method,headers:req.headers,body:req.body,redirect:'error',signal:AbortSignal.timeout(10000)});
 if(r.status===404||r.status===410)return 'expired';
 if(!r.ok)throw Error('Push provider HTTP '+r.status);
 return 'accepted';
}
async function processRow(row,env,source,t){
 const db=env.PUSH_DB,lease=t+180;
 const claim=await db.prepare('UPDATE subscribers SET lease=? WHERE id=? AND lease<=? AND updated=?').bind(lease,row.id,t,row.updated).run();
 if(!claim.meta.changes)return;
 try{
  const subscription=JSON.parse(row.subscription),places=JSON.parse(row.places);
  const events=(await Promise.all(places.map(p=>source(p,t)))).flat();
  const {send,next}=planNotifications(JSON.parse(row.state),events,t,row.min_level);
  if(send.length){
   const result=await deliver(subscription,send,env,t);
   if(result==='expired'){await db.prepare('DELETE FROM subscribers WHERE id=? AND lease=? AND updated=?').bind(row.id,lease,row.updated).run();return;}
  }
  await db.prepare('UPDATE subscribers SET state=?,lease=0 WHERE id=? AND lease=? AND updated=?').bind(JSON.stringify(next),row.id,lease,row.updated).run();
 }catch(e){
  // No endpoint, subscription keys or place names in logs. Failed deliveries retry.
  console.warn('warning-push processing failed',String(e?.message||'error').slice(0,100).replace(/https?:\S+/g,'[url]'));
  await db.prepare('UPDATE subscribers SET lease=0 WHERE id=? AND lease=? AND updated=?').bind(row.id,lease,row.updated).run();
 }
}
export async function tick(env,t=Math.floor(Date.now()/1000)){
 if(!configured(env))throw Error('Push configuration missing');
 const db=env.PUSH_DB,source=createSources();
 const c=await db.prepare('SELECT cursor FROM push_cursor WHERE id=1').first();
 const {results}=await db.prepare('SELECT * FROM subscribers WHERE id>? ORDER BY id LIMIT ?').bind(c?.cursor||'',batchSize).all();
 for(const row of results)await processRow(row,env,source,t);
 await db.prepare('UPDATE push_cursor SET cursor=? WHERE id=1').bind(results.length===batchSize?results.at(-1).id:'').run();
 return {processed:results.length};
}
export default {
 async fetch(request,env){
  const url=new URL(request.url),origin=request.headers.get('Origin'),allowed=origin===env.APP_ORIGIN?origin:null;
  if(origin&&!allowed)return json({error:'Origin not allowed'},403);
  if(request.method==='OPTIONS'&&allowed)return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':allowed,'Access-Control-Allow-Methods':'GET, PUT, DELETE, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600','Vary':'Origin'}});
  if(!configured(env))return json({enabled:false,error:'Push service not configured'},503,allowed);
  if(url.pathname===prefix+'/config'&&request.method==='GET')return json({enabled:true,publicKey:env.VAPID_PUBLIC_KEY},200,allowed);
  if(url.pathname!==prefix+'/subscription')return json({error:'Not found'},404,allowed);
  if(!allowed)return json({error:'Origin required'},403);
  const id=await identifier(request);if(!id)return json({error:'Missing subscription token'},401,allowed);
  if(request.method==='DELETE'){await env.PUSH_DB.prepare('DELETE FROM subscribers WHERE id=?').bind(id).run();return json({enabled:false},200,allowed)}
  if(request.method!=='PUT')return json({error:'Method not allowed'},405,allowed);
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required'},415,allowed);
  let data,places;try{const raw=await request.text();if(raw.length>16000)throw Error();data=JSON.parse(raw);places=normalizePlaces(data.places);if(!validSubscription(data.subscription)||!Number.isInteger(data.minLevel)||data.minLevel<2||data.minLevel>5)throw Error()}catch{return json({error:'Invalid subscription or warning preferences'},400,allowed)}
  const t=Date.now(),sub=JSON.stringify({endpoint:data.subscription.endpoint,keys:data.subscription.keys});
  await env.PUSH_DB.prepare('INSERT INTO subscribers(id,subscription,places,min_level,updated) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET subscription=excluded.subscription,places=excluded.places,min_level=excluded.min_level,updated=excluded.updated,lease=0').bind(id,sub,JSON.stringify(places),data.minLevel,t).run();
  return json({enabled:true},200,allowed);
 },
 async scheduled(_controller,env){await tick(env)}
};
