import assert from 'node:assert/strict';
import {activeCoordinatorHistory,isSourceRun,readyCandidates,recoverIFSMain} from '../cloudflare/ifs-main-early-recovery.mjs';
import {fullHour} from '../cloudflare/wetter-model-hourly.mjs';
const slot=Date.parse('2027-01-01T07:35:00Z'),run='2027-01-01T00:00:00Z';
const make=(p='pending',f='ready_hint')=>({state:'read_only_source_hints_not_publication',slot:new Date(slot).toISOString(),reports:['global 240h','regional 360h'].map(product=>({family:'IFS',product,provider:'ECMWF',run,primary:p,fallback:f}))});
assert.deepEqual(readyCandidates(make(),slot).map(x=>[x.id,x.source]),[['ifs-de','0.25'],['ifs','0.25']]);
assert(readyCandidates(make('unknown'),slot).length===0);assert(readyCandidates(make('pending','unknown'),slot).length===0);assert(!readyCandidates(make(),slot+1).length);
let state=new Map(),posts=[],external=39,active=[],ambiguous=false;const opts={report:make(),slot,clock:()=>slot+1500,remaining:()=>50-external,peek:async k=>state.get(k)??null,claim:async(k,v)=>{if((state.get(k)??-1)>=v)return false;state.set(k,v);return true},history:()=>activeCoordinatorHistory(async status=>{external++;const runs=active.filter(r=>r.status===status);return {total_count:runs.length,workflow_runs:runs}}),dispatch:async input=>{external++;posts.push(input);if(ambiguous)throw Error('ambiguous POST')}};
assert.equal((await recoverIFSMain(opts)).state,'dispatch_sent_not_publication');assert.equal(external,50);assert.equal(JSON.parse(posts[0].probe_products)[0],'ifs-de');
external=39;assert.equal((await recoverIFSMain(opts)).state,'dispatch_sent_not_publication');assert.equal(JSON.parse(posts[1].probe_products)[0],'ifs');
external=39;assert.equal((await recoverIFSMain(opts)).state,'unchanged_or_unknown');assert.equal(posts.length,2);
external=39;assert.equal((await recoverIFSMain({...opts,report:make('ready_hint')})).state,'dispatch_sent_not_publication');assert.equal(posts.length,3);assert.equal(external,50);
external=40;const before=state.size;assert.equal((await recoverIFSMain({...opts,report:make('ready_hint')})).state,'budget_deferred');assert.equal(state.size,before);
external=39;active=[{id:1,status:'in_progress',event:'workflow_dispatch',created_at:new Date(slot).toISOString()}];assert.equal((await recoverIFSMain({...opts,report:make('ready_hint')})).state,'coordinator_active');assert.equal(posts.length,3);
external=39;active=[];ambiguous=true;assert.equal((await recoverIFSMain({...opts,report:make('ready_hint')})).state,'dispatch_or_history_failed');assert.equal(posts.length,4);external=39;assert.equal((await recoverIFSMain({...opts,report:make('ready_hint')})).state,'unchanged_or_unknown');assert.equal(posts.length,4);
await assert.rejects(activeCoordinatorHistory(async()=>({total_count:100,workflow_runs:[]})));
const source={status:'in_progress',event:'workflow_dispatch',created_at:new Date(slot).toISOString(),display_title:'WetterNah model control source_probe '+new Date(slot).toISOString()};assert(isSourceRun(source));assert(!isSourceRun({...source,display_title:'WetterNah model control source_probe unknown'}));
const hour=Date.parse('2027-01-01T08:00:00Z');let hp=[];const hrs={slot:hour,now:hour+1000,enabled:true,reserve:async()=>true,github:async(t,m,input)=>{if(m==='GET')return {workflow_runs:t.workflow==='model-hourly.yml'?[source]:[]};hp.push(t.workflow);}};
await fullHour(hrs);assert.deepEqual(hp,['mobile-eps.yml']);hp=[];await fullHour({...hrs,earlyIFS:true});assert.deepEqual(hp.sort(),['mobile-eps.yml','model-hourly.yml']);
console.log('PASS fallback and native generation dedup, 50 external request ceiling, missing/unknown/active history, ambiguous POST no retry, :00 mandatory queue, default unchanged');
// Exercise actual Worker entrypoint, both modular and exact bundle. Negative
// HTTP redirects are not followed on the deployed compatibility date.
const candidates=[await import('../cloudflare/wetter-model-hourly.mjs'),await import('../cloudflare/bundles/wetter-model-hourly.bundle.mjs')];
async function simulate(m){
 let now=slot+1000,heads=0,gets=0,posts=[],db=new Map(),logs=[];const previous={now:Date.now,fetch:globalThis.fetch,log:console.log};
 try{Date.now=()=>now;console.log=(...r)=>logs.push(r);globalThis.fetch=async (u,o)=>{
  if(o.method==='HEAD'){heads++;assert.equal(o.redirect,'manual');return new Response(null,{status:u.includes('/0p1/')?404:200});}
  assert.equal(o.redirect,'manual');if(o.method==='GET'){gets++;return Response.json({total_count:0,workflow_runs:[]},{headers:{'x-ratelimit-remaining':'4999'}});}
  posts.push(JSON.parse(o.body));return new Response(null,{status:204});
 };const env={MODEL_HOURLY_ENABLED:'true',MODEL_IFS_EARLY_RECOVERY_ENABLED:'true',GITHUB_TOKEN:'stub',MODEL_RECOVERY_DB:{prepare:sql=>({bind:(key,value)=>({first:async()=>db.has(key)?{slot_ms:db.get(key)}:null,run:async()=>{if(db.has(key)&&db.get(key)>=value)return {success:true,meta:{changes:0}};db.set(key,value);return {success:true,meta:{changes:1}};}})})}};
  const caps={cron:'*/5 * * * *',scheduledTime:slot};await m.default.scheduled(caps,env);assert.equal(heads,39);assert.equal(gets,10);assert.equal(posts.length,1);assert.equal(heads+gets+posts.length,50);assert.equal(JSON.parse(posts[0].inputs.probe_products)[0],'ifs-de');await m.default.scheduled(caps,env);assert.equal(posts.length,1);assert.equal(heads,39);return {heads,gets,posts,logs,db:[...db]};
 }finally{Date.now=previous.now;globalThis.fetch=previous.fetch;console.log=previous.log;}
}
assert.deepEqual(await simulate(candidates[0]),await simulate(candidates[1]));console.log('PASS actual scheduled modular/bundle entrypoint, 39+10+1=50 external calls, duplicate suppressed');
// Real Jan 1 EU 06 source availability: 0h 08:38:34Z, 48h 08:50:26Z,
// 120h 09:09:04Z. Replay source status without dispatching anything live.
const {readyNativeGroups}=await import('../cloudflare/ifs-main-early-recovery.mjs');
const {allSourceShadow,sourcePlan}=await import('../cloudflare/all-model-source-probe.mjs');
const euSlot=Date.parse('2027-01-01T09:15:00Z'),euRun='2027-01-01T06:00:00.000Z';
const expectedEU=new Set(sourcePlan(euSlot).filter(x=>x.family==='ICON-EU'&&x.run===Date.parse(euRun)).flatMap(x=>x.checks));
function euHead(url,complete){return new Response(null,{status:expectedEU.has(url)&&(!url.includes('PT120H')||complete)?200:404});}
const oldHint=await allSourceShadow({slot:euSlot,now:euSlot+1000,head:async url=>euHead(url,false)});
assert.equal(readyNativeGroups(oldHint,euSlot).length,0,'48h source must not admit 120h native products');
const freshHint=await allSourceShadow({slot:euSlot,now:euSlot+1000,head:async url=>euHead(url,true)});
assert.deepEqual(readyNativeGroups(freshHint,euSlot).map(c=>c.ids),[['icon-eu-de','icon-eu']]);
assert.equal(readyNativeGroups({...freshHint,reports:[...freshHint.reports,...freshHint.reports]},euSlot).length,0);
assert.equal(readyNativeGroups({...freshHint,reports:freshHint.reports.map(r=>({...r,run:'2027-01-01T00:00:00.000Z'}))},euSlot).length,0);
const allReady=await allSourceShadow({slot:euSlot,now:euSlot+1000,head:async()=>new Response(null,{status:200})});
assert.deepEqual(new Set(readyNativeGroups(allReady,euSlot).flatMap(c=>c.ids)),new Set(['icon-d2','icon-d2-de','icon-eu','icon-eu-de','gfs','gfs-de','aifs','aifs-ens-control','ifs-short','ifs-short-de']));
async function simulateNative(m){
 let now=euSlot-2*300000+1000,heads=0,gets=0,posts=[],db=new Map(),logs=[],complete=false;const previous={now:Date.now,fetch:globalThis.fetch,log:console.log};
 try{Date.now=()=>now;console.log=(...r)=>logs.push(r);globalThis.fetch=async (u,o)=>{
  if(o.method==='HEAD'){heads++;assert.equal(o.redirect,'manual');return euHead(u,complete);}
  assert.equal(o.redirect,'manual');if(o.method==='GET'){gets++;return Response.json({total_count:0,workflow_runs:[]},{headers:{'x-ratelimit-remaining':'4999'}});}
  posts.push(JSON.parse(o.body));return new Response(null,{status:204});
 };const env={MODEL_HOURLY_ENABLED:'true',MODEL_NATIVE_EARLY_RECOVERY_ENABLED:'true',GITHUB_TOKEN:'stub',MODEL_RECOVERY_DB:{prepare:sql=>({bind:(key,value)=>({first:async()=>db.has(key)?{slot_ms:db.get(key)}:null,run:async()=>{if(db.has(key)&&db.get(key)>=value)return {success:true,meta:{changes:0}};db.set(key,value);return {success:true,meta:{changes:1}};}})})}};
  const caps={cron:'*/5 * * * *',scheduledTime:euSlot-2*300000};await m.default.scheduled(caps,env);assert.equal(gets,0);assert.equal(posts.length,0);assert.equal(heads,40);assert.equal(db.get('source-shadow/eu0-known-v1'),Date.parse(euRun));
  // 09:10: the terminal sentinel has become available; cached 0h existence
  // avoids only one external request. Actual 39+10+1 ceiling retained.
  complete=true;now+=300000;const before=heads;const at={...caps,scheduledTime:caps.scheduledTime+300000};await m.default.scheduled(at,env);assert.equal(gets,10);assert.equal(posts.length,1);assert.equal(heads-before,39);assert.equal(heads-before+gets+posts.length,50);assert.deepEqual(JSON.parse(posts[0].inputs.probe_products),['icon-eu-de','icon-eu']);const firstHeads=heads;await m.default.scheduled(at,env);assert.equal(posts.length,1);assert.equal(heads,firstHeads);now+=300000;await m.default.scheduled({...at,scheduledTime:at.scheduledTime+300000},env);assert.equal(posts.length,1,'same EU06 generation not dispatched again at next tick');return {heads,gets,posts,logs,db:[...db]};
 }finally{Date.now=previous.now;globalThis.fetch=previous.fetch;console.log=previous.log;}
}
assert.deepEqual(await simulateNative(candidates[0]),await simulateNative(candidates[1]));console.log('PASS actual EU06 late-source fixture, full 120h gate, both native domains in one request, no repeat, all native lane routing, bundle parity');
