'use strict';
const fs=require('node:fs'),vm=require('node:vm'),z=require('node:zlib'),assert=require('node:assert/strict');
const W=require('../assets/national-warnings.js'),crypto=require('node:crypto'),rawFixture=fs.readFileSync(__dirname+'/fixtures/snow-event-20261230-risk-1-2.json.gz'),packet=JSON.parse(z.gunzipSync(rawFixture)),point=[7.8,50.58],snapshot='efac1a5486237c1d1dd8a42668be71f2eb65692a',t=packet.generated;
assert.equal(crypto.createHash('sha256').update(rawFixture).digest('hex'),'9e5846582747ecaba92721b34e86ca15f31fd7331dbaa999ccb023449eab8a7c');
const elements=new Map(),el=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',classList:{contains:()=>false},querySelector:el,querySelectorAll:()=>[],addEventListener(){},setAttribute(){},getBoundingClientRect:()=>({width:390,height:420,left:0,top:0}),style:{setProperty(){}}});return elements.get(id)};
const date=class extends Date{static now(){return t*1000;}};
const mobile=vm.createContext({document:{getElementById:el,documentElement:{dataset:{theme:'light'}}},setInterval(){},setTimeout,clearTimeout,console,Date:date,AbortController,atob,TextDecoder,WEATHER_APP_CONTEXT:{refreshHomeWarnings(){}},fetch:async(url)=>{if(url.includes('publication.json'))return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify({schema:1,snapshot,generated:t})).buffer};if(url.includes('/details/risk-1-2.json.gz'))return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(packet)).buffer};return {ok:false,status:404};}});
vm.runInContext(fs.readFileSync(__dirname+'/../assets/national-warnings.js','utf8'),mobile);
const app=fs.readFileSync(__dirname+'/../assets/app.js','utf8'),section=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a))),C={};vm.createContext(C);vm.runInContext(section('const localWarningKinds=','function localWarningEvents('),C);
const plain=x=>JSON.parse(JSON.stringify(x));
(async()=>{
 const w=mobile.WeatherWarningSystem;await w.refreshPoint(point);
 const raw=w.pointWarnings(point,t*1000);assert(raw&&Array.isArray(raw.eventRiskPhases));assert.equal(Object.keys(raw).includes('eventRiskPhases'),false);assert(raw.every(x=>x.kind!=='snow'||x.state!=='risk'));const direct=raw.filter(x=>x.kind==='snow'),risk=raw.eventRiskPhases.filter(x=>x.kind==='snow');assert(risk.length>0);assert(risk.every(x=>x.state==='risk'&&x.sourceSnapshot===snapshot));assert(raw.some(x=>x.sourceSnapshot===snapshot));
 W.decodeRisk(packet);const n=W.cellsForPoint(packet.grid,point),map=W.regionalMapEvents(packet.periods,packet.grid,'snow',n,'upcoming',t,t,packet.periods.at(-1).end);
 const result=C.buildLocalWarningEventLedger([...direct,...risk],t*1000,point).events;
 assert.equal(result.length,map.length);
 for(const e of map){const q=result.find(x=>x.start===e.start*1000&&x.end===e.end*1000);assert(q);const phases=e.regionalEventPhases||e.severityPhases.map(p=>({...p,state:e.phaseStage}));assert.deepEqual(plain(q.phases.map(p=>[p.start/1000,p.end/1000,p.state,p.level])),phases.map(p=>[p.start,p.end,p.state==='risk'?'risk':'forecast',p.level]));}
 console.log('PASS actual immutable point API—not manually assembled. Raw snow warnings:',direct.length,'regional risk context:',risk.length,'whole events map/home:',map.length);
 // Negative control: local risk bridging a real gap cannot join separate events.
 const local={kind:'snow',type:'Schneefall',start:result[0].start,end:result.at(-1).end,level:1,state:'risk',models:['IFS']};
 const ambiguous=C.buildLocalWarningEventLedger([...direct,...risk,local],t*1000,point).events;
 assert(!ambiguous.some(x=>x.state!=='risk'&&x.start===result[0].start&&x.end===result.at(-1).end));
 for(const e of result){const a=ambiguous.find(x=>x.state!=='risk'&&x.start===e.start&&x.end===e.end);assert(a);assert.deepEqual(plain(a.phases.map(p=>[p.start,p.end,p.state,p.level])),plain(e.phases.map(p=>[p.start,p.end,p.state,p.level])));}
 console.log('PASS local risk cannot bridge the separated concrete events, and exact regional risk phases stay within their own event');
})().catch(e=>{console.error(e);process.exitCode=1;});
