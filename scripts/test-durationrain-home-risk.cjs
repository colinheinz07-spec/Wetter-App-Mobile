'use strict';
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const src=fs.readFileSync('assets/app.js','utf8'),read=(a,b)=>{const i=src.indexOf(a), j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j)};
const H=3600000,now=Date.parse('2026-12-23T12:00:00Z'),point=[10.27,47.46];
let regional=[];
const node={querySelector:()=>({})};
const ctx=vm.createContext({el:()=>node,warningDisplayName:w=>w.type,warningColor:()=>'#fff',warningTime:(a,b)=>a+'–'+b,liveEscape:s=>s,localTime:()=>'Folgetag',setPage(){},HOUR_MS:H,
 liveLocalWeather:()=>({temp2:{kind:'missing',value:NaN}}),WeatherObservation:{fogAt:()=>null,fogPotential:()=>false},pointRadarAt:()=>null,resolveLivePhase:()=>null,
 modelAgeLimit:()=>24,frameVal:(f,id)=>f?.values?.[id]??NaN,frameHumidity:f=>f.values.rh2,
 frostModelSignals:()=>[],convectionModels:()=>[],shortRainLimits:{},longRainLimits:{12:[20,30,45,65,90]},
 warningLevel:(v,lim)=>Number.isFinite(v)?lim.reduce((l,x,i)=>v>=x?i+1:l,0):0,periodNewSnowBounds:()=>null,newSnowInterval:()=>NaN,frameWeather:()=>({icon:'11_regen_1'}),
 WeatherWarningSystem:{pointWarnings:()=>regional}});
vm.runInContext(read('function snowReferenceLevel','async function fetchHourlyModel')+read('function localRiskContextOnly(','function durationRainWitnessLine(')+read('function homeRiskDayGroups','function renderLocalWarnings'),ctx);
const intervals=Array.from({length:12},(_,i)=>({start:now+i*H,end:now+(i+1)*H,hours:1,amount:2,frame:{d:{model:'ICON-D2',run:new Date(now-H).toISOString()},values:{temp2:5,ww:61,ptype:1,rh2:80}}}));
const days=[{periods:[{start:now,end:now+12*H,duration:12,nativeIntervals:intervals,weather:{icon:'11_regen_1'}}]}];
const found=()=>ctx.localWarnings(days,now,400,point).filter(w=>w.type==='Dauerregen');
const rr=(start,end,level=1,minimumDurationProven=true)=>({type:'Dauerregen',kind:'durationrain',regionalEpisode:true,minimumDurationProven,state:'risk',level,start:now+start*H,end:now+end*H,models:['Regional'],note:'Regionale Analyse',riskIntervals:[{start:now+start*H,end:now+end*H,level}]});
assert.equal(found().length,1);assert.equal(found()[0].value,24);
regional=[rr(0,12)];assert.equal(found().length,1);assert(found()[0].regionalEpisode);
regional=[rr(4,16)];assert.equal(found().length,2);assert(found().find(x=>!x.regionalEpisode).note.includes('nicht addieren'));assert.equal(found().find(x=>!x.regionalEpisode).value,24);
regional=[rr(0,12,1,false)];assert.equal(found().length,2,'unproven minimum must not erase a local event');
regional=[{...rr(0,12,3),state:'forecast'}];assert.equal(found().length,2,'confirmed forecast severity never inherited by local risk');
const midnight=Date.parse('2026-12-23T00:00:00Z'),calendar=Array.from({length:3},(_,i)=>({start:midnight+i*24*H,end:midnight+(i+1)*24*H}));
ctx.renderHomeRiskOutlook(calendar,[{...rr(1,36,4),riskIntervals:[{start:now+14*H,end:now+20*H,level:2},{start:now+32*H,end:now+36*H,level:4}]}],now);
assert.equal((node.innerHTML.match(/Dauerregen/g)||[]).length,1,'no risk printed in forecast-only day or beyond 48h edge');
assert.match(node.innerHTML,/>L4</);assert.doesNotMatch(node.innerHTML,/>L2</,'same day shows peak risk level when both phases intersect');
ctx.renderHomeRiskOutlook(calendar,[{...rr(1,49,5),riskIntervals:[{start:now+36*H,end:now+42*H,level:2},{start:now+48*H,end:now+49*H,level:5}]}],now);
assert.match(node.innerHTML,/>L2</);assert.doesNotMatch(node.innerHTML,/>L5</,'risk beyond horizon not promoted to displayed day');
console.log('PASS durationrain point/API integration, exact duplicate/partial overlap/value and minimum preservation, warning versus risk, day and horizon intersections');
