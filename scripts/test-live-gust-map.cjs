'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),zlib=require('zlib'),path=require('path');
const obs=require('../assets/observations.js');
const run=Math.floor(Date.now()/3600000)*3600-3600,now=(run+2700)*1000;
const grid={west:2,south:45,nx:3,ny:1,step:.02,scale:.1,missing:-32768};
const pack=a=>{const b=Buffer.alloc(a.length*2);a.forEach((v,i)=>b.writeInt16LE(v,i*2));return b.toString('base64')};
const q=pack([100,200,-32768]),primary={schema:1,product:'ruc-surface-map',run,generated:run+120,grid,fields:{temp2:q,wind:q,winddir:q,dew:q,rh2:q}};
const extras={schema:1,product:'ruc-history-map-extras',run,generated:primary.generated,grid,fields:{gust:pack([220,0,-32768])},gust:{run:new Date((run-3600)*1000).toISOString(),valid:new Date(run*1000).toISOString(),intervalMinutes:60}};
const v=obs.analysisGustPacket(extras,primary,now);assert.equal(v.gustInterval,60);assert.equal(v.gustStart,(run-3600)*1000);assert.equal(v.values[0],22);assert.equal(v.values[1],0);assert(Number.isNaN(v.values[2]));
const invalid=[{...extras,generated:run+121},{...extras,run:run-3600},{...extras,grid:{...grid,west:2.02}},{...extras,gust:{...extras.gust,intervalMinutes:0}},{...extras,fields:{gust:pack([0,3001,-32768])}},{...extras,fields:{gust:pack([-32768,-32768,-32768])}},{...extras,fields:{gust:'asdf'}},{...extras,gust:null}];
for(const d of invalid)assert.throws(()=>obs.analysisGustPacket(d,primary,now));
const instantaneous={...extras,gust:{run:new Date(run*1000).toISOString(),valid:new Date(run*1000).toISOString(),intervalMinutes:0}};
assert.equal(obs.analysisGustPacket(instantaneous,primary,now).gustStart,run*1000);
const src=process.argv[2];if(src){const p=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(src,'analysis-map.json.gz')))),x=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(src,'history-source.json.gz'))));const f=obs.analysisGustPacket(x,p,(p.run+60*60)*1000),raw=Buffer.from(x.fields.gust,'base64');let valid=0;for(let i=0;i<f.values.length;i++){const a=raw.readInt16LE(i*2);if(a===p.grid.missing)assert(Number.isNaN(f.values[i]));else{assert(Math.abs(f.values[i]-a*.1)<1e-4);valid++;}}console.log('ACTUAL SOURCE: exact',f.values.length,'cells; valid',valid,'run',new Date(f.time).toISOString(),'interval',f.gustInterval,'Freilingen',obs.sampleField(f,[7.95,50.65]));}
let wall=now,main=primary,side=extras,requests=0,changes=0;const actualNow=Date.now,actualFetch=global.fetch;
Date.now=()=>wall;global.fetch=async url=>{if(url.includes('analysis-map'))return new Response(JSON.stringify(main));if(url.includes('history-source')){requests++;return new Response(JSON.stringify(side));}return new Response('unavailable',{status:503});};
(async()=>{try{
 await obs.refresh(()=>changes++,true);assert.equal(requests,1);assert.equal(changes,2);assert.equal(obs.mapValue('gust',[2,45]),22);
 await obs.refresh(()=>changes++,true);assert.equal(requests,1,'unchanged run does not download sidecar again');assert.equal(changes,2);
 main={...primary,generated:run+130};await obs.refresh(()=>changes++,true);assert.equal(requests,2);assert.equal(obs.mapField('gust'),null,'old sidecar must not match revised analysis');assert(obs.diagnostics().sources.gustAnalysis.error);
 await obs.refresh(()=>changes++,true);assert.equal(requests,2,'failed sidecar backs off for 5 minutes');
 side={...extras,generated:run+130};wall+=300000;await obs.refresh(()=>changes++,true);assert.equal(requests,3);assert.equal(obs.mapValue('gust',[2,45]),22);assert.equal(obs.diagnostics().sources.gustAnalysis.error,null);
 assert(obs.mapField('gust',(run+91*60)*1000).stale);assert.equal(obs.mapField('gust',(run+151*60)*1000),null);
 assert.equal(obs.mapValue('temp2',[2,45]),10,'gust does not change primary temperature');
 console.log('PASS co-timed gust interval, coverage, valid zero, missing, stale, revised-run mismatch/negative cache and recovery');
}finally{Date.now=actualNow;global.fetch=actualFetch}})().catch(e=>{console.error(e);process.exitCode=1});
