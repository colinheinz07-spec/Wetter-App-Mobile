import rules from '../../assets/national-warnings.js';

const {TYPES,decodeRisk,groupWarnings,cellsForPoint,modelLevel,radarHazards,radarPhaseCode,stormFresh,stormHit,stormKinds,stormLevel}=rules;
const ROOT='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/';
export const MIN_LEVEL=2;
export function tileKey(p){const x=Math.round((p[0]-5.5)/.02),y=Math.round((p[1]-47)/.02);return x>=0&&x<481&&y>=0&&y<411?[Math.floor(x/64),Math.floor(y/64)].join('-'):null}
export function normalizePlaces(places){
 if(!Array.isArray(places)||!places.length||places.length>20)throw Error('1–20 Orte erforderlich');
 const seen=new Set(),out=[];
 for(const p of places){
  if(!Number.isFinite(p.lon)||!Number.isFinite(p.lat)||typeof p.name!=='string'||!p.name.trim())throw Error('Ungültiger Ort');
  const lon=+(Math.round(p.lon*50)/50).toFixed(2),lat=+(Math.round(p.lat*50)/50).toFixed(2),id=lon+','+lat;
  if(!tileKey([lon,lat]))throw Error('Ort außerhalb des Warnrasters');
  if(!seen.has(id)){seen.add(id);out.push({id,lon,lat,name:p.name.trim().slice(0,80)})}
 }
 return out;
}
export function modelEvents(d,p,t){
 if(!d||d.schema!==1||d.warningPolicyVersion!==2||d.mode!=='risk'||!Number.isFinite(d.generated)||d.generated>t||t-d.generated>5400||!d.grid||!Array.isArray(d.periods)||d.periods.length>17)return [];
 const n=cellsForPoint(d.grid,p);if(n<0)return [];
 if(!d.periods.every(x=>Number.isFinite(x.start)&&x.end-x.start===10800&&x.layers))return [];
 if(!d.periods[0]?.decoded)decodeRisk(d);
 const events=[];
 for(const kind of Object.keys(TYPES))for(const stage of ['active','upcoming'])for(const e of groupWarnings(d.periods,d.grid,kind,n,stage,t)){
  if(e.code<11||e.code>15||e.end<=t||e.start>t+43200)continue;
  events.push({kind,level:modelLevel(e.code),start:e.start,end:e.end,source:'Regionale Modellwarnung',summary:e.summary});
 }
 return events;
}
function freshRadar(d,t){const time=Date.parse(d?.time);return Number.isFinite(time)&&time<=t*1000&&t*1000-time<=1200000&&d.grid&&Number.isInteger(d.grid.nx)&&Number.isInteger(d.grid.ny)&&d.grid.nx*d.grid.ny<=3000000&&d.grid.step>0}
export function radarEvents(rate,phase,p,t){
 if(rate?.schema!==1||rate.product!=='RY'||rate.intervalMinutes!==5||rate.grid?.scale!==.01||!freshRadar(rate,t))return [];
 const n=cellsForPoint(rate.grid,p);if(n<0||typeof rate.amount!=='string')return [];
 const i=n*2,j=Math.floor(i/3)*4,b=atob(rate.amount.slice(j,j+8)),o=i%3;
 if(o+2>b.length)return [];
 const v=(b.charCodeAt(o)|b.charCodeAt(o+1)<<8)<<16>>16;
 if(v<=0)return [];
 const stamp=Date.parse(rate.time);
 let code=null;
 if(phase?.schema===1&&phase.product==='HymecNG'&&freshRadar(phase,t)&&typeof phase.classes==='string'&&Math.abs(Date.parse(phase.time)-stamp)<=300000){
  const m=cellsForPoint(phase.grid,p);if(m>=0)code=atob(phase.classes.slice(Math.floor(m/3)*4,Math.floor(m/3)*4+4)).charCodeAt(m%3);
 }
 return radarHazards(v*.12,code).map(h=>({...h,start:Math.floor(stamp/1000),end:Math.floor(stamp/1000)+1200,source:'DWD Radar / HymecNG',summary:h.kind==='ice'?'Gefrierender Niederschlag; örtliche Straßenvereisung nicht direkt gemessen.':'Aktuelle Radar-Gefahrenanalyse.'}));
}
export function stormEvents(d,p,t){
 if(!stormFresh(d,t))return [];
 return d.cells.flatMap(c=>{
  // A projected corridor is not a confirmed hit. Only the current footprint or a
  // short lead with lightning and severe measured/classified impacts is notified.
  const hit=stormHit(c,p,t),level=stormLevel(c);
  if(!hit||level<2||(!hit.current&&(!(c.lightning>0)||hit.time>t+1800||hit.time<t)))return [];
  return stormKinds(c).map(kind=>({kind,level,start:hit.current?d.observed:hit.time,end:Math.max(t+300,hit.current?t+600:hit.time+900),source:'Radar-Zellanalyse',summary:hit.current?'Aktuelle Gefahrenzelle.':'Gefahrenzelle nähert sich; Zugbahn kann sich ändern.'}));
 });
}
export function selectEvents(events,t,min=2){
 const accepted=events.filter(e=>Number.isInteger(e.level)&&e.level>=Math.max(MIN_LEVEL,min)&&e.level<=5&&Number.isFinite(e.start)&&Number.isFinite(e.end)&&e.end>Math.max(t,e.start)&&e.start<=t+43200);
 const merged=[];
 for(const e of accepted.sort((a,b)=>String(a.placeId??'').localeCompare(String(b.placeId??''))||a.kind.localeCompare(b.kind)||a.start-b.start)){
  const last=merged.at(-1);
  if(last&&last.placeId===e.placeId&&last.kind===e.kind&&e.start<=last.end){last.end=Math.max(last.end,e.end);if(e.level>last.level){last.level=e.level;last.summary=e.summary;last.source=e.source}}
  else merged.push({...e});
 }
 return merged;
}
export function planNotifications(previous,events,t,minLevel){
 const state=Array.isArray(previous)?previous.filter(x=>x.end>t-1800):[],next=[],send=[];
 for(const e of selectEvents(events,t,minLevel)){
  const old=state.find(x=>x.placeId===e.placeId&&x.kind===e.kind&&x.start<=e.end+1800&&e.start<=x.end+1800);
  // No second notification solely because a previously warned event has started.
  const changed=!old||e.level>old.level||(!old.live&&e.start<old.start-3600&&e.start>t);
  if(changed)send.push(e);
  next.push({...e,level:Math.max(e.level,old?.level??0),live:old?.live||e.start<=t});
 }
 for(const old of state)if(!next.some(e=>e.placeId===old.placeId&&e.kind===old.kind&&e.start<=old.end+1800&&old.start<=e.end+1800)&&old.end>t)next.push(old);
 return {send,next};
}
export function eventTitle(kind){return TYPES[kind]||({rain:'Starkregen',hail:'Hagel',wind:'Sturm',snow:'Schneefall',mixed:'Intensiver Mischniederschlag',precip:'Intensiver Niederschlag'})[kind]||'Wettergefahr'}
async function packet(path){
 const r=await fetch(ROOT+path+'?v='+Math.floor(Date.now()/300000),{redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Wetterpaket nicht verfügbar');
 const bytes=new Uint8Array(await r.arrayBuffer());
 if(bytes.length>24*1024*1024)throw Error('Wetterpaket zu groß');
 const stream=bytes[0]===31&&bytes[1]===139?new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')):new Blob([bytes]).stream();
 const reader=stream.getReader(),decoder=new TextDecoder();let size=0,s='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>24*1024*1024)throw Error('Wetterpaket zu groß');s+=decoder.decode(value,{stream:true})}return JSON.parse(s+decoder.decode())}finally{await reader.cancel().catch(()=>{})}
}
export function createSources(){
 const shared=new Map(),tiles=new Map();
 const get=path=>{
  const cache=path.includes('/details/')?tiles:shared;
  if(cache.has(path)){const value=cache.get(path);cache.delete(path);cache.set(path,value);return value}
  const value=packet(path).catch(()=>null);cache.set(path,value);
  if(cache===tiles)while(tiles.size>4)tiles.delete(tiles.keys().next().value);
  return value;
 };
 return async(place,t)=>{
  const p=[place.lon,place.lat],key=tileKey(p);
  if(!key)return [];
  const [d,r,h,s]=await Promise.all([get('mobile-warning-data/details/risk-'+key+'.json.gz'),get('mobile-radar-ry/radar-points.json.gz'),get('mobile-radar-phase/radar-phase.json.gz'),get('storm-tracks-data/storm-tracks.json')]);
  return [...modelEvents(d,p,t),...radarEvents(r,h,p,t),...stormEvents(s,p,t)].map(e=>({...e,placeId:place.id,placeName:place.name}));
 };
}
