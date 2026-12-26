// Native source-event timing packet round trip: source data fixture in
// test-snow-timing-provenance.py. Old packets and invalid offsets remain untimed.
const assert=require('node:assert/strict');
const {groupWarnings,decodeRisk}=require('../assets/national-warnings.js');
const root=Date.parse('2026-12-27T06:00:00Z')/1000;
const b1=x=>Buffer.from([x]).toString('base64'),b2=x=>{const b=Buffer.alloc(2);b.writeInt16LE(Number.isFinite(x)?Math.round(x*10):-32768);return b.toString('base64')};
const source={model:'ICON-D2',run:1798232400,step:.02,sourceProduct:'icon-d2-de'};
function packet(withTiming,broken=false){
 const amounts=[0,.14,.988,1.176,.3088,0];
 return {grid:{nx:1,ny:1},periods:Array.from({length:2},(_,p)=>({start:root+p*10800,end:root+(p+1)*10800,warningVersion:3,metricVersion:2,frostThresholdVersion:2,layers:{snow:b1(11)},snowBasisSources:[source],hourly:{snow:Array.from({length:3},(_,j)=>{
  const i=p*3+j,a=amounts[i],wet=a>=.1;
  return {code:b1(wet?11:0),value:b2(a),lo:b2(a),hi:b2(a),snowBasis:b2(wet?2.6128:NaN),snowBasisHours:b2(wet?4:NaN),snowBasisOrog:b2(114.5),snowBasisSource:b2(0),...(withTiming?{snowBasisEnd:b2(wet?4-i:NaN),snowEventStart:b2(wet?-i:NaN),snowEventEnd:b2(wet?(broken?-2:4-i):NaN)}:{})}
 })}}))}
}
function replay(...args){const d=packet(...args);decodeRisk(d);return groupWarnings(d.periods,d.grid,'snow',0,'upcoming',root-1)}
const old=replay(false),v=replay(true),bad=replay(true,true);
assert.equal(old.length,1);assert.equal(v.length,1);assert.deepEqual([old[0].start,old[0].end,old[0].code],[v[0].start,v[0].end,v[0].code]);
assert.equal(v[0].stats.snowBasis.start,root+3600);assert.equal(v[0].stats.snowBasis.end,root+5*3600);
assert.equal(v[0].stats.snowBasis.eventStart,root+3600);assert.equal(v[0].stats.snowBasis.eventEnd,root+5*3600);
assert.equal(old[0].stats.snowBasis.start,undefined);assert.equal(bad[0].stats.snowBasis.eventStart,undefined);
assert.match(v[0].summary,/Grundlage für L1: 2,6 cm/);assert.match(v[0].summary,/Zusammenhängende Schneefallphase in diesem Modell/);
// Exact source event metadata is contextual, not a reason to promote
// risk or bridge independent forecast windows.
const mixed=packet(true);mixed.periods[0].hourly.snow[2].code=b1(1);decodeRisk(mixed);
assert.equal(groupWarnings(mixed.periods,mixed.grid,'snow',0,'upcoming',root-1).length,2);
assert.equal(groupWarnings(mixed.periods,mixed.grid,'snow',0,'risk',root-1).length,1);
const invalidSource=packet(true);for(const p of invalidSource.periods)p.snowBasisSources=[{...source,run:undefined}];decodeRisk(invalidSource);
assert.equal(groupWarnings(invalidSource.periods,invalidSource.grid,'snow',0,'upcoming',root-1)[0].stats.snowBasis.start,undefined);
const missingOffset=packet(true);for(const p of missingOffset.periods)for(const r of p.hourly.snow)delete r.snowBasisEnd;decodeRisk(missingOffset);
assert.equal(groupWarnings(missingOffset.periods,missingOffset.grid,'snow',0,'upcoming',root-1)[0].stats.snowBasis.eventStart,undefined);
console.log('Native warning packet timing replay 15 assertions passed; legacy, malformed timing, split confidence, and source controls');
