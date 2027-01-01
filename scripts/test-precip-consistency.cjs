'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/app.js','utf8'),HOUR_MS=3600000;
const slice=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return source.slice(i,j);};
const models=['ICON-D2','ICON-EU','IFS','GFS','AIFS'],provider=m=>m.startsWith('ICON')?'DWD':m.startsWith('AIFS')||m==='IFS'?'ECMWF':'NOAA';
function api(rows,{obs,rv=[]}={}){
 const raw=(f,id)=>{if(!f)return NaN;if(f.interpolated){const a=raw(f.before,id),b=raw(f.after,id);return Number.isFinite(a)&&Number.isFinite(b)?a+(b-a)*f.fraction:NaN;}return f.d.values[f.hour]?.[id]??NaN;};
 const box={HOUR_MS,forecastPriority:models,longForecastPriority:['IFS','AIFS','GFS','ICON-EU','ICON-D2'],locationRuns:m=>rows.filter(r=>r.model===m),modelProvider:provider,modelAgeLimit:m=>provider(m)==='DWD'?18:36,nativeTemperatureValue:(d,p,h,key)=>d.values[h]?.[key]??null,frameVal:raw,temperatureRaster:()=>'',dailyWeatherFrame:()=>null,forecastIcon:(r,n,h)=>({amount:n,intervalTotal:r.reduce((s,v)=>s+v.amount,0)}),frameWeather:()=>({icon:null}),isNightAt:()=>false,radarForecastRows:()=>rv,radarNowcastData:null,applyCurrentHour:h=>h,observationHeight:()=>0,temperatureForecastAt:()=>({value:1})};
 if(obs)box.WeatherObservation=obs;
 return vm.runInContext(slice('function forecastLeadPriority(','const modelProvider=')+slice('const frameAt=','// Fresh snowfall')+slice('function precipitationWaterTolerance(','function modelSnowFraction(')+slice('function newSnowInterval(','// Display buckets')+slice('function addSnowBounds(','function snowfallText(')+slice('function forecastPeriod(','// One hourly precipitation timeline')+slice('function nativeSnowModelEstimate(','function sumFreshSnow(')+slice('function modelSnowForSegments(','// Observation-anchored short-range forecast')+'\n({forecastPeriod,consensusPeriod,newSnowInterval,localPrecipitationHour,periodNewSnowBounds})',vm.createContext(box));
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`),run='2026-12-23T12:00:00+00:00',r=Date.parse(run),now=Date.parse('2026-12-23T22:25:00Z');
// Actual Fischen i.Allgäu cells (10.27E,47.46N), two native intervals at
// immutable 12 UTC manifests 504d411c31096a47a0249543250d597688b85c5f
// (IFS 0.25 fallback) and 00cc19d7691024146a1de7338248d1573e099a08 (GFS).
// GFS 41.2→51.7 mm, IFS 37.6→37.6 mm. Native 6h amounts differ.
// AIFS is a deliberately synthetic related-family control, not real data.
const mk=(model,a,b,t0,t1)=>({model,run,hours:Array.from({length:18},(_,i)=>6*i),values:{90:{rainTotal:a,temp2:t0},96:{rainTotal:b,temp2:t1}}});
const data=[mk('IFS',37.6,37.6,-.9,5.8),mk('GFS',41.2,51.7,1.7,.2),mk('AIFS',0,200,0,0)];
let f=api(data),p=f.consensusPeriod([10.27,47.46],r+90*HOUR_MS,now,r+96*HOUR_MS);
assert.equal(p.members.length,2,'related ECMWF products must not count twice');close(p.rain,5.25);
close(p.intervals.reduce((s,v)=>s+v.amount,0),p.rain);assert.deepEqual(Array.from(p.intervals,r=>r.family),['ECMWF','NOAA']);
assert.deepEqual(Array.from(p.intervals,r=>r.weight),[.5,.5]);close(p.intervals[1].originalAmount,10.5);close(p.intervals[1].amount,5.25);
// Synthetic current-hour regression reproduces the observed :26:03 boundary.
const start=Date.parse('2026-12-23T22:00:00Z'),time=start+26*60000+3000;
const d={model:'ICON-D2',run:new Date(start-2*HOUR_MS).toISOString(),hours:[0,1,2,3,4],values:{}};
for(let h=0;h<=4;h++)d.values[h]={temp2:-2,cloud:100,rainTotal:h*4,snowWaterTotal:h*4,dew:-2,wind:4,slp:1000};
const observed=Array.from({length:5},(_,i)=>({start:start+i*300000,end:start+(i+1)*300000,amount:0,source:'DWD RADOLAN RY'})),obs={observedIntervals:()=>observed,localTemperatureSeries:()=>[]};
const rv=[{start:start+25*60000,end:start+HOUR_MS,amount:0,source:'DWD RV'}];
let B=api([d],{obs,rv}).localPrecipitationHour([0,0],start,time);close(B.rain,0);close(B.newSnow,0);assert.equal(B.segments.reduce((s,r)=>s+r.end-r.start,0),HOUR_MS);assert.match(B.rainSource,/letztem abgeschlossenen 5-Minuten-Intervall/);
let gap=api([d],{obs:{...obs,observedIntervals:()=>observed.slice(0,4)},rv}).localPrecipitationHour([0,0],start,time);assert.ok(Number.isNaN(gap.rain));assert.ok(gap.snowAmountUnknown);
let wet=api([d],{obs,rv:[{...rv[0],amount:1}]}).localPrecipitationHour([0,0],start,time);close(wet.rain,1);assert.ok(wet.snowAmountUnknown);assert.equal(wet.newSnowBounds,null);assert.equal(f.periodNewSnowBounds(wet),null);
let mixedPeriod={start,end:start+HOUR_MS,rain:1,radarUsed:true,localHours:[wet],nativeIntervals:[]};assert.equal(f.periodNewSnowBounds(mixedPeriod),null,'must not replace radar snow uncertainty with original model depths');
// Bad snow-water cannot exceed the same native interval total water.
const wrong={d:{...d,values:{2:{temp2:-2,rainTotal:8,snowWaterTotal:8},3:{temp2:-2,rainTotal:9,snowWaterTotal:14}}},hour:3};assert.ok(Number.isNaN(f.newSnowInterval({frame:wrong,before:{...wrong,hour:2},hours:1,amount:1})));
console.log('PASS production forecast selection, one model per family, equal water evidence, open radar interval, snow overrides and true gaps');


// Real same-run ICON-D2 Balderschwang (10.10 E, 47.46 N), parent run
// 2026-12-25 21Z, point-index.json generated 22:02:51.889810Z (tile13-2).
// The separate 3h native packet generated 23:03:04.343060Z agrees.
// At +36h the actual precipitation is 3.2 mm and only 1.5 mm is solid,
// even though both preceding wet hours report WW73. At +39h the actual
// cumulative precipitation is 5.3 mm and solid SWE 3.4 mm, with hourly
// WW unavailable. These are native model accumulations, not observations.
const anchored={model:'ICON-D2',run:'2026-12-25T21:00:00Z',hours:Array.from({length:41},(_,i)=>i),scales:{rainTotal:.1,snowGspTotal:.1,snowConTotal:.1},values:{
 33:{rainTotal:0,snowGspTotal:0,snowConTotal:0,temp2:1},34:{rainTotal:.1,ww:51,temp2:.8},
 35:{rainTotal:1.3,ww:73,temp2:0},36:{rainTotal:3.2,ww:73,temp2:-.5,snowGspTotal:1.5,snowConTotal:0},
 37:{rainTotal:4.8,temp2:-.7},38:{rainTotal:5.2,temp2:-.6},39:{rainTotal:5.3,temp2:-.6,snowGspTotal:3.4,snowConTotal:0}
}};
const hourlySnow=api([anchored]);
const obtain=(h,d=anchored)=>({frame:{d,hour:h},before:{d,hour:h-1},hours:1,amount:d.values[h].rainTotal-d.values[h-1].rainTotal});
const ratio=h=>Math.max(4,Math.min(16,7-1.2*(anchored.values[h].temp2+anchored.values[h-1].temp2)/2));
const inferredWater=h=>hourlySnow.newSnowInterval(obtain(h))*10/ratio(h);
close(inferredWater(34),0); // explicitly liquid drizzle
close(inferredWater(35)+inferredWater(36),1.5); // not 3.1 mm
close(inferredWater(37)+inferredWater(38)+inferredWater(39),1.9);
assert.equal(anchored.values[37].ww,undefined,'never invent a phase code');
const period=hourlySnow.forecastPeriod([10.10,47.46],Date.parse(anchored.run)+33*HOUR_MS,Date.parse(anchored.run)+2*HOUR_MS,Date.parse(anchored.run)+39*HOUR_MS,anchored);
close(period.rain,5.3); // SWE repair does not alter total precipitation
const oldValue=anchored.values[36].snowGspTotal;
anchored.values[36].snowGspTotal=8;assert.ok(Number.isNaN(hourlySnow.newSnowInterval(obtain(35))),'contradictory SWE anchor cannot fall through to guessed phase');
anchored.values[36].snowGspTotal=0;close(hourlySnow.newSnowInterval(obtain(35)),0);
anchored.values[36].snowGspTotal=oldValue;
const ww35=anchored.values[35].ww,ww36=anchored.values[36].ww;anchored.values[35].ww=61;anchored.values[36].ww=61;
assert.ok(Number.isNaN(hourlySnow.newSnowInterval(obtain(35))),'all-liquid codes conflict with positive SWE, do not manufacture a snowfall interval');
anchored.values[35].ww=ww35;anchored.values[36].ww=ww36;
assert.ok(Number.isNaN(hourlySnow.newSnowInterval({...obtain(35),before:{d:{...anchored},hour:34}})),'never subtract across run objects');
console.log('PASS actual hourly ICON solid-water anchors; conservation, explicit liquid, unavailable WW, contradictory anchor, unchanged total precipitation');

// Original 26 Dec 18 UTC ICON-D2 point c09d76b9323525750bb2c93367e3541ea3404828
// Freilingen 7.834 E/50.559 N, +6/+7h, and the 23:00 UTC RV snapshot
// 0f81b5b9d36b6c3840392a4ceada842bddff59db: all 12 slots 00–01 UTC
// contain 0,0,0,0,0,0,0,.01,.01,.01,.02,.02 mm. The prior 0.1mm gate
// discarded WW61 despite 0.2mm model water. Preserve the 0.07mm RV total.
{
 const start=Date.parse('2026-12-27T00:00:00Z'),now=start-53*60000,point=[7.834,50.559];
 const d={model:'ICON-D2',run:'2026-12-26T18:00:00Z',hours:[5,6,7,8],scales:{rainTotal:.1},values:{
  6:{temp2:4.5,dew:3.8,rh2:95.2,cloud:100,ww:3,rainTotal:0,tground:4.4},
  7:{temp2:4.6,dew:4.2,rh2:96.9,cloud:100,ww:61,rainTotal:.2,tground:4.5,rainrate:.2}
 }};
 const actualRV=[0,0,0,0,0,0,0,.01,.01,.01,.02,.02];
 function replay(override={},values=actualRV,interpolated=false){
  const fr={d,hour:7,time:start+HOUR_MS,point,override,interpolated};
  const get=(f,k)=>f?(f.override?.[k]??f.d.values[f.hour]?.[k]??NaN):NaN;
  const rows=values.map((amount,i)=>({start:start+i*300000,end:start+(i+1)*300000,amount,source:'DWD RV'}));
  const box=vm.createContext({Date,Math,Number,HOUR_MS,Map,Set,frameVal:get,frameHumidity:f=>get(f,'rh2'),isNightAt:()=>true,fogCondition:()=>null,newSnowInterval:()=>NaN,forecastPeriod:()=>({model:'ICON-D2',step:1,data:d,rain:.2,rows:[fr]}),frameAt:()=>fr,temperatureForecastAt:()=>({value:4.6,frame:fr}),radarForecastRows:()=>rows,radarNowcastData:{},modelSnowForSegments:()=>({newSnow:NaN,snowAmountUnknown:true}),applyCurrentHour:h=>h});
  vm.runInContext(slice('function cloudWeather(','function dailyWeatherFrame(')+slice('function summaryPhase(','const HOUR_MS=')+slice('function radarProfilePhase(','function radarModelPhase(')+slice('function nativeSnowModelEstimate(','function sumFreshSnow(')+slice('function localPrecipitationHour(','// Observation-anchored short-range forecast.'),box);
  return box.localPrecipitationHour(point,start,now);
 }
 const wet=replay();close(wet.rain,.07);assert.equal(wet.weather.condition,'Leichter Regen');assert.ok(wet.snowAmountUnknown);
 assert.deepEqual(Array.from(wet.segments,s=>s.amount),actualRV);
 assert.equal(replay({ww:3,ptype:0,rainrate:0}).weather.condition,'Niederschlag · Art nicht sicher bestimmbar');
 assert.equal(replay({ww:NaN,ptype:NaN}).weather.condition,'Niederschlag · Art nicht sicher bestimmbar');
 assert.equal(replay({},actualRV,true).weather.condition,'Niederschlag · Art nicht sicher bestimmbar');
 assert.equal(replay({ww:71,temp2:-2,tground:-1}).weather.condition,'Leichter Schneefall');
 assert.equal(replay({ww:66,temp2:-2,tground:-1}).weather.condition,'Gefrierender Regen');
 assert.equal(replay({ww:61,temp2:-4,tground:-2}).weather.condition,'Niederschlag · Art nicht sicher bestimmbar');
 const dry=replay({},Array(12).fill(0));close(dry.rain,0);assert.notEqual(dry.weather.condition,'Leichter Regen');
 console.log('PASS real RV 0.07mm and explicit ICON-D2 WW61, seven dry/unknown/frozen controls, no amount change');
}
