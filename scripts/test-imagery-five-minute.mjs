import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {IMAGERY_CRON,scheduledImagerySlot,imageryForSlot} from '../cloudflare/imagery-five-minute.mjs';
import * as modular from '../cloudflare/wetter-model-hourly.mjs';
import * as bundled from '../cloudflare/bundles/wetter-model-hourly.bundle.mjs';
const MIN=60000,TICK=5*MIN,t0=Date.parse('2027-01-01T07:01:00Z'),now=t0+2000,c={cron:IMAGERY_CRON,scheduledTime:t0};
assert.equal(scheduledImagerySlot(c,now),t0);assert.equal(scheduledImagerySlot({...c,scheduledTime:t0+59999},t0+60000),t0);
assert.equal(scheduledImagerySlot({...c,scheduledTime:t0+MIN},t0+MIN),null);assert.equal(scheduledImagerySlot(c,t0+TICK),null);assert.equal(scheduledImagerySlot({...c,cron:'*/5 * * * *'},now),null);assert.equal(scheduledImagerySlot(c,t0-1),null);
assert.equal(modular.triggerKind(c),'imagery');assert.equal(modular.scheduledSourceSlot(c,now),null);assert.equal(modular.scheduledHour(c,now),null);
const config=JSON.parse(readFileSync(new URL('../cloudflare/wrangler-model-hourly.jsonc',import.meta.url),'utf8'));assert.deepEqual(config.triggers.crons,['0 * * * *','*/5 * * * *',IMAGERY_CRON]);assert.equal(config.vars.MODEL_HOURLY_ENABLED,'false');
const run=(status='completed',age=2,event='workflow_dispatch',id=4)=>({id,event,status,created_at:new Date(t0-age*MIN).toISOString()});
function make({history=[],fail=null,reserveResult=true,clock=()=>now}={}){
 const calls=[],keys=new Map();let hist=0;
 return {calls,keys,args:{slot:t0,now,enabled:true,clock,github:async(t,m,inputs)=>{assert.deepEqual(t,{repo:'colinheinz07-spec/Wetter-App',workflow:'live-imagery.yml'});calls.push(m);if(fail===m)throw Error('fixture');if(m==='GET')return {workflow_runs:typeof history==='function'?history(hist++):history};assert.deepEqual(inputs,{});},reserve:async(key,slot)=>{calls.push('lock');assert(key.includes('central-imagery'));if(reserveResult!==true)return reserveResult;if((keys.get(key)||0)>=slot)return false;keys.set(key,slot);return true;}}};
}
let m=make();assert.equal((await imageryForSlot(m.args)).state,'dispatch_sent_not_publication');assert.deepEqual(m.calls,['GET','lock','GET','POST']);assert.equal((await imageryForSlot(m.args)).state,'already_claimed');assert.equal(m.calls.filter(x=>x==='POST').length,1);
assert.equal((await imageryForSlot({...m.args,slot:t0+TICK,now:now+TICK,clock:()=>now+TICK})).state,'dispatch_sent_not_publication');
m=make({history:[run('queued')]});assert.equal((await imageryForSlot(m.args)).state,'already_running');assert.deepEqual(m.calls,['GET']);
m=make({history:[run('completed',-0.01,'schedule')]});assert.equal((await imageryForSlot(m.args)).state,'already_started');assert.deepEqual(m.calls,['GET']);
m=make({history:j=>j===0?[]:[run('in_progress')]});assert.equal((await imageryForSlot(m.args)).state,'already_running');assert.deepEqual(m.calls,['GET','lock','GET']);
m=make({history:[run('queued',2,'pull_request')]});assert.equal((await imageryForSlot(m.args)).state,'dispatch_sent_not_publication');
m=make({history:[{}]});assert.equal((await imageryForSlot(m.args)).state,'failed_or_unknown');assert.deepEqual(m.calls,['GET']);
m=make({reserveResult:null});assert.equal((await imageryForSlot(m.args)).state,'lock_unavailable');assert.deepEqual(m.calls,['GET','lock']);
m=make({fail:'POST'});assert.equal((await imageryForSlot(m.args)).state,'failed_or_unknown');assert.equal((await imageryForSlot(m.args)).state,'already_claimed');assert.equal(m.calls.filter(x=>x==='POST').length,1);
m=make();const parallel=await Promise.all([imageryForSlot(m.args),imageryForSlot(m.args)]);assert.deepEqual(parallel.map(x=>x.state).sort(),['already_claimed','dispatch_sent_not_publication']);
let reads=0;m=make({clock:()=>++reads<3?now:t0+TICK});assert.equal((await imageryForSlot(m.args)).state,'expired_before_dispatch');assert.equal(m.calls.filter(x=>x==='POST').length,0);
m=make();assert.equal((await imageryForSlot({...m.args,enabled:false})).state,'disabled');assert.equal(m.calls.length,0);
// Exercise actual Worker handlers in both modular and deterministic bundles.
async function handler(w){const values=new Map(),changes=[],logs=[];let time=now;const orig={fetch:globalThis.fetch,now:Date.now,log:console.log};const db={prepare:()=>({bind:(k,v)=>({run:async()=>{if((values.get(k)||0)>=v)return {success:true,meta:{changes:0}};values.set(k,v);return {success:true,meta:{changes:1}};}})})};try{Date.now=()=>time;console.log=(...args)=>logs.push(args);globalThis.fetch=async (url,opt)=>{changes.push([url,opt.method]);assert(url.includes('/Wetter-App/actions/workflows/live-imagery.yml'));return opt.method==='POST'?new Response(null,{status:204}):Response.json({workflow_runs:[]},{headers:{'x-ratelimit-remaining':'4999'}});};const env={MODEL_HOURLY_ENABLED:'true',GITHUB_TOKEN:'fixture',MODEL_RECOVERY_DB:db};await Promise.all([w.default.scheduled(c,env),w.default.scheduled(c,env)]);const health=await(await w.default.fetch(new Request('https://x/health'),env)).json();assert.equal(health.imageryCron,IMAGERY_CRON);assert.equal(health.imageryCronStatus,'expected_dashboard_configuration_not_asserted');assert.equal(changes.filter(x=>x[1]==='POST').length,1);assert.equal(values.size,1);assert.equal(logs.filter(x=>x[0]==='weather-live-imagery-five-minute').length,2);return {changes,values:[...values]};}finally{Date.now=orig.now;globalThis.fetch=orig.fetch;console.log=orig.log;}}
assert.deepEqual(await handler(modular),await handler(bundled));
console.log('PASS isolated imagery clock, persistent one-slot claim, two history guards, ambiguous retry bounded, same Worker and data importer, no model probe dispatch');
