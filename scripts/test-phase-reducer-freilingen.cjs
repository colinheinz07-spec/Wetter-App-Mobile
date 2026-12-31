'use strict';
const fs=require('node:fs');const path=require('node:path');
function runChecks(original, models){
 const old='?{rain:q.rain+r.amount*(1-r.w.solidWaterFraction),snow:q.snow+r.amount*r.w.solidWaterFraction}:{...q,unknown:q.unknown+r.amount}',fix='?{...q,rain:q.rain+r.amount*(1-r.w.solidWaterFraction),snow:q.snow+r.amount*r.w.solidWaterFraction}:{...q,unknown:q.unknown+r.amount}';
 const check=(v,m)=>{if(!v)throw Error(m)};
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 const fixedInput=original.split(fix).length===2&&original.split(old).length===1;
 check(fixedInput,'The production reducer must preserve unknown water mass.');
 if(fixedInput)original=original.replace(fix,old);
 check(original.split(old).length===2&&original.split(fix).length===1,'Exact unique reducer expected in base or candidate.');
 const candidate=original.replace(old,fix);
 const section=(src,a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);check(i>=0&&j>i,'Missing production source section: '+a);return src.slice(i,j)};
 function runtime(src,classified=false){
  const phaseFns=section(src,'function cloudWeather(','function dailyWeatherFrame('),forecastFns=section(src,'function summaryPhase(','const HOUR_MS='),projection=section(src,'function representativeWeatherDisplay(','function summaryWeatherIcon(');
  const helpers="const isNightAt=()=>true,fogCondition=()=>null;function frameHumidity(f){return frameVal(f,'rh2')}function frameVal(f,key){if(!f)return NaN;if(key==='rainrate'){const prev=f.d.hours.filter(h=>h<f.hour).at(-1);return prev===undefined?NaN:((f.d.fields[f.hour]?.rainTotal??NaN)-(f.d.fields[prev]?.rainTotal??NaN))/(f.hour-prev)}return f.d.fields[f.hour]?.[key]??NaN}const radarProfilePhase=()=>null;";
  return new Function(helpers+phaseFns+forecastFns+projection+(classified?'frameWeather=f=>f.w;':'')+'return {forecastIcon,frameWeather,representativeWeatherDisplay,precipitationWeather};')();
 }
 const rows=[],hour=3600000,run=Date.parse(models[0].run),a=77,b=83;
 for(const m of models)for(let i=1;i<m.hours.length;i++){const p=m.hours[i-1],q=m.hours[i],x=Math.max(p,a),y=Math.min(q,b);if(y<=x)continue;const frame={d:m,hour:q,time:run+q*hour,point:[7.83472,50.56083]},amount=(m.fields[q].rainTotal-m.fields[p].rainTotal)*(y-x)/(q-p);rows.push({frame,start:run+x*hour,end:run+y*hour,hours:y-x,amount:amount/3,originalAmount:amount,weight:1/3,family:m.model})}
 const total=rows.reduce((n,r)=>n+r.amount,0),b1=runtime(original),f1=runtime(candidate),before=b1.forecastIcon(rows,total,6,95,true),after=f1.forecastIcon(rows,total,6,95,true);
 check(close(total,13/36),'Actual clipped and weighted total mismatch');
 check(before.phase==='mixed_interval'&&before.condition==='Regen und Schnee'&&before.source.includes('1.77 von 3')&&b1.representativeWeatherDisplay(before).condition==='Niederschlag · Art nicht sicher bestimmbar','Exact production symptom not reproduced');
 check(after.phase==='mixed_interval'&&after.condition==='Regen und Schnee'&&after.source===before.source&&after.intensity===before.intensity,'Changed original classification/intensity/provenance');
 const display=f1.representativeWeatherDisplay(after);check(display.condition==='Regen und Schnee'&&display.icon==='12_regen_2'&&display.phase==='mixed_interval','Representative display not restored');
 check(close(after.phaseWater.rain,1/6)&&close(after.phaseWater.snow,1/15)&&after.phaseWater.unknown===0,'Selected mixed family water ledger wrong');
 const b2=runtime(original,true),f2=runtime(candidate,true),rr=(phase,amount,solidWaterFraction,family='A',primaryPhase=false)=>({frame:{w:{...f2.precipitationWeather(phase,.1),...(solidWaterFraction===undefined?{}:{solidWaterFraction})}},amount,hours:1,family,primaryPhase});
 const evalRows=(r,api=f2)=>api.forecastIcon(r,r.reduce((n,v)=>n+v.amount,0),1,100,true),render=(r,api=f2)=>api.representativeWeatherDisplay(evalRows(r,api));
 check(render([rr('mixed_interval',.5,.9)]).condition==='Regen und Schnee'&&render([rr('mixed_interval',.5,.9)]).icon.startsWith('21_'),'Known dominant snow lost');
 check(render([rr('mixed_interval',.7,.1),rr('mixed_interval',.2)]).condition==='Regen und Schnee'&&render([rr('mixed_interval',.7,.1),rr('mixed_interval',.2)]).icon.startsWith('12_'),'Known majority lost after unknown row');
 check(render([rr('mixed_interval',.2),rr('mixed_interval',.7,.1)]).condition==='Regen und Schnee'&&render([rr('mixed_interval',.2),rr('mixed_interval',.7,.1)]).icon.startsWith('12_'),'Known majority lost when unknown row first');
 check(render([rr('mixed_interval',.2,.1),rr('mixed_interval',.7)]).phaseUnavailable===true,'Unresolved predominance must remain unknown');
 check(render([rr('mixed_interval',.7),rr('mixed_interval',.2,.1)]).phaseUnavailable===true,'Unresolved predominance must remain unknown (reversed rows)');
 check(render([rr('mixed_interval',.2)]).phaseUnavailable===true,'Missing partition must remain unknown');
 check(render([rr('unknown',1)]).phaseUnavailable===true,'Truly unknown phase invented');
 const tie=[rr('rain',1,undefined,'A'),rr('snow',1,undefined,'B')];
 check(render(tie).phaseUnavailable===true,'Exact independent-family tie must remain unknown');
 check(render([rr('rain',1,undefined,'A',true),rr('snow',1,undefined,'B')]).phase==='rain','Existing primary tie-break changed');
 for(const phase of ['rain','snow','mixed','freezing','hail','graupel','drizzle']){
  const r=[rr(phase,1)];check(JSON.stringify(render(r,b2))===JSON.stringify(render(r,f2)),'Non-mixed classification changed: '+phase)
 }
 return {checks:'Actual three-family replay plus 16 controlled assertions: PASS',total,baseline:before,corrected:after,display};
}
const src=fs.readFileSync(process.argv[2]||'assets/app.js','utf8');const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','phase-reducer-freilingen-20261229.json'),'utf8'));console.log(JSON.stringify(runChecks(src,fixture.models),null,2));
require('./test-freilingen-20261231-p0.cjs');
