'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/app.js','utf8');
const clip=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const t=s=>Date.parse('2026-12-06T'+s+':00Z'), HOUR_MS=3600000;
const day0=Date.parse('2026-12-05T23:00:00Z'),end=t('23:00');
const hour=(s,e,temperature)=>({start:t(s),end:t(e),temperature});
const observed=[
 {time:t('06:45'),temperature:-5,kind:'direct'},
 {time:t('09:15'),temperature:-3,kind:'direct'},
 {time:t('12:30'),temperature:-2.1,kind:'estimate'},
 {time:t('15:45'),temperature:-1.04,kind:'direct'},
 {time:t('18:15'),temperature:-4,kind:'direct'}
];
let persisted={};
const ctx=vm.createContext({WeatherObservation:{
 localTemperatureSeries:(p,height,a,b)=>observed.filter(r=>r.time>=a&&r.time<=b)
},HOUR_MS,Math,Number,pointKey:p=>p.join(','),localStorage:{getItem:k=>persisted[k]??null,setItem:(k,v)=>{persisted[k]=v}}});
vm.runInContext(clip('function summarizeTemperatureHours(','function harmonizeLocalPeriod(')+clip('const dailyTemperatureLedger=','const LOCATION_FORECAST_DAYS'),ctx);
const day={start:day0,end,temperatureHours:[hour('12:00','13:00',0.15),hour('16:00','17:00',0.25),hour('17:00','18:00',-3),hour('19:00','20:00',-6),hour('22:00','23:00',9)]};
const ext=(now,current=null)=>vm.runInContext('todayDaytimeExtremes(day,[7.83,50.55],440,now,current)',Object.assign(ctx,{day,now,current}));
const clear=()=>vm.runInContext('dailyTemperatureLedger.clear()',ctx);
const done=ext(t('22:30'),{temperature:{kind:'model',value:8,time:t('20:00')}});
assert.equal(done.hi,-1.04,'old model values no longer raise the observed daily high');
assert.equal(done.lo,-5,'night sample can be the calendar minimum');
assert.equal(done.maxHour.start,t('15:45'),'keep exact original measurement timestamp');
assert.equal(done.futureCount,0,'next day midnight is not part of this calendar day');
assert.equal(done.incomplete,true,'sparse and incomplete series is explicitly flagged');
assert.equal(done.estimated,true,'spatial estimates keep their label');
const ongoing=ext(t('18:30'));
assert.equal(ongoing.hi,-1.04);
assert.equal(ongoing.lo,-6,'future evening may affect the provisional calendar low');
assert.equal(ongoing.minHour.forecast,true);
const currentSlot={...hour('18:00','19:00',-3),currentHour:true,modelTemperature:0.25};
day.temperatureHours.push(currentSlot);
assert.equal(ext(t('18:30')).hi,.25,'future endpoint uses its own forecast, not the current-slot display');
assert.equal(ext(t('19:00')).hi,-1.04,'the same forecast stops participating at its valid time');
day.temperatureHours.pop();

const withSpatial=ext(t('18:30'),{temperature:{kind:'observation',provenance:'spatial',value:-.2083509,time:t('18:25')}});
assert.equal(withSpatial.hi,-.2083509,'full precision before display');
assert.equal(withSpatial.maxHour.estimated,true);
assert.equal(withSpatial.maxHour.observed,false,'interpolated temperature is not a thermometer reading');
const afternoon=vm.runInContext('calendarTemperatureExtrema(t0,t1,day.temperatureHours,withSpatial.history,now)',Object.assign(ctx,{t0:t('11:00'),t1:t('17:00'),withSpatial,now:t('19:00')}));
assert.equal(afternoon.hi,-1.04);assert.equal(afternoon.futureCount,0);assert.equal(afternoon.incomplete,true);
const boundary=vm.runInContext('calendarTemperatureExtrema(t0,t1,[],history,now)',Object.assign(ctx,{history:[{time:t('17:00'),temperature:9,kind:'direct'},{time:t('16:59'),temperature:-1,kind:'direct'}]}));
assert.equal(boundary.hi,-1,'boundary sample belongs to the next period');
observed.splice(0);persisted={'weather-daily-temperature-v2':JSON.stringify({['7.83,50.55/'+day0]:{samples:[{time:t('15:45'),temperature:12,kind:'observation'}],estimate:{end:t('17:00'),temperature:15}}})};clear();
const unavailable=ext(t('23:00'));assert.ok(Number.isNaN(unavailable.hi)&&Number.isNaN(unavailable.lo),'no history and no future: unknown, not cached model or ambiguous old ledger');
console.log('PASS: calendar temperature provenance, elapsed period boundary, current/future distinction and no model backfill');
