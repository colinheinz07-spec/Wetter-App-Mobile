import assert from 'node:assert/strict';
import worker,{fullHour,scheduledHour,TARGETS} from '../cloudflare/wetter-model-hourly.mjs';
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
const at=(scheduledTime,cron='0 * * * *')=>({scheduledTime,cron});
assert.equal(scheduledHour(at(slot), slot+1000),slot);
assert.equal(scheduledHour(at(slot+17374),slot+17500),slot);
assert.equal(scheduledHour(at(slot+59999),slot+59999),slot);
assert.equal(scheduledHour(at(slot+60000),slot+60001),null);
assert.equal(scheduledHour(at(slot+17374),slot+17373),null);
assert.equal(scheduledHour(at(slot),slot+3600000),null);
assert.equal(scheduledHour(at(slot,'*/5 * * * *'),slot+1000),null);
assert.equal(scheduledHour(at(String(slot)),slot+1000),null);
assert.equal(scheduledHour(at(slot/1000),slot+1000),null);
assert.equal(scheduledHour({},slot+1000),null);
const h=await worker.fetch(new Request('https://example.test/health'),{});assert.equal(h.status,503);
console.log('PASS exact hourly clock, all targets, isolation, duplicate/ambiguous protection, next-hour retry, no public dispatch');

// Native IFS short source hints are separate from the mandatory full hour.
const {sourceTick,sourceSlot,hourHistory,SOURCE_CRON,shadowTick}=await import('../cloudflare/ifs-short-source-probe.mjs');
const {readRecoverySlot}=await import('../cloudflare/model-recovery-lock.mjs');
let sourceTime=Date.parse('2026-12-26T02:40:00Z'),headCount=0,peekCount=0,claimCount=0,historyCount=0,dispatchCount=0,d1=new Map(),actions=[];
function make({statuses={},history=[],fail=null,peekFail=false}={}){return{slot:sourceTime,now:sourceTime+1000,enabled:true,head:async u=>{headCount++;let key=/-([0-9]+)h-oper-fc-([a-z]+).index$/.exec(u);return{status:statuses[key[1]+key[2]]??200}},peek:async k=>{peekCount++;if(peekFail)throw Error('lock read');return d1.get(k)??null},claim:async(k,v)=>{claimCount++;if(d1.has(k)&&d1.get(k)>=v)return false;d1.set(k,v);return true},history:async()=>{historyCount++;return history},dispatch:async input=>{dispatchCount++;actions.push(input);if(fail)throw Error(fail)}}}
let h0=await sourceTick(make({statuses:{'144sfc':404,'144pl':404}}));assert.equal(h0.state,'dispatch_sent_not_publication');assert.equal(JSON.parse(actions.at(-1).probe_products).length,2);assert.equal(headCount,6);assert.equal(d1.size,3);
h0=await sourceTick(make({statuses:{'144sfc':404,'144pl':404}}));assert(h0.state==='unchanged_or_unknown'&&dispatchCount===1);
h0=await sourceTick(make());assert(h0.state==='tick_already_claimed'&&dispatchCount===1);sourceTime+=300000;
h0=await sourceTick(make());assert(h0.state==='dispatch_sent_not_publication'&&JSON.parse(actions.at(-1).probe_products)[0]==='ifs-short-de'&&JSON.parse(actions.at(-1).probe_products).length===1);
h0=await sourceTick(make());assert(h0.state==='unchanged_or_unknown'&&dispatchCount===2);
d1.clear();h0=await sourceTick(make({statuses:{'90pl':404}}));assert.equal(h0.state,'unchanged_or_unknown');h0=await sourceTick(make({statuses:{'0sfc':429}}));assert.equal(h0.state,'unchanged_or_unknown');
h0=await sourceTick(make({peekFail:true}));assert.equal(h0.state,'unchanged_or_unknown');assert(h0.decisions.every(x=>x.state==='lock_read_failed'));
h0=await sourceTick(make({history:[{status:'queued',event:'workflow_dispatch',created_at:new Date(sourceTime).toISOString()}]}));assert(h0.state==='coordinator_active'&&d1.size===0);
h0=await sourceTick(make({fail:'ambiguous POST'}));assert(h0.state==='dispatch_or_history_failed'&&d1.size===3);h0=await sourceTick(make());assert(h0.state==='unchanged_or_unknown'&&dispatchCount===3);
const lateProbe={status:'in_progress',event:'workflow_dispatch',created_at:new Date(slot).toISOString(),display_title:'WetterNah model control source_probe x'};assert(!hourHistory([lateProbe],slot));assert(hourHistory([{...lateProbe,display_title:'WetterNah model control hourly'}],slot));
assert.equal(sourceSlot({cron:SOURCE_CRON,scheduledTime:sourceTime},sourceTime+180000),sourceTime);assert.equal(sourceSlot({cron:SOURCE_CRON,scheduledTime:sourceTime},sourceTime+300000),null);
d1.clear();let before=[headCount,peekCount,claimCount,historyCount,dispatchCount];h0=await sourceTick(make());let budgets=[headCount,peekCount,claimCount,historyCount,dispatchCount].map((x,i)=>x-before[i]);assert.deepEqual(budgets,[6,2,3,2,1]);
d1.clear();let concurrent=await Promise.all([sourceTick(make()),sourceTick(make())]);assert.deepEqual(concurrent.map(x=>x.state).sort(),['dispatch_sent_not_publication','tick_already_claimed']);
d1.clear();let clockReads=0;const late=()=>{clockReads++;return clockReads<7?sourceTime+1000:sourceTime+300000};let n=dispatchCount;h0=await sourceTick({...make(),clock:late});assert.equal(h0.state,'expired_before_dispatch');assert.equal(dispatchCount,n);
const db=v=>({prepare:()=>({bind:()=>({first:async()=>v})})});assert.equal(await readRecoverySlot(db(null),'x'),null);assert.equal(await readRecoverySlot(db({slot_ms:5}),'x'),5);await assert.rejects(readRecoverySlot(db({slot_ms:'bad'}),'x'));
let sourceHeadBefore=headCount;let shadow=await shadowTick(make());assert.equal(shadow.state,'shadow_source_hint_not_publication');assert.equal(headCount-sourceHeadBefore,6);assert.equal(dispatchCount,n);assert.equal((await shadowTick({...make(),enabled:false})).state,'disabled');
await worker.scheduled({cron:SOURCE_CRON,scheduledTime:sourceTime},{});
claims.clear();calls.length=0;history=[lateProbe];const hour=await fullHour(opts);assert.equal(hour.status,'checked');assert.deepEqual(calls,[]); // Exact active production guard: do not race an old active source-probe workflow.
claims.clear();calls.length=0;history=[];const differentHistory={...opts,github:async(t,method,inputs)=>{if(method==='GET')return{workflow_runs:t.workflow==='model-hourly.yml'?[lateProbe]:[]};calls.push([t.workflow,inputs])}};await fullHour(differentHistory);assert.deepEqual(calls.map(x=>x[0]),['mobile-eps.yml']);await fullHour(differentHistory);assert.equal(calls.length,1);
assert.equal(scheduledHour({cron:SOURCE_CRON,scheduledTime:sourceTime},sourceTime+1000),null);
console.log('PASS narrow source hints, shadow no mutation, lock failure, concurrent/expired claims, bounded',budgets.reduce((a,b)=>a+b,0),'subrequests, mandatory hour preserved');

await import('./test-imagery-five-minute.mjs');
