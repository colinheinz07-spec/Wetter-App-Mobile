// Run from the repository as scripts/test-mixed-radar.cjs using Node.
const assert = require('node:assert/strict');
const {radarRateDecision} = require('../assets/national-warnings.js');
// Actual RY/HYMEC frame, 2027-01-01 16:15 UTC / 17:15 MEZ;
// mobile-satellite-archive immutable 2d0156f8a9501ea2faa6881b375357a698251934,
// grid 6.58E/50.10N (Eifel), HYMEC class 6, RY 1.44 mm / 5 min.
const obs=[.38,.73,.19,.16,.02,0,.11,.36,.73,.57,.73,1.44];
assert.ok(Math.abs(obs.reduce((s,v)=>s+v,0)-5.42)<1e-10);
const sample={rate:obs.at(-1)*12,time:Date.parse('2027-01-01T16:15:00Z'),priority:0,rateFactor:12,source:'DWD RY'};
assert.equal(sample.rate.toFixed(2),'17.28');
for(const rate of [15,sample.rate,30,60,120]) {
  const d=radarRateDecision({...sample,rate},6,null);
  assert.deepEqual(d.hazards,[]); assert.equal(d.rateSignal.kind,'mixed'); assert.equal(d.rateSignal.amount5min,rate/12);
}
assert.equal(radarRateDecision({...sample,rateFactor:1,priority:1},6,null).rateSignal.amount5min,null);
assert.equal(radarRateDecision({...sample,rate:14},6,null).rateSignal,null);
for (const phase of [4,5]) for(const rate of [.12,15,30,60,120]) assert.deepEqual(radarRateDecision({...sample,rate},phase,null).hazards,[{kind:'ice',level:2}]);
for(const phase of [2,3,0,null]) for(const rate of [0,.12,15,30,60,120]) assert.deepEqual(radarRateDecision({...sample,rate},phase,null).hazards,[]);
for(const [phase,kind] of [[7,'snow'],[9,'hail'],[10,'hail']]) for(const [rate,level] of [[15,1],[30,2],[60,3]]) assert.deepEqual(radarRateDecision({...sample,rate},phase,null).hazards,[{kind,level}]);
assert.ok(Math.abs(radarRateDecision(sample,6,null).rateSignal.amount5min-1.44)<1e-10);
console.log('PASS actual Eifel archive: 5.42 l/m²/h observed, 1.44 l/m² per last 5 min; mixed signal neutral, freezing and existing warnings retained');
