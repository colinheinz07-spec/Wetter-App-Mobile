'use strict';
// GeoColour and RADOLAN have independent availability. Files are addressed by
// verified UTC capture time. Fallback captures keep their own timestamps.
function createSatelliteArchive(scheduleMap,decodeRadarPoints){
const satelliteArchive = 'https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/mobile-satellite-archive/';
const archiveCache = new Map();
// Keep the decoded-entry budget unchanged, but give recent reads/completions
// priority over old captures. Pending and failed entries never gain recency.
function cachedArchiveFile(key,entry){
 if(!entry?.value)return null;
 archiveCache.delete(key);
 archiveCache.set(key,entry);
 return entry.value;
}
let archiveIndex, archiveIndexChecked = -Infinity, archiveIndexPending = false;
const retentionMs = 26*3600000;
const validStamps = (list,step,max)=>Array.isArray(list)&&list.length<=max&&list.every(t=>Number.isInteger(t)&&t%step===0);
function validatedArchiveIndex(d){
 if(d?.schema!==1||String(d.bounds)!=='1,44,19,58'||!validStamps(d.frames,600,160)||!validStamps(d.radar,300,310)||
    (d.cth!==undefined&&!validStamps(d.cth,300,289))||(d.phase!==undefined&&!validStamps(d.phase,300,289)))return null;
 const h=d.history;
 if(!h||!validStamps(h.frames,600,157)||!validStamps(h.radar,300,313)||!validStamps(h.cth,300,313)||!validStamps(h.phase,300,313))return d;
 // Make each source independent and preserve captures from a valid legacy list.
 const extended={...d};
 for(const kind of ['frames','radar','cth','phase']){
  const stamps=[...new Set([...(d[kind]||[]),...h[kind]])].sort((a,b)=>a-b);
  if(stamps.length<=(kind==='frames'?157:313))extended[kind]=stamps;
 }
 return extended;
}

function loadSatelliteIndex(){
 if(archiveIndexPending || Date.now()-archiveIndexChecked<60000)return;
 archiveIndexPending=true;
 archiveIndexChecked=Date.now();
 (async()=>{
  for(let attempt=0;attempt<2;attempt++){
   try{
    const stamp=attempt?Date.now():Math.floor(Date.now()/60000);
    const res=await fetch(satelliteArchive+'index.json?v='+stamp,{signal:AbortSignal.timeout(12000)});
    if(res.ok){const d=validatedArchiveIndex(await res.json());if(d){archiveIndex=d;return;}}
   }catch{}
   if(attempt===0)await new Promise(resolve=>setTimeout(resolve,750));
  }
 })().finally(()=>{archiveIndexPending=false;archiveIndexChecked=Date.now();scheduleMap()});
}
function decodeArchiveCloud(packet,stamp){
 const g=packet.grid;
 if(packet.schema!==1||packet.product!=='DWD-METEOSAT-CTH'||packet.time!==stamp||!g||!Number.isInteger(g.nx)||!Number.isInteger(g.ny)||g.nx<2||g.ny<2||g.nx*g.ny>2000000||![g.west,g.south,g.step].every(Number.isFinite)||g.step!==.03||typeof packet.cloud!=='string'||packet.cloud.length!==4*Math.ceil(g.nx*g.ny/3))throw Error('Invalid CTH archive');
 const b=atob(packet.cloud);
 if(b.length!==g.nx*g.ny)throw Error('Invalid CTH raster');
 // Indexed writes avoid a JavaScript callback per cell on the map UI thread.
 const values=new Float32Array(b.length);
 let allOpaque=b.length>=1000000;
 for(let i=0;i<b.length;i++){
  const v=b.charCodeAt(i);
  if(v!==100)allOpaque=false;
  values[i]=v<=100?v:NaN;
 }
 if(allOpaque)throw Error('Uniform opaque CTH placeholder');
 return {grid:g,values,time:stamp*1000,kind:'satellite',source:'DWD / EUMETSAT · Meteosat CTH'};
}
async function readArchiveFile(kind,stamp,signal){
 if(kind==='frames'){
  const img=new Image();img.crossOrigin='anonymous';
  let onAbort;
  try{
   const cancelled=new Promise((_,reject)=>{
    onAbort=()=>{img.removeAttribute('src');reject(Error('Satellite archive image cancelled'));};
    signal.addEventListener('abort',onAbort,{once:true});
   });
   img.src=satelliteArchive+stamp+'.jpg?v='+Math.floor(Date.now()/300000);
   await Promise.race([img.decode(),cancelled]);
  }finally{signal.removeEventListener('abort',onAbort);}
  if(img.naturalWidth!==900||img.naturalHeight!==700)throw Error('Unexpected satellite geometry');
  return img;
 }
 const r=await fetch(satelliteArchive+stamp+(kind==='cth'?'.cth.json.gz':kind==='phase'?'.phase.json.gz':'.json.gz')+'?v='+Math.floor(Date.now()/300000),{signal});
 if(!r.ok)throw Error('Missing radar scan');
 const bytes=await r.arrayBuffer(),header=new Uint8Array(bytes);
 if(signal.aborted)throw Error('Obsolete satellite archive selection');
 const body=new Blob([bytes]).stream();
 const packet=await new Response(header[0]===31&&header[1]===139?body.pipeThrough(new DecompressionStream('gzip')):body).json();
 if(signal.aborted)throw Error('Obsolete satellite archive selection');
 if(kind==='cth')return decodeArchiveCloud(packet,stamp);
 if(kind==='phase'){const g=packet.grid;if(packet.schema!==1||packet.product!=='HymecNG'||Date.parse(packet.time)!==stamp*1000||!g||!Number.isInteger(g.nx)||!Number.isInteger(g.ny)||g.nx<2||g.ny<2||g.nx*g.ny>3000000||g.missing!==255||![g.west,g.south,g.step].every(Number.isFinite)||g.step<=0||typeof packet.classes!=='string'||packet.classes.length!==4*Math.ceil(g.nx*g.ny/3))throw Error('Invalid HymecNG archive');return packet;}
 const data=decodeRadarPoints(packet);
 if(Date.parse(data.time)!==stamp*1000)throw Error('Mismatched radar observation');
 return {time:stamp*1000,grid:data.grid,amount:data.amount,key:'archive/'+stamp,source:'DWD RADOLAN RY',forecast:false};
}
function archiveFile(kind,time){
 loadSatelliteIndex();
 const stamp=time/1000;
 if(!Number.isInteger(stamp)||stamp%(kind==='frames'?600:300)!==0||!['frames','radar','cth','phase'].includes(kind))return null;
 // The index is published separately from the objects. For a recent scan,
 // try the timestamped file even while the index is loading or lagging.
 if(Date.now()-time>retentionMs||time>Date.now())return null;
 if(!archiveIndex?.[kind]?.includes(stamp)&&(kind==='cth'||kind==='phase'||Date.now()-time>45*60000))return null;
 const key=kind+'/'+stamp, existing=archiveCache.get(key);
 if(existing?.value)return cachedArchiveFile(key,existing);
 if(existing && (existing.pending || Date.now()-existing.started<15000))return null;
 if([...archiveCache.values()].filter(e=>e.pending).length>=4)return null;
 const controller=new AbortController(),entry={started:Date.now(),pending:true,value:null,controller};
 archiveCache.set(key,entry);
 const timeout=setTimeout(()=>controller.abort(),20000);
 readArchiveFile(kind,stamp,controller.signal).then(v=>{if(!controller.signal.aborted)entry.value=v;}).catch(()=>{}).finally(()=>{
  clearTimeout(timeout);
  // A cancelled slot can already have been replaced after dragging back.
  // Its completion must not evict, repaint or otherwise touch the new request.
  if(archiveCache.get(key)!==entry)return;
  entry.pending=false;
  cachedArchiveFile(key,entry);
  for(const [k,e] of archiveCache){if(archiveCache.size<=8)break;if(!e.pending)archiveCache.delete(k)}
  scheduleMap();
 });
 return null;
}
function atOrBefore(kind,time,maxAge){
 loadSatelliteIndex();
 const step=kind==='frames'?600000:300000,exact=Math.floor(time/step)*step;
 const stamps=(archiveIndex?.[kind]||[]).filter(t=>t*1000<=time&&time-t*1000<=maxAge).sort((a,b)=>b-a);
 const candidates=[...new Set([...(time-exact<=maxAge?[exact]:[]),...stamps.slice(0,3).map(t=>t*1000)])];
 // One pending request per source for this target. Do not take all archive
 // slots from radar/phase just to prefetch unseen cloud fallbacks.
 let requested=false;
 for(const t of candidates){
  const key=kind+'/'+t/1000,entry=archiveCache.get(key);
  if(entry?.value)return {value:cachedArchiveFile(key,entry),time:t};
  if(entry?.pending){requested=true;continue;}
  if(requested)continue;
  const value=archiveFile(kind,t);if(value)return {value,time:t};
  requested=!!archiveCache.get(key)?.pending;
 }
 return null;
}
// Read-only consumer for the day summary: never starts a download or
// touches the map's bounded request/cache budget.
function cachedWithin(kind,start,end){return [...archiveCache.entries()].flatMap(([key,entry])=>{const [source,stamp]=key.split('/'),time=Number(stamp)*1000;return source===kind&&entry?.value&&time>=start&&time<end?[{time,value:entry.value}]:[];}).sort((a,b)=>a.time-b.time);}
function latest(minimumTime){
 loadSatelliteIndex();
 const stamp=archiveIndex?.frames.at(-1);
 if(!stamp || stamp*1000<minimumTime || stamp*1000>Date.now())return null;
 const img=archiveFile('frames',stamp*1000);
 return img?{img,time:stamp*1000}:null;
}
function latestRadar(minimumTime){
 loadSatelliteIndex();
 const stamp=archiveIndex?.radar.filter(t=>t*1000<=Date.now()&&t*1000>=minimumTime).at(-1);
 return stamp?archiveFile('radar',stamp*1000):null;
}
// Keep nearby fallback captures and requests shared by the live map.
// Only pending work is removed; a completed capture stays reusable.
function cancelObsolete(target=null){
 const now=Date.now(),history=Number.isFinite(target);
 let cancelled=0;
 for(const [key,entry] of archiveCache){
  if(!entry.pending)continue;
  const [kind,stamp]=key.split('/'),time=Number(stamp)*1000;
  const liveAge=kind==='radar'||kind==='phase'?25:105;
  const oldest=kind==='frames'||kind==='cth'?45:kind==='radar'?10:5;
  const wanted=history?(time>=target-oldest*60000&&time<=target+10*60000):(time>=now-liveAge*60000&&time<=now);
  // The newest radar or phase packet can also serve the live warnings.
  const shared=(kind==='radar'||kind==='phase')&&time>=now-20*60000&&time<=now;
  if(wanted||shared)continue;
  archiveCache.delete(key);
  entry.controller.abort();
  cancelled++;
 }
 return cancelled;
}
function pendingNear(kind,time,maxAge){
 if(archiveIndexPending)return true;
 for(const [key,entry] of archiveCache){
  if(!entry.pending||!key.startsWith(kind+'/'))continue;
  const age=time-Number(key.slice(kind.length+1))*1000;
  if(age>=0&&age<=maxAge)return true;
 }
 return false;
}
return {file:archiveFile,atOrBefore,cachedWithin,latest,latestRadar,cancelObsolete,pendingNear,pending(kind,time){return archiveIndexPending||Boolean(archiveCache.get(kind+'/'+time/1000)?.pending)},get bounds(){return archiveIndex?.bounds||[1,44,19,58]}};
}
