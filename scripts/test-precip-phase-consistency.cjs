const fs=require('fs'),assert=require('assert/strict');
function load(path){
 const s=fs.readFileSync(path,'utf8'),slice=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
 const code=slice('function frameHumidity','function fogCondition')+slice('function radarProfilePhase','function radarModelPhase')+slice('function cloudWeather','// Some hourly ICON packets')+slice(s.includes('function precipitationWaterTolerance')?'function precipitationWaterTolerance':'function modelSnowFraction','function dailyWeatherFrame')+slice('const iconRainThresholds','const HOUR_MS')+slice(s.includes('function forecastD2SnowProofWater(')?'function forecastD2SnowProofWater':'function newSnowInterval','function sumFreshSnow')+slice('function dailySummaryWeather','function dayCardRain');
 return new Function("frameVal","fogCondition","isNightAt","periodNewSnowBounds","currentWeatherDisplay",code+";return {modelSnowFraction,frameWeather,summaryPhase, displayPrecipPhase,newSnowInterval,forecastIcon,dailySummaryWeather};")((f,k)=>f?.d?.vals?.[f.hour]?.[k]??NaN,()=>null,()=>false,d=>d.snowBounds??null,w=>w);
}
// Actual AIFS 2026-12-24 06 UTC point packet, generated 13:03:04.828172Z.
const nw=load(require('node:path').join(__dirname,'../assets/app.js'));
const cases=[["Fischen Jan6 00–06",[162.8,81.5,-4.2],[165.5,84.3,-3.9]],["Fischen Jan5 18–Jan6 00",[162,80.6,-3.5],[162.8,81.5,-4.2]],["Fischen Jan6 12–18",[169.8,88.5,-3.4],[173,91.7,-4.4]],["Freilingen Jan5 12–18",[56.2,3.0,3.9],[56.8,3.2,2.3]],["Control inconsistent",[0,0,-5],[1,1.4,-5]],["Control warm snow possible",[0,0,2],[4,4,2]]];
for(const [i,[name,b,c]] of cases.entries()){const vals={0:{rainTotal:b[0],snowWaterTotal:b[1],temp2:b[2],cloud:99},6:{rainTotal:c[0],snowWaterTotal:c[1],temp2:c[2],cloud:99,rainrate:(c[0]-b[0])/6}};const d={model:"AIFS",hours:[0,6],run:"2026-12-24T06:00:00Z",scales:{rainTotal:.1,snowWaterTotal:.1},vals};const frame={d,hour:6,time:0},r={frame,before:{d,hour:0},hours:6,amount:c[0]-b[0]},n=nw.frameWeather(frame);console.log(name,n.condition,nw.newSnowInterval(r));if(i<3||i===5)assert.equal(nw.summaryPhase(n),'snow');if(i===3)assert.equal(nw.summaryPhase(n),'mixed_interval');if(i===4)assert.equal(nw.summaryPhase(n),'unknown');const expected=[3.2022,.9296,3.7376,.08,NaN,1.84][i];assert(Number.isNaN(expected)?Number.isNaN(nw.newSnowInterval(r)):Math.abs(nw.newSnowInterval(r)-expected)<1e-5);}
const rows=[[162,80.6,-3.5],[162.8,81.5,-4.2],[165.5,84.3,-3.9],[169.8,88.5,-3.4],[173,91.7,-4.4],[175.5,94.1,-4.7]];
const vals={},hours=[];for(let i=0;i<rows.length;i++){hours.push(i*6);const [r,s,t]=rows[i];vals[i*6]={rainTotal:r,snowWaterTotal:s,temp2:t,cloud:99,rainrate:i?(r-rows[i-1][0])/6:NaN};}
const d={model:"AIFS",hours,run:"2027-01-05T18:00:00Z",scales:{rainTotal:.1,snowWaterTotal:.1},vals};
const blocks=[];for(let k=0;k<4;k++){const s=5+6*k,e=s+6;const rr=hours.slice(1).map(h=>{const lo=Math.max(s,h-6),hi=Math.min(e,h),dur=hi-lo,v=vals[h].rainTotal-vals[h-6].rainTotal;return {frame:{d,hour:h},hours:dur,amount:v*dur/6}}).filter(v=>v.hours>0);const r=rr.reduce((x,v)=>x+v.amount,0);const n=nw.forecastIcon(rr,r,6,99);console.log('Jan6 local block',k,r,n.condition);assert.equal(nw.summaryPhase(n),'snow');blocks.push({start:6*k,end:6*(k+1),rain:r,weather:n,intervals:rr});}
const total=blocks.reduce((s,p)=>s+p.rain,0);
const w=nw.forecastIcon(blocks.flatMap(p=>p.intervals),total,24,99);
assert.equal(nw.summaryPhase(nw.dailySummaryWeather({start:0,rain:total,periods:blocks,weather:w,snowBounds:[13,13]},-1)),'snow');
const snow={icon:'22_schnee_3',condition:'Kräftiger Schneefall'},rain={icon:'11_regen_1',condition:'Leichter Regen'},cloud={icon:'06_bedeckt',condition:'Bedeckt'},fog={icon:'43_nebel',condition:'Nebel'},storm={icon:'35_gewitterregen',condition:'Gewitter'},night={icon:'10_nachts_bedeckt',condition:'Bedeckt'};
function curr(spec,{rain=NaN,snowBounds=null}={}){return {start:0,rain,snowBounds,periods:[{localHours:spec.map(([weather,amount,duration=1,currentHour=false],i)=>({weather,start:i,end:i+duration,rain:amount,historical:!currentHour,currentHour}))}]}}
for(const [desc,day,expected] of [
 ['snow mass beats rain duration',curr([[rain,1,6],[rain,1,6],[snow,10,6]],{rain:12,snowBounds:[10,10]}),'snow'],
 ['partial known wet amount',curr([[cloud,0,12],[snow,7,6]]),'snow'],
 ['current hour unknown mass',curr([[rain,12,1,true],[snow,2,6]]),'snow'],
 ['storm remains visible',curr([[storm,.2,1],[rain,10,6]]),'storm'],
 ['dry nocturnal icon converted',{start:0,rain:0,periods:[{start:0,end:24,weather:night,rain:0}],weather:night},'unknown']
]){const now=day.periods[0].localHours?.some(h=>h.currentHour)?.5:day.periods[0].localHours?24:-1;const n=nw.dailySummaryWeather(day,now);console.log(desc,n?.icon);assert.equal(nw.summaryPhase(n),expected);assert(!/nacht|mond/.test(n.icon));}
console.log('PASS all actual interval, 4 actual civil block and 5 control cases');
for(const [name,b,c,expected,snow] of [
 ['Freilingen Jan5 00–06 actual zero solid',[54.2,2.9,4.8],[55.2,2.9,4.0],'unknown',0],
 ['Cold liquid mass, freezing indeterminate',[0,0,-3],[2,0,-4],'unknown',0],
 ['Zero total positive solid below quantization',[1,1,-3],[1,1.1,-3],'unknown',NaN],
]){
 const d={model:'AIFS',hours:[0,6],run:'2026-12-24T06:00:00Z',scales:{rainTotal:.1,snowWaterTotal:.1},vals:{0:{rainTotal:b[0],snowWaterTotal:b[1],temp2:b[2],cloud:99},6:{rainTotal:c[0],snowWaterTotal:c[1],temp2:c[2],cloud:99,rainrate:(c[0]-b[0])/6}}};
 const frame={d,hour:6},r={frame,before:{d,hour:0},hours:6,amount:c[0]-b[0]},n=nw.frameWeather(frame);
 console.log(name,n.condition,nw.newSnowInterval(r));assert.equal(nw.summaryPhase(n),expected);assert(Object.is(nw.newSnowInterval(r),snow));if(expected==='unknown'&&c[0]>b[0])assert.equal(n.icon,'69_niederschlag_unbestimmt');
}

 // Day-level phase evidence is the resolved phase of each disjoint card
 // (one physical precipitation amount), never competing family amounts
 // concatenated into a synthetic 24h vote.
 const drizzle={icon:'11_regen_1',condition:'Leichter Nieselregen'},unknown={icon:'69_niederschlag_unbestimmt',condition:'Niederschlag · Art nicht bestimmt'},sleet={icon:'29_schneeregen_2',condition:'Mäßiger Schneeregen'};
 function futureDay(parts,weather=unknown){
  return {start:0,rain:parts.reduce((s,p)=>s+p[1],0),weather,periods:parts.map(([weather,rain],i)=>({start:i*6,end:(i+1)*6,weather,rain}))};
 }
 for(const [name,parts,expected] of [
  ['Known temporal rain/snow/drizzle, neutral day vote',[[snow,9],[rain,5],[drizzle,2],[rain,4]],'mixed_interval'],
  ['Known disjoint phases despite unknown coverage',[[snow,1],[unknown,20],[rain,1],[cloud,0]],'mixed_interval'],
  ['Drizzle/rain liquid subcategories',[[rain,4],[drizzle,4],[cloud,0],[unknown,1]],'rain'],
  ['Sleet alone is never called temporal rain/snow',[[sleet,3],[sleet,3],[sleet,3],[cloud,0]],'mixed'],
  ['Dry skies still valid',[[cloud,0],[night,0],[cloud,0],[cloud,0]],'unknown']
 ]){const day=futureDay(parts),actual=nw.dailySummaryWeather(day,-1);assert.equal(nw.summaryPhase(actual),expected,name);assert(!/nacht|mond/.test(actual.icon),name);if(expected==='mixed_interval')assert.equal(actual.condition,'Regen und Schnee');}
 // Exact DWD WW code table 4677: 58/59 = drizzle WITH rain, 51 = drizzle.
 function wwRow(ww,amount,family){
  const d={model:'ICON-D2',run:'2026-12-25T18:00:00Z',hours:[0,1],vals:{1:{ww,rainrate:amount,cloud:100}}};return {frame:{d,hour:1},hours:1,amount,family};
 }
 for(const ww of [58,59])assert.equal(nw.summaryPhase(nw.frameWeather(wwRow(ww,.5,'ICON').frame)),'rain');
 assert.equal(nw.summaryPhase(nw.frameWeather(wwRow(51,.5,'ICON').frame)),'drizzle');
 assert.equal(nw.summaryPhase(nw.forecastIcon([wwRow(61,.5,'ICON'),wwRow(51,.5,'other')],.5,1,100)),'rain');
 assert.equal(nw.summaryPhase(nw.forecastIcon([wwRow(61,.5,'ICON'),wwRow(71,.5,'other')],.5,1,100)),'unknown');
 assert.equal(nw.summaryPhase(nw.forecastIcon([wwRow(51,.5,'ICON'),wwRow(53,.5,'other')],.5,1,100)),'drizzle');
 console.log('PASS 5 daily phase regressions and 6 code/family vote controls');

 // Live data replay: IFS 0.1°, run 25 Dec 12 UTC, generated
 // 25 Dec 23:04:14.077322 UTC, Freilingen [7.84,50.56].
 // Packed source fields: accumulation mm, SWE mm, ptype, t2m C, cloud %.
 const raw=[[126,23.2,0,0,2.9,0],[132,23.2,0,1,2.3,100],[138,23.7,.1,1,2,100],[144,26.1,.6,1,2.4,100],[150,27.6,1.5,6,0,28.1],[156,28.3,2.2,6,.8,100]];
 const ifs={model:'IFS',run:'2026-12-25T12:00:00Z',hours:raw.map(r=>r[0]),scales:{rainTotal:.1,snowWaterTotal:.1},vals:{}};
 for(const [i,[h,r,s,ptype,temp2,cloud]] of raw.entries())ifs.vals[h]={rainTotal:r,snowWaterTotal:s,ptype,temp2,cloud,rainrate:i?(r-raw[i-1][1])/6:NaN};
 const nativeIntervals=ifs.hours.slice(1).map(h=>({frame:{d:ifs,hour:h},amount:ifs.vals[h].rainTotal-ifs.vals[h-6].rainTotal,hours:6,start:h-6,end:h}));
 const ifsPeriods=Array.from({length:4},(_,i)=>{const start=131+i*6,end=start+6;const intervals=nativeIntervals.filter(r=>r.end>start&&r.start<end).map(r=>{const lo=Math.max(r.start,start),hi=Math.min(r.end,end);return {...r,amount:r.amount*(hi-lo)/6,hours:hi-lo,start:lo,end:hi};});const rain=intervals.reduce((s,r)=>s+r.amount,0);return {start,end,intervals,rain,weather:nw.forecastIcon(intervals,rain,6,90)};});
 const ifsTotal=ifsPeriods.reduce((s,p)=>s+p.rain,0),ifsDay={start:131,rain:ifsTotal,periods:ifsPeriods,weather:nw.forecastIcon(ifsPeriods.flatMap(p=>p.intervals),ifsTotal,24,90)};
 console.log('Actual IFS Freilingen Dec31 Berlin local day',ifsTotal,ifsPeriods.map(p=>p.weather.condition),nw.dailySummaryWeather(ifsDay,130).condition);
 assert.equal(nw.summaryPhase(nw.dailySummaryWeather(ifsDay,130)),'mixed_interval');
 assert(Math.abs(ifsTotal-4.983333333333335)<1e-8);

// Live Freilingen 29 Dec 2026 civil day: exact packed point cells from IFS
// fallback 18Z, IFS native 12Z, ICON-EU 18Z and GFS-DE 18Z, captured
// 26 Dec (run/generation, grid cells and Git blob SHAs in fixture). Old
// family vote classified all four dayparts as entirely unknown: one
// explicit rain family versus one wet family with SWE=0 and dry endpoint
// WW. This isn't confirmed rain, nor an explicit contrary phase.
{
 const fixture=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'fixtures/phase-compatible-liquid-20261229.json')));
 const H=3600000,base=Date.parse(fixture.start);
 for(const d of Object.values(fixture.modelData))for(const [i,h] of d.hours.entries()){
  const prev=d.hours[i-1];
  if(i)d.vals[h].rainrate=(d.vals[h].rainTotal-d.vals[prev].rainTotal)/(h-prev);
 }
 const rows=(d,start,end,family)=>{
  const run=Date.parse(d.run);
  return d.hours.slice(1).map((h,i)=>{
   const prev=d.hours[i],a=run+prev*H,b=run+h*H,s=Math.max(start,a),e=Math.min(end,b),hours=(e-s)/H;
   const amount=(d.vals[h].rainTotal-d.vals[prev].rainTotal)*hours/(h-prev);
   return {frame:{d,hour:h,time:b,point:fixture.point},before:{d,hour:prev,time:a,point:fixture.point},start:s,end:e,hours,amount:amount/3,originalAmount:amount,weight:1/3,family};
  }).filter(r=>r.hours>0);
 };
 const blocks=[];
 for(let i=0;i<4;i++){
  const start=base+i*6*H,end=start+6*H,members=[[i<2?'ifs-short-fallback':'ifs','ECMWF'],['icon-eu','DWD'],['gfs-de','NOAA']];
  const intervals=members.flatMap(([n,family])=>rows(fixture.modelData[n],start,end,family));
  for(const [,family] of members)assert.equal(intervals.filter(r=>r.family===family).reduce((a,r)=>a+r.hours,0),6);
  const rain=intervals.reduce((a,r)=>a+r.amount,0);
  assert(Math.abs(rain-[.1166666666666667,.1777777777777778,.3722222222222222,.2333333333333333][i])<1e-8);
  const weather=nw.forecastIcon(intervals,rain,6,90);
  assert.equal(weather.condition,'Leichter Regen');
  assert.equal(nw.summaryPhase(weather),'rain');assert.match(weather.source,/Phasenbestschätzung|Phasenabdeckung/);
  const snow=intervals.reduce((sum,r)=>sum+nw.newSnowInterval({...r,amount:r.originalAmount,hours:r.frame.d.step})*r.hours/r.frame.d.step*r.weight,0);
  assert.equal(snow,0);
  blocks.push({start,end,rain,intervals,weather});
 }
 const rain=blocks.reduce((a,r)=>a+r.rain,0),all=blocks.flatMap(p=>p.intervals);assert(Math.abs(rain-.9)<1e-8);
 const day={start:base,rain,snowBounds:[0,0],periods:blocks,weather:nw.forecastIcon(all,rain,24,90)};
 const weather=nw.dailySummaryWeather(day,base-H*72);
 assert.equal(weather.condition,'Leichter Regen');assert.equal(nw.summaryPhase(weather),'rain');assert.match(weather.source,/Phasenbestschätzung|Phasenabdeckung/);
 const row=(family,model,values,amount=.5)=>{
  const d={model,run:'2026-12-25T18:00:00Z',hours:[0,6],scales:{rainTotal:.1,snowWaterTotal:.1},vals:{0:{rainTotal:0,...values.old},6:{rainTotal:amount,rainrate:amount/6,...values.next}}};
  return {frame:{d,hour:6},before:{d,hour:0},family,amount:amount/2,originalAmount:amount,hours:6,weight:.5};
 };
 const rainRow=row('ECMWF','IFS',{next:{ptype:1}}),
  liquid=row('DWD','ICON-EU',{old:{snowGspTotal:0,snowConTotal:0},next:{ww:3,snowGspTotal:0,snowConTotal:0}}),
  snow=row('DWD','ICON-EU',{next:{ww:71}}),freezing=row('DWD','ICON-EU',{next:{ww:66}}),
  unknown=row('NOAA','GFS',{next:{temp2:6}}),drizzle=row('ECMWF','ICON-EU',{next:{ww:51}}),
  secondRain=row('DWD','ICON-EU',{next:{ww:61}});
 for(const [name,rr,hint,phase] of [
  ['ordinary rain + compatible interval',[rainRow,liquid],false,'rain'],
  ['drizzle + compatible interval',[drizzle,liquid],false,'drizzle'],
  ['rain + truly unknown',[rainRow,unknown],false,'rain'],
  ['rain + snow conflict',[rainRow,snow],false,'unknown'],
  ['rain + freezing signal',[rainRow,freezing],false,'freezing'],
  ['two explicit rain families',[rainRow,secondRain],false,'rain'],
  ['one unresolved only',[liquid],false,'unknown'],
  ['rain + unresolved same family',[rainRow,{...liquid,family:'ECMWF'}],false,'rain'],
  ['rain + compatible liquid + third unknown',[rainRow,liquid,unknown],false,'rain'],
  ['rain + compatible but missing family',[rainRow,liquid,{...unknown,family:undefined}],false,'rain']
 ]){
  const w=nw.forecastIcon(rr,rr.reduce((s,r)=>s+r.amount,0),6,90);assert.equal(!!w.phaseHint,hint,name);assert.equal(nw.summaryPhase(w),phase,name);
 }
 const cloud={icon:'06_bedeckt',condition:'Bedeckt'},light=nw.forecastIcon([rainRow,liquid],.5,6,90);
 const small={start:0,rain:.2,snowBounds:[0,0],weather:light,periods:[{start:0,end:18,weather:cloud,rain:0},{start:18,end:24,weather:light,rain:.2}]};
 assert.equal(nw.dailySummaryWeather(small,-1).condition,'Bedeckt','isolated low amount must not dominate day');
 console.log('PASS actual Freilingen 29 Dec four blocks, 0.9000mm, zero snow; qualified phase hint and 11 controls.');
}

// Physical and family-evidence decision hierarchy, not text substitution.
function physical(values,solid,total=3){
 const d={model:'AIFS',run:'2026-12-26T06:00:00Z',hours:[0,6],scales:{rainTotal:.1,snowWaterTotal:.1},vals:{0:{rainTotal:0,snowWaterTotal:0},6:{rainTotal:total,snowWaterTotal:solid,temp2:8.8,dew:7.7,rainrate:total/6,cloud:100,...values}}};
 const frame={d,hour:6};return {frame,before:{d,hour:0},hours:6,amount:total,start:0,end:6};
}
const warm=physical({},0),cold=physical({temp2:.2,dew:-1.1},0,.3),solid=physical({temp2:.5,dew:.2},3);
assert.equal(nw.summaryPhase(nw.frameWeather(warm.frame)),'rain');
assert.match(nw.frameWeather(warm.frame).source,/Feuchttemperatur/);
assert.equal(nw.summaryPhase(nw.frameWeather(cold.frame)),'unknown');
assert.equal(nw.summaryPhase(nw.frameWeather(solid.frame)),'snow');
assert.equal(nw.newSnowInterval(warm),0);
const uncertainty=nw.forecastIcon([{...warm,family:'ECMWF'},{...solid,family:'DWD'}],6,6,100);
assert.equal(nw.summaryPhase(uncertainty),'snow');
assert.match(uncertainty.source,/Abweichende Phasensignale/);
console.log('PASS warm zero SWE, genuinely unresolved cold liquid, positive-temperature snow, independent weighted strength controls');

// Actual original point cells, ICON-EU 26 Dec 09Z,
// immutable Git data ref a8eaaed95601f836354fb09c1a7502ccc82890cc.
// Three-hour solid-water anchors h21/h24/h27 all zero, but h24/25
// weather codes describe dry endpoints despite accumulated 0.1/0.2 mm.
{
 const d={model:'ICON-EU',run:'2026-12-26T09:00:00Z',hours:Array.from({length:28},(_,h)=>h),scales:{rainTotal:.1,snowGspTotal:.1,snowConTotal:.1},vals:{}};
 for(const [h,r,t,dew,rh2,tground,ww] of [[21,2.8,3.4,2,90.9,2.6,3],[22,3,3.3,2,91.6,2.7,61],[23,3.5,3.5,2.7,94.5,3,61],[24,3.6,3.7,3,95.2,3.6,3],[25,3.8,4,2.9,91.9,4.2,2],[26,4,4.3,2.7,89.7,4.6,80],[27,4.1,4.4,2.5,87.6,4.7,2]])d.vals[h]={rainTotal:r,temp2:t,dew,rh2,tground,ww};
 for(const h of [21,24,27])Object.assign(d.vals[h],{snowGspTotal:0,snowConTotal:0});
 for(const h of [24,25]){d.vals[h].rainrate=d.vals[h].rainTotal-d.vals[h-1].rainTotal;
  const frame={d,hour:h},row={frame,before:{d,hour:h-1},amount:d.vals[h].rainrate,hours:1};
  assert.equal(nw.newSnowInterval(row,true),0);assert.equal(nw.newSnowInterval(row),0);
  assert.equal(nw.modelSnowFraction(frame,true),0);
  assert.equal(nw.summaryPhase(nw.frameWeather(frame)), 'rain');
 }
}
// Actual native GFS 26 Dec 06Z point cell, Freilingen at +72,
// immutable data ref 42fb7e07e9af6ccdcd308123b529d69a4703c1eb.
// The prior endpoint explicitly describes rain; current SWF absent, ptype=0
// is dry endpoint, not evidence that the measured interval total was dry.
{
 const d={model:'GFS',run:'2026-12-26T06:00:00Z',hours:[66,72,78],vals:{66:{ptype:1,rainTotal:5.5,temp2:3.6,dew:2,rh2:89.3,tground:2.8},72:{ptype:0,rainTotal:5.6,temp2:2.7,dew:1.6,rh2:92.8,tground:1.7,rainrate:.1/6},78:{ptype:0,rainTotal:5.6,temp2:5.3,dew:.8,rh2:72.7,tground:4.7}}};
 const frame={d,hour:72};
 const w=nw.frameWeather(frame);
 assert.equal(nw.summaryPhase(w),'unknown');assert.match(w.source,/zeitlich nicht ausreichend/);
 assert.equal(w.phaseUnavailable,true,'legacy averaged GFS neighbor is not a wet instant');
 d.vals[78].ptype=5;
 assert.equal(nw.summaryPhase(nw.frameWeather(frame)),'unknown','contrary solid evidence prevents liquid estimate');
}
console.log('PASS actual ICON-EU anchor, legacy GFS neighboring phase cannot establish a wet instant; contradictory-solid control');

// Live regression: Freilingen 7.8347E/50.5592N, 01 Jan 2027 00–06 MEZ.
// Original packed nearest-cell fields from immutable Wetter-App snapshots:
// ICON-EU 06Z 4cd510f44539bc697ae26c40504c78f1c668bf38 (0.0625°);
// IFS 00Z 3d360065aefc41d038744c19c97b37c389c1fcc8 (0.1°);
// GFS 06Z 80c5f4b79e9df45cce971ace2a24862ed53e3fae (0.25°).
// Values below are exact signed 16-bit integers; original scales apply.
// Null means the published packet had no such field, never an observed zero.
{
 const keys=['rainTotal','snowWaterTotal','snowGspTotal','snowConTotal','ptype','ww','temp2','dew','rh2','tground','orog','cloud'];
 const specs=[
  ['ICON-EU','DWD','2026-12-27T06:00:00Z',[
   [108,121,null,0,1,null,80,26,20,958,21,349,924],
   [114,124,null,0,1,null,2,15,11,969,11,349,812],
   [120,126,null,0,1,null,3,13,5,944,8,349,993]]],
  ['IFS','ECMWF','2026-12-27T00:00:00Z',[
   [114,194,1,null,null,1,null,24,3,860,19,null,953],
   [120,209,4,null,null,1,null,18,14,973,16,null,875],
   [126,223,7,null,null,1,null,10,8,986,12,null,969]]],
  ['GFS','NOAA','2026-12-27T06:00:00Z',[
   [108,66,null,null,null,5,null,27,-8,781,21,305,931],
   [114,66,null,null,null,0,null,17,3,903,13,305,1000],
   [120,69,null,null,null,5,null,17,-7,843,13,305,1000],
   [126,71,null,null,null,5,null,24,-2,832,23,305,876]]]
 ];
 function sourceFixture(model,family,run,rows,drop=[]){
  const scales=Object.fromEntries(keys.map(k=>[k,['ptype','ww','orog'].includes(k)?1:.1]));
  const d={model,run,hours:rows.map(r=>r[0]),scales,vals:{}};
  for(const [h,...packed] of rows)d.vals[h]=Object.fromEntries(keys.flatMap((k,i)=>packed[i]!=null&&!drop.includes(k)?[[k,packed[i]*scales[k]]]:[]));
  for(let i=1;i<d.hours.length;i++){const h=d.hours[i],prev=d.hours[i-1];d.vals[h].rainrate=(d.vals[h].rainTotal-d.vals[prev].rainTotal)/(h-prev);}
  return {d,family};
 }
 const H=3600000,start=Date.parse('2026-12-31T23:00:00Z'),end=start+6*H;
 for(const [desc,drop,expected] of [
  ['actual unchanged packets',{},'mixed_interval'],
  ['IFS ptype not delivered; SWE retained',{IFS:['ptype']},'mixed_interval'],
  ['NOAA ptype not delivered; IFS phase + SWE retained',{GFS:['ptype']},'mixed_interval'],
  ['both ptype fields absent; SWE retained',{IFS:['ptype'],GFS:['ptype']},'mixed_interval'],
  ['ECMWF phase and SWE absent; legacy NOAA phase lacks instant proof',{IFS:['ptype','snowWaterTotal']},'unknown'],
  ['all ECMWF/NOAA phase-bearing fields absent',{IFS:['ptype','snowWaterTotal'],GFS:['ptype']},'unknown']
 ]){
  const intervals=specs.flatMap(spec=>{
   const {d,family}=sourceFixture(...spec,drop[spec[0]]),run=Date.parse(d.run);
   return d.hours.slice(1).map((h,i)=>{
    const previous=d.hours[i],a=run+previous*H,b=run+h*H,s=Math.max(start,a),e=Math.min(end,b);
    const hours=(e-s)/H,originalAmount=(d.vals[h].rainTotal-d.vals[previous].rainTotal)*hours/(h-previous);
    return {start:s,end:e,hours,amount:originalAmount/3,originalAmount,weight:1/3,family,primaryPhase:family==='DWD',frame:{d,hour:h,time:b,point:[7.8347,50.5592]}};
   }).filter(r=>r.hours>0);
  });
  const total=intervals.reduce((sum,r)=>sum+r.amount,0);
  assert(Math.abs(total-.6277777777777778)<1e-10,desc+' water balance unchanged');
  assert.equal(new Set(intervals.map(r=>r.family)).size,3);
  assert.equal(nw.summaryPhase(nw.forecastIcon(intervals,total,6,93,true)),expected,desc);
 }
 // Actual long-horizon AIFS: minor interval water, flat SWE at 0.1mm
 // quantization, no native ptype. Compact +270h has only 925/850 lower
 // pressure levels, no model orography. Native +258h is below freezing,
 // with no vertical profile. Neither is enough for a credible phase guess.
 const a=sourceFixture('AIFS','ECMWF','2026-12-27T00:00:00Z',[
  [264,492,104,null,null,null,null,14,5,943,7,null,930],
  [270,495,104,null,null,null,null,14,8,963,8,null,950]]).d;
 Object.assign(a.vals[264],{t925:.4,z925:76.9,t850:-2.2,z850:144.4});
 Object.assign(a.vals[270],{t925:.8,z925:78.2,t850:-1.8,z850:145.8});
 const b=sourceFixture('AIFS','ECMWF','2026-12-27T06:00:00Z',[
  [252,442,69,null,null,null,null,-16,-34,877,-18,null,880],
  [258,444,69,null,null,null,null,-11,-24,909,-5,null,1000]]).d;
 for(const d of [a,b]){const frame={d,hour:d.hours.at(-1)};assert.equal(nw.modelSnowFraction(frame),0);assert.equal(nw.summaryPhase(nw.frameWeather(frame)),'unknown','insufficient phase evidence must not become invented rain or snow');}
 console.log('PASS actual Freilingen 01 Jan, six metadata-loss/availability cases, constant three-family 0.6277778 mm and two AIFS genuine unknown controls.');
}

// Actual GFS 27 Dec 06 UTC point packets (immutable source SHA and exact cells
// recorded in fixture). Endpoint ptype 0 cannot describe the whole wet
// accumulation. Use model melting-layer height above model terrain only if
// warm wetbulb/ground at BOTH interval edges. No assumption from 2m alone.
{
 const fixture=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'fixtures/gfs-warm-phase-20261227.json')));
 let improved=0,unresolved=0;
 for(const row of fixture){const d={...row,vals:{...row.vals}},h=d.hours.at(-1),p=d.hours[0],step=h-p;d.vals[h].rainrate=row.amount/step;
  const f={d,hour:h,point:d.point,time:Date.parse(d.run)+h*3600000},w=nw.frameWeather(f),phase=nw.summaryPhase(w);
  assert.equal(phase,row.unresolved?'unknown':'rain',row.name+' '+h+' '+row.branch);
  if(row.unresolved)unresolved++;else{improved++;assert.equal(w.estimatedPhase,true);assert.match(w.source,/Nullgradgrenze/);assert.equal(nw.newSnowInterval({frame:f,before:{d,hour:p},amount:row.amount,hours:step},true),NaN);}
 }
 assert.equal(improved,11);assert.equal(unresolved,5);
 const row=fixture[0],h=row.hours.at(-1),p=row.hours[0],make=(valuesBefore,valuesAfter)=>{const d={...row,vals:{[p]:{...row.vals[p],...valuesBefore},[h]:{...row.vals[h],rainrate:row.amount/(h-p),...valuesAfter}}};return nw.frameWeather({d,hour:h,point:d.point})};
 for(const [name,b,a] of [['missing prior freezing',{freezing:undefined},{}],['cold previous ground',{tground:-1},{}],['cold current ground',{},{tground:-1}],['frozen prior endpoint',{ptype:5},{}],['no prior ptype',{ptype:undefined},{}],['low freezing level',{},{freezing:row.vals[h].orog+200}],['missing terrain',{},{orog:undefined}],['no explicit dry endpoint',{},{ptype:undefined}]])assert.equal(nw.summaryPhase(make(b,a)),'unknown',name);
 assert.equal(nw.summaryPhase(make({},{ptype:3})),'unknown');assert.equal(nw.summaryPhase(make({},{ptype:5})),'unknown');
 console.log('PASS 11 actual warm GFS phase recoveries, 5 still unsupported, and 10 guards');
}

// Actual Balderschwang forecast (31 Dec 2026 06:01 MEZ): AIFS 30 Dec 18 UTC,
// generated 31 Dec 00:04:00.070088Z, original data ref
// 79c999fdafbf1460fa77378cc5a9957877767e3b, point-5-2 tile cell164
// (10.0E,47.5N), SHA256 a889bd3ce21897bd4d8e1b283fb2f976757728c3251b35f85e0963464978c56c.
// Native six-hour accumulations and thermo fields decoded at source scale.
{
 const raw=[[264,194.6,115.3,2.6,1.7,93.5,-.6,79],[270,194.6,115.3,1.4,.1,91.5,-1.1,83],[276,194.9,115.3,.9,-.5,90.1,-1.1,89],[282,195.4,115.4,3.4,1.3,86.3,3.5,94],[288,195.6,115.4,1.4,.5,93.6,.1,93],[294,195.6,115.4,-.4,-1.9,90,-2.2,81]];
 const d={model:'AIFS',run:'2026-12-30T18:00:00Z',hours:raw.map(r=>r[0]),scales:{rainTotal:.1,snowWaterTotal:.1},vals:{}};
 for(const [i,[h,r,s,temp2,dew,rh2,tground,cloud]] of raw.entries())d.vals[h]={rainTotal:r,snowWaterTotal:s,temp2,dew,rh2,tground,cloud,rainrate:i?(r-raw[i-1][1])/6:NaN};
 const native=d.hours.slice(1).map(h=>({frame:{d,hour:h},amount:d.vals[h].rainTotal-d.vals[h-6].rainTotal,hours:6,start:h-6,end:h}));
 const periods=Array.from({length:4},(_,i)=>{const start=269+i*6,end=start+6,intervals=native.filter(r=>r.end>start&&r.start<end).map(r=>{const lo=Math.max(r.start,start),hi=Math.min(r.end,end);return {...r,start:lo,end:hi,hours:hi-lo,amount:r.amount*(hi-lo)/6}}),rain=intervals.reduce((s,r)=>s+r.amount,0);return {start,end,rain,weather:nw.forecastIcon(intervals,rain,6,85)};});
 const rain=periods.reduce((s,p)=>s+p.rain,0),day={start:269,rain,periods},graphic={sky:'none',clearFraction:0,daylightCloud:90};
 assert(Math.abs(rain-1)<1e-8);assert.deepEqual(periods.map(p=>nw.summaryPhase(p.weather)),['unknown','mixed_interval','mixed_interval','unknown']);
 const w=nw.dailySummaryWeather(day,-1,graphic);assert.equal(w.representativePhase,'rain');assert.equal(w.intensity,1);assert(Math.abs(w.phaseWater.rain-.4)<1e-8&&Math.abs(w.phaseWater.snow-.1)<1e-8&&Math.abs(w.phaseWater.unknown-.5)<1e-8);assert.match(w.source,/Quantifizierte Regen-\/Schneeanteile 50%/);
 // No manufactured phase if missing water could reverse the assessed result,
 // source budget is impossible, or periods overlap. Keep pre-existing
 // complete evidence decisions separate from the new partial-budget branch.
 const control=(r,s,u=0,overlap=false)=>{const w={icon:'28_schneeregen_1',condition:'Regen und Schnee',phase:'mixed_interval',intensity:1,phaseWater:{rain:r,snow:s,unknown:u}};return {start:0,rain:2,periods:[{start:0,end:12,rain:1,weather:w},{start:overlap?11:12,end:24,rain:1,weather:{icon:'69_niederschlag_unbestimmt',condition:'Phasendaten fehlen',phase:'unknown',phaseUnavailable:true}}]}};
 for(const x of [control(.4,.1),control(.9,.2),control(.55,.05,0,true),control(.8,.2,0,true),control(.9,-.1,.2),control(.8,.3,-.1)])assert.equal(nw.dailySummaryWeather(x,-1,graphic).representativePhase,undefined);
 const full=nw.dailySummaryWeather(control(.8,.1,.1),-1,graphic);
 assert(Math.abs(full.phaseWater.rain-.8)<1e-8&&Math.abs(full.phaseWater.snow-.1)<1e-8&&Math.abs(full.phaseWater.unknown-1.1)<1e-8);assert.match(full.source,/Quantifizierte Regen-\/Schneeanteile 45%/);
 console.log('PASS actual Balderschwang 11 Jan partial daily phase-water budget, six fail-closed controls and complete mixed interval with unclassified day remainder');
}
