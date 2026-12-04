import assert from 'node:assert/strict';
import {createECDH,createHash,randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const require=createRequire(new URL('../cloudflare/push/package.json',import.meta.url));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare');
const webpush=require('web-push');
const {decrypt}=require('http_ece');
const origin='https://wetter-warning-qa-iphone.local-test.workers.dev',api=origin+'/api/weather-push/';
const endpoint='https://web.push.apple.com/isolation-fixture-never-send';
const token=randomBytes(32).toString('base64url'),otherToken=randomBytes(32).toString('base64url');
const id=createHash('sha256').update(token).digest('hex');
const otherId=createHash('sha256').update(otherToken).digest('hex');
const key=webpush.generateVAPIDKeys();
const client=createECDH('prime256v1');client.generateKeys();
const subscription={endpoint,keys:{p256dh:client.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}};
const config=JSON.parse(readFileSync(new URL('../cloudflare/push/wrangler.iphone-qa.example.jsonc',import.meta.url),'utf8'));
assert.equal(config.name,'wetter-warning-qa-iphone');
assert.equal(config.main,'worker.iphone-qa.mjs');
assert.equal(config.vars.QA_AUTOMATIC_ENABLED,'false');
assert.equal(config.triggers,undefined);assert.equal(config.queues.consumers,undefined);
assert.equal(config.d1_databases[0].database_name,'wetter-warning-qa-iphone-db');
assert.equal(config.queues.producers[0].queue,'wetter-warning-qa-iphone-jobs');
assert.deepEqual(config.assets.run_worker_first,['/api/weather-push/*']);
assert.doesNotMatch(JSON.stringify(config),/wetter-warning-preview/);
const script=readFileSync(process.argv[2]||'/tmp/wetter-iphone-qa-build/worker.js','utf8').replace(/\n\/\/# sourceMappingURL=.*$/m,'');
const schema=readFileSync(new URL('../cloudflare/push/schema.sql',import.meta.url),'utf8');
const qaSchema=readFileSync(new URL('../cloudflare/push/schema.iphone-qa.sql',import.meta.url),'utf8');
const cycle=Math.floor(Date.now()/300000)*300;
const grid={west:7.84,south:50.56,step:.02,nx:1,ny:1};
const time=new Date(Date.now()-1000).toISOString();
let outbound=[],approved=0,decoded=[];
function makeQA(automatic='false',extra={}){
 return new Miniflare(convertV4MiniflareOptions({
  modules:true,scriptPath:resolve('worker.js'),script,
  compatibilityDate:'2026-11-23',compatibilityFlags:['nodejs_compat'],
  bindings:{PUSH_DEPLOYMENT_MODE:'isolated-iphone-qa',QA_TEST_EXPIRES_AT:new Date(Date.now()+3600000).toISOString(),QA_AUTOMATIC_ENABLED:automatic,QA_DEVICE_TOKEN_SHA256:id,APP_ORIGIN:origin,APP_URL:origin+'/',VAPID_PUBLIC_KEY:key.publicKey,VAPID_PRIVATE_KEY:key.privateKey,VAPID_SUBJECT:'mailto:local-runtime@example.test',...extra},
  d1Databases:{PUSH_DB:'qa-runtime-fixture'},queueProducers:{PUSH_QUEUE:config.queues.producers[0].queue},
  queueConsumers:{[config.queues.producers[0].queue]:{maxBatchSize:1,maxBatchTimeout:1,maxRetries:1}},
  ratelimits:{PUSH_RATE_LIMITER:{namespace_id:'12345',simple:{limit:30,period:60}}},
  async outboundService(req){
   outbound.push(req.url); // all egress intercepted locally; there is no fallback to the network.
   const u=new URL(req.url);
   if(u.href===endpoint){
    assert.equal(req.method,'POST');assert.equal(req.headers.get('Content-Encoding'),'aes128gcm');
    const b=Buffer.from(await req.arrayBuffer());assert.ok(b.byteLength>100);approved++;
    decoded.push(JSON.parse(decrypt(b,{version:'aes128gcm',privateKey:client,authSecret:subscription.keys.auth})));
    return new Response(null,{status:201});
   }
   if(u.hostname==='raw.githubusercontent.com'){
    if(u.pathname.endsWith('/radar-points.json.gz'))return Response.json({schema:1,product:'RY',intervalMinutes:5,time,grid:{...grid,scale:.01},amount:'AQA='});
    if(u.pathname.endsWith('/radar-phase.json.gz'))return Response.json({schema:1,product:'HymecNG',time,grid,classes:'BA=='});
    return new Response(null,{status:404});
   }
   return new Response(null,{status:418});
  }
 }));
}
const regBody={subscription,places:[{name:'Freilingen',lon:7.84,lat:50.56},{name:'Köln',lon:6.96,lat:50.94}],minLevel:2};
const request=(mf,path,method='GET',body,bearer=token,u=api,from=origin)=>mf.dispatchFetch(u+path,{
 method,headers:{Origin:from,Authorization:'Bearer '+bearer,'Content-Type':'application/json'},
 ...(body===undefined?{}:{body:JSON.stringify(body)})
});
async function install(db){
 for(const stmt of schema.split(';').map(x=>x.trim()).filter(Boolean))await db.prepare(stmt).run();
}
async function mark(db){
 const cmds=qaSchema.replace(/^--.*$/gm,'').split(/(?=CREATE TRIGGER)/);
 for(const stmt of cmds[0].split(';').map(x=>x.trim()).filter(Boolean))await db.prepare(stmt).run();
 for(const stmt of cmds.slice(1))await db.prepare(stmt.trim()).run();
}
const waitFor=async tester=>{
 for(let i=0;i<60;i++){if(await tester())return;await delay(100)}
 assert.fail('Timed out waiting for isolated queue');
};
for(const [automatic,extra] of [['false',{}],['true',{}],['false',{QA_TEST_EXPIRES_AT:'2000-01-01T00:00:00Z'}]]){
 const mf=makeQA(automatic,extra);
 try{
  outbound=[];approved=0;
  const db=await mf.getD1Database('PUSH_DB');await install(db);
  assert.equal((await request(mf,'config')).status,503,'ordinary subscriber DB, lacking QA marker, is rejected');
  assert.equal((await request(mf,'subscription','PUT',regBody)).status,503);
  await mark(db);
  if(extra.QA_TEST_EXPIRES_AT||automatic==='true'){
   assert.equal((await request(mf,'config')).status,503,'expiry or background-auto enablement closes the worker');
   assert.equal((await request(mf,'test','POST')).status,503);
   assert.deepEqual(outbound,[]);continue;
  }
  assert.equal((await request(mf,'config')).status,200);
  assert.equal((await request(mf,'subscription','PUT',regBody,token,'https://wetter-warning-preview.local-test.workers.dev/api/weather-push/')).status,503);
  assert.equal((await request(mf,'subscription','PUT',regBody,token,api,'https://wrong.test')).status,403);
  assert.equal((await request(mf,'subscription','PUT',regBody,otherToken)).status,403);
  assert.equal((await request(mf,'subscription','PUT',{...regBody,subscription:{...subscription,endpoint:'https://fcm.googleapis.com/fcm/send/invalid'}})).status,400);
  assert.equal((await request(mf,'test','POST')).status,404,'provider must not be called before registration');
  const pv=await Promise.all([
   request(mf,'subscription','PUT',regBody),
   request(mf,'subscription','PUT',{...regBody,subscription:{...subscription,endpoint:endpoint+'-not-approved'}})
  ]);
  assert.deepEqual(pv.map(r=>r.status).sort(),[200,409],'same token cannot race two endpoint assignments');
  // If the second test request won the race, clear it locally and explicitly enroll the approved device.
  assert.equal((await request(mf,'subscription','DELETE')).status,200);
  assert.equal((await request(mf,'subscription','PUT',regBody)).status,200);
  await assert.rejects(db.prepare("INSERT INTO subscribers(id,subscription,places,min_level,updated) VALUES(?,?,'[]',2,1)").bind(otherId,JSON.stringify(subscription)).run(),/additional QA subscription forbidden/);
  const queue=await mf.getQueueProducer('PUSH_QUEUE');
  await queue.send({type:'scan',cycle,after:''}); // never scan an audience in QA
  await queue.send({type:'subscribers',cycle,ids:[id,otherId]});
  await queue.send({type:'subscribers',cycle,ids:[otherId]});
  await delay(1450);assert.deepEqual(outbound,[]);
  const row=()=>db.prepare('SELECT * FROM subscribers WHERE id=?').bind(id).first();
  await queue.send({type:'subscribers',cycle,ids:[id]});
  await delay(1450);assert.deepEqual(outbound,[]);assert.equal((await row()).last_cycle,0);
  assert.equal((await request(mf,'guided','POST')).status,503,'explicit guided flag is required');
  assert.equal((await request(mf,'test','POST',undefined,otherToken)).status,404);
  assert.equal((await request(mf,'test','POST')).status,404,'direct synthetic endpoint is absent');
  assert.equal(approved,0);
  assert.equal((await request(mf,'subscription','DELETE')).status,200);
  assert.equal(await row(),null);
  assert.equal((await request(mf,'test','POST')).status,404);
 }finally{await mf.dispose();}
}
assert.equal(outbound.length,0);
console.log('PASS: isolated iPhone workerd, dedicated DB marker, expiry, origin+device, Apple only, race guard, no audience scan, background auto rejected, no direct test, removal; no network.');

const guided=makeQA('false',{QA_GUIDED_ENABLED:'true'});
try {
 outbound=[];approved=0;decoded=[];
 const db=await guided.getD1Database('PUSH_DB');await install(db);await mark(db);
 assert.equal((await request(guided,'guided','POST',undefined,otherToken)).status,403);
 assert.equal((await request(guided,'guided','POST',undefined,token,api,'https://other.invalid')).status,403);
 assert.equal((await request(guided,'guided','POST')).status,409);
 assert.equal((await request(guided,'subscription','PUT',regBody)).status,200);
 let status=await (await request(guided,'guided')).json();
 assert.equal(status.registered,true);assert.equal(status.placesCount,2);assert.equal(status.freilingen,true);
 assert.equal((await request(guided,'subscription','PUT',{...regBody,places:[regBody.places[1]]})).status,200);
 assert.equal((await request(guided,'guided','POST')).status,409,'cannot start out of the declared test area');
 assert.equal((await request(guided,'subscription','DELETE')).status,200);
 status=await (await request(guided,'guided')).json();assert.equal(status.registered,false);
 assert.equal((await request(guided,'subscription','PUT',regBody)).status,200);
 const attempts=await Promise.all([request(guided,'guided','POST'),request(guided,'guided','POST')]);
 assert.deepEqual(attempts.map(r=>r.status).sort(),[200,202]);
 const scenario=()=>db.prepare('SELECT * FROM qa_push_scenario WHERE id=?').bind(id).first();
 const {started}=await scenario();
 const queue=await guided.getQueueProducer('PUSH_QUEUE');
 await queue.send({type:'guided',id:otherId,started,step:0});
 // Advance those exact messages without waiting ~135 seconds in CI. The
 // production delay and original user-queued first step remain unchanged.
 for(let step=0;step<3;step++){
  await queue.send({type:'guided',id,started,step});
  await waitFor(async()=>(await scenario()).step===step);
 }
 const done=await request(guided,'guided');assert.equal(done.status,200);assert.equal((await done.json()).state,'done');
 await queue.send({type:'guided',id,started,step:2});await delay(1450);
 assert.equal(approved,2);
 assert.deepEqual(decoded.map(d=>+d.title.match(/^TEST · Stufe ([2-5])/)[1]),[2,3]);
 assert.deepEqual(decoded.map(d=>d.tag),[2,3].map(x=>'wetternah-qa-level-'+x));
 for(const payload of decoded){
  assert.match(payload.body,/SIMULATION.*Keine reale Gefahr/);
  assert.match(payload.body,/Freilingen/);assert.doesNotMatch(payload.body,/Köln/);
  assert.equal(payload.url,origin+'/');
 }
 assert.ok(outbound.every(u=>u===endpoint));
}finally{await guided.dispose();}
console.log('PASS guided one-shot, token/origin/min-level, real selection/escalation/dedup, AES-decrypted TEST payloads L2/3 exactly once; control city excluded; no network');
