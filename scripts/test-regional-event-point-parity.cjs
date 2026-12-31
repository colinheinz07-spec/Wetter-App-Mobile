'use strict';
const fs=require('node:fs'),vm=require('node:vm'),z=require('node:zlib'),assert=require('node:assert/strict');
const W=require('../assets/national-warnings.js');require('../assets/basemap.js');require('../assets/geography.js');
require("./test-local-warning-status.cjs");
const geo=W.mapGeometry(globalThis.WEATHER_BASEMAP,globalThis.WEATHER_EXTRA_GEO),german=p=>geo.rings.some((r,i)=>{const b=geo.boxes[i];return p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]&&W.pointInRingIndexed(...p,r)});
const fixture=fs.readFileSync(__dirname+'/fixtures/warning-event-20261230-risk-1-0.json.gz');
assert.equal(require('node:crypto').createHash('sha256').update(fixture).digest('hex'),'57d9f8c8f46410cb3758411a9d0affe623da119d761451214af8811da64c1f15');
const packets={'1-0':JSON.parse(z.gunzipSync(fixture))},t=packets['1-0'].generated,snapshot='4cb23d6e6d130e6a8d48791a12a5c9b77c0f85b2',ptr={schema:1,snapshot,generated:t};
assert.equal(t,1798673190);
const elements=new Map(),el=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',classList:{contains:()=>false},querySelector:el,querySelectorAll:()=>[],addEventListener(){},setAttribute(){},getBoundingClientRect:()=>({width:390,height:420,left:0,top:0}),style:{setProperty(){}}});return elements.get(id)};
const date=class extends Date{static now(){return t*1000;}};
const make=()=>{const mobile=vm.createContext({document:{getElementById:el,documentElement:{dataset:{theme:'light'}}},setInterval(){},setTimeout,clearTimeout,console,Date:date,AbortController,atob,TextDecoder,WEATHER_APP_CONTEXT:{refreshHomeWarnings(){}},fetch:async(url)=>{if(url.includes('publication.json'))return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(ptr)).buffer};const x=/\/details\/risk-(\d+-\d+)\.json\.gz/.exec(url)?.[1];if(x&&packets[x])return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(packets[x])).buffer};return {ok:false,status:404};}});
vm.runInContext(fs.readFileSync(__dirname+'/../assets/national-warnings.js','utf8'),mobile);return mobile.WeatherWarningSystem;};
const app=fs.readFileSync(__dirname+'/../assets/app.js','utf8'),section=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a))),C={WEATHER_APP_CONTEXT:{},WeatherWarningSystem:W,durationRainWitnessLine:()=>null};vm.createContext(C);vm.runInContext(section('const localWarningKinds=','function localWarningEvents(')+section('function eventQuantityLine(','function warningLine('),C);
const plain=x=>JSON.parse(JSON.stringify(x));
(async()=>{
 let comparisons=0,neg=0,context=0,mixed=0;const picks=[{f:'risk-1-0.json.gz',k:'wind',point:[7.94,47.56]},{f:'risk-1-0.json.gz',k:'frost',point:[8.02,47.64]},{f:'risk-1-0.json.gz',k:'ice',point:[8.02,47.64]}];
 for(const x of picks){
  const point=x.point;assert(german(point));const w=make();await w.refreshPoint(point);
  const raw=w.pointWarnings(point,t*1000);assert(raw&&Array.isArray(raw.eventRiskPhases));assert.equal(Object.keys(raw).includes('eventRiskPhases'),false);
  assert(raw.every(x=>x.kind==='durationrain'||x.state!=='risk'));
  const direct=raw.filter(v=>v.kind===x.k),risk=raw.eventRiskPhases.filter(v=>v.kind===x.k);
  assert(risk.length>0);assert(risk.every(x=>x.state==='risk'&&x.sourceSnapshot===snapshot&&x.regionalEventContext===true));context+=risk.length;
  const d=plain(packets[x.f.slice(5,-8)]);W.decodeRisk(d);const n=W.cellsForPoint(d.grid,point),map=[...W.regionalMapEvents(d.periods,d.grid,x.k,n,'active',t,t,d.periods.at(-1).end),...W.regionalMapEvents(d.periods,d.grid,x.k,n,'upcoming',t,t,d.periods.at(-1).end)];const unique=[...new Map(map.map(e=>[e.start+'/'+e.end,e])).values()];
  const result=C.buildLocalWarningEventLedger([...direct,...risk],t*1000,point).events;
  assert.equal(result.length,unique.length,'point vs map count '+x.f+' '+x.k);
  for(const e of unique){const q=result.find(v=>v.start===e.start*1000&&v.end===e.end*1000);assert(q,'point vs map boundaries '+x.f+' '+x.k);const phases=e.regionalEventPhases||e.severityPhases.map(p=>({...p,state:e.phaseStage}));const compact=[];for(const p of phases){const state=p.state==='risk'?'risk':'forecast',prev=compact.at(-1);if(prev&&prev[1]===p.start&&prev[2]===state&&prev[3]===p.level)prev[1]=p.end;else compact.push([p.start,p.end,state,p.level]);}
  assert.deepEqual(plain(q.phases.map(p=>[p.start/1000,p.end/1000,p.state,p.level])),compact);comparisons++;if(q.state==='mixed')mixed++;
  if(x.k==='wind'&&q.state==='mixed'&&e.regionalEventPhases){
   const line=C.eventQuantityLine(q);assert.equal(line,e.summary);
   const maxWarn=Math.round(Math.max(...e.sourcePhases.filter(r=>r.phaseStage!=='risk').map(r=>r.stats.hi))),maxRisk=Math.round(Math.max(...e.sourcePhases.filter(r=>r.phaseStage==='risk').map(r=>r.stats.hi)));
   assert(line.includes('In den Warnphasen bis '+maxWarn+' km/h erwartet; in den Risikophasen bis '+maxRisk+' km/h möglich'));
   if(e.start===1798704000){assert.equal(maxWarn,55);assert.equal(maxRisk,56);}
   console.log('PASS actual wind maximum across all five source phases',line);
  }}
  // Local broader risk cannot unite genuinely separate regional groups.
  if(result.length>1){const first=Math.min(...result.map(e=>e.start)),last=Math.max(...result.map(e=>e.end)),local={kind:x.k,type:result[0].type,start:first,end:last,level:1,state:'risk',models:['IFS']};const out=C.buildLocalWarningEventLedger([...direct,...risk,local],t*1000,point).events;assert(!out.some(e=>e.state!=='risk'&&e.start===first&&e.end===last));neg++;}
  console.log('PASS',x.k,point,'legacy concrete',direct.length,'risk context',risk.length,'whole events',result.length);
 }
 assert.equal(W.regionalWindEventSummary([{start:0,end:1,state:'forecast',maximum:66.7},{start:1,end:2,state:'risk',maximum:67.1}],0,2),'Im Ereigniszeitraum modellierte Böen bis 67 km/h. In den Warnphasen bis 67 km/h erwartet; in den Risikophasen bis 67 km/h möglich.');
 assert.equal(W.regionalWindEventSummary([{start:0,end:1,state:'forecast',maximum:67},{start:2,end:3,state:'risk',maximum:90}],0,3),null);
 // Actual 12 h ICON-EU source episode includes one complete 0 mm hour
 // bounded by 0.3 and 0.5 mm. This is a risk, not a confirmed warning:
 // the liquid component is only an upper bound. Never split the risk
 // because of the brief dry slot or claim its shorter card is the 12 h basis.
 const dry=plain(packets['1-0']);W.decodeRisk(dry);const dn=2172,gapStart=1798700400,gapEnd=1798704000;
 const hours=W.pointPeriods(dry.periods,'durationrain',dn),gi=hours.findIndex(h=>h.start===gapStart&&h.end===gapEnd);
 assert(gi>0&&gi<hours.length-1);const adjacent=hours.slice(gi-1,gi+2).map(h=>({code:h.decoded.durationrain[dn],stats:W.areaStats(h,dry.grid,'durationrain',dn,'risk')}));
 assert(adjacent.every(q=>q.code===1&&q.stats.known===1));assert.deepEqual(adjacent.map(q=>q.stats.lo),[0.3,0,0.5]);
 const basis=adjacent[1].stats.rainBasis;assert.equal(basis.eventEnd-basis.eventStart,43200);assert.equal(basis.eventAmount,21.2);assert.equal(basis.ambiguous,true);
 assert(adjacent.every(q=>JSON.stringify(q.stats.rainBasis)===JSON.stringify(basis)));
 const riskCards=W.regionalDurationMapEvents(dry.periods,dry.grid,dn,'risk',t,t,t+86400,dry.models);
 const joined=riskCards.filter(e=>e.start<gapStart&&e.end>gapEnd&&e.riskIntervals?.some(q=>q.start===gapStart&&q.end===gapEnd));
 assert.equal(joined.length,1);assert.equal(joined[0].minimumDurationProven,true);
 assert(!W.regionalDurationMapEvents(dry.periods,dry.grid,dn,'upcoming',t,t,t+86400,dry.models).some(e=>e.start<gapEnd&&e.end>gapStart));
 console.log('PASS actual one-hour 0 mm source gap remains one Dauerregen risk, 12 h upper-bound 21.2 mm, no concrete warning');
 console.log('TOTAL',comparisons,'exact map/home groups',mixed,'mixed','risk context',context,'no bridging controls',neg);
})().catch(e=>{console.error(e);process.exitCode=1;});
