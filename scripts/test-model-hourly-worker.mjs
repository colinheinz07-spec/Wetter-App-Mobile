import assert from 'node:assert/strict';
import worker,{fullHour,TARGETS} from '../cloudflare/wetter-model-hourly.mjs';
const slot=Date.parse('2026-12-16T10:00:00Z'),calls=[],claims=new Set();
let history=[],fail=null;
const opts={slot,now:slot+1000,enabled:true,
 github:async(t,method,inputs)=>{if(method==='GET')return {workflow_runs:history};calls.push([t.workflow,inputs]);if(t.workflow===fail)throw Error('ambiguous post');},
 reserve:async(k,s)=>{const key=k+'/'+s;if(claims.has(key))return false;claims.add(key);return true;}};
assert.equal(TARGETS.length,2);
assert.equal((await fullHour({...opts,enabled:false})).status,'disabled');
assert.equal((await fullHour({...opts,slot:slot+1})).status,'invalid_or_expired_hour');
assert.equal(calls.length,0);
fail='model-hourly.yml';
let r=await fullHour(opts);
assert.equal(r.status,'degraded');
assert.equal(calls.length,2);
assert.equal(calls.find(c=>c[0]==='model-hourly.yml')[1].slot_utc,new Date(slot).toISOString());
await fullHour(opts);assert.equal(calls.length,2,'Ambiguous same-hour POST never repeated');
fail=null;
await fullHour({...opts,slot:slot+3600000,now:slot+3601000});assert.equal(calls.length,4,'next full hour retries');
history=[{status:'in_progress',event:'workflow_dispatch',created_at:new Date(slot).toISOString()}];
await fullHour({...opts,slot:slot+7200000,now:slot+7201000});assert.equal(calls.length,4);
const h=await worker.fetch(new Request('https://example.test/health'),{});assert.equal(h.status,503);
console.log('PASS exact hourly clock, all targets, isolation, duplicate/ambiguous protection, next-hour retry, no public dispatch');
