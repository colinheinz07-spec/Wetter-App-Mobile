const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/nowcast-worker.js','utf8');
(async()=>{
 const now=Date.parse('2026-11-21T08:00:00Z'),base=now-5*60000;
 const grid={west:7,south:50,step:1,nx:2,ny:2,scale:.01,missing:-32768};
 const pack=v=>{const b=Buffer.alloc(8);v.forEach((n,i)=>b.writeInt16LE(n,i*2));return b.toString('base64')};
 const frames=Object.fromEntries(Array.from({length:24},(_,i)=>[(i+1)*5,pack([i+1,100+i,-32768,0])]));
 const fixture={schema:1,product:'RV',time:new Date(base).toISOString(),grid,intervalMinutes:5,frames};
 const sent=[];let reads=0,clock=now,timer;
 class FakeDate extends Date {static now(){return clock}}
 const ctx=vm.createContext({Date:FakeDate,setTimeout:(fn,delay)=>{timer={fn,delay};return 1},clearTimeout:()=>{timer=null},atob,btoa,TextDecoder,AbortSignal,Uint8Array,Math,Number,
  fetch:async()=>{reads++;return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(fixture)).buffer}},
  self:{postMessage:m=>sent.push(m)}});
 vm.runInContext(source,ctx);
 const req=(id,type,detail)=>ctx.self.onmessage({data:{id,type,now,urls:['https://example.invalid/rv'],...detail}});
 await Promise.all([req(1,'point',{point:[8,50]}),req(2,'point',{point:[7,51]})]);
 const one=sent.find(m=>m.id===1).result,two=sent.find(m=>m.id===2).result;
 assert.equal(one.grid.nx,1);assert.equal(one.grid.ny,1);assert.equal(one.pointOnly,true);
 assert.equal(Buffer.from(one.frames[5],'base64').readInt16LE(),100);
 assert.equal(Buffer.from(one.frames[120],'base64').readInt16LE(),123);
 assert.equal(Buffer.from(two.frames[5],'base64').readInt16LE(),-32768);
 assert.equal(reads,1,'point requests share one dataset');
 await req(3,'frame',{time:base+15*60000});
 assert.equal(sent.at(-1).result.amount,frames[15]);assert.equal(sent.at(-1).result.forecast,true);
 await req(4,'frame',{time:base+16*60000});assert.equal(sent.at(-1).result,null);
 await req(5,'point',{point:[0,0]});assert.equal(sent.at(-1).result,null);
 assert.equal(reads,1,'map frames reuse worker dataset');
 // An incomplete first mirror must neither replace the compatibility dataset
 // nor hide the +120-minute frame of a complete second mirror.
 const partial={...fixture,frames:{...fixture.frames}};delete partial.frames[120];
 const mirrorReads=[];
 ctx.fetch=async url=>{
  mirrorReads.push(url);
  const d=url.endsWith('/partial')?partial:fixture;
  return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(d)).buffer};
 };
 vm.runInContext("checked=0;dataset=null",ctx);
 await req(6,'frame',{time:base+120*60000,urls:['https://example.invalid/partial','https://example.invalid/complete']});
 assert.deepEqual(mirrorReads,['https://example.invalid/partial','https://example.invalid/complete']);
 assert.equal(sent.at(-1).result.amount,frames[120],'last slot must come from the complete source');
 await req(7,'point',{point:[7,50]});
 assert.equal(Object.keys(sent.at(-1).result.frames).length,24);

 let release;
 const held=new Promise(resolve=>{release=resolve});
 ctx.fetch=async()=>{
  await held;
  return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(fixture)).buffer};
 };
 vm.runInContext("checked=0;dataset=null",ctx);
 const freshReq=req(8,'frame',{time:base+120*60000,now:base+25*60000-1});
 const staleReq=req(9,'frame',{time:base+120*60000,now:base+25*60000+1});
 release();
 await Promise.all([freshReq,staleReq]);
 assert.equal(sent.find(m=>m.id===8).result.amount,frames[120]);
 assert.equal(sent.find(m=>m.id===9).result,null,'coalescing does not extend the validity of the shared cycle');
 assert.equal(timer.delay,base+25*60000-now+1);
 clock=base+25*60000;
 timer.fn();
 assert.ok(vm.runInContext('dataset',ctx),'fallback remains valid at the inclusive age boundary');
 assert.equal(timer.delay,1);
 clock++;
 timer.fn();
 assert.equal(vm.runInContext('dataset',ctx),null,'legacy packet is released while idle');
 assert.equal(vm.runInContext('expiryTimer',ctx),null);
 // If a background timer was throttled, the next request also clears the
 // expired raster before checking split data, without losing the fallback.
 clock=now;
 vm.runInContext("checked=0",ctx);
 await req(10,'point',{point:[7,50]});
 assert.ok(vm.runInContext('dataset',ctx));
 clock=base+25*60000+2;
 await req(11,'frame',{now:clock,time:base+120*60000,urls:[]});
 assert.equal(sent.at(-1).result,null);
 assert.equal(vm.runInContext('dataset',ctx),null);
 console.log('Nowcast worker: 24 exact point samples, missing values, one fetch, on-demand exact map frame: OK');
})().catch(e=>{console.error(e);process.exitCode=1});
