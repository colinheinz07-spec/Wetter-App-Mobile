/* Real Terrarium elevation tiles. The DEM is display-only: warning severity
 * and footprint remain on the meteorological source grid. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const tileX=(lon,z)=>(lon+180)/360*2**z;
const tileY=(lat,z)=>(1-Math.asinh(Math.tan(clamp(lat,-85,85)*Math.PI/180))/Math.PI)/2*2**z;
function tilePlan(bounds,width=480){
 const {west,east,south,north}=bounds;
 if(![west,east,south,north,width].every(Number.isFinite)||east<=west||north<=south||width<=0)return {z:0,tiles:[]};
 // Select only the necessary viewport tiles; never fetch all Germany at z12.
 let z=clamp(Math.ceil(Math.log2(width*360/(256*(east-west)))),6,12);
 function list(z){
  const n=2**z,x0=clamp(Math.floor(tileX(west,z)),0,n-1),x1=clamp(Math.floor(tileX(east,z)),0,n-1),y0=clamp(Math.floor(tileY(north,z)),0,n-1),y1=clamp(Math.floor(tileY(south,z)),0,n-1),tiles=[];
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)tiles.push({x,y,z,key:z+'/'+x+'/'+y});
  return tiles;
 }
 let tiles=list(z);while(tiles.length>24&&z>3)tiles=list(--z);
 return {z,tiles};
}
function decode(data,w,h){
 if(data.length!==w*h*4)throw Error('Invalid elevation tile');
 const v=new Float32Array(w*h);for(let i=0;i<v.length;i++)v[i]=data[i*4]*256+data[i*4+1]+data[i*4+2]/256-32768;
 return {v,w,h};
}
function sample(cache,z,lon,lat){
 const x=tileX(lon,z),y=tileY(lat,z),tx=Math.floor(x),ty=Math.floor(y),t=cache.get(z+'/'+tx+'/'+ty);
 if(!t)return NaN;
 const u=x*t.w-.5,v=y*t.h-.5,ix=Math.floor(u),iy=Math.floor(v),dx=u-ix,dy=v-iy;
 function get(a,b){
  const xx=Math.floor(a/t.w),yy=Math.floor(b/t.h),d=cache.get(z+'/'+xx+'/'+yy);
  if(d)return d.v[(b-yy*t.h)*d.w+(a-xx*t.w)];
  // At the outer viewport boundary, use the edge of the actual tile.
  return t.v[clamp(b-ty*t.h,0,t.h-1)*t.w+clamp(a-tx*t.w,0,t.w-1)];
 }
 return (get(ix,iy)*(1-dx)+get(ix+1,iy)*dx)*(1-dy)+(get(ix,iy+1)*(1-dx)+get(ix+1,iy+1)*dx)*dy;
}
function heightBand(h){return h<1000?Math.floor(h/200)*200:1000+Math.floor((h-1000)/500)*500}
const api={tilePlan,decode,sample,heightBand};if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
const cache=new Map(),pending=new Map(),failed=new Map();
let timer=null,serial=0,current=null,desired=null,active=0,queue=[],epoch=0;
function pump(){
 while(active<4&&queue.length){
  const q=queue.shift();if(cache.has(q.tile.key)){q.resolve(cache.get(q.tile.key));continue}
  active++;const generation=epoch;
  (async()=>{
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
   try{
    const r=await fetch('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+q.tile.key+'.png',{credentials:'omit',mode:'cors',signal:controller.signal});
    if(!r.ok)throw Error('Elevation HTTP '+r.status);const b=await r.blob();let im;
    if(typeof createImageBitmap==='function')im=await createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
    else im=await new Promise((resolve,reject)=>{const u=URL.createObjectURL(b),img=new Image();img.onload=()=>{URL.revokeObjectURL(u);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(u);reject(Error('Elevation image'))};img.src=u});
    const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);im.close?.();
    const d=decode(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height);c.width=1;c.height=1;
    if(generation!==epoch){q.resolve(null);return}cache.set(q.tile.key,d);failed.delete(q.tile.key);while(cache.size>32)cache.delete(cache.keys().next().value);q.resolve(d);
   }catch{failed.set(q.tile.key,Date.now()+60000);q.resolve(null)}finally{clearTimeout(timeout);pending.delete(q.tile.key);active--;pump()}
  })();
 }
}
function load(t){
 if(cache.has(t.key))return Promise.resolve(cache.get(t.key));
 if((failed.get(t.key)||0)>Date.now())return Promise.resolve(null);
 if(pending.has(t.key))return pending.get(t.key);
 let resolve;const promise=new Promise(r=>resolve=r);pending.set(t.key,promise);queue.push({tile:t,resolve});pump();return promise;
}
function paint(bounds,z,width,height,dark){
 const w=clamp(Math.round(width),180,640),h=clamp(Math.round(height),180,850),dx=(bounds.east-bounds.west)/w,dy=(bounds.north-bounds.south)/h;
 const v=new Float32Array((w+2)*(h+2));let known=0;
 for(let y=0;y<h+2;y++)for(let x=0;x<w+2;x++){const a=sample(cache,z,bounds.west+(x-.5)*dx,bounds.north-(y-.5)*dy);v[y*(w+2)+x]=a;if(Number.isFinite(a))known++}
 if(known<.98*v.length)return null;
 const relief=document.createElement('canvas'),contours=document.createElement('canvas');relief.width=contours.width=w;relief.height=contours.height=h;
 const rc=relief.getContext('2d'),cc=contours.getContext('2d'),r=rc.createImageData(w,h),c=cc.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y+1)*(w+2)+x+1,a=v[i],e=v[i+1],west=v[i-1],n=v[i-w-2],s=v[i+w+2],j=(y*w+x)*4;
  if(![a,e,west,n,s].every(Number.isFinite))continue;
  const lat=bounds.north-(y+.5)*dy,sx=(e-west)/(2*dx*111320*Math.cos(lat*Math.PI/180)),sy=(n-s)/(2*dy*111320);
  const nx=-sx*2.4,ny=-sy*2.4,l=(-.5*nx+.5*ny+Math.SQRT1_2)/Math.hypot(nx,ny,1);
  const shade=clamp((l-Math.SQRT1_2)*105,-55,35),elev=clamp(a/1800,0,1);
  const rgb=dark?[61+shade+elev*25,78+shade+elev*19,87+shade+elev*16]:[231+shade-elev*32,237+shade-elev*29,230+shade-elev*22];
  r.data.set([...rgb.map(Math.round),255],j);
  // Actual elevation-band crossings are distinct thin lines, not a colour
  // gradient applied to the uniform warning fill.
  if(heightBand(a)!==heightBand(e)||heightBand(a)!==heightBand(s)){c.data.set(dark?[222,235,244,70]:[39,56,67,72],j)}
 }
 rc.putImageData(r,0,0);cc.putImageData(c,0,0);
 const result={relief:relief.toDataURL('image/png'),contours:contours.toDataURL('image/png'),zoom:z};relief.width=relief.height=contours.width=contours.height=1;return result;
}
function request(bounds,rect,width,height,dark,apply){
 if(!width||!height)return;
 const plan=tilePlan(bounds,width),key=[...Object.values(bounds).map(v=>v.toFixed(4)),Math.round(width),Math.round(height),dark,plan.z].join('/');
 if(current?.key===key){if(desired&&desired.key!==key){serial++;clearTimeout(timer);desired=null;}apply(current.image,rect);return}
 if(desired?.key===key){desired.apply=apply;apply(null,rect);return}
 const token=++serial;clearTimeout(timer);desired={key,apply};apply(null,rect);
 // Debounce gestures. Already in-flight tiles are reused; drop stale queued requests.
 for(const q of queue){pending.delete(q.tile.key);q.resolve(null)}queue=[];
 timer=setTimeout(async()=>{
  await Promise.all(plan.tiles.map(load));if(token!==serial)return;
  const image=paint(bounds,plan.z,width,height,dark);
  if(image){current={key,image,plan,bounds};desired?.apply(image,rect)}else desired?.apply(null,rect);
  desired=null;
 },140);
}
function elevation(lon,lat,minZoom=0){
 // Consumers can require sufficiently detailed already-cached terrain;
 // never request a new tile for a point lookup or borrow a coarser tile.
 const plans=[...new Set([...cache.keys()].map(k=>Number(k.split('/')[0])))].filter(z=>z>=minZoom).sort((a,b)=>b-a);
 for(const z of plans){const h=sample(cache,z,lon,lat);if(Number.isFinite(h))return h}return NaN;
}
function release(){epoch++;serial++;clearTimeout(timer);desired=null;current=null;for(const q of queue){pending.delete(q.tile.key);q.resolve(null)}queue=[];cache.clear();failed.clear()}
root.WeatherWarningTerrain={...api,request,elevation,release};
})(typeof globalThis==='undefined'?this:globalThis);
