'use strict';
const fs=require('node:fs');
const candidate=fs.readFileSync('assets/app.js','utf8');
// Frozen expected decisions from the verified #44 baseline; no source download or copied day total.
const expected={"same-run":{"type":"Schneefall","level":1,"start":1798779600000,"end":1798822800000,"range":[5,5],"snowEvidence":true,"snowBasis":"ICON-EU@2026-12-28T18:00:00Z","peakStart":1798779600000,"peakEnd":1798801200000},"cross-run":{"type":"Schneefall","level":1,"start":1798779600000,"end":1798822800000,"range":null,"snowEvidence":true,"snowBasis":"ICON-EU@2026-12-28T18:00:00Z","peakStart":1798779600000,"peakEnd":1798801200000},"gap":{"type":"Schneefall","level":1,"start":1798779600000,"end":1798844400000,"range":null,"snowEvidence":true,"snowBasis":"ICON-EU@2026-12-31T12:00:00Z","peakStart":1798779600000,"peakEnd":1798801200000},"overlap":{"type":"Schneefall","level":1,"start":1798779600000,"end":1798801200000,"range":null,"snowEvidence":true,"snowBasis":"ICON-EU@2026-12-28T18:00:00Z","peakStart":1798779600000,"peakEnd":1798801200000},"none":{"type":"Schneefall","level":1,"start":1798779600000,"end":1798822800000,"range":null,"snowEvidence":false,"snowBasis":"ICON-EU@2026-12-31T12:00:00Z","peakStart":1798779600000,"peakEnd":1798801200000},"30h":{"type":"Schneefall","level":1,"start":1798779600000,"end":1798887600000,"range":null,"snowEvidence":true,"snowBasis":"ICON-EU@2026-12-28T18:00:00Z","peakStart":1798779600000,"peakEnd":1798801200000}};
const expectedHTML={"Schneefall":"<div class=\"warning-window-row\"><b style=\"color:red\"> Schneefall · L2 Mäßig</b><p>2027-01-01T05:00:00.000Z – 2027-01-01T11:00:00.000Z · Prognostiziertes Risiko</p><p class=\"warning-quantitative\">3 cm / 6 h</p><details class=\"hourly-info\"><summary>Quellen und Details</summary><p>Regionale Warnanalyse</p></details></div>","Sturm / Orkan":"<div class=\"warning-window-row\"><b style=\"color:red\"> Sturm / Orkan · L2 Mäßig</b><p>2027-01-01T05:00:00.000Z – 2027-01-01T11:00:00.000Z · Prognostiziertes Risiko</p><p>90 km/h</p><details class=\"hourly-info\"><summary>Quellen und Details</summary><p>IFS</p></details></div>"};
function test(candidate){
function assert(v,msg){if(!v)throw Error(msg)}
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+1));
class FixedDate extends Date {static now(){return Date.parse('2026-12-29T03:35Z')}}
function load(s){return new Function('Date',
  "const HOUR_MS=3600000,shortRainLimits={},longRainLimits={},modelAgeLimit=model=>model==='ICON-D2-RUC'?6:model.startsWith('ICON')?18:36;"+
  "const frameVal=(f,k)=>f.d.raw?.[f.hour]?.[k]??NaN,frameWeather=()=>({icon:'regen'}),frameHumidity=()=>NaN,temperatureText=String,localFormat=String,warningTime=(a,b)=>new Date(a).toISOString()+' – '+new Date(b).toISOString(),displayValue=String,warningNames=['','Leicht','Mäßig','Schwer','Sehr schwer','Extrem'],warningColor=()=> 'red',warningDisplayName=w=>w.type,ui=()=>'',liveEscape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;');"+
  cut(s,'function precipitationWaterTolerance','function modelSnowFraction')+
  cut(s,'function newSnowInterval','function forecastPrecipAmounts')+
  cut(s,'function warningLevel','function convectionModels')+
  cut(s,'function snowReferenceLevel','async function fetchHourlyModel')+
  cut(s,'function warningLine(w)','function homeWarnings(ws)')+
  'return {localWarnings,warningLine,newSnowInterval,periodNewSnowBounds,snowfallText} ')(FixedDate)
}
new Function(candidate);
const b=load(candidate),now=Date.parse('2026-12-29T03:35Z'),H=3600000,start=Date.parse('2027-01-01T05:00Z');
const mk=(i,amount,run='2026-12-28T18:00:00Z',model='ICON-EU',icon='schnee')=>{
 let from=start+i*6*H;
 return {start:from,end:from+6*H,duration:6,model,weather:{icon},newSnowBounds:amount||undefined,snowAmountUnknown:!amount,localHours:[{newSnow:1}],members:[{model,data:{model,run}}]};
};
const warn=(x,p,n=now)=>x.localWarnings([{periods:p}],n).find(w=>w.type==='Schneefall');
const same=(y,m)=>{for(const [k,v] of Object.entries(expected[m]))assert(JSON.stringify(v)===JSON.stringify(y?.[k]),m+': '+k)};
let r=[];
const n=(name,f)=>{f();r.push(name)};
n('same-run contiguous total unchanged',()=>{let p=[mk(0,[2,2]),mk(1,[3,3])],y=warn(b,p);same(y,'same-run');assert(JSON.stringify(y.range)==='[5,5]','whole total');assert(!b.warningLine(y).includes('Gesamtsumme unklar'),'known total display')});
n('cross-run quantification preserved, warning decision invariant',()=>{let p=[mk(0,[2,2]),mk(1,[3,3],'2026-12-28T12:00:00Z','IFS')],y=warn(b,p);same(y,'cross-run');assert(y.snowWindows.length===2,'two windows');let html=b.warningLine(y);assert(html.includes('Gesamtsumme unklar')&&html.includes('Modellbasis ICON-EU@')&&html.includes('Modellbasis IFS@')&&html.includes('2027-01-01T11:00:00.000Z'),'new detail window')});
n('true missing central window remains unknown, known subwindows available',()=>{let p=[mk(0,[2,2],'2026-12-31T12:00:00Z'),mk(1,null,'2026-12-31T12:00:00Z'),mk(2,[1,1],'2026-12-31T12:00:00Z')];let y=warn(b,p,start-12*H);same(y,'gap');assert(y.range===null&&y.snowWindows.length===2,'gap not summed');assert(b.warningLine(y).includes('Gesamtsumme unklar'),'partial visible')});
n('overlap not summed; identical evidence deduplicated in presentation',()=>{let p=[mk(0,[2,2]),mk(0,[2,2])];let y=warn(b,p);same(y,'overlap');assert(y.range===null,'overlap no total');assert((b.warningLine(y).match(/Modellbasis/g)||[]).length===1,'duplicate detail')});
n('all missing amounts stay unknown',()=>{let t=start-12*H,p=[mk(0,null,'2026-12-31T12:00:00Z'),mk(1,null,'2026-12-31T12:00:00Z')],y=warn(b,p,t);same(y,'none');assert(y.range===null&&b.warningLine(y).includes('Neuschneemenge unklar'),'no invention')});
n('stale member cannot create new far warning',()=>{let p=[mk(0,[2,2],'2026-12-27T18:00:00Z')];assert(!warn(b,p),'stale')});
const native=(a,z,model='IFS')=>{let d={model,run:'2026-12-28T12:00:00Z',hours:[96,102],raw:{96:a,102:z}},start=Date.parse(d.run)+96*H,end=start+6*H;return {start,end,hours:6,frame:{d,hour:102,time:end},before:{d,hour:96,time:start},amount:z.rainTotal-a.rainTotal}};
n('actual IFS point native solid-water increment differs from old snow depth',()=>{let r=native({temp2:2.6,rainTotal:24.9,snowWaterTotal:1.9,ptype:1,snowdepth:0,snowWater:0},{temp2:.6,rainTotal:35.2,snowWaterTotal:10.9,ptype:6,snowdepth:4.2,snowWater:7.8});let q=b.newSnowInterval(r,true),cm=b.newSnowInterval(r);assert(Math.abs(q-9)<1e-8,'SWE 9mm');assert(Math.abs(cm-4.572)<1e-8,'new snow 4.572cm not snow depth');});
n('mixed unknown and depth-only never supply snowfall',()=>{let r=native({temp2:2,rainTotal:1,snowdepth:1,snowWater:5},{temp2:1,rainTotal:2,ptype:7,snowdepth:4,snowWater:7});assert(Number.isNaN(b.newSnowInterval(r)),'mixed unknown');delete r.frame.d.raw[102].ptype;assert(Number.isNaN(b.newSnowInterval(r)),'depth only unknown')});
n('inconsistent solid water greater than water and dry are distinct',()=>{let r=native({temp2:2,rainTotal:1,snowWaterTotal:0},{temp2:1,rainTotal:2,snowWaterTotal:4,ptype:5});assert(Number.isNaN(b.newSnowInterval(r)),'contradiction');r.frame.d.raw[102].rainTotal=1;r.frame.d.raw[102].snowWaterTotal=0;r.amount=0;assert(b.newSnowInterval(r)===0,'known dry')});
n('regional snowfall and non-snow display unchanged',()=>{for(const w of [{kind:'snow',type:'Schneefall',state:'risk',models:['Regionale Warnanalyse'],note:'3 cm / 6 h',level:2,start,end:start+6*H},{type:'Sturm / Orkan',state:'risk',models:['IFS'],note:'',value:90,unit:'km/h',level:2,start,end:start+6*H}])assert(expectedHTML[w.type]===b.warningLine(w),'regional/non-snow')});
n('30h event regression fixture using live section classes, no daily sum substitution',()=>{let p=[mk(0,[.5,1]),mk(1,[2,5]),mk(2,[2,5],'2026-12-28T12:00:00Z','IFS'),mk(3,[.5,1],'2026-12-28T12:00:00Z','IFS','regen'),mk(4,[.2,.5],'2026-12-28T12:00:00Z','IFS','regen')],y=warn(b,p);same(y,'30h');assert(y.end-y.start===30*H&&y.range===null&&y.snowWindows.length===5,'30h partial only');assert(b.warningLine(y).includes('Gesamtsumme unklar'),'no automatic 24h value');});
return r;
}
for(const result of test(candidate))console.log('PASS',result);
