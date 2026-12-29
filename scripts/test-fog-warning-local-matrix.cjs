'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const o=require('../assets/observations.js'),w=require('../assets/national-warnings.js');
const real=[
 ['10427','Kahler Asten',8.48907,51.18026,839,560,0,0],
 ['10544','Wasserkuppe',9.94273,50.49726,920.4,130,0,2],
 ['10791','Grosser Arber',13.13379,49.11289,1436,80,1,2],
 ['10962','Hohenpeissenberg',11.01082,47.80087,977.2,270,0,1],
 ['10534','Hoherodskopf/Vogelsb',9.22463,50.5084,739.8,80,0,2],
 ['10552','Schmuecke',10.7696,50.65452,937.6,270,0,1],
 ['10635','Kleiner Feldberg/Tau',8.44688,50.2218,822.1,2530,0,0]
].map(([id,name,lon,lat,height,visibility,rime,level])=>({id,name,lon,lat,height,time:1798513200,values:{visibility,fog:1,...(rime?{fogRime:1}:{})},level}));
// Original immutable production packet 6f7c9bce16049a49cb6dae78db0ef1ed05774e83,
// generated 1798515085, file SHA256 52424c9142092c1013118630aa835785f3b9d687f963b5aacc99c980936ec340.
// Rows extracted verbatim for the fields under test; not a replay of absent independent weather evidence.
const edge=[[-1,0],[NaN,0],[null,0],[Infinity,0],[undefined,0],[0,3],[49.9,3],[50,2],[149.9,2],[150,1],[500,1],[500.1,0],[560,0],[1000,0]];
for(const [v,level] of edge){assert.equal(o.fogWarningLevel(v),level);assert.equal(w.fogStationWarningLevel(v),level);}
globalThis.WeatherObservation=o;
for(const r of real)assert.equal(w.fogStationWarningLevel(r.values.visibility),r.level);
delete globalThis.WeatherObservation;
assert.ok(o.stationFog(real[0]),'560m is still confirmed fog, not a local warning');
assert.ok(o.stationFog({values:{fog:1}}),'unquantified report remains a diagnosis');
assert.ok(!o.stationFog(real.at(-1)),'2530m measured visibility is not confirmed local dense fog');
for(const r of real)assert.equal(o.fogWarningLevel(r.values.visibility),r.level);
const app=fs.readFileSync('assets/app.js','utf8'),national=fs.readFileSync('assets/national-warnings.js','utf8');
const begin=app.indexOf('function snowReferenceLevel('),end=app.indexOf('async function fetchHourlyModel(',begin);
assert.ok(begin>=0&&end>begin);
const hour=3600000,now=1798515085*1000;
let state=null,point=real[0]&&[real[0].lon,real[0].lat];
const ctx=vm.createContext({
 HOUR_MS:hour,Math,Number,Date,now,point,days:[{periods:[]}],
 WeatherObservation:{fogAt:()=>state,fogPotential:()=>true,fogWarningLevel:o.fogWarningLevel},
 liveLocalWeather:()=>({temp2:{kind:'missing',value:NaN}}),
 pointRadarAt:()=>null,resolveLivePhase:()=>null,modelAgeLimit:()=>24,
 frameVal:(f,id)=>f?.values?.[id]??NaN,frameHumidity:f=>f?.values?.rh2??NaN,
 frostModelSignals:()=>[],convectionModels:()=>[],forecastPriority:[],shortRainLimits:{},longRainLimits:{},
 warningLevel:(value,limits)=>Number.isFinite(value)?limits.reduce((l,x,i)=>value>=x?i+1:l,0):0,
 periodNewSnowBounds:()=>null,newSnowInterval:()=>NaN,hourlySnowBoundsWindow:()=>null,
 snowfallText:r=>r.join('–')+' cm',temperatureText:String,frameWeather:()=>({icon:'11_regen_1'})
});
vm.runInContext(app.slice(begin,end),ctx);
const fogWarnings=()=>vm.runInContext('localWarnings(days,now,400,point)',ctx).filter(x=>/Nebel/.test(x.type));
const classify=r=>({state:o.stationFog(r)?'observed':'risk',time:r.time*1000,visibility:r.values.visibility,rime:r.values.fogRime===1,source:'DWD SYNOP · '+r.name});
for(const r of real){state=classify(r);const p=fogWarnings();if(o.stationFog(r)){
 if(r.level===0)assert.equal(p.length,0,r.name+' no false warning while diagnostic remains available');
 else {assert.equal(p.length,1);assert.equal(p[0].level,r.level);assert.equal(p[0].value,r.values.visibility);assert.equal(p[0].type,r.values.fogRime===1?'Gefrierender Nebel':'Nebel');}
 }else{assert.equal(p.length,1);assert.equal(p[0].type,'Nebelpotenzial');assert.equal(p[0].state,'risk');}}
for(const vis of [NaN,undefined,800]){state={state:'observed',visibility:vis,time:now-5*60000,source:'DWD SYNOP · confirmed fog'};assert.equal(fogWarnings().length,0);}
state=null;
const forecast=(v)=>({periods:[{start:now,end:now+hour,duration:1,nativeIntervals:[{start:now,end:now+hour,hours:1,amount:0,frame:{d:{model:'ICON-D2',run:new Date(now-hour).toISOString()},values:{temp2:2,dew:1.9,rh2:99,wind:3,visibility:v}}}],weather:{icon:'43_nebel'}}]});
for(const [vis,level] of [[.049,3],[.05,2],[.149,2],[.15,1],[.25,1],[.251,1],[.45,1],[.5,1]]){ctx.days=[forecast(vis)];const p=fogWarnings();assert.equal(p.length,1,String(vis));assert.equal(p[0].type,'Nebel');assert.equal(p[0].level,level);assert.equal(p[0].value,vis*1000);}
for(const vis of [.501,.8,NaN]){ctx.days=[forecast(vis)];const p=fogWarnings();assert.equal(p.length,1,String(vis));assert.equal(p[0].type,'Nebelpotenzial');assert.equal(p[0].state,'risk');}
// Independent map station marker consumer, no synthetic area extrapolation.
const markerStart=national.indexOf('function currentFogArea('),markerEnd=national.indexOf('\n}',markerStart)+2;
assert.ok(markerStart>=0&&markerEnd>markerStart);
const markers=[], mapCtx=vm.createContext({globalThis:{WeatherObservation:{fogStations:()=>real.filter(o.stationFog)}},stage:'active',filter:'all',inGermany:()=>true,fogStationWarningLevel:w.fogStationWarningLevel});
const collect=vm.runInContext(national.slice(markerStart,markerEnd)+'\ncurrentFogArea',mapCtx);
assert.equal(collect({add:(kind,level,p)=>markers.push({kind,level,p:Array.from(p)})}),'');
assert.deepEqual(markers,real.filter(r=>r.level>0).map(r=>({kind:'fog',level:r.level,p:[r.lon,r.lat]})));
console.log('PASS: real fog diagnosis vs quantitative local/marker severity (5 valid preserved), boundaries, no invented missing visibility level, local forecast potential suppression only for same warning interval.');

// Actual operational publications with independently sampled existing terrain
// show why a fog station on a summit cannot confirm an arbitrary map point.
// This regression changes attribution/admission only; thresholds and marker
// footprint stay unchanged and no delayed warning clearance is introduced.
const actual=require('./fixtures/fog-map-spatial-evidence-20261229.json');
const terrainSamples=actual.terrain.samples;
for(const sample of Object.values(terrainSamples)){
 const [a,c]=sample.fraction,vals=sample.pixelRGB.map(([r,g,b])=>r*256+g+b/256-32768);
 assert.ok(Math.abs((vals[0]*(1-a)+vals[1]*a)*(1-c)+(vals[2]*(1-a)+vals[3]*a)*c-sample.elevationM)<1e-8);
}
const snap=actual.snapshots.surface,replayTime=Date.parse(snap.published),site=[10.61828,51.79861],lower=terrainSamples.lowerEast.point,ridge=terrainSamples.higherWest.point;
const measured=snap.rows.find(r=>r.id==='10453'&&r.time===1798520400);
assert.ok(measured);assert.equal(measured.height,1134.7);assert.equal(measured.values.visibility,50);
assert.ok(measured.values.fogRime===1&&measured.values.fog===1);
assert.ok(measured.height-terrainSamples.lowerEast.elevationM>200,'actual lower terrain differs by > 200 m');
const siteFog=o.stationFogAt(snap.rows,site,NaN,replayTime);
assert.equal(siteFog.state,'observed');assert.equal(siteFog.visibility,50);assert.equal(o.fogWarningLevel(siteFog.visibility),2);
assert.equal(o.stationFogAt(snap.rows,site,terrainSamples.lowerEast.elevationM,replayTime).state,'observed','exact site not vetoed by DEM');
assert.equal(o.stationFogAt(snap.rows,lower,terrainSamples.lowerEast.elevationM,replayTime),null,'known lower terrain cannot inherit mountain fog');
const unqualified=o.stationFogAt(snap.rows,lower,NaN,replayTime);assert.equal(unqualified.state,'risk');
assert.match(unqualified.source,/Messstation 1031 m entfernt auf 1135 m Höhe bestätigt; Geländehöhe am gewählten Ort nicht bestätigt/);
assert.equal(unqualified.visibility,50,'actual station quantity preserved as contextual evidence, not a local measurement');
assert.equal(o.stationFogAt(snap.rows,ridge,terrainSamples.higherWest.elevationM,replayTime).state,'observed','nearby height-compatible diagnostic kept');
const mapObservation={fogAt:(p,h)=>o.stationFogAt(snap.rows,p,h,replayTime)};
const mapTerrain={elevation:(lon,lat,minZoom)=>{assert.equal(minZoom,11);return Object.values(terrainSamples).find(r=>r.point[0]===lon&&r.point[1]===lat)?.elevationM;}};
assert.equal(w.fogMapAt(lower,mapObservation,mapTerrain),null,'warning map uses actual cached terrain, not NaN');
assert.equal(w.fogMapAt(lower,mapObservation,{elevation:()=>NaN}).state,'risk','no detailed terrain means no locally confirmed fog');
assert.equal(w.fogMapAt(lower,mapObservation,{elevation:()=>NaN},{localTerrainHeight:()=>terrainSamples.lowerEast.elevationM}),null,'existing locally cached precise terrain also qualifies the warning-map query');
assert.equal(w.fogMapAt(site,mapObservation,{elevation:()=>NaN}).state,'observed','marker click still shows actual active station');
ctx.days=[{periods:[]}];state=siteFog;assert.equal(fogWarnings()[0].level,2);
state=unqualified;assert.equal(fogWarnings()[0].state,'risk');assert.equal(fogWarnings()[0].type,'Nebelpotenzial');
// Actual transitions in prior packets were new weather reports, not a
// missing-value flicker. Preserve immediate appearance, clearance and
// level changes from those new, real observations.
const observed=(key,id)=>{const s=actual.snapshots[key],r=s.rows.find(r=>r.id===id);assert.ok(r);return o.stationFogAt(s.rows,[r.lon,r.lat],r.height,Date.parse(s.published));};
assert.equal(observed('0401','10544').state,'observed');assert.equal(observed('0401','10544').visibility,80);
assert.notEqual(observed('0406','10544')?.state,'observed','new rain report: do not hold old fog warning');
assert.equal(observed('0441','10544').state,'observed');assert.equal(observed('0441','10544').visibility,100);
assert.equal(o.fogWarningLevel(observed('0441','10453').visibility),3);
assert.equal(o.fogWarningLevel(observed('0501','10453').visibility),2,'new 50m measurement changes level immediately');
assert.equal(observed('0456','10578').state,'observed');
assert.notEqual(observed('0501','10578')?.state,'observed','new snow with low visibility is not confirmed fog');
console.log('PASS actual immutable Brocken low-terrain/unknown-height map attribution; station marker, exact warning levels and new rain/snow visibility changes preserved.');
