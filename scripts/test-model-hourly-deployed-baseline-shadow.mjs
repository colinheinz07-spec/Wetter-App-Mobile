import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
import * as m from '../cloudflare/wetter-model-hourly.mjs';
const baseline=new URL('../docs/production-baselines/2026-12-27-37aa1088/',import.meta.url);
const hash=name=>crypto.createHash('sha256').update(readFileSync(new URL(name,baseline))).digest('hex');
assert.equal(hash('wetter-model-hourly.mjs'),'fdaede2a870f0d7134ac817792cdd3fb56f2bec95217dee9b7d751dfff83c9a7');
assert.equal(hash('model-recovery-lock.mjs'),'4f5fc46ad5c324bdc0c85795f6513a574eebf01aaf0aaba7a7ec53066cfc01f8');
const slot=Date.parse('2026-12-27T17:00:00Z'),now=slot+1000, hourly={cron:'0 * * * *',scheduledTime:slot},source={cron:'*/5 * * * *',scheduledTime:slot};
assert.equal(m.triggerKind(hourly),'hourly');assert.equal(m.triggerKind(source),'source');
assert.equal(m.scheduledHour(hourly,now),slot);assert.equal(m.scheduledHour(source,now),null);
assert.equal(m.scheduledSourceSlot(source,now),slot);assert.equal(m.scheduledSourceSlot(hourly,now),null);
assert.equal(m.scheduledSourceSlot(source,slot+300000),null);assert.equal(m.scheduledSourceSlot({...source, scheduledTime:slot+61000},slot+62000),null);
assert.equal(m.triggerKind({cron:'5-55/5 * * * *'}),'unknown');
const lockKeys=new Map(),claim=async(k,v)=>{if((lockKeys.get(k)||0)>=v)return false;lockKeys.set(k,v);return true;},called=[];
const head=async u=>{called.push(u);return {status:200,headers:{get:()=>null}}};
let post=0;const github=async(t,method)=>{if(method==='POST')post++;return {workflow_runs:[]};};
const args={controller:source,now,enabled:true,head,peekCooldown:async()=>null,writeCooldown:async()=>{},claim};
const [x,y,z]=await Promise.all([m.shadowForSlot(args),m.shadowForSlot(args),m.fullHour({slot,now,enabled:true,github,reserve:claim})]);
assert.equal(x.state,'read_only_source_hints_not_publication');assert.equal(y.state,'already_claimed');assert.equal(z.status,'checked');assert.equal(post,2);assert.equal(called.length,34);assert.equal(called.length,new Set(called).size);
assert.equal((await m.shadowForSlot({...args,claim:async()=>null})).state,'lock_unavailable');
assert.equal((await m.shadowForSlot({...args,controller:hourly})).state,'invalid_slot');
assert.equal((await m.shadowForSlot({...args,enabled:false})).state,'disabled');
assert.equal((await m.fullHour({slot,now,enabled:true,github,reserve:claim})).results.every(x=>x.state==='already_claimed'),true);assert.equal(post,2);
let health=await m.default.fetch(new Request('https://x/health'),{MODEL_HOURLY_ENABLED:'true',GITHUB_TOKEN:'stub',MODEL_RECOVERY_DB:{prepare(){}}});assert.equal(health.status,200);assert.equal((await health.json()).sourceProbeCronStatus,'expected_dashboard_configuration_not_asserted');
// Exercise actual scheduled handlers at the same :00 instant, not only helpers.
const values=new Map();
const db={prepare:sql=>({bind:(key,value)=>({
 first:async()=>values.has(key)?{slot_ms:values.get(key)}:null,
 run:async()=>{if(values.has(key)&&values.get(key)>=value)return {success:true,meta:{changes:0}};values.set(key,value);return {success:true,meta:{changes:1}};}
})})};
const originalFetch=globalThis.fetch, originalNow=Date.now, originalLog=console.log;let heads=0,posts=0,gets=0;const logs=[];
try{
 Date.now=()=>now;console.log=(...args)=>logs.push(args);
 globalThis.fetch=async (url,options)=>{
  if(options.method==='HEAD'){heads++;assert(!url.includes('github'));return new Response(null,{status:200});}
  assert(url.includes('api.github.com'));
  if(options.method==='POST'){posts++;return new Response(null,{status:204});}
  gets++;return Response.json({workflow_runs:[]},{headers:{'x-ratelimit-remaining':'4999'}});
 };
 const env={MODEL_HOURLY_ENABLED:'true',GITHUB_TOKEN:'stub',MODEL_RECOVERY_DB:db};
 await Promise.all([m.default.scheduled(hourly,env),m.default.scheduled(source,env),m.default.scheduled(source,env)]);
 assert.equal(heads,34);assert.equal(posts,2);assert.equal(gets,4);
 assert.equal(logs.filter(l=>l[0]==='weather-model-source-hints').length,2);
 assert.equal(logs.filter(l=>l[0]==='weather-model-hourly-summary').length,1);
 await m.default.scheduled(source,env);assert.equal(heads,34);assert.equal(posts,2);
 await m.default.scheduled(hourly,env);assert.equal(posts,2);
}finally{Date.now=originalNow;globalThis.fetch=originalFetch;console.log=originalLog;}
console.log(JSON.stringify({hashesVerified:2,uniqueSourceHEADs:called.length,sourceReports:x.reports.length,hourlyDispatches:posts,collisionAndRepeat:'pass',scheduledHandler:'pass',health:'pass'}));
