'use strict';

const assert=require('node:assert/strict');
const obs=require('../assets/observations.js');

const t=Date.parse('2026-12-06T20:00:00Z')/1000;
const point=[10,50];
const cloudGrid={west:10,south:50,step:.02,nx:1,ny:1,scale:.1,missing:-32768};
const radarGrid={...cloudGrid,scale:.01};
const pack=v=>{const b=Buffer.alloc(2);b.writeInt16LE(v);return b.toString('base64')};
const satellite=(time,generated,value)=>({schema:1,product:'DWD-METEOSAT-CTH',time,generated,grid:cloudGrid,cloud:Buffer.from([value]).toString('base64')});
const analysis=(run,generated,value)=>({schema:1,product:'ruc-surface-map',run,generated,grid:cloudGrid,fields:{temp2:pack(value),dew:pack(0),wind:pack(20),winddir:pack(0),rh2:pack(900)}});
const interval=(end,value)=>({start:end-300,end,product:'RY',amount:pack(value)});
const radar=(generated,intervals)=>({schema:1,product:'RADOLAN-observed-history',generated,grid:radarGrid,intervals});
const surface=(generated,value)=>({schema:1,product:'DWD-SYNOP-observations',generated,rows:[{id:'one',lon:10,lat:50,height:100,time:t-120,values:{temp2:value}}]});

async function main(){
 const realFetch=global.fetch,realNow=Date.now;
 let packets, seen=0;
 global.fetch=async url=>{
  const product=Object.keys(packets).find(p=>url.includes(p));
  assert.ok(product,url);
  return new Response(JSON.stringify(packets[product]));
 };
 Date.now=()=>t*1000;
 async function refresh(next){packets=next;await obs.refresh(()=>seen++,true);}
 try{
  const fresh={
   'surface-observations':surface(t-60,1),
   'satellite-cloud':satellite(t-600,t-60,20),
   'analysis-map':analysis(t-1200,t-60,10),
   'radar-history':radar(t-60,[interval(t-900,100),interval(t-600,200)]),
  };
  const expected=()=>[obs.current(point,100).temp2.value,obs.sampleField(obs.cloudField(),point),obs.mapValue('temp2',point),obs.radar.intervals.at(-1).end];
  await refresh(fresh);
  assert.deepEqual(expected(),[1,20,1,t-600]);
  assert.equal(seen,4);
  await refresh({
   'surface-observations':surface(t-30,2),
   'satellite-cloud':satellite(t-900,t-30,90),
   'analysis-map':analysis(t-2400,t-30,90),
   'radar-history':radar(t-30,[interval(t-900,900)]),
  });
  assert.deepEqual(expected(),[2,20,1,t-600],'new package times must not roll back scientific data, but SYNOP keeps its existing policy');
  assert.equal(seen,5,'only the new SYNOP packet should invalidate dependent caches');
  await refresh({
   ...fresh,
   'satellite-cloud':satellite(t-300,t-90,35),
   'analysis-map':analysis(t-900,t-90,35),
   'radar-history':radar(t-90,[interval(t-600,200),interval(t-300,300)]),
  });
  assert.deepEqual(expected().slice(0,2),[2,35],'newer satellite capture wins with an earlier package time');
  assert.ok(Math.abs(expected()[2]-3.5)<1e-6);
  assert.equal(expected()[3],t-300);
  const updated={
   ...fresh,
   'satellite-cloud':satellite(t-300,t-20,45),
   'analysis-map':analysis(t-900,t-20,45),
   'radar-history':radar(t-20,[interval(t-900,100),interval(t-600,200),interval(t-300,400)]),
  };
  await refresh(updated);
  assert.deepEqual(expected(),[2,45,4.5,t-300],'later publication can correct the same scientific run');
  assert.equal(obs.accumulation(point,(t-1200)*1000,(t-300)*1000).complete,true,'corrected packet may fill older gaps at equal latest interval end');
  await refresh({
   ...updated,
   'satellite-cloud':satellite(t+60,t+60,99),
   'analysis-map':analysis(t-100,t-200,90),
   'radar-history':radar(t-250,[interval(t-200,900)]),
  });
  assert.deepEqual(expected(),[2,45,4.5,t-300],'future events and end-after-generation packets cannot take over');
  for(const name of ['satellite','analysis','radar'])assert.ok(obs.diagnostics().sources[name].error,name);
  await refresh({...updated,'radar-history':radar(t,[])});
  assert.equal(obs.radar.intervals.length,3,'no empty radar history replacing a valid cached packet');
  assert.ok(obs.diagnostics().sources.radar.error);
  console.log('PASS: observation watermarks reject superseded scientific times; valid corrections, gaps, and SYNOP handling preserved');
 }finally{
  global.fetch=realFetch;
  Date.now=realNow;
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
