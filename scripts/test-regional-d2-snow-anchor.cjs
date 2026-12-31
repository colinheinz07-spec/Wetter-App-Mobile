'use strict';
// Regression from two original D2/IFS events; packed values at the actual
// target cells are original source integers. All other cells are missing in
// this compact fixture, not generated meteorological values.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const bytes=fs.readFileSync(__dirname+'/fixtures/regional-d2-snow-anchor-20261231.json');assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'1443137bc7b98e4393c14995741259777fedf5a99249595a65a9c3bbbc0fc999');
const F=JSON.parse(bytes),app=fs.readFileSync(__dirname+'/../assets/app.js','utf8'),section=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i);assert(i>=0&&j>i);return app.slice(i,j)},now=F.pointer.generated*1000;
const C={Date:class extends Date{static now(){return now}},atob,btoa,pointKey:p=>p.join(','),modelAgeLimit:()=>36,modelProvider:n=>n==='ICON-D2'?'DWD':'ECMWF',forecastPriority:['ICON-D2','IFS'],locationRuns:()=>[],derivedPointValue:()=>null,supplementalWeatherField:()=>null,mapInterval:(d,id,h)=>d.hours[1],nativeMapRoot:()=>'',pointRead:async()=>null,nativeMapRead:async()=>null};
vm.createContext(C);vm.runInContext(section('function realModelValue(','function derivedPointValue(')+section('function validateIconSourceGrid(','const iconMappedGrid=')+section('const pointCore=','function compactLocationRun(')+'\nconst realPoint=(d,p,id,h,interval=0)=>p?realModelValue(d,{id,interval},p[0],p[1],h):NaN;',C);vm.runInContext(section('const snowLedgerSources=','function attachLocalWarningEventLedger('),C);
C.durationRainWitnessLine=()=>null;vm.runInContext(section('function eventQuantityLine(','function warningLine('),C);
const clone=o=>JSON.parse(JSON.stringify(o)),tile=(m,row)=>{
 const {cell:c,values}=row;const frames={};for(const h of m.hours){frames[h]={};for(const k of m.frames[h]){const a=Buffer.alloc(c.nx*c.ny*2);for(let n=0;n<c.nx*c.ny;n++)a.writeInt16LE(-32768,n*2);a.writeInt16LE(values[h][k],c.n*2);frames[h][k]=a.toString('base64');}}
 return {schema:3,run:m.run,generated:m.generated,key:c.key,frames};
};
(async()=>{
 for(const r of F.rows){
  const {point,event}=r,models=event.sourceWindows[0].sourceModels,source={...models.find(m=>m.model==='ICON-D2'),issuedBefore:now},ifsSource={...models.find(m=>m.model==='IFS'),issuedBefore:now},map=F.d2Map,m=F.d2Point,t=tile(m,r.d2),ifsTile=tile(F.ifsPoint,r.ifs);
  assert.deepEqual(JSON.parse(JSON.stringify(C.pointCell(m,point))),r.d2.cell);assert.deepEqual(JSON.parse(JSON.stringify(C.pointCell(F.ifsPoint,point))),r.ifs.cell);
  const old=C.pointDataset(m,t,point,r.d2.cell);assert.equal(C.exactEventSnowSource(old,point,event.start,event.end,now),null);assert.equal(C.boundedEventSnowSource(old,point,event.start,event.end,now),null);
  const calls=[];C.nativeMapRead=async(file,path)=>{calls.push([file,path]);return file==='icon-d2-de'?map:file===ifsSource.sourceProduct?F.ifsMap:null;};C.nativeMapRoot=()=> 'ifs-root/';C.pointRead=async(root,path,zip,version)=>{calls.push([root,path,zip,version]);if(root.startsWith('ifs-root/'))return path==='point-index.json'?F.ifsPoint:ifsTile;return path==='point-index.json'?m:path==='point-'+r.d2.cell.key+'.json.gz'?t:null;};
  C.locationRuns=n=>n==='ICON-D2'?[old]:[];
  assert.equal(C.qualifySnowEventQuantity(event,point,now).snowTotalRange,null);
  await vm.runInContext('Promise.all([...snowLedgerRequests.values()])',C);
  const loaded=C.regionalSnowLedgerRuns(event,point,now,'ICON-D2');assert.equal(loaded.length,1);assert(!loaded[0].sourceProduct);assert.equal(loaded[0].quantitySourceProduct,'icon-d2-hourly-point');assert.equal(loaded[0].matchedRegionalMapGenerated,map.generated);
  const out=C.qualifySnowEventQuantity(event,point,now);
  assert.equal(out.level,event.level);assert.equal(out.start,event.start);assert.equal(out.end,event.end);assert.equal(out.sourceWindows,event.sourceWindows);
  assert.equal(out.snowTotalRange,null);assert(Array.isArray(out.snowTemporalBoundRange),'complete D2 anchors must provide a bounded amount for the actual four-hour event');assert(Math.abs(Math.max(...out.snowTemporalBoundRange)-r.expectedBound[1])<1e-8);assert.equal(Math.min(...out.snowTemporalBoundRange),0);
  const witness=out.snowTemporalBoundEvidence.witnesses.find(w=>w.model==='ICON-D2');assert(witness);assert.equal(witness.intervals.length,2);assert.equal(witness.intervals[0].complete,true);assert.equal(witness.intervals[0].solidWaterMM,0);assert.equal(witness.intervals[1].complete,false);assert(Math.abs(witness.intervals[1].solidWaterMM-.5)<1e-8);assert.equal(witness.intervals[1].overlapEnd,event.end);assert.equal(witness.intervals[1].end-event.end,2*3600000);
  assert.equal(C.mapSnowEventQuantity(event,point,now).line,C.eventQuantityLine(out));assert.match(C.eventQuantityLine(out),/Randzeitfenster/);assert(!C.eventQuantityLine(out).includes('etwa 0,3'));
  // Missing middle/end anchors cannot be skipped over a six-hour gap or
  // replaced by the hourly weather code. Neither may a mixed native run.
  for(const h of [21,24]){const missing=clone(map);missing.frames[h]=missing.frames[h].filter(k=>!k.startsWith('snow'));const d=C.decodeRegionalD2SnowPoint(missing,m,t,source,point,now);assert(d);assert.equal(C.boundedEventSnowSource(d,point,event.start,event.end,now),null);}
  const tooLate={...source,issuedBefore:Date.parse(m.generated)-1};assert.equal(C.decodeRegionalD2SnowPoint(map,m,t,tooLate,point,now),null);
  const gap={...event,sourceWindows:[...event.sourceWindows,{eventSource:'regional-model',sourceGeneration:F.pointer.generated,sourceModels:models.map(m=>m.model==='ICON-D2'?{...m,run:m.run+10800}:m)}]};assert.equal(C.regionalSnowLedgerRuns(gap,point,now,'ICON-D2').length,0);
  console.log('PASS actual D2 18–22 UTC event, complete 18–21 zero + partial 21–24 0.5mm solid: bounds',out.snowTemporalBoundRange,'unchanged level',event.level,'and missing-anchor/late/mixed-run controls');

 }
})().catch(e=>{console.error(e);process.exitCode=1;});
