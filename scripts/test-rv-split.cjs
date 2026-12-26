'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/nowcast-worker.js','utf8');
const workerHash=require('node:crypto').createHash('sha256').update(fs.readFileSync('assets/nowcast-worker.js')).digest('hex').slice(0,16);
assert.ok(fs.readFileSync('assets/app.js','utf8').includes('assets/nowcast-worker.js?v='+workerHash),'worker URL matches exact deployed content');
async function verify(){
 const now=Date.parse('2026-11-29T20:00:00Z'),run=now-300000,valid=run+600000;
 const grid={west:7,south:50,step:1,nx:2,ny:2,scale:.01,missing:-32768};
 const time=new Date(run).toISOString(),amount='ZABkAGQAAIA=',leads=Array.from({length:24},(_,i)=>(i+1)*5);
 const idx={schema:1,product:'RV-split',time,grid,intervalMinutes:5,leads,pointTileSize:128};
 const frame={schema:1,product:'RV-frame',time,grid,lead:10,intervalMinutes:5,amount};
 const tile={schema:1,product:'RV-point-tile',time,grid,intervalMinutes:5,x:0,y:0,frames:Object.fromEntries(leads.map(h=>[h,amount]))};
 const calls=[],sent=[];
 const ctx=vm.createContext({Date,atob,btoa,TextDecoder,AbortSignal,Uint8Array,Math,Number,
 fetch:async url=>{
  calls.push(url);
  const d=url.includes('index.json')?idx:url.endsWith('-10.json.gz')?frame:url.endsWith('-15.json.gz')?{...frame,lead:15,time:new Date(run-300000).toISOString()}:url.endsWith('-point-0-0.json.gz')?tile:null;
  return {ok:!!d,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(d)).buffer};
 },
 self:{postMessage:m=>sent.push(m)}});
 vm.runInContext(source,ctx);
 const request=(id,t)=>ctx.self.onmessage({data:{id,type:'frame',now,urls:[],frameRoot:'https://example.invalid/',time:t}});
 await Promise.all([request(1,valid),request(2,valid)]);
 assert.equal(calls.length,2,'one manifest and one frame for concurrent requests');
 assert.equal(sent.length,2);
 assert.equal(sent[0].result.amount,amount);
 assert.equal(sent[1].result.time,valid);
 await request(3,valid);assert.equal(calls.length,2,'frame cache');
 await request(4,valid+60000);assert.equal(sent.at(-1).result,null,'non-five-minute timestamp');
 await request(5,valid+300000);assert.equal(sent.at(-1).result,null,'reject inconsistent run timestamp');
 assert.equal(calls.length,3,'only required frames requested');
 const point=(id,p)=>ctx.self.onmessage({data:{id,type:'point',now,urls:[],frameRoot:'https://example.invalid/',point:p}});
 await Promise.all([point(6,[7,50]),point(7,[8,51])]);
 assert.equal(calls.length,4,'one shared spatial tile');
 const a=sent.find(x=>x.id===6).result,b=sent.find(x=>x.id===7).result;
 assert.equal(a.pointOnly,true);assert.equal(a.grid.nx,1);assert.equal(a.frames[5], 'ZAA=');assert.equal(b.frames[120], 'AIA=');
 await point(8,[7,50]);assert.equal(calls.length,4,'cached point tile');
 // A shared index request may cross the 25-minute cutoff between callers.
 let release;
 const held=new Promise(resolve=>{release=resolve});
 const previousFetch=ctx.fetch;
 ctx.fetch=async url=>{
  if(url.includes('index.json'))await held;
  return previousFetch(url);
 };
 vm.runInContext("splitChecked=0;splitIndex=null",ctx);
 const cutoffRequest=(id,offset)=>ctx.self.onmessage({data:{id,type:'frame',now:run+25*60000+offset,urls:[],frameRoot:'https://example.invalid/',time:valid}});
 const freshRequest=cutoffRequest(9,-1),staleRequest=cutoffRequest(10,1);
 release();
 await Promise.all([freshRequest,staleRequest]);
 assert.equal(sent.find(x=>x.id===9).result.amount,amount);
 assert.equal(sent.find(x=>x.id===10).result,null,'shared manifest does not extend an expired run');
 console.log('PASS: split RV exact values, timing, cache, concurrent requests and stale run rejection');
}
verify().catch(e=>{console.error(e);process.exitCode=1});

async function verifyLegacyHorizon(){
 const {gzipSync}=require('node:zlib');
 const run=Date.parse('2026-12-26T00:30:00Z'),now=run+6*60000,time=new Date(run).toISOString();
 const grid={west:7,south:50,step:1,nx:2,ny:2,scale:.01,missing:-32768},amount='ZABkAGQAAIA=',leads=Array.from({length:24},(_,i)=>(i+1)*5);
 const idx={schema:1,product:'RV-split',time,grid,intervalMinutes:5,leads,pointTileSize:128};
 const legacy=stamp=>({schema:1,product:'RV',time:new Date(stamp).toISOString(),grid,intervalMinutes:5,frames:Object.fromEntries(leads.map(h=>[h,amount]))});
 const mobile='https://mobile.invalid/rv.json.gz',mirror='https://mirror.invalid/rv.json.gz',local='https://local.invalid/rv.json.gz',urls=[mobile,mirror,local];
 function mock(mobileTime,options={}){
  const calls=[],sent=[];
  const ctx=vm.createContext({Date,atob,btoa,TextDecoder,TextEncoder,AbortSignal,Uint8Array,Math,Number,Blob,Response,ReadableStream,DecompressionStream,
   fetch:async(url,opt)=>{
    const range=opt?.headers?.Range;calls.push({url,range});
    if(url.includes('index.json'))return new Response(JSON.stringify(idx));
    if(url.startsWith('https://split.invalid/')&&url.endsWith('10.json.gz'))return options.broken?new Response('',{status:404}):new Response(JSON.stringify({schema:1,product:'RV-frame',time,grid,intervalMinutes:5,lead:10,amount}));
    if(url===local)return new Response('',{status:404});
    if(range&&options.unknown&&url===mobile)return new Response('',{status:403});
    const body=gzipSync(JSON.stringify(legacy(url===mobile?mobileTime:run-3*3600000)));
    return new Response(range?body.subarray(0,4096):body);
   },self:{postMessage:m=>sent.push(m)}});
  vm.runInContext(source,ctx);
  const request=(id,time,stamp=now)=>ctx.self.onmessage({data:{id,type:'frame',time,now:stamp,urls,frameRoot:'https://split.invalid/'}});
  return {calls,sent,request,full:()=>calls.filter(x=>urls.includes(x.url)&&!x.range),probes:()=>calls.filter(x=>x.range)};
 }
 const no=mock(run);
 await Promise.all([no.request(1,run+125*60000),no.request(2,run+125*60000)]);
 assert.equal(no.full().length,0,'valid split plus known non-covering legacy headers prevent whole packet download');
 assert.equal(no.probes().length,3,'concurrent checks share one bounded header request per mirror');
 assert.ok(no.probes().every(x=>x.range==='bytes=0-4095'));
 assert.equal(no.sent.length,2);
 assert.ok(no.sent.every(x=>x.result===null));
 const newer=mock(run+5*60000);
 await newer.request(1,run+125*60000);
 assert.equal(newer.sent.at(-1).result?.time,run+125*60000,'newer monolith is eligible when its split publication lags');
 assert.equal(newer.full().length,1);assert.equal(newer.full()[0].url,mobile);
 const unsupported=mock(run+5*60000,{unknown:true});
 await unsupported.request(1,run+125*60000);
 assert.ok(unsupported.sent.at(-1).result,'unknown or denied header probe cannot disable normal fallback');
 assert.equal(unsupported.full().length,1);
 const broken=mock(run,{broken:true});
 await broken.request(1,run+10*60000);
 assert.ok(broken.sent.at(-1).result,'missing in-horizon split frame retains full compatibility fallback');
 assert.equal(broken.probes().length,0);
 assert.equal(broken.full().length,1);
 const ok=mock(run);
 await ok.request(1,run+10*60000);
 assert.ok(ok.sent.at(-1).result);assert.equal(ok.full().length,0);assert.equal(ok.probes().length,0);
 console.log('PASS: outside-horizon metadata check, publication race recovery, unavailable probe fail-open, in-horizon fallback and split success.');
}
verifyLegacyHorizon().catch(e=>{console.error(e);process.exitCode=1});

async function verifyHorizonMetadata(){
 const run=Date.parse('2026-12-26T01:25:00Z'),time=new Date(run).toISOString();
 const grid={west:4,south:46,step:.01,nx:1301,ny:1001,scale:.01,missing:-32768},leads=Array.from({length:24},(_,i)=>(i+1)*5);
 let index={schema:1,product:'RV-split',time,grid,intervalMinutes:5,leads,pointTileSize:128};
 const calls=[],sent=[];
 const ctx=vm.createContext({Date,atob,btoa,TextDecoder,TextEncoder,AbortSignal,Uint8Array,Math,Number,
  fetch:async url=>{calls.push(url);assert.match(url,/index.json/,'metadata must never load legacy or raster packet');return index?new Response(JSON.stringify(index)):new Response('',{status:404})},
  Response,self:{postMessage:m=>sent.push(m)}});
 vm.runInContext(source,ctx);
 const probe=(id,now)=>ctx.self.onmessage({data:{id,type:'horizon',now,urls:['https://legacy.invalid/rv.json.gz'],frameRoot:'https://split.invalid/'}});
 await Promise.all([probe(1,run+600000),probe(2,run+600001)]);
 assert.equal(calls.length,1,'concurrent metadata loads share index');
 assert.equal(sent[0].result.time,time);assert.equal(sent[1].result.leadMinutes,120);
 await probe(3,run+610000);assert.equal(calls.length,1,'reuse verified index');
 index=null;
 await probe(4,run+25*60000+1);assert.equal(sent.at(-1).result,null,'expired run despite source error');
 index={schema:1,product:'RV-split',time:new Date(run+600000).toISOString(),grid,intervalMinutes:5,leads:leads.slice(0,-1),pointTileSize:128};
 await probe(5,run+26*60000);assert.equal(sent.at(-1).result,null,'incomplete manifest has no endpoint');
 const newer=run+25*60000;index={...index,time:new Date(newer).toISOString(),leads};
 await probe(6,run+27*60000);assert.equal(sent.at(-1).result.time,index.time,'fresh complete cycle recovered');
 assert.equal(sent.at(-1).result.leadMinutes,120);
 index={...index,time:new Date(run+40*60000).toISOString()};
 await probe(7,run+28*60000);assert.equal(sent.at(-1).result.time,new Date(newer).toISOString(),'future run cannot replace previous still-fresh index');
 assert.ok(calls.every(s=>s.includes('index.json')));
 console.log('PASS: independent RV horizon metadata, no full payload, shared requests, expiry and recovery.');
}
verifyHorizonMetadata().catch(e=>{console.error(e);process.exitCode=1});
