import assert from 'node:assert/strict';
import {createECDH,createHash,randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const require=createRequire(new URL('../cloudflare/push/package.json',import.meta.url));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare');
const webpush=require('web-push');
const origin='https://wetter-runtime.test', api=origin+'/api/weather-push/';
const endpoint='https://fcm.googleapis.com/fcm/send/local-runtime-fixture';
const key=webpush.generateVAPIDKeys();
const token=randomBytes(32).toString('base64url');
const id=createHash('sha256').update(token).digest('hex');
const client=createECDH('prime256v1');client.generateKeys();
const subscription={endpoint,keys:{p256dh:client.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}};
const places=[{name:'Freilingen',lon:7.84,lat:50.56},{name:'Köln',lon:6.96,lat:50.94}];
const grid={west:7.84,south:50.56,step:.02,nx:1,ny:1};
const time=new Date(Date.now()-30000).toISOString();
let providerRequests=0, unexpected=[], seen=[];
const mf=new Miniflare(convertV4MiniflareOptions({
 modules:true,scriptPath:resolve('worker.js'),
 script:readFileSync(process.argv[2]||'/tmp/wetter-push-build/worker.js','utf8').replace(/\n\/\/# sourceMappingURL=.*$/m,''),
 compatibilityDate:'2026-11-23',compatibilityFlags:['nodejs_compat'],
 bindings:{APP_ORIGIN:origin,APP_URL:origin+'/',VAPID_PUBLIC_KEY:key.publicKey,VAPID_PRIVATE_KEY:key.privateKey,VAPID_SUBJECT:'mailto:local-runtime@example.test'},
 d1Databases:{PUSH_DB:'runtime-fixture'},
 queueProducers:{PUSH_QUEUE:'push-runtime'},queueConsumers:{'push-runtime':{maxBatchSize:1,maxBatchTimeout:1,maxRetries:1}},
 ratelimits:{PUSH_RATE_LIMITER:{namespace_id:'12345',simple:{limit:30,period:60}}},
 async outboundService(req){
  const u=new URL(req.url);seen.push(req.url);
  // There is no network pass-through: even the encrypted provider request terminates here.
  if(u.href===endpoint){
   providerRequests++;
   assert.equal(req.method,'POST');assert.equal(req.headers.get('Content-Encoding'),'aes128gcm');
   assert.ok((await req.arrayBuffer()).byteLength>100);
   return new Response(null,{status:201});
  }
  if(u.hostname==='raw.githubusercontent.com'){
   if(u.pathname.endsWith('/radar-points.json.gz'))return Response.json({schema:1,product:'RY',intervalMinutes:5,time,grid:{...grid,scale:.01},amount:'AQA='});
   if(u.pathname.endsWith('/radar-phase.json.gz'))return Response.json({schema:1,product:'HymecNG',time,grid,classes:'BA=='});
   if(/\/details\/risk-[0-9]+-[0-9]+\.json\.gz$/.test(u.pathname))return new Response(null,{status:404});
   if(u.pathname.endsWith('/storm-tracks.json'))return new Response(null,{status:302,headers:{Location:'https://must-not-follow.test/'}});
  }
  unexpected.push(req.url);return new Response(null,{status:418});
 }
}));
const headers={Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json'};
const request=(path,method,body)=>mf.dispatchFetch(api+path,{method,headers,...(body===undefined?{}:{body:JSON.stringify(body)})});
try{
 const db=await mf.getD1Database('PUSH_DB');
 for(const stmt of readFileSync(new URL('../cloudflare/push/schema.sql',import.meta.url),'utf8').split(';').map(x=>x.trim()).filter(Boolean))await db.prepare(stmt).run();
 const queue=await mf.getQueueProducer('PUSH_QUEUE');
 const regBody={subscription,places,minLevel:2};
 const config=await request('config','GET');assert.equal(config.status,200);assert.equal((await config.json()).publicKey,key.publicKey);
 assert.equal((await request('subscription','PUT',regBody)).status,200);
 const find=async()=>db.prepare('SELECT * FROM subscribers WHERE id=?').bind(id).first();
 const registered=await find();assert.equal(JSON.parse(registered.places).length,2);
 const cycle=Math.floor(Date.now()/300000)*300;
 const waitFor=async predicate=>{
  for(let i=0;i<60;i++){if(await predicate())return;await delay(100)}
  assert.fail('Timed out waiting for local queue consumer');
 };
 await queue.send({type:'scan',cycle,after:''});
 await waitFor(async()=>(await find()).last_cycle===cycle);
 assert.equal(providerRequests,1,'observed upstream paths: '+seen.join(', '));
 const delivered=await find();
 assert.deepEqual(JSON.parse(delivered.state).map(e=>[e.placeName,e.kind,e.level]),[['Freilingen','ice',2]]);
 assert.equal((await request('subscription','PUT',regBody)).status,200);
 assert.equal((await find()).last_cycle,cycle);
 // Replay the same completed cycle and allow a full queue delivery window.
 await queue.send({type:'subscribers',cycle,ids:[id]});
 await delay(1250);
 assert.equal(providerRequests,1,'observed upstream paths: '+seen.join(', '));
 assert.equal((await request('test','POST')).status,200);
 assert.equal(providerRequests,2);
 assert.equal((await request('test','POST')).status,429);
 assert.equal((await find()).state,delivered.state);
 assert.equal((await request('subscription','DELETE')).status,200);
 assert.equal(await find(),null);
 assert.equal((await request('test','POST')).status,404);
 assert.equal(providerRequests,2);assert.deepEqual(unexpected,[]);
 assert.ok(seen.some(u=>u.includes('/storm-tracks.json')),'test also checks rejected source redirects');
 console.log('PASS: workerd / Miniflare, local D1 and Queue scan/consumer, two warning locations, Level-2 live ice fixture, encrypted provider handoff intercepted, duplicate replay, test cooldown and opt-out; no outbound network.');
}finally{await mf.dispose()}
