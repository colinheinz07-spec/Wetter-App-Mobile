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
assert.equal(check().rain,0+.44+4.27+5.125);
rev=undefined;assert.deepEqual(amounts(check()),[0,.44,4.27,5.125],'no new data retains closed intervals across reload');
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
