'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),zlib=require('node:zlib'),path=require('node:path');
const src=fs.readFileSync('assets/app.js','utf8'),H=3600000,part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const start=1798326000000,end=start+6*H,now=start+16*H;
function run({point=[5.59,49.68],archive={},amounts=[1,2,1,1,2,1],storage={},gap=false,stationRows=[]}={}){
 const ctx=vm.createContext({Date,Math,Number,HOUR_MS:H,Map,Set,pointKey:p=>p.join(','),localStorage:{getItem:k=>storage[k]||null,setItem:(k,v)=>storage[k]=v},isNightAt:()=>false,cloudWeather:()=>({icon:'06_bedeckt',condition:'Bedeckt'}),satelliteFrames:{cachedWithin:()=>[]},
  historicalPhaseAt:(_p,a,e)=>archive[e]||null,WeatherObservation:{get radar(){return gap?null:{generated:now/1000-60}},observedIntervals(_p,a,b){return gap?[]:amounts.map((amount,i)=>({start:start+i*H,end:start+(i+1)*H,amount,source:'DWD RADOLAN RW'})).filter(r=>r.start>=a&&r.end<=b)},accumulation(_p,a,b){const rows=gap?[]:amounts.map((amount,i)=>({start:start+i*H,end:start+(i+1)*H,amount,source:'DWD RADOLAN RW'})).filter(r=>r.start>=a&&r.end<=b);return {complete:!gap,rows}},localHistoricalSurface(_p,_h,a,b){return stationRows.filter(r=>r.time>=a&&r.time<b)}}});
 vm.runInContext(part('function diagnoseLiquidPhase(','// Some hourly ICON packets')+part('function summaryPhase(','function displayPrecipPhase(')+part('function cachedHistoricalWeatherEvidence(','function localPrecipitationHour(')+part('function dominantSectionWeather(','function harmonizeLocalPeriod(')+part('function cachedCivilDayWindow(','// Only for the daily card.')+part('function dailySummaryWeather(','function dayCardRain('),ctx);
 const localHours=amounts.map((v,i)=>{const a=start+i*H,b=a+H,rain=gap?NaN:v;return {start:a,end:b,historical:true,rain,weather:ctx.historicalHourWeather(stationRows,rain,point,a,b),segments:gap?[]:[{start:a,end:b,amount:v,source:'DWD RADOLAN RW'}]};});
 const p={start,end,rain:gap?NaN:amounts.reduce((sum,v)=>sum+v,0),weather:ctx.dominantSectionWeather(localHours),localHours},day={start,end:start+24*H,periods:[p]};
 ctx.retainClosedRadarAmounts(day,point,now);
 return {p,day,storage,daily:ctx.dailySummaryWeather(day,now)};
}
const uniform={phase:3,wet:12,rate:1.2,peak:2.4,wetFraction:1,evidence:{total:120,rain:120,drizzle:0,wet:12,incompatible:false}};
const archive=Object.fromEntries(Array.from({length:6},(_,i)=>[start+(i+1)*H,uniform]));
const initial=run({archive});assert.equal(initial.p.rain,8);assert.ok(initial.p.weather.phase==='rain');
const reload=run({storage:initial.storage,gap:true});assert.equal(reload.p.rain,8);assert.equal(reload.p.weather.icon,initial.p.weather.icon);assert.equal(reload.daily.icon,initial.daily.icon);assert.deepEqual(reload.p.localHours.map(h=>h.rain),[1,2,1,1,2,1]);assert.ok(reload.p.localHours.every(h=>h.weather.phase==='rain'));
const freshUnknown=Object.fromEntries(Object.keys(archive).map(k=>[k,{phase:null,evidence:null,wetFraction:null}]));
const corrected=run({storage:initial.storage,archive:freshUnknown});assert.equal(corrected.p.weather.condition,'Niederschlag · Art nicht sicher bestimmbar','new actual archive unknown supersedes cached phase');
const unknownReload=run({storage:corrected.storage,gap:true});assert.equal(unknownReload.p.weather.condition,'Niederschlag · Art nicht sicher bestimmbar');
const unknownOnly=run({archive:{}});assert.equal(unknownOnly.p.weather.condition,'Niederschlag · Art nicht sicher bestimmbar');assert.equal(run({storage:unknownOnly.storage,gap:true}).p.weather.condition,'Niederschlag · Art nicht sicher bestimmbar');
const conflict=run({archive,stationRows:[{time:start+H+1000,values:{phase:7}}]});assert.equal(conflict.p.localHours[1].weather.condition,'Niederschlag · Art nicht sicher bestimmbar');assert.equal(run({storage:conflict.storage,gap:true}).p.localHours[1].weather.condition,'Niederschlag · Art nicht sicher bestimmbar');
assert.ok(Number.isNaN(run({storage:initial.storage,gap:true,point:[7,50]}).p.rain),'no cross-location recovery');
const legacy=JSON.parse(JSON.stringify(initial.storage));const key=Object.keys(legacy)[0],records=JSON.parse(legacy[key]);for(const r of Object.values(records))for(const p of r)delete p.hours;legacy[key]=JSON.stringify(records);
assert.equal(run({storage:legacy,gap:true}).p.weather.condition,'Wetter nicht vollständig erfasst','legacy water alone cannot invent a phase');
console.log('PASS synthetic 8 mm exact RW retention; forced reload; current contradictory/archive-unknown evidence; legacy water-only/no-location leakage');
// Compact exact original-source cell fixture, independently extracted below
// from archive commit 03af2133f2b7ef8606b1040f6045900b88132011 and the
// 27 Dec 15:41Z RADOLAN history (SHA256 547a03e119558e499f4bc8cd8cfb967cf2bb4bf816730d19ca872f3db7484a19).
const actualAmounts=[.4,0,0,0,0,7.6000000000000005],actualArchive={
 [start+H]:{phase:null,wetFraction:5/12,evidence:{total:33,rain:22,drizzle:9,wet:5,incompatible:false}},
 [end]:{phase:null,wetFraction:8/12,evidence:{total:103,rain:69,drizzle:34,wet:8,incompatible:false}}
};
const actual=run({amounts:actualAmounts,archive:actualArchive}),actualGap=run({amounts:actualAmounts,storage:actual.storage,gap:true});
assert.equal(actual.p.weather.condition,'Mäßiger Regen');assert.equal(actualGap.p.weather.condition,actual.p.weather.condition);assert.equal(actualGap.daily.icon,actual.daily.icon);
assert.equal(actualGap.p.rain,8);assert.deepEqual(actualGap.p.localHours.map(h=>h.rain),actualAmounts);
assert.equal(actualGap.p.localHours[0].weather.wetSupportFraction,5/12);assert.equal(actualGap.p.localHours[5].weather.wetSupportFraction,8/12);
console.log('PASS actual immutable-source cell fixture: 8 mm RW, classified RY fractions 31/33 and 103/103, 5/12 and 8/12 wet scans, exact restored phase');
if(process.argv[2]){
 const dir=process.argv[2],data=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,'radar-history.gz')))),obs=require('../assets/observations.js');
 const point=[5.59,49.68],amounts=data.intervals.filter(r=>r.start*1000>=start&&r.end*1000<=end).map(r=>obs.cellAmount(data,r,point));
 const decoded={};
 for(let i=0;i<6;i++){const t=start+(i+1)*H,doc=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,t/1000+'-1-2.json.gz'))));assert.equal(doc.end,t/1000);assert.equal(doc.start,(t-H)/1000);
  const g=doc.grid,n=Math.round((point[1]-g.south)/g.step)*g.nx+Math.round((point[0]-g.west)/g.step),size=g.nx*g.ny;
  const phase=Buffer.from(doc.phase,'base64')[n],wet=Buffer.from(doc.wet,'base64')[n],peak=Buffer.from(doc.peak,'base64').readInt16LE(n*2)*.12,rate=Buffer.from(doc.mean,'base64').readInt16LE(n*2)*.12;
  let evidence=null;
  if(doc.phaseEvidence){const b=zlib.gunzipSync(Buffer.from(doc.phaseEvidence,'base64')),total=b.readUInt16LE(n*2),r=b.readUInt16LE(2*size+n*2),d=b.readUInt16LE(4*size+n*2),flag=b[6*size+n];if([total,r,d].every(v=>v>=0&&v<65535)&&total>0&&[0,1].includes(flag)&&r+d<=total){if(phase===2||phase===3)evidence={total,rain:phase===3?total:0,drizzle:phase===2?total:0,wet,incompatible:false};else if(phase===255||phase>=4&&phase<=11)evidence={total,rain:r,drizzle:d,wet,incompatible:flag===1||phase!==255};}}
  const validWet=wet>=1&&wet<=12&&peak>0&&rate>0&&rate<=peak,uniform=phase>=2&&phase<=11&&validWet,complete=uniform||phase===255&&validWet&&evidence&&evidence.total>=wet&&evidence.total<=wet*(peak/.12)+1e-6;
  decoded[t]=uniform?{phase,wet,peak,rate,evidence,wetFraction:complete?wet/12:null}:{phase:null,evidence,wetFraction:complete?wet/12:null};
 }
 assert.equal(amounts.length,6);assert.ok(Math.abs(amounts.reduce((a,b)=>a+b,0)-8)<1e-8);
 const original=run({point,amounts,archive:decoded}),replay=run({point,amounts,storage:original.storage,gap:true});
 console.log('actual 27 Dec night at',point,'RW',amounts,'phase',original.p.localHours.map(h=>[h.weather.condition,h.weather.phaseRecord?.archive?.phase,h.weather.phaseEvidence]),'initial',original.p.weather.condition,'gap',replay.p.weather.condition);
 assert.ok(original.p.localHours.some(h=>h.rain>0&&h.weather.phase==='rain'),'actual source must establish rain in wet night');
 assert.equal(replay.p.weather.icon,original.p.weather.icon);assert.deepEqual(replay.p.localHours.map(h=>h.rain),amounts);assert.deepEqual(replay.p.localHours.map(h=>h.weather.condition),original.p.localHours.map(h=>h.weather.condition));assert.equal(replay.p.rain,original.p.rain);
 console.log('PASS actual immutable RW/Hymec wet-night source replay through forced independent reload');
}
