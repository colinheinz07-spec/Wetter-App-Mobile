// Inert evidence test. Run after applying local-snow-window.patch to the exact base.
// node docs/evidence/2026-12-29-local-snow-window/regression.cjs [path-to-original-app.js] [path-to-patched-app.js]
const fs=require('node:fs'),{execFileSync}=require('node:child_process');
const base=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):execFileSync('git',['show','857056f45ea6ac94daef387ce3120a67c44bad76:assets/app.js'],{encoding:'utf8',maxBuffer:10e6});
const candidate=fs.readFileSync(process.argv[3]||'assets/app.js','utf8');
function test(base,candidate){
function assert(v,msg){if(!v)throw Error(msg)}
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+1));
function load(s){return new Function(
  "const HOUR_MS=3600000,shortRainLimits={},longRainLimits={},modelAgeLimit=model=>model==='ICON-D2-RUC'?6:model.startsWith('ICON')?18:36;"+
  "const frameVal=(f,k)=>f.d.raw?.[f.hour]?.[k]??NaN,frameWeather=()=>({icon:'regen'}),frameHumidity=()=>NaN,temperatureText=String,localFormat=String,warningTime=(a,b)=>new Date(a).toISOString()+' – '+new Date(b).toISOString(),displayValue=String,warningNames=['','Leicht','Mäßig','Schwer','Sehr schwer','Extrem'],warningColor=()=> 'red',warningDisplayName=w=>w.type,ui=()=>'',liveEscape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;');"+
  cut(s,'function precipitationWaterTolerance','function modelSnowFraction')+
  cut(s,'function newSnowInterval','function forecastPrecipAmounts')+
  cut(s,'function warningLevel','function convectionModels')+
  cut(s,'function snowReferenceLevel','async function fetchHourlyModel')+
  cut(s,'function warningLine(w)','function homeWarnings(ws)')+
  'return {localWarnings,warningLine,newSnowInterval,periodNewSnowBounds,snowfallText} ')()
}
new Function(candidate);
const a=load(base),b=load(candidate),now=Date.parse('2026-12-29T03:35Z'),H=3600000,start=Date.parse('2027-01-01T05:00Z');
const mk=(i,amount,run='2026-12-28T18:00:00Z',model='ICON-EU',icon='schnee')=>{
 let from=start+i*6*H;
 return {start:from,end:from+6*H,duration:6,model,weather:{icon},newSnowBounds:amount||undefined,snowAmountUnknown:!amount,localHours:[{newSnow:1}],members:[{model,data:{model,run}}]};
};
const warn=(x,p,n=now)=>x.localWarnings([{periods:p}],n).find(w=>w.type==='Schneefall');
const same=(x,y,m)=>{for(const k of ['type','level','start','end','range','snowEvidence','snowBasis','peakStart','peakEnd'])assert(JSON.stringify(x?.[k])===JSON.stringify(y?.[k]),m+': '+k)};
let r=[];
const n=(name,f)=>{f();r.push(name)};
n('same-run contiguous total unchanged',()=>{let p=[mk(0,[2,2]),mk(1,[3,3])],x=warn(a,p),y=warn(b,p);same(x,y,'same-run');assert(JSON.stringify(y.range)==='[5,5]','whole total');assert(!b.warningLine(y).includes('Gesamtsumme unklar'),'known total display')});
n('cross-run quantification preserved, warning decision invariant',()=>{let p=[mk(0,[2,2]),mk(1,[3,3],'2026-12-28T12:00:00Z','IFS')],x=warn(a,p),y=warn(b,p);same(x,y,'cross-run');assert(x.range===null&&a.warningLine(x).includes('Neuschneemenge unklar'),'old loses all');assert(y.snowWindows.length===2,'two windows');let html=b.warningLine(y);assert(html.includes('Gesamtsumme unklar')&&html.includes('Modellbasis ICON-EU@')&&html.includes('Modellbasis IFS@')&&html.includes('2027-01-01T11:00:00.000Z'),'new detail window')});
n('true missing central window remains unknown, known subwindows available',()=>{let p=[mk(0,[2,2],'2026-12-31T12:00:00Z'),mk(1,null,'2026-12-31T12:00:00Z'),mk(2,[1,1],'2026-12-31T12:00:00Z')];let x=warn(a,p, start-12*H),y=warn(b,p,start-12*H);same(x,y,'gap');assert(y.range===null&&y.snowWindows.length===2,'gap not summed');assert(b.warningLine(y).includes('Gesamtsumme unklar'),'partial visible')});
n('overlap not summed; identical evidence deduplicated in presentation',()=>{let p=[mk(0,[2,2]),mk(0,[2,2])];let x=warn(a,p),y=warn(b,p);same(x,y,'overlap');assert(y.range===null,'overlap no total');assert((b.warningLine(y).match(/Modellbasis/g)||[]).length===1,'duplicate detail')});
n('all missing amounts stay unknown',()=>{let t=start-12*H,p=[mk(0,null,'2026-12-31T12:00:00Z'),mk(1,null,'2026-12-31T12:00:00Z')],x=warn(a,p,t),y=warn(b,p,t);same(x,y,'none');assert(y.range===null&&b.warningLine(y).includes('Neuschneemenge unklar'),'no invention')});
n('stale member cannot create new far warning',()=>{let p=[mk(0,[2,2],'2026-12-27T18:00:00Z')];assert(!warn(a,p)&&!warn(b,p),'stale')});
const native=(a,z,model='IFS')=>{let d={model,run:'2026-12-28T12:00:00Z',hours:[96,102],raw:{96:a,102:z}},start=Date.parse(d.run)+96*H,end=start+6*H;return {start,end,hours:6,frame:{d,hour:102,time:end},before:{d,hour:96,time:start},amount:z.rainTotal-a.rainTotal}};
n('actual IFS point native solid-water increment differs from old snow depth',()=>{let r=native({temp2:2.6,rainTotal:24.9,snowWaterTotal:1.9,ptype:1,snowdepth:0,snowWater:0},{temp2:.6,rainTotal:35.2,snowWaterTotal:10.9,ptype:6,snowdepth:4.2,snowWater:7.8});let q=b.newSnowInterval(r,true),cm=b.newSnowInterval(r);assert(Math.abs(q-9)<1e-8,'SWE 9mm');assert(Math.abs(cm-4.572)<1e-8,'new snow 4.572cm not snow depth');assert(cm===a.newSnowInterval(r),'unchanged native')});
n('mixed unknown and depth-only never supply snowfall',()=>{let r=native({temp2:2,rainTotal:1,snowdepth:1,snowWater:5},{temp2:1,rainTotal:2,ptype:7,snowdepth:4,snowWater:7});assert(Number.isNaN(b.newSnowInterval(r)),'mixed unknown');delete r.frame.d.raw[102].ptype;assert(Number.isNaN(b.newSnowInterval(r)),'depth only unknown')});
n('inconsistent solid water greater than water and dry are distinct',()=>{let r=native({temp2:2,rainTotal:1,snowWaterTotal:0},{temp2:1,rainTotal:2,snowWaterTotal:4,ptype:5});assert(Number.isNaN(b.newSnowInterval(r)),'contradiction');r.frame.d.raw[102].rainTotal=1;r.frame.d.raw[102].snowWaterTotal=0;r.amount=0;assert(b.newSnowInterval(r)===0,'known dry')});
n('regional snowfall and non-snow display unchanged',()=>{for(const w of [{kind:'snow',type:'Schneefall',state:'risk',models:['Regionale Warnanalyse'],note:'3 cm / 6 h',level:2,start,end:start+6*H},{type:'Sturm / Orkan',state:'risk',models:['IFS'],note:'',value:90,unit:'km/h',level:2,start,end:start+6*H}])assert(a.warningLine(w)===b.warningLine(w),'regional/non-snow')});
n('30h event regression fixture using live section classes, no daily sum substitution',()=>{let p=[mk(0,[.5,1]),mk(1,[2,5]),mk(2,[2,5],'2026-12-28T12:00:00Z','IFS'),mk(3,[.5,1],'2026-12-28T12:00:00Z','IFS','regen'),mk(4,[.2,.5],'2026-12-28T12:00:00Z','IFS','regen')],x=warn(a,p),y=warn(b,p);same(x,y,'30h');assert(y.end-y.start===30*H&&y.range===null&&y.snowWindows.length===5,'30h partial only');assert(b.warningLine(y).includes('Gesamtsumme unklar'),'no automatic 24h value');});
return r;
}
for(const result of test(base,candidate))console.log('PASS',result);
