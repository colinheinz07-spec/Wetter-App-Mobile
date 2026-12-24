const assert=require('node:assert/strict'),w=require('../assets/national-warnings.js');
const b64=x=>{const b=Buffer.alloc(2);b.writeInt16LE(Number.isFinite(x)?Math.round(x*10):-32768);return b.toString('base64')};
const source={model:'GFS',run:1798092000,step:.25,sourceProduct:'gfs-de'};
const grid={west:12.98,south:47.58,step:.02,nx:1,ny:1};
const base=1798112400;
function row(i,withBasis=true){return {start:base+i*10800,end:base+(i+1)*10800,warningVersion:3,metricVersion:2,frostThresholdVersion:2,snowBasisSources:[source],layers:{snow:'Dg=='},metrics:{snow:b64(NaN),snowMin:b64(NaN),snowMax:b64(NaN),...(withBasis?{snowBasis:b64(84.4),snowBasisHours:b64(39),snowBasisOrog:b64(149.2),snowBasisSource:b64(0)}:{})}}}
const d={grid,periods:[row(0),row(1),row(2)]};w.decodeRisk(d);const events=w.groupWarnings(d.periods,grid,'snow',0,'active');assert.equal(events.length,1);const e=events[0];assert.equal(e.code,14);assert.equal(e.end-e.start,9*3600);assert.equal(e.stats.snowBasis.amount,84.4);assert.match(e.summary,/84,4 cm.*39 h.*GFS.*1.492 m/);assert(!e.summary.includes('253,2'));assert.equal(e.stats.snowKnown,0);
const legacy={grid,periods:[row(0,false),row(1,false)]};w.decodeRisk(legacy);const a=w.groupWarnings(legacy.periods,grid,'snow',0,'active');assert.equal(a[0].code,14);assert.match(a[0].summary,/Neuschneemenge ist nicht ausreichend berechenbar/);assert.equal(a.length,1);
console.log('PASS snow warning summary: stable event + selected basis; no repeated summing; legacy warning retained');
