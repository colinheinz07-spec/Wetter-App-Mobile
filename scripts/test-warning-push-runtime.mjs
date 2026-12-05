import assert from 'node:assert/strict';
import {createECDH,createHash,randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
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
const replayDir=process.argv[3];
const replay=replayDir?JSON.parse(readFileSync(new URL('./fixtures/push-real-replay-20261202.json',import.meta.url),'utf8')):null;
const packets=new Map();
for(const [file,{sha256}] of Object.entries(replay?.packets||{})){
 const buffer=readFileSync(resolve(replayDir,file));
 assert.equal(createHash('sha256').update(buffer).digest('hex'),sha256,file+' differs from immutable observed package');
 packets.set(file,buffer);
}
const replayNow=replay?Date.parse(replay.asOf):null;
if(replay){
 assert.ok(Number.isFinite(replayNow));
 const echo=JSON.parse(gunzipSync(packets.get('radar-points.json.gz')));
 const phase=JSON.parse(gunzipSync(packets.get('radar-phase.json.gz')));
 const point=replay.places[0];
 const index=({west,south,step,nx})=>Math.round((point.lat-south)/step)*nx+Math.round((point.lon-west)/step);
 assert.equal(echo.time,replay.radarSample.time);
 assert.equal(phase.time,replay.radarSample.phaseTime);
 assert.equal(Buffer.from(echo.amount,'base64').readInt16LE(index(echo.grid)*2)*echo.grid.scale,replay.radarSample.amount5MinMm);
 assert.equal(Buffer.from(phase.classes,'base64')[index(phase.grid)],replay.radarSample.phaseCode);
}
const places=replay?.places??[{name:'Freilingen',lon:7.84,lat:50.56},{name:'Köln',lon:6.96,lat:50.94}];
const expected=replay?.expected??[['Freilingen','ice',2]];
const grid={west:7.84,south:50.56,step:.02,nx:1,ny:1};
const time=new Date(Date.now()-30000).toISOString();
let providerRequests=0, unexpected=[], seen=[];
const mf=new Miniflare(convertV4MiniflareOptions({
 modules:true,scriptPath:resolve('worker.js'),
 script:(replay?'globalThis.Date.now=()=>'+JSON.stringify(replayNow)+';\n':'')+readFileSync(process.argv[2]||'/tmp/wetter-push-build/worker.js','utf8').replace(/\n\/\/# sourceMappingURL=.*$/m,''),
 compatibilityDate:'2026-11-23',compatibilityFlags:['nodejs_compat'],
 bindings:{PUSH_AUTOMATIC_ENABLED:process.env.WETTERNAH_TEST_PAUSED==='1'?'false':'true',APP_ORIGIN:origin,APP_URL:origin+'/',VAPID_PUBLIC_KEY:key.publicKey,VAPID_PRIVATE_KEY:key.privateKey,VAPID_SUBJECT:'mailto:local-runtime@example.test'},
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
   const pinned=packets.get(u.pathname.split('/').at(-1));
   if(pinned)return new Response(pinned);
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
 const cycle=Math.floor((replayNow??Date.now())/300000)*300;
 const waitFor=async predicate=>{
  for(let i=0;i<60;i++){if(await predicate())return;await delay(100)}
  assert.fail('Timed out waiting for local queue consumer');
 };
 if(process.env.WETTERNAH_TEST_PAUSED==='1'){
  await queue.send({type:'scan',cycle,after:''});
  await queue.send({type:'subscribers',cycle,ids:[id]});
  await delay(1600);
  assert.deepEqual(await find(),registered,'paused workerd queue did not alter delivery or subscription state');
  assert.deepEqual(seen,[],'paused workerd queue made no upstream or provider request');
  assert.equal((await request('subscription','PUT',{...regBody,minLevel:3})).status,200);
  assert.equal((await find()).min_level,3,'registration update works during pause');
  assert.equal((await request('test','POST')).status,404);
  assert.equal((await request('subscription','DELETE')).status,200);
  assert.equal(await find(),null);
  console.log('PASS: workerd / D1 / Queue pause; no upstream/provider call, no changes to warning state, subscription maintenance unaffected.');
 }else{
 await queue.send({type:'scan',cycle,after:''});
 await waitFor(async()=>(await find()).last_cycle===cycle);
 assert.equal(providerRequests,1,'observed upstream paths: '+seen.join(', '));
 const delivered=await find();
 const state=JSON.parse(delivered.state);
 assert.deepEqual(state.map(e=>[e.placeName,e.kind,e.level]),expected);
 if(replay){
  assert.equal(state[0].start,Date.parse(replay.radarSample.time)/1000);
  const displayRate=(replay.radarSample.amount5MinMm*12).toLocaleString('de-DE',{maximumFractionDigits:1});
  assert.ok(state[0].details.includes(displayRate+' l/m²/h (aus 5 min, keine Stundensumme)'));
  assert.match(state[0].summary,/nicht direkt gemessen/);
  assert.equal(state[0].source,'DWD Radar / HymecNG');
 }
 assert.equal((await request('subscription','PUT',regBody)).status,200);
 assert.equal((await find()).last_cycle,cycle);
 // Replay the same completed cycle and allow a full queue delivery window.
 await queue.send({type:'subscribers',cycle,ids:[id]});
 await delay(1250);
 assert.equal(providerRequests,1,'observed upstream paths: '+seen.join(', '));
 assert.equal((await request('test','POST')).status,404,'ordinary subscriptions cannot dispatch synthetic messages');
 assert.equal(providerRequests,1);
 assert.equal((await find()).state,delivered.state);
 // The server should adopt the new selected-place list instead of the old location.
 const quietPlace=places.find(q=>q.name!==expected[0][0]);
 assert.ok(quietPlace,'fixture must contain a second place outside the warning footprint');
 assert.equal((await request('subscription','PUT',{...regBody,places:[quietPlace]})).status,200);
 assert.deepEqual(JSON.parse((await find()).places).map(q=>q.name),[quietPlace.name]);
 await queue.send({type:'scan',cycle,after:''});
 await waitFor(async()=>(await find()).last_cycle===cycle);
 assert.equal(providerRequests,1,'no push to a removed warning location');
 assert.equal((await request('subscription','DELETE')).status,200);
 assert.equal(await find(),null);
 await queue.send({type:'subscribers',cycle,ids:[id]});
 await delay(1250);
 assert.equal(providerRequests,1,'pending jobs cannot notify an already removed subscription');
 assert.equal((await request('subscription','PUT',regBody)).status,200);
 assert.equal(JSON.parse((await find()).places).length,2,'a fresh registration succeeds after opt-out');
 assert.equal((await request('test','POST')).status,404);
 assert.equal(providerRequests,1);assert.deepEqual(unexpected,[]);
 assert.ok(seen.some(u=>u.includes('/storm-tracks.json')),'test also checks the storm packet route');
 if(replay)console.log('OBSERVED REPLAY '+JSON.stringify({asOf:replay.asOf,sample:replay.radarSample,place:state[0].placeName,kind:state[0].kind,level:state[0].level,start:new Date(state[0].start*1000).toISOString(),details:state[0].details}));
 console.log('PASS: workerd / Miniflare, local D1 and Queue scan/consumer, two warning locations, Level-2 ice detection, encrypted provider handoff intercepted, duplicate replay, location change, opt-out and re-registration, synthetic sends blocked in normal worker; no outbound network.');
 }
}finally{await mf.dispose()}
