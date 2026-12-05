'use strict';
const assert=require('node:assert/strict');
const w=require('../assets/national-warnings.js');
const N=64,t=1796486000;
let seed=20261205;
const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
const codes=[0,0,0,1,5,11,15,21,25,31,35,255];
const raster=(extra=false)=>Uint8Array.from({length:N},()=>extra&&rand(6)===0?254:codes[rand(codes.length)]);
// Direct, deliberately unoptimized reference; checks equivalence including
// unavailable cells, hourly inheritance, gaps and changing confidence/severity.
function reference(periods,t,stage,start,end){
 const hazard=new Uint8Array(N),known=new Uint8Array(N),last=new Uint8Array(N),onset=new Float64Array(N);
 let previousEnd=-Infinity;
 for(const p of periods){
  const base=p.decoded.frost,rows=p.hourlyDecoded?.frost;
  const slots=rows?rows.map((r,i)=>[p.start+i*3600,p.start+(i+1)*3600,Uint8Array.from(r.code,(v,j)=>v===254?base[j]:v)]):[[p.start,p.end,base]];
  for(const [a,b,values] of slots){
   if(a>=end)break;
   for(let i=0;i<N;i++){
    const c=values[i];
    if(a!==previousEnd||w.modelStage(c)!==w.modelStage(last[i])||p.warningVersion===3&&w.modelLevel(c)!==w.modelLevel(last[i]))onset[i]=a;
    last[i]=c;
    if(b>start&&a<end){
     if(c!==255)known[i]=1;
     if(w.timedStage(c,onset[i],b,t)===stage)hazard[i]=Math.max(hazard[i],w.modelLevel(c));
    }
   }
   previousEnd=b;
  }
 }
 return {hazard,known};
}
for(let j=0;j<20;j++){
 let cursor=t-20000;
 const periods=Array.from({length:8},()=>{
  const start=cursor;cursor+=10800+rand(2)*3600;
  return {start,end:start+10800,decoded:{frost:raster()},warningVersion:2+rand(2),...(rand(2)?{hourlyDecoded:{frost:[{code:raster(true)},{code:raster(true)},{code:raster(true)}]}}:{})};
 });
 for(const stage of ['active','upcoming','risk'])for(const [start,end] of [[t,t+1],[t,t+43201],[t+21600,t+43200],[t+43200,t+86400]]){
  assert.deepEqual(w.timedGrid(periods,'frost',N,t,stage,start,end),reference(periods,t,stage,start,end));
 }
}
const g={west:5.5,south:47,step:.02,nx:4,ny:3};
for(const a of [[0,0,0,0],[1,1,1,1],[0,2,0,3],[255,0,5,0],[255,255,255,255]]){
 const v=Uint8Array.from([...a,...a,...a]),m=w.contourMarkup(v,g,true);
 assert.equal(m.length,6);
 m.forEach((s,i)=>assert.equal(Boolean(s),Boolean(w.gridContour(v,g.nx,g.ny,i===0?255:i,i===0))));
}
console.log('PASS: 240 reproducible warning-grid comparisons and sparse/unknown contour parity');
