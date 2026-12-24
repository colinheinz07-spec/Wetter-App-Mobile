const m=require('../assets/national-warnings.js'),assert=require('node:assert/strict');
const pack=(n,w)=>{const a=Buffer.alloc(w);w===1?a.writeUInt8(n):a.writeInt16LE(n);return a.toString('base64')};
const grid={west:14.2,south:47.08,nx:1,ny:1,step:.02},start=1798124400,end=start+10800;
function check(kind,hourly,withBound=true){
 const p={start,end,warningVersion:3,metricVersion:2,layers:{[kind]:pack(2,1)},metrics:{[kind]:pack(-32768,2),iceCause:pack(40,2),iceGround:pack(-4,2),freezingGround:pack(-4,2)}};
 if(withBound)p.metrics[kind==='ice'?'iceFreezingUpper':'freezingUpper']=pack(20,2);
 if(hourly)p.hourly={[kind]:[{code:pack(2,1),value:pack(kind==='ice'?40:-32768,2),iceGround:pack(-4,2),...(withBound?{freezingUpper:pack(12,2)}:{})},{code:pack(2,1),value:pack(kind==='ice'?40:-32768,2),iceGround:pack(-4,2),...(withBound?{freezingUpper:pack(7,2)}:{})},{code:pack(0,1),value:pack(-32768,2)}]};
 const d={grid,periods:[p]};m.decodeRisk(d);const e=m.groupWarnings(d.periods,grid,kind,0,'risk');
 assert.equal(e.length,1);const s=e[0].summary;
 if(withBound){assert.match(s,hourly?/höchstens 1,2 l\/m² gefrierender Niederschlag in 1 h/:/höchstens 2 l\/m² gefrierender Niederschlag in 3 h/);assert.match(s,/gefri(e|e)render Anteil nicht sicher bestimmbar/);assert.doesNotMatch(s,/durchgehend belegter Gefrierphase: 1,2/);assert.doesNotMatch(s,/1,9 l\/m²/)}
 else assert.doesNotMatch(s,/höchstens/);
}
for(const k of ['ice'])for(const h of [false,true])for(const v of [false,true])check(k,h,v);
console.log('PASS: visible separate upper bounds, exact interval hours, no summing or claiming confirmed freezing amount; absent data stays absent');
