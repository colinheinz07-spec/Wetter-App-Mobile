'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(fs.existsSync('assets/app.js')?'assets/app.js':'index.html','utf8');
const start=source.indexOf('const forecastPeriodNames='),end=source.indexOf('function renderRealWeather()',start);
assert.ok(start>=0&&end>start);
const run='2026-11-22T00:00:00Z',hour=3600000;
const models=[{model:'ICON-D2',run,rain:1},{model:'ICON-EU',run,rain:0},{model:'IFS',run,rain:0},{model:'GFS',run,rain:2}];
const frameVal=(f,id)=>f?.values?.[id]??NaN;
const context=vm.createContext({frameVal,frameHumidity:f=>frameVal(f,'rh2'),localFormat:vm.runInNewContext(source.match(/^const localFormat=(.+);$/m)[1]),forecastCandidates:()=>models,forecastPeriod:(point,start,now,end,d)=>({rain:d.rain}),modelProvider:m=>m.startsWith('ICON')?'DWD':m==='IFS'?'ECMWF':'NOAA',modelAgeLimit:()=>12,HOUR_MS:hour});
const freshStart=source.indexOf('// Fresh snowfall is an interval accumulation'),freshEnd=source.indexOf('function forecastPeriod(',freshStart);
assert.ok(freshStart>=0&&freshEnd>freshStart);
const snowApi=vm.runInContext(source.slice(freshStart,freshEnd)+'\n({newSnowInterval,periodNewSnow,periodNewSnowBounds,snowfallText,forecastPrecipText,forecastPrecipAmounts,hourlyNewSnowWindow,hourlySnowBoundsWindow,quantityRange,forecastAmountText,forecastSnowAmountText})',context);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const snowData={},snowFrame=(i,values={})=>({d:snowData,hour:i,time:i*hour,values:{temp2:0,snowdepth:30,...values}});
const interval=(i,before,frame,amount=1)=>({start:i*hour,end:(i+1)*hour,hours:1,before,frame,amount});
const snowRows=Array.from({length:25},(_,i)=>snowFrame(i,{snowWaterTotal:i,ww:73,snowdepth:30-i/2}));
const snowIntervals=snowRows.slice(1).map((f,i)=>interval(i,snowRows[i],f));
const snowPeriods=Array.from({length:4},(_,i)=>({start:i*6*hour,end:(i+1)*6*hour,nativeIntervals:snowIntervals.slice(i*6,i*6+6)}));
close(snowApi.newSnowInterval(snowIntervals[0]),.7);
close(snowApi.periodNewSnow(snowPeriods[0]),4.2);
close(snowApi.periodNewSnow({periods:snowPeriods}),16.8); // snow cover shrinks, snowfall is still positive
close(snowApi.periodNewSnow({...snowPeriods[0],members:[snowPeriods[0],snowPeriods[1]]}),4.2);
close(snowApi.periodNewSnow({...snowPeriods[0],localHours:Array.from({length:6},()=>({newSnow:1}))}),6);
close(snowApi.periodNewSnow({...snowPeriods[0],localHours:[{newSnow:20}]}),4.2);
close(snowApi.hourlyNewSnowWindow([{start:0,end:hour,newSnow:1},{start:hour,end:2*hour,newSnow:3}],hour/2,hour*1.5),2);
assert.ok(Number.isNaN(snowApi.hourlyNewSnowWindow([{start:0,end:hour,newSnow:1}],hour/2,hour*1.5)));
assert.ok(Number.isNaN(snowApi.periodNewSnow({...snowPeriods[0],nativeIntervals:snowIntervals.slice(1,6)})));
close(snowApi.newSnowInterval(interval(0,snowFrame(0),snowFrame(1,{ww:73}),2)),1.4);
assert.equal(snowApi.newSnowInterval(interval(0,snowFrame(0),snowFrame(1,{ww:61}),2)),0);
assert.ok(Number.isNaN(snowApi.newSnowInterval(interval(0,snowFrame(0),snowFrame(1,{ww:68}),2))));
close(snowApi.newSnowInterval(interval(0,snowFrame(0,{snowGspTotal:0,snowConTotal:0}),snowFrame(1,{snowGspTotal:1,snowConTotal:1,ww:68}),3)),1.4);
const coarse={start:0,end:3*hour,hours:3,before:snowFrame(0,{snowWaterTotal:0}),frame:snowFrame(3,{snowWaterTotal:3}),amount:3};
close(snowApi.periodNewSnow({start:hour,end:2*hour,nativeIntervals:[coarse]}),.7);
assert.match(snowApi.forecastPrecipText({rain:1,newSnow:.7,weather:{icon:'21_schnee_2'}},'',true),/0,5–1 cm.*Neuschnee/);
assert.equal(snowApi.forecastPrecipText({rain:1,newSnow:0,weather:{icon:'11_regen_1'}}),'1–2 mm');
assert.equal(snowApi.forecastPrecipText({rain:1,newSnow:NaN,weather:{icon:'21_schnee_2'}}),'Menge unsicher Neuschnee');
assert.equal(snowApi.forecastPrecipText({rain:NaN,newSnow:NaN,weather:{icon:'21_schnee_2'}}),'Menge unklar Neuschnee');
for(const [v,text] of [[0,'0 mm'],[.2,'0–1 mm'],[1.4,'1–2 mm'],[4.1,'2–5 mm'],[9.4,'5–10 mm'],[12,'10–20 mm'],[28,'20–50 mm'],[72,'50–100 mm']])assert.equal(snowApi.quantityRange(v),text);
const displayCases=[[0,'0'],[.0001,'0–0,5'],[.49999,'0–0,5'],[.5,'0,5–1'],[.99999,'0,5–1'],[1,'1–2'],[2,'2–5'],[5,'5–10'],[10,'10–20'],[20,'20–50'],[50,'50–100'],[100,'100–200'],[150,'100–200'],[200,'200–500'],[300,'200–500'],[500,'200–500'],[500.0001,'&gt;500']];
for(const [v,display] of displayCases){
 assert.equal(snowApi.forecastAmountText(v),display+' mm');
 assert.equal(snowApi.forecastSnowAmountText([v,v]),display+' cm');
}
for(const v of [NaN,-.001,Infinity,null,'2'])assert.equal(snowApi.forecastAmountText(v),'Menge unklar');
// Native decimal differencing and sums can land a few ULP below a class
// boundary; only remove machine precision noise, not meteorological values.
assert.equal(snowApi.forecastAmountText(.9999999999999994),'1–2 mm');
assert.equal(snowApi.forecastAmountText(.99999),'0,5–1 mm');
assert.equal(snowApi.forecastAmountText(500.0000000000001),'200–500 mm');
assert.equal(snowApi.forecastSnowAmountText([2,20]),'Menge unsicher');
assert.equal(snowApi.forecastSnowAmountText([5.1,9.9]),'5–10 cm · unsicher');
assert.equal(snowApi.forecastSnowAmountText([0,.1]),'0–0,5 cm · unsicher');
assert.equal(snowApi.forecastSnowAmountText([2,1]),'Menge unklar');
const mixedInterval=interval(0,snowFrame(0),snowFrame(1,{ww:68}),1);
const uncertain={start:0,end:hour,rain:1,nativeIntervals:[mixedInterval]};
assert.deepEqual(Array.from(snowApi.periodNewSnowBounds(uncertain)),[0,1.6]);
const combined=snowApi.periodNewSnowBounds({periods:[uncertain,snowPeriods[0]]});close(combined[0],4.2);close(combined[1],5.8);
assert.equal(snowApi.snowfallText(combined),'2–10 cm');
assert.deepEqual(Array.from(snowApi.hourlySnowBoundsWindow([{start:0,end:hour,newSnowBounds:[0,2]},{start:hour,end:2*hour,newSnow:2}],hour/2,hour*1.5)),[1,2]);
// A complete dry observed water ledger contributes 0 cm of new snowfall
// to the same analysis. A gap, positive trace, or an uncleared model fallback
// remains unknown, even when the displayed water range begins at 0 mm.
const dryHour={start:0,end:hour,historical:true,rain:0,segments:[{start:0,end:hour,amount:0,source:'DWD RADOLAN RW'}]};
const drySection={start:0,end:6*hour,elapsedSection:true,closedRadarWaterComplete:true,rain:0};
assert.deepEqual(Array.from(snowApi.periodNewSnowBounds(dryHour)),[0,0]);
assert.deepEqual(Array.from(snowApi.periodNewSnowBounds(drySection)),[0,0]);
assert.equal(snowApi.periodNewSnowBounds({...drySection,closedRadarWaterComplete:false}),null);
assert.equal(snowApi.periodNewSnowBounds({...drySection,rain:.01}),null);
assert.equal(snowApi.periodNewSnowBounds({...dryHour,rain:NaN}),null);
assert.equal(snowApi.periodNewSnowBounds({...dryHour,segments:[{...dryHour.segments[0],end:hour/2}]}),null);
assert.equal(snowApi.periodNewSnowBounds({...dryHour,segments:[{...dryHour.segments[0],source:'DWD RV'}]}),null);
assert.equal(snowApi.periodNewSnowBounds({...dryHour,segments:[{...dryHour.segments[0],amount:.001}]}),null);
assert.deepEqual(Array.from(snowApi.periodNewSnowBounds({periods:[drySection,drySection,drySection,{newSnow:0,rain:0}]})),[0,0]);
assert.equal(snowApi.periodNewSnowBounds({periods:[{...drySection,rain:.01},{newSnow:0,rain:0}]}),null);
assert.deepEqual(Array.from(snowApi.periodNewSnowBounds({hasHistory:true,localHours:[dryHour,{newSnow:0}]})),[0,0]);
assert.equal(snowApi.periodNewSnowBounds({hasHistory:true,localHours:[{...dryHour,rain:NaN},{newSnow:0}]}),null);
const api=vm.runInContext(source.slice(start,end)+'\n({periodDetailMean,periodWindDirection,periodWetHours,periodPrecipChance,periodSnowfallWater})',context);
const d={},rows=Array.from({length:7},(_,i)=>({d,time:i*hour,values:{dew:-2+i,rh2:80,wind:15,winddir:i%2?10:350,snowWaterTotal:i*.5,pop:20+i*5}}));
const p={start:0,end:6*hour,duration:6,rain:3,rows,intervals:rows.slice(1).map((frame,i)=>({hours:1,frame,amount:i<3?1:0}))};
assert.equal(api.periodWetHours(p),3);
assert.equal(api.periodWetHours({...p,rain:0,intervals:[]}),0);
assert.ok(Number.isNaN(api.periodWetHours({...p,intervals:[{hours:6,amount:3}]})));
assert.ok(Number.isNaN(api.periodWetHours({...p,intervals:p.intervals.slice(1)})));
assert.equal(api.periodWetHours({...p,members:[p,{...p,rain:0}]}),1.5);
assert.equal(api.periodDetailMean(p,f=>frameVal(f,'dew')),1);
assert.equal(api.periodDetailMean(p,f=>frameVal(f,'rh2')),80);
assert.match(api.periodWindDirection(p),/^aus Nord \(0°\)$/);
assert.equal(api.periodWindDirection({...p,rows:[],wind:1}),'Sehr schwacher Wind');
assert.equal(api.periodWindDirection({...p,rows:[],wind:20}),'Nicht verfügbar');
assert.equal(api.periodSnowfallWater(p),3);
assert.ok(Number.isNaN(api.periodSnowfallWater({...p,rows:[rows[0],{...rows[6],d:{}}]})));
const now=Date.parse(run), future={...p,start:now,end:now+6*hour};
assert.equal(api.periodPrecipChance(future,null,now).value,'50 %');
const noPop={...future,intervals:p.intervals.map(r=>({...r,frame:{values:{}}}))};
const agreement=api.periodPrecipChance(noPop,null,Date.parse(run));
assert.equal(agreement.value,'2 von 3');
assert.equal(agreement.short,'≥ 0,1 mm: 2 von 3 Modellfamilien');
assert.match(agreement.note,/keine kalibrierte/);
assert.equal(api.periodPrecipChance(noPop,null,now+24*hour).value,'—');
assert.equal(api.periodPrecipChance(future,null,now+hour).short,''); // already started; cannot imply observed coverage
assert.equal(api.periodPrecipChance(future,null,now+6*hour).short,''); // already ended
for(const m of models)m.rain=0;
assert.equal(api.periodPrecipChance(noPop,null,now).short,'≥ 0,1 mm: 0 von 3 Modellfamilien');
models[2].rain=NaN;
assert.equal(api.periodPrecipChance(noPop,null,now).short,'≥ 0,1 mm: 0 von 2 Modellfamilien');
models[3].run=new Date(now+hour).toISOString();
assert.equal(api.periodPrecipChance(noPop,null,now).value,'—'); // incomplete coverage / future initialization
const next={...noPop,start:now+25*hour,end:now+31*hour};
assert.equal(api.periodPrecipChance(next,null,now+24*hour).value,'—'); // stale families

console.log('PASS: hourly wet duration, coarse/missing data, blended duration, humidity/dew, circular wind direction, snow water, new snow hourly/6 h/day and rain/mixed phase, true probability vs. model agreement');

{
 const provenance=vm.runInNewContext(source.slice(source.indexOf('function forecastRunLabels('),source.indexOf('function periodDetailHTML('))+'\n({forecastRunLabels,temperatureHourOrigin,periodTemperatureOrigin})',{localTime:t=>new Date(t).toISOString().slice(0,16)});
 const frame=(model,run)=>({d:{model,run}}), d2=frame('ICON-D2',run), gfs=frame('GFS','2026-11-22T06:00:00Z'), ifs=frame('IFS','2026-11-22T00:00:00Z');
 assert.match(provenance.temperatureHourOrigin({temperature:1,model:'IFS',temperatureFrames:[d2]}),/^ICON-D2 · Lauf 2026-11-22T00:00/);
 assert.equal(provenance.temperatureHourOrigin({temperature:1,temperatureFrames:[d2],temperatureSample:{source:'DWD'}}),'DWD');
 assert.equal(provenance.temperatureHourOrigin({temperature:NaN,temperatureFrames:[gfs]}),'Keine Temperaturprognose');
 const mixed=provenance.periodTemperatureOrigin({model:'ICON-D2',temperatureHours:[{temperature:1,temperatureFrames:[ifs,gfs]},{temperature:1,observed:true},{temperature:2,temperatureFrames:[ifs]},{temperature:NaN,temperatureFrames:[d2]}]});
 assert.match(mixed,/^Stationsmessung \/ IFS · Lauf 2026-11-22T00:00 Uhr \/ GFS · Lauf 2026-11-22T06:00 Uhr$/);
 console.log('PASS: provenance for actual temperature model runs, consensus, observations and unavailable data');
}

// Product metadata only: no synthetic meteorological values used by any dataset.
{
 const chunk=(a,b)=>{const i=source.indexOf(a), j=source.indexOf(b,i);assert.ok(i>=0&&j>i,a);return source.slice(i,j)};
 const src=chunk('const ifsFallback=','const locationRuns=')+chunk('function validateIconSourceGrid','const shortModelCache=')+chunk('function validateNativeMapManifest','async function fetchNativeMapModel')+chunk('function validatePointManifest','function pointCell')+chunk('function currentSource(','\n')+chunk('function validateRealData','function decodeRealField')+chunk('function modelStatus()','function selectModelDataMode');
 const pointCore=['temp2','dew','wind','slp','cloud','rainTotal'];
 let localTile=null;
 const ctx=vm.createContext({pointCore,localTime:()=>'12:00',nativeTemperatureTile:()=>localTile,matchingNativeMap:()=>localTile,modelDataMode:'real',mapSource:'model',mapHour:1,mapLayer:'temp2',realData:()=>({model:'ICON-D2',run:new Date().toISOString(),frames:{}}),modelProvider:()=>'DWD',modelAgeLimit:()=>12});
 const grid=vm.runInContext(src+'\n({validateNativeMapManifest,validatePointManifest,validateRealData,currentSource,temperatureRaster,modelStatus})',ctx);
 const time='2026-12-04T12:00:00Z', sourceGrid={type:'unstructured_grid',uuid:'c6b12daa91ad64045b26c1b6452a2a20',mapping:'nearest-cell-center',maxDistanceKm:3}, keys=['temp2','dew','wind','slp','cloud','rainTotal'];const m={schema:2,model:'ICON-D2',run:time,generated:time,hours:[0,1],grid:{west:4,south:47,step:.02,scale:.1,missing:-32768,nx:10,ny:10},scales:Object.fromEntries(keys.map(k=>[k,.1])),frames:{0:keys,1:keys},sourceGrid};
 const packet=grid.validateNativeMapManifest(m,m.model,'icon-d2');
 const point=grid.validatePointManifest({...m,schema:3,tileSize:12},m.model);
 assert.deepEqual({...packet.sourceGrid},sourceGrid);
 assert.deepEqual({...point.sourceGrid},sourceGrid);
 for(const d of [packet,{...point,pointNative:true}]){
  assert.match(grid.currentSource({d,time:0}),/ICON-Dreiecksraster · Rasterabbildung/);
  assert.doesNotMatch(grid.currentSource({d,time:0}),/Originalraster/);
 }
 assert.match(grid.temperatureRaster({...point,pointNative:true},[]),/ICON-Dreiecksraster · Rasterabbildung/);
 assert.match(grid.temperatureRaster({...point,pointNative:false},[]),/ICON-Dreiecksraster · Rasterabbildung/);
 assert.match(grid.temperatureRaster({...point,sourceGrid:undefined,pointNative:true},[]),/^Originalraster/);
 assert.match(grid.temperatureRaster({...point,sourceGrid:undefined,pointNative:false},[]),/^Reduziertes/);
 const compact={...m,schema:1,frames:Object.fromEntries(m.hours.map(h=>[h,Object.fromEntries(keys.map(k=>[k,'A'.repeat(4*Math.ceil(200/3))]))]))};
 assert.deepEqual({...grid.validateRealData(compact,m.model).sourceGrid},sourceGrid);
 localTile={meta:{model:m.model,grid:{dx:.02},sourceGrid}};
 const legacyCompact={model:m.model,grid:{step:.05}};
 assert.match(grid.temperatureRaster(legacyCompact,[]),/ICON-Dreiecksraster · Rasterabbildung/);
 assert.equal(grid.modelStatus().label,'ICON-Dreiecksraster · Rasterabbildung');
 assert.doesNotMatch(grid.modelStatus().detail,/Originalraster/);
 localTile={meta:{model:m.model,grid:{dx:.02}}};
 assert.match(grid.temperatureRaster(legacyCompact,[]),/^Originalraster/);
 assert.equal(grid.modelStatus().label,'Originalraster');
 assert.match(grid.currentSource({d:{model:'ICON-D2-RUC',gridMapping:'nearest-source-cell'},time:0}),/2,2-km-Modellzelle · Rasterabbildung/);
 assert.match(grid.currentSource({d:{model:'IFS',pointNative:true},time:0}),/Originalraster/);
 for(const sourceGrid of [null,{...m.sourceGrid,uuid:'bad'},{...m.sourceGrid,mapping:'interpolation'},{...m.sourceGrid,maxDistanceKm:Infinity}]){
  assert.throws(()=>grid.validateNativeMapManifest({...m,sourceGrid},m.model,'icon-d2'),/Rasterherkunft/);
  assert.throws(()=>grid.validatePointManifest({...m,schema:3,tileSize:12,sourceGrid},m.model),/Rasterherkunft/);
 }
 assert.throws(()=>grid.validateNativeMapManifest({...m,model:'IFS'},'IFS','ifs'),/Rasterherkunft/);
 console.log('PASS: mapped ICON source validated and distinct from original, reduced and RUC products');
}

{
 const at=source.indexOf('const forecastTempBands='),stop=source.indexOf('function dayRow(',at);
 assert.ok(at>=0&&stop>at);
 const api=vm.runInContext(source.slice(at,stop)+'\n({dayTemperatureRange,forecastTemperature})',context);
 assert.match(api.dayTemperatureRange(0,0,0,0),/range-point.*--range-point:50.00%/);
 assert.match(api.dayTemperatureRange(-.1,.4,-1,2),/range-point/);
 assert.equal(api.dayTemperatureRange(4,1,-1,10),api.dayTemperatureRange(1,4,-1,10));
 assert.match(api.dayTemperatureRange(4,1,-1,10),/left:20.00%;width:30.00%/);
 assert.match(api.dayTemperatureRange(NaN,4,-1,10),/range-missing/);
 assert.doesNotMatch(api.dayTemperatureRange(NaN,4,-1,10),/range-fill/);
 assert.match(api.forecastTemperature(4,'low',false,'Nachtminimum'),/Nachtminimum: 4 Grad/);
 const precip=snowApi.forecastPrecipAmounts;
 assert.equal(precip({rain:1.4,newSnow:0,weather:{icon:'11_regen_1'}},{withSnow:true}),'<span class="forecast-water-equivalent">Gesamt: 1–2 mm</span>');
 assert.equal(precip({rain:1.4,newSnow:.7,weather:{icon:'22_schneeregen'}},{withSnow:true}),'<span class="forecast-water-equivalent">Gesamt: 1–2 mm</span><span class="forecast-fresh-snow">Neuschnee: 0,5–1 cm</span>');
 assert.match(precip({rain:NaN,newSnow:NaN,weather:{icon:'22_schneeregen'}},{withSnow:true}),/Gesamt: Menge unklar.*Neuschnee: Menge unklar/);
 assert.doesNotMatch(precip({rain:1.4,newSnow:0,weather:{icon:'66_gefrierender_nebel'}},{withSnow:true}),/Neuschnee/);
 console.log('PASS: identical/rounded/inverted/missing day bounds and separate equivalent vs. depth');
}

{
 const ui=vm.runInContext(source.slice(source.indexOf('function plainWindDirection('),source.indexOf('function periodDetailMean('))+'\n({plainWindDirection,hourPrecipProbability,hourOverviewHTML})',Object.assign(context,{hourlyField:(h,id)=>h.values?.[id]}));
 assert.equal(ui.plainWindDirection(270,15),'aus West');
 assert.equal(ui.plainWindDirection(225,15,true),'aus Südwest (225°)');
 assert.equal(ui.plainWindDirection(360,15),'aus Nord');
 assert.equal(ui.plainWindDirection(0,0),'Windstill');
 assert.equal(ui.plainWindDirection(NaN,10),'—');
 const now=Date.parse(run),h={start:now+hour,end:now+2*hour,step:1,frame:{time:now+2*hour,d:{run,model:'ICON-D2'},values:{pop:65}},values:{wind:15,gust:30,winddir:270}};
 assert.equal(ui.hourPrecipProbability(h,now),65);
 assert.equal(ui.hourPrecipProbability({...h,frame:{...h.frame,values:{pop:0}}},now),0);
 for(const changed of [{currentHour:true},{step:3},{start:now-hour},{frame:{...h.frame,interpolated:true}},{frame:{...h.frame,values:{pop:101}}},{frame:{...h.frame,values:{}}}])assert.ok(Number.isNaN(ui.hourPrecipProbability({...h,...changed},now)));
 assert.match(ui.hourOverviewHTML(h,now),/65 %.*15 km\/h.*aus West.*Böen 30 km\/h/);
 const current={...h,currentHour:true,currentSamples:{wind:{value:5},gust:{value:8},winddir:{value:0}}};
 assert.match(ui.hourOverviewHTML(current,now),/—.*5 km\/h.*aus Nord.*Böen 8 km\/h/);
 assert.match(ui.hourOverviewHTML(current,now),/class="hour-probability" hidden/);
 assert.doesNotMatch(ui.hourOverviewHTML({...current,currentSamples:{}},now),/15 km\/h|30 km\/h|65 %/);
 console.log('PASS: hourly direction, probability boundaries, missing live values and no deterministic probability');
}

{
 const section=source.slice(source.indexOf('function sectionTimeCopy('),source.indexOf('function periodDetailHTML('));
 const rain=source.slice(source.indexOf('function dayCardRain('),source.indexOf('function forecastDay('));
 const api=vm.runInNewContext(rain+section+'\n({sectionTimeCopy,periodRainDetailAmount})',{
  forecastAmountText:snowApi.forecastAmountText,forecastPrecipAmounts:snowApi.forecastPrecipAmounts,localFormat:context.localFormat
 });
 const p={start:0,end:6*hour,rain:NaN,localHours:[{segments:[{start:0,end:hour,amount:2,source:'DWD RADOLAN RW'},{start:hour/2,end:hour*2,amount:99,source:'DWD RADOLAN RW'},{start:hour*2,end:hour*3,amount:3,source:'ICON-D2'}]}]};
 assert.match(api.sectionTimeCopy(p,0),/^Laufender Abschnitt/);assert.equal(api.sectionTimeCopy(p,-1),'');
 assert.match(api.sectionTimeCopy(p,hour),/^Laufender Abschnitt/);
 assert.match(api.sectionTimeCopy(p,6*hour),/^Vergangener Abschnitt/);
 assert.match(api.periodRainDetailAmount(p),/Teilmenge: 5–10 mm/);
 assert.match(api.periodRainDetailAmount({rain:NaN,balance:true,periods:[p]}),/Teilmenge: 5–10 mm/);
 assert.equal(api.periodRainDetailAmount({...p,rain:0}),'0 mm');
 assert.match(api.periodRainDetailAmount({...p,localHours:[],balance:true}),/— mm/);
 assert.equal(api.periodRainDetailAmount({rain:NaN}),'Menge unklar');
 assert.match(api.periodRainDetailAmount({rain:8.3}),/5–10 mm · Rechenwert ca. 8,3 mm/);
 assert.match(api.periodRainDetailAmount({rain:NaN,periods:[{start:0,end:hour,rain:2},{start:hour,end:2*hour,rain:NaN,intervals:[]}]}),/Teilmenge: 2–5 mm/);
 assert.match(api.periodRainDetailAmount({rain:NaN,start:0,end:2*hour,intervals:[{start:0,end:hour,amount:0.5},{start:hour,end:2*hour,amount:NaN}]}),/Teilmenge: 0,5–1 mm/);
 assert.doesNotMatch(api.periodRainDetailAmount({rain:NaN,start:0,end:2*hour,elapsedSection:true,intervals:[{start:0,end:hour,amount:0.5}]}),/0,5 mm/);
 console.log('PASS: daypart elapsed boundary, known rainfall, nonoverlap and explicit gaps');
}

// Original Freilingen hourly RUC gusts through 14 UTC, immutable history
// 692cb83d2bae3e96b2b6c68bb3dc73742a5689cf, point tile 5-5. The 15 UTC
// archive slot was still absent at 15:09 UTC. Synthetic pending forecast
// controls ensure a partial display never becomes a complete warning value.
{
 const api=vm.runInNewContext(source.slice(source.indexOf('function availableGustSummary('),source.indexOf('function periodRainDetailAmount('))+'\n({availableGustSummary,gustSummaryText})',{localFormat:context.localFormat,frameVal,hourlyField:(h,id)=>h.values?.[id]});
 const p={gust:NaN,hasHistory:true,localHours:[22.6,21,20.6,NaN].map(v=>({historical:true,historicalGust:{value:v,complete:Number.isFinite(v)}}))};
 assert.equal(api.availableGustSummary(p).value,22.6);assert.equal(api.availableGustSummary(p).partial,true);assert.match(api.gustSummaryText(p),/23 km\/h · verfügbare Teilwerte/);
 assert.ok(Number.isNaN(p.gust),'partial evidence is for display, not a new complete value');
 const d={gust:NaN,periods:[p,{gust:18},{gust:NaN},{gust:20}]};assert.equal(api.availableGustSummary(d).value,22.6);
 assert.equal(api.gustSummaryText({gust:0}),'0 km/h');assert.equal(api.gustSummaryText({gust:NaN}),'—');
 console.log('PASS source-backed partial Freilingen gust display, day aggregation, true zero, unchanged authoritative data');
}

// A 6h card cannot turn deterministic agreement, or the maximum of several
// shorter probabilities, into a 6h probability; those remain in Details.
{
 const start=source.indexOf('function periodCardChance('),end=source.indexOf('function periodSnowfallWater(',start);
 const cardChance=vm.runInNewContext(source.slice(start,end)+';periodCardChance');
 const p={start:0,end:6*3600000,duration:6,intervals:[{start:0,end:6*3600000,hours:6,estimated:false}]};
 assert.equal(cardChance(p,{value:'50 %'}),'50 %');
 assert.equal(cardChance(p,{value:'3 von 3'}),'');
 assert.equal(cardChance(p,{value:'—'}),'');
 assert.equal(cardChance({...p,intervals:[{...p.intervals[0],estimated:true}]},{value:'50 %'}),'');
 assert.equal(cardChance({...p,intervals:[{start:0,end:3*3600000,hours:3},{start:3*3600000,end:6*3600000,hours:3}]},{value:'50 %'}),'');
 console.log('PASS: card shows only an explicit probability covering the exact period; other evidence is detail-only');
}
