'use strict';
// Exercise the production observation and weather-state users of the exact
// retained SYNOP sample values and CTH pixels. The cropped packet is only a
// replay, not an assertion that the user reported "heiter" at this exact time.
const {strict:assert}=require('node:assert'),fs=require('node:fs'),vm=require('node:vm');
const replay=require('./fixtures/freilingen-cloud-conflict-20261206.json');
const {point,height,station,cth}=replay,t=replay.replayTime*1000;
const {floor}=Math;
const target='Wolken im Satellitenbild · örtliche Bewölkung unklar';
let instant=t, satellite=cth;
class ReplayDate extends Date {static now(){return instant;}}
const context=vm.createContext({
 Date:ReplayDate, AbortSignal, TextDecoder, Uint8Array, atob, weatherReplayPoint:point,
 fetch:async url=>{
  const data=url.includes('mobile-observed-surface')?station:url.includes('mobile-satellite-cloud')?satellite:null;
  return data?{ok:true,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(data)).buffer}:{ok:false,status:404};
 },
 observationHeight:()=>height,isNightAt:()=>true,localTime:ms=>new Date(ms).toISOString().slice(11,16)
});
const app=fs.readFileSync('assets/app.js','utf8');
const read=(a,b)=>{const i=app.indexOf(a), j=app.indexOf(b,i);assert.ok(i>=0&&j>i);return app.slice(i,j);};
const observations=fs.readFileSync('assets/observations.js','utf8');
vm.runInContext(observations+'\n'+read('function cloudWeather(', '// Some hourly ICON packets')+read('function rucFogEligible(', 'function liveEscape('),context);
(async()=>{
 const obs=vm.runInContext('WeatherObservation',context);
 await obs.refresh(()=>{},true);
 const sky=obs.current(point,height,t).cloud;
 assert.ok(sky.value>=10&&sky.value<30,JSON.stringify(sky));
 assert.equal(sky.provenance,'spatial');
 assert.equal(vm.runInContext('cloudWeather',context)(sky.value,true).condition,'Heiter','legacy sky rule gave a clear signal');
 const ev=obs.opaqueSatelliteCloudAt(point,t);
 assert.ok(ev);assert.equal(ev.time,cth.time*1000);
 assert.equal(obs.opaqueSatelliteCloudAt(point,cth.time*1000-1),null);
 assert.equal(obs.opaqueSatelliteCloudAt(point,cth.time*1000+45*60000+1),null);
 assert.equal(obs.opaqueSatelliteCloudAt([point[0]-.06,point[1]],t),null);
 const cloud=vm.runInContext('currentCloudWeather',context),state=cloud(null,point,t,{cloud:sky});
 assert.equal(state.condition,target);
 assert.equal(state.icon,null);
 assert.equal(state.fogObserved,undefined);
 assert.match(state.source,/SYNOP.*Meteosat CTH/);
 assert.equal(cloud(null,point,t,{cloud:{...sky,time:sky.time-31*60000}}).condition,'Wenig Bewölkung geschätzt · örtlich nicht bestätigt');
 assert.equal(cloud(null,point,t,{cloud:{...sky,provenance:'station'}}).condition,'Heiter','nearby height-compatible direct cloud measurements take precedence');
 assert.equal(cloud(null,point,t,{}).condition,'Bewölkung nicht verfügbar');
 assert.match(vm.runInContext('livePhaseWeather',context)(null,{rate:0,time:t,source:'RY'},null,point,t,{cloud:sky}).condition,/^Wolken im Satellitenbild/);
 assert.equal(vm.runInContext('livePhaseWeather',context)(null,{rate:2,time:t,source:'RY'},null,point,t,{cloud:sky}).condition,'Niederschlag · Art nicht bestimmt');
 // Use a mock only for the old-analysis presentation branch, not as weather evidence.
 vm.runInContext('function lastLocalAnalysis(){return retained;} let retained=null;\n'+read('function currentTemperatureDisplay(', 'const currentHourSignature='),context);
 const temperatureDisplay=vm.runInContext('currentTemperatureDisplay',context);
 const missing={kind:'missing',value:NaN};
 assert.equal(temperatureDisplay(missing,point,t),missing);
 vm.runInContext('retained={time:Date.now()-3*3600000,value:1}',context);
 const stale=temperatureDisplay(missing,point,t);
 assert.equal(stale.kind,'stale');assert.equal(stale.value,1);assert.match(stale.source,/nicht aktuell/);
 const fresh={kind:'observation',value:-1.6,time:t};
 assert.equal(temperatureDisplay(fresh,point,t),fresh);
 console.log('PASS: Freilingen real SYNOP '+sky.value.toFixed(2)+'% vs coherent real 9× CTH opacity means local cloudy/clear conflict, no fog claim; stale/current display states distinct.');
})().catch(err=>{console.error(err);process.exitCode=1;});
