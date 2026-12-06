'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/nowcast-worker.js','utf8');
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
