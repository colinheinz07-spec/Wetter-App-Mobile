'use strict';
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {point,height,replayTime,station,cth:satellite,manifest,tile}=require(process.argv[2]||'./fixtures/freilingen-cloud-conflict-20261227.json'),now=replayTime*1000;
class ReplayDate extends Date {static now(){return now;}}
const context=vm.createContext({
 Date:ReplayDate,AbortSignal,TextDecoder,Uint8Array,atob,Map,Math,Number,console,point,height,now,manifest,tile,HOUR_MS:3600000,
 fetch:async url=>{
  const data=url.includes('mobile-observed-surface')?station:url.includes('mobile-satellite-cloud')?satellite:null;
  return data?{ok:true,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(data)).buffer}:{ok:false,status:404};
 },
 pointKey:p=>p?.join(',')||'',localTime:v=>new Date(v).toISOString().slice(11,16),frameVal:()=>NaN,frameHumidity:()=>NaN,
 forecastPriority:[],locationRuns:()=>[],quickRuns:()=>[],modelAgeLimit:()=>12,isNightAt:()=>false
});
const app=fs.readFileSync('assets/app.js','utf8'),read=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i);assert.ok(i>=0&&j>i);return app.slice(i,j);};
const observations=fs.readFileSync('assets/observations.js','utf8');
vm.runInContext(observations+'\n'+app.match(/function packedCell\(packed,n\)\{[^\n]+/)[0]+read('const frameAt=','function forecastCandidates(')+read('const liveAnalysisRoot=','let radarPhaseData=')+read('function cloudWeather(','// Some hourly ICON packets')+read('function rucFogEligible(','function liveEscape('),context);
(async()=>{
 const ev=s=>vm.runInContext(s,context);
 await ev('WeatherObservation').refresh(()=>{},true);
 ev('localHeights.set(pointKey(point),height)');
 const actual=ev('WeatherObservation.current(point,height,now).cloud');
 const cth=ev('WeatherObservation.opaqueSatelliteCloudAt(point,now)');
 console.log('actual cloud',actual,'satellite constraint',cth);
 assert.ok(actual.value<30&&actual.provenance==='spatial');
 assert.ok(cth);
 ev('const decoded=decodeLiveTile(validateLiveAnalysis(manifest,now),tile,point);liveAnalysisCache.set(pointKey(point),decoded)');
 console.log('actual model',ev('decoded.values.cloud'),ev('decoded.center'));
 const local=ev('liveLocalWeather(null,point,now)');console.log('selected current cloud',local.cloud);
 assert.ok(Math.abs(local.cloud.value-73.9)<1e-8);
 if(process.argv[2]){assert.equal(local.cloud.kind,'estimate');assert.match(local.cloud.source,/Ältere, noch gültige Modellanalyse/);assert.ok(cth.time-local.cloud.time>30*60000);assert.ok(now-local.cloud.time<=90*60000);}
 assert.match(local.cloud.source,/ICON-D2-RUC.*SYNOP.*Meteosat CTH/);
 const state=ev('currentWeatherDisplay(livePhaseWeather(null,null,null,point,now,liveLocalWeather(null,point,now)))');
 console.log('selected state without radar source',state);
 assert.equal(state.condition,'Wolkig');assert.match(state.evidence,/Niederschlag nicht bestätigt/);assert.equal(state.icon,'04_wolkig');
 assert.ok(Math.abs(state.classificationCloud-73.9)<1e-8);
 console.log('PASS: cropped exact original 27 December surface+CTH+native RUC values using production decoder and fused current-weather entry point; no external source substituted');
 if(!process.argv[2])require('node:child_process').execFileSync(process.execPath,[__filename,'./fixtures/freilingen-cloud-delayed-model-20261227.json'],{stdio:'inherit'});
})().catch(err=>{console.error(err);process.exitCode=1;});
