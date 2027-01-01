'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/app.js','utf8'),hour=3600000;
const now=20*hour+42*60000,point=[10,47],snow={icon:'64_schneefall_nacht',condition:'Schneefall',source:'HymecNG'},rain={icon:'11_regen_1',condition:'Regen'};
// The next morning reaches -4, the following evening -5. The raw six-hour
// model extrema intentionally differ from the hourly endpoints.
const temp=t=>t===21*hour?0:t>=27*hour&&t<=30*hour?-4:t>=34*hour&&t<=42*hour?1:t>=49*hour&&t<=54*hour?-5:2;
const data={model:'ICON-D2',run:'1970-01-01T00:00:00Z'};
const frameAt=(d,p,time)=>({d,point:p,time,values:{temp2:temp(time)}});
const frameVal=(f,id)=>f?.values?.[id]??NaN;
const forecastPeriod=(p,start,n,end)=>({start,end,duration:(end-start)/hour,step:1,data,model:data.model,rows:[frameAt(data,p,start),frameAt(data,p,end)],rain:0,cloud:0,originalLo:-12,originalHi:12,originalMean:0,nativeIntervals:[],intervals:[],weather:rain});
const context=vm.createContext({HOUR_MS:hour,frameAt,frameVal,forecastPeriod,consensusPeriod:forecastPeriod,forecastCandidates:()=>[data],forecastPriority:[data.model],pointKey:p=>p.join(','),localStorage:{getItem:()=>null,setItem:()=>{}},modelAgeLimit:()=>1000,modelProvider:m=>m,radarForecastRows:()=>[],radarNowcastData:null,forecastIcon:()=>rain,frameWeather:()=>rain,isNightAt:()=>true,periodNewSnow:()=>0,periodNewSnowBounds:()=>[0,0],dailyWeatherFrame:()=>null,dailyBoundaries:(n,i)=>[0,6,12,18,24].map(h=>(h+i*24)*hour),localBoundary:(t,i,h)=>(Math.floor(t/(24*hour))+i)*24*hour+h*hour});
const start=source.indexOf('function temperatureForecastAt('),end=source.indexOf('// Colin',start),display=source.slice(source.indexOf('const periodDisplay='),source.indexOf('function consensusPeriod('));
assert.ok(start>=0&&end>start);
const estimate=source.slice(source.indexOf('function nativeSnowModelEstimate('),source.indexOf('function sumFreshSnow('));
const api=vm.runInContext(estimate+source.slice(source.indexOf('function frameHumidity('),source.indexOf('\n',source.indexOf('function frameHumidity(')))+'\n'+display+source.slice(source.indexOf('function forecastLeadPriority('),source.indexOf('const modelProvider='))+'\n'+source.slice(start,end)+'\n({applyCurrentHour,forecastDayCoverage,forecastDayUncertainty,forecastCalendarDays,hourlyForecast,upcomingNight,periodDisplay,summarizeTemperatureHours,periodHourTemperature,periodTemperature})',context);
const live={start:20*hour,temperature:{kind:'analysis',value:-1,time:now-60000},weather:snow,rate:.4};
const days=api.forecastCalendarDays(point,now,live),hours=api.hourlyForecast(days,now,point);
const longDays=api.forecastCalendarDays(point,now,live,16);
assert.equal(longDays.length,14);
assert.equal(longDays[13].start,13*24*hour);
assert.equal(longDays[13].end,14*24*hour);
assert.equal(api.forecastCalendarDays(point,now,live,17).length,14);
assert.deepEqual(Array.from(longDays,(_,i)=>api.forecastDayUncertainty(i)),[
 ...Array(2).fill('Kurzfristprognose'),
 ...Array(4).fill('Erste Unsicherheiten'),
 ...Array(8).fill('Große Unsicherheiten · nur grober Wettertrend')
]);
assert.match(source,/<h2>14-Tage-Prognose<\/h2>/);
const lastDay=longDays.at(-1), missingHours=lastDay.temperatureHours.map(h=>({...h,temperature:NaN}));
assert.equal(api.forecastDayCoverage(lastDay),'');
assert.equal(api.forecastDayCoverage({...lastDay,rain:NaN,periods:[],temperatureHours:missingHours}),'Keine verfügbaren Prognosedaten');
assert.equal(api.forecastDayCoverage({...lastDay,rain:NaN,periods:[{rain:0}],temperatureHours:missingHours}),'Nur Teilwerte verfügbar');
assert.equal(api.forecastDayCoverage({...lastDay,rain:NaN,periods:[],temperatureHours:[lastDay.temperatureHours[0],...missingHours.slice(1)]}),'Nur Teilwerte verfügbar');
assert.equal(hours[0].temperature,-1);
assert.equal(hours[0].weather.icon,snow.icon);
assert.equal(hours[0].rain,0,'Radar intensity must not replace model accumulation');
assert.equal(hours[0].observedRate,.4);
assert.equal(hours[0].temperatureSample,live.temperature);
assert.equal(hours[1].temperature,2,'Future hour stays forecast');
assert.equal(hours[1].weather.icon,rain.icon);
assert.equal(days[0].periods[3].lo,-1);
assert.equal(api.periodDisplay(days[0],'lo'),-1,'Today uses the full local calendar day, including the observed evening');
assert.equal(api.upcomingNight(days,now).lo,-4);
assert.equal(api.periodDisplay(days[1].periods[0],'lo'),-4);
assert.equal(api.periodTemperature(days[1].periods[0],0,days[1]),-4);
assert.equal(api.periodDisplay(days[1],'lo'),-4);
assert.equal(api.periodDisplay(days[1],'hi'),2);
assert.equal(api.periodTemperature({mean:-2,hi:1},2,days[1]),1,'Afternoon tile displays its maximum');
assert.equal(days[1].minHour.start,26*hour);
assert.equal(days[1].periods[3].lo,2);
assert.equal(api.periodDisplay(days[2],'lo'),-5);
assert.equal(api.periodTemperature(days[2].periods[0],0,days[2]),-5);
assert.equal(api.upcomingNight(days,now).end,30*hour);
for(const h of hours){
 const p=days.flatMap(d=>d.periods).find(p=>p.start<=h.start&&p.end>=h.end);
 if(p.temperatureStatus)continue; // elapsed/mixed periods expose only validated extrema inputs
 assert.equal(p.temperatureHours.find(x=>x.start===h.start).temperature,h.temperature);
 assert.ok(h.temperature>=p.lo&&h.temperature<=p.hi);
}
const missing=api.applyCurrentHour({start:live.start,temperature:0,weather:rain},{...live,temperature:{kind:'missing',value:NaN}});
assert.equal(missing.temperature,0);assert.equal(missing.temperatureSample,null);
assert.equal(missing.weather.icon,snow.icon);
const samples={wind:{value:5,kind:'observation'},dew:{value:-2,kind:'analysis'},cloud:{value:99,kind:'analysis'}};
const shared=api.applyCurrentHour({start:live.start,temperature:2,weather:rain},{...live,live:samples});
assert.equal(shared.currentSamples,samples,'current hour uses the same parameter samples as the hero');
assert.ok(Number.isNaN(api.summarizeTemperatureHours([{temperature:-1},{temperature:NaN}]).lo));
console.log('PASS: shared current/hourly values; night through 06:00; daytime maximum; morning 09:00 and evening minimum; evening cooling belongs to following night; missing data stays marked.');

// A missing rain field in a regional model must not make a warmer global
// model supply temperature. This is independent from the rain-model frame.
{
 const source=require('node:fs').readFileSync('assets/app.js','utf8'),a=source.indexOf('function temperatureForecastAt('),b=source.indexOf('function localPrecipitationHour(',a),now=Date.parse('2026-11-29T10:00:00Z'),run=new Date(now-hour).toISOString();
 const regional={model:'ICON-D2',run,hours:[0,1],pointNative:true,temp:2},global={model:'GFS',run,hours:[0,3],temp:9};
 const ctx=vm.createContext({HOUR_MS:hour,forecastCandidates:()=>[global,regional],forecastPriority:['ICON-D2','GFS'],modelAgeLimit:()=>36,modelProvider:m=>m.startsWith('ICON')?'DWD':'NOAA',frameAt:d=>({d}),frameVal:f=>f.d.temp});
 const f=vm.runInContext(source.slice(source.indexOf('function forecastLeadPriority('),source.indexOf('const modelProvider='))+'\n'+source.slice(a,b)+'\ntemperatureForecastAt',ctx);assert.equal(f([7.83694,50.56083],now+hour,now).value,2);assert.equal(f([7.83694,50.56083],now+60*hour,now).value,5.5);
}

{const a=source.indexOf('function forecastCandidates('),b=source.indexOf('// Fresh snowfall',a),now=Date.parse('2026-11-29T10:00:00Z'),recent={model:'ICON-D2',run:new Date(now-3*hour).toISOString(),hours:[0,1,48]},stale={model:'ICON-D2',run:new Date(now-20*hour).toISOString(),hours:[0,1,48]},eu={model:'ICON-EU',run:new Date(now-8*hour).toISOString(),hours:[0,1,120]};const ctx=vm.createContext({HOUR_MS:hour,forecastPriority:['ICON-D2','ICON-EU'],modelAgeLimit:()=>18,locationRuns:m=>m==='ICON-D2'?[stale,recent]:[eu]});const f=vm.runInContext(source.slice(a,b)+'\nforecastCandidates',ctx);for(const p of [[7.83,50.56],[13.4,52.52],[10.0,47.4],[8.5,53.6]]){assert.deepEqual(Array.from(f(now+hour,now+2*hour,now,p),d=>d.run),[recent.run,eu.run]);assert.equal(f(now+60*hour,now+61*hour,now,p)[0].model,'ICON-EU');}}

// D2 takes precedence whenever accepted and covering the slot, not just
// when younger than the old six-hour display preference. Test the actual
// forecast selection, including the branch that handles a missing rain field.
{
 const now=Date.parse('2026-12-13T10:00:00Z'),start=now+hour,end=start+hour;
 const make=(model,age,temp,rain,step=1)=>({model,run:new Date(now-age*hour).toISOString(),temp,rain,hours:Array.from({length:Math.floor((model==='ICON-D2'?48:120)/step)+1},(_,i)=>i*step)});
 const d2=make('ICON-D2',8,2,.75),eu=make('ICON-EU',2,9,4),gfs=make('GFS',1,12,8),p=[12.92,50.83];
 let runs=[d2,eu,gfs];
 const ctx=vm.createContext({HOUR_MS:hour,forecastPriority:['ICON-D2','ICON-EU','GFS'],longForecastPriority:['GFS','ICON-EU','ICON-D2'],locationRuns:model=>runs.filter(d=>d.model===model),modelAgeLimit:model=>model==='GFS'?36:18,modelProvider:m=>m.startsWith('ICON')?'DWD':'NOAA',frameAt:(d,point,time)=>({d,point,time,hour:(time-Date.parse(d.run))/hour}),frameVal:(f,id)=>id==='temp2'?f.d.temp:id==='rainTotal'?f.d.rain*f.hour:0,nativeTemperatureValue:d=>d.temp,temperatureRaster:()=>'',dailyWeatherFrame:()=>null,forecastIcon:()=>({icon:'test'}),frameWeather:()=>({icon:'test'}),isNightAt:()=>false,radarForecastRows:()=>[],radarNowcastData:null,periodNewSnow:()=>0,periodNewSnowBounds:()=>[0,0],applyCurrentHour:h=>h});
 const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+1));
 const call=vm.runInContext(slice('function forecastLeadPriority(','const modelProvider=')+slice('function forecastCandidates(','// Fresh snowfall')+estimate+slice('function forecastPeriod(','// Observation-anchored short-range forecast')+'\n({forecastPeriod,temperatureForecastAt,localPrecipitationHour})',ctx);
 for(const point of [p,[12.97,50.42],[9.99,53.55],[10.27,47.41],[13.4,52.52],[7.83,50.56]]){
  assert.equal(call.forecastPeriod(point,start,now,end).model,'ICON-D2');
  assert.equal(call.temperatureForecastAt(point,end,now).value,2);
  assert.equal(call.localPrecipitationHour(point,start,now).rain,.75);
 }
 runs=[{...d2,rain:NaN},eu,gfs];
 assert.ok(Number.isNaN(call.localPrecipitationHour(p,start,now).rain));
 assert.equal(call.localPrecipitationHour(p,start,now).model,'ICON-D2');
 runs=[make('ICON-D2',8,2,.75,3),eu,gfs];
 assert.equal(call.localPrecipitationHour(p,start,now).model,'ICON-D2');
 assert.ok(Number.isNaN(call.localPrecipitationHour(p,start,now).rain),'coarse amounts are not promoted to hourly');
 runs=[{...d2,temp:NaN},eu,gfs];
 assert.equal(call.forecastPeriod(p,start,now,end).model,'ICON-EU');
 assert.equal(call.temperatureForecastAt(p,end,now).source,'ICON-EU');
 runs=[make('ICON-D2',19,2,.75),eu,gfs];
 assert.equal(call.forecastPeriod(p,start,now,end).model,'ICON-EU');
 runs=[d2,eu,gfs];
 assert.equal(call.forecastPeriod(p,now+49*hour,now,now+50*hour).model,'ICON-EU');
 assert.equal(call.temperatureForecastAt(p,now+50*hour,now).blended,true);
 console.log('PASS: valid D2 outranks other families within original limits, including coarse and missing-amount cases');
}


// Original DWD MW_081, Bad Lauchstaedt 26 Dec00 UTC: 9.36 km/h
// explicitly reported maximum over previous 60 min, selected shorter
// observation 8.64 over ten minutes. Both known windows are contained
// in 23–00 UTC. Cross-boundary controls below are deliberately synthetic.
{
 const f=vm.runInNewContext(source.slice(source.indexOf('function historicalGustForHour('),source.indexOf('function localPrecipitationHour('))+'\nhistoricalGustForHour');
 const end=Date.parse('2026-12-26T00:00:00Z'),start=end-hour;
 const row=(t,n,value)=>({time:t,gustInterval:n,values:{gust:value}});
 const actual=row(end,60,9.36),short=row(end,10,8.64);
 const crossing=row(start+10*60000,60,100),unknown=row(start+20*60000,null,90),instant=row(end,0,110);
 assert.equal(f([actual,short,crossing,instant],start,end).value,9.36,'contained maxima only');
 assert.equal(f([crossing,instant],start,end),null,'must not attribute maxima from preceding hour');
 assert.equal(f([crossing,actual,unknown],start,end).value,9.36,'do not compare unknown duration against contained maxima');
 const legacy=f([unknown,crossing],start,end);assert.equal(legacy.value,90);assert.equal(legacy.unverified,true);
 assert.equal(f([row(start,10,80)],start,end),null,'previous-hour endpoint');
 assert.equal(f([row(end+60000,10,80)],start,end),null,'later-hour endpoint');
 assert.equal(f([row(start+10*60000,10,30)],start,end).value,30,'exact boundary containment');
 assert.equal(f([actual,short],start,end).complete,true);
 assert.equal(f([short],start,end).complete,false);
 assert.equal(f(Array.from({length:6},(_,i)=>row(start+(i+1)*600000,10,i)),start,end).complete,true);
}
console.log('PASS historical gust interval containment, separate unknown legacy fallback');
