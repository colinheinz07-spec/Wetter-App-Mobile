'use strict';
// Synthetic fixtures exercise actual runtime functions, not live connectivity.
function testRadarDestination(source, decode){
 const cut=(a,b)=>{const x=source.indexOf(a),y=source.indexOf(b,x);if(x<0||y<=x)throw Error('Missing '+a);return source.slice(x,y);};
 let count=0;const eq=(a,b,name)=>{if(!Object.is(a,b))throw Error(name+': expected '+b+', got '+a);count++;};
 new Function(source);
 const defs=cut('function diagnoseLiquidPhase(','function precipitationTier(')+cut('function phaseCodeFromModel(','const radarTypeNames=')+
 cut('function radarProfilePhase(','const radarTransportCache=')+
 cut('function transportedRadarPhase(','function observationOnlyRadar(')+
 cut('function radarAdvectedIndex(','let radarMotionState=')+
 cut('function radarPackedSelection(','function rememberRadarRaster(')+
 cut('const RADAR_SOURCE_TOLERANCE_MS=','function radarPacketPhase(')+
 cut('function radarSourceCell(','function pointRadarAt(')+
 cut('function ownRadarPixel(','function drawOwnRadarSymbols(')+
 cut('const ownRadarColors=','function ownRadarMatch(')+
 cut('function radarFrameInputVersion()','function fetchNowcastMapFrame(')+
 cut('const forecastAttempts=','function timelineRadar(');
 const now=Date.now(),base=now-300000,valid=base+600000;
 const g={west:8,south:50,step:1,nx:2,ny:2,scale:.01,missing:-32768};
 const warm={orog:400,z950:52,t950:-.5,z925:75,t925:3,z900:100,t900:3,z850:150,t850:2};
 const cells=[{...warm,temp2:3,ww:61,rh2:95},{...warm,temp2:-2,ww:61,rh2:95},{...warm,temp2:-3,ww:71,rh2:95},{temp2:-2,ww:61,rh2:95}];
 const values=Object.fromEntries([...new Set(cells.flatMap(Object.keys))].map(k=>[k,Int16Array.from(cells,c=>Number.isFinite(c[k])?Math.round(c[k]*100):-32768)]));
 values.ww=Int16Array.from(cells,c=>c.ww);
 // Terrain uses a metre scale; avoid overflow in the Int16 fixture.
 values.orog=Int16Array.from(cells,c=>c.orog??-32768);
 const model={d:{nativeMap:true,grid:g,scales:{orog:1}},fieldValues:values,cells:new Uint8Array(4),key:'test-model'};
 const mock={frames:new Map(),pending:new Map(),requested:[],motion:null,anchor:base,baseFrame:{time:base,grid:g,amount:'ZABkAGQAZAA=',classes:'AwMDAw==',phaseTime:base,key:'scan',source:'DWD RY'},model};
 const api=new Function('atob','mock','clock','RealDate',
 `const Date=class extends RealDate {static now(){return clock;}};
 const nowcastMapFrames=mock.frames,nowcastFramePending=mock.pending;
 const fetchNowcastMapFrame=d=>mock.requested.push(d.getTime());
 const radarTransportFor=()=>mock.transport??null;
 const radarPhaseModels=()=>mock.forecastModels??[];
 const satelliteTimelineAnchor=mock.anchor,satelliteRadarBasis=()=>mock.baseFrame;
 const radarMotionForBasis=()=>mock.motion,radarMotionState={key:'motion'};
 const packedCell=(s,n)=>{const b=atob(s);return (b.charCodeAt(2*n)|b.charCodeAt(2*n+1)<<8)<<16>>16};
 `+defs+'\nreturn {radarProfilePhase,radarModelPhase,ownRadarPixel,radarWorkerPaint,ownRadarColors,destinationRadarFrame,observedRadarForecast};')(decode,mock,now,Date);
 const get=data=>id=>data[id]??NaN;
 eq(api.radarProfilePhase(get({...warm,temp2:-2}),1),5,'warm nose');
 eq(api.radarProfilePhase(get({...warm,temp2:2}),3),3,'warm surface');
 eq(api.radarProfilePhase(get({...warm,temp2:-2,orog:NaN}),1),1,'missing terrain');
 eq(api.radarProfilePhase(get({...warm,temp2:-2,t925:-3,t900:-2,t850:-1}),1),1,'no warm layer');
 eq(api.radarProfilePhase(get({...warm,temp2:-2,orog:1000}),1),1,'below-ground levels excluded');
 const points=[[8,50],[9,50],[8,51],[9,51]];
 [3,5,7,1].forEach((code,i)=>eq(api.radarModelPhase([model],...points[i]),code,'destination phase '+i));
 const rv={time:valid,forecast:true,grid:g,amount:'ZABkAGQAZAA=',key:'fc/'+base+'/10',source:'RV'};
 mock.frames.set(valid,rv);
 const originalClasses=mock.baseFrame.classes;mock.baseFrame.classes=null;
 const fc=api.observedRadarForecast(valid);mock.baseFrame.classes=originalClasses;
 eq(fc.source.startsWith('DWD RV'),true,'fresh RV preferred');
 eq(fc.classes,null,'RV does not carry phase');
 eq(fc.models.length,0,'no eligible model fields remain absent');
 eq(fc.time,valid,'exact valid time');
 points.forEach((p,i)=>{const v=api.ownRadarPixel(fc,p);eq(v.code,1,'no observed phase means unknown '+i);eq(Math.round(v.rate*100),1200,'RV rate unchanged '+i);});
 const rgba=new Uint8Array(api.radarWorkerPaint(fc,'radar',api.ownRadarColors,300000));
 points.forEach((p,i)=>{const ix=((1-Math.floor(i/2))*2+i%2)*4,hex=api.ownRadarColors[1][3],rgb=parseInt(hex.slice(1),16);eq(rgba[ix],rgb>>16,'worker red '+i);eq(rgba[ix+1],rgb>>8&255,'worker green '+i);eq(rgba[ix+2],rgb&255,'worker blue '+i);});
 const missing={...fc,amount:'AAAAAGQAAIA='};
 eq(api.ownRadarPixel(missing,points[0]).rate,0,'dry stays dry');
 eq(api.ownRadarPixel(missing,points[0]).code,0,'dry phase');
 eq(api.ownRadarPixel(missing,points[3]),null,'missing stays missing');
 const observed=api.ownRadarPixel(mock.baseFrame,points[1]);eq(observed.code,3,'measured Hymec class retained');eq(observed.estimated,false,'observed class not forecast');
 mock.frames.set(valid,{...rv,key:'fc/'+(now-30*60000)+'/35'});
 eq(api.observedRadarForecast(valid).forecast,undefined,'stale RV rejected');
 mock.frames.set(valid,{...rv,key:'fc/'+(now+60000)+'/5'});
 eq(api.observedRadarForecast(valid).forecast,undefined,'future initialization rejected');
 mock.frames.set(valid,{...rv,time:valid+300000});
 eq(api.observedRadarForecast(valid).forecast,undefined,'wrong valid time rejected');
 eq(mock.requested.length,1,'failed requests throttled');
 // The observed phase is forecast only where matched radar motion supports it.
 mock.transport={key:'observed-shift',nx:1,ny:1,flow:[0,0],valid:[1],w:2,h:2,classes:'BQUFBQ==',phaseGrid:g};
 const anchored=api.destinationRadarFrame({...rv,time:base+300000});
 points.forEach((p,i)=>{const v=api.ownRadarPixel(anchored,p);eq(v.code,5,'freezing rain follows matched observation '+i);eq(v.estimated,true,'transport marked estimated '+i);});
 const a=new Uint8Array(api.radarWorkerPaint(anchored,'radar',api.ownRadarColors,300000));
 const orange=parseInt(api.ownRadarColors[5][3].slice(1),16);
 eq(a[0],orange>>16,'anchored worker color');
 eq(a[1],orange>>8&255,'anchored worker color green');
 eq(api.ownRadarPixel({...anchored,amount:'AAAAAGQAAIA='},points[0]).code,0,'anchor never creates precipitation');
 eq(api.ownRadarPixel({...anchored,amount:'AAAAAGQAAIA='},points[3]),null,'anchor never fills nodata');
 mock.transport=null;
 eq(api.ownRadarPixel(api.destinationRadarFrame({...rv,time:base+25*60000}),points[2]).code,1,'unmatched RV without model support remains unknown');
 const fallback=api.destinationRadarFrame({...mock.baseFrame,time:valid,forecast:true,advection:{baseTime:base,lead:10,motion:{nx:1,ny:1,w:2,h:2,flow:[0,0],valid:[1]}}});
 eq(api.ownRadarPixel(fallback,points[2]).code,3,'fallback advects measured phase along with rate field');
 eq(api.ownRadarPixel(fallback,points[2]).estimated,true,'local extrapolation is not an observation');
 eq(api.ownRadarPixel(fallback,points[2]).time,valid,'local extrapolation has exact selected time');
 const nextFallback=(lead,phaseTime=base)=>api.destinationRadarFrame({...mock.baseFrame,time:base+lead*60000,forecast:true,phaseTime,
  advection:{...fallback.advection,lead}});
 eq(api.ownRadarPixel(nextFallback(30),points[2]).code,3,'same-time measured phase remains eligible through +30');
 eq(api.ownRadarPixel(nextFallback(30,base-300000),points[2]).code,1,'phase horizon ages from its own actual capture');
 const end=nextFallback(120);
 eq(api.ownRadarPixel(end,points[2]).code,1,'no long-range phase from local extrapolation');
 eq(api.ownRadarPixel(end,points[2]).rate,api.ownRadarPixel(fallback,points[2]).rate,'rate stays available without phase');
 eq(end.models.length,0,'local +120 has no model support available');
 eq(end.source.endsWith('Phase nicht verfügbar'),true,'local +120 provenance label');

 // Direct model phase is admitted only after transport is unavailable; an
 // actual measurement and the intensity/nodata masks remain untouched.
 mock.forecastModels=[{...model,time:base,d:{...model.d,model:'ICON-D2',run:new Date(base-3600000).toISOString()}}];
 const direct=api.destinationRadarFrame(rv);
 eq(direct.forecastModelPhase,true,'forecast phase fallback activated');eq(direct.models.length,1,'fresh phase model retained');
 [3,5,7,1].forEach((code,i)=>{const v=api.ownRadarPixel(direct,points[i]);eq(v.code,code,'direct model fallback '+i);eq(v.rate,12,'direct fallback retains original rate');eq(v.estimated,code>1,'model is an estimate');if(code>1)eq(v.source.includes('Phase geschätzt: ICON-D2'),true,'point provenance');});
 const directPixels=new Uint32Array(api.radarWorkerPaint(direct,'radar',api.ownRadarColors,300000));
 for(let i=0;i<points.length;i++){const code=[3,5,7,1][i],rgb=parseInt(api.ownRadarColors[code][3].slice(1),16),v=new Uint8Array(directPixels.buffer,((1-Math.floor(i/2))*2+i%2)*4,4);eq(v[0],rgb>>16,'direct worker red '+i);eq(v[1],rgb>>8&255,'direct worker green '+i);eq(v[2],rgb&255,'direct worker blue '+i);}
 const noPhase={...mock.forecastModels[0],fieldValues:{temp2:new Int16Array([50,50,50,50]),rh2:new Int16Array([90,90,90,90])},cells:new Uint8Array(4),directPhaseCells:null};
 eq(api.ownRadarPixel({...direct,models:[noPhase]},points[0]).code,1,'no direct code stays unknown');
 const hail={...mock.forecastModels[0],fieldValues:{ww:new Int16Array([89,89,89,89]),temp2:new Int16Array([50,50,50,50])},cells:new Uint8Array(4),directPhaseCells:null};
 eq(api.ownRadarPixel({...direct,models:[hail]},points[0]).code,1,'model hail potential is not itself a radar phase confirmation');
 eq(api.ownRadarPixel({...direct,models:[{...mock.forecastModels[0],time:rv.time+60000}]},points[0]).code,1,'future model valid time rejected');
 eq(api.ownRadarPixel({...direct,models:[{...mock.forecastModels[0],time:rv.time-91*60000}]},points[0]).code,1,'old model valid time rejected');
 eq(api.ownRadarPixel({...direct,forecast:false},points[0]).code,1,'not a future forecast: no model replacement');
 eq(api.ownRadarPixel({...direct,amount:'AAAAAGQAAIA='},points[0]).code,0,'fallback cannot create wet cell');
 eq(api.ownRadarPixel({...direct,amount:'AAAAAGQAAIA='},points[3]),null,'fallback cannot fill missing cell');
 const conflicting={...mock.forecastModels[0],fieldValues:{temp2:new Int16Array([-20,-20,-20,-20]),ww:new Int16Array([71,71,71,71])},cells:new Uint8Array(4),directPhaseCells:null,d:{...model.d,model:'IFS'}};
 eq(api.ownRadarPixel({...direct,models:[mock.forecastModels[0],conflicting]},points[0]).code,1,'incompatible direct model phases remain unknown');
 mock.transport={key:'observed-shift',nx:1,ny:1,flow:[0,0],valid:[1],w:2,h:2,classes:'BQUFBQ==',phaseGrid:g};
 eq(api.ownRadarPixel(api.destinationRadarFrame({...rv,time:base+300000}),points[0]).code,5,'matched transported observation remains preferred');
 return count;
}
if(typeof module!=='undefined'&&require.main===module){
 const fs=require('node:fs');console.log('PASS: '+testRadarDestination(fs.readFileSync('assets/app.js','utf8'),atob)+' radar destination regression assertions');
}
if(typeof module!=='undefined')module.exports=testRadarDestination;

async function testArchiveEdge() {
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
 const archiveSrc=fs.readFileSync('assets/satellite-timeline.js','utf8');
 const now=Date.parse('2026-12-02T20:20:00Z'), anchor=now-10*60000, edge=anchor-24*3600000;
 const legacy=[(now-24*3600000)/1000,anchor/1000], oldFrames=[(edge-600000)/1000], calls=[];
 let indexFailures=1;
 let redraw;
 const rendered=()=>new Promise(resolve=>{redraw=resolve});
 const onRender=()=>{const done=redraw;redraw=null;done?.()};
 const index={schema:1,bounds:[1,44,19,58],frames:[],radar:legacy,cth:[],phase:[],
  history:{frames:oldFrames,radar:[edge/1000],cth:[],phase:[]}};
 const ctx={Date:class extends Date {static now(){return now;}},AbortSignal,AbortController,Uint8Array,Blob,Response,JSON,setTimeout:(fn,delay)=>delay===750?fn():setTimeout(fn,delay),clearTimeout,Image:class {
   set src(v){calls.push(v);} async decode(){} naturalWidth=900; naturalHeight=700;
  },fetch:async url=>{
   calls.push(url);if(url.includes('index.json'))return indexFailures-->0?{ok:false}:{ok:true,json:async()=>index};
   return new Response(JSON.stringify({time:new Date(+url.match(/(\d+)\.json\.gz/)[1]*1000).toISOString(),grid:{},amount:'capture fixture'}));
  }};
 vm.createContext(ctx);
 const factory=vm.runInContext(archiveSrc+'\ncreateSatelliteArchive',ctx), archive=factory(onRender,x=>x);
 let pending=rendered();
 assert.equal(archive.file('radar',edge),null,'edge is loaded asynchronously');
 assert.equal(archive.pendingNear('radar',edge,10*60000),true,'still loading while index request is pending');
 await pending;
 assert.equal(calls.filter(u=>u.includes('index.json')).length,2,'transient index failure gets exactly one retry');
 pending=rendered();archive.file('radar',edge);await pending;
 assert.equal(archive.file('radar',edge)?.time,edge,'selected wall-clock older frame is not dropped or retimed');
 pending=rendered();archive.atOrBefore('frames',edge,45*60000);await pending;
 assert.equal(archive.atOrBefore('frames',edge,45*60000)?.time,edge-600000,'fallback retains actual image timestamp');
 assert.equal(archive.file('radar',now-26*3600000-300000),null,'requests further than retained buffer are refused');
 assert.equal(calls.filter(u=>u.includes('.json.gz')).length,1,'no requests outside available archive');
 // A malformed optional extension must not take legacy data offline.
 delete index.history.frames;
 const legacyArchive=factory(onRender,x=>x);
 pending=rendered();legacyArchive.latestRadar(now-20*60000);await pending;
 pending=rendered();legacyArchive.latestRadar(now-20*60000);await pending;
 assert.equal(legacyArchive.latestRadar(now-20*60000)?.time,anchor,'legacy client-visible arrays survive invalid extension');
 indexFailures=10;const unavailable=factory(onRender,x=>x);
 pending=rendered();unavailable.file('radar',edge);await pending;
 assert.equal(unavailable.pendingNear('radar',edge,10*60000),false,'terminal missing archive is not still loading');
 const attempted=calls.length;unavailable.file('radar',edge);
 assert.equal(calls.length,attempted,'short redraws must not restart exhausted retries');
}
async function testArchiveSlots(){
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
 const src=fs.readFileSync('assets/satellite-timeline.js','utf8');
 const now=Date.parse('2026-12-03T05:10:00Z'),edge=now-24*3600000,stamp=edge/1000;
 const calls=[],reserved=new Map(),index={schema:1,bounds:[1,44,19,58],frames:[],radar:[stamp],cth:[stamp-1200,stamp-600,stamp],phase:[stamp]};
 let redraw;const rendered=()=>new Promise(resolve=>{redraw=resolve});
 const factory=vm.runInNewContext(src+'\ncreateSatelliteArchive',{
  Date:class extends Date {static now(){return now;}}, AbortSignal, AbortController, Uint8Array, Blob, Response, setTimeout,clearTimeout,
  fetch:async url=>{
   if(url.includes('index.json'))return {ok:true,json:async()=>index};
   const file=new URL(url).pathname.split('/').at(-1);calls.push(file);
   return new Promise(resolve=>reserved.set(file,resolve));
  }
 });
 const archive=factory(()=>{const resolve=redraw;redraw=null;resolve?.();},x=>x);
 let pending=rendered();archive.atOrBefore('cth',edge,45*60000);await pending;
 assert.equal(archive.atOrBefore('cth',edge,45*60000),null);
 assert.equal(archive.atOrBefore('phase',edge,15*60000),null);
 assert.equal(archive.file('radar',edge),null);
 assert.deepEqual(calls,[stamp+'.cth.json.gz',stamp+'.phase.json.gz',stamp+'.json.gz']);
 archive.atOrBefore('cth',edge,45*60000);
 assert.equal(calls.length,3,'redraw while preferred request pending adds no older frames');
 pending=rendered();reserved.get(stamp+'.cth.json.gz')({ok:false});await pending;
 archive.atOrBefore('cth',edge,45*60000);
 assert.deepEqual(calls.slice(3),[(stamp-600)+'.cth.json.gz'],'verified missing exact capture permits one fallback');
 for(const resolve of reserved.values())resolve({ok:false});
}
async function testArchiveCancellation(){
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
 const src=fs.readFileSync('assets/satellite-timeline.js','utf8');
 const now=Date.parse('2026-12-03T05:10:00Z'),old=now-24*3600000,selected=now-12*3600000,live=now-10*60000;
 const toStamp=t=>t/1000;
 const index={schema:1,bounds:[1,44,19,58],frames:[toStamp(old)],radar:[old,selected,live].map(toStamp),cth:[toStamp(old)],phase:[toStamp(old)]};
 let redraws=0,imageAborts=0;
 const requests=[];
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 const factory=vm.runInNewContext(src+'\ncreateSatelliteArchive',{
  Date:class extends Date {static now(){return now;}}, AbortSignal,AbortController,Uint8Array,Blob,Response,setTimeout,clearTimeout,
  Image:class {set src(_){} decode(){return new Promise(()=>{});} removeAttribute(key){assert.equal(key,'src');imageAborts++;}},
  fetch:(url,{signal})=>{
   if(url.includes('index.json'))return Promise.resolve({ok:true,json:async()=>index});
   const file=new URL(url).pathname.split('/').at(-1);
   return new Promise((resolve,reject)=>{
    const row={file,signal,resolve};requests.push(row);
    signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true});
   });
  }
 });
 const archive=factory(()=>redraws++,x=>x);
 archive.file('radar',old);await settle();
 for(const kind of ['frames','cth','phase','radar'])archive.file(kind,old);
 assert.equal(archive.file('radar',selected),null);assert.equal(requests.length,3,'all four slots occupied (three fetches, one image)');
 const n=redraws;
 assert.equal(archive.cancelObsolete(selected),4,'far jump frees unrelated archive slots immediately');
 assert.equal(imageAborts,1,'an image download is cancelled too');
 assert.ok(requests.every(x=>x.signal.aborted));
 archive.file('radar',selected);
 assert.equal(requests.at(-1).file,toStamp(selected)+'.json.gz');
 archive.file('radar',live);
 assert.equal(archive.cancelObsolete(selected),0,'shared recent observation and selected frame retained');
 // Return to the old time before its cancellation callbacks run.
 archive.cancelObsolete(old);archive.file('radar',old);await settle();
 assert.equal(redraws,n,'cancelled generations do not repaint');
 assert.equal(archive.pending('radar',old),true,'old callbacks do not drop the replacement');
 const row=requests.at(-1);assert.equal(row.file,toStamp(old)+'.json.gz');
 row.resolve(new Response(JSON.stringify({time:new Date(old).toISOString(),grid:{},amount:'fixture'})));
 for(let i=0;i<5;i++)await settle();
 assert.equal(archive.file('radar',old)?.time,old,'capture time unchanged after returning to old slot');
 assert.equal(archive.cancelObsolete(),0,'completed imagery and a live request survive the page exit');
 requests.find(r=>r.file===toStamp(live)+'.json.gz').resolve({ok:false});
 await settle();
}
async function testArchiveRecency(){
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
 const src=fs.readFileSync('assets/satellite-timeline.js','utf8');
 const now=Date.parse('2026-12-03T05:10:00Z'),stamps=Array.from({length:10},(_,i)=>now/1000-(40-i)*300);
 const times=stamps.map(t=>t*1000),calls=[];
 const index={schema:1,bounds:[1,44,19,58],frames:[],radar:stamps,cth:[],phase:[]};
 let redraw;
 const rendered=()=>new Promise(resolve=>{redraw=resolve});
 const factory=vm.runInNewContext(src+'\ncreateSatelliteArchive',{
  Date:class extends Date {static now(){return now;}}, AbortSignal,AbortController,Uint8Array,Blob,Response,setTimeout,clearTimeout,
  fetch:async url=>{
   if(url.includes('index.json'))return {ok:true,json:async()=>index};
   const stamp=+url.match(/(\d+)\.json\.gz/)[1];
   calls.push(stamp);
   return new Response(JSON.stringify({time:new Date(stamp*1000).toISOString(),grid:{},amount:'observed packet'}));
  }
 });
 const archive=factory(()=>{const done=redraw;redraw=null;done?.();},x=>x);
 let changed=rendered();archive.file('radar',times[0]);await changed;
 const load=async t=>{changed=rendered();assert.equal(archive.file('radar',t),null);await changed;assert.equal(archive.file('radar',t)?.time,t);};
 for(const t of times.slice(0,8))await load(t);
 assert.equal(archive.file('radar',times[0])?.time,times[0],'exact read updates recency');
 assert.equal(archive.atOrBefore('radar',times[1]+60000,300000)?.time,times[1],'nearby read updates recency, returns exact captured time');
 for(const t of times.slice(8))await load(t);
 assert.equal(archive.file('radar',times[0])?.time,times[0],'exact read survives cache turnover');
 assert.equal(archive.atOrBefore('radar',times[1]+60000,300000)?.time,times[1],'nearby read survives cache turnover');
 assert.equal(calls.length,10,'warm reads do not request the network');
 await load(times[2]); assert.equal(calls.filter(s=>s===stamps[2]).length,2,'oldest unread frame evicted, decoded budget unchanged');
}
async function testArchiveCthDecode(){
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{gzipSync}=require('node:zlib');
 const src=fs.readFileSync('assets/satellite-timeline.js','utf8');
 const now=Date.parse('2026-12-05T13:30:00Z'),stamps=[0,1,2].map(i=>now/1000-i*600),calls=[];
 const grid={west:-20,south:35.02,step:.03,nx:3,ny:2};
 const make=(stamp,mode)=>({schema:1,product:'DWD-METEOSAT-CTH',time:mode===2?stamp+300:stamp,
  grid:mode===1?{...grid,nx:1000,ny:1000}:grid,cloud:mode===1?Buffer.alloc(1000000,100).toString('base64'):Buffer.from([0,24,100,101,254,255]).toString('base64')});
 let redraw;
 const rendered=()=>new Promise(resolve=>{redraw=resolve});
 const factory=vm.runInNewContext(src+'\ncreateSatelliteArchive',{
  Date:class extends Date {static now(){return now;}}, AbortSignal,AbortController,Uint8Array,Blob,Response,DecompressionStream,atob,setTimeout,clearTimeout,
  fetch:async url=>{
   if(url.includes('index.json'))return {ok:true,json:async()=>({schema:1,bounds:[1,44,19,58],frames:[],radar:[],cth:stamps,phase:[]})};
   const stamp=+url.match(/(\d+)\.cth\.json\.gz/)[1];
   calls.push(stamp);
   return new Response(gzipSync(JSON.stringify(make(stamp,stamps.indexOf(stamp)))));
  },
 });
 const archive=factory(()=>{const done=redraw;redraw=null;done?.();},()=>assert.fail('CTH should not use the radar decoder'));
 let changing=rendered();archive.file('cth',now);await changing;
 for(const stamp of stamps){
  changing=rendered();assert.equal(archive.file('cth',stamp*1000),null);await changing;
  const decoded=archive.file('cth',stamp*1000);
  if(stamp!==stamps[0])assert.equal(decoded,null,'reject uniform placeholder or wrong capture timestamp');
  else{
   assert.equal(decoded.time,now);assert.equal(decoded.source,'DWD / EUMETSAT · Meteosat CTH');
   assert.deepEqual(Array.from(decoded.values),[0,24,100,NaN,NaN,NaN]);
  }
 }
 assert.deepEqual(calls,stamps,'CTH redraws avoid duplicate successful or immediately failed fetches');
}

function testCloudInputs(){
 const fs=require('node:fs'),assert=require('node:assert/strict');
 const src=fs.readFileSync('assets/app.js','utf8');
 const start=src.indexOf('function* cloudNowcastBases('),end=src.indexOf('function cloudPrediction(',start);
 assert.ok(start>=0&&end>start,'actual cloud input selection');
 const stamp=Date.parse('2026-12-02T20:10:00Z'),footprint=[1,44,19,58],archive={img:{id:'observed image'},time:stamp-20*60000};
 const mask={grid:{west:-20,south:35.02,nx:1601,ny:933,step:.03}};
 const test=new Function('stamp','mask','archive','footprint', `
  const Date=class extends globalThis.Date {static now(){return stamp+20*60000;}};
  const satelliteLayerInfo=()=>({mask,date:new Date(stamp)});
  const currentLiveImage=()=>null, satelliteFrames={bounds:footprint,latest:()=>archive};
  const cthBounds=g=>[g.west-g.step/2,g.south-g.step/2,g.west+(g.nx-.5)*g.step,g.south+(g.ny-.5)*g.step];
  `+src.slice(start,end)+'return cloudNowcastBases;')(stamp,mask,archive,footprint);
 const layers=[...test(stamp+120*60000)];
 assert.deepEqual(layers[0],{img:null,mask,bounds:footprint,time:stamp},'continental CTH motion restricted to the supported Europe footprint');
 assert.deepEqual(layers[1],{img:archive.img,mask:null,bounds:footprint,time:archive.time},'separate GeoColour source kept at its actual measurement date');
 assert.deepEqual([...test(stamp+166*60000)],[],'stale source supplies no forecast');
 console.log('PASS: CTH motion resolution, independent GeoColour fallback and age');
}
if(require.main===module)testCloudInputs();

// Real A05 capture clocks: radar 05:05 UTC and CTH 04:40 UTC. The slider
// reaches 07:05 but the captured image would then be 145 minutes old.
{
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
 const src=fs.readFileSync('assets/app.js','utf8');
 const start=src.indexOf('function cloudPrediction('),end=src.indexOf('// Observation-only radar advection',start);
 const sat=Date.parse('2026-12-03T04:40:00Z'),slider=Date.parse('2026-12-03T07:05:00Z');
 let reads=0;
 const f=vm.runInNewContext(src.slice(start,end)+'\ncloudPrediction',{priorCth:()=>{reads++;return null;}});
 const realBase={time:sat,mask:true};
 assert.equal(f(slider,realBase),null);
 assert.equal(f(sat-1,realBase),null);
 assert.equal(f(sat+120*60000+1,realBase),null);
 assert.equal(reads,0,'Do not start archive work for an invalid extrapolation');
 assert.equal(f(sat+120*60000,realBase),null);
 assert.equal(reads,1,'Exact +120 remains eligible when real motion input can be found');
 console.log('PASS: observed cloud horizon is capped at +120 from the actual capture.');
}

// End-to-end label logic for the actual asynchronous state, without network.
if(require.main===module){
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
 const src=fs.readFileSync('assets/app.js','utf8');
 const start=src.indexOf('function timelineLabels('),end=src.indexOf('function timelineWaiting(',start);
 assert.ok(start>=0&&end>start);
 let shown=null,wide=null;const labels={};
 const el=k=>labels[k]??={};
 const ctx=vm.createContext({el,liveMinute:120,radarRasterJob:null,satelliteRvFrameReference:()=>null,satelliteRvEndpoint:()=>null,
  localTime:v=>new Date(v).toISOString().slice(11,16),timeText:v=>v.toISOString().slice(11,16),
  displayedSatelliteRadar:()=>shown?{frame:shown}:null,timelineRadarView:()=>({base:shown?{frame:shown}:null,wide:wide?{frame:wide}:null})});
 const paint=vm.runInContext(src.slice(start,end)+'\ntimelineLabels',ctx);
 const now=Date.parse('2026-12-03T09:00:00Z'), target=new Date(now+120*60000);
 const info={date:target,available:false,source:'Keine Satellitendaten · kein Nowcast'};
 const radar=()=>labels['map-overlay-data'].textContent,cloud=()=>labels['map-overlay-model'].textContent;
 paint({...info,waitingRadar:true,waitingCloud:true});
 assert.equal(radar(),'Radar lädt …');assert.equal(cloud(),'Wolkendaten laden …');
 paint(info);
 assert.equal(radar(),'Keine Radarprognose zum Zeitpunkt');assert.equal(cloud(),info.source);
 shown={key:'observed',time:now};
 paint({...info,frame:shown,hold:{time:now},available:true,source:'Letzte Satellitenmessung · Nowcast nicht verfügbar'});
 assert.equal(radar(),'Letzte Messung 09:00 · Keine Radarprognose zum Zeitpunkt');
 assert.equal(cloud(),'Letzte Satellitenmessung · Nowcast nicht verfügbar');
 assert.match(labels['map-valid'].textContent,/Radar: 09:00$/);
 shown={key:'rv',time:+target,forecast:true,source:'DWD RV · Phase nicht verfügbar'};
 paint({...info,frame:shown});assert.equal(radar(),shown.source);
 shown=null;ctx.radarRasterJob={key:'rv'};paint({...info,frame:{key:'rv',time:+target}});
 assert.equal(radar(),'Radar lädt …');
 ctx.radarRasterJob=null;ctx.liveMinute=-1440;paint(info);
 assert.equal(radar(),'Keine Radarmessung zum Zeitpunkt');
 const detail=()=>labels['map-interval'].textContent;
 assert.match(detail(),/^Keine Satellitenmessung/);
 paint({...info,waitingCloud:true});assert.match(detail(),/^Satellitenmessung wird geladen/);
 paint({...info,available:true,mask:{time:now},source:'DWD CTH'});
 assert.match(detail(),/^Wolkenmaske \(CTH\):/);assert.doesNotMatch(detail(),/GeoColour/);
 assert.match(labels['map-valid'].textContent,/Satellit: 09:00/);
 paint({...info,available:true,img:{},imageTime:now,source:'© EUMETSAT / NASA · GeoColour'});
 assert.match(detail(),/^GeoColour:/);assert.match(labels['map-valid'].textContent,/Satellit: 09:00/);
 // Historical OPERA is an independently timed observation, never a
 // fabricated DWD scan or forecast. Distinct cloud time remains visible.
 wide={key:'opera-wide',time:+target,source:'EUMETNET OPERA NIMBUS · CC BY 4.0'};
 paint({...info,available:true,img:{},imageTime:now,source:'© EUMETSAT / NASA · GeoColour'});
 assert.equal(radar(),wide.source);assert.match(labels['map-valid'].textContent,/Radar: 11:00$/);
 assert.match(detail(),/nationale Radarmessung hierzu nicht verfügbar/);
 assert.match(labels['map-view-description'].textContent,/OPERA NIMBUS/);
 shown={key:'national',time:+target,source:'DWD RY'};paint({...info,frame:shown});
 assert.equal(radar(),'DWD RY + '+wide.source);assert.match(detail(),/außerhalb des zeitgleichen DWD-Rasters/);
 console.log('PASS: archive legend distinguishes CTH, GeoColour, missing and pending without changing capture time');
 console.log('PASS: time slider exposes concluded gaps, preserves capture timestamps, and shows loading only during pending work');
}

// An echo can move by one coarse matching cell in its first lead. Keep
// its distinct observed categories on the moving echo, not on dry data.
{
 const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),vm=require('node:vm');
 const js=readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
 function cut(a,b){return js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)))}
 const w=120,h=90,obs=new Float32Array(w*h),forecast=new Float32Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const n=((x*390149+y*95863+x*y*1793)^(x*95023-y*51991))>>>0;
  obs[y*w+x]=n%5>0?0.25+(n%47)*0.07:0;
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)forecast[y*w+x]=x?obs[y*w+x-1]:0;
 const ctx=vm.createContext({atob});
 vm.runInContext(cut('function radarPhaseMotion(','function radarTransportFor(')+cut('function transportedRadarPhase(','function observationOnlyRadar(')+';this.match=radarPhaseMotion;this.phase=transportedRadarPhase;',ctx);
 const g={west:2,south:45,step:.1,nx:w,ny:h};
 const classes=Buffer.from(obs.map((v,i)=>v?(i%w<60?3:7):0)).toString('base64');
 for(let lead=5;lead<=120;lead+=5){
  const m=ctx.match(obs,forecast,w,h,lead);
  assert.ok(m.valid.some(Boolean),'matched shifted echo at +'+lead);
  const frame={grid:g,observationOnly:true,transport:{...m,phaseGrid:g,classes,lead}};
  const codes=new Set();
  for(let y=0;y<h;y++)for(let x=1;x<w;x++){
   const code=ctx.phase(frame,x,y,1);
   if(code!==1&&forecast[y*w+x]>0){
    assert.equal(code,x-1<60?3:7,'phase remains categorical at +'+lead);
    codes.add(code);
   }
  }
  assert.deepEqual([...codes].sort(),[3,7],'rain and snow coexist at +'+lead);
 }
 console.log('PASS: translated +5 echo and 23 later RV lead matches retain rain/snow classes.');
}

// Publishers need not deliver RY and HYMEC in lockstep. If latest RY
// is 10 min ahead, only an exact matching archived observation may be
// used (and it must not replace the forecast rates).
{
 const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),vm=require('node:vm');
 const js=readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
 const start=js.indexOf('const radarTransportCache='),end=js.indexOf('function transportedRadarPhase(',start);
 const g={west:2,south:45,step:.1,nx:120,ny:90,scale:.01,missing:-32768};
 const mk=(stamp,forecast=false)=>({time:stamp,amount:'observed field',grid:g,forecast});
 const pt=Date.parse('2026-12-19T14:10:00Z'),time=pt+15*60000;
 const phase={time:new Date(pt).toISOString(),classes:'observed classes',grid:g};
 let archive=null,requests=0;
 const ctx=vm.createContext({Date:class extends Date{static now(){return time;}},radarPhaseData:phase,ownRadarFresh:()=>true,
  ownRadarObservation:()=>({rateSources:[{...mk(pt+10*60000),rateFactor:12,priority:0}]}),
  satelliteFrames:{file:(type,stamp)=>{requests++;assert.equal(type,'radar');assert.equal(stamp,pt);return archive;}},
  packedCell:(_,i)=>i%5>0?10+((i*390149)^(i*95023))%5:0,
  withinObservedRadarPhaseHorizon:()=>true});
 vm.runInContext(js.slice(start,end)+';this.compute=radarTransportFor;',ctx);
 ctx.radarPhaseMotion=(a,b,w,h,lead)=>({valid:[1],w,h});
 const f={...mk(time,true),observationOnly:true,key:'test'};
 assert.equal(ctx.compute(f),null,'No phase from an ineligible RY scan');
 archive=mk(pt,true);
 assert.equal(ctx.compute(f),null,'Archived forecast cannot substitute for observed RY');
 archive=mk(pt+60*1000);
 assert.equal(ctx.compute(f),null,'Wrong archived timestamp cannot substitute');
 archive=mk(pt);
 assert.equal(ctx.compute(f)?.classes,phase.classes,'Exact archived observed pair restores phase');
 assert.equal(ctx.compute(f)?.lead,15);
 assert.equal(requests,5);
 // Reloading after providers publish new scans must not relabel an
 // already-issued RV sequence, even if the new scan is still fresh.
 const futurePhase={...phase,time:new Date(pt+10*60000).toISOString(),classes:'new classes'};
 ctx.radarPhaseData=futurePhase;
 const anchored={...f,key:'anchored',phaseAnchor:pt};
 ctx.satelliteFrames.atOrBefore=(kind,anchor,skew)=>{
  assert.equal(kind,'phase');assert.equal(anchor,pt);assert.equal(skew,5*60000);
  return {value:phase,time:pt};
 };
 assert.equal(ctx.compute(anchored)?.classes,phase.classes,'forecast stays tied to its observation hour');
 ctx.satelliteFrames.atOrBefore=()=>null;
 assert.equal(ctx.compute(anchored),null,'missing historical phase cannot be filled with a later scan');
 ctx.satelliteFrames.atOrBefore=()=>({value:{...phase,time:new Date(pt-10*60000).toISOString()}});
 assert.equal(ctx.compute(anchored),null,'outside the co-time limit stays unknown');
 console.log('PASS: independently updated scans restore matched observed phase without using later or out-of-window observations.');
}

 // Sparse RV echoes: a failed coarse match no longer erases all short-lead
 // phase support. The forecast's own quantitative wet mask stays decisive.
 {
  const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
  const js=fs.readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
  const cut=(a,b)=>{const x=js.indexOf(a),y=js.indexOf(b,x);assert.ok(x>=0&&y>x);return js.slice(x,y)};
  const defs=cut('function diagnoseLiquidPhase(','function precipitationTier(')+cut('function phaseCodeFromModel(','const radarTypeNames=')+
   cut('function radarProfilePhase(','const radarTransportCache=')+
   cut('const radarTransportCache=','function observationOnlyRadar(')+
   cut('function radarAdvectedIndex(','let radarMotionState=')+
   cut('function radarPackedSelection(','function rememberRadarRaster(')+
   cut('const RADAR_SOURCE_TOLERANCE_MS=','function radarPacketPhase(')+
   cut('function radarSourceCell(','function pointRadarAt(')+
   cut('function ownRadarPixel(','function drawOwnRadarSymbols(')+
   cut('const ownRadarColors=','function ownRadarFresh(')+
   cut('function liveMaxMinute(','function liveBaseHour(')+cut('function selectLiveNowcast(','const liveGrid=')+cut('function satelliteRvEndpoint(','function satelliteRvTimelineMax(');
  const g={west:2,south:45,step:.01,nx:4,ny:2,scale:.01,missing:-32768},now=Date.parse('2026-12-25T23:55:00Z'),base=now-300000;
  const pack=a=>{const b=Buffer.alloc(a.length*2);a.forEach((v,i)=>b.writeInt16LE(v,i*2));return b.toString('base64')};
  const source={grid:g,time:base,priority:0,source:'DWD RADOLAN',rateFactor:12,amount:pack([10,20,0,-32768,5,10,10,10])};
  const phase={grid:g,time:new Date(base).toISOString(),classes:Buffer.from([3,7,3,7,5,6,255,2]).toString('base64')};
  const ctx=vm.createContext({atob,Date:class extends Date{static now(){return now;}},radarPhaseData:phase,ownRadarObservation:()=>({rateSources:[source]}),satelliteFrames:{file:()=>null},withinObservedRadarPhaseHorizon:()=>true,
    packedCell:(s,i)=>Buffer.from(s,'base64').readInt16LE(i*2),nowcastLayers:new Set(['radar','types','snowfall']),realLiveEnabled:true,liveLayer:'radar',liveMinute:0,liveHourlyMode:()=>false,radarBaseTime:()=>base,satelliteRvRun:null,satelliteTimelineAnchor:null,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),stopPlay:()=>{},scheduleMap:()=>{}});
  vm.runInContext(defs+';this.api={radarTransportFor,transportedRadarPhase,ownRadarPixel,radarWorkerPaint,ownRadarColors,liveMaxMinute,selectLiveNowcast};',ctx);
  const {api}=ctx;
  ctx.radarPhaseMotion=()=>({nx:1,ny:1,w:4,h:2,flow:new Int8Array(2),valid:new Uint8Array(1)});
  const fc={grid:g,time:now,phaseAnchor:base,key:'rv/5',forecast:true,observationOnly:true,amount:pack([10,10,10,10,10,10,0,-32768])};
  const t=api.radarTransportFor(fc);assert.ok(t?.stationaryAmount,'co-timed national RY supports first lead');
  assert.equal(t.stationaryAmount.length,4*Math.ceil(g.nx*g.ny*2/3),'only one original bounded rate packet');
  const cloned=structuredClone(t);assert.equal(cloned.stationaryAmount,t.stationaryAmount,'worker can clone bounded evidence');
  const f={...fc,transport:t},expected=[3,7,1,1,1,6,0,null];
  for(let i=0;i<8;i++){const point=[g.west+i%4*g.step,g.south+Math.floor(i/4)*g.step],pixel=api.ownRadarPixel(f,point);
   if(expected[i]===null){assert.equal(pixel,null);continue;}
   assert.equal(pixel.code,expected[i],'point phase '+i);assert.equal(Math.round(pixel.rate*100),i===6?0:120,'rate unchanged '+i);
   if(expected[i]>1)assert.equal(pixel.estimated,true,'forecast phase marked estimated');
  }
  for(const mode of ['radar','types','snowfall']){
   const p=new Uint32Array(api.radarWorkerPaint(f,mode,api.ownRadarColors,300000));
   for(let i=0;i<8;i++){let out=(1-Math.floor(i/4))*4+i%4;
    if(expected[i]===null||expected[i]===0||mode==='snowfall'&&![6,7].includes(expected[i]))assert.equal(p[out],0,mode+' transparent '+i);
    else{const rgb=parseInt(api.ownRadarColors[expected[i]][mode==='types'?2:1].slice(1),16),want=new Uint32Array(new Uint8Array([rgb>>16,rgb>>8&255,rgb&255,224]).buffer)[0];assert.equal(p[out],want,mode+' phase colour '+i);}
   }
  }
  assert.equal(api.transportedRadarPhase({...f,observationOnly:false},0,0,7),7,'valid model phase never overwritten');
  assert.equal(api.radarTransportFor({...fc,time:base+15*60000,key:'rv/15'}),null,'later leads not anchored by stationary overlap');
  source.priority=1;source.source='OPERA';
  assert.equal(api.radarTransportFor({...fc,key:'rv/opera',phaseAnchor:NaN}),null,'non-national source cannot construct stationary evidence');
  source.priority=0;source.source='DWD RADOLAN';source.time=base-300000;
  assert.equal(api.radarTransportFor({...fc,key:'rv/skew'}),null,'noncoincident observations cannot construct stationary evidence');
  for(const layer of ['radar','types','snowfall']){ctx.liveLayer=layer;ctx.realLiveEnabled=true;assert.equal(api.liveMaxMinute(),120);api.selectLiveNowcast(120);assert.equal(ctx.liveMinute,120);ctx.realLiveEnabled=false;assert.equal(api.liveMaxMinute(),90);api.selectLiveNowcast(120);assert.equal(ctx.liveMinute,90);}
  assert.match(js,/end\.textContent='\+'\+max\+' Min\. · Prognose'/,'jump label follows actual controls');
  assert.match(js,/selectLiveNowcast\(liveMaxMinute\(\)\)/,'forward jump supports +120');
  assert.match(js,/liveMinute>=liveMaxMinute\(\)/,'prefetch continues through +120');
  console.log('PASS: sparse observed phase and unchanged RV intensity across point/radar/types/snowfall, national/time/bounds, worker clone, no phase beyond +5, and +120 real/+90 demo controls.');
 }

 // The actual mode tab itself must agree with the selectable forecast horizon.
 {
  const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
  const js=fs.readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
  const cut=(a,b)=>{const x=js.indexOf(a),y=js.indexOf(b,x);assert.ok(x>=0&&y>x);return js.slice(x,y)};
  const nodes=new Map(),el=id=>{
   if(!nodes.has(id))nodes.set(id,{classList:{toggle(){}},attrs:{},span:{},querySelector(){return this.span},setAttribute(name,value){this.attrs[name]=value},removeAttribute(name){delete this.attrs[name]}});
   return nodes.get(id);
  };
  const ctx=vm.createContext({el,document:{querySelectorAll:()=>[]},Date,mapSource:'live',terrainMode:'weather-relief',liveHasDayTabs:()=>true,liveHourlyMode:()=>false,nowcastLayers:new Set(['radar','types','snowfall']),imageLayers:new Set(['satellite']),liveLayer:'types',realLiveEnabled:true,liveMinute:0,liveScenario:'winter',liveTimeBases:{winter:Date.UTC(2026,11,26)},radarBaseTime:()=>Date.UTC(2026,11,26),satelliteRvRun:null,refreshSatelliteRvHorizon:()=>{},clamp:(v,a,b)=>Math.max(a,Math.min(v,b))});
  vm.runInContext(cut('function liveMaxMinute(','function liveBaseHour(')+cut('function syncLiveTimeControls(){','function advanceLiveTime(){')+cut('function satelliteRvEndpoint(','function satelliteRvTimelineMax(')+';this.sync=syncLiveTimeControls;',ctx);
  for(const layer of ['radar','types','snowfall']){
   ctx.liveLayer=layer;
   for(const real of [true,false]){
    ctx.realLiveEnabled=real;ctx.sync();const minutes=real?120:90;
    assert.equal(el('map-radar-nowcast').innerHTML,'Kurzfrist<br>'+minutes+' Min.');
    assert.equal(el('map-nowcast-forward').textContent,'+'+minutes+' Min. · Prognose');
    assert.equal(el('map-time').max,minutes);
   }
  }
  console.log('PASS: radar mode tab, forward label and slider agree in all three modes (+120 live/+90 demo).');
 }

 // Short persistence beyond +5 requires homogeneous observed wet support
 // throughout a 9x9 source neighbourhood. It remains an estimate only.
 {
  const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
  const js=fs.readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
  const cut=(a,b)=>{const x=js.indexOf(a),y=js.indexOf(b,x);assert.ok(x>=0&&y>x);return js.slice(x,y)};
  const defs=cut('function diagnoseLiquidPhase(','function precipitationTier(')+cut('function phaseCodeFromModel(','const radarTypeNames=')+
   cut('function radarProfilePhase(','const radarTransportCache=')+
   cut('const radarTransportCache=','function observationOnlyRadar(')+
   cut('function radarAdvectedIndex(','let radarMotionState=')+
   cut('function radarPackedSelection(','function rememberRadarRaster(')+
   cut('const RADAR_SOURCE_TOLERANCE_MS=','function radarPacketPhase(')+
   cut('function radarSourceCell(','function pointRadarAt(')+
   cut('function ownRadarPixel(','function drawOwnRadarSymbols(')+
   cut('const ownRadarColors=','function ownRadarFresh(');
  const g={west:2,south:45,step:.01,nx:11,ny:11,scale:.01,missing:-32768},n=g.nx*g.ny,now=Date.parse('2026-12-24T14:10:00Z'),base=now-900000;
  const pack=a=>{const b=Buffer.alloc(a.length*2);a.forEach((v,i)=>b.writeInt16LE(v,i*2));return b.toString('base64')};
  const source={grid:g,time:base,priority:0,source:'DWD RADOLAN',rateFactor:12,amount:pack(Array(n).fill(10))};
  const phase={grid:g,time:new Date(base).toISOString(),classes:Buffer.alloc(n,3).toString('base64')};
  const ctx=vm.createContext({atob,Date:class extends Date{static now(){return now;}},radarPhaseData:phase,ownRadarObservation:()=>({rateSources:[source]}),satelliteFrames:{file:()=>null},withinObservedRadarPhaseHorizon:()=>true,
    packedCell:(s,i)=>Buffer.from(s,'base64').readInt16LE(i*2)});
  vm.runInContext(defs+';this.api={radarTransportFor,transportedRadarPhase,radarStablePhaseMask,ownRadarPixel,radarWorkerPaint,ownRadarColors};',ctx);
  const {api}=ctx;
  ctx.radarPhaseMotion=()=>({nx:1,ny:1,w:11,h:11,flow:new Int8Array(2),valid:new Uint8Array(1)});
  const point=(x,y)=>[g.west+x*g.step,g.south+y*g.step];
  const baseFrame={grid:g,phaseAnchor:base,key:'rv',forecast:true,observationOnly:true,amount:pack(Array(n).fill(10))};
  for(const lead of [10,15]){
   const f={...baseFrame,key:'rv/'+lead,time:base+lead*60000};
   const t=api.radarTransportFor(f);assert.ok(t?.stationaryAmount,'co-timed national stationary support');
   assert.ok(t.stationaryKey,'cache key includes source time and grid');
   const frame={...f,transport:t},raw=atob(t.stationaryAmount),phaseRaw=atob(t.classes),mask=api.radarStablePhaseMask(t.stationaryAmount,phaseRaw,t.phaseGrid,t.stationaryKey);
   assert.equal(mask.byteLength,n,'one byte per source cell, bounded cache');assert.equal(api.radarStablePhaseMask(t.stationaryAmount,phaseRaw,t.phaseGrid,t.stationaryKey),mask,'same immutable source shares one mask');
   for(let y=0;y<g.ny;y++)for(let x=0;x<g.nx;x++){
    const expected=x>=4&&y>=4&&x<g.nx-4&&y<g.ny-4?3:1;
    assert.equal(api.transportedRadarPhase(frame,x,y,1),expected,'point lookup');
    assert.equal(api.transportedRadarPhase(frame,x,y,1,phaseRaw,raw),expected,'chunked painting fallback');
    assert.equal(api.transportedRadarPhase(frame,x,y,1,phaseRaw,null,mask),expected,'worker mask');
    const pixel=api.ownRadarPixel(frame,point(x,y));assert.equal(pixel.code,expected);assert.equal(Math.round(pixel.rate*100),120);if(expected===3)assert.equal(pixel.estimated,true);
   }
   for(const mode of ['radar','types','snowfall']){
    const pixels=new Uint32Array(api.radarWorkerPaint(frame,mode,api.ownRadarColors,300000));
    for(let y=0;y<g.ny;y++)for(let x=0;x<g.nx;x++){const out=(g.ny-1-y)*g.nx+x,code=x>=4&&y>=4&&x<g.nx-4&&y<g.ny-4?3:1;
     const rgb=parseInt(api.ownRadarColors[code][mode==='types'?2:1].slice(1),16),want=mode==='snowfall'?0:new Uint32Array(new Uint8Array([rgb>>16,rgb>>8&255,rgb&255,224]).buffer)[0];assert.equal(pixels[out],want);
    }
   }
   assert.equal(api.transportedRadarPhase({...frame,observationOnly:false},5,5,7),7,'valid model classification preserved');
   assert.equal(api.ownRadarPixel({...frame,amount:pack(Array.from({length:n},(_,i)=>i===60?0:10))},point(5,5)).code,0,'no precipitation created');
   assert.equal(api.ownRadarPixel({...frame,amount:pack(Array.from({length:n},(_,i)=>i===60?-32768:10))},point(5,5)),null,'no missing data filled');
  }
  assert.equal(api.radarTransportFor({...baseFrame,key:'rv/20',time:base+20*60000}),null,'no stationary support beyond +15');
  assert.equal(api.radarTransportFor({...baseFrame,key:'rv/unanchored',phaseAnchor:NaN,time:base+10*60000}),null,'no longer stationary support without exact forecast origin');
  const wetDry=pack(Array.from({length:n},(_,i)=>i===12?0:10));
  const unknown=Buffer.alloc(n,3);unknown[12]=255;
  const conflict=Buffer.alloc(n,3);conflict[12]=7;
  for(const [amount,classes] of [[wetDry,phase.classes],[source.amount,unknown.toString('base64')],[source.amount,conflict.toString('base64')],[source.amount,Buffer.alloc(n,5).toString('base64')]]){
   const f={...baseFrame,time:base+600000,transport:{nx:1,ny:1,w:11,h:11,valid:new Uint8Array(1),flow:new Int8Array(2),phaseGrid:g,lead:10,stationaryAmount:amount,classes}};
   const mask=api.radarStablePhaseMask(amount,atob(classes),g);
   assert.equal(api.transportedRadarPhase(f,5,5,1),1,'dry, unknown, phase boundary or freezing stays unknown');
   assert.equal(mask[60],0,'worker agrees');
  }
  const snowy=Buffer.alloc(n,7).toString('base64'), snowMask=api.radarStablePhaseMask(source.amount,atob(snowy),g,'new-source');
  assert.equal(snowMask[60],7,'new source invalidates mask; snow remains snow');
  const corrected=api.radarStablePhaseMask(source.amount,atob(phase.classes),g,'new-source');assert.equal(corrected[60],3,'same timestamp/key with changed source phase invalidates mask');assert.notEqual(corrected,snowMask);
  assert.equal(api.radarStablePhaseMask(wetDry,atob(phase.classes),g,'new-source')[60],0,'same timestamp/key with changed observed rain-rate invalidates mask');
  console.log('PASS: homogeneous 9x9 observed phase at +10/+15; point, worker and chunked fallback agree; no extrapolation across phase boundaries or missing/dry data; no model override, +20 remains unsupported.');
 }

 // A matched displacement is not proof of unchanged ground phase when
 // the original wet RY/Hymec pair independently shows a liquid/solid
 // phase boundary at the destination. Reject only that conflicting estimate.
 {
  const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
  const js=fs.readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
  const cut=(a,b)=>{const x=js.indexOf(a),y=js.indexOf(b,x);assert.ok(x>=0&&y>x);return js.slice(x,y)};
  const defs=cut('function diagnoseLiquidPhase(','function precipitationTier(')+cut('function phaseCodeFromModel(','const radarTypeNames=')+
   cut('function radarProfilePhase(','const radarTransportCache=')+
   cut('const radarTransportCache=','function observationOnlyRadar(')+
   cut('function radarAdvectedIndex(','let radarMotionState=')+
   cut('function radarPackedSelection(','function rememberRadarRaster(')+
   cut('const RADAR_SOURCE_TOLERANCE_MS=','function radarPacketPhase(')+
   cut('function radarSourceCell(','function pointRadarAt(')+
   cut('function ownRadarPixel(','function drawOwnRadarSymbols(')+
   cut('const ownRadarColors=','function ownRadarFresh(');
  const g={west:2,south:45,step:.01,nx:11,ny:11,scale:.01,missing:-32768},n=g.nx*g.ny,now=Date.parse('2026-12-24T14:10:00Z'),base=now-900000;
  const pack=a=>{const b=Buffer.alloc(a.length*2);a.forEach((v,i)=>b.writeInt16LE(v,i*2));return b.toString('base64')};
  const source={grid:g,time:base,priority:0,source:'DWD RADOLAN',rateFactor:12,amount:pack(Array(n).fill(10))};
  const phase={grid:g,time:new Date(base).toISOString(),classes:Buffer.from(Array.from({length:n},(_,i)=>i%g.nx<5?3:7)).toString('base64')};
  const ctx=vm.createContext({atob,Date:class extends Date{static now(){return now;}},radarPhaseData:phase,ownRadarObservation:()=>({rateSources:[source]}),satelliteFrames:{file:()=>null},withinObservedRadarPhaseHorizon:()=>true,
    packedCell:(s,i)=>Buffer.from(s,'base64').readInt16LE(i*2)});
  vm.runInContext(defs+';this.api={radarTransportFor,transportedRadarPhase,ownRadarPixel,radarWorkerPaint,ownRadarColors};',ctx);
  const {api}=ctx;
  ctx.radarPhaseMotion=()=>({nx:1,ny:1,w:11,h:11,flow:new Int8Array([2,0]),valid:new Uint8Array([1])});
  const point=(x,y)=>[g.west+x*g.step,g.south+y*g.step];
  const baseFrame={grid:g,phaseAnchor:base,key:'rv',forecast:true,observationOnly:true,amount:pack(Array(n).fill(10))};
  for(const lead of [10,15,20,25,30]){
   const f={...baseFrame,key:'rv/'+lead,time:base+lead*60000};
   const t=api.radarTransportFor(f);assert.equal(t.boundaryGuard,true,'exact national co-timed source at +'+lead);assert.equal(t.boundaryAmount,source.amount);assert.equal(t.stationaryAmount,null,'no duplicate source packet when all motion blocks good');
   const frame={...f,transport:t},raw=atob(t.boundaryAmount),phaseRaw=atob(t.classes);
   const p=api.ownRadarPixel(frame,point(6,5));
   assert.equal(p.code,1,'incompatible liquid/solid source phases stay unknown');assert.equal(Math.round(p.rate*100),120,'RV rate untouched');
   assert.equal(api.transportedRadarPhase(frame,6,5,1,phaseRaw,raw),1,'chunked painting agrees');
   assert.equal(api.ownRadarPixel(frame,point(3,5)).code,3,'same phase over displacement is preserved');
   assert.equal(api.ownRadarPixel({...frame,transport:{...t,boundaryGuard:false}},point(6,5)).code,3,'guard is only changed output');
   for(const mode of ['radar','types','snowfall']){
    const pixels=new Uint32Array(api.radarWorkerPaint(frame,mode,api.ownRadarColors,300000));
    const out=(g.ny-1-5)*g.nx+6,rgb=parseInt(api.ownRadarColors[1][mode==='types'?2:1].slice(1),16),want=mode==='snowfall'?0:new Uint32Array(new Uint8Array([rgb>>16,rgb>>8&255,rgb&255,224]).buffer)[0];assert.equal(pixels[out],want,'worker has same uncertain phase and keeps rain-rate tier');
   }
   assert.equal(api.transportedRadarPhase({...frame,observationOnly:false},6,5,3),3,'known model phase is never overridden by the guard');
   const dry=pack(Array.from({length:n},(_,i)=>i===61?0:10)),missing=pack(Array.from({length:n},(_,i)=>i===61?-32768:10));
   for(const amount of [dry,missing])assert.equal(api.transportedRadarPhase({...frame,transport:{...t,boundaryAmount:amount}},6,5,1),3,'no conflict inferred from dry/missing destination observation');
   const unknown=Buffer.from(t.classes,'base64');unknown[61]=255;assert.equal(api.transportedRadarPhase({...frame,transport:{...t,classes:unknown.toString('base64')}},6,5,1),3,'no conflict inferred from unknown phase');
   const freezing=Buffer.from(t.classes,'base64');freezing[59]=5;assert.equal(api.transportedRadarPhase({...frame,transport:{...t,classes:freezing.toString('base64')}},6,5,1),5,'freezing rain handling unchanged');
   assert.equal(api.ownRadarPixel({...frame,amount:pack(Array.from({length:n},(_,i)=>i===61?0:10))},point(6,5)).code,0,'no precipitation created');
   assert.equal(api.ownRadarPixel({...frame,amount:pack(Array.from({length:n},(_,i)=>i===61?-32768:10))},point(6,5)),null,'no missing data filled');
  }
  assert.equal(api.radarTransportFor({...baseFrame,key:'rv/5',time:base+300000}).boundaryGuard,false,'existing +5 output preserved');
  assert.equal(api.radarTransportFor({...baseFrame,key:'rv/35',time:base+35*60000}).boundaryGuard,false,'guard limited to observed phase horizon');
  assert.equal(api.radarTransportFor({...baseFrame,key:'rv/unanchored',phaseAnchor:NaN,time:base+10*60000}).boundaryGuard,false,'exact origin required');
  source.priority=1;source.source='OPERA';
  assert.equal(api.radarTransportFor({...baseFrame,key:'rv/opera',phaseAnchor:NaN,time:base+10*60000}).boundaryGuard,false,'non-national source cannot establish conflict');
  console.log('PASS: independently measured wet phase boundary rejects only conflicting estimated liquid/solid motion; same phase, valid model, freezing, dry/missing and +5 controls preserved.');
 }

// Reproduce the actual 26 Dec 02:31 MEZ observation/RV clock skew. The
// chronology remains observation-relative; reveal the official last frame
// without suppressing a potentially valid independent advection to +120.
if(require.main===module){
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
 const src=fs.readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
 const cut=(a,b)=>{const x=src.indexOf(a),y=src.indexOf(b,x);assert.ok(x>=0&&y>x);return src.slice(x,y)};
 const run=Date.parse('2026-12-26T01:25:00Z'),obs=Date.parse('2026-12-26T01:30:00Z');
 let clock=obs+60000,observation=obs,shown=null,redraws=0,stops=0,requests=0;
 const nodes=new Map(),el=id=>{
  if(!nodes.has(id))nodes.set(id,{classList:{toggle(){}},attrs:{},span:{},querySelector(){return this.span},setAttribute(name,value){this.attrs[name]=value},removeAttribute(name){delete this.attrs[name]}});
  return nodes.get(id);
 };
 const mock={radarData:null};
 const ctx=vm.createContext({el,document:{querySelectorAll:()=>[]},Date:class extends Date{static now(){return clock;}},mapSource:'live',terrainMode:'weather-relief',liveHasDayTabs:()=>false,liveHourlyMode:()=>false,nowcastLayers:new Set(['radar','types','snowfall']),imageLayers:new Set(['satellite']),liveLayer:'satellite',realLiveEnabled:true,liveMinute:0,satelliteRadarAnchorFrame:null,satelliteRadarLive:()=>({time:observation}),radarBaseTime:()=>observation,
 localTime:v=>new Date(v).toISOString().slice(11,16),timeText:v=>new Date(v).toISOString().slice(11,16),
 workerNowcast:()=>{requests++;return Promise.resolve(mock.radarData)},scheduleMap:()=>redraws++,stopPlay:()=>stops++,cancelUnusedSatelliteHistory:()=>{},radarRasterJob:null,
 displayedSatelliteRadar:()=>shown?{frame:shown}:null,timelineRadarView:()=>({base:shown?{frame:shown}:null,wide:null})});
 vm.runInContext(cut('let satelliteRvRun=null','let lastNowcastPointCheck=')+cut('let satelliteTimelineAnchor=null','function cthBounds(')+cut('function liveMaxMinute(','function liveBaseHour(')+cut('function syncLiveTimeControls(){','function advanceLiveTime(){')+cut('function timelineLabels(','function timelineWaiting(')+';this.api={satelliteTime,satelliteRvEndpoint,satelliteRvTimelineMax,selectSatelliteRvEnd,refreshSatelliteRvHorizon,noteSatelliteRvRun,satelliteRvFrameReference,liveMaxMinute,syncLiveTimeControls,timelineLabels};',ctx);
 const a=ctx.api;
 assert.equal(a.satelliteTime(),obs);
 a.syncLiveTimeControls();
 assert.equal(el('map-time').max,120,'source unavailable does not restrict independent advection');
 assert.equal(el('map-nowcast-key').hidden,true);
 ctx.liveMinute=5;
 assert.equal(a.satelliteTime(),obs+300000,'first forward step does not go back to older RV start');
 assert.equal(a.noteSatelliteRvRun(run),true);
 a.syncLiveTimeControls();
 assert.equal(a.satelliteTime(),obs+300000,'late-arriving source metadata does not retime current target');
 assert.equal(el('map-time').max,120,'official shorter horizon does not hide possible independent +120 fallback');
 assert.equal(el('map-nowcast-key').hidden,false);
 assert.equal(el('map-nowcast-forward').textContent,'RV +120 Min. · 03:25');
 assert.match(el('map-nowcast-forward').attrs['aria-label'],/115 Minuten ab Zeitregler-Basis/);
 assert.equal(a.satelliteRvEndpoint(obs).offset,115);
 a.selectSatelliteRvEnd();assert.equal(ctx.liveMinute,115);assert.equal(a.satelliteTime(),run+120*60000);
 shown={key:'fc/'+run+'/120/observed-nowcast/none',forecast:true,time:run+120*60000,source:'DWD RV · Radarprognose · Phase nicht verfügbar'};
 a.timelineLabels({date:new Date(shown.time),frame:shown,available:true,hold:{time:run-900000},source:'Letzte Satellitenmessung · Nowcast nicht verfügbar'});
 assert.equal(el('map-time-label').textContent,'03:25 · +115 min · RV +120 min');
 assert.equal(el('map-overlay-data').textContent,shown.source);
 assert.match(el('map-interval').textContent,/DWD RV · Basis 01:25 · Vorhersage \+120 Min/);
 ctx.liveMinute=120;assert.equal(a.satelliteTime(),obs+120*60000);
 shown={key:'measurement',forecast:false,time:obs,source:'DWD RY'};
 a.timelineLabels({date:new Date(a.satelliteTime()),frame:shown,available:true,hold:{time:run-900000},source:'Letzte Satellitenmessung · Nowcast nicht verfügbar'});
 assert.match(el('map-overlay-data').textContent,/Letzte Messung 01:30 · Keine Radarprognose zum Zeitpunkt/);
 assert.match(el('map-interval').textContent,/Letzter veröffentlichter DWD-RV-Zeitschritt: 03:25 \(\+120 Min. ab 01:25, \+115 Min. ab Zeitregler-Basis\)/);
 // A valid independent local advection to the selected absolute +120 remains visible.
 shown={key:'fallback-advected',forecast:true,time:a.satelliteTime(),source:'Radar-Nowcast · Ersatz: Messfeldfortschreibung'};
 a.timelineLabels({date:new Date(shown.time),frame:shown,available:true,source:'Cloud independently unavailable'});
 assert.equal(el('map-overlay-data').textContent,shown.source);
 assert.match(el('map-interval').textContent,/Gewählter Zeitpunkt liegt danach/);
 // Equal clocks, then a later genuine RV cycle with the chronology unchanged.
 clock=obs+6*60000;
 assert.equal(a.noteSatelliteRvRun(obs),true);
 assert.equal(a.satelliteRvEndpoint(obs).offset,120);
 a.syncLiveTimeControls();assert.equal(el('map-nowcast-key').hidden,true);
 assert.equal(a.noteSatelliteRvRun(obs+300000),true);
 assert.equal(a.satelliteTime(),obs+7200000);
 assert.equal(a.satelliteRvEndpoint(obs).offset,125);
 a.syncLiveTimeControls();assert.equal(el('map-time').max,125);
 a.selectSatelliteRvEnd();assert.equal(ctx.liveMinute,125);
 assert.equal(a.satelliteTime(),obs+125*60000);
 assert.equal(a.noteSatelliteRvRun(run),false,'out-of-order responses cannot roll back metadata');
 // An older history query and its timestamp still use the observation anchor.
 ctx.liveMinute=-1440;assert.equal(a.satelliteTime(),obs-1440*60000);
 a.timelineLabels({date:new Date(a.satelliteTime()),source:'Keine Satellitenmessung',available:false});
 assert.doesNotMatch(el('map-interval').textContent,/DWD-RV-Zeitschritt/);
 // Missing/stale/future/malformed source clock never creates a new endpoint.
 clock=obs+31*60000;
 assert.equal(a.satelliteRvEndpoint(obs),null);
 assert.equal(a.satelliteRvTimelineMax(),120);
 assert.equal(a.noteSatelliteRvRun(clock+300000),false);
 assert.equal(a.noteSatelliteRvRun(clock-1),false);
 assert.equal(a.satelliteRvFrameReference({key:'fc/'+run+'/120',forecast:true,time:run+120*60000}),null);
 assert.equal(a.satelliteRvFrameReference({key:'fc/'+clock+'/120',forecast:true,time:clock+120*60000+300000}),null);
 ctx.liveMinute=0;observation=clock-60000;
 assert.equal(a.satelliteTime(),observation);
 assert.equal(a.satelliteRvEndpoint(observation),null);
 assert.ok(stops>=2&&redraws>=2);
 console.log('PASS: observed 01:30 / RV 01:25 replay, +5/+115/+120, separate source clocks, actual fallback, source alignment/lead/history and stale rejection.');
}

// Run archive watchdog after synchronous radar regressions.
if(require.main===module){
 const timeout=setTimeout(()=>{console.error('Archive regression timed out');process.exitCode=1;},5000);
 testArchiveEdge().then(testArchiveSlots).then(testArchiveCancellation).then(testArchiveRecency).then(testArchiveCthDecode).then(()=>console.log('PASS: archive clock lag, timestamp integrity, legacy compatibility, fair slots, fast scrubbing, cancellation isolation, bounded cache recency, and CTH gzip/missing/opaque integrity')).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>clearTimeout(timeout));
}


// Real 27 Dec 03:39 MEZ clock mismatch: the immutable DWD RV run 02:30Z
// contains 24 frames through 04:30Z, but RY had advanced to 02:35Z.
// A fixed typed-radar anchor prevents silent retiming when data refresh.
if(require.main===module){
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
 const src=fs.readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
 const cut=(a,b)=>{const x=src.indexOf(a),y=src.indexOf(b,x);assert.ok(x>=0&&y>x);return src.slice(x,y)};
 const run=Date.parse('2026-12-27T02:30:00Z'),obs=Date.parse('2026-12-27T02:35:00Z');
 let clock=obs+300000,observation=obs;
 const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,{classList:{toggle(){}},attrs:{},span:{},querySelector(){return this.span},setAttribute(n,v){this.attrs[n]=v},removeAttribute(n){delete this.attrs[n]}});return nodes.get(id)};
 const ctx=vm.createContext({el,document:{querySelectorAll:()=>[]},Date:class extends Date{static now(){return clock;}},mapSource:'live',terrainMode:'weather-relief',liveHasDayTabs:()=>true,liveHourlyMode:()=>false,nowcastLayers:new Set(['radar','types','snowfall']),imageLayers:new Set(['satellite']),liveLayer:'types',realLiveEnabled:true,liveMinute:0,liveRadarDaily:false,satelliteTimelineAnchor:null,satelliteRvRun:run,radarBaseTime:()=>observation,refreshSatelliteRvHorizon:()=>{},scheduleMap:()=>{},stopPlay:()=>{},clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),localTime:v=>new Date(v).toISOString().slice(11,16)});
 vm.runInContext(cut('function liveMaxMinute(','function liveBaseHour(')+cut('function selectLiveNowcast(','const liveGrid=')+cut('function syncLiveTimeControls(){','function advanceLiveTime(){')+cut('function realLiveTime(){','const satelliteFrames=')+cut('function satelliteRvEndpoint(','function satelliteRvTimelineMax(')+cut('function satelliteRvFrameReference(','function refreshSatelliteRvHorizon(')+';this.api={typedRadarTime,typedRadarRvEndpoint,typedRadarTimelineMax,selectTypedRadarRvEnd,selectLiveNowcast,syncLiveTimeControls,setLiveTimelineMinute,realLiveTime,typedRadarSelectedLeadLabel};',ctx);
 const a=ctx.api;
 for(const layer of ['radar','types','snowfall']){
  ctx.liveLayer=layer;observation=obs;ctx.satelliteRvRun=run;a.setLiveTimelineMinute(0);assert.equal(+a.realLiveTime(),obs);
  a.syncLiveTimeControls();assert.match(el('map-nowcast-forward').textContent,/RV \+120 Min\. · 04:30/);assert.match(el('map-nowcast-forward').attrs['aria-label'],/115 Minuten ab Zeitregler-Basis/);assert.equal(el('map-nowcast-now').hidden,false);assert.equal(el('map-time').max,120);
  a.setLiveTimelineMinute(5);assert.equal(+a.realLiveTime(),obs+300000);
  observation=obs+300000;assert.equal(+a.realLiveTime(),obs+300000,'incoming RY never shifts selected slot');
  for(let offset=5;offset<=115;offset+=5){a.setLiveTimelineMinute(offset);assert.equal(+a.realLiveTime(),obs+offset*60000);assert.ok((+a.realLiveTime()-run)/60000<=120);}
  a.selectTypedRadarRvEnd();assert.equal(ctx.liveMinute,115);assert.equal(+a.realLiveTime(),run+120*60000);
  assert.equal(a.typedRadarSelectedLeadLabel({key:'fc/'+run+'/120',forecast:true,time:run+120*60000}),'04:30 · +115 Min. · RV +120 Min.');
  assert.equal(a.typedRadarSelectedLeadLabel(null),'+115 Min.');
  a.selectLiveNowcast(120);assert.equal(+a.realLiveTime(),obs+120*60000,'independent observation-relative +120 remains selectable, without false RV claim');assert.ok(+a.realLiveTime()>a.typedRadarRvEndpoint().end);
  a.selectLiveNowcast(0);assert.equal(+a.realLiveTime(),observation,'return to zero adopts actual new observation');
  a.setLiveTimelineMinute(-5);assert.equal(+a.realLiveTime(),observation-300000);a.setLiveTimelineMinute(0);
 }
 observation=obs;clock=obs+10*60000;ctx.satelliteRvRun=obs+300000;a.syncLiveTimeControls();assert.equal(el('map-time').max,125);a.selectTypedRadarRvEnd();assert.equal(+a.realLiveTime(),ctx.satelliteRvRun+120*60000);assert.equal(ctx.liveMinute,125);
 clock=obs+60*60000;assert.equal(a.typedRadarRvEndpoint(),null,'expired RV cannot be advertised');assert.equal(a.selectTypedRadarRvEnd(),false);
 a.setLiveTimelineMinute(0);ctx.realLiveEnabled=false;assert.equal(a.typedRadarTimelineMax(),120);assert.equal(vm.runInContext('liveMaxMinute()',ctx),90);
 console.log('PASS: 27 Dec authentic RY/RV source clocks, actual official +120 endpoint, non-retiming scrubbing, zero/latest, history, newer/expired cycles, three typed modes and unchanged demo horizon.');
}

// A temperature-only first and second model must not consume the two phase
// input loading slots. The fallback's physical weather codes are useful even
// while higher-resolution observations are still coming in. Keep source
// priority and missing-field uncertainty as before once valid data arrive.
if(require.main===module){
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
 const src=fs.readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
 const cut=(a,b)=>{const x=src.indexOf(a),y=src.indexOf(b,x);assert.ok(x>=0&&y>x);return src.slice(x,y)};
 const defs=cut('function diagnoseLiquidPhase(','function precipitationTier(')+cut('function phaseCodeFromModel(','const radarTypeNames=')+cut('const radarModelCellCache=','const radarTransportCache=');
 const at=Date.parse('2026-12-27T02:40:00Z'),run='2026-12-27T00:00:00Z',h=2,grid={west:5,south:46.25,step:1,nx:4,ny:1,scale:.1,missing:-32768};
 // Actual IFS 18Z .25 fallback at lead6, four original sampled values used
 // as a compact synthetic grid: rain, explicit freezing, snow, and dry.
 const actual={temp2:Int16Array.from([43,-59,-72,41]),dew:Int16Array.from([41,-72,-89,26]),rh2:Int16Array.from([983,909,873,900]),ptype:Int16Array.from([1,3,5,0])};
 const make=(model,loaded)=>({model,file:model,run,generated:run,grid,scales:{ptype:1},hours:[h],frames:{[h]:Object.fromEntries(['temp2','dew','rh2','ptype','ww','orog','t950','z950','t925','z925'].map(k=>[k,true]))},nativeMap:true,decoded:new Map(loaded.map(k=>[h+'/'+k,actual[k]]))});
 const replay=(ready1,ready2,available,directOnly=false)=>{
  const d2=make('ICON-D2',ready1),eu=make('ICON-EU',ready2),ifs=make('IFS',[]),calls=[];const models={'ICON-D2':[d2],'ICON-EU':[eu],IFS:[ifs],GFS:[]};
  const ctx=vm.createContext({Date:class extends Date{static now(){return at;}},mapModelRuns:model=>models[model],modelRuns:()=>[],modelAgeLimit:()=>24,mapLeadTime:(d,h)=>Date.parse(d.run)+h*3600000,prepareLiveArea:()=>{},fetchNativeMapFields:(d,p,h)=>{calls.push(d.model+'/'+p.id);if(d===ifs&&available&&actual[p.id])d.decoded.set(h+'/'+p.id,actual[p.id])},fetchNativeMapModel:()=>{}});
  vm.runInContext(defs+';this.choose=radarPhaseModels;this.phase=radarModelPhase;',ctx);
  const modelsOut=ctx.choose(at,true,directOnly);return {sources:Array.from(modelsOut,m=>m.d.model),calls,codes:[0,1,2,3].map(x=>ctx.phase(modelsOut,grid.west+x,grid.south))};
 };
 const delayed=replay(['temp2'],['temp2'],true);assert.deepEqual(delayed.sources,['IFS']);assert.ok(delayed.calls.some(s=>s.startsWith('IFS/')));assert.deepEqual(delayed.codes,[3,5,7,3]);assert.ok(delayed.calls.includes('ICON-D2/t950'));assert.ok(!delayed.calls.some(s=>/^(ICON-EU|IFS)\/(orog|[tz]9)/.test(s)),'additional expensive profile requests remain bounded');
 const missing=replay(['temp2'],['temp2'],false);assert.deepEqual(missing.sources,[]);assert.deepEqual(missing.codes,[1,1,1,1]);
 const ready=replay(['temp2','rh2'],['temp2','dew'],true);assert.deepEqual(ready.sources,['ICON-D2','ICON-EU']);assert.ok(!ready.calls.some(s=>s.startsWith('IFS/')));
 const direct=replay(['temp2','rh2'],['temp2','dew'],true,true);assert.deepEqual(direct.sources,['IFS']);assert.ok(direct.calls.some(s=>s.startsWith('IFS/')),'direct-only timeline must not let thermodynamic fields starve a valid native model phase');
 console.log('PASS: incomplete phase input cannot starve original fallback fields; explicit freezing/snow retained, genuinely missing stays unknown; complete primary sources unchanged.');
}
{
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');const src=fs.readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
 const defs=src.slice(src.indexOf('function precipitationRateText('),src.indexOf('function liveLegend('));const fmt=src.match(/const localFormat=.+?;/)[0];const display=src.match(/const displayValue=.+?;/)[0];
 const ctx=vm.createContext({liveLayer:'types',realLiveEnabled:true,liveMinute:5,solarLayers:new Set(),imageLayers:new Set(),realLiveInfo:()=>({available:true,radar:true,date:new Date()}),readyRadarFrame:()=>({forecast:true}),ownRadarFrame:()=>({}),ownRadarPixel:()=>({code:3,rate:.24,estimated:true,source:'RV'}),radarTypeNames:{3:'Regen',0:'Trocken'},temperatureText:x=>String(x)});
 vm.runInContext(fmt+defs+display+';this.rate=precipitationRateText;this.sample=liveSampleText;this.label=radarSampleLabel;this.display=displayValue;',ctx);
 assert.equal(ctx.rate(.24),'0,2');assert.equal(ctx.rate(.72),'0,7');assert.equal(ctx.rate(.04),'unter 0,1');assert.equal(ctx.rate(0),'0');assert.equal(ctx.rate(NaN),'—');assert.equal(ctx.rate(-.01),'—');assert.equal(ctx.display(.24,'mm/h'),'0,2');assert.equal(ctx.display(3.2,'km/h'),'3');assert.equal(ctx.sample(7.84,47.877),'Regen · geschätzt · 0,2 mm/h · RV');assert.equal(ctx.label({code:3,rate:.24,estimated:true}),'Regen (geschätzt) · 0,2 mm/h');assert.equal(ctx.label({code:0,rate:0}),'Trocken · 0 mm/h');assert.equal(ctx.label({rate:NaN}),'Keine Messung');
 console.log('PASS positive source RV 0.02 mm/5 min (=0.24 mm/h) remains positive in live point label, model rate, zero and missing distinct');
}

// Live immutable source clocks checked 27 Dec 15:10 UTC: current RY and RV
// 15:05 UTC; CTH and GeoColour archive 14:40 UTC. Test actual source timing
// with isolated fixture rasters (not a claim of live browser verification).
if(require.main===module){
 const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
 const src=fs.readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
 const cut=(a,b)=>{const x=src.indexOf(a),y=src.indexOf(b,x);assert.ok(x>=0&&y>x);return src.slice(x,y)};
 const run=Date.parse('2026-12-27T15:05:00Z'),cth=Date.parse('2026-12-27T14:40:00Z'),step=300000;
 let clock=run+3*step,obsTime=run,phaseTime=run,archived=null,cloudCapture={time:cth,value:{time:cth}},imageCapture={time:cth,value:{image:'actual14:40'}},prediction=null;
 const frames=new Map(),brightness=new Map(),radarReads=[];
 const ctx=vm.createContext({
  Date:class extends Date{static now(){return clock}},
  liveLayer:'radar',liveMinute:0,typedRadarAnchor:null,
  radarBaseTime:()=>obsTime,ownRadarObservation:()=>({time:obsTime,forecast:false,key:'observed'}),
  nowcastMapFrames:frames,brightRadarFrames:new Map(),brightForecastFrames:brightness,ownRadarCache:new Map(),
  ownRadarWithModels:x=>x,ownRadarFresh:()=>false,radarNowcastData:null,
  satelliteFrames:{file:(k,t)=>{radarReads.push([k,t]);return archived?.time===t?archived:null},atOrBefore:(k,t,tol)=>k==='phase'?{time:run,value:{time:new Date(run).toISOString()}}:imageCapture, bounds:[1,44,19,58]},
  radarPhaseData:{time:new Date(run+step).toISOString()},
  WeatherObservation:{cloudField:()=>({time:cth})},rememberCth:()=>{},priorCth:()=>cloudCapture,
  currentLiveImage:()=>null,prepareLiveImage:()=>null,cloudNowcastBases:function*(){yield {time:cth}},cloudPrediction:()=>prediction,
  drawObservedField:(a,b,id,selected)=>ctx.drawn=selected,drawSatelliteOverlay:()=>{},
 });
 vm.runInContext(cut('function ownRadarFrame(','function ownRadarPixel(')+cut('function radarTransportInput(','function radarTransportFor(')+cut('function radarCloudAt(','let temperatureMapHistoryCache=')+';this.api={ownRadarFrame,radarTransportInput,radarCloudAt,drawSatelliteClouds};',ctx);
 // A forward slot is originally a forecast, then displayed in history
 // only after returning to zero and selecting an actual archived scan.
 const target=run+step,rv={key:'fc/'+run+'/5',time:target,forecast:true,amount:'actual RV'};
 frames.set(target,rv);ctx.typedRadarAnchor=run;ctx.liveMinute=5;
 assert.equal(ctx.api.ownRadarFrame(new Date(target)).phaseAnchor,run);
 obsTime=run+2*step;assert.equal(ctx.api.ownRadarFrame(new Date(target)).forecast,true,'frozen forward clock retained after new RY');
 ctx.typedRadarAnchor=obsTime;ctx.liveMinute=-5;
 assert.equal(ctx.api.ownRadarFrame(new Date(target)),null,'cached forecast cannot become historic observation');
 archived={time:target,forecast:false,amount:'actual RY',key:'archive'};
 assert.equal(ctx.api.ownRadarFrame(new Date(target)).amount,'actual RY');
 archived={time:run,forecast:false,amount:'actual RY',key:'archive'};
 const phase=ctx.api.radarTransportInput({...rv,time:run+2*step,key:'fc/'+run+'/10'}, {rateSources:[{time:run+step,priority:0,amount:'later RY'}]},clock);
 assert.equal(phase.phaseTime,run,'later Hymec scan cannot recolor already-issued RV');
 assert.equal(phase.source.time,run);
 assert.equal(ctx.api.radarCloudAt(run,false),null,'14:40 cloud capture cannot silently overlay 15:05 RY');
 const old=ctx.api.radarCloudAt(cth+step,false);assert.equal(old.mask.time,cth);
 ctx.api.drawSatelliteClouds({}, {},old);assert.equal(ctx.drawn.time,cth,'renderer uses selected archive mask, not current live global mask');
 assert.equal(ctx.api.radarCloudAt(run+step,true),null,'forecast has no fake observation fallback');
 prediction={time:run+step,imageTime:cth,canvas:{}};
 assert.equal(ctx.api.radarCloudAt(run+step,true).prediction.time,run+step);
 assert.equal(ctx.api.radarCloudAt(run+2*step,true),null,'nonmatching cloud prediction refused');
 console.log('PASS: actual 27 Dec RY/RV 15:05Z versus CTH/GeoColour 14:40Z, fixed forecast/phase anchor, exact history preferred, cloud validity and selected cloud raster.');
}

// Presentation abbreviates known provider chains only. Timing, missing data,
// retained old captures, uncertainty and the existing RV calculations stay.
{
 const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),vm=require('node:vm');
 const src=readFileSync(process.env.RADAR_APP||'assets/app.js','utf8');
 const start=src.indexOf('function compactMapSourceLabels('),end=src.indexOf('function updateFullMapLabels(',start);
 const compact=vm.runInNewContext(src.slice(start,end)+';compactMapSourceLabels');
 let v=compact('satellite','Meteosat CTH · beobachtungsbasierte Wolkenfortschreibung','DWD RV · Phase nicht verfügbar','Vorhersage · 12:00');
 assert.equal(v.model,'Wolkenprognose · geschätzt');assert.equal(v.data,'Radarprognose · Art offen');
 v=compact('satellite','Letzte Satellitenmessung · Nowcast nicht verfügbar','Letzte Messung 09:00 · Keine Radarprognose zum Zeitpunkt','Vorhersage · 12:00');
 assert.equal(v.model,'Letzte Satellitenmessung · Nowcast nicht verfügbar');assert.equal(v.data,'Letzte Messung 09:00 · Keine Radarprognose zum Zeitpunkt');
 v=compact('satellite','Keine Satellitenmessung zum Zeitpunkt','Radar lädt …','Rückblick');
 assert.equal(v.model,'Keine Satellitenmessung zum Zeitpunkt');assert.equal(v.data,'Radar lädt …');
 v=compact('radar','Eigenes Radar · DWD RY + OPERA NIMBUS · Phase: HymecNG','Eigenes Radar','Radar-Messung: 09:00');
 assert.equal(v.model,'Radar-Messung');assert.equal(v.data,'Eigenes Radar');
 v=compact('radar','Eigenes Radar · Radar-Nowcast · Ersatz: Messfeldfortschreibung','Eigenes Radar','Radarprognose: 09:00');
 assert.equal(v.model,'Radarprognose · geschätzt');
 console.log('PASS: compact source labels keep uncertainty, real timestamps and missing/fallback status');
}
