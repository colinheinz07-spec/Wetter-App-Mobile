'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'assets/app.js'),'utf8'),py=fs.readFileSync(path.join(root,'scripts/ingest-mobile-warnings.py'),'utf8');
const chunk=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i,[a,b]);return src.slice(i,j)};
const run='2026-07-01T00:00:00Z',start=Date.parse(run),H=3600000,point=[7.9,50.6];let candidates=[];
const c=vm.createContext({Number,Math,Date,Map,Set,HOUR_MS:H,frameVal:(f,id)=>f?.d?.vals?.[f.hour]?.[id]??NaN,modelProvider:m=>m.startsWith('ICON')?'DWD':m==='GFS'?'NOAA':'ECMWF',forecastCandidates:()=>candidates});
vm.runInContext(chunk('function diagnoseLiquidPhase(','function precipitationTier(')+chunk('function precipitationWaterTolerance(','function forecastPhaseThermodynamics(')+chunk('function radarProfilePhase(','function radarModelPhase(')+chunk('const shortRainLimits=','function convectionModels(')+chunk('function stormSymbolWindowModel(','function warningSymbolEventFraction('),c);
const {stormSymbolWindowModel:one,stormSymbolCommonSeverity:combine,forecastStormSymbolEvidence:forecast}=vm.runInContext('({stormSymbolWindowModel,stormSymbolCommonSeverity,forecastStormSymbolEvidence})',c);
// Pin existing backend thresholds, including strict > for L5 handled by
// the existing warningLevel function. Changing backend criteria must not
// silently alter only the weather icon's presentation calculation.
assert.match(py,/SHORT_RAIN=\{1:\[15,25,40,60,90\],3:\[20,35,55,80,120\],6:\[25,40,65,95,140\]\}/);
assert.match(py,/WIND_LOW=\[50,70,100,120,150\]/);
const packet=(model,amount,gust,overrides={},step=1)=>({model,run,hours:[0,step],scales:{rainTotal:.1,snowWaterTotal:.1},vals:{0:{rainTotal:0,snowWaterTotal:0,convTotal:0},[step]:{ww:95,ptype:1,temp2:20,tground:20,rainTotal:amount,snowWaterTotal:0,gust,...overrides}}});
assert.equal(one(packet('ICON-D2',28,105),point,start,start+H).level,3);
assert.equal(one(packet('GFS',91,80),point,start,start+H).level,5);
assert.equal(one(packet('GFS',90,80),point,start,start+H).level,4);
assert.equal(one(packet('GFS',60,25),point,start,start+H).level,4);
assert.equal(one(packet('GFS',60,25,{ptype:5,snowWaterTotal:60}),point,start,start+H).level,1,'snow-water amount must not raise rain severity');
assert.equal(one(packet('GFS',60,25,{ptype:3,temp2:-2,tground:-2}),point,start,start+H).level,1,'freezing precip is not ordinary rain');
assert.equal(one(packet('GFS',60,25,{ptype:undefined,snowWaterTotal:undefined}),point,start,start+H).level,1,'WW only lacks ordinary liquid phase');
assert.equal(one(packet('GFS',60,200,{ww:0,mlcape:3000,mucape:3000,mlcin:-20,convTotal:0}),point,start,start+H).level,0,'CAPE and large synoptic gust do not establish thunder');
assert.equal(one(packet('GFS',60,100,{ww:undefined,mlcape:1000,mlcin:-20,convTotal:1}),point,start,start+H).level,4,'actual convective accumulation and CAPE/CIN support occurrence');
assert.equal(one(packet('GFS',60,25,{ww:96,ptype:undefined,snowWaterTotal:undefined}),point,start,start+H).level,1,'WW96/99 alone do not establish high level');
assert.equal(one(packet('GFS',150,150,{},6),point,start,start+6*H),null,'6h amount cannot become 1h/3h severity');
assert.equal(one(packet('GFS',65,40,{},3),point,start,start+3*H).level,3,'exact 3h verified liquid amount');
assert.equal(combine(new Map([['DWD',{level:5}],['ECMWF',{level:1}],['NOAA',{level:0}]] )).level,1);
assert.equal(combine(new Map([['DWD',{level:5}],['ECMWF',{level:0}],['NOAA',{level:0}]])),null);
assert.equal(combine(new Map([['DWD',{level:5}]])),null);
const product={start,end:start+H,weather:{icon:'35_gewitterregen'}};
candidates=[packet('ICON-D2',20,105),packet('ICON-EU',91,160),packet('IFS',20,105)];assert.equal(forecast(product,point,start-1).level,3,'one ICON family only; compatible IFS second source');
candidates=[packet('ICON-D2',20,105),packet('ICON-EU',91,160)];assert.equal(forecast(product,point,start-1),null,'ICON-EU/D2 are not independent');
candidates=[packet('ICON-D2',20,105),packet('IFS',20,105)];assert.equal(forecast({...product,weather:{icon:'01_sonnig'}},point,start-1),null,'no new broad storm signal');
const actual=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/weather-symbol-points-20261226.json.gz'))));
candidates=Object.values(actual.models).flatMap(d=>d.points.Bergen?[{...d,vals:d.points.Bergen.vals}]:[]);
const eu=candidates.find(d=>d.model==='ICON-EU'),valid=Date.parse(eu.run)+13*H;
assert.equal(eu.vals[13].ww,95);assert.ok(one(eu,actual.points.Bergen,valid-H,valid).level>=1);
assert.equal(forecast({start:valid-H,end:valid,weather:{icon:'35_gewitterregen'}},actual.points.Bergen,Date.parse('2026-12-26T17:03:00Z')),null,'original winter Bergen single model thunder, no corroborated higher severity');
console.log('PASS existing warning thresholds/family agreement at exact 1/3h, no synthetic hail/CAPE-only/coarse 6h uplift, actual Bergen single-family abstention');
