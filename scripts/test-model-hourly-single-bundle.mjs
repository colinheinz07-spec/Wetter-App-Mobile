import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
import {build} from './build-model-hourly-single-bundle.mjs';
import * as modular from '../cloudflare/wetter-model-hourly.mjs';
import * as bundled from '../cloudflare/bundles/wetter-model-hourly.bundle.mjs';
const file=readFileSync(new URL('../cloudflare/bundles/wetter-model-hourly.bundle.mjs',import.meta.url),'utf8');
assert.equal(build(),file);assert.deepEqual(Object.keys(modular),Object.keys(bundled));
// Exact inverse of the unused formal argument declarations and provenance banner:
// assert parity with the active 006d9fc0 version, not only new modular code.
const old=file.replace("peekCooldown=async(_provider)=>null,writeCooldown=async(_provider,_until)=>{}","peekCooldown=async()=>null,writeCooldown=async()=>{}").replace("// Deterministic bundle: PR209 e38a1e32c800aa44053ea0cbe315ae992ace8d3f plus callback arity correction.","// Deterministic bundle: Wetter-App-Mobile commit e38a1e32c800aa44053ea0cbe315ae992ace8d3f.");
assert.equal(crypto.createHash('sha256').update(old).digest('hex'),'cf188e1edb21f19a20ab90ef625b724a39f8ba4554166a5c69ab077900b68e3c');
assert(file.includes("peekCooldown=async(_provider)=>null,writeCooldown=async(_provider,_until)=>{}"));
const previous=await import('data:text/javascript;base64,'+Buffer.from(old).toString('base64'));
assert.deepEqual(Object.keys(previous),Object.keys(bundled));
const slot=Date.parse('2026-12-27T17:00:00Z'),T=300000,H=3600000;
const hourly={cron:'0 * * * *',scheduledTime:slot},source={cron:'*/5 * * * *',scheduledTime:slot};
async function simulate(m,scenario){
 let now=slot+1000,heads=[],posts=[],gets=[],logs=[],values=new Map();
 const db={prepare:sql=>({bind:(key,value)=>({
  first:async()=>values.has(key)?{slot_ms:values.get(key)}:null,
  run:async()=>{if(values.has(key)&&values.get(key)>=value)return {success:true,meta:{changes:0}};values.set(key,value);return {success:true,meta:{changes:1}};}
 })})};
 const orig={fetch:globalThis.fetch,now:Date.now,log:console.log};
 try{
  Date.now=()=>now;console.log=(...args)=>logs.push(args);
  globalThis.fetch=async (url,options)=>{
   if(options.method==='HEAD'){
    heads.push([now,url]);if(scenario==='fallback'&&url.includes('0p1'))return new Response(null,{status:404});
    if(scenario==='blocked'&&url.includes('ecmwf'))return new Response(null,{status:429,headers:{'Retry-After':'2400'}});
    if(scenario==='timeout')throw Error('timeout');
    return new Response(null,{status:200});
   }
   assert(url.includes('api.github.com'));
   if(options.method==='POST'){posts.push([now,url]);return new Response(null,{status:204});}
   gets.push([now,url]);return Response.json({workflow_runs:[]},{headers:{'x-ratelimit-remaining':'4999'}});
  };
  const env={MODEL_HOURLY_ENABLED:'true',GITHUB_TOKEN:'stub',MODEL_RECOVERY_DB:db};
  const health=await (await m.default.fetch(new Request('https://x/health'),env)).json();
  await Promise.all([m.default.scheduled(hourly,env),m.default.scheduled(source,env),m.default.scheduled(source,env)]);
  await m.default.scheduled(hourly,env);
  await m.default.scheduled(source,env);
  assert.equal(posts.length,2);
  if(scenario==='blocked'){now+=T;await m.default.scheduled({...source,scheduledTime:slot+T},env);}
  // Stale and unknown triggers do not dispatch or poll sources.
  now=slot+H;await m.default.scheduled(source,env);await m.default.scheduled({cron:'5-55/5 * * * *',scheduledTime:slot},env);
  return {health,heads:heads.map(JSON.stringify).sort(),posts:posts.map(JSON.stringify).sort(),gets:gets.map(JSON.stringify).sort(),logs:logs.map(JSON.stringify).sort(),db:[...values].sort()};
 }finally{Date.now=orig.now;globalThis.fetch=orig.fetch;console.log=orig.log;}
}
for(const s of ['all','fallback','blocked','timeout']){
 const before=await simulate(modular,s),after=await simulate(bundled,s);assert.deepEqual(after,before,'Bundle behavior differs: '+s);assert.deepEqual(after,await simulate(previous,s),'Behavior differs from active production bundle: '+s);
 const hs=after.heads.map(x=>JSON.parse(x));
 if(s==='all'||s==='timeout')assert.equal(hs.length,34);
 if(s==='fallback')assert.equal(hs.length,40);
 if(s==='blocked'){
  assert.equal(hs.filter(([_,u])=>u.includes('ecmwf')).length,1);
  assert.equal(hs.filter(([_,u])=>u.includes('opendata')).length,30);
  assert.equal(hs.filter(([_,u])=>u.includes('noaa')).length,6);
  assert(after.db.some(([k,v])=>k==='source-shadow/cooldown/ECMWF'&&v===slot+1000+2400000));
 }
 console.log(s+': parity, '+hs.length+' HEADs total; '+after.posts.length+' hourly dispatches; no source dispatch');
}
assert.equal(bundled.scheduledHour(hourly,slot+1000),modular.scheduledHour(hourly,slot+1000));
assert.equal(bundled.scheduledSourceSlot(source,slot+1000),modular.scheduledSourceSlot(source,slot+1000));
console.log('PASS exact-source SHA assertions, deterministic bundle bytes, exports and real scheduled-handler parity.');
