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

// Actual 31 Dec 13:01Z published warning tile at Freilingen, 01 Jan 09–20Z.
// A complete D2 hourly estimate and a separate, valid coarser IFS estimate
// must not discard one another; the underlying event level and phases stay fixed.
const raw=fs.readFileSync(__dirname+'/fixtures/warning-snow-model-range-20261231.json');
assert.equal(require('node:crypto').createHash('sha256').update(raw).digest('hex'),'ab043c21badbef67dfd1c7b4be191d4a8fe6cf7fc8046c177b8ce2859eb894ae');
const F=JSON.parse(raw),q=F.q,clone=x=>JSON.parse(JSON.stringify(x));
assert.equal(q.snowTotalEvidence.witnesses[0].intervals.length,11);
assert(Math.abs(q.snowTotalEvidence.witnesses[0].intervals.reduce((sum,r)=>sum+r.freshSnowCM,0)-7.3764)<1e-8);
const b=q.snowTemporalBoundEvidence.witnesses[0];assert(b.intervals.length===4&&b.partialIntervals===1&&b.exactIntervals===3);
assert(Math.abs(b.intervals.reduce((sum,r)=>sum+r.contributionRangeCM[0],0)-6.4636)<1e-8);
assert(Math.abs(b.intervals.reduce((sum,r)=>sum+r.contributionRangeCM[1],0)-6.7506)<1e-8);
const rich=C.compactSnowEventQuantity(q),old=C.eventQuantityLine(q);assert.match(rich.line,/6 bis 8 cm Neuschnee/);assert.match(rich.detail,/IFS 6,46 bis 6,75 cm/);assert.match(old,/etwa 7,4 cm/);assert.doesNotMatch(rich.line,/ICON|IFS/);
assert.match(C.compactSnowEventQuantity({...q,state:'risk'}).line,/möglich/);
const only={...q,snowTemporalBoundRange:null,snowTemporalBoundEvidence:null};assert.match(C.compactSnowEventQuantity(only).line,/etwa 7,4 cm/);
for(const change of [x=>x.snowTemporalBoundEvidence.witnesses[0].family=x.snowTotalEvidence.witnesses[0].family,x=>x.snowTemporalBoundEvidence.witnesses[0].start+=H,x=>x.snowTemporalBoundEvidence.witnesses[0].end-=H,x=>x.snowTemporalBoundEvidence.witnesses[0].estimated=false,x=>x.snowTemporalBoundRange=[1,100]]){const bad=clone(q);change(bad);assert.equal(C.compactSnowEventQuantity(bad),null);}
// All admitted source intervals, stages and levels come from the captured
// regional point event. The compact text cannot change those input records.
const phases=F.sourceWindows.map(w=>({start:w.start/1000,end:w.end/1000,level:w.level,state:w.state==='risk'?'risk':'upcoming'}));
const input={kind:'snow',code:12,displayLevel:2,start:q.start/1000,end:q.end/1000,summary:'original regional basis',regionalEventPhases:phases,sourcePhases:F.sourceWindows.map(w=>({start:w.start/1000,end:w.end/1000,code:w.state==='risk'?w.level:w.level+10,phaseStage:w.state==='risk'?'risk':'upcoming',stats:{snowBasis:w.snowSourceBasis},summary:'original source phase'}))};
const source=F.sourceWindows[0],tile={mode:'risk',generated:source.sourceGeneration,models:source.sourceModels,grid:source.sourceGrid};
const out=actualWarnings.qualifyRegionalMapSnow(input,tile,source.sourceSnapshot,F.point,source.sourceGeneration,(event)=>{assert.equal(event.start,q.start);assert.equal(event.end,q.end);return {start:event.start,end:event.end,line:old,display:rich,exact:true};});
assert.match(out.summary,/6 bis 8 cm/);assert.match(out.summary,/Konkrete Warnphase/);assert.match(out.summary,/Übrige Zeitfenster: Risiko/);assert.equal(out.snowQuantityDetail,rich.detail);assert.equal(out.code,input.code);assert.equal(out.start,input.start);assert.equal(out.end,input.end);assert.deepEqual(out.regionalEventPhases,input.regionalEventPhases);
console.log('PASS real Freilingen same-event D2 7.3764 cm + independent IFS 6.4636–6.7506 cm bounded, compact 6–8 cm; exact stage, levels and phase times preserved; incomplete and duplicate evidence excluded');

// A source phase's missing additive amount is not a missing whole-event
// amount. Reproduce the actual #55 mixed-event detail contradiction. Keep
// the original threshold witness and uncertainty even when a different,
// independently verified event ledger supplies the complete model amount.
const sourcePhase=input.sourcePhases[1],partialStats={...sourcePhase.stats,snowKnown:0,count:5,snowLo:0,snowHi:0};
const partial=actualWarnings.eventSummary('snow',partialStats,'upcoming',2);
assert.match(partial,/Grundlage für L2: 7,4 cm/);
assert.match(partial,/Modellabschnitt.*Neuschneesumme.*nicht vollständig/);
assert.doesNotMatch(partial,/Gesamtsumme des ausgewiesenen Ereignisses/);
const incomplete={...input,sourcePhases:input.sourcePhases.map((p,i)=>i===1?{...p,stats:partialStats,summary:partial}:p)};
const qualified=actualWarnings.qualifyRegionalMapSnow(incomplete,tile,source.sourceSnapshot,F.point,source.sourceGeneration,event=>({start:event.start,end:event.end,line:old,display:rich,exact:true}));
assert.match(actualWarnings.renderRegionalMapPhases(qualified),/Gesamtereignis.*separat.*Modellabschnitt/);
assert.match(actualWarnings.renderRegionalMapPhases(qualified),/Grundlage für L2: 7,4 cm/);
assert.equal(qualified.snowQuantityScope,'complete-model-interval');
for(const quantity of [()=>null,event=>({start:event.start,end:event.end,line:'Nur Restmenge verfügbar',exact:false,remaining:true})]){
 const missing=actualWarnings.qualifyRegionalMapSnow(incomplete,tile,source.sourceSnapshot,F.point,source.sourceGeneration,quantity);
 assert.doesNotMatch(actualWarnings.renderRegionalMapPhases(missing),/Gesamtereignis.*separat.*Modellabschnitt/);
 assert.match(actualWarnings.renderRegionalMapPhases(missing),/Modellabschnitt.*Neuschneesumme.*nicht vollständig/);
}
const complete=actualWarnings.eventSummary('snow',{...partialStats,snowKnown:5,snowLo:7.3,snowHi:7.4},'upcoming',2);
assert.doesNotMatch(complete,/nicht vollständig/);
console.log('PASS source phase coverage distinct from complete/bounded event quantity; missing remainder and source witness retained');

// Actual immutable 30 Dec published Alpine-border warning tile. A 12-hour
// episode crosses the local day boundary and includes risk/confirmed phases.
// A real break before this episode must remain separate, not become filler.
const compressed=fs.readFileSync(__dirname+'/fixtures/warning-event-20261230-risk-1-0.json.gz');
assert.equal(require('node:crypto').createHash('sha256').update(compressed).digest('hex'),'57d9f8c8f46410cb3758411a9d0affe623da119d761451214af8811da64c1f15');
const d=JSON.parse(require('node:zlib').gunzipSync(compressed));actualWarnings.decodeRisk(d);
const grouped=actualWarnings.regionalMapEvents(d.periods,d.grid,'snow',2171,'upcoming',d.generated,d.generated,d.generated+86400);
const cross=grouped.find(e=>e.start===1798747200&&e.end===1798790400);assert(cross);
assert.equal(cross.end-cross.start,12*3600);assert.equal(cross.regionalEventPhases.filter(p=>p.state==='upcoming').length,2);
assert.equal(cross.regionalEventPhases.filter(p=>p.state==='risk').length,3);
assert(cross.regionalEventPhases.every((p,i,a)=>i===0||p.start===a[i-1].end));
assert.equal(grouped.filter(p=>p.start<cross.end&&p.end>cross.start).length,1);
assert(grouped.some(p=>p.end<cross.start));assert.match(cross.summary,/gesamten Zeitraum noch nicht belastbar/);
console.log('PASS actual 12 h snow event over midnight: one card, two concrete and three risk phases; true gap remains separate; no unsupported event total');
