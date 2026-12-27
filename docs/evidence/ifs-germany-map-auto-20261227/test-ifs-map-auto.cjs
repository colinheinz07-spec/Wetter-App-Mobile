'use strict';
// Inert offline draft. Run on exact known base and locally patched copy:
// node test-ifs-map-auto.cjs /path/baseline-app.js /path/candidate-app.js
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'), crypto=require('node:crypto'),path=require('node:path');
const base=fs.readFileSync(process.argv[2]||path.join(__dirname,'baseline-app.js'),'utf8'),candidate=fs.readFileSync(process.argv[3]||path.join(__dirname,'candidate-app.js'),'utf8');
assert.equal(crypto.createHash('sha256').update(base).digest('hex'),'51507236c61ccf4068e9bb711c2a90b6220637605403040fffdadf9a33243a97');
const refs={
 'global.json':['2a7c9cda320010b2ff6007edad60cd76bcc56231','0f273b67370248b464ee7417375748a2e12dc8bd'],
 'regional-short.json':['d55706e560f5b88e3e4650dc123fb38e5fdcc232','85497eef8833fddf7dcfccf82b832ceb611a0922'],
 'regional-main.json':['cfcc790518d9fb2066578d6f9219562c6508873c','70ab9587d85092acbd929c3525a3b963b2f1d4c3'],
 'regional-fallback.json':['0ee76721fe884e97dee68e88d5b292c614c31d58','21ddd9e11170bf8c6009af477e3d8803f6644f77']
};
const raw={};
for(const [f,[ref,expected]] of Object.entries(refs)){
 const b=fs.readFileSync(path.join(__dirname,f));
 const sha=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 assert.equal(sha,expected,f+' original immutable manifest');
 raw[f]=JSON.parse(b);
}
const now=Date.parse('2026-12-27T21:03:00Z');
class FixedDate extends Date{static now(){return now}}
const mapFields={temp2:{id:'temp2'},wind:{id:'wind'},rain3:{id:'rain3',interval:3},rain6:{id:'rain6',interval:6},rainrate:{id:'rainrate'},missing:{id:'notPublishedAnywhere'}};
function setup(src){
 const seg=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i,a);return src.slice(i,j)};
 const code=seg('const ifsFallback=','let nativeTemperatureMeta=')+
 seg('const germanyMapFiles=','function nativeMapRoot')+
 seg('function validateNativeMapManifest','async function fetchNativeMapModel')+
 seg('function diagnosticKeys','const nativeFieldQueue=')+
 seg('function futureMapHours','function realModelSupported');
 const c={nativeMapModels:new Map(),Date:FixedDate,Map,Math,Number,Array,Object,Error,modelRuns:()=>[],pointRuns:()=>[],hourlyModelCache:new Map(),mapRegion:'Deutschland',realModelFiles:{IFS:'ifs',GFS:'gfs'},validateIconSourceGrid:m=>m,modelDataMode:'real',mapModel:'IFS',mapLayer:'temp2',selectedMapRun:null,mapTargetTime:null,fields:mapFields};
 vm.createContext(c);vm.runInContext(code+';globalThis.f={mapModelRuns,futureMapRuns,realData,validateNativeMapManifest,futureMapHours,nextMapSelection,mapLeadTime,mapFieldRequirements,locationRuns};',c);
 const files={'ifs-fallback':'global.json','ifs-short-de':'regional-short.json','ifs-de':'regional-main.json','ifs-fallback-de':'regional-fallback.json'};
 const models={};for(const [file,p] of Object.entries(files)){models[file]=c.f.validateNativeMapManifest(raw[p],'IFS',file);c.nativeMapModels.set(file,models[file])}
 return {c,f:c.f,models,map:c.nativeMapModels};
}
const old=setup(base),v=setup(candidate),{c,f,models,map}=v;
const choose=()=>f.realData(now)?.file;
assert.equal(old.f.realData(now).file,'ifs-short-de','real prior German-map auto bug reproduced');
assert.equal(choose(),'ifs-fallback','actual newer global 12Z over old regional 06Z');
const current=f.realData(now);
assert.equal(current.grid.step,.25);assert.equal(current.hours.length,41);assert.equal(current.hours.at(-1),240);
assert.equal(f.futureMapHours(current,mapFields.temp2,now)[0],12);
assert.equal(f.nextMapSelection(current,f.futureMapHours(current,mapFields.temp2,now),null,now).hour,12);
const expectedHour=36;const comparisonAt=Date.parse('2026-12-29T00:00:00Z');
c.mapTargetTime=comparisonAt;assert.equal(choose(),'ifs-fallback');assert.equal(f.nextMapSelection(current,f.futureMapHours(current,mapFields.temp2,now),comparisonAt,now).hour,expectedHour);
const pointRunsForCheck=[{...current,pointNative:true}];c.pointRuns=()=>pointRunsForCheck;assert.equal(f.locationRuns('IFS',[])[0].run,current.run);
console.log('PASS real case: regional06Z → global12Z0.25, 41x6h core through +240, point run matches, no fabricated lead');

// Explicit real old run remains exactly selected, and the 3h field still
// uses the real old regional source when the new 6h fallback cannot supply it.
c.selectedMapRun=Date.parse(models['ifs-short-de'].run);assert.equal(choose(),'ifs-short-de');c.selectedMapRun=null;
c.mapLayer='rain3';assert.equal(f.futureMapHours(current,mapFields.rain3,now).length,0);assert.equal(choose(),'ifs-short-de');
c.mapLayer='rain6';assert.equal(choose(),'ifs-fallback');
c.mapLayer='missing';assert.equal(f.futureMapHours(f.realData(now),mapFields.missing,now).length,0);c.mapLayer='temp2';
c.mapTargetTime=Date.parse('2027-01-08T00:00:00Z');assert.equal(choose(),'ifs-de','real long horizon > global240 selects older complete native main');
assert.equal(f.nextMapSelection(f.realData(now),f.futureMapHours(f.realData(now),mapFields.temp2,now),c.mapTargetTime,now).hour,288);
c.mapTargetTime=null;console.log('PASS real original interval/horizon/explicit run cases');

// Synthetic metadata-only controls; no altered meteorological values used.
const syntheticRun=(d,run=raw['global.json'].run)=>({...d,run,generated:new Date(Date.parse(run)+3600000).toISOString()});
map.set('ifs-de',syntheticRun(models['ifs-de']));assert.equal(choose(),'ifs-de','same-cycle 0.1° outranks global 0.25°');
map.set('ifs-de',models['ifs-de']);map.set('ifs-fallback-de',syntheticRun(models['ifs-fallback-de']));assert.equal(choose(),'ifs-fallback-de','same-cycle same 0.25° regional wins');
map.set('ifs-fallback-de',models['ifs-fallback-de']);
const badGrid={...current,grid:{...current.grid,west:9,nx:10}};map.set('ifs-fallback',badGrid);assert.equal(choose(),'ifs-short-de','global does not cover Germany');
c.selectedMapRun=Date.parse(badGrid.run);assert.equal(choose(),'ifs-fallback','explicit old behavior retained for available grid choice');c.selectedMapRun=null;
map.delete('ifs-de');map.delete('ifs-short-de');map.delete('ifs-fallback-de');assert.equal(f.realData(now),null,'no valid German auto coverage');
for(const [k,d] of Object.entries(models))map.set(k,d);
const later={...current,run:'2026-12-27T18:00:00Z',generated:'2026-12-27T20:00:00Z',file:'ifs-short-fallback',sourceProduct:'ifs-short-fallback',hours:current.hours.filter(h=>h<=90)};
map.set(later.file,later);assert.equal(choose(),later.file,'newer short candidate wins for near-term target');
c.mapTargetTime=Date.parse('2027-01-02T00:00:00Z');assert.equal(choose(),'ifs-fallback','global main remains for target beyond short +90');
c.mapTargetTime=null;map.delete(later.file);
c.mapRegion='Europa';assert.equal(choose(),'ifs-fallback','existing Europe ordering unchanged');c.mapRegion='Deutschland';
console.log('PASS synthetic same-cycle resolution/coverage and short/main horizon controls');

// GFS control uses arbitrary metadata only; compare candidate/base paths,
 // not numerical weather. Other geographic modes/model order stay untouched.
for(const x of [old,v]){
 x.map.set('gfs-de',{...models['ifs-de'],model:'GFS',file:'gfs-de'});
 x.map.set('gfs',{...models['ifs-fallback'],model:'GFS',file:'gfs'});
 x.c.mapModel='GFS';x.c.mapTargetTime=null;
}
assert.equal(old.f.realData(now).file,v.f.realData(now).file);
assert.equal(v.f.realData(now).file,'gfs-de');
assert.deepEqual(Array.from(old.f.futureMapRuns('GFS',now),d=>d.file),Array.from(v.f.futureMapRuns('GFS',now),d=>d.file));
console.log('PASS non-IFS unchanged; all 4 assertion groups passed');
