'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.argv[2]||'assets/app.js','utf8'),manifest=JSON.parse(fs.readFileSync('scripts/fixtures/model-snow-alternative-20270101.json','utf8')),rv=JSON.parse(fs.readFileSync('scripts/fixtures/model-snow-alternative-rv-20270101.json','utf8'));
const slice=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i,a);return source.slice(i,j);};
const HOUR_MS=3600000,run=Date.parse(manifest.run),now=Date.parse('2027-01-01T12:25:00Z');
class FixedDate extends Date {static now(){return now;}}
const ctx={Date:FixedDate,HOUR_MS,modelAgeLimit:()=>18,frameVal:(f,id)=>f?.values?.[id]??NaN,forecastD2SnowProofWater:()=>null,newSnowInterval:()=>NaN,boundedD2SnowPacking:()=>NaN,localFormat:(v,d)=>new Intl.NumberFormat('de-DE',{maximumFractionDigits:d??2}).format(v),localTime:(t,opts)=>new Intl.DateTimeFormat('de-DE',{...opts,timeZone:'Europe/Berlin'}).format(t),liveEscape:x=>x};vm.createContext(ctx);vm.runInContext(slice('function nativeSnowModelEstimate(', 'function forecastPeriod(')+slice('function dayCardRain(', 'function forecastDay(')+slice('function modelSnowForSegments(', '// The displayed live RY'),ctx);
const d={model:'ICON-D2',run:manifest.run,generated:manifest.generated,grid:manifest.grid,scales:manifest.scales};
function make(location,h){const l=manifest.locations[location],b=l.rows.find(q=>q.h===h-1),f=l.rows.find(q=>q.h===h);assert.ok(b&&f);const start=run+(h-1)*HOUR_MS,end=start+HOUR_MS,before={d,point:l.point,hour:h-1,time:start,values:{...b}},frame={d,point:l.point,hour:h,time:end,values:{...f}},rain=f.rainTotal-b.rainTotal;return {start,end,step:1,data:d,rain,nativeIntervals:[{start,end,hours:1,amount:rain,frame,before}],weather:{icon:'22_schnee_3'}};}
let admitted=0,held=0,positive=0;
for(const location of Object.keys(manifest.locations))for(let h=5;h<=15;h++){
 const p=make(location,h),r=p.nativeIntervals[0],solid=r.frame.values.snowConTotal-r.before.values.snowConTotal+r.frame.values.snowGspTotal-r.before.values.snowGspTotal,e=ctx.nativeSnowModelEstimate(p,p.start,p.end,now);
 if(p.rain===0&&solid>1e-8){assert.equal(e,null,'packed solid without resolving total');held++;continue;}
 assert.ok(e,`${location} h${h}`);assert.ok(Math.abs(e.snowWater-solid)<1e-7);assert.ok(Math.abs(e.modelWater-p.rain)<1e-7);assert.ok(e.range[0]>=0&&e.range[1]>=e.range[0]);assert.ok(e.estimateOnly);admitted++;
 if(solid>1e-8)positive++;else assert.equal(ctx.snowModelEstimateCaption(e),'','quantization alone cannot create a snow signal');
 // The actual forecast snowpack is a separate stock; changing it must not affect fresh-snow estimate.
 r.frame.values.snowdepth+=100;assert.deepEqual(ctx.nativeSnowModelEstimate(p,p.start,p.end,now),e);
}
assert.ok(admitted>=80&&positive>=20&&held>=1);
const freilingen=Array.from({length:11},(_,i)=>{const h=i+5,p=make('Freilingen',h),e=ctx.nativeSnowModelEstimate(p,p.start,p.end,now);return {...p,modelSnowEstimate:e,snowAmountUnknown:i<=1,radarUsed:i<=1,newSnow:i>1?e.snowWater*Math.max(4,Math.min(16,7-((e.temperature[0]+e.temperature[1])/2)*1.2))/10:NaN};});
// Actual immutable RV intervals replace only the valid future time. No solid
// mass is asserted for them. The separately labelled same-run model remains.
const rows=rv.rows.map(r=>({start:Date.parse(r.start),end:Date.parse(r.end),amount:r.amountMM,source:'DWD RV'}));
const p=freilingen[0],hourRV=rows.filter(r=>r.start>=p.start&&r.end<=p.end);assert.equal(hourRV.length,12);const water=hourRV.reduce((a,b)=>a+b.amount,0);assert.ok(Math.abs(water-4.16)<1e-8);
const fused=ctx.modelSnowForSegments(p,hourRV,p.start,p.end);assert.equal(fused.snowAmountUnknown,true);assert.ok(Number.isNaN(fused.newSnow));
const alternative={...p,...fused,rain:water,segments:hourRV};assert.equal(ctx.snowfallRangeText(alternative),'1–2 cm · Modellschätzung');assert.equal(ctx.periodNewSnowBounds(alternative),null);assert.equal(ctx.forecastSnowCoverage(alternative).covered,0);assert.ok(ctx.forecastPrecipText(alternative,'',true).includes('2–5 mm')&&ctx.forecastPrecipText(alternative,'',true).includes('1–2 cm · Modellschätzung'));
assert.equal(ctx.snowfallRangeText(freilingen[1]),'2–5 cm · Modellschätzung');
const afternoon={start:freilingen[0].start,end:freilingen[3].end,localHours:[alternative,...freilingen.slice(1,4)],radarUsed:true,rain:NaN,weather:{icon:'22_schnee_3'}};
const evening={start:freilingen[4].start,end:freilingen[9].end,localHours:freilingen.slice(4,10),rain:8};
const day={start:Date.parse('2027-01-01T00:00:00+01:00'),end:evening.end,periods:[afternoon,evening],rain:NaN,weather:{icon:'06_bedeckt'}};
const alt=ctx.snowModelEstimateWindow(day,now);assert.ok(alt);assert.equal(alt.start,p.start);assert.equal(alt.end,evening.end);const card=ctx.dayCardRain(day);assert.match(card,/Neuschnee:.*Teilmenge/);assert.doesNotMatch(card,/Nur Modell .*separat/,'one main quantity even if genuinely incomplete; model-only source remains internally available');assert.doesNotMatch(ctx.dayCardRain(day,{withSnow:false}),/Neuschnee|Nur Modell/);
assert.equal(ctx.snowModelEstimateWindow({...day,periods:[afternoon]},now),null);assert.equal(ctx.snowModelEstimateWindow({...day,periods:[afternoon,{...evening,localHours:evening.localHours.slice(1)}]},now),null);
const past=make('Freilingen',5);assert.equal(ctx.nativeSnowModelEstimate(past,past.start,past.end,past.start+1),null);
for(const edit of [r=>{r.amount=NaN},r=>{r.frame.values.snowConTotal=NaN},r=>{r.frame.values.snowGspTotal=NaN},r=>{r.frame.values.temp2=NaN},r=>{r.before.d={...d}},r=>{r.before.point=[7,50]},r=>{r.frame.interpolated=true},r=>{r.frame.values.snowConTotal=r.before.values.snowConTotal+100}]){const bad=make('Freilingen',5);edit(bad.nativeIntervals[0]);assert.equal(ctx.nativeSnowModelEstimate(bad,bad.start,bad.end,now),null);}
// Dry, pure rain, warm snow and cold mountain are represented by the real
// source fixture rather than temperature-only inference. Absence of solid
// water never creates a positive model-only caption. Missing current/past
// observations cannot be replaced by a model or counted as zero.
const dry=make('Zugspitze',5),rain=make('Trier',5);for(const q of [dry,rain])assert.equal(ctx.snowModelEstimateCaption(ctx.nativeSnowModelEstimate(q,q.start,q.end,now)),'');
assert.equal(ctx.forecastSnowCoverage({start:p.start-HOUR_MS,end:p.start,historical:true,rain:NaN}).covered,0);
const midnight={start:freilingen[9].start,end:freilingen[10].end,localHours:freilingen.slice(9)};assert.ok(ctx.snowModelEstimateWindow(midnight,now));
const mismatch={...midnight,localHours:[freilingen[9],{...freilingen[10],modelSnowEstimate:{...freilingen[10].modelSnowEstimate,sourceKey:'different-grid'}}]};assert.equal(ctx.snowModelEstimateWindow(mismatch,now),null);
console.log(JSON.stringify({locations:Object.keys(manifest.locations),nativeHourlyEstimates:admitted,unresolvedPacking:held,positiveSolid:positive,waterEquivalentRV:water,alternative14:ctx.snowfallRangeText(alternative),alternative15:ctx.snowfallRangeText(freilingen[1]),remainingModelRange:alt.range,partial:ctx.forecastSnowCoverage(day).known,modelWaterTotal:alt.snowWater,dayCard:card}));
