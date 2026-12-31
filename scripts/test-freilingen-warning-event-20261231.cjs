const fs=require('fs'),vm=require('vm'),zlib=require('zlib'),assert=require('node:assert/strict'),path=require('node:path');
const t=Date.parse('2026-12-31T08:57:54Z'), HOUR_MS=3600000,point=[7.84,50.56],snapshot='daf818cf1e04be7a4127190b1b04178d3ee01069';
const packet=()=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/freilingen-20261231-warning-tile.json.gz'))));
const f=x=>new Date(x).toISOString(),now=t/1000,d=packet(),r=require('../assets/national-warnings.js');r.decodeRisk(d);const idx=r.cellsForPoint(d.grid,point);
const regional=[];for(const [kind,type] of Object.entries(r.TYPES))for(const state of ['active','upcoming'])for(const e of r.groupWarnings(d.periods,d.grid,kind,idx,state,now,false,true)){
 const q={kind,type,state:'forecast',level:e.code%10,start:e.start*1000,end:e.end*1000,eventSource:'regional-model',sourceGeneration:d.generated,sourceSnapshot:snapshot,sourceCell:idx,sourceModels:d.models,sourceGrid:d.grid,models:['Regionale Warnanalyse'],note:e.summary,severityPhases:e.severityPhases.map(p=>({start:p.start*1000,end:p.end*1000,level:p.level}))};
 if(kind==='snow')q.snowSourceBasis=e.stats.snowBasis;
 if(kind==='wind'&&e.stats.known===e.stats.count)q.quantities=[{start:q.start,end:q.end,complete:true,state:'forecast',label:'Erwartetes Böenmaximum',unit:'km/h',range:[e.stats.hi,e.stats.hi]}];
 regional.push(q);
}
const provenance={sourceSnapshot:snapshot,sourceGeneration:d.generated,sourceCell:idx,eventSource:'regional-model',sourceGrid:d.grid,sourceModels:d.models};
const adj=r.regionalEventRiskEvidence(d.periods,d.grid,idx,now,provenance,regional);
console.log('actual regional',regional.map(w=>[w.kind,f(w.start),f(w.end),w.level,w.snowSourceBasis?.amount]));
console.log('actual adj',adj.map(w=>[w.kind,f(w.start),f(w.end),w.level]));
const j=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/freilingen-20261231-native-point.json'))),run=Date.parse(j.run),data={...j}, code=fs.readFileSync(path.join(__dirname,'../assets/app.js'),'utf8');
const ctx={console,HOUR_MS,frameVal:(f,id)=>{let v=f?.d?.fields?.[f.hour]?.[id];return Number.isFinite(v)&&v!==-32768?v*f.d.scales[id]:NaN;},localFormat:String,localTime:(ts,opts)=>new Intl.DateTimeFormat('de-DE',{...opts,timeZone:'Europe/Berlin'}).format(ts),liveEscape:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')};vm.createContext(ctx);
vm.runInContext(code.slice(code.indexOf('function precipitationWaterTolerance'),code.indexOf('function modelSnowFraction')),ctx);
vm.runInContext(code.slice(code.indexOf('function forecastD2SnowProofWater'),code.indexOf('function snowfallText')),ctx);
vm.runInContext(code.slice(code.indexOf('function localSnowRiskTiming'),code.indexOf('function localWarningEvents')),ctx);
vm.runInContext(code.slice(code.indexOf('const warningTime='),code.indexOf('function durationRainWitnessLine'))+code.slice(code.indexOf('function warningLine('),code.indexOf('function legacyWarningLine(')),ctx);
const at=h=>({d:data,hour:h,time:run+h*HOUR_MS,point});
function make(lo,hi){let nativeIntervals=[];for(let h=lo+1;h<=hi;h++){const frame=at(h),before=at(h-1),amount=ctx.frameVal(frame,'rainTotal')-ctx.frameVal(before,'rainTotal');nativeIntervals.push({frame,before,amount,start:before.time,end:frame.time,hours:1});}return {start:at(lo).time,end:at(hi).time,rain:nativeIntervals.reduce((n,x)=>n+x.amount,0),nativeIntervals};}
const origin={type:'Schneefall',state:'risk',level:2,start:at(5).time,end:at(53).time,models:['ICON-D2']},parts=[];
for(let lo=5;lo<41;lo+=6){let p=make(lo,lo+6);parts.push(...(ctx.localSnowRiskTiming(p,t,2)||[{start:p.start,end:p.end,level:2}]));}
parts.push({start:at(41).time,end:at(53).time,level:1});
const winds=[33,41].map(h=>({type:'Sturm / Orkan',state:'risk',level:1,start:at(h-1).time,end:at(h).time,value:ctx.frameVal(at(h),'gust'),unit:'km/h',models:['ICON-D2']}));assert.deepEqual(winds.map(w=>Math.round(w.value)),[51,53]);
const local=[{...origin,localSnowTiming:true,riskIntervals:parts},...winds],ledger=ctx.buildLocalWarningEventLedger([...regional,...adj,...local],t,point);
const maps=(kind,stage,a,b)=>r.regionalMapEvents(d.periods,d.grid,kind,idx,stage,now,a,b);
const concrete=ledger.events.flatMap(e=>e.warningPhases.map(p=>({...p,kind:e.kind})));
const records=(ws)=>ws.flatMap(w=>w.severityPhases.map(p=>({...p,kind:w.kind})));
function levels(rows){const out=new Map();for(const e of rows)for(let ts=e.start;ts<e.end;ts+=HOUR_MS){const key=e.kind+'/'+ts;out.set(key,Math.max(e.level,out.get(key)||0));}return [...out].sort();}
assert.deepEqual(levels(concrete),levels(records(regional)));
const windEvents=ledger.events.filter(e=>e.kind==='wind'&&e.warningPhases.length);assert.equal(windEvents.length,2);
assert.ok(windEvents.every(e=>e.sourceWindows.some(w=>w.eventSource==='regional-model')&&e.sourceWindows.some(w=>/Sturm/.test(w.type)&&w.state==='risk')));
assert.ok(!ledger.events.some(e=>e.kind==='wind'&&e.state==='risk'&&winds.some(w=>e.start<w.end&&w.start<e.end)));
const snow=ledger.events.find(e=>e.kind==='snow'&&e.warningPhases.some(p=>p.start===Date.parse('2027-01-01T13:00:00Z')&&p.level===2));assert.ok(snow.riskPhases.some(p=>p.start===Date.parse('2027-01-01T12:00:00Z')));
ctx.durationRainWitnessLine=()=>null;vm.runInContext(code.slice(code.indexOf('function eventQuantityLine('),code.indexOf('function warningLine(')),ctx);
assert.match(ctx.eventQuantityLine(snow),/Etwa 7,9 cm Neuschnee für die konkrete Warnphase/);
assert.match(ctx.eventQuantityLine(snow),/Weitere Zeitfenster sind noch unsicher/);
const altered={...snow,sourceWindows:snow.sourceWindows.map(w=>w.snowSourceBasis?{...w,snowSourceBasis:{...w.snowSourceBasis,eventEnd:w.snowSourceBasis.end+3600}}:w)};assert.doesNotMatch(ctx.eventQuantityLine(altered),/Etwa 7,9 cm/);
assert.ok(!ledger.events.some(e=>e!==snow&&e.kind==='snow'&&e.state==='risk'&&e.start<Date.parse('2027-01-01T18:00:00Z')&&e.end>Date.parse('2027-01-01T13:00:00Z')));
let check=0;for(const kind of Object.keys(r.TYPES))for(const stage of ['upcoming','active','risk']){
 const a=now,b=stage==='active'?now+1:now+86400,grid=r.timedGrid(d.periods,kind,d.grid.nx*d.grid.ny,now,stage,a,b);
 for(let i=0;i<d.grid.nx*d.grid.ny;i+=43){
 const e=kind==='durationrain'?r.regionalDurationMapEvents(d.periods,d.grid,i,stage,now,a,b,d.models):r.regionalMapEvents(d.periods,d.grid,kind,i,stage,now,a,b);
 const max=Math.max(0,...e.map(x=>x.displayLevel??x.code%10));assert.equal(grid.hazard[i],max,`map/detail parity cell ${i} ${kind} ${stage}`);check++;
}}
console.log('PARITY matched sampled combinations',check,'of',Math.ceil(d.grid.nx*d.grid.ny/43)*Object.keys(r.TYPES).length*3);
const cards=ctx.warningEventCards({events:ledger.events});const context=cards.filter(x=>x.localRiskContextWindows);assert.ok(context.length);for(const q of context){assert.equal(q.start,undefined);assert.doesNotMatch(ctx.warningLine(q).split('<details')[0],/L[1-5]/);}
assert.match(ctx.eventPhaseText({start:Date.parse('2027-01-01T14:00:00Z'),end:Date.parse('2027-01-01T15:00:00Z'),state:'forecast',level:1},t),/außerhalb der 24-Stunden-Ansicht/);
assert.match(ctx.eventPhaseText({start:Date.parse('2027-01-01T05:00:00Z'),end:Date.parse('2027-01-01T06:00:00Z'),state:'forecast',level:1},t),/Bevorstehende/);
console.log('PASS source regional concrete phase union unchanged, exact gust duplicate disambiguation, snow risk context, grouped residual, 24h status. Warning map parity sampled separately.');
