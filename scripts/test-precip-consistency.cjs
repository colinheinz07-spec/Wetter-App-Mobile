'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/app.js','utf8'),HOUR_MS=3600000;
const slice=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return source.slice(i,j);};
const models=['ICON-D2','ICON-EU','IFS','GFS','AIFS'],provider=m=>m.startsWith('ICON')?'DWD':m.startsWith('AIFS')||m==='IFS'?'ECMWF':'NOAA';
function api(rows,{obs,rv=[]}={}){
 const raw=(f,id)=>{if(!f)return NaN;if(f.interpolated){const a=raw(f.before,id),b=raw(f.after,id);return Number.isFinite(a)&&Number.isFinite(b)?a+(b-a)*f.fraction:NaN;}return f.d.values[f.hour]?.[id]??NaN;};
 const box={HOUR_MS,forecastPriority:models,longForecastPriority:['IFS','AIFS','GFS','ICON-EU','ICON-D2'],locationRuns:m=>rows.filter(r=>r.model===m),modelProvider:provider,modelAgeLimit:m=>provider(m)==='DWD'?18:36,nativeTemperatureValue:(d,p,h,key)=>d.values[h]?.[key]??null,frameVal:raw,temperatureRaster:()=>'',dailyWeatherFrame:()=>null,forecastIcon:(r,n,h)=>({amount:n,intervalTotal:r.reduce((s,v)=>s+v.amount,0)}),frameWeather:()=>({icon:null}),isNightAt:()=>false,radarForecastRows:()=>rv,radarNowcastData:null,applyCurrentHour:h=>h,observationHeight:()=>0,temperatureForecastAt:()=>({value:1})};
 if(obs)box.WeatherObservation=obs;
 return vm.runInContext(slice('function forecastLeadPriority(','const modelProvider=')+slice('const frameAt=','// Fresh snowfall')+slice('function precipitationWaterTolerance(','function modelSnowFraction(')+slice('function newSnowInterval(','// Display buckets')+slice('function addSnowBounds(','function snowfallText(')+slice('function forecastPeriod(','// One hourly precipitation timeline')+slice('function modelSnowForSegments(','// Observation-anchored short-range forecast')+'\n({forecastPeriod,consensusPeriod,newSnowInterval,localPrecipitationHour,periodNewSnowBounds})',vm.createContext(box));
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
