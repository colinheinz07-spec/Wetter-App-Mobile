'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('assets/app.js','utf8'),H=3600000,STEP=300000,end=Date.parse('2026-12-24T15:30:00Z'),start=end-H,now=end+91000,point=[7,50],amount=Buffer.alloc(8);[10,20,30,-32768].forEach((v,i)=>amount.writeInt16LE(v,2*i));
const live={schema:1,product:'RY',intervalMinutes:5,time:new Date(end).toISOString(),grid:{west:7,south:50,nx:2,ny:2,step:.01,scale:.01,missing:-32768},amount:amount.toString('base64')};
let rows=Array.from({length:11},(_,i)=>({start:start+i*STEP,end:start+(i+1)*STEP,amount:.2,source:'DWD RADOLAN RY'})),calls=0;
const ctx=vm.createContext({Date,Number,Math,radarPointData:live,packedCell:(s,i)=>Buffer.from(s,'base64').readInt16LE(i*2),WeatherObservation:{observedIntervals:(point,s,e)=>{calls++;return rows.filter(r=>r.start>=s&&r.end<=e)}}});
function load(from,to){const i=src.indexOf(from),j=src.indexOf(to,i);assert.ok(i>=0&&j>i);vm.runInContext(src.slice(i,j),ctx)}
load('function radarGridAt(','function acceptRadarPoints(');load('function localObservedPrecipitationIntervals(','function localPrecipitationHour(');load('function hourlyRainWindow(','// Persist only complete, elapsed RADOLAN sections');
const get=(p=point,a=start,b=end,t=now)=>ctx.localObservedPrecipitationAccumulation(p,a,b,t),exact=()=>get();
const recovered=exact();assert.equal(recovered.complete,true);assert.ok(Math.abs(recovered.sum-2.3)<1e-8);assert.equal(recovered.rows.at(-1).amount,.1);assert.equal(recovered.rows.at(-1).source,'DWD RADOLAN RY');
rows.push({start:end-STEP,end,amount:0,source:'DWD RADOLAN RY'});assert.equal(exact().rows.at(-1).amount,0,'valid dry slot never overwritten');rows.at(-1).amount=NaN;assert.equal(exact().rows.at(-1).amount,.1,'exact missing RY pixel can use equivalent direct scan');
rows=[{start,end,amount:1.9,source:'DWD RADOLAN RW'}];assert.equal(exact().sum,1.9);rows[0].amount=NaN;assert.equal(exact().complete,false,'whole missing RW hour cannot be replaced by one scan');
rows=Array.from({length:10},(_,i)=>({start:start+i*STEP,end:start+(i+1)*STEP,amount:.2,source:'DWD RADOLAN RY'}));assert.equal(exact().complete,false,'two missing slots, only one direct scan');assert.equal(get([7.01,50.01]).complete,false,'missing direct pixel');assert.equal(get([7.02,50]).complete,false,'out of grid');assert.equal(get(point,start,end,end-1).complete,false,'future observed interval prohibited');assert.equal(get(point,start,end,end+21*60000).complete,false,'stale direct scan prohibited');
ctx.radarPointData={...live,product:'RV'};assert.equal(exact().rows.length,10,'RV never accepted as measurement');ctx.radarPointData={...live,grid:{...live.grid,scale:.1}};assert.equal(exact().rows.length,10,'wrong units rejected');ctx.radarPointData={...live,time:new Date(end-60000).toISOString()};assert.equal(exact().rows.length,10,'off-cycle time rejected');ctx.radarPointData={...live,amount:'AAAA'};assert.equal(exact().rows.length,10,'invalid packed length rejected');
const h=[{segments:[{start:end,end:end+STEP,amount:1.2},{start:end+STEP,end:end+H,amount:2.4}]}];assert.ok(Math.abs(ctx.hourlyRainWindow(h,end,end+H)-3.6)<1e-8);assert.ok(ctx.hourlyRainWindow(h,now,end+H)<3.6,'remaining amount at now misses elapsed portion of still-open interval');assert.ok(src.includes('hourlyRainWindow(d.periods.flatMap(p=>p.localHours||[]),end,d.end)'),'day balance uses same completed observation boundary');
console.log('PASS exact five-minute RY gap repair, no replacement of valid/RW data, true gaps retained, wet rest coverage aligned');

// A real clock almost never lands exactly at the start of a five-minute
// forecast frame. Missing past observations must not hide a completely
// supported *remaining* forecast, or promote it to a whole-hour total.
const remaining=end+2*60000+30000,closeHour=end+30*60000;
const running={currentHour:true,start:end-30*60000,end:closeHour,rain:NaN,segments:[
 {start:end-30*60000,end,amount:NaN,source:'Beobachtung fehlt'},
 {start:end,end:end+STEP,amount:1.2,source:'DWD RV'},
 {start:end+STEP,end:closeHour,amount:2.4,source:'Modell'}]};
let result=ctx.currentHourRainDetail(running,remaining);
assert.equal(result.restOnly,true);assert.ok(Math.abs(result.amount-3)<1e-8,'half open frame + full future, no double count');
assert.equal(ctx.currentHourRainDetail({...running,rain:4.7},remaining).amount,4.7);
assert.equal(ctx.currentHourRainDetail({...running,rain:4.7},remaining).restOnly,false);
assert.ok(Number.isNaN(ctx.currentHourRainDetail({...running,currentHour:false},remaining).amount));
assert.ok(Number.isNaN(ctx.currentHourRainDetail({...running,segments:[...running.segments.slice(0,2),{...running.segments[2],start:end+2*STEP}]},remaining).amount),'future gap stays unquantified');
assert.ok(Number.isNaN(ctx.currentHourRainDetail({...running,segments:[...running.segments.slice(0,2),{...running.segments[2],start:end+STEP-60000}]},remaining).amount),'overlap rejected');
assert.ok(Number.isNaN(ctx.currentHourRainDetail({...running,segments:[...running.segments.slice(0,2),{...running.segments[2],amount:-2}]},remaining).amount),'negative water rejected');
assert.equal(ctx.currentHourRainDetail({...running,segments:running.segments.map(r=>({...r,amount:Number.isFinite(r.amount)?0:r.amount}))},remaining).amount,0);
assert.ok(src.includes('detailRain=currentHourRainDetail(a,now)'),'production detail uses the same interval ledger');
console.log('PASS current-hour remainder uses clipped disjoint forecast even when past observations are missing; full hour remains unknown');

// Real Freilingen data: old history 76ce8757... published 20:21:19Z
// covers only through 20:20; new 1807cf47... published 20:26:13Z
// covers through 20:25. RV split eec23ede... base 20:20Z confirms
// all 24 future lead amounts at this point are 0, not missing.
{
 const zlib=require('node:zlib'),crypto=require('node:crypto'),path=require('node:path'),obs=require('../assets/observations.js');
 const read=(name,sha)=>{const bytes=fs.readFileSync(path.join(__dirname,'fixtures',name));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),sha);return JSON.parse(zlib.gunzipSync(bytes));};
 const old=read('radar-history-20261226-2021Z.json.gz','aa17aa867bbd8812b79fa710b33b660c5b08c5ca9d4644da8fa2b3b53967ef7d');
 const next=read('radar-history-20261226-2026Z.json.gz','8b47015d3ef841c18f4c99409a8a8ef7b01604049cd272745bcee77624e48a5c');
 const rv=read('radar-rv-freilingen-20261226-2020Z.json.gz','2c4b97eda70d29e80cf9529a4e4b1ed77da3c6caf3292dd180805e65115b41f8');
 const p=[7.951,50.657],dayStart=Date.parse('2026-12-25T23:00:00Z'),hourStart=Date.parse('2026-12-26T20:00:00Z'),now=Date.parse('2026-12-26T20:27:00Z'),boundary=Date.parse('2026-12-26T20:25:00Z'),hourEnd=hourStart+3600000;
 const actual=(d,a,b)=>d.intervals.filter(r=>r.start*1000>=a&&r.end*1000<=b).map(r=>({start:r.start*1000,end:r.end*1000,amount:obs.cellAmount(d,r,p),source:'DWD RADOLAN '+r.product}));
 assert.equal(ctx.hourlyRainWindow([{segments:actual(old,dayStart,boundary)}],dayStart,boundary),NaN);
 assert.equal(ctx.hourlyRainWindow([{segments:actual(next,dayStart,boundary)}],dayStart,boundary),0);
 const g=rv.grid,x=Math.round((p[0]-g.west)/g.step),y=Math.round((p[1]-g.south)/g.step),base=Date.parse(rv.time);
 const forecast=Object.entries(rv.frames).map(([m,b])=>({start:base+(Number(m)-5)*60000,end:base+Number(m)*60000,amount:Buffer.from(b,'base64').readInt16LE((y*g.nx+x)*2)*.01,source:'DWD RV'})).filter(r=>r.start>=boundary&&r.end<=hourEnd);
 assert.equal(forecast.length,7);assert.ok(forecast.every(r=>r.amount===0));
 const incomplete={currentHour:true,start:hourStart,end:hourEnd,rain:NaN,segments:[...actual(old,hourStart,boundary),{start:boundary-300000,end:boundary,amount:NaN,source:'Beobachtung fehlt'},...forecast]};
 assert.ok(Number.isNaN(ctx.hourlyRainWindow([incomplete],hourStart,hourEnd)));
 assert.equal(ctx.currentHourRainDetail(incomplete,now).amount,0);assert.equal(ctx.currentHourRainDetail(incomplete,now).restOnly,true);
 const recovered={...incomplete,rain:0,segments:[...actual(next,hourStart,boundary),...forecast]};
 assert.equal(ctx.hourlyRainWindow([recovered],hourStart,hourEnd),0);assert.equal(ctx.currentHourRainDetail(recovered,now).restOnly,false);
 console.log('PASS real Freilingen raw history/RV: late observation recovery and exact supported remainder, no substitution of missing elapsed time');
}
