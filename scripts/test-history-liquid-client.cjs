'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),zlib=require('node:zlib');
const src=fs.readFileSync('assets/app.js','utf8'),H=3600000,end=Math.floor(Date.now()/H)*H,requests=[];
const N=40000,n=156*200+184,phase=Buffer.alloc(N),wet=Buffer.alloc(N),peak=Buffer.alloc(N*2),mean=Buffer.alloc(N*2),ry=Buffer.alloc(N*2),rain=Buffer.alloc(N*2),drizzle=Buffer.alloc(N*2),flags=Buffer.alloc(N);
for(const [i,p,w,pk,m,t,r,d,f] of [
 [n,255,12,11,7,83,61,20,0], // actual 11–12 UTC Freilingen
 [n+1,255,3,8,4,13,3,8,0], // actual 12–13
 [n+2,255,4,11,8,33,14,0,0], // actual 15–16
 [n+3,255,12,11,7,83,61,20,1], // conflicting observed phase
 [n+4,3,12,13,10,120,0,0,0], // exact legacy rain
 [n+5,255,12,11,7,65535,65535,65535,2], // missing
 [n+6,255,12,11,7,5,7,0,0], // malformed mass
 [n+7,255,12,11,7,83,61,20,0] // contradictory station snow report
]){phase[i]=p;wet[i]=w;peak.writeUInt16LE(pk,i*2);mean.writeUInt16LE(m,i*2);ry.writeUInt16LE(t,i*2);rain.writeUInt16LE(r,i*2);drizzle.writeUInt16LE(d,i*2);flags[i]=f}
const d={schema:1,product:'historical-radar-phase',start:(end-H)/1000,end:end/1000,grid:{west:6,south:49,step:.01,nx:200,ny:200},phaseEvidenceVersion:1,...Object.fromEntries(Object.entries({phase,wet,peak,mean,ryAmount:ry,rainAmount:rain,drizzleAmount:drizzle,phaseFlags:flags}).map(([k,b])=>[k,b.toString('base64')]))};
let refresh;const refreshed=new Promise(r=>refresh=r);
const ctx=vm.createContext({Date,Math,Number,Map,atob,TextDecoder,Uint8Array,Response,Blob,DecompressionStream,AbortSignal,refreshPointUI:()=>refresh(),packedCell:(s,i)=>Buffer.from(s,'base64').readInt16LE(i*2),fetch:async url=>{requests.push(url);assert.ok(url.endsWith('/2-2.json.gz'));return new Response(zlib.gzipSync(Buffer.from(JSON.stringify(d))))},isNightAt:()=>false,cloudWeather:()=>({icon:'06_bedeckt',condition:'Bedeckt'}),satelliteFrames:{cachedWithin:()=>[]}});
vm.runInContext(src.slice(src.indexOf('const historicalPhasePackets='),src.indexOf('function localPrecipitationHour(')),ctx);
vm.runInContext(src.slice(src.indexOf('function dominantSectionWeather('),src.indexOf('function harmonizeLocalPeriod(')),ctx);
(async()=>{const weather=(lon,rows=[])=>{ctx.stationRows=rows;return vm.runInContext(`historicalHourWeather(stationRows,3,[${lon},50.56],${end-H},${end})`,ctx)};
 assert.equal(weather(7.84).condition,'Niederschlag · Art nicht bestätigt');await Promise.race([refreshed,new Promise((_,r)=>{const t=setTimeout(()=>r(Error('not refreshed')),2000);t.unref()})]);
 const a=weather(7.84),b=weather(7.85),c=weather(7.86);
 assert.equal(a.condition,'Überwiegend leichter Regen');assert.match(a.source,/97 %.*Restphase offen/);
 assert.equal(b.condition,'Überwiegend Nieselregen');assert.match(b.source,/84 %.*Restphase offen/);
 assert.equal(c.condition,'Niederschlag · Art nicht bestätigt');assert.equal(c.phaseEvidence.total,33);
 assert.equal(weather(7.87).condition,'Niederschlag · Art nicht bestätigt');
 assert.equal(weather(7.88).condition,'Mäßiger Regen');
 assert.equal(weather(7.89).condition,'Niederschlag · Art nicht bestätigt');
 assert.equal(weather(7.90).condition,'Niederschlag · Art nicht bestätigt');
 const conflict=weather(7.91,[{time:end-H,values:{phase:7}}]);assert.equal(conflict.condition,'Schneefall');assert.equal(conflict.phaseEvidence.incompatible,true);
 assert.equal(requests.length,1);
 // The actual RW afternoon accumulations 1.7 + .4 + .3 = 2.4 mm
 // remain authoritative and are not overwritten by RY's 1.29 mm.
 const rows=[a,b,null,null,c,null].map((w,i)=>({start:end-(6-i)*H,end:end-(5-i)*H,historical:true,rain:[1.7,.4,0,0,.3,0][i],weather:w||{icon:'06_bedeckt',condition:'Bedeckt'}}));
 ctx.rows=rows;
 const section=vm.runInContext('dominantSectionWeather(rows)',ctx);
 assert.equal(section.condition,'Überwiegend leichter Regen');assert.match(section.source,/82 %.*Restphase offen/);
 assert.equal(rows.reduce((s,r)=>s+r.rain,0),2.4);
 // No inferred liquid when a true nonliquid phase, uncovered wet hour,
 // or uncompleted forecast is part of the interval.
 for(const bad of [{...rows[4],weather:conflict},{...rows[4],weather:{icon:'69_niederschlag_unbestimmt'}},{...rows[4],historical:false}]){
  ctx.bad=[rows[0],rows[1],rows[2],rows[3],bad,rows[5]];
  assert.equal(vm.runInContext('historicalSectionLiquid(bad)',ctx),null);
 }
 // A legacy archive tile fetched before backfill is revalidated only
 // after five minutes, not looped on every UI redraw.
 let fakeNow=Date.now(),checks=0,wake;
 class FakeDate extends Date{static now(){return fakeNow}}
 const old={...d};for(const k of ['phaseEvidenceVersion','ryAmount','rainAmount','drizzleAmount','phaseFlags'])delete old[k];
 const upgradeCtx=vm.createContext({Date:FakeDate,Math,Number,Map,atob,TextDecoder,Uint8Array,Response,Blob,DecompressionStream,AbortSignal,refreshPointUI:()=>wake?.(),packedCell:(s,i)=>Buffer.from(s,'base64').readInt16LE(i*2),fetch:async()=>new Response(zlib.gzipSync(Buffer.from(JSON.stringify(++checks===1?old:d)))),isNightAt:()=>false,cloudWeather:()=>({icon:'06_bedeckt',condition:'Bedeckt'}),satelliteFrames:{cachedWithin:()=>[]}});
 vm.runInContext(src.slice(src.indexOf('const historicalPhasePackets='),src.indexOf('function localPrecipitationHour(')),upgradeCtx);
 const readUpgrade=()=>vm.runInContext(`historicalHourWeather([],1.7,[7.84,50.56],${end-H},${end})`,upgradeCtx);
 let changed=new Promise(r=>wake=r);assert.equal(readUpgrade().condition,'Niederschlag · Art nicht bestätigt');await changed;
 assert.equal(readUpgrade().condition,'Niederschlag · Art nicht bestätigt');assert.equal(checks,1);
 fakeNow+=6*60000;changed=new Promise(r=>wake=r);assert.equal(readUpgrade().condition,'Niederschlag · Art nicht bestätigt');await changed;
 assert.equal(readUpgrade().condition,'Überwiegend leichter Regen');assert.equal(checks,2);
 fakeNow+=6*60000;assert.equal(readUpgrade().condition,'Überwiegend leichter Regen');assert.equal(checks,2);
 console.log('PASS actual phase replay: 83/13/33 cmm original RY, 82% liquid across 2.4mm RW afternoon, no mass replacement, conflict/unknown/legacy controls');
})().catch(e=>{console.error(e);process.exitCode=1;});
