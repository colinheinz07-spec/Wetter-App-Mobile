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
const d={schema:1,product:'historical-radar-phase',start:(end-H)/1000,end:end/1000,grid:{west:6,south:49,step:.01,nx:200,ny:200},phaseEvidenceVersion:2,phaseEvidence:zlib.gzipSync(Buffer.concat([ry,rain,drizzle,flags])).toString('base64'),...Object.fromEntries(Object.entries({phase,wet,peak,mean}).map(([k,b])=>[k,b.toString('base64')]))};
let refresh;const refreshed=new Promise(r=>refresh=r);
const ctx=vm.createContext({Date,Math,Number,Map,atob,TextDecoder,Uint8Array,Response,Blob,DecompressionStream,AbortSignal,refreshPointUI:()=>refresh(),packedCell:(s,i)=>Buffer.from(s,'base64').readInt16LE(i*2),fetch:async url=>{requests.push(url);assert.ok(url.endsWith('/2-2.json.gz'));return new Response(zlib.gzipSync(Buffer.from(JSON.stringify(d))))},isNightAt:()=>false,cloudWeather:()=>({icon:'06_bedeckt',condition:'Bedeckt'}),satelliteFrames:{cachedWithin:()=>[]}});
vm.runInContext(src.slice(src.indexOf('function diagnoseLiquidPhase('),src.indexOf('// Some hourly ICON packets'))+src.slice(src.indexOf('const historicalPhasePackets='),src.indexOf('function localPrecipitationHour(')),ctx);
vm.runInContext(src.slice(src.indexOf('function dominantSectionWeather('),src.indexOf('function harmonizeLocalPeriod(')),ctx);
(async()=>{const weather=(lon,rows=[])=>{ctx.stationRows=rows;return vm.runInContext(`historicalHourWeather(stationRows,3,[${lon},50.56],${end-H},${end})`,ctx)};
 assert.equal(weather(7.84).condition,'Niederschlag · Art nicht sicher bestimmbar');await Promise.race([refreshed,new Promise((_,r)=>{const t=setTimeout(()=>r(Error('not refreshed')),2000);t.unref()})]);
 const a=weather(7.84),b=weather(7.85),c=weather(7.86);
 assert.equal(a.condition,'Leichter Regen');assert.match(a.source,/97 %.*Restphase offen/);
 assert.equal(b.condition,'Nieselregen');assert.match(b.source,/84 %.*Restphase offen/);
 assert.equal(c.condition,'Niederschlag · Art nicht sicher bestimmbar');assert.equal(c.phaseEvidence.total,33);
 assert.equal(weather(7.87).condition,'Niederschlag · Art nicht sicher bestimmbar');
 assert.equal(weather(7.88).condition,'Mäßiger Regen');
 assert.equal(weather(7.89).condition,'Niederschlag · Art nicht sicher bestimmbar');
 assert.equal(weather(7.90).condition,'Niederschlag · Art nicht sicher bestimmbar');
 const conflict=weather(7.91,[{time:end-H,values:{phase:7}}]);assert.equal(conflict.condition,'Schneefall');assert.equal(conflict.phaseEvidence.incompatible,true);
 assert.equal(requests.length,1);
 // The actual RW afternoon accumulations 1.7 + .4 + .3 = 2.4 mm
 // remain authoritative and are not overwritten by RY's 1.29 mm.
 const rows=[a,b,null,null,c,null].map((w,i)=>({start:end-(6-i)*H,end:end-(5-i)*H,historical:true,rain:[1.7,.4,0,0,.3,0][i],weather:w||{icon:'06_bedeckt',condition:'Bedeckt'}}));
 ctx.rows=rows;
 const section=vm.runInContext('dominantSectionWeather(rows)',ctx);
 assert.equal(section.condition,'Leichter Regen');assert.match(section.source,/82 %.*Restphase offen/);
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
 const old={...d};for(const k of ['phaseEvidenceVersion','phaseEvidence'])delete old[k];
 const upgradeCtx=vm.createContext({Date:FakeDate,Math,Number,Map,atob,TextDecoder,Uint8Array,Response,Blob,DecompressionStream,AbortSignal,refreshPointUI:()=>wake?.(),packedCell:(s,i)=>Buffer.from(s,'base64').readInt16LE(i*2),fetch:async()=>new Response(zlib.gzipSync(Buffer.from(JSON.stringify(++checks===1?old:d)))),isNightAt:()=>false,cloudWeather:()=>({icon:'06_bedeckt',condition:'Bedeckt'}),satelliteFrames:{cachedWithin:()=>[]}});
 vm.runInContext(src.slice(src.indexOf('function diagnoseLiquidPhase('),src.indexOf('// Some hourly ICON packets'))+src.slice(src.indexOf('const historicalPhasePackets='),src.indexOf('function localPrecipitationHour(')),upgradeCtx);
 const readUpgrade=()=>vm.runInContext(`historicalHourWeather([],1.7,[7.84,50.56],${end-H},${end})`,upgradeCtx);
 let changed=new Promise(r=>wake=r);assert.equal(readUpgrade().condition,'Niederschlag · Art nicht sicher bestimmbar');await changed;
 assert.equal(readUpgrade().condition,'Niederschlag · Art nicht sicher bestimmbar');assert.equal(checks,1);
 fakeNow+=6*60000;changed=new Promise(r=>wake=r);assert.equal(readUpgrade().condition,'Niederschlag · Art nicht sicher bestimmbar');await changed;
 assert.equal(readUpgrade().condition,'Leichter Regen');assert.equal(checks,2);
 fakeNow+=6*60000;assert.equal(readUpgrade().condition,'Leichter Regen');assert.equal(checks,2);
 console.log('PASS actual phase replay: 83/13/33 cmm original RY, 82% liquid across 2.4mm RW afternoon, no mass replacement, conflict/unknown/legacy controls');
})().catch(e=>{console.error(e);process.exitCode=1;});

// Original immutable archive: f0927ff29dc091c4a1adb81c54cd2a29de004398,
// four actual completed hours 26 Dec 2026 01/02/07/09 UTC. RW water from
// the existing independently pinned observed-history fixture (18:00 UTC).
(async()=>{
 const path=require('node:path'),obs=require('../assets/observations.js');
 const radar=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/radar-history-dry-snow-20261226.json.gz'))));
 const files=['1798246800-5-1','1798250400-5-1','1798268400-5-2','1798275600-5-2'];
 const exactNow=1798309860000;class RealDate extends Date{static now(){return exactNow;}}
 const fixtureByUrl=new Map(),fixtureDocs=[];
 for(const name of files){const buf=fs.readFileSync(path.join(__dirname,'fixtures/wet-duration-20261226',name+'.json.gz')),d=JSON.parse(zlib.gunzipSync(buf)),[t,x,y]=name.split('-');assert.equal(d.end,+t);fixtureByUrl.set('/'+t+'/'+x+'-'+y+'.json.gz',buf);fixtureDocs.push(d);}
 let wake;const box=vm.createContext({Date:RealDate,Math,Number,Map,Set,HOUR_MS:H,atob,TextDecoder,Uint8Array,Response,Blob,DecompressionStream,AbortSignal,refreshPointUI:()=>wake?.(),packedCell:(s,i)=>Buffer.from(s,'base64').readInt16LE(i*2),fetch:async url=>{const key=[...fixtureByUrl.keys()].find(k=>url.endsWith(k));assert.ok(key);return new Response(fixtureByUrl.get(key));},isNightAt:()=>false,cloudWeather:()=>({icon:'06_bedeckt',condition:'Bedeckt'}),satelliteFrames:{cachedWithin:()=>[]},astronomicalSymbolDaylight:()=>0,observedSunshineForProduct:()=>null,frameVal:()=>NaN});
 const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
 vm.runInContext(part('function diagnoseLiquidPhase(','// Some hourly ICON packets')+part('const historicalPhasePackets=','function localPrecipitationHour(')+part('function weatherSymbolEvidence(','function currentWeatherSymbolEvidence(')+part('function dominantSectionWeather(','function harmonizeLocalPeriod(')+part('function localHourWetHours(','function periodPrecipChance('),box);
 let positive=0,unknown=0,dryControl=0,oneScan=0;
 for(const d of fixtureDocs){const g=d.grid,w=Buffer.from(d.wet,'base64'),p=Buffer.from(d.phase,'base64'),e=zlib.gunzipSync(Buffer.from(d.phaseEvidence,'base64')),start=d.start*1000,end=d.end*1000,raw=radar.intervals.find(r=>r.product==='RW'&&r.end===d.end);assert.ok(raw);
  const ready=new Promise(r=>wake=r);box.historicalPhaseAt([g.west+.5,g.south+.5],start,end);await ready;
  for(let i=0;i<w.length;i++){
   if(!(w[i]>0&&w[i]<12&&(p[i]>=2&&p[i]<=11||[0,1].includes(e[6*w.length+i])&&e.readUInt16LE(i*2)<65535)))continue;
   const point=[g.west+(i%g.nx)*g.step,g.south+Math.floor(i/g.nx)*g.step],rainAmount=obs.cellAmount(radar,raw,point);
   if(rainAmount===0){dryControl++;continue;}if(!(rainAmount>0))continue;
   const weather=box.historicalHourWeather([],rainAmount,point,start,end),h={start,end,historical:true,rain:rainAmount,weather,cloud:100,segments:[{start,end,amount:rainAmount,source:'DWD RADOLAN RW'}]},period={start,end,rain:rainAmount,hasHistory:true,localHours:[h]};
   assert.equal(weather.wetSupportFraction,w[i]/12);assert.ok(Math.abs(box.periodWetHours(period)-w[i]/12)<1e-9);assert.ok(Math.abs(box.weatherSymbolEvidence(h,point,exactNow).eventFraction-w[i]/12)<1e-9);assert.equal(box.weatherSymbolEvidence(h,point,exactNow).amount,rainAmount,'RW water is unchanged');
   if(p[i]===255)unknown++;if(w[i]===1)oneScan++;positive++;
  }
 }
 assert.equal(positive,524);assert.equal(unknown,26);assert.ok(dryControl>0&&oneScan>0);
 // Actual Wasserburg a.Inn night: RW 0.1mm in one hour, seven of
 // twelve co-located RY scans wet; other five hourly RW totals exactly 0.
 const place=[12.2323,48.0609],nightStart=Date.parse('2026-12-25T23:00:00Z'),nightEnd=nightStart+6*H;
 const hours=radar.intervals.filter(r=>r.start*1000>=nightStart&&r.end*1000<=nightEnd).map(r=>{const start=r.start*1000,end=r.end*1000,rain=obs.cellAmount(radar,r,place);return {start,end,rain,historical:true,cloud:100,weather:box.historicalHourWeather([],rain,place,start,end),segments:[{start,end,amount:rain,source:'DWD RADOLAN RW'}]};});
 assert.equal(hours.length,6);assert.deepEqual(hours.map(h=>h.rain),[0,0,.1,0,0,0]);
 const night={start:nightStart,end:nightEnd,rain:.1,hasHistory:true,localHours:hours};assert.match(box.dominantSectionWeather(hours).condition,/Nieselregen/);assert.equal(box.periodWetHours(night),7/12);assert.ok(Math.abs(box.weatherSymbolEvidence(night,place,exactNow).eventFraction-7/72)<1e-9);assert.equal(box.weatherSymbolEvidence(night,place,exactNow).amount,.1);
 const unverified=hours.map(h=>h.rain>0?{...h,weather:{icon:'69_niederschlag_unbestimmt',condition:'Niederschlag · Art nicht sicher bestimmbar',phaseUnavailable:true}}:h);assert.equal(box.dominantSectionWeather(unverified).condition,'Bedeckt');assert.ok(Number.isNaN(box.periodWetHours({...night,localHours:unverified})));
 const start=exactNow,end=start+H,segments=Array.from({length:12},(_,i)=>({start:start+i*300000,end:start+(i+1)*300000,amount:i===0?.01:0,source:'DWD RADOLAN RY'})),h={start,end,rain:.01,historical:true,segments};
 assert.ok(Math.abs(box.localHourWetHours(h)-1/12)<1e-9,'0.01 mm / 5 min = 0.12 mm/h, not a dry hour');assert.equal(box.wetDurationText(1/12),'5 Min.');assert.equal(box.wetDurationText(13/12),'1 h 5 Min.');
 assert.ok(Math.abs(box.localHourWetHours({...h,historical:false,segments:segments.map(r=>({...r,source:'DWD RV'}))})-1/12)<1e-9);
 assert.ok(Number.isNaN(box.localHourWetHours({...h,segments:segments.slice(1)})),'no duration over missing scan');
 assert.ok(Number.isNaN(box.localHourWetHours({...h,rain:.2,segments:[{start,end,amount:.2,source:'DWD RADOLAN RW'}]})),'RW positive amount alone is not 60 wet minutes');
 assert.equal(box.periodWetHours({start,end,rain:0,elapsedSection:true,closedRadarWaterComplete:true}),0);
 console.log('PASS actual '+positive+' wet RW cells / 4 complete RY hours, '+unknown+' phase-unknown but complete rate cells, '+oneScan+' one-scan wet cases; amount conserved, incomplete and dry controls');
})().catch(e=>{console.error(e);process.exitCode=1;});
