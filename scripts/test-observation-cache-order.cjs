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
// Original public immutable radar-history snapshots at 20:21 and 20:26Z.
// In the browser the 20:27 day showed a partial amount, then 20:33
// automatically recovered. Cache is a temporary read fallback, not a
// new source or a substitute for missing observations.
async function actualRadarHistoryReload(){
 const fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto'),path=require('node:path');
 const read=(name,sha)=>{const bytes=fs.readFileSync(path.join(__dirname,'fixtures',name));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),sha);return bytes};
 const old=read('radar-history-20261226-2021Z.json.gz','aa17aa867bbd8812b79fa710b33b660c5b08c5ca9d4644da8fa2b3b53967ef7d');
 const next=read('radar-history-20261226-2026Z.json.gz','8b47015d3ef841c18f4c99409a8a8ef7b01604049cd272745bcee77624e48a5c');
 const oldData=JSON.parse(zlib.gunzipSync(old)),nextData=JSON.parse(zlib.gunzipSync(next));
 let item=new Response(old,{headers:{'X-WetterNah-Data-Time':String(oldData.intervals.at(-1).end),'X-WetterNah-Generated':String(oldData.generated)}}),puts=0,reads=0,pulls=0,remote=null;
 const realFetch=global.fetch,realNow=Date.now,realCaches=global.caches;
 const start=Date.parse('2026-12-25T23:00:00Z'),end=Date.parse('2026-12-26T20:25:00Z'),point=[7.951,50.657];
 const fresh=()=>{delete require.cache[require.resolve('../assets/observations.js')];return require('../assets/observations.js')};
 try{
  Date.now=()=>Date.parse('2026-12-26T20:27:00Z');
  global.caches={open:async()=>({match:async key=>{assert.equal(key,'/__radar-cache/history-v1');reads++;return item.clone()},put:async(key,r)=>{puts++;item=r.clone()}})};
  global.fetch=async url=>{if(url.includes('radar-history')){pulls++;if(remote)return new Response(remote)}throw Error('temporary transport timeout')};
  const obs=fresh();await obs.refresh(null,true);
  assert.equal(pulls,1);assert.equal(reads,1);assert.equal(puts,0);
  assert.equal(obs.radar.generated,oldData.generated);assert.equal(obs.accumulation(point,start,end).complete,false);
  assert.equal(obs.accumulation(point,start,end-300000).complete,true);assert.equal(obs.accumulation(point,start,end-300000).sum,0);
  assert.match(obs.diagnostics().sources.radar.error.message,/timeout/);
  remote=next;await obs.refresh(null,true);
  assert.equal(obs.radar.generated,nextData.generated);assert.equal(obs.accumulation(point,start,end).complete,true);assert.equal(obs.accumulation(point,start,end).sum,0);
  assert.equal(puts,1);assert.equal(pulls,2);assert.equal(obs.diagnostics().sources.radar.error,null);
  await obs.refresh(null,true);assert.equal(puts,1,'unchanged packet never overwrites cache');
  remote=old;await obs.refresh(null,true);assert.equal(obs.radar.generated,nextData.generated);assert.equal(puts,1,'older packet cannot roll back disk or memory');
  // Browser reload and origin timeout retain correct elapsed data with its
  // original timestamps, but do not claim a later unobserved five minutes.
  remote=null;const reload=fresh();await reload.refresh(null,true);
  assert.equal(reload.radar.generated,nextData.generated);assert.equal(reload.accumulation(point,start,end).complete,true);
  assert.equal(reload.accumulation(point,start,end+300000).complete,false);assert.equal(reload.accumulation([-.13,51.5],start,end).complete,false);
  assert.equal(puts,1);assert.match(reload.diagnostics().sources.radar.error.message,/timeout/);
  // A stale/corrupt cache must not suppress a valid network recovery.
  item=new Response('not-json');remote=next;const recovery=fresh();await recovery.refresh(null,true);
  assert.equal(recovery.radar.generated,nextData.generated);assert.equal(recovery.accumulation(point,start,end).complete,true);
  assert.equal(puts,2);
  console.log('PASS actual 20:21/20:26Z RADOLAN snapshots: reload/cache transport fallback, real observed gap and recovery, no fake zero or time, no redundant network download');
 }finally{global.fetch=realFetch;Date.now=realNow;if(realCaches===undefined)delete global.caches;else global.caches=realCaches;}
}
main().then(actualRadarHistoryReload).catch(e=>{console.error(e);process.exitCode=1;});
