const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.argv[2]||'assets/app.js','utf8'),fixture=JSON.parse(fs.readFileSync(process.argv[3]||'scripts/fixtures/current-day-snow-partial-20270101.json','utf8'));
const slice=(a,b)=>{const start=source.indexOf(a),end=source.indexOf(b,start);assert.ok(start>=0&&end>start);return source.slice(start,end)};
const H=3600000,base=Date.parse('2027-01-01T00:00:00+01:00'),hour=h=>base+h*H;
const ctx={HOUR_MS:H,localFormat:(v,d)=>new Intl.NumberFormat('de-DE',{maximumFractionDigits:d??2}).format(v),localTime:(t,opts)=>new Intl.DateTimeFormat('de-DE',{...opts,timeZone:'Europe/Berlin'}).format(t),newSnowInterval:()=>{throw Error('must not reuse superseded model water')},boundedD2SnowPacking:()=>NaN};
vm.createContext(ctx);vm.runInContext(slice('function sumFreshSnow(', 'function forecastPrecipText(')+slice('function forecastSnowCardAmount(', 'function forecastPeriod('),ctx);
const {forecastSnowCoverage:coverage,snowfallRangeText:show,periodNewSnowBounds:bounds,snowfallCoverageDetail:details}=ctx;
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const interval=(a,b,extra={})=>({start:hour(a),end:hour(b),...extra});
const dry=(a,b)=>interval(a,b,{historical:true,rain:0,segments:[{start:hour(a),end:hour(b),source:'DWD RADOLAN RW',amount:0}]});
const missing=(a,b,extra={})=>interval(a,b,{snowAmountUnknown:true,...extra});
const fromActual=(h)=>{const r=fixture.rows.find(x=>x.localHourEnd===h+1);assert.ok(r);return interval(h,h+1,{newSnow:r.appCm,rain:r.rain})};
// Actual source D2 09 UTC; replay the independent current-hour/RV gap seen
// on Colin's screenshot and 13:03 browser. Source values are the raw packed
// model-water endpoints, not the rounded card amounts. The exact client
// RV replacement amounts are not reconstructed here.
const relevant=[15,16,17].map(fromActual),eveningHours=[18,19,20,21,22,23].map(fromActual);
const afternoon=interval(12,18,{hasHistory:true,radarUsed:true,localHours:[dry(12,13),missing(13,14,{radarUsed:true}),missing(14,15,{radarUsed:true}),...relevant]});
const evening=interval(18,24,{localHours:eveningHours});
const alreadyDry=[dry(0,6),dry(6,12)],day=interval(0,24,{periods:[...alreadyDry,afternoon,evening]});
const a=coverage(afternoon),d=coverage(day);assert.ok(a&&d,'mixed parent must not discard all good hours');
const afternoonKnown=relevant.reduce((s,r)=>s+r.newSnow,0),eveningKnown=eveningHours.reduce((s,r)=>s+r.newSnow,0);approx(a.known,afternoonKnown);approx(d.known,afternoonKnown+eveningKnown);assert.equal(a.covered,4*H);assert.equal(d.covered,22*H);
assert.equal(a.gaps.length,1);assert.equal(a.gaps[0].start,hour(13));assert.equal(a.gaps[0].end,hour(15));assert.equal(d.gaps.length,1);assert.equal(bounds(afternoon),null);assert.equal(bounds(day),null);assert.equal(show(afternoon),'2–5 cm · Teilmenge');assert.equal(show(day),'5–10 cm · Teilmenge');assert.ok(details(day)[0][1].includes('13:00')&&details(day)[0][1].includes('15:00'));
const rendered=ctx.forecastPrecipAmounts({...day,rain:22,weather:{icon:'20_schnee_1'}},{withSnow:true});assert.ok(rendered.includes('Gesamt: 20–50 mm')&&rendered.includes('Neuschnee: 5–10 cm · Teilmenge'));const afternoonRendered=ctx.forecastPrecipAmounts({...afternoon,rain:12,weather:{icon:'20_schnee_1'}},{withSnow:true});assert.ok(afternoonRendered.includes('Neuschnee: 2–5 cm · Teilmenge'));
// No partial model reused in radar-replaced wet interval. A legacy model
// interval must never be treated as proof when RV replaces that water.
const wetRadar=interval(13,14,{radarUsed:true,rain:3,nativeIntervals:[{start:hour(13),end:hour(14)}]});assert.equal(coverage(wetRadar).covered,0);
const dryRadar=interval(13,14,{radarUsed:true,newSnow:0,rain:0});assert.equal(coverage(dryRadar).covered,H);assert.equal(coverage(dryRadar).known,0);
const absentPast=interval(0,6,{historical:true,rain:0});assert.equal(coverage(absentPast).covered,0);const incompletePast=interval(0,6,{historical:true,rain:0,segments:[{start:hour(0),end:hour(1),source:'DWD RADOLAN RW',amount:0}]});assert.equal(coverage(incompletePast).covered,0);
const observedWet=interval(0,6,{historical:true,rain:2,newSnow:20,segments:[{start:hour(0),end:hour(6),source:'DWD RADOLAN RW',amount:2}]});assert.equal(coverage(observedWet).covered,0);
const dryOnly=interval(0,12,{periods:[dry(0,6),missing(6,12,{radarUsed:true})]});assert.equal(show(dryOnly),'Menge unklar');
const overlapping=interval(12,15,{localHours:[interval(12,14,{newSnow:4}),interval(13,15,{newSnow:8})]});assert.equal(coverage(overlapping),null);
const consensus=interval(12,13,{members:[interval(12,13,{newSnow:4}),interval(12,13,{newSnow:5})]});assert.equal(coverage(consensus).covered,0);
const localConsensus={...afternoon,members:[afternoon,afternoon]};approx(coverage(localConsensus).known,afternoonKnown);
const exact=interval(15,18,{localHours:relevant});approx(bounds(exact)[0],afternoonKnown);assert.equal(show(exact),'2–5 cm');
console.log(JSON.stringify({reference:fixture.ref,afternoonKnown,eveningKnown,dayKnown:d.known,afternoonDisplay:show(afternoon),dayDisplay:show(day),gaps:d.gaps.map(x=>[new Date(x.start).toISOString(),new Date(x.end).toISOString()])}));
