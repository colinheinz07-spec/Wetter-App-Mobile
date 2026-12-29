'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/app.js','utf8');
const begin=source.indexOf('function snowReferenceLevel('),end=source.indexOf('async function fetchHourlyModel(',begin);
assert.ok(begin>=0&&end>begin,'local hazard orchestration exists');
const hour=3600000,now=Date.parse('2026-11-23T20:00:00Z'),point=[7.85,50.55];
let fog={state:'risk',time:now-10*60000,visibility:NaN,source:'ICON-D2-RUC · Taupunkt nahe Temperatur und schwacher Wind'};
const ctx=vm.createContext({
 HOUR_MS:hour,Math,Number,Date,
 WeatherObservation:{fogAt:()=>fog,fogPotential:()=>false},
 liveLocalWeather:()=>({temp2:{kind:'missing',value:NaN}}),
 pointRadarAt:()=>null,resolveLivePhase:()=>null,
 modelAgeLimit:()=>24,
 frameVal:(f,id)=>f?.values?.[id]??NaN,frameHumidity:f=>f?.values?.rh2??NaN,
 frostModelSignals:()=>[],convectionModels:()=>[],
 forecastPriority:[],shortRainLimits:{},longRainLimits:{},
 warningLevel:(value,limits)=>Number.isFinite(value)?limits.reduce((l,x,i)=>value>=x?i+1:l,0):0,
 periodNewSnowBounds:p=>p.snowBounds??null,
 newSnowInterval:()=>NaN,
 hourlySnowBoundsWindow:(hours,start,end)=>hours?.length?hours[0]?.snowBounds??null:null,
 snowfallText:r=>r.join('–')+' cm',
 temperatureText:t=>String(t),
 frameWeather:()=>({icon:'11_regen_1'}),
 pointRadarAt:()=>null,resolveLivePhase:()=>null
});
vm.runInContext(source.slice(begin,end),ctx);
const run=()=>vm.runInContext('localWarnings(days,now,400,point)',ctx);
ctx.now=now;ctx.point=point;ctx.days=[{periods:[]}];
let warnings=run();
assert.ok(warnings.some(w=>w.type==='Nebelpotenzial'&&w.level===1&&w.state==='risk'));
assert.ok(warnings.find(w=>w.type==='Nebelpotenzial').note.includes('keine gesicherte Sichtweite'));
fog={state:'observed',time:now-5*60000,visibility:40,source:'DWD SYNOP · Sichtmessung'};
warnings=run();
assert.ok(warnings.some(w=>w.type==='Nebel'&&w.level===3&&w.value===40));
assert.ok(!warnings.some(w=>w.type==='Nebelpotenzial'));
fog=null;
const f={d:{model:'ICON-D2',run:new Date(now-2*hour).toISOString()},values:{temp2:2,tground:-2,rh2:97,ww:61,ptype:1,wind:3,dew:1.9}};
const interval={start:now,end:now+3*hour,hours:3,amount:.5,frame:f};
const snowPeriod={start:now+3*hour,end:now+9*hour,duration:6,nativeIntervals:[],snowBounds:[1,5],weather:{icon:'20_schnee_1'},model:'ICON-D2'};
const rainOnly={start:now+9*hour,end:now+15*hour,duration:6,nativeIntervals:[],snowBounds:[0,8],weather:{icon:'11_regen_1'},model:'ICON-D2'};
ctx.days=[{periods:[{start:now,end:now+3*hour,duration:3,nativeIntervals:[interval],weather:{icon:'11_regen_1'}},snowPeriod,rainOnly]}];
warnings=run();
const ice=warnings.find(w=>w.type==='Glättepotenzial');
assert.ok(ice&&ice.state==='risk'&&ice.note.includes('Überfrierende Nässe möglich'));
const snow=warnings.find(w=>w.type==='Schneefall');
assert.ok(snow&&snow.range[0]===1&&snow.range[1]===5&&snow.note.includes('gesamte angegebene Zeitfenster'));
assert.equal(warnings.filter(w=>w.type==='Schneefall').length,1,'rain uncertainty must never produce a snow warning');
snowPeriod.snowBounds=[0,0];
warnings=run();
const trace=warnings.find(w=>w.type==='Schneefall');
assert.ok(trace&&!trace.range&&trace.note.includes('keinen belastbar quantifizierbaren Neuschnee'));
console.log('PASS: local fog potential/observed visibility, freezing wet road risk, snowfall range and zero-centimeter trace');

assert.deepEqual(Array.from(vm.runInContext('[0,-0.1,-9.9,-10,-20,-20.1,NaN].map(frostLevel)',ctx)),[0,1,1,2,2,3,0]);

assert.equal(vm.runInContext('snowReferenceLevel(20,5,300)',ctx),3);

// A concrete event admitted by the authoritative packet is not discarded
// by the local UI's former 12-hour gate. No Push or trigger rule is involved.
ctx.days=[{periods:[]}];
ctx.WeatherWarningSystem={pointWarnings:()=>[
 {type:'Schneefall',state:'forecast',level:2,start:now+18*hour,end:now+30*hour,models:['DWD','ECMWF']},
 {type:'Sturm / Orkan',state:'risk',level:2,start:now+60*hour,end:now+65*hour,models:['DWD']},
 {type:'Schneefall',state:'risk',snowEvidence:true,level:2,start:now+68*hour,end:now+81*hour,models:['DWD']},
 {type:'Schneefall',state:'risk',level:2,start:now+69*hour,end:now+80*hour,models:['DWD']},
 {type:'Glättegefahr',state:'analysis',level:2,start:now-5*hour,end:now-1,models:['SYNOP']}
]};
warnings=run();
assert.deepEqual(Array.from(warnings.map(w=>[w.type,w.state,w.start])),[
 ['Schneefall','risk',now+68*hour],
 ['Schneefall','forecast',now+18*hour]
]);
delete ctx.WeatherWarningSystem;
console.log('PASS: packet-admitted 18h warning, extended evidenced snow risk and stale/unqualified controls');

const srcBegin=source.indexOf('function snowReferenceLevel('), srcEnd=source.indexOf('async function fetchHourlyModel(',srcBegin);
const isolated=source.slice(srcBegin,srcEnd);
const replay=vm.createContext({...ctx,newSnowInterval:r=>r.regressionSnow??NaN});
vm.runInContext(isolated,replay);
const rb=new Date(now-6*hour).toISOString(), rb2=new Date(now-3*hour).toISOString();
const block=(lead,lo,hi,run=rb,icon='20_schnee_1',testSnow=lo)=>({
 start:now+lead*hour,end:now+(lead+6)*hour,duration:6,model:'ICON-EU',
 data:{model:'ICON-EU',run},
 nativeIntervals:[{start:now+lead*hour,end:now+(lead+6)*hour,estimated:true,regressionSnow:testSnow}],
 weather:{icon},snowBounds:[lo,hi]
});
const full=[{periods:[]},{periods:[]},{periods:[block(55,6,9),block(61,5,10),block(67,0,20,rb,'20_schnee_1',0),block(80,0,18,rb,'11_regen_1',0)]},{periods:[block(105,17,20),block(111,4,10,rb2)]}];
const risks=(days)=>replay.localWarnings(days,now,1034,null).filter(x=>x.type==='Schneefall');
let found=risks(full);
assert.equal(found.length,2,'convincing late snow periods retained, uncertain phase suppressed');
assert.ok(found.every(x=>x.state==='risk'&&x.snowEvidence),'extended snow never promoted to warning');
const first=found.find(x=>x.start===now+55*hour), second=found.find(x=>x.start===now+105*hour);
assert.equal(first.end,now+67*hour);
assert.equal(Array.from(first.range).join(','),'11,19','same model run accumulated without rounding first');
assert.equal(second.range,null,'do not add incompatible runs into one apparent event accumulation');
assert.equal(risks([{periods:[]},{periods:[]},{periods:[block(60,4,9,null)]}]).length,0,'no long-range event from unavailable provenance');
assert.equal(risks([{periods:[]},{periods:[]},{periods:[block(60,4,9,rb),block(67,4,9,rb)]}]).length,2,'do not bridge missing interval');
assert.equal(risks([{periods:[]},{periods:[]},{periods:[block(60,4,9,new Date(now-25*hour).toISOString())]}]).length,0,'no long-range event from a stale run');
console.log('PASS: loaded-day snowfall risk, explicit evidence gate, coherent contiguous sums, uncertain phase and gaps');
const longSnow=risks([{periods:[]},{periods:[]},{periods:Array.from({length:9},(_,i)=>block(54+6*i,15,20))}]);
assert.equal(longSnow.length,1);
assert.deepEqual(Array.from(longSnow[0].range),[135,180]);
assert.equal(longSnow[0].level,2,'a 54-hour total is not evaluated against shorter 48-hour thresholds');
const renderStart=source.indexOf('function warningLine(');
const renderEnd=source.indexOf('function homeWarnings(',renderStart);
const presentation=vm.createContext({
 Number,ui:()=>'',warningColor:()=>'#000',warningDisplayName:w=>w.type,
 warningNames:['','L1','L2','L3','L4','L5'],snowfallText:r=>r.join('–')+' cm',
 warningTime:(a,b)=>a+'–'+b,displayValue:String,
});
const escapeStart=source.indexOf('function liveEscape('),escapeEnd=source.indexOf('function liveKind(',escapeStart);
const snowHelperStart=source.indexOf('function snowWarningWindow('),snowHelperEnd=source.indexOf('function localWarnings(',snowHelperStart);
assert.ok(snowHelperStart>=0&&snowHelperEnd>snowHelperStart);
vm.runInContext(source.slice(escapeStart,escapeEnd)+source.slice(snowHelperStart,snowHelperEnd)+source.slice(renderStart,renderEnd),presentation);
const oneEvent=presentation.warningLine(first),incompatible=presentation.warningLine(second);
assert.match(oneEvent,/Möglicher Neuschnee: 11–19 cm/);
assert.match(oneEvent,/gesamte angegebene Zeitfenster/);
assert.doesNotMatch(oneEvent,/Restzeitfenster|6–9 cm|5–10 cm/);
assert.match(incompatible,/Gesamtsumme unklar/);
assert.match(incompatible.split('<details')[0],/17–20 cm/);
assert.match(incompatible.split('<details')[1],/4–10 cm/);
assert.doesNotMatch(incompatible,/21–30 cm/);
console.log('PASS: merged warning shows unrounded coherent totals; incompatible runs retain dated phase quantities without adding them.');

const fogObserved=presentation.warningLine({type:'Nebel',state:'observed',level:2,start:now,end:now+hour,unit:'m',models:['DWD SYNOP'],note:'Sicht gemessen <Station>',value:100});
assert.match(fogObserved,/Aktuell beobachtet/);
assert.match(fogObserved,/Sicht an Messstation: 100 m/);
assert.match(fogObserved,/<details[^>]*><summary>Quellen und Details<\/summary><p>DWD SYNOP<\/p><p>Sicht gemessen &lt;Station&gt;<\/p>/);
assert.doesNotMatch(fogObserved.split('<details')[0],/DWD SYNOP|Modell-Sichtweite/);
const fogModeled=presentation.warningLine({type:'Nebel',state:'forecast',level:2,start:now,end:now+hour,unit:'m',models:['ICON-D2'],value:100});
assert.match(fogModeled,/Warnprognose/);assert.match(fogModeled,/Modell-Sichtweite: 100 m/);assert.doesNotMatch(fogModeled,/Sicht an Messstation|Aktuell beobachtet/);
const fogPotential=presentation.warningLine({type:'Nebelpotenzial',state:'risk',level:1,start:now,end:now+hour,unit:'m',models:['ICON-D2-RUC'],value:NaN});
assert.match(fogPotential,/Modelliertes Risiko|Prognostiziertes Risiko/);assert.match(fogPotential,/Keine gesicherte Sichtweite/);assert.doesNotMatch(fogPotential,/NaN|0 m|Aktuell beobachtet/);
console.log('PASS: fog observations, potential and modeled visibility correctly labeled; source details collapsed and escaped.');

const future=Date.now()+hour;
const futureRisk=presentation.warningLine({type:'Nebel',state:'risk',level:2,start:future,end:future+hour,unit:'m',models:['ICON-D2'],value:100});
assert.match(futureRisk,/Prognostiziertes Risiko/);assert.match(futureRisk,/100 m/);assert.doesNotMatch(futureRisk,/Aktuell beobachtet|Nicht bestätigt/);
const futureWarning=presentation.warningLine({type:'Nebel',state:'forecast',level:2,start:future,end:future+hour,unit:'m',models:['Regionale Warnanalyse'],value:NaN,kind:'fog',note:'Sichtweite 100 m.'});
assert.match(futureWarning,/Bevorstehende Warnprognose/);assert.match(futureWarning,/100 m/);
console.log('PASS: predicted risk, forthcoming warning and current observation are separate statuses');

const stationRisk=presentation.warningLine({type:'Nebelpotenzial',state:'risk',level:1,start:Date.now()-hour,end:Date.now()+hour,unit:'m',models:['DWD SYNOP'],value:100});
assert.match(stationRisk,/Beobachtungsbasierter Risikohinweis/);assert.match(stationRisk,/Sicht an Messstation: 100 m/);assert.doesNotMatch(stationRisk,/Aktuell beobachtet|Modelliertes Risiko/);
console.log('PASS: observed low visibility does not falsely confirm fog or become a model prediction');
