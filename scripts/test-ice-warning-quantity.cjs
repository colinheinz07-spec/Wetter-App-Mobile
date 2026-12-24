const m=require('../assets/national-warnings.js'),assert=require('node:assert/strict');
let pack=(n,w)=>{const a=Buffer.alloc(w);w===1?a.writeUInt8(n):a.writeInt16LE(n);return a.toString('base64')};
let d={grid:{west:10.1,south:47.46,nx:1,ny:1,step:.02},periods:[{start:1798156800,end:1798167600,warningVersion:3,metricVersion:2,layers:{ice:pack(1,1)},metrics:{iceCause:pack(20,2),iceGround:pack(0,2),icePrecip:pack(98,2),icePrecipHours:pack(30,2)},hourly:{ice:[{code:pack(0,1),value:pack(-32768,2)},{code:pack(1,1),value:pack(20,2),iceGround:pack(0,2),icePrecip:pack(34,2),icePrecipHours:pack(10,2)},{code:pack(1,1),value:pack(20,2),iceGround:pack(0,2),icePrecip:pack(32,2),icePrecipHours:pack(10,2)}]}}]};
m.decodeRisk(d);let e=m.groupWarnings(d.periods,d.grid,'ice',0,'risk');assert.equal(e.length,1);assert.match(e[0].summary,/Modellierte Bodentemperatur: 0 °C/);assert.match(e[0].summary,/3,4 l\/m² in 1 h/);assert.doesNotMatch(e[0].summary,/6,6 l\/m²/);assert.match(e[0].summary,/keine direkte Fahrbahnmessung/);
function freeze(amount) {let x={grid:d.grid,periods:[{start:1798156800,end:1798167600,warningVersion:3,metricVersion:2,layers:{ice:pack(2,1)},metrics:{iceCause:pack(40,2),iceGround:pack(-10,2),icePrecip:pack(amount,2),icePrecipHours:pack(30,2)}}]};m.decodeRisk(x);return m.groupWarnings(x.periods,x.grid,'ice',0,'risk')[0].summary}
assert.match(freeze(0),/keine positive Menge in der Modellauflösung/);
assert.doesNotMatch(freeze(-32768),/keine positive Menge in der Modellauflösung/);
console.log('PASS: numeric model ground and interval, no double count, trace not unknown');
