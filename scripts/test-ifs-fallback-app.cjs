const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const local=__dirname+'/app.js',src=fs.readFileSync(fs.existsSync(local)?local:__dirname+'/../assets/app.js','utf8');
function between(a,b){return src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));}
const program=between('const ifsFallback=','let nativeTemperatureMeta=')+between('const germanyMapFiles=','// A model\'s initialization')+between('function validateNativeMapManifest','async function fetchNativeMapModel')+between('function putPointRun','function restorePointWeather');
// Fixed time immediately after a real short-cycle boundary. Generated
// time must never precede initialization, even when the CI starts at :00.
const fixedNow=Date.parse('2026-12-26T18:10:00Z');
class TestDate extends Date{constructor(...a){super(...(a.length?a:[fixedNow]))}static now(){return fixedNow;}}
const runs=[],models=new Map(),pointModelCache=new Map();const context={pointModelCache,pointRuns:()=>runs,hourlyModelCache:new Map(),modelRuns:()=>[],nativeMapModels:models,mapRegion:'Deutschland',realModelFiles:{IFS:'ifs',GFS:'gfs'},validateIconSourceGrid:m=>m,Date:TestDate,Map,Math,Number,Array,Object,Error,pointKey:()=> 'p',newerSnapshot:(a,b)=>Date.parse(a.generated)>Date.parse(b.generated),DAY_MS:86400000,mapLeadTime:(d,h)=>Date.parse(d.run)+h*3600000,console};
vm.createContext(context);vm.runInContext(program+';globalThis.f={ifsFallback,completeIFSFallbackHours,locationRuns,mapModelRuns,validateNativeMapManifest,putPointRun,mapFiles};',context);const f=context.f;
const hour=new Date(fixedNow-3600000).toISOString(),older=new Date(fixedNow-13*3600000).toISOString(),global=Array.from({length:41},(_,i)=>6*i),regional=[...Array.from({length:49},(_,i)=>3*i),...Array.from({length:36},(_,i)=>150+i*6)];
const meta=(h,step,run=hour,src='ifs-fallback',generated=hour)=>({schema:2,model:'IFS',run,generated,sourceProduct:src,sourceResolutionDegrees:step,grid:{west:4,south:47,nx:10,ny:10,step,scale:.1,missing:-32768},hours:h,frames:Object.fromEntries(h.map(x=>[x,['temp2','dew','wind','slp','cloud','rainTotal']])),scales:Object.fromEntries(['temp2','dew','wind','slp','cloud','rainTotal'].map(x=>[x,.1]))});
const coarse=f.validateNativeMapManifest(meta(global,.25),'IFS','ifs-fallback');assert(f.ifsFallback(coarse));
const de=f.validateNativeMapManifest(meta(regional,.25,hour,'ifs-fallback-de'),'IFS','ifs-fallback-de');assert(f.ifsFallback(de));
for(const x of [meta(global,.1),meta(global.slice(0,-1),.25),meta(global,.25,hour,'ifs-de')])assert.throws(()=>f.validateNativeMapManifest(x,'IFS','ifs-fallback'));
const native=f.validateNativeMapManifest(meta(global,.1,hour,'ifs'),'IFS','ifs');
models.set('ifs',native);models.set('ifs-fallback',coarse);assert.equal(f.mapModelRuns('IFS',false)[0].grid.step,.1);
models.set('ifs',{...native,run:older});assert.equal(f.mapModelRuns('IFS',false)[0].grid.step,.25);
assert.equal(JSON.stringify(f.mapFiles('GFS')),JSON.stringify(['gfs']));
const primaryPoint={...native,pointNative:true,hours:global};const fallbackPoint={...coarse,pointNative:true,hours:global};runs.push(fallbackPoint,primaryPoint);assert.equal(f.locationRuns('IFS',[])[0].grid.step,.1);runs[1]={...primaryPoint,run:older};assert.equal(f.locationRuns('IFS',[])[0].grid.step,.25);
assert(f.putPointRun([],fallbackPoint));assert(f.putPointRun([],primaryPoint));assert.equal(pointModelCache.get('p').length,2);
console.log('PASS: exact 0.25 fallback provenance/horizons, same-cycle upgrade, newer lower resolution, retained native point, unchanged GFS');

const now=fixedNow,shortRun=new Date(now);shortRun.setUTCHours(shortRun.getUTCHours()<6?-6:shortRun.getUTCHours()<18?6:18,0,0,0);
const sg=Array.from({length:16},(_,i)=>6*i),sr=Array.from({length:49},(_,i)=>3*i),sr90=sr.slice(0,31);
const shortGenerated=new Date(now-60000).toISOString();
const sm=(h,step,src)=>f.validateNativeMapManifest(meta(h,step,shortRun.toISOString(),src,shortGenerated),'IFS',src);
const sc=sm(sg,.25,'ifs-short-fallback'),scde=sm(sr,.25,'ifs-short-fallback-de'),scde90=sm(sr90,.25,'ifs-short-fallback-de');
assert(f.ifsFallback(sc)&&f.ifsFallback(scde)&&f.ifsFallback(scde90));
assert.throws(()=>sm(sr.slice(0,30),.25,'ifs-short-fallback-de'));
assert.throws(()=>sm(sr.filter(x=>x!==30),.25,'ifs-short-fallback-de'));
assert.throws(()=>sm(sg,.1,'ifs-short-fallback'));
assert.throws(()=>f.validateNativeMapManifest(meta(sg,.25,new Date(shortRun.getTime()+60000).toISOString(),'ifs-short-fallback',shortGenerated),'IFS','ifs-short-fallback')); // invalid UTC cycle
assert.throws(()=>f.validateNativeMapManifest(meta(sg,.25,shortRun.toISOString(),'ifs-short-fallback',new Date(shortRun.getTime()-1000).toISOString()),'IFS','ifs-short-fallback')); // impossible publication before initialization
assert.throws(()=>f.validateNativeMapManifest(meta(sg,.25,new Date(shortRun.getTime()+12*3600000).toISOString(),'ifs-short-fallback',new Date(shortRun.getTime()+12*3600000).toISOString()),'IFS','ifs-short-fallback')); // future run
assert.throws(()=>f.validateNativeMapManifest(meta(sg,.25,shortRun.toISOString(),'ifs-short-fallback',new Date(now+6*60000).toISOString()),'IFS','ifs-short-fallback')); // future publication
models.clear();models.set('ifs-short-fallback-de',scde);assert.equal(f.mapModelRuns('IFS',true)[0].grid.step,.25);
models.set('ifs-short-de',sm(sr90,.1,'ifs-short-de'));assert.equal(f.mapModelRuns('IFS',true)[0].grid.step,.1);
assert(f.mapModelRuns('IFS',true).some(d=>d.grid.step===.25&&d.hours.at(-1)===144));
console.log('PASS: short fallback exact UTC cycle, contiguous 90–144h regional horizon, global 90h, native same-cycle priority');
