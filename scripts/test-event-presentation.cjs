const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(__dirname+'/../assets/app.js','utf8'),section=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a))),H=3600000,now=3*H;
const C={Date:class extends Date{static now(){return now}},HOUR_MS:H,warningNames:['','Hinweis','Warnung','Unwetter','Sehr schwer','Extrem'],liveEscape:String,ui:()=>'',warningTime:(a,b)=>'['+a+','+b+']',warningDisplayName:w=>w.type,warningColor:()=>'red',displayValue:(v,u)=>u==='km/h'?String(Math.round(v)):String(v),durationRainWitnessLine:()=>null};vm.createContext(C);vm.runInContext(section('function localRiskContextOnly(','function eventPhaseText(')+section('function eventQuantityLine(','function warningLine(')+section('function homeWarnings(','function renderHomeRiskOutlook('),C);
const w={type:'Wind / Sturm',kind:'wind',start:H,end:8*H,state:'mixed',level:3,sourceWindows:[],quantities:[{complete:true,start:H,end:8*H,label:'Böenmaximum',unit:'km/h',range:[66.7,67.1]}],warningPhases:[{start:H,end:2*H,state:'observed',level:1},{start:2*H,end:5*H,state:'forecast',level:1},{start:5*H,end:8*H,state:'forecast',level:3}],riskPhases:[]};
assert.equal(C.eventQuantityLine(w),'Böenmaximum: 67 km/h im gesamten Ereigniszeitraum.');
assert.equal(w.quantities[0].range[0],66.7);assert.equal(w.quantities[0].range[1],67.1);
const home=C.homeWarnings([w]);assert.match(home,/Aktuelle Warnprognose L1 · Ereignis bis L3/);assert.match(home,/\[3600000,28800000\]/);assert.doesNotMatch(home,/Aktuell beobachtet/);assert(!home.includes('67–67'));
console.log('PASS current phase level, complete event interval, expired observation not current, integer display without raw change');

const actualWarnings=require('../assets/national-warnings.js');
assert.equal(actualWarnings.localHazardTitle('Gefrierender Nebel',2,'freezingfog'),'Gefrierender Nebel');
assert.equal(actualWarnings.localHazardTitle('Glättepotenzial',1,'icepotential'),'Glättepotenzial');
assert.equal(actualWarnings.localHazardTitle('Luftfrost',1,'frost'),'Leichter Frost');
console.log('PASS existing local-only hazard names retained with canonical event keys');
