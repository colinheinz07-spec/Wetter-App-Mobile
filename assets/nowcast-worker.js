// Keep the nationwide, 24-frame RV JSON (roughly 83 MB uncompressed) off
// the UI thread. Return only a point series or an explicitly requested scan.
let dataset=null,loading=null,checked=0,expiryTimer=null;
const maxScanAge=25*60000;
function valid(d){
 const g=d?.grid;if(d?.schema!==1||d.product!=='RV'||d.intervalMinutes!==5||!Number.isFinite(Date.parse(d.time))||!g||!Number.isInteger(g.nx)||!Number.isInteger(g.ny)||g.nx<2||g.ny<2||g.nx*g.ny>3000000||g.scale!==.01||g.missing!==-32768||!Number.isFinite(g.west)||!Number.isFinite(g.south)||!(g.step>0))return false;
 // The split publisher and main-thread decoder both require all 24 slots.
 // A partial compatibility mirror must not hide a complete subsequent source.
 const len=4*Math.ceil(g.nx*g.ny*2/3);
 for(let h=5;h<=120;h+=5)if(typeof d.frames?.[h]!=='string'||d.frames[h].length!==len)return false;
 return true;
}
const fresh=(d,now)=>d&&Date.parse(d.time)<=now&&now-Date.parse(d.time)<=maxScanAge;
function discardExpiredDataset(now){
 if(!dataset||now-Date.parse(dataset.time)<=maxScanAge)return;
 dataset=null;
 if(expiryTimer!==null){clearTimeout(expiryTimer);expiryTimer=null;}
}
function retainDataset(d){
 dataset=d;
 if(expiryTimer!==null)clearTimeout(expiryTimer);
 // No captured raster: the timer must not keep an old packet alive.
 const expire=()=>{
  expiryTimer=null;
  discardExpiredDataset(Date.now());
  if(dataset)expiryTimer=setTimeout(expire,Math.max(1,Date.parse(dataset.time)+maxScanAge-Date.now()+1));
 };
 expire();
}
async function load(urls,now){
 if(loading){const d=await loading;return fresh(d,now)?d:null;}
 if(now-checked<60000)return fresh(dataset,now)?dataset:null;
 checked=now;
 loading=(async()=>{for(const url of urls)try{
  const r=await fetch(url,{signal:AbortSignal.timeout(30000),cache:'default',credentials:'omit'});if(!r.ok)continue;
  const raw=await r.arrayBuffer(),b=new Uint8Array(raw);
  const d=b[0]===31&&b[1]===139?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(raw));
  if(valid(d)&&fresh(d,now)){retainDataset(d);return d}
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
 return {schema:1,product:'RV',intervalMinutes:5,time:idx.time,grid:{...g,west:g.west+x*g.step,south:g.south+y*g.step,nx:1,ny:1},frames,pointOnly:true};
}

self.onmessage=async({data:m})=>{
 try{
  discardExpiredDataset(Date.now());
  if(typeof m.frameRoot==='string'){
   const result=m.type==='frame'?await splitFrame(m.frameRoot,m.now,m.time):m.type==='point'?await splitPoint(m.frameRoot,m.now,m.point):null;
   if(result){self.postMessage({id:m.id,result});return;}
  }
  const d=await load(m.urls,m.now);let result=null;
  if(d&&m.type==='point'&&Array.isArray(m.point))result=pointPacket(d,m.point);
  if(d&&m.type==='frame'){
   const base=Date.parse(d.time),lead=(m.time-base)/60000,amount=d.frames[lead];
   if(typeof amount==='string'&&amount.length===4*Math.ceil(d.grid.nx*d.grid.ny*2/3)&&lead>=5&&lead<=120&&lead%5===0)result={time:m.time,grid:d.grid,amount,source:'RV · Prognose',forecast:true,key:'fc/'+base+'/'+lead};
  }
  self.postMessage({id:m.id,result});
 }catch{self.postMessage({id:m.id,result:null})}
};
