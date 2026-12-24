const assert=require('assert'),w=require('../assets/national-warnings.js');
const b64=x=>{const b=Buffer.alloc(2);b.writeInt16LE(Math.round(x*10));return b.toString('base64')};
const src={model:'ICON-D2',run:1000,step:.02,sourceProduct:'icon-d2-de'};
const base=1798102800;
const p=(i,code)=>({start:base+i*3600,end:base+(i+1)*3600,warningVersion:3,metricVersion:2,durationrainSources:[src],decoded:{durationrain:Uint8Array.of(code)},metricPackets:{durationrain:b64(2),durationrainBasis:b64(24),durationrainBasisHours:b64(12),durationrainBasisEnd:b64(11-i),durationrainEventStart:b64(-i-1),durationrainEventEnd:b64(11-i),durationrainEventAmount:b64(24),durationrainSource:b64(0)}});
const ps=[p(3,1),p(4,0),p(5,1)]; // same model event, one missing positive risk stage
const risks=w.groupWarnings(ps,{},'durationrain',0,'risk',base,false);
assert.equal(risks.length,1);assert.equal(risks[0].start,base);assert.equal(risks[0].end,base+12*3600);
assert.deepEqual(risks[0].riskIntervals.map(x=>[x.start,x.end]),[[base+3*3600,base+4*3600],[base+5*3600,base+6*3600]]);
assert(risks[0].summary.includes('24 l/m² in 12 h (ICON-D2'));
const warning=w.groupWarnings([p(3,11)],{},'durationrain',0,'upcoming',base,false);
assert.equal(warning.length,1);assert.equal(warning[0].start,base+3*3600);assert.equal(warning[0].end,base+4*3600);
console.log('PASS exact risk event reconstruction, preserved risk slots and separate warning scope');
const fog={start:base,end:base+10800,warningVersion:3,metricVersion:2,decoded:{fog:Uint8Array.of(12)},metricPackets:{fog:b64(0)}};const f=w.groupWarnings([fog],{},'fog',0,'active')[0];assert.match(f.summary,/unter 50 m/);assert.doesNotMatch(f.summary,/Sichtweite: 0 m/);console.log('PASS dense fog below 100-m transport resolution is not displayed as 0 m');
