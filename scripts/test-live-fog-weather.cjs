'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/app.js','utf8');
const a=source.indexOf('function rucFogEligible('),b=source.indexOf('function liveEscape(',a);
assert.ok(a>=0&&b>a,'live fog logic must exist');
const now=Date.parse('2026-11-23T19:00:00Z'),point=[7.85,50.55],live={cloud:{value:5,kind:'analysis',time:now,source:'Cloud analysis'}};
const ctx=vm.createContext({
 WeatherObservation:{fogAt:()=>null},
 observationHeight:()=>420,isNightAt:()=>true,cloudWeather:()=>({icon:'63_heiter_nacht',condition:'Heiter'}),
 localTime:()=> '20:00',Number,Math
});
const api=vm.runInContext(source.slice(a,b)+'\n({currentCloudWeather,livePhaseWeather,currentFogWeather})',ctx);
ctx.WeatherObservation.fogAt=()=>({state:'observed',time:now-5*60000,visibility:40,source:'DWD SYNOP · direkte Sichtmessung'});
let weather=api.livePhaseWeather(null,{rate:0,time:now,source:'Radar'},null,point,now,live);
assert.equal(weather.condition,'Dichter Nebel');
assert.match(weather.source,/Sicht 40 m/);
ctx.WeatherObservation.fogAt=()=>({state:'observed',time:now-5*60000,visibility:180,rime:true,source:'DWD SYNOP · Nebel mit Reifbildung gemeldet'});
weather=api.currentCloudWeather(null,point,now,live);
assert.equal(weather.condition,'Gefrierender Nebel');
assert.equal(weather.icon,'66_gefrierender_nebel');
assert.match(weather.source,/Sicht 180 m/);
ctx.WeatherObservation.fogAt=()=>({state:'risk',time:now-5*60000,source:'ICON-D2-RUC · Taupunkt nahe Temperatur'});
weather=api.livePhaseWeather(null,{rate:0,time:now,source:'Radar'},null,point,now,live);
assert.equal(weather.condition,'Nebel möglich · nicht bestätigt');
assert.match(weather.source,/Sichtweite nicht gemessen/);
assert.match(weather.source,/kein Niederschlag im Radar/);
weather=api.livePhaseWeather(null,{rate:2,time:now,source:'Radar'},null,point,now,live);
assert.equal(weather.condition,'Niederschlag · Art nicht sicher bestimmbar','precipitation echo is not hidden by fog suspicion');
ctx.WeatherObservation.fogAt=()=>null;
weather=api.currentCloudWeather(null,point,now,live);
assert.equal(weather.condition,'Heiter','sky information still available without fog evidence');
ctx.WeatherObservation.fogAt=()=>({state:'risk',time:now-90*60000,source:'stale'});
weather=api.currentCloudWeather(null,point,now,live);
assert.equal(weather.condition,'Heiter','stale fog risk is rejected');
console.log('PASS: direct fog overrides clear sky; potential remains explicitly unconfirmed; wet radar and freshness handled');
ctx.WeatherObservation.fogAt=()=>({state:'risk',time:now-5*60000,visibility:100,source:'DWD SYNOP · Lechfeld · geringe Messsicht, Ursache nicht bestätigt'});
weather=api.currentCloudWeather(null,point,now,live);
assert.equal(weather.condition,'Nebel möglich · nicht bestätigt');
assert.match(weather.source,/gemessene Sicht 100 m/);
assert.doesNotMatch(weather.source,/nicht gemessen/);
ctx.liveCeilingAboveModelGround=(ceiling,terrain)=>Number.isFinite(ceiling)&&Number.isFinite(terrain)&&ceiling>=terrain?ceiling-terrain:null;
const sample={run:now-5*60000,modelElevation:400,values:{temp2:-1,dew:-1,rh2:99,wind:40}};
let currentSample=sample;
ctx.activeLiveContextSample=()=>currentSample;
ctx.liveContextValues=new WeakMap([[sample,{visibility:120,ceiling:415}]]);
ctx.WeatherObservation.fogAt=()=>({state:'risk',time:now-5*60000,source:'lokales Potenzial'});
weather=api.currentCloudWeather(null,point,now,live);
assert.equal(weather.condition,'Nebel möglich · nicht bestätigt');
assert.match(weather.source,/bodennah.*kein Nachweis/);
assert.equal(weather.fogObserved,undefined);
ctx.WeatherObservation.fogAt=()=>({state:'observed',time:now-5*60000,source:'SYNOP',visibility:80,rime:true});
weather=api.currentCloudWeather(null,point,now,live);
assert.equal(weather.condition,'Gefrierender Nebel');
assert.doesNotMatch(weather.source,/ICON-D2-RUC/);
ctx.WeatherObservation.fogAt=()=>null;
assert.equal(api.currentCloudWeather(null,point,now,live).condition,'Heiter','no independent new fog state');
ctx.WeatherObservation.fogAt=()=>({state:'risk',visibility:1000,time:now-5*60000,source:'lokales Potenzial'});
assert.doesNotMatch(api.currentCloudWeather(null,point,now,live).source,/stützen/);
ctx.WeatherObservation.fogAt=()=>({state:'risk',time:now-5*60000,source:'lokales Potenzial'});
for(const values of [{visibility:150,ceiling:415},{visibility:120,ceiling:399},{visibility:120,ceiling:451},{visibility:NaN,ceiling:415},{}]){
 ctx.liveContextValues.set(sample,values);
 weather=api.currentCloudWeather(null,point,now,live);
 assert.equal(weather.condition,'Nebel möglich · nicht bestätigt');
 assert.doesNotMatch(weather.source,/stützen/);
}
ctx.liveContextValues.set(sample,{visibility:120,ceiling:415});
for(const run of [now+60000,now-90*60000,now-36*60000]){
 currentSample={...sample,run};
 ctx.liveContextValues.set(currentSample,{visibility:120,ceiling:415});
 assert.doesNotMatch(api.currentCloudWeather(null,point,now,live).source,/stützen/);
}
for(const values of [{...sample.values,rh2:93},{...sample.values,dew:-2.1},{...sample.values,rh2:undefined}]){
 currentSample={...sample,values};
 ctx.liveContextValues.set(currentSample,{visibility:120,ceiling:415});
 assert.doesNotMatch(api.currentCloudWeather(null,point,now,live).source,/stützen/);
}
currentSample=sample;
weather=api.livePhaseWeather(null,{rate:2,time:now,source:'Radar'},null,point,now,live);
assert.equal(weather.condition,'Niederschlag · Art nicht sicher bestimmbar');
assert.doesNotMatch(weather.source,/stützen/);
console.log('PASS: same-cell RUC contextual evidence does not create, confirm, suppress or promote existing fog');
ctx.WeatherObservation.current=()=>({visibility:{time:now-5*60000,provenance:'station',value:31940}});
weather=api.currentCloudWeather(null,point,now,live);
assert.equal(weather.condition,'Nebel möglich · nicht bestätigt');
assert.doesNotMatch(weather.source,/stützen/,'direct good visibility vetoes only the new annotation');
const begin=source.indexOf('function prefetchLiveFogContext('),end=source.indexOf('function restoreLocalAnalysis(',begin);
assert.ok(begin>=0&&end>begin);
const prefetch=vm.runInContext(source.slice(begin,end)+'\nprefetchLiveFogContext',ctx);
let fetches=0,refreshes=0,selected=point,finish;
Object.assign(ctx,{document:{hidden:true},activePage:'weather',location:{},liveFogContextAttempts:new WeakSet(),
 pointKey:p=>p.join('/'),homeLocationPoint:()=>selected,refreshLiveHero:()=>{refreshes++},
 requestLiveContext:()=>{fetches++;return new Promise(r=>{finish=r;});}});
ctx.WeatherObservation.current=()=>null;
ctx.liveContextValues=new WeakMap();
prefetch(point,now,null);
assert.equal(fetches,0,'hidden document');
ctx.document.hidden=false;
prefetch(point,now,{rate:0.1});
assert.equal(fetches,0,'wet radar');
ctx.activePage='warnings';
prefetch(point,now,null);
assert.equal(fetches,0,'warning page');
ctx.activePage='weather';
prefetch(point,now,null);
prefetch(point,now,null);
assert.equal(fetches,1,'once per sample despite repeated renders');
selected=[8,51];
finish({visibility:120,ceiling:415});
setImmediate(()=>{
 assert.equal(refreshes,0,'old location completion never refreshes the new location');
 console.log('PASS: fog context prefetch remains current-view only, bounded per sample and race-safe');
});

// Presentation must never promote uncertain sensor evidence to a weather class.
{
 const start=source.indexOf('function currentWeatherDisplay('),end=source.indexOf('function liveEscape(',start);
 const display=vm.runInNewContext(source.slice(start,end)+'currentWeatherDisplay');
 const potential=display({condition:'Nebel möglich',icon:'43_nebel',fogRisk:true});
 assert.equal(potential.condition,'Nebel möglich');
 assert.equal(potential.icon,null);assert.equal(potential.evidence,'Nicht bestätigt');
 const confirmed={condition:'Gefrierender Nebel',icon:'66_gefrierender_nebel',fogObserved:true};
 assert.equal(display(confirmed),confirmed);
 const echo=display({condition:'Niederschlag · Art nicht sicher bestimmbar',baseCondition:'Niederschlag',evidence:'Art nicht bestimmt'});
 assert.equal(echo.condition,'Niederschlag');assert.equal(echo.evidence,'Art nicht bestimmt');
}

{
 const start=source.indexOf('function livePhaseWeather('),end=source.indexOf('function liveEscape(',start);
 const skyStart=source.indexOf('function currentCloudWeather(');
 const fogStart=source.indexOf('function rucFogEligible(');
 const box={isNightAt:()=>true,localTime:()=>'23:00',observationHeight:()=>400,liveAge:5400000,
  cloudWeather:value=>({icon:'10_nachts_bedeckt',condition:value>=98?'Bedeckt':'Stark bewölkt'}),
  WeatherObservation:{fogAt:()=>({state:'risk',time:now-5*60000,source:'Lokales Nebelpotenzial'})}};
 const liveApi=vm.runInNewContext(source.slice(fogStart,end)+'\n({livePhaseWeather,currentWeatherDisplay})',box);
 const dry={rate:0,time:now,source:'DWD RY'};
 const state=(cloud,radar=dry,phase=null)=>liveApi.currentWeatherDisplay(liveApi.livePhaseWeather(null,radar,phase,point,now,{cloud}));
 const verified={value:100.00000000000003,kind:'observation',time:now-5*60000,source:'SYNOP'};
 let outcome=state(verified);
 assert.equal(outcome.condition,'Bedeckt');
 assert.equal(outcome.fogRisk,true);assert.match(outcome.evidence,/Nebel möglich/);
 assert.equal(state({...verified,value:8}).condition,'Nebel möglich');
 assert.equal(state({...verified,time:now-75*60000}).condition,'Nebel möglich');
 assert.equal(state({...verified,kind:'estimate'}).condition,'Nebel möglich');
 box.WeatherObservation.opaqueSatelliteCloudAt=()=>({time:now-5*60000,source:'Meteosat CTH'});
 assert.equal(state(undefined).condition,'Dichte Bewölkung');
 outcome=state(undefined,null); assert.equal(outcome.condition,'Dichte Bewölkung');
 assert.match(outcome.evidence,/Niederschlag nicht bestätigt/);
 assert.equal(state(undefined,{...dry,rate:2}).condition,'Niederschlag · Art nicht sicher bestimmbar');
 box.WeatherObservation.opaqueSatelliteCloudAt=()=>({time:now-44*60000,source:'old Meteosat CTH'});
 assert.equal(state(undefined).condition,'Nebel möglich');
 box.WeatherObservation.fogAt=()=>({state:'observed',visibility:80,rime:true,time:now-5*60000,source:'SYNOP'});
 assert.equal(state(verified).condition,'Gefrierender Nebel');
}
console.log('PASS: independently supported current cloud survives a fog hint, without upgrading fog or hiding precipitation');
