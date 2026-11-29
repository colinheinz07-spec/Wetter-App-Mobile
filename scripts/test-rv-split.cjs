'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/nowcast-worker.js','utf8');
async function verify(){
 const now=Date.parse('2026-11-29T20:00:00Z'),run=now-300000,valid=run+600000;
 const grid={west:7,south:50,step:1,nx:2,ny:2,scale:.01,missing:-32768};
 const time=new Date(run).toISOString(),amount='ZABkAGQAAIA=',leads=Array.from({length:24},(_,i)=>(i+1)*5);
 const idx={schema:1,product:'RV-split',time,grid,intervalMinutes:5,leads};
 const frame={schema:1,product:'RV-frame',time,grid,lead:10,intervalMinutes:5,amount};
 const calls=[],sent=[];
 const ctx=vm.createContext({Date,atob,btoa,TextDecoder,AbortSignal,Uint8Array,Math,Number,
 fetch:async url=>{
  calls.push(url);
  const d=url.includes('index.json')?idx:url.endsWith('-10.json.gz')?frame:url.endsWith('-15.json.gz')?{...frame,lead:15,time:new Date(run-300000).toISOString()}:null;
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
 console.log('PASS: split RV exact values, timing, cache, concurrent requests and stale run rejection');
}
verify().catch(e=>{console.error(e);process.exitCode=1});
