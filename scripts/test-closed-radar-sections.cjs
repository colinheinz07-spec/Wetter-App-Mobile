'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('assets/app.js','utf8'),helper=app.slice(app.indexOf('function cachedCivilDayWindow('),app.indexOf('function forecastDay(point,start'));
const H=3600000,now=18*H+240000,start=0;
let stored={},rev=18*3600,observed=[0,0.44,4.27,null];
const source=(p)=>'DWD RADOLAN '+p;
let products=[['RY'],['RW','RY'],['RW']];
function accumulation(point,a,b){
 const j=a/(6*H),v=observed[j],ps=products[j]||['RY'];
 if(!Number.isFinite(v))return {complete:false,rows:[]};
 const mid=ps.length===2?(a+b)/2:b;
 const rows=[{source:source(ps[0]),start:a,end:mid,amount:ps.length===2?v/2:v}];
 if(ps.length===2)rows.push({source:source(ps[1]),start:mid,end:b,amount:v/2});
 return {complete:true,sum:v,rows};
}
const ctx=vm.createContext({localStorage:{getItem:k=>stored[k]||null,setItem:(k,v)=>stored[k]=v},pointKey:p=>p.join(','),WeatherObservation:{get radar(){return Number.isFinite(rev)?{generated:rev}:null;},accumulation}});
vm.runInContext(helper,ctx);
function check(point=[7,50],dayStart=start,at=now){const day={start:dayStart,periods:Array.from({length:4},(_,i)=>({start:dayStart+6*i*H,end:dayStart+6*(i+1)*H,rain:i===3?5.125:88}))};vm.runInContext('retainClosedRadarAmounts(day,point,now)',Object.assign(ctx,{day,point,now:at}));return day;}
const amounts=d=>d.periods.map(p=>p.rain);
assert.deepEqual(amounts(check()),[0,.44,4.27,5.125]);
assert.deepEqual(check().periods.map(p=>p.closedRadarWaterComplete),[true,true,true,undefined]);
assert.equal(check().rain,0+.44+4.27+5.125);
rev=undefined;assert.deepEqual(amounts(check()),[0,.44,4.27,5.125],'no new data retains closed intervals across reload');
assert.deepEqual(check().periods.map(p=>p.closedRadarWaterComplete),[true,true,true,undefined]);
// A location on an adjacent civil-day boundary must not erase the still
// active German day. This also covers a visit outside the radar footprint.
assert.deepEqual(amounts(check([-0.13,51.5],H,now)),[NaN,NaN,88,5.125],'different local day does not borrow data');
assert.deepEqual(amounts(check()),[0,.44,4.27,5.125],'return to original civil day with missing source retains all closed radar intervals');
// Expiry is tied to the stored local day, including non-24-hour days.
for(const duration of [23,23.5,24,24.5,25]){
 const key='7,50/0',dayEnd=duration*H;
 assert.ok(ctx.cachedCivilDayWindow(key,dayEnd,dayEnd-1));
 assert.equal(ctx.cachedCivilDayWindow(key,dayEnd,dayEnd),null);
}
assert.ok(ctx.cachedCivilDayWindow('7,50/0',null,25*H),'legacy date with unknown end is bounded and does not erase another place');
assert.equal(ctx.cachedCivilDayWindow('7,50/0',null,26*H),null);
assert.equal(ctx.cachedCivilDayWindow('7,50/'+H,null,0),null,'future day rejected');
assert.deepEqual(amounts(check([10,55])),[NaN,NaN,NaN,5.125],'cache is isolated by place');
assert.deepEqual(check([10,55]).periods.map(p=>p.closedRadarWaterComplete),[false,false,false,undefined]);
rev=17*3600;observed=[9,null,null,null];
assert.equal(check().periods[0].rain,0,'older packet cannot erase actual dry period');
rev=18*3600+5;observed=[.1,null,4.27,null];
assert.deepEqual(amounts(check()),[.1,.44,4.27,5.125],'late observations refine selected complete section, never overwrite valid section with missing data');
rev=18*3600+10;observed=[null,5.25,.4];products=[['RY'],['RY','RW'],['RY']];
assert.deepEqual(amounts(check()),[.1,.44,4.27,5.125],'no mixed part or complete interval may lose proven RW coverage');
rev=18*3600+15;products=[['RY'],['RW'],['RW']];
assert.deepEqual(amounts(check()),[.1,5.25,.4,5.125],'complete better coverage may revise totals');
rev=18*3600+20;observed=[null,2.1,1.3];products=[['RY'],['RY'],['RW']];
assert.deepEqual(amounts(check()),[.1,5.25,1.3,5.125],'same quality correction allowed, RW→RY rejected');
rev=now/1000+1;observed=[9,null,null,null];
assert.equal(check().periods[0].rain,.1,'future publication cannot supply retrospective record');
assert.deepEqual(amounts(check([7,50],24*H,42*H)),[NaN,NaN,NaN,5.125],'previous civil day is pruned');
assert.equal(stored['weather-daily-radar-sections-v2'],'{}');
stored={};
assert.ok(Number.isNaN(check().rain),'never sum partial daily coverage or reuse elapsed model amounts');
console.log('PASS: closed radar section retention, disjoint totals, late refinement, valid zero, day/location reset and unknown gaps');
assert.equal(check().periods[0].elapsedSection,true);
assert.equal(check().periods[3].elapsedSection,undefined);

// Actual RADOLAN history at immutable ref 48ecf50d2ee3305e2c7225f176a495b77c460d6e.
// This packet was generated 2026-12-26 18:01:07 UTC, last valid 18:00.
// Freilingen and Fischen have three fully observed zero-water sections.
// The Baltic wet point and a London cell outside the grid are controls.
{
 const zlib=require('node:zlib'),crypto=require('node:crypto'),obs=require('../assets/observations.js');
 const bytes=fs.readFileSync(require('node:path').join(__dirname,'fixtures/radar-history-dry-snow-20261226.json.gz'));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'037e333c8658fdb4942c95c10ad58f61ad34ca180a91c51518c783d1ed29f7a0');
 const d=JSON.parse(zlib.gunzipSync(bytes));assert.equal(d.generated,1798308067);
 const start=Date.parse('2026-12-25T23:00:00Z'),time=Date.parse('2026-12-26T18:02:00Z'),cache={};let available=true;
 const box=vm.createContext({localStorage:{getItem:k=>cache[k]||null,setItem:(k,v)=>cache[k]=v},pointKey:p=>p.join(','),WeatherObservation:{get radar(){return available?{generated:d.generated}:null},accumulation(point,a,b){if(!available)return {complete:false,rows:[]};let cursor=a;const rows=d.intervals.filter(r=>r.start*1000>=a&&r.end*1000<=b).map(r=>({start:r.start*1000,end:r.end*1000,amount:obs.cellAmount(d,r,point),source:'DWD RADOLAN '+r.product}));return {rows,complete:rows.every(r=>{const ok=r.start===cursor&&Number.isFinite(r.amount);cursor=r.end;return ok})&&cursor===b}}},HOUR_MS:H});
 vm.runInContext(helper+app.slice(app.indexOf('function addSnowBounds('),app.indexOf('function snowfallText(')),box);
 const sample=point=>{const day={start,end:start+24*H,periods:Array.from({length:4},(_,i)=>({start:start+i*6*H,end:start+(i+1)*6*H,rain:i===3?0:NaN,...(i===3?{newSnow:0}:{})}))};Object.assign(box,{day,point,now:time});vm.runInContext('retainClosedRadarAmounts(day,point,now)',box);return {amounts:day.periods.slice(0,3).map(p=>p.rain),bounds:day.periods.slice(0,3).map(p=>box.periodNewSnowBounds(p)),combined:box.periodNewSnowBounds(day)}};
 const dry=[[7.834,50.559],[10.27,47.46]],wet=[14.77,53.99],outside=[-.13,51.5];
 const plain=x=>JSON.parse(JSON.stringify(x));
 for(const point of dry){const r=sample(point);assert.deepEqual(plain(r.amounts),[0,0,0]);assert.deepEqual(plain(r.bounds),[[0,0],[0,0],[0,0]]);assert.deepEqual(plain(r.combined),[0,0]);}
 const r=sample(wet);assert.deepEqual(plain(r.amounts),[1.1,.2,0]);assert.deepEqual(plain(r.bounds),[null,null,[0,0]]);assert.equal(r.combined,null);
 assert.deepEqual(plain(sample(outside).bounds),[null,null,null]);
 available=false;for(const point of dry)assert.deepEqual(plain(sample(point).bounds),[[0,0],[0,0],[0,0]]);
 console.log('PASS actual immutable RADOLAN dry closed sections, wet and outside-grid controls; cached source coverage and 0 cm analysed contribution');
}

// An already verified local section stays in both the total and the
// observed balance on a later partial-source or cache-restored render.
{
 const b=vm.createContext({localObservedPrecipitationAccumulation:(_p,a,e)=>a===12*H?{sum:.25,covered:H/2,through:e,complete:false}:{sum:NaN,covered:0,through:a,complete:false}});
 vm.runInContext(app.slice(app.indexOf('function observedDayBalance('),app.indexOf('// Only for the daily card.',app.indexOf('function observedDayBalance('))),b);
 const day={start:0,end:24*H,periods:[{start:0,end:6*H,rain:.2,elapsedSection:true,closedRadarWaterComplete:true},{start:6*H,end:12*H,rain:.4,elapsedSection:true,closedRadarWaterComplete:true},{start:12*H,end:18*H,rain:NaN},{start:18*H,end:24*H,rain:3}]};
 const result=b.observedDayBalance(day,[7.83694,50.56083],13*H);
 assert.ok(Math.abs(result.sum-.85)<1e-10);assert.equal(result.covered,12.5*H);assert.equal(result.complete,false);
 b.localObservedPrecipitationAccumulation=(_p,a,e)=>({sum:.3,covered:e-a,through:e,complete:true});
 const complete=b.observedDayBalance(day,[7.83694,50.56083],13*H);
 assert.ok(Math.abs(complete.sum-.9)<1e-10);assert.equal(complete.covered,13*H);assert.equal(complete.complete,true);
 console.log('PASS cached closed radar amounts remain in the same observed day balance, genuine current gap stays unknown');
}
