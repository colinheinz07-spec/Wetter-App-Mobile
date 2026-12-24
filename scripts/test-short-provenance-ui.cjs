const assert=require('assert'),w=require('../assets/national-warnings.js');
const b64=x=>{const b=Buffer.alloc(2);b.writeInt16LE(Math.round(x*10));return b.toString('base64')};
const source={model:'ICON-D2',run:1000,step:.02,sourceProduct:'icon-d2-de'},base=1798102800;
const p=(i,code,kind='rain',phase=false)=>({start:base+i*10800,end:base+(i+1)*10800,warningVersion:3,metricVersion:2,durationrainSources:[source],decoded:{[kind]:Uint8Array.of(code)},metricPackets:{[kind]:b64(i?12.8:12.3),[kind==='rain'?'shortRainBasis':'stormRainBasis']:b64(25.1),[kind==='rain'?'shortRainMeta':'stormRainMeta']:b64(40+(3-i*3+3)*2+(phase?1:0))}});
for(const k of ['rain','stormrain']){
 const e=w.groupWarnings([p(0,1,k),p(1,1,k)],{},k,0,'risk',base,false);assert.equal(e.length,1);const s=e[0].summary;assert(s.includes('25,1 l/m² in 6 h (ICON-D2'));assert(!s.includes('50,2'));assert(s.includes('Grundlage für L1'));
}
let d={grid:{nx:1,ny:1},periods:[{...p(0,1),layers:{rain:'AQ=='},metrics:{shortRainBasis:b64(25.1),shortRainMeta:b64(52),rain:b64(12.3)}}]};
w.decodeRisk(d);assert(w.groupWarnings(d.periods,d.grid,'rain',0,'risk',base)[0].summary.includes('25,1 l/m² in 6 h'));
console.log('PASS exact source/qualifying interval UI, no double count, decode pipeline');
const d0={start:base,end:base+10800,warningVersion:3,metricVersion:2,durationrainSources:[source],decoded:{durationrain:Uint8Array.of(1)},metricPackets:{durationrain:b64(7.6),durationrainBasis:b64(28.7),durationrainBasisHours:b64(12),durationrainBasisEnd:b64(9),durationrainEventStart:b64(-3),durationrainEventEnd:b64(18),durationrainEventAmount:b64(36.7),durationrainSource:b64(0),durationrainAmbiguous:b64(1)}};
assert(w.groupWarnings([d0],{},'durationrain',0,'risk',base,false)[0].summary.includes('mögliche Obergrenze des Flüssiganteils'));
const hourly={...d0,layers:{durationrain:'AQ=='},metrics:{durationrain:b64(7.6)},hourly:{durationrain:[0,1,2].map(i=>({code:'AQ==',value:b64(2),durationrainBasis:b64(28.7),durationrainBasisHours:b64(12),durationrainBasisEnd:b64(11-i),durationrainEventStart:b64(-i-1),durationrainEventEnd:b64(20-i),durationrainEventAmount:b64(36.7),durationrainSource:b64(0),durationrainAmbiguous:b64(1)}))}};
const packet={grid:{nx:1,ny:1},periods:[hourly]};
w.decodeRisk(packet);
assert(w.groupWarnings(packet.periods,{},'durationrain',0,'risk',base,false)[0].summary.includes('mögliche Obergrenze des Flüssiganteils'));
console.log('PASS durationrain ambiguity preserved through coarse and native-hour packet decoding');
