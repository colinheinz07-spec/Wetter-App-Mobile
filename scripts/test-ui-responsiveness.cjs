const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(fs.existsSync('assets/app.js')?'assets/app.js':'index.html','utf8');
const chunk=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b));
(async()=>{
 // Actual OPERA resolution; without a usable phase model, observations stay phase-unknown.
 const nx=1601,ny=1201,amount=Buffer.alloc(nx*ny*2);
 for(let i=0;i<amount.length;i+=2)amount.writeInt16LE(100,i);
 const jobs=[],counters={paint:0,notify:0,home:0},panel={isConnected:true,getBoundingClientRect:()=>({top:10000,bottom:11000})};
 const ctx=vm.createContext({Map,Math,Number,atob,performance,console,innerHeight:800,activePage:'weather',counters,panel,
  document:{hidden:false,querySelectorAll:()=>[panel],createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:im=>{counters.paint++;assert.deepEqual(Array.from(im.data.slice(0,4)),[66,217,255,224]);assert.deepEqual(Array.from(im.data.slice(-4)),[66,217,255,224])}})})},
  setTimeout:fn=>{jobs.push(fn);return jobs.length},renderHomeMaps:()=>counters.home++,scheduleMap:()=>counters.notify++,radarRevision:0,radarModelPhase:models=>models?.length?7:1,
  grid:{nx,ny,west:2,south:45,step:.01,scale:.01},amount:amount.toString('base64')});
 vm.runInContext(chunk('let homePreviewObserver=','function deferHomeMaps')+chunk('function radarAdvectedIndex(','let radarMotionState=')+chunk('function transportedRadarPhase(','function observationOnlyRadar(')+chunk('const ownRadarCache=','function ownRadarSource'),ctx);
 const ev=s=>vm.runInContext(s,ctx);
 ev("scheduleHomeMaps();scheduleHomeMaps()");assert.equal(jobs.length,0,'offscreen previews never schedule a render');
 panel.getBoundingClientRect=()=>({top:100,bottom:300});
 ev("scheduleHomeMaps();scheduleHomeMaps();scheduleHomeMaps()");assert.equal(jobs.length,1);jobs.shift()();assert.equal(counters.home,1);
 ev("activePage='map';const frame={key:'full',grid,amount,rateFactor:1,models:[]};radarModelPhase=models=>models?.length?7:1");
 assert.equal(ev("ownRadarRaster(frame)"),null);assert.equal(counters.paint,0,'large raster must yield before painting');
 ev("ownRadarRaster(frame)");assert.equal(jobs.length,1,'same raster cannot enqueue duplicate work');
 let slices=0;while(jobs.length){jobs.shift()();slices++;assert.ok(slices<2000)}
 assert.ok(slices>1,'full-size paint cooperatively yields');assert.equal(counters.paint,1);assert.equal(counters.notify,1);
 assert.ok(ev("ownRadarRaster(frame)"));assert.equal(jobs.length,0,'completed raster reused');
 ev("ownRadarRaster({...frame,key:'old'});ownRadarRaster({...frame,key:'new'})");
 while(jobs.length)jobs.shift()();assert.equal(counters.paint,2,'superseded work never publishes');
 console.log('Full-size OPERA: '+slices+' cooperative slices; correct edge pixels, single render, cancellation, and no offscreen redraw: OK');
})().catch(e=>{console.error(e);process.exitCode=1});

(async()=>{
 const exact=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i,'production function available');return source.slice(i,j)};
 const fixture=()=>new Function(`
 let now=1798243200000,workerCalls=0,brightCalls=0,renders=0,refreshes=0,result=null,holdWorker=false,holdBright=false;
 const Date={now:()=>now}, liveLayer='radar', liveMinute=5;
 let radarPointData={time:'one',product:'RY'},radarPhaseData=null,radarNowcastData=null,operaRadarData=null,swissRadarData=null;
 const radarBaseTime=()=>now-300000;
 const nowcastFramePending=new Map(),nowcastMapFrames=new Map(),nowcastFrameFailures=new Map();
 const brightRadarFrames=new Map(),brightForecastFrames=new Map(),brightRadarPending=new Map(),brightRadarChecks=new Map(),brightRadarGrid={};
 const workerFinish=[],brightFinish=[];
 const workerNowcast=()=>{workerCalls++;return holdWorker?new Promise(r=>workerFinish.push(r)):Promise.resolve(result)};
 const brightRadarFetch=()=>{brightCalls++;return holdBright?new Promise(r=>brightFinish.push(r)):Promise.resolve([])};
 const brightRadarUnpack=()=>Promise.resolve('amount'),scheduleMap=()=>{renders++},refreshOwnRadarViews=()=>{refreshes++};
 `+exact('function radarFrameInputVersion()','function parameterAt(')+exact('function fetchBrightRadarFrame(','// Model-derived phase')+`
 return {at:time=>fetchNowcastMapFrame({getTime:()=>time}),brightAt:time=>fetchBrightRadarFrame({getTime:()=>time}),
 advance:n=>now+=n,time:()=>now,arrive:()=>radarPointData={...radarPointData,time:'two'},hold:()=>{holdWorker=true;holdBright=true},
 succeed:()=>result={key:'ok'},settle:()=>{workerFinish.splice(0).forEach(r=>r(result));brightFinish.splice(0).forEach(r=>r([]))},
 metrics:()=>({workerCalls,brightCalls,renders,refreshes,workerPending:nowcastFramePending.size,brightPending:brightRadarPending.size,frames:nowcastMapFrames.size,failures:nowcastFrameFailures.size})};
 `)();
 const fix=fixture(),t=fix.time()+300000;
 for(let i=0;i<120;i++)await fix.at(t);
 assert.equal(fix.metrics().workerCalls,1);assert.equal(fix.metrics().brightCalls,1);
 fix.advance(29999);await fix.at(t);assert.equal(fix.metrics().workerCalls,1);
 fix.succeed();fix.advance(1);await fix.at(t);assert.equal(fix.metrics().workerCalls,2);
 assert.equal(fix.metrics().frames,1);assert.equal(fix.metrics().failures,0);
 const fresh=fixture(),future=fresh.time()+300000;await fresh.at(future);fresh.arrive();await fresh.at(future);
 assert.equal(fresh.metrics().workerCalls,2,'new source scan bypasses old generation cooldown');assert.equal(fresh.metrics().brightCalls,2);
 const bounded=fixture();for(let i=0;i<70;i++)await bounded.at(bounded.time()+1000*i);
 assert.equal(bounded.metrics().failures,60);
 const queues=fixture();queues.hold();
 for(let i=0;i<10;i++){queues.at(queues.time()+300000+1000*i);queues.brightAt(queues.time()+600000+1000*i)}
 assert.equal(queues.metrics().workerPending,3);assert.equal(queues.metrics().brightPending,3);
 assert.equal(queues.metrics().workerCalls,3);assert.equal(queues.metrics().brightCalls,3);
 queues.settle();await Promise.resolve();await Promise.resolve();queues.settle();
 console.log('Missing radar frame: bounded retries, new-input recovery, bounded failure cache and 3-request lanes: OK');
})().catch(e=>{console.error(e);process.exitCode=1});
