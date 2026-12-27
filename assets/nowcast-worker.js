// Keep the nationwide, 24-frame RV JSON (roughly 83 MB uncompressed) off
// the UI thread. Return only a point series or an explicitly requested scan.
let dataset=null,loading=null,checked=0;
function valid(d){
 const g=d?.grid;if(d?.schema!==1||d.product!=='RV'||d.intervalMinutes!==5||!Number.isFinite(Date.parse(d.time))||!g||!Number.isInteger(g.nx)||!Number.isInteger(g.ny)||g.nx<2||g.ny<2||g.nx*g.ny>3000000||g.scale!==.01||g.missing!==-32768||!Number.isFinite(g.west)||!Number.isFinite(g.south)||!(g.step>0))return false;
 // The split publisher and main-thread decoder both require all 24 slots.
 // A partial compatibility mirror must not hide a complete subsequent source.
 const len=4*Math.ceil(g.nx*g.ny*2/3);
 for(let h=5;h<=120;h+=5)if(typeof d.frames?.[h]!=='string'||d.frames[h].length!==len)return false;
 return true;
}
const fresh=(d,now)=>d&&Date.parse(d.time)<=now&&now-Date.parse(d.time)<=25*60000;
async function load(urls,now){
 if(loading){const d=await loading;return fresh(d,now)?d:null;}
 if(now-checked<60000)return fresh(dataset,now)?dataset:null;
 checked=now;
 loading=(async()=>{for(const url of urls)try{
  const r=await fetch(url,{signal:AbortSignal.timeout(30000),cache:'default',credentials:'omit'});if(!r.ok)continue;
  const raw=await r.arrayBuffer(),b=new Uint8Array(raw);
  const d=b[0]===31&&b[1]===139?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(raw));
  if(valid(d)&&fresh(d,now)){dataset=d;return d}
 }catch{}return fresh(dataset,now)?dataset:null})().finally(()=>{loading=null});
 return loading;
}
function sample(s,n){
 const i=n*2,offset=Math.floor(i/3)*4,shift=i%3;
 const b=atob(s.slice(offset,offset+(shift===2?8:4)));
 return btoa(b.slice(shift,shift+2));
}
function pointPacket(d,p){
 const g=d.grid,x=Math.round((p[0]-g.west)/g.step),y=Math.round((p[1]-g.south)/g.step);
 if(x<0||x>=g.nx||y<0||y>=g.ny)return null;
 const frames={},len=4*Math.ceil(g.nx*g.ny*2/3);for(let h=5;h<=120;h+=5)if(typeof d.frames?.[h]==='string'&&d.frames[h].length===len)frames[h]=sample(d.frames[h],y*g.nx+x);
 return {schema:1,product:'RV',intervalMinutes:5,time:d.time,grid:{...g,west:g.west+x*g.step,south:g.south+y*g.step,nx:1,ny:1},frames,pointOnly:true};
}

// Independent frames avoid allocating the nationwide 24-frame JSON on a
// mobile map request. The legacy packet remains a compatibility fallback.
let splitIndex=null,splitIndexPending=null,splitChecked=0;
const splitFrames=new Map(),splitPending=new Map();
async function readJson(url,timeout=15000){
 const r=await fetch(url,{signal:AbortSignal.timeout(timeout),cache:'default',credentials:'omit'});
 if(!r.ok)throw Error('RV HTTP '+r.status);
 const raw=await r.arrayBuffer(),b=new Uint8Array(raw);
 return b[0]===31&&b[1]===139?new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(raw));
}
function validSplitIndex(d,now){
 const g=d?.grid;
 return d?.schema===1&&d.product==='RV-split'&&d.intervalMinutes===5&&fresh(d,now)&&g&&Number.isInteger(g.nx)&&Number.isInteger(g.ny)&&g.nx>=2&&g.ny>=2&&g.nx*g.ny<=3000000&&g.scale===.01&&g.missing===-32768&&Number.isFinite(g.west)&&Number.isFinite(g.south)&&g.step>0&&Array.isArray(d.leads)&&d.leads.length===24&&d.leads.every((n,i)=>n===(i+1)*5);
}
async function loadSplitIndex(root,now){
 if(splitIndexPending){const d=await splitIndexPending;return validSplitIndex(d,now)?d:null;}
 if(now-splitChecked<30000)return validSplitIndex(splitIndex,now)?splitIndex:null;
 splitChecked=now;
 splitIndexPending=(async()=>{
  try{const d=await readJson(root+'index.json?t='+Math.floor(now/30000),8000);if(validSplitIndex(d,now)){splitIndex=d;return d;}}
  catch{}
  return validSplitIndex(splitIndex,now)?splitIndex:null;
 })().finally(()=>{splitIndexPending=null});
 return splitIndexPending;
}
async function splitFrame(root,now,time){
 const idx=await loadSplitIndex(root,now);if(!idx)return null;
 const run=Date.parse(idx.time),lead=(time-run)/60000,g=idx.grid;
 if(!idx.leads.includes(lead))return null;
 const key=run+'/'+lead;
 if(splitFrames.has(key))return splitFrames.get(key);
 if(splitPending.has(key))return splitPending.get(key);
 if(splitPending.size>=3)return null;
 const task=(async()=>{
  try{
   const d=await readJson(root+Math.floor(run/1000)+'-'+lead+'.json.gz');
   if(d?.schema!==1||d.product!=='RV-frame'||d.intervalMinutes!==5||d.time!==idx.time||d.lead!==lead||!['west','south','step','nx','ny','scale','missing'].every(k=>d.grid?.[k]===g[k])||typeof d.amount!=='string'||d.amount.length!==4*Math.ceil(g.nx*g.ny*2/3))return null;
   const f={time,grid:g,amount:d.amount,source:'RV · Prognose',forecast:true,key:'fc/'+run+'/'+lead};
   splitFrames.set(key,f);while(splitFrames.size>3)splitFrames.delete(splitFrames.keys().next().value);return f;
  }catch{return null;}
 })().finally(()=>splitPending.delete(key));
 splitPending.set(key,task);return task;
}


// Optional diagnostic: a corrupt or unavailable field never invalidates RV.
function rollingHourPoint(tile,x,y){
 const q=tile.rollingHourDiagnostic,g=tile.grid,t=q?.grid,limits=[15,25,40,60,90],fields=['count','completeWindows','threshold15Windows','threshold25Windows','threshold40Windows','threshold60Windows','threshold90Windows',...Array.from({length:6},(_,i)=>['maxHundredthsMmAfter'+i*5,'maxEndLeadAfter'+i*5]).flat()],stride=76;
 if(q?.schema!==1||q.product!=='RV-RY-rolling-hour-diagnostic'||q.time!==tile.time||q.intervalMinutes!==60||q.forecastStepMinutes!==5||q.waterEquivalent!==true||q.phaseConfirmed!==false||q.encoding!=='row-rle-i32-suffix-v1'||!t||t.missing!==-1||!['west','south','step','nx','ny','scale'].every(k=>t[k]===g[k])||JSON.stringify(q.fields)!==JSON.stringify(fields)||JSON.stringify(q.thresholds)!==JSON.stringify(limits)||!Array.isArray(q.rows)||q.rows.length!==g.ny||!Array.isArray(q.observedLeads)||q.observedLeads.length>12||!q.observedLeads.every((h,i,a)=>Number.isInteger(h)&&h>=-55&&h<=0&&h%5===0&&(!i||a[i-1]<h)))return null;
 const row=q.rows[y];if(typeof row!=='string'||row.length>4*Math.ceil(g.nx*stride/3))return null;
 try{
  const b=atob(row);if(!b.length||b.length%stride)return null;
  const read=i=>b.charCodeAt(i)|b.charCodeAt(i+1)<<8|b.charCodeAt(i+2)<<16|b.charCodeAt(i+3)<<24;
  let pos=0,found=null,possible=0;
  for(let h=5;h<=120;h+=5){let ok=true;for(let t=h-55;t<=0;t+=5)if(!q.observedLeads.includes(t))ok=false;if(ok)possible|=1<<(h/5-1);}
  for(let i=0;i<b.length;i+=stride){
   const count=read(i),complete=read(i+4),hits=limits.map((_,j)=>read(i+8+j*4));
   if(count<=0||pos+count>g.nx||complete<0||(complete&~possible)!==0||hits.some((v,j)=>v<0||(v&~(j?hits[j-1]:complete))!==0))return null;
   const maxima=[];
   for(let j=0;j<6;j++){
    const max=read(i+28+j*8),end=read(i+32+j*8),mask=complete&~((1<<j)-1);
    if(max< -1||max>32767*12||(!mask&&(max!==-1||end!==0))||(mask&&(max<0||end<=j*5||end>120||end%5!==0||!(mask&(1<<(end/5-1)))))||hits.some((v,k)=>Boolean(v&mask)!==(max>=limits[k]*100)))return null;
    // A surviving earlier peak cannot change. Later cutoffs cannot increase it.
    if(j&&((max>maxima[j-1].maxHundredthsMm)||(maxima[j-1].endLead>j*5&&(max!==maxima[j-1].maxHundredthsMm||end!==maxima[j-1].endLead))))return null;
    maxima.push({maxHundredthsMm:max,endLead:end});
   }
   if(x>=pos&&x<pos+count&&complete)found={time:q.time,waterEquivalent:true,phaseConfirmed:false,maxima,completeWindows:complete,thresholdWindows:hits,observedLeads:q.observedLeads};
   pos+=count;
  }
  return pos===g.nx?found:null;
 }catch{return null;}
}
const splitPointTiles=new Map(),splitPointPending=new Map();
async function splitPoint(root,now,p){
 const idx=await loadSplitIndex(root,now);if(!idx||idx.pointTileSize!==128||!Array.isArray(p)||!p.every(Number.isFinite))return null;
 const g=idx.grid,run=Date.parse(idx.time),x=Math.round((p[0]-g.west)/g.step),y=Math.round((p[1]-g.south)/g.step);
 if(x<0||x>=g.nx||y<0||y>=g.ny)return null;
 const tx=Math.floor(x/128)*128,ty=Math.floor(y/128)*128,key=run+'/'+tx+'/'+ty;
 const nx=Math.min(128,g.nx-tx),ny=Math.min(128,g.ny-ty);
 let tile=splitPointTiles.get(key);
 if(!tile){
  let pending=splitPointPending.get(key);
  if(!pending){
   if(splitPointPending.size>=2)return null;
   pending=(async()=>{
    try{
     const d=await readJson(root+Math.floor(run/1000)+'-point-'+tx+'-'+ty+'.json.gz');
     if(d?.schema!==1||d.product!=='RV-point-tile'||d.time!==idx.time||d.intervalMinutes!==5||d.x!==tx||d.y!==ty||!d.grid||d.grid.nx!==nx||d.grid.ny!==ny||Math.abs(d.grid.west-(g.west+tx*g.step))>1e-8||Math.abs(d.grid.south-(g.south+ty*g.step))>1e-8||!['step','scale','missing'].every(k=>d.grid[k]===g[k])||!idx.leads.every(h=>typeof d.frames?.[h]==='string'&&d.frames[h].length===4*Math.ceil(nx*ny*2/3)))return null;
     splitPointTiles.set(key,d);while(splitPointTiles.size>2)splitPointTiles.delete(splitPointTiles.keys().next().value);return d;
    }catch{return null;}
   })().finally(()=>splitPointPending.delete(key));
   splitPointPending.set(key,pending);
  }
  tile=await pending;
 }
 if(!tile)return null;
 // Sample by integer offsets: edge tiles can legitimately be one cell wide.
 const frames={};for(const h of idx.leads)frames[h]=sample(tile.frames[h],(y-ty)*nx+x-tx);
 const diagnostic=rollingHourPoint(tile,x-tx,y-ty);return {schema:1,product:'RV',intervalMinutes:5,time:idx.time,grid:{...g,west:g.west+x*g.step,south:g.south+y*g.step,nx:1,ny:1},frames,pointOnly:true,...(diagnostic?{rollingHourDiagnostic:diagnostic}:{})};
}


// A published split index covers only one exact run. Legacy mirrors can
// briefly be newer (the mobile publisher writes them before split files).
// Probe at most 4 KiB of compressed input and inspect only its run metadata
// before fetching/decompressing the entire compatibility packet.
const legacyHeaderProbes=new Map();
async function probeLegacyHeader(url){
 let raw=null,reader=null;
 try{
  const r=await fetch(url,{headers:{Range:'bytes=0-4095'},signal:AbortSignal.timeout(8000),cache:'default',credentials:'omit'});
  if(r.status===404||r.status===410)return {missing:true};
  if(!r.ok||!r.body)return null;
  raw=r.body.getReader();
  const first=await raw.read();if(first.done||!first.value?.length)return null;
  let consumed=0;
  const accept=(controller,chunk)=>{
   const n=Math.min(4096-consumed,chunk.length);
   if(n>0){controller.enqueue(chunk.subarray(0,n));consumed+=n;}
   if(consumed===4096)controller.close();
  };
  const prefix=new ReadableStream({
   start(controller){accept(controller,first.value);},
   async pull(controller){const row=await raw.read();if(row.done)controller.close();else accept(controller,row.value);}
  });
  const gzip=first.value[0]===31&&first.value[1]===139;
  reader=(gzip?prefix.pipeThrough(new DecompressionStream('gzip')):prefix).getReader();
  const decoder=new TextDecoder();let head='';
  while(head.length<4096){
   const row=await reader.read();if(row.done)break;
   head+=(decoder.decode(row.value,{stream:true})).slice(0,4096-head.length);
   const fields=head.match(/^\s*\{\s*"schema"\s*:\s*1\s*,\s*"product"\s*:\s*"RV"\s*,\s*"time"\s*:\s*("[^"]+")/);
   if(fields){const time=Date.parse(JSON.parse(fields[1]));return Number.isFinite(time)?{time}:null;}
  }
 }catch{}
 finally{if(reader)reader.cancel().catch(()=>{});if(raw)raw.cancel().catch(()=>{});}
 return null;
}
function legacyHeader(url,now){
 const entry=legacyHeaderProbes.get(url);
 if(entry&&(entry.pending||now-entry.checked<30000))return entry.task;
 const check={checked:now,pending:true};
 check.task=probeLegacyHeader(url).finally(()=>{check.pending=false});
 legacyHeaderProbes.delete(url);legacyHeaderProbes.set(url,check);
 while(legacyHeaderProbes.size>12)legacyHeaderProbes.delete(legacyHeaderProbes.keys().next().value);
 return check.task;
}
function legacyFrameInRun(time,run,now){
 const lead=(time-run)/60000;
 return Number.isFinite(run)&&run<=now&&now-run<=25*60000&&lead>=5&&lead<=120&&lead%5===0;
}
async function legacyFrameUrls(urls,now,time){
 // An unknown header is not evidence that a source cannot serve the frame.
 // Retain original fallback order and fail open on an unsupported/failed probe.
 const headers=await Promise.all(urls.map(url=>legacyHeader(url,now)));
 return urls.filter((_,i)=>!headers[i]||!headers[i].missing&&legacyFrameInRun(time,headers[i].time,now));
}

self.onmessage=async({data:m})=>{
 try{
  // Metadata is enough to expose the actual published endpoint, even for
  // a selected location outside the German RV grid. Never load a full
  // legacy packet just to discover its horizon.
  if(m.type==='horizon'){
   const idx=typeof m.frameRoot==='string'?await loadSplitIndex(m.frameRoot,m.now):null;
   self.postMessage({id:m.id,result:idx?{time:idx.time,leadMinutes:idx.leads.at(-1)}:null});return;
  }
  if(m.type==='diagnostic'){
   // Warning details never trigger the nationwide compatibility download.
   const point=typeof m.frameRoot==='string'?await splitPoint(m.frameRoot,m.now,m.point):null;
   self.postMessage({id:m.id,result:point?.rollingHourDiagnostic?{time:point.time,grid:point.grid,rollingHourDiagnostic:point.rollingHourDiagnostic}:null});return;
  }
  if(typeof m.frameRoot==='string'){
   const result=m.type==='frame'?await splitFrame(m.frameRoot,m.now,m.time):m.type==='point'?await splitPoint(m.frameRoot,m.now,m.point):null;
   if(result){self.postMessage({id:m.id,result});return;}
  }
  let urls=m.urls;
  if(m.type==='frame'&&validSplitIndex(splitIndex,m.now)&&!legacyFrameInRun(m.time,Date.parse(splitIndex.time),m.now)){
   urls=await legacyFrameUrls(urls,m.now,m.time);
   if(!urls.length){self.postMessage({id:m.id,result:null});return;}
  }
  const d=await load(urls,m.now);let result=null;
  if(d&&m.type==='point'&&Array.isArray(m.point))result=pointPacket(d,m.point);
  if(d&&m.type==='frame'){
   const base=Date.parse(d.time),lead=(m.time-base)/60000,amount=d.frames[lead];
   if(typeof amount==='string'&&amount.length===4*Math.ceil(d.grid.nx*d.grid.ny*2/3)&&lead>=5&&lead<=120&&lead%5===0)result={time:m.time,grid:d.grid,amount,source:'RV · Prognose',forecast:true,key:'fc/'+base+'/'+lead};
  }
  self.postMessage({id:m.id,result});
 }catch{self.postMessage({id:m.id,result:null})}
};
