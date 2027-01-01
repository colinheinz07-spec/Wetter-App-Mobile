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
vm.runInContext(clip('function cachedCivilDayWindow(', 'function closedRadarCoverage(')+clip('function summarizeTemperatureHours(','function harmonizeLocalPeriod(')+clip('const dailyTemperatureLedger=','const LOCATION_FORECAST_DAYS'),ctx);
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

// Screenshot regression: Monday's 09:00 low (-6°C) must beat its 00–06 night low (-5°C).
// Hour rows carry values at the end instant; midnight belongs to the new date.
vm.runInContext(clip('function forecastCalendarExtrema(', 'function forecastCalendarDays('),ctx);
const low=(start,temps,boundary=-4)=> {
 const rows=temps.map((temperature,i)=>({start:start+i*HOUR_MS,end:start+(i+1)*HOUR_MS,temperature}));
 const day={start,end:start+rows.length*HOUR_MS,duration:rows.length,temperatureHours:rows};
 const previous={temperatureHours:[{start:start-HOUR_MS,end:start,temperature:boundary}]};
 return vm.runInContext('forecastCalendarExtrema(day,previous)',Object.assign(ctx,{day,previous}));
};
const mon=t('23:00'),rows=Array(24).fill(-2);
rows[4]=-5;rows[8]=-6;rows[14]=-1;rows[23]=-15;
const monday=low(mon,rows);
assert.equal(monday.lo,-6);
assert.equal(monday.minHour.end,mon+9*HOUR_MS);
assert.equal(monday.minHour.forecastInstant,true);
assert.equal(monday.lowIncomplete,false);
assert.equal(low(mon,rows,-7).lo,-7,'initial 00:00 belongs to the same calendar day');
assert.equal(low(mon,rows,-7).minHour.end,mon);
rows[7]=NaN;
assert.equal(low(mon,rows).lo,-6,'use available values instead of reverting to nighttime');
assert.equal(low(mon,rows).lowIncomplete,true,'missing hour is marked as a partial low');
assert.ok(Number.isNaN(low(mon,Array(24).fill(NaN),NaN).lo),'all data missing is not 0°C');
for(const n of [23,25])assert.equal(low(mon,Array(n).fill(-2)).lowIncomplete,false,'expected hours follow the civil day length');
ctx.previous.temperatureHours[0].currentHour=true;ctx.previous.temperatureHours[0].temperature=-12;ctx.previous.temperatureHours[0].modelTemperature=-3;
assert.equal(vm.runInContext('forecastCalendarExtrema(day,previous)',ctx).lo,-3,'late current observation is not the following midnight forecast');
assert.match(source,/if\(i>0\)Object\.assign\(d,forecastCalendarExtrema\(d,days\[i-1\]\)\)/);
assert.match(source,/if\(index===0\)return day\.night\.lo/);
console.log('PASS: calendar forecast minimum vs night minimum, midnight, missing hours and DST');

// A later source packet with no previous rows cannot erase already
// assimilated, same-local-day observations. A direct sample can refine a
// spatial estimate, not the other way around.
vm.runInContext(clip('function displayedSectionTemperature(', 'function hourlyForecast('),ctx);
const near={start:t('05:00'),end:t('11:00'),temperatureHours:[
 {end:t('08:01'),temperature:-9,forecast:true},
 {end:t('08:04'),temperature:-3,observed:true},
 {end:t('08:05'),temperature:-2.999,observed:true}
]};
const target=t('08:00');
const display=p=>vm.runInContext('displayedSectionTemperature(p,target)',Object.assign(ctx,{p,target}));
assert.equal(display(near).temperature,-3);
assert.equal(display(near).nearby,true);
assert.equal(display({...near,temperatureHours:[near.temperatureHours[0]]}),null,'no nearby forecast as a past value');
assert.equal(display({...near,temperatureHours:[{end:target,temperature:-2.1,forecast:true}]}).temperature,-2.1,'exact future forecast retained');
assert.equal(display({...near,temperatureHours:[{end:target+360000,temperature:-3,observed:true}]}),null,'no stale 09:00 proxy');
observed.push({time:t('08:04'),temperature:-3,kind:'estimate'},{time:t('15:55'),temperature:2.99,kind:'direct'});
clear();persisted={};assert.equal(ext(t('22:30')).hi,2.99);
observed.splice(0);clear();assert.equal(ext(t('22:31')).hi,2.99,'reload after absent station data keeps persisted same-day record');
const london={start:day0+HOUR_MS,end:end+HOUR_MS};
vm.runInContext('dailyTemperatureRecord([-0.13,51.5],london,now);saveDailyTemperatureRecord()',Object.assign(ctx,{london,now:t('22:31')}));
clear();assert.equal(ext(t('22:31')).hi,2.99,'location with different timezone and reload must not erase the still-active original day');
observed.push({time:t('08:04'),temperature:-2.125,kind:'direct'});
assert.equal(ext(t('22:32')).lo,-2.125,'late direct station data refine same-time spatial estimates');
observed.splice(0);observed.push({time:t('08:04'),temperature:-15,kind:'estimate'});
assert.equal(ext(t('22:33')).lo,-2.125,'new estimate cannot replace retained same-time station data');
day.start=end;day.end=end+24*HOUR_MS;clear();
assert.equal(ext(end+180000).observedCount,0,'records are partitioned by local day and location');
console.log('PASS: day section temperatures preserve observed history across reload, accept better evidence, mark off-clock proxies');
const bracket={...near,temperatureHours:[{end:target-12*60000,temperature:-4,observed:true},{end:target+18*60000,temperature:-1,estimated:true}]};
assert.equal(display(bracket).interpolated,true);
assert.equal(display(bracket).temperature,-2.8);
assert.equal(display({...bracket,temperatureHours:[bracket.temperatureHours[0],{...bracket.temperatureHours[1],forecast:true,estimated:false}]}),null);

const evening={start:t('17:00'),end:end,lo:-4,temperatureStatus:{futureCount:0}};
const eveningResult=(period,all)=>vm.runInContext('periodTemperature(period,3,{temperatureHours:all})',Object.assign(ctx,{period,all}));
assert.equal(eveningResult(evening,[{end:t('20:00'),temperature:-9}]),-4,'closed evening uses retained observations rather than the replacement model');
assert.equal(eveningResult({...evening,temperatureStatus:null},[{end:t('16:00'),temperature:-11},{end:t('17:00'),temperature:-5},{end:t('20:00'),temperature:1},{end:t('22:00'),temperature:-3},{end:end,temperature:-20}]),-5,'forecast uses evening minimum including 18:00 but excluding next midnight');
assert.ok(Number.isNaN(eveningResult({...evening,lo:NaN},[])),'missing evening remains unknown');
assert.match(source,/Abendminimum/);
const keysAfterBerlinMidnight=Object.keys(JSON.parse(persisted['weather-daily-temperature-v3']));
assert.ok(!keysAfterBerlinMidnight.includes('7.83,50.55/'+day0),'expired Berlin day pruned');
assert.ok(keysAfterBerlinMidnight.includes('-0.13,51.5/'+london.start),'London day remains active until its own midnight');
ext(end+HOUR_MS+180000);
assert.ok(Object.keys(JSON.parse(persisted['weather-daily-temperature-v3'])).every(k=>k.endsWith('/'+end)),'expired London day is pruned at its local midnight');


const sectionDay=Date.UTC(2026,11,16),ms=3600000;
const sectionAt=h=>sectionDay+h*ms;
const sectionContext=vm.createContext({localBoundary:(_start,_day,h)=>sectionAt(h),temperatureText:Math.round});
vm.runInContext(clip('const sectionTemperatureLabels=', 'function periodTemperature('),sectionContext);
const rep=(index,rows,now,extra={})=>vm.runInContext('representativeSectionTemperature(p,index,now)',Object.assign(sectionContext,{p:{start:sectionAt(6*index),end:sectionAt(6*(index+1)),temperatureHours:rows,...extra},index,now}));
const ob=(h,temperature)=>({end:sectionAt(h),temperature,observed:true});
const fc=(h,temperature)=>({end:sectionAt(h),temperature});
assert.equal(rep(0,[ob(0,-5),ob(3,-2),ob(6,-15),fc(4,-17)],sectionAt(8)).value,-5,'night low uses history, includes midnight and excludes 06');
assert.equal(rep(2,[ob(12,2),ob(15,1),ob(17,4),ob(18,9),fc(16,12)],sectionAt(19)).value,4,'afternoon high excludes 18 and expired forecast');
assert.equal(rep(2,[ob(12,2),fc(17,4)],sectionAt(13),{temperatureStatus:{incomplete:true}}).source,'Prognose · mit Restprognose · unvollständige Abdeckung');
assert.equal(rep(0,[fc(3,2),fc(5,-3)],sectionAt(-1)).value,-3,'future night uses its predicted minimum');
for(const [index,hour] of [[1,9],[3,21]]){
 assert.equal(rep(index,[fc(hour,2.7)],sectionAt(hour)-1).value,2.7);
 assert.equal(rep(index,[fc(hour,2.7)],sectionAt(hour)),null,'no old forecast as history');
 assert.equal(rep(index,[ob(hour,-2.7)],sectionAt(hour+1)).source,'Beobachtung');
 assert.equal(rep(index,[ob(hour-1/12,3)],sectionAt(hour)),null,'off-clock single measurement is not a clock-time result');
 const bracket=[ob(hour-.25,-4),ob(hour+.25,2)];
 assert.equal(rep(index,bracket,sectionAt(hour+.5)).value,-1);
 assert.match(rep(index,bracket,sectionAt(hour+.5)).source,/interpoliert/);
 assert.equal(rep(index,bracket,sectionAt(hour+.1)),null,'no using future or collected-after-now analysis');
}
console.log('PASS: night low, 09:00, afternoon high, 21:00; local boundaries and no expired forecast');

const rucTime=t('08:00');
day.start=day0;day.end=end;
ctx.WeatherObservation.mapField=()=>({kind:'analysis',time:rucTime,source:'ICON-D2-RUC +0'});
ctx.WeatherObservation.sampleField=()=>1.37;
persisted={};clear();observed.splice(0);
assert.equal(ext(t('08:23'),{temperature:{kind:'observation',provenance:'station',value:1.9,time:t('08:10')}}).history.find(r=>r.time===rucTime).temperature,1.37);
ctx.WeatherObservation.mapField=()=>null;
clear();assert.equal(ext(t('12:00')).history.find(r=>r.time===rucTime).temperature,1.37,'09 local analysis survives reload with no current feed');

vm.runInContext(clip('function sumFreshSnow(', 'function forecastPeriod(')+clip('function dailySummaryWeather(', 'function forecastDay('),ctx);
Object.assign(ctx,{forecastAmountText:v=>v+' mm',forecastPrecipAmounts:p=>'Gesamt: '+p.rain,currentWeatherDisplay:w=>w});
const daySummary=(periods,rain,now=0)=>vm.runInContext('dailySummaryWeather({start:0,periods,rain},now)',Object.assign(ctx,{periods,rain,now}));
const w=(icon,condition)=>({icon,condition});
const hourRows=(a,b)=>[{start:0,end:3,weather:a},{start:3,end:20,weather:b}];
const shower=w('17_schauer_2','Regenschauer'),sun=w('03_leicht_bewoelkt','Leicht bewölkt'),drizzle=w('46_spruehregen','Sprühregen');
assert.equal(daySummary([{localHours:hourRows(shower,sun)}],.4).icon,sun.icon);
assert.equal(daySummary([{localHours:hourRows(sun,shower)}],.4).icon,'17_schauer_2','short shower intensity must not be reduced by its daily amount');
assert.equal(daySummary([{localHours:hourRows(sun,drizzle)}],.4).icon,drizzle.icon);
assert.equal(daySummary([{localHours:hourRows(shower,sun)}],NaN,20),null,'elapsed model weather is not observed');
ctx.entry={rain:NaN,balance:{},periods:[
 {start:0,end:5,rain:2,elapsedSection:true},
 {start:5,end:20,rain:NaN,localHours:[{segments:[{start:5,end:10,amount:1,source:'DWD RADOLAN RY'},{start:5,end:10,amount:99,source:'DWD RADOLAN RY'},{start:10,end:15,amount:NaN}]}]}
]};
assert.match(vm.runInContext('dayCardRain(entry)',ctx),/Bisher erfasst: 3 mm/);
ctx.entry.periods[1].localHours[0].segments.push({start:15,end:20,amount:1,source:'DWD RV'});
assert.match(vm.runInContext('dayCardRain(entry)',ctx),/Teilmenge: 4 mm/);
ctx.entry.periods=[];assert.match(vm.runInContext('dayCardRain(entry)',ctx),/— mm/);
console.log('PASS: daily dominant weather, light showers, unchanged drizzle, measured/forecast subtotals and retained +0 analysis');
