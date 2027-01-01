'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const appPath=process.argv[2]||path.resolve(__dirname,'../assets/app.js');
const s=fs.readFileSync(appPath,'utf8');
const slice=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j);};
const tested=slice('function frameHumidity','function fogCondition')+slice('function radarProfilePhase','function radarModelPhase')+slice('function cloudWeather','// Some hourly ICON packets')+slice('function precipitationWaterTolerance','function dailyWeatherFrame')+slice('const iconRainThresholds','const HOUR_MS')+slice('function newSnowInterval','function sumFreshSnow');
const frameVal=(f,k)=>{
 if(!f)return NaN;
 if(k==='rainrate'){
  const prev=f.d.hours[f.d.hours.indexOf(f.hour)-1],a=f.d.vals[prev]?.rainTotal,b=f.d.vals[f.hour]?.rainTotal;
  return Number.isFinite(a)&&Number.isFinite(b)?(b-a)/(f.hour-prev):NaN;
 }
 return f.d.vals[f.hour]?.[k]??NaN;
};
const w=new Function('frameVal','fogCondition','isNightAt',tested+';return {modelSnowFraction,frameWeather,summaryPhase,displayPrecipPhase,newSnowInterval,forecastIcon};')(frameVal,()=>null,()=>false);
const fixture=JSON.parse(fs.readFileSync(path.resolve(__dirname,'fixtures/phase-interval-mix.json'),'utf8')).models;
const HOUR_MS=3600000;
function modelRows(d,start,end){
 const b=Date.parse(d.run);
 return d.hours.slice(1).map((h,i)=>{
  const prev=d.hours[i],st=b+prev*HOUR_MS,en=b+h*HOUR_MS,from=Math.max(st,start),to=Math.min(en,end),fr=(to-from)/(en-st),raw=d.vals[h].rainTotal-d.vals[prev].rainTotal;
  return {frame:{d,hour:h,time:en,point:d.point},before:{d,hour:prev,time:st,point:d.point},hours:(to-from)/HOUR_MS,amount:raw*fr,raw,st,en,start:from,end:to};
 }).filter(r=>r.hours>0);
}
function sixHour(id,start){
 const d=fixture[id],t=Date.parse(start),rows=modelRows(d,t,t+6*HOUR_MS);
 assert.equal(rows.reduce((n,r)=>n+r.hours,0),6);
 const rain=rows.reduce((n,r)=>n+r.amount,0),snow=rows.reduce((n,r)=>n+w.newSnowInterval({...r,hours:(r.en-r.st)/HOUR_MS,amount:r.raw})*r.hours/((r.en-r.st)/HOUR_MS),0);
 return {d,rows,rain,snow,weather:w.forecastIcon(rows,rain,6,99)};
}
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} vs ${b}`);require('../assets/weather-icons.js');
const cases=[
 ['Balderschwang-IFS','2026-12-24T11:00:00Z',5.583333333333334,1.4666666666666668,'Regen und Schnee'],
 ['Balderschwang-IFS','2026-12-24T23:00:00Z',10.916666666666666,3.033333333333333,'Regen und Schnee'],
 ['Fischen-IFS','2026-12-25T05:00:00Z',7.483333333333333,1.922133333333334,'Regen und Schnee'],
 ['Balderschwang-ICON','2026-12-25T05:00:00Z',13.5,1.8850000000000002,'Regen und Schnee']
];
for(const [id,t,rain,snow,text] of cases){
 const x=sixHour(id,t);near(x.rain,rain);near(x.snow,snow);assert.equal(x.weather.condition,text);assert.equal(w.summaryPhase(x.weather),'mixed_interval');assert.equal(x.weather.icon,'29_schneeregen_2');const asset=globalThis.WeatherIcons.registeredAsset(x.weather);assert.ok(asset&&/^(rain|snow)_/.test(asset),JSON.stringify({loc:x.d.point,t,asset,w:x.weather}));
}
const oldGfs=sixHour('Fischen-GFS','2026-12-25T05:00:00Z');near(oldGfs.rain,11.81666666666667);assert(Number.isNaN(oldGfs.snow));assert.equal(w.summaryPhase(oldGfs.weather),'unknown');
const ib=fixture['Balderschwang-IFS'],end18={d:ib,hour:18,time:Date.parse(ib.run)+18*HOUR_MS};
assert.equal(ib.vals[18].ptype,1);near(ib.vals[18].snowWaterTotal-ib.vals[12].snowWaterTotal,4.4);assert.match(w.frameWeather(end18,true).source,/Intervallende: Regen/);
const pure=sixHour('Fischen-ICON-rain','2026-12-24T14:00:00Z');assert.equal(w.summaryPhase(pure.weather),'rain');near(pure.snow,0);
const {rows}=sixHour('Balderschwang-ICON','2026-12-25T05:00:00Z'),sr=rows.find(r=>w.summaryPhase(w.frameWeather(r.frame,true))==='snow'),lr=rows.find(r=>w.summaryPhase(w.frameWeather(r.frame,true))==='rain');
// Competing model families at overlapping times: not evidence of a sequence.
const tie=[{...sr,amount:2,family:'ICON'},{...lr,amount:2,start:sr.start,end:sr.end,family:'GFS'}];
assert.equal(w.summaryPhase(w.forecastIcon(tie,4,6,99)),'unknown');
// Explicit hazardous endpoint remains authoritative despite resolved snow.
const caution={...ib,vals:{...ib.vals,18:{...ib.vals[18],ptype:3}}};
assert.equal(w.summaryPhase(w.frameWeather({...end18,d:caution},true)),'freezing');
const hz={...sr.frame.d,vals:{...sr.frame.d.vals,[sr.frame.hour]:{...sr.frame.d.vals[sr.frame.hour],ww:67}}};
const fr={...sr,frame:{...sr.frame,d:hz},amount:4};assert.equal(w.summaryPhase(w.forecastIcon([fr,lr],fr.amount+lr.amount,6,99)),'freezing');
const hd={...sr.frame.d,vals:{...sr.frame.d.vals,[sr.frame.hour]:{...sr.frame.d.vals[sr.frame.hour],ww:89}}};
const hail={...sr,frame:{...sr.frame,d:hd},amount:10};assert.equal(w.summaryPhase(w.frameWeather(hail.frame,true)),'hail');assert.equal(w.summaryPhase(w.forecastIcon([hail,lr],hail.amount+lr.amount,6,99)),'hail');
console.log('PASS four actual published mixed-rain/snow sections, legacy GFS phase/snow mass unsupported without timing evidence, pure-rain control, competing-family overlap, explicit freezing/hail protection; quantities unchanged');
