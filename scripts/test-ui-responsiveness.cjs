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
// Appends to scripts/test-ui-responsiveness.cjs; existing source/assert are in scope.
(()=>{
 const exact=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i,'cloud prediction function available');return source.slice(i,j)};
 const fixture=()=>{
  const flow=Float32Array.from({length:6*5*2},(_,i)=>Math.sin(i*1.731)*.7+Math.cos(i*.51)*.17),motion={nx:6,ny:5,flow};
  const baseTime=1798247400000,maskGrid={west:0,south:0,step:.03,nx:24,ny:20};
  const values=Float32Array.from({length:maskGrid.nx*maskGrid.ny},(_,i)=>i%13===0?NaN:i%107>100?100:(i%11===0?i%107+.25:i%107)),mask={grid:maskGrid,values,time:baseTime};
  const bounds=[-.015,-.015,.705,.585],pixels=Uint8ClampedArray.from({length:23*17*4},(_,i)=>i%4===3?(i*17)%256:200);
  const overlay={width:23,height:17},document={createElement(){const c={width:0,height:0,getContext(){return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},getImageData(){return {data:pixels}},drawImage(){},putImageData(im){c.rgba=im.data}}}};return c}};
  const base={mask,bounds,time:baseTime},geo={mask:null,img:{},bounds,time:baseTime};
  const run=new Function('document','motion','baseTime','overlay','base','geo','pixels',`let cloudPredictionCache=null;
   const cloudNowcastWidth=180,cloudNowcastHeight=140, priorCth=t=>({time:t,value:base.mask}),satelliteFrames={atOrBefore:(kind,t)=>({time:t,value:{}})},satelliteCloudOverlay=()=>overlay,cloudMotionFor=()=>({key:'fixture',motion});
   `+exact('function cloudMotionAt(', 'function satelliteMotionInput(')+exact('function sampleCloudOpacity(', 'function* cloudNowcastBases(')+exact('function cloudPrediction(', '// Observation-only radar advection')+`
   function reference(o,lead){const mask=o.mask,bounds=o.bounds,w=mask?Math.min(600,Math.max(1,Math.round((bounds[2]-bounds[0])/mask.grid.step))):Math.min(600,overlay.width),h=mask?Math.max(1,Math.round(w*(bounds[3]-bounds[1])/(bounds[2]-bounds[0]))):Math.round(w*overlay.height/overlay.width),data=new Uint8ClampedArray(w*h*4);
    const read=(x,y)=>{if(x<0||y<0||x>w-1||y>h-1)return NaN;if(mask)return sampleCloudOpacity(mask,bounds[0]+(x+.5)/w*(bounds[2]-bounds[0]),bounds[3]-(y+.5)/h*(bounds[3]-bounds[1]));const i=Math.floor(x),j=Math.floor(y),r=Math.min(w-1,i+1),b=Math.min(h-1,j+1),u=x-i,v=y-j;return (1-v)*((1-u)*pixels[(j*w+i)*4+3]+u*pixels[(j*w+r)*4+3])+v*((1-u)*pixels[(b*w+i)*4+3]+u*pixels[(b*w+r)*4+3]);};
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const n=(y*w+x)*4,[u,v]=cloudMotionAt(motion,(x+.5)/w,(y+.5)/h),value=read(x-u*lead*w/cloudNowcastWidth,y-v*lead*h/cloudNowcastHeight);if(!Number.isFinite(value)){data.set([95,110,125,160],n);continue;}const a=mask?Math.pow(Math.max(0,Math.min(100,value))/100,1.7)*145:value;data.set([242,246,250,Math.max(0,Math.min(255,Math.round(a)))],n);}return data;
   }
   return {predict:(o,m)=>{cloudPredictionCache=null;return cloudPrediction(baseTime+m*60000,o)},reference,horizontal:cloudMotionHorizontal,point:cloudMotionAt}`)(document,motion,baseTime,overlay,base,geo,pixels);
  return {run,motion,base,geo};
 };
 const {run,motion,base,geo}=fixture();
 for(const [w,h] of [[1,1],[3,7],[23,17],[600,467]]){const rows=run.horizontal(motion,w);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const Y=Math.max(0,Math.min(motion.ny-1,(y+.5)/h*motion.ny-.5)),j=Math.floor(Y),b=Math.min(motion.ny-1,j+1),v=Y-j,a0=2*(j*w+x),a1=2*(b*w+x);assert.deepEqual([(1-v)*rows[a0]+v*rows[a1],(1-v)*rows[a0+1]+v*rows[a1+1]],run.point(motion,(x+.5)/w,(y+.5)/h));}}
 let missing=0,clear=0,opaque=0,frames=0;
 for(const input of [base,geo])for(const lead of [0,5,10,30,60,90,120]){const result=run.predict(input,lead);assert.ok(result);const rgba=result.canvas.rgba;assert.deepEqual(rgba,run.reference(input,lead),'cloud raster byte equality '+lead);assert.equal(result.imageTime,input.time);assert.equal(result.time,input.time+lead*60000);for(let i=0;i<rgba.length;i+=4){if(rgba[i]===95)missing++;else if(rgba[i+3]===0)clear++;else if(rgba[i+3]>100)opaque++;}frames++;}
 assert.ok(missing&&clear&&opaque,'missing, clear and opaque pixels exercised');assert.equal(run.predict(base,125),null);assert.equal(run.predict(base,-5),null);
 console.log('Cloud nowcast: '+frames+' byte-identical CTH/GeoColour rasters, exact motion at all edges, missing/clear/opaque pixels and original +120 cap: OK');
})();

// Async data arrivals must not independently rebuild the complete hourly,
// daypart and map DOM. Use the existing bounded leading-window coalescer.
(()=>{
 const block=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert(i>=0&&j>i);return source.slice(i,j)};
 for(const [a,b] of [
  ['async function fetchRealModel(', 'function profileFieldNote('],
  ['async function fetchHourlyModel(', 'async function fetchD2LegacyTemperature('],
  ['async function fetchD2LegacyTemperature(', 'function validNativeTemperatureMeta('],
  ['async function fetchNativeTemperature(', 'function matchingNativeMap('],
  ['async function fetchRealWeatherCodes(', 'function realMetric('],
  ['function refreshObservations(', '\nfunction ']
 ]){const body=block(a,b);assert(body.includes('refreshPointUI()'),a);assert(!/\brenderWeather\(\)|\brenderLocalWarnings\(\)|\brenderRealExpert\(\)/.test(body),a+' bypassed the background coalescer')}
 let timer=null,time=0,calls={weather:0,warnings:0,expert:0},doc={hidden:false};
 const fixture=new Function('document','setTimeout','renderWeather','renderLocalWarnings','renderRealExpert',`
 let activePage='weather',pointRefreshTimer=null;
 `+block('function refreshPointUI(', 'function cachePointWeather(')+`
 return {arrival:refreshPointUI,page:p=>activePage=p};
 `)(doc,(cb,ms)=>{assert.equal(ms,450);assert.equal(timer,null);timer={cb,at:time+ms};return timer},()=>calls.weather++,()=>calls.warnings++,()=>calls.expert++);
 const tick=t=>{time=t;if(timer&&t>=timer.at){const o=timer;timer=null;o.cb()}};
 for(let i=0;i<30;i++){tick(i*10);fixture.arrival()}
 assert.deepEqual(calls,{weather:0,warnings:0,expert:0});
 tick(449);assert.equal(calls.weather,0);tick(450);assert.equal(calls.weather,1);
 fixture.page('warnings');fixture.arrival();fixture.arrival();tick(900);assert.equal(calls.warnings,1);
 fixture.page('expert');fixture.arrival();doc.hidden=true;tick(1350);assert.equal(calls.expert,0);
 doc.hidden=false;fixture.arrival();fixture.page('weather');tick(1800);assert.equal(calls.weather,2);
 // User navigation and day selection remain synchronous, not background events.
 assert.match(block('function setPage(', '\nfunction '),/renderWeather\(\)/);
 assert.match(source,/openPeriod=-1;renderWeather\(\)/);
 console.log('Background UI: 30 arrivals → 1 render, warning/expert navigation and hidden-tab guard; immediate user controls preserved');
})();
