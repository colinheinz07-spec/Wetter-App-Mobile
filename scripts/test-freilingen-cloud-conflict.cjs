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
 const unresolvedWithoutRadar=vm.runInContext('livePhaseWeather',context)(null,null,null,point,t,{cloud:sky});
 assert.equal(unresolvedWithoutRadar.icon,null);
 assert.equal(unresolvedWithoutRadar.uncertainSky,true);
 assert.match(unresolvedWithoutRadar.evidence,/Wolken im Satellitenbild/);
 assert.match(unresolvedWithoutRadar.evidence,/Niederschlag nicht bestätigt/);
 assert.match(unresolvedWithoutRadar.source,/SYNOP.*Meteosat CTH/);
 assert.match(state.source,/SYNOP.*Meteosat CTH/);
 const model={value:74,kind:'analysis',time:cth.time*1000,source:'ICON-D2-RUC'};
 context.liveSample=()=>model;
 const revised=cloud(null,point,t,{cloud:sky});
 assert.equal(revised.condition,'Wolkig');
 assert.equal(revised.classificationCloud,74);
 assert.match(revised.source,/ICON-D2-RUC.*SYNOP.*Meteosat CTH/);
 assert.equal(cloud(null,point,t,{cloud:{...sky,time:cth.time*1000-31*60000}}).condition,'Heiter');
 assert.equal(cloud(null,point,t,{cloud:sky}).icon,'09_nachts_wolkig');
 // Regression for source timing after production refresh: previous native
 // analysis still physically valid, opaque CTH plus recent spatial station
 // conflict. Preserve older source timestamp; never relabel as observation.
 context.liveSample=()=>({...model,time:cth.time*1000-60*60000});
 const older=cloud(null,point,t,{cloud:sky});
 assert.equal(older.condition,'Wolkig');assert.match(older.evidence,/älterer Modellstand/);assert.match(older.source,/Ältere, noch gültige Modellanalyse/);
 const retained=vm.runInContext('resolveCurrentCloud',context)(null,point,t,sky).sample;
 assert.equal(retained.kind,'estimate');assert.equal(retained.time,cth.time*1000-60*60000);
 const forecastAtCth={d:{model:'ICON-D2',run:new Date(cth.time*1000-3600000).toISOString()},hour:1,time:cth.time*1000,point,values:[82,70,30,10]};
 const coTimed=cloud(forecastAtCth,point,t,{cloud:sky});assert.equal(coTimed.classificationCloud,82);assert.match(coTimed.source,/Modellprognose zur Beobachtungszeit/);
 const rejected=cloud({...forecastAtCth,point:[0,0]},point,t,{cloud:sky});assert.equal(rejected.classificationCloud,74);
 context.liveSample=()=>({...model,time:t-91*60000});
 assert.equal(cloud(null,point,t,{cloud:sky}).icon,null,'expired analysis never republished');
 context.liveSample=()=>({...model,time:t+1});
 assert.equal(cloud(null,point,t,{cloud:sky}).icon,null,'future analysis rejected');
 context.liveSample=()=>({...model,value:8});
 assert.equal(cloud(null,point,t,{cloud:sky}).icon,null,'contradictory modeled sky does not resolve opaque CTH');
 context.liveSample=()=>model;
 assert.equal(cloud(null,point,t,{cloud:{...sky,provenance:'station'}}).condition,'Heiter','nearby height-compatible direct cloud measurements take precedence');
 assert.equal(cloud(null,point,t,{}).condition,'Wolkig');
 context.liveSample=()=>null;
 assert.equal(cloud(null,point,t,{}).icon,null,'CTH cannot determine local cloud class alone');
 context.liveSample=()=>model;
 assert.match(vm.runInContext('livePhaseWeather',context)(null,{rate:0,time:t,source:'RY'},null,point,t,{cloud:sky}).condition,/^Wolkig/);
 assert.equal(vm.runInContext('livePhaseWeather',context)(null,{rate:2,time:t,source:'RY'},null,point,t,{cloud:sky}).condition,'Niederschlag · Art nicht sicher bestimmbar');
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

// Same-frame presentation contract. The inconsistent sample below replays actual
// 2026-12-06 06Z+12 ICON-D2 original GRIB values. Invalid source cell 416394
// is deliberately not rounded or repaired. Other cases only test software behavior.
{
 const HOUR_MS=3600000, now=Date.UTC(2026,11,6,18),run=new Date(now-12*HOUR_MS).toISOString();
 const fields=['cloud','lowcloud','midcloud','highcloud'], point=[7.8,50.5];
 const frame=(values,model='ICON-D2',time=now)=>({d:{model,run},hour:12,time,point,values});
 const bad=frame([41.423828125,0,44.890625,29.361328125]);
 const consistent=frame([100,100,0,0],'ICON-EU');
 let alternatives={},count=0;
 Object.assign(context,{
  forecastPriority:['ICON-D2','ICON-EU'],
  currentGridFrame:(_p,_t,[name])=>{count++;return alternatives[name];},
  HOUR_MS,modelAgeLimit:()=>24,frameVal:(f,id)=>f.values[fields.indexOf(id)],
  currentSource:f=>f.d.model+' · 18:00',liveEscape:x=>x,displayValue:(v)=>v,
 });
 vm.runInContext(read('const cloudDetailFields=', 'function liveDetailGroups('),context);
 const render=vm.runInContext('coherentModelCloudDetails',context);
 assert.ok(render(point,now,bad).every(row=>row[1]==='—'&&row[3].startsWith('Kein konsistenter vollständiger')));
 assert.ok(render(point,now,frame([100,NaN,0,0])).every(row=>row[1]==='—'));
 assert.ok(render(point,now,frame([10,NaN,5,0],undefined,now-7*HOUR_MS)).every(row=>row[1]==='—'));
 assert.ok(render(point,now,frame([10,4,5,0],undefined,now+1)).every(row=>row[1]==='—'));
 alternatives={'ICON-D2':bad,'ICON-EU':consistent};
 const coherent=render(point,now,bad);
 assert.deepEqual(Array.from(coherent,row=>row[1]),[100,100,0,0]);
 assert.ok(coherent.every(row=>row[3]===coherent[0][3]&&row[3].startsWith('ICON-EU')&&row[0].endsWith(' · Modell')));
 count=0;
 assert.deepEqual(Array.from(render(point,now,frame([58,50,45,20])),row=>row[1]),[58,50,45,20],'overlapping cloud can legitimately sum above total');
 assert.equal(count,0,'no alternative model loads/queries when current frame is coherent');
 assert.deepEqual(Array.from(render(point,now,frame([0,0,0,0])),row=>row[1]),[0,0,0,0],'known clear set is not missing');
 assert.match(app,/\['Wolkenschichten · Modell','eye',coherentModelCloudDetails\(point,now,f\)\]/);
 assert.match(app,/observedVisibilityDetail\(point,now\),m\('Sichtweite · Modell'/);
 console.log('PASS: local total is separate; model cloud details use one complete coherent frame; rejects an actual native 41.42% total / 44.89% mean-layer contradiction; preserves explicit station/model visibility.');
}
