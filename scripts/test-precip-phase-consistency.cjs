const fs=require('fs'),assert=require('assert/strict');
function load(path){
 const s=fs.readFileSync(path,'utf8'),slice=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
 const code=slice('function cloudWeather','// Some hourly ICON packets')+slice(s.includes('function precipitationWaterTolerance')?'function precipitationWaterTolerance':'function modelSnowFraction','function dailyWeatherFrame')+slice('const iconRainThresholds','const HOUR_MS')+slice('function newSnowInterval','function sumFreshSnow')+slice('function dailySummaryWeather','function dayCardRain');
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
 ['current hour unknown mass',curr([[rain,12,1,true],[snow,2,6]]),'unknown'],
 ['storm remains visible',curr([[storm,.2,1],[rain,10,6]]),'storm'],
 ['dry nocturnal icon converted',{start:0,rain:0,periods:[{start:0,end:24,weather:night,rain:0}],weather:night},'unknown']
]){const now=day.periods[0].localHours?.some(h=>h.currentHour)?.5:day.periods[0].localHours?24:-1;const n=nw.dailySummaryWeather(day,now);console.log(desc,n?.icon);assert.equal(nw.summaryPhase(n),expected);assert(!/nacht|mond/.test(n.icon));}
console.log('PASS all actual interval, 4 actual civil block and 5 control cases');
for(const [name,b,c,expected,snow] of [
 ['Freilingen Jan5 00–06 actual zero solid',[54.2,2.9,4.8],[55.2,2.9,4.0],'liquid_interval',0],
 ['Cold liquid mass, freezing indeterminate',[0,0,-3],[2,0,-4],'liquid_interval',0],
 ['Zero total positive solid below quantization',[1,1,-3],[1,1.1,-3],'unknown',NaN],
]){
 const d={model:'AIFS',hours:[0,6],run:'2026-12-24T06:00:00Z',scales:{rainTotal:.1,snowWaterTotal:.1},vals:{0:{rainTotal:b[0],snowWaterTotal:b[1],temp2:b[2],cloud:99},6:{rainTotal:c[0],snowWaterTotal:c[1],temp2:c[2],cloud:99,rainrate:(c[0]-b[0])/6}}};
 const frame={d,hour:6},r={frame,before:{d,hour:0},hours:6,amount:c[0]-b[0]},n=nw.frameWeather(frame);
 console.log(name,n.condition,nw.newSnowInterval(r));assert.equal(nw.summaryPhase(n),expected);assert(Object.is(nw.newSnowInterval(r),snow));if(expected==='liquid_interval')assert.equal(n.icon,'69_niederschlag_unbestimmt');
}
