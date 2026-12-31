'use strict';
// Regression from two original D2/IFS events; packed values at the actual
// target cells are original source integers. All other cells are missing in
// this compact fixture, not generated meteorological values.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const bytes=fs.readFileSync(__dirname+'/fixtures/regional-d2-snow-source-20261231.json');assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'c010c6394f336e2c3646471f5fb87deef015c955265e8c268f2d8ac98d36ceae');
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
  const old=C.pointDataset(m,t,point,r.d2.cell),raw=C.exactEventSnowSource(old,point,event.start,event.end,now);assert(Math.abs(raw.amountCM-r.expectedCM)<1e-8);
  const calls=[];C.nativeMapRead=async(file,path)=>{calls.push([file,path]);return file==='icon-d2-de'?map:file===ifsSource.sourceProduct?F.ifsMap:null;};C.nativeMapRoot=()=> 'ifs-root/';C.pointRead=async(root,path,zip,version)=>{calls.push([root,path,zip,version]);if(root.startsWith('ifs-root/'))return path==='point-index.json'?F.ifsPoint:ifsTile;return path==='point-index.json'?m:path==='point-'+r.d2.cell.key+'.json.gz'?t:null;};
  C.locationRuns=n=>n==='ICON-D2'?[old]:[];
  assert.equal(C.qualifySnowEventQuantity(event,point,now).snowTotalRange,null);
  await vm.runInContext('Promise.all([...snowLedgerRequests.values()])',C);
  const loaded=C.regionalSnowLedgerRuns(event,point,now,'ICON-D2');assert.equal(loaded.length,1);assert(!loaded[0].sourceProduct);assert.equal(loaded[0].quantitySourceProduct,'icon-d2-hourly-point');assert.equal(loaded[0].matchedRegionalMapGenerated,map.generated);
  const out=C.qualifySnowEventQuantity(event,point,now);assert.equal(out.level,event.level);assert.equal(out.start,event.start);assert.equal(out.end,event.end);assert.equal(out.sourceWindows,event.sourceWindows);assert(Math.abs(Math.max(...out.snowTotalRange)-r.expectedCM)<1e-8);assert.equal(Math.min(...out.snowTotalRange),0);
  assert.equal(out.snowTotalEvidence.witnesses.length,2);assert.equal(out.snowTotalEvidence.witnesses.filter(w=>w.model==='ICON-D2').length,1);assert.equal(C.mapSnowEventQuantity(event,point,now).line,C.eventQuantityLine(out));assert.match(C.eventQuantityLine(out),/vollständige Modellläufe: ICON-D2, IFS/);
  assert(calls.some(x=>x[0].endsWith('generated-points-icon-d2/')&&x[1]==='point-'+r.d2.cell.key+'.json.gz'));assert.equal(calls.filter(x=>x[0].endsWith('generated-points-icon-d2/')&&x[2]===true).length,1);
  // Real later point run, incorrect geometry, incorrect source, or post-issue packet cannot be used.
  assert.equal(C.validateRegionalD2SnowPoint(map,F.newerD2Point,{...source,issuedBefore:Date.parse('2026-12-31T02:34:00Z')},point,Date.parse('2026-12-31T02:34:00Z')),null);
  const negatives=[
   ['different run',a=>a.run='2026-12-31T00:00:00Z',b=>b,source],
   ['late map',a=>a.generated=new Date(now+1000).toISOString(),b=>b,source],
   ['late point',a=>a,b=>b.generated=new Date(now+1000).toISOString(),source],
   ['grid origin',a=>a.grid.west+=.02,b=>b,source],
   ['native grid identity',a=>a.sourceGrid.uuid='00000000000000000000000000000000',b=>b,source],
   ['no native grid identity',a=>delete a.sourceGrid,b=>b,source],
   ['wrong resolution',a=>a,b=>b,{...source,step:.04}],
   ['wrong product',a=>a,b=>b,{...source,sourceProduct:'icon-eu-de'}]];
  for(const [label,editMap,editPoint,src] of negatives){const a=clone(map),b=clone(m);editMap(a);editPoint(b);assert.equal(C.decodeRegionalD2SnowPoint(a,b,t,src,point,now),null,label);}
  const noSolid=clone(map);for(const h of noSolid.hours)noSolid.frames[h]=noSolid.frames[h].filter(k=>!k.startsWith('snow'));assert.equal(C.exactEventSnowSource(C.decodeRegionalD2SnowPoint(noSolid,m,t,source,point,now),point,event.start,event.end,now),null);
  const altered=clone(map);for(const k of ['snowWaterTotal','snowConTotal','snowGspTotal'])altered.scales[k]=.2;assert.equal(C.exactEventSnowSource(C.decodeRegionalD2SnowPoint(altered,m,t,source,point,now),point,event.start,event.end,now),null);
  const mixed={...event,sourceWindows:[...event.sourceWindows,{eventSource:'regional-model',sourceGeneration:F.pointer.generated,sourceModels:models.map(m=>m.model==='ICON-D2'?{...m,run:m.run+10800}:m)}]};
  assert.equal(C.regionalSnowLedgerRuns(mixed,point,now,'ICON-D2').length,0);assert.equal(C.qualifySnowEventQuantity(mixed,point,now).snowTotalRange,null);
  console.log('PASS actual D2 + IFS source point',point,'complete modeled range',out.snowTotalRange,'unchanged warning level',event.level,'and 12 fail-closed provenance/coverage controls');
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
