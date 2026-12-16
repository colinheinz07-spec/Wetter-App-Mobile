'use strict';
// Controlled response ordering test, not a meteorological replay.
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const elements=new Map();
const el=id=>{
 if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',classList:{contains:()=>false},
  querySelector:el,querySelectorAll:()=>[],addEventListener(){},setAttribute(){},
  getBoundingClientRect:()=>({width:390,height:420,left:0,top:0}),style:{setProperty(){}}});
 return elements.get(id);
};
let clock=1000000,frame=null,repaint=0;
const date=class extends Date{static now(){return clock*1000}};
const mobile=vm.createContext({
 document:{getElementById:el,documentElement:{dataset:{theme:'light'}}},
 setInterval(){},setTimeout,clearTimeout,console,Date:date,AbortController,atob,TextDecoder,
 WEATHER_APP_CONTEXT:{refreshHomeWarnings(){repaint++}},
 fetch:async(url)=>{
  assert.match(url,/\/details\/risk-[01]-0\.json\.gz/);
  return frame?{ok:true,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(frame)).buffer}:{ok:false,status:503};
 }
});
const layers=['frost','wind','heat','fog','snow','ice','rain','storm'];
function packet(generated,severity,x=0){
 return {schema:1,mode:'risk',generated,grid:{west:5.5+x*1.28,south:47,step:.02,nx:64,ny:64},
  periods:[{start:999900,end:1010700,frostThresholdVersion:2,
   layers:Object.fromEntries(layers.map(k=>[k,Buffer.alloc(64*64,k==='frost'?severity:0).toString('base64')]))}]};
}
vm.runInContext(fs.readFileSync('assets/national-warnings.js','utf8'),mobile);
(async()=>{
 const w=mobile.WeatherWarningSystem,at=[5.7,47.2],next=[6.9,47.2];
 frame=packet(clock-20,12);await w.refreshPoint(at);assert.equal(w.pointWarnings(at)?.[0]?.level,2);
 clock+=301;frame=packet(999970,0);await w.refreshPoint(at);
 assert.equal(w.pointWarnings(at)?.[0]?.level,2,'A late older packet may not erase the existing warning');
 assert.equal(repaint,1);
 clock+=301;frame=packet(clock-10,0);await w.refreshPoint(at);assert.equal(w.pointWarnings(at).length,0);assert.equal(repaint,2);
 clock+=301;frame=null;await w.refreshPoint(at);assert.equal(w.pointWarnings(at).length,0);
 clock+=5500;await w.refreshPoint(at);assert.equal(w.pointWarnings(at),null);
 clock+=301;frame=packet(clock-100,11,1);await w.refreshPoint(next);assert.equal(w.pointWarnings(next)?.[0]?.level,1);
 // The exact time boundaries and phase levels survive the public point API.
 clock+=301;frame=packet(clock-10,0,1);
 const start=clock+3600,phaseCodes=[11,12,14,11];
 frame.periods=phaseCodes.map((code,i)=>({...frame.periods[0],start:start+i*10800,end:start+(i+1)*10800,layers:{...frame.periods[0].layers,wind:Buffer.alloc(64*64,code).toString('base64'),storm:Buffer.alloc(64*64,[1,12,13,1][i]).toString('base64')}}));
 await w.refreshPoint(next);
 const [wind]=w.pointWarnings(next).filter(e=>e.kind==='wind');
 assert.equal(wind.level,4);assert.equal(JSON.stringify(wind.severityPhases.map(p=>p.level)),JSON.stringify([1,2,4,1]));
 assert.equal(wind.severityPhases[0].start,start*1000);assert.equal(wind.severityPhases[3].end,(start+4*10800)*1000);
 const [storm]=w.pointWarnings(next).filter(e=>e.kind==='storm');
 assert.equal(JSON.stringify(storm.severityPhases.map(p=>p.level)),JSON.stringify([2,3]));
 console.log('PASS: point-warning ordering, genuine all-clear, 503, expiry, tile switch');
})().catch(e=>{console.error(e);process.exitCode=1;});
