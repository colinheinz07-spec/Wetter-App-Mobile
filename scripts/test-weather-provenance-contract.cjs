'use strict';
// Unit-level acceptance check for the shared home/period calculation, not a
// recorded Freilingen measurement. Seed forecasts/observations deliberately
// disagree so hiding their provenance cannot accidentally pass.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const source=fs.readFileSync(path.join(root,'assets','app.js'),'utf8');
const obs=require(path.join(root,'assets','observations.js'));
const H=3600000,M=60000;
const day0=Date.parse('2026-12-05T23:00:00Z'); // Europe/Berlin local midnight
const stamp=(hours,minutes=0)=>day0+hours*H+minutes*M;
const point=[7.834,50.559];
const model={model:'ICON-D2',run:new Date(stamp(0)).toISOString(),hours:[0,1,48]};
const fixture={rows:[],rain:[],forecastVal:()=>0.23};
const storage=new Map();
const observed=(h,m,value,extra={})=>({time:stamp(h,m),temperature:value,kind:'direct',source:'Contract fixture · station',...extra});
const frameAt=(d,p,time)=>({d,point:p,time,values:{temp2:fixture.forecastVal(time),cloud:10,wind:5,gust:10,winddir:180,dew:-4,rh2:80,slp:1020}});
const frameVal=(f,id)=>f?.values?.[id]??NaN;
const modelWeather={icon:'test',condition:'Forecast only',source:'Modell'};
const forecastPeriod=(p,start,_now,end)=>({start,end,duration:(end-start)/H,step:1,data:model,model:model.model,rows:[frameAt(model,p,start),frameAt(model,p,end)],rain:8,cloud:10,nativeIntervals:[],intervals:[],weather:modelWeather});
const ctx=vm.createContext({
 HOUR_MS:H,forecastPriority:[model.model],frameAt,frameVal,forecastPeriod,consensusPeriod:forecastPeriod,forecastCandidates:()=>[model],modelAgeLimit:()=>1000,modelProvider:m=>m,frameHumidity:f=>frameVal(f,'rh2'),forecastLeadPriority:()=>0,
 radarForecastRows:()=>[],radarNowcastData:null,forecastIcon:()=>modelWeather,frameWeather:()=>modelWeather,cloudWeather:()=>modelWeather,isNightAt:()=>false,periodNewSnow:()=>0,periodNewSnowBounds:()=>[0,0],dailyWeatherFrame:()=>null,
 dailyBoundaries:(_now,i)=>[0,6,12,18,24].map(h=>stamp(h+24*i)),localBoundary:(_t,i,h)=>stamp(h+24*i),localTime:()=>'00:00',localIntervalLabel:()=>'—',observationHeight:()=>440,pointKey:p=>p.join(','),
 localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
 WeatherObservation:{
  // Deliberately adversarial: bypass upstream producer checks and confirm
  // the aggregator itself rejects impossible times and model-only inputs.
  localTemperatureSeries:()=>fixture.rows.slice(),
  temperatureAt:()=>NaN,combineDayTemperature:obs.combineDayTemperature,
  observedIntervals:(_p,a,b)=>fixture.rain.filter(r=>r.start>=a&&r.end<=b),
  accumulation:()=>({sum:NaN,covered:0,through:day0,complete:false})
 }
});
function slice(from,to){
 const a=source.indexOf(from),b=source.indexOf(to,a+1);
 assert.ok(a>=0&&b>a,`Contract could not find ${from} … ${to}; update test bindings if moved`);
 return source.slice(a,b);
}
const api=vm.runInContext(
 slice('const periodDisplay=','function consensusPeriod(')+'\n'+slice('function nativeSnowModelEstimate(','function sumFreshSnow(')+'\n'+
 slice('function validatedSnowTemperatureSpan(','function historicalSnowAnalysis(')+'\n'+slice('function temperatureForecastAt(','// Colin')+'\n'+
 '({forecastCalendarDays,localPrecipitationHour,hourlyRainWindow,periodDisplay,periodTemperature,clear:()=>dailyTemperatureLedger.clear()})',ctx);
const failures=[];
function check(name,run){try{api.clear();fixture.rows=[];fixture.rain=[];fixture.forecastVal=()=>0.23;storage.clear();run();console.log('PASS '+name);}catch(e){failures.push(name);console.error('FAIL '+name+'\n  '+e.message);}}
const day=(now,temperature=null)=>api.forecastCalendarDays(point,now,temperature?{now,start:Math.floor(now/H)*H,temperature,weather:modelWeather,live:{}}:null,2)[0];

check('elapsed model temperatures do not fill a closed afternoon',()=>{
 fixture.rows=[observed(13,10,-1.12)];
 const d=day(stamp(20,15));
 assert.equal(d.periods[2].hi,-1.12);
 assert.notEqual(api.periodDisplay(d.periods[2],'hi'),0.23);
 assert.equal(d.balance.actualHi?.temperature,-1.12);
});
check('missing elapsed temperatures do not inherit fallback forecasts or a cached old forecast estimate',()=>{
 for(const key of ['weather-daily-temperature-v2','weather-daily-temperature-v3'])storage.set(key,JSON.stringify({[point.join(',')+'/'+day0]:{samples:[],estimate:{start:stamp(14),end:stamp(15),temperature:50,observed:false,estimated:true}}}));
 const d=day(stamp(20,15));
 assert.ok(Number.isNaN(d.periods[2].hi),'closed afternoon with no evidence remains unavailable');
 assert.equal(d.balance.actualHi,null);
});
check('calendar extremes retain unrounded observed and pending valid samples; old/future observations and model impersonators are excluded',()=>{
 fixture.forecastVal=t=>t>stamp(20,15)?-2.6:8;
 fixture.rows=[observed(-1,30,30),observed(0,40,-4.32),observed(13,10,-1.12),observed(18,30,40,{kind:'model'}),observed(22,5,50)];
 const invalidCurrent={kind:'observation',value:60,time:stamp(22,10),provenance:'station',source:'future test'};
 const d=day(stamp(20,15),invalidCurrent);
 assert.equal(d.hi,-1.12,'same day high does not inherit expired forecast or rows after the clock');
 assert.equal(d.lo,-4.32);
 assert.equal(d.periods[2].hi,-1.12);
 assert.equal(d.balance.actualHi?.temperature,-1.12);
 assert.equal(d.balance.actualLo?.temperature,-4.32);
 const pending=api.forecastCalendarDays(point,stamp(20,15),null,2).at(0);
 assert.equal(pending.hi,d.hi,'re-render cannot promote a cached forecast to history');
});
check('today min/max include warmer or colder still-pending valid forecasts across the full date',()=>{
 fixture.rows=[observed(13,10,-1.12),observed(18,30,-4.32)];
 fixture.forecastVal=t=>t===stamp(22)?0.35:t===stamp(23)?-5.62:-2.6;
 const d=day(stamp(20,15));
 assert.equal(d.hi,0.35);
 assert.equal(d.lo,-5.62);
 assert.equal(d.periods[2].hi,-1.12,'future evening cannot alter closed afternoon');
 assert.equal(d.balance.actualHi?.temperature,-1.12,'past weather balance is unchanged by future forecasts');
 assert.equal(d.balance.actualLo?.temperature,-4.32);
});
const rainRow=(s,e,amount)=>({start:s,end:e,amount,source:'DWD RADOLAN RY'});
check('elapsed uncovered precipitation and measured zero are distinct, including aggregate',()=>{
 const s=stamp(15),e=s+H,now=stamp(16,30);
 let h=api.localPrecipitationHour(point,s,now);
 assert.ok(Number.isNaN(h.rain));
 assert.ok(Number.isNaN(api.hourlyRainWindow([h],s,e)));
 assert.equal(h.segments.length,1);
 assert.equal(h.segments[0].source,'Beobachtung fehlt');
 fixture.rain=[rainRow(s,e,0)];
 h=api.localPrecipitationHour(point,s,now);
 assert.equal(h.rain,0);
 assert.equal(api.hourlyRainWindow([h],s,e),0);
 assert.equal(h.segments[0].source,'DWD RADOLAN RY');
});
check('a current hour rain total never fills its elapsed observation gap from model',()=>{
 const s=stamp(15),e=s+H,now=s+30*M;
 fixture.rain=[rainRow(s,s+10*M,2)];
 const h=api.localPrecipitationHour(point,s,now);
 assert.ok(Number.isNaN(h.rain));
 assert.ok(Number.isNaN(api.hourlyRainWindow([h],s,e)));
 assert.equal(h.segments.length,3);
 assert.equal(h.segments[1].source,'Beobachtung fehlt');
 assert.equal(h.segments[1].end,now);
 assert.equal(h.segments[2].source,'Modell');
 assert.equal(h.segments[2].start,now);
 assert.equal(api.hourlyRainWindow([h],now,e),4);
});
if(failures.length){console.error(`${failures.length} weather provenance contract case(s) failed`);process.exitCode=1;}
