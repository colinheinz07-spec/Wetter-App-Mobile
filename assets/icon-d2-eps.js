/* The ensemble panel is informational only. It never feeds weather warnings. */
(function(root){
 'use strict';
 const HOUR=3600000, GRID={west:5,south:47,step:.02,nx:551,ny:451}, N=GRID.nx*GRID.ny;
 const ENDPOINT='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/mobile-eps-data/temperature.json.gz';
 const LEADS=[6,12], CUTS=[-5,0,5], MEMBERS=Array.from({length:20},(_,i)=>i+1);
 const same=(lhs,rhs)=>Array.isArray(lhs)&&lhs.length===rhs.length&&lhs.every((x,i)=>x===rhs[i]);
 const exactTime=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:00:00(?:Z|\+00:00)$/.test(s)?Date.parse(s):NaN;

 function accept(d){
  const run=exactTime(d?.run);
  if(d?.schema!==1||d.model!=='ICON-D2-EPS'||d.quantity!=='T_2M'||
    d.product!=='uncalibrated-member-frequencies'||d.gridUuid!=='c6b12daa91ad64045b26c1b6452a2a20'||
    d.mapping!=='nearest-native-cell-to-regular-grid'||d.gridMatchMaxKm!==2.5||
    Object.entries(GRID).some(([k,v])=>d.grid?.[k]!==v)||
    !Number.isFinite(run)||run%(3*HOUR)||!same(d.members,MEMBERS)||!same(d.thresholdsC,CUTS)||
    !Array.isArray(d.frames)||d.frames.length!==LEADS.length)return null;
  const frames=d.frames.map((f,i)=>{
   const lead=LEADS[i],valid=exactTime(f?.valid);
   if(f?.lead!==lead||valid!==run+lead*HOUR||typeof f.counts!=='string'||
      f.counts.length!==4*N||!Number.isInteger(f.validCells)||f.validCells<1||f.validCells>N||
      !Array.isArray(f.memberSha256)||f.memberSha256.length!==20||new Set(f.memberSha256).size!==20||
      f.memberSha256.some(v=>typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v)))return null;
   try{return {lead,valid,packed:atob(f.counts)}}catch{return null}
  });
  return frames.some(x=>!x)?null:{run,frames};
 }

 function values(data,point,now) {
  const [lon,lat]=point||[], {west,south,step,nx,ny}=GRID;
  if(!data||!Number.isFinite(now)||data.run>now||now-data.run>11*HOUR||
     ![lon,lat].every(Number.isFinite)||lon<west||lon>west+(nx-1)*step||
     lat<south||lat>south+(ny-1)*step)return [];
  const x=Math.round((lon-west)/step),y=Math.round((lat-south)/step),n=y*nx+x;
  return data.frames.flatMap(f=>{
   if(f.valid<=now)return [];
   const [a,b,c]=CUTS.map((_,k)=>f.packed.charCodeAt(k*N+n));
   // 255 encodes missing; inconsistent counts must not become a 0/20 forecast.
   return (a<=b&&b<=c&&c<=20)?[{valid:f.valid, frost:b, bins:[a,b-a,c-b,20-c]}]:[];
  });
 }

 async function bounded(stream,cap){
  const rdr=stream.getReader();const parts=[];let total=0;
  try {
   for(;;){const {done,value}=await rdr.read();if(done)break;
    total+=value.byteLength;if(total>cap)throw Error('Oversize EPS response');parts.push(value)}
  } finally { await rdr.cancel().catch(()=>{}); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
 }
 let packet=null,request=null,checked=0;
 async function get(){
  if(request)return request;
  if(Date.now()-checked<(packet?600000:30000))return packet;
  checked=Date.now();
  request=(async()=>{
   try{
    const r=await fetch(ENDPOINT,{signal:AbortSignal.timeout(9000),credentials:'omit'});
    if(!r.ok||!r.body)return packet;
    let bytes=await bounded(r.body,250000);
    if(bytes[0]===31&&bytes[1]===139)
     bytes=await bounded(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),2100000);
    const fresh=accept(JSON.parse(new TextDecoder().decode(bytes)));
    if(fresh&&fresh.run<=Date.now()&&Date.now()-fresh.run<=11*HOUR&&(!packet||fresh.run>=packet.run))packet=fresh;
   }catch{/* Previously valid data can be used only within its strict time bounds. */}
   return packet;
  })().finally(()=>{request=null});
  return request;
 }

 let view=null;
 function describe(result,data,point){
  const rows=values(data,point,Date.now());
  if(!rows.length){result.textContent='Für diesen Ort sind keine aktuellen vollständigen Ensemblewerte verfügbar.';return}
  const fmt=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',weekday:'short',hour:'2-digit',minute:'2-digit'});
  const nodes=rows.map(({valid,frost,bins})=>{
   const row=document.createElement('p');
   row.textContent=fmt.format(valid)+' Uhr: '+frost+'/20 Mitglieder unter 0 °C. Unter −5 °C: '+bins[0]+'; −5 bis unter 0 °C: '+bins[1]+'; 0 bis unter 5 °C: '+bins[2]+'; ab 5 °C: '+bins[3]+'.';
   return row;
  });
  const origin=document.createElement('p');origin.className='small muted';
  origin.textContent='Lauf: '+fmt.format(data.run)+' Uhr. Modellraster, keine Messung. Modellanteile sind keine kalibrierte Eintrittswahrscheinlichkeit und kein Nachweis für Straßenglätte. Datenbasis: Deutscher Wetterdienst, eigene Auswertung.';
  result.replaceChildren(...nodes,origin);
 }

 function bind(panel,point,activePoint){
  if(!panel||!Array.isArray(point)||typeof activePoint!=='function')return;
  const button=panel.querySelector('button'), result=panel.querySelector('[data-eps-result]');
  if(!button||!result)return;
  if(!view||!same(view.point,point))view={point:[...point],open:false,clicked:false,loading:false,draw:null};
  const state=view;
  panel.open=state.open;
  panel.addEventListener('toggle',()=>{if(panel.isConnected&&view===state)state.open=panel.open});
  state.draw=()=>{
   if(!panel.isConnected||view!==state||!same(activePoint(),point))return;
   button.disabled=state.loading;
   if(state.loading)result.textContent='Aktuellen Ensemblelauf laden …';
   else if(state.clicked)describe(result,packet,point);
  };
  state.draw();
  button.addEventListener('click',async()=>{
   if(state.loading)return;
   state.clicked=true;state.open=panel.open;state.loading=true;state.draw();
   try{await get()}finally{state.loading=false;state.draw?.()}
  });
 }

 root.wetterNahEps=Object.freeze({accept,values,bind});
})(globalThis);
