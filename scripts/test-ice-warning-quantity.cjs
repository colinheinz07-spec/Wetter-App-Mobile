const m=require('../assets/national-warnings.js'),assert=require('node:assert/strict');
let pack=(n,w)=>{const a=Buffer.alloc(w);w===1?a.writeUInt8(n):a.writeInt16LE(n);return a.toString('base64')};
let d={grid:{west:10.1,south:47.46,nx:1,ny:1,step:.02},periods:[{start:1798156800,end:1798167600,warningVersion:3,metricVersion:2,layers:{ice:pack(1,1)},metrics:{iceCause:pack(20,2),iceGround:pack(0,2),icePrecip:pack(98,2),icePrecipHours:pack(30,2)},hourly:{ice:[{code:pack(0,1),value:pack(-32768,2)},{code:pack(1,1),value:pack(20,2),iceGround:pack(0,2),icePrecip:pack(34,2),icePrecipHours:pack(10,2)},{code:pack(1,1),value:pack(20,2),iceGround:pack(0,2),icePrecip:pack(32,2),icePrecipHours:pack(10,2)}]}}]};
m.decodeRisk(d);let e=m.groupWarnings(d.periods,d.grid,'ice',0,'risk');assert.equal(e.length,1);assert.match(e[0].summary,/Modellierte Bodentemperatur: 0 °C/);assert.match(e[0].summary,/3,4 l\/m² in 1 h/);assert.doesNotMatch(e[0].summary,/6,6 l\/m²/);assert.match(e[0].summary,/keine direkte Fahrbahnmessung/);
function freeze(amount) {let x={grid:d.grid,periods:[{start:1798156800,end:1798167600,warningVersion:3,metricVersion:2,layers:{ice:pack(2,1)},metrics:{iceCause:pack(40,2),iceGround:pack(-10,2),icePrecip:pack(amount,2),icePrecipHours:pack(30,2)}}]};m.decodeRisk(x);return m.groupWarnings(x.periods,x.grid,'ice',0,'risk')[0].summary}
assert.match(freeze(0),/keine positive Menge in der Modellauflösung/);
assert.doesNotMatch(freeze(-32768),/keine positive Menge in der Modellauflösung/);
console.log('PASS: numeric model ground and interval, no double count, trace not unknown');

// Actual archived producer replay, three independently quantified GFS
// values with D2 unknown or rounded zero. No warning code/date changes.
const actual=require('./fixtures/freezing-quantity-source-ui-20261231.json');
const now=Date.parse('2027-01-01T18:00:00Z')/1000;
const start=Date.parse('2027-01-01T22:00:00Z')/1000,end=start+3600;
const clone=x=>JSON.parse(JSON.stringify(x));
const alt=['freezingAlt','freezingAltSource','freezingAltGround','freezingAltBound'];
function oldPacket(d){for(const p of d.periods){for(const k of [...alt,'iceFreezingAlt','iceFreezingAltSource','iceFreezingAltGround','iceFreezingAltBound'])delete p.metrics[k];for(const k of ['freezing','ice'])for(const row of p.hourly[k])for(const field of alt)delete row[field];}return d}
let before=oldPacket(clone(actual)),after=clone(actual);
m.decodeRisk(before);m.decodeRisk(after);
for(const n of [1,2,3])for(const kind of ['freezing','ice']){
 const old=m.groupWarnings(before.periods,before.grid,kind,n,'upcoming',now,false,true),fresh=m.groupWarnings(after.periods,after.grid,kind,n,'upcoming',now,false,true);
 assert.equal(old.length,1);assert.equal(fresh.length,1);
 assert.deepEqual([old[0].code,old[0].start,old[0].end],[12,start,end]);
 assert.deepEqual([fresh[0].code,fresh[0].start,fresh[0].end],[12,start,end]);
 assert.doesNotMatch(old[0].summary,/weiteres beteiligtes Modell/);
 assert.match(fresh[0].summary,/weiteres beteiligtes Modell \(GFS\) berechnet 0,1 l\/m² in 1 h/);
 assert.match(fresh[0].summary,/Einzelmodellwert, keine Ereignisgesamtsumme oder gemessene Eisdicke/);
 assert.match(fresh[0].summary,/-0,2 °C/);assert.match(fresh[0].summary,/-1,8 °C/);
 const event=m.regionalMapEvents(after.periods,after.grid,kind,n,'upcoming',now,now,now+86400);
 assert.equal(event.length,1);assert.ok(event[0].summary.endsWith(fresh[0].summary));
 assert.equal(fresh[0].stats.freezingAlt.start,start);assert.equal(fresh[0].stats.freezingAlt.end,end);
}
// Optional malformed or mismatched fields do not silently borrow coarse fields.
let invalid=clone(actual);delete invalid.periods[0].hourly.freezing[1].freezingAltSource;
m.decodeRisk(invalid);assert.doesNotMatch(m.groupWarnings(invalid.periods,invalid.grid,'freezing',1,'upcoming',now,false,true)[0].summary,/weiteres beteiligtes Modell/);
invalid=clone(actual);invalid.periods[0].snowBasisSources[3].run=end+3600;
m.decodeRisk(invalid);assert.doesNotMatch(m.groupWarnings(invalid.periods,invalid.grid,'freezing',1,'upcoming',now,false,true)[0].summary,/weiteres beteiligtes Modell/);
console.log('PASS: actual three point/map witnesses, unchanged L2 and time, no invented amount, malformed optional provenance rejected');
const current=require('./fixtures/freezing-quantity-current-ui-20261231.json');m.decodeRisk(current);
for(const point of [[13.88,48.54],[13.8,48.64],[13.82,48.64]]){
 const i=current.samplePoints.findIndex(x=>x[0]===point[0]&&x[1]===point[1]);assert.ok(i>=0);
 for(const kind of ['freezing','ice']){
  const events=m.groupWarnings(current.periods,current.grid,kind,i,'upcoming',now,false,true);
  const event=events.find(e=>e.stats.freezingAlt?.bound);assert.ok(event);
  assert.equal(event.code,12);assert.equal(event.stats.freezingAlt.amount,.1);assert.equal(event.stats.freezingAlt.hours,1);
  assert.match(event.summary,/weiteres beteiligtes Modell \(GFS\) berechnet höchstens 0,1 l\/m² in 1 h/);
  assert.match(event.summary,/Gefrieranteil nicht durchgehend bestimmbar/);
  assert.doesNotMatch(event.summary,/mit Gefrierphase an den Intervallgrenzen/);
  assert.equal(event.stats.freezingAlt.start,Date.parse('2027-01-01T21:00:00Z')/1000);
  assert.equal(event.stats.freezingAlt.end,Date.parse('2027-01-01T22:00:00Z')/1000);
  const regional=m.regionalMapEvents(current.periods,current.grid,kind,i,'upcoming',now,now,now+86400);
  assert.ok(regional.some(e=>e.summary.includes(event.summary)||e.sourcePhases?.some(p=>p.summary===event.summary)));
 }
}
console.log('PASS: three real zero-primary cases disclose a separate GFS upper bound, not an exact freezing amount; map and point agree');
