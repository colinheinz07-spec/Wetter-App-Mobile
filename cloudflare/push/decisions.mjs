import rules from '../../assets/national-warnings.js';

const {TYPES,decodeRisk,groupWarnings,cellsForPoint,modelLevel,radarHazards,radarPhaseCode,stormFresh,stormHit,stormKinds,stormLevel,hazardTitle,iceCauseLabels}=rules;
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
const num=v=>v.toLocaleString('de-DE',{maximumFractionDigits:1});
const positive=v=>Number.isFinite(v)&&v>0;
const range=(a,b)=>a===b?num(a):num(Math.min(a,b))+'–'+num(Math.max(a,b));
export function modelDetails(kind,s={}){
 const parts=[],add=(v,label,unit)=>{if(positive(v))parts.push(label+' '+num(v)+' '+unit)};
 const total=s.known===s.count&&s.count>0&&positive(s.sum);
 switch(kind){
  case 'storm':
   if(s.windRisk){if(positive(s.gust))add(s.gust,'Böen bis','km/h');else parts.push('Sturmböen möglich')}
   if(s.rainRisk){if(positive(s.hour))add(s.hour,'Starkregen bis','l/m² in 1 h');else if(positive(s.rain3))add(s.rain3,'Starkregen bis','l/m² in 3 h');else parts.push('Starkregen möglich')}
   if(s.hail){if(positive(s.hailCm))add(s.hailCm,'Hagelpotenzial bis','cm');else parts.push('Hagel möglich')}
   parts.push('Blitzgefahr');break;
  case 'wind':case 'stormwind':add(s.hi,'Böen bis','km/h');break;
  case 'rain':case 'stormrain':
   if(positive(s.rainHour))add(s.rainHour,'Bis','l/m² in 1 h');
   if(total)add(s.sum,'Insgesamt','l/m² im Zeitraum');break;
  case 'durationrain':if(total)add(s.sum,'Insgesamt','l/m² im Zeitraum');break;
  case 'snow':
   if(s.count>0&&s.snowKnown===s.count&&positive(s.snowHi)&&Number.isFinite(s.snowLo))parts.push(range(Math.floor(s.snowLo),Math.max(1,Math.ceil(s.snowHi)))+' cm Neuschnee (Modellspanne)');
   break;
  case 'hail':add(s.hi,'Hagelpotenzial bis','cm');break;
  case 'frost':case 'heat':if(Number.isFinite(s.lo)&&Number.isFinite(s.hi))parts.push(range(s.lo,s.hi)+' °C');break;
  case 'fog':if(Number.isFinite(s.lo)&&s.lo>=0)parts.push('Sichtweite bis auf '+num(s.lo*1000)+' m');break;
  case 'freezing':if(total)add(s.sum,'Niederschlag','l/m² im Zeitraum');parts.push('Gefahr von Glatteis durch gefrierenden Regen oder Sprühregen');break;
  case 'ice':{const causes=iceCauseLabels(s.iceCause);if(causes.length)parts.push('Ursache: '+causes.join(', '));else parts.push('Ursache nicht sicher bestimmbar');if(positive(s.iceAmount)&&positive(s.iceHours))parts.push('Modelliertes Eisregenereignis: '+num(s.iceAmount)+' l/m² in '+num(s.iceHours)+' h; Eisansatz möglich, keine gemessene Eisdicke');break}
  case 'rotation':parts.push('Rotationspotenzial, keine Tornadovorhersage');break;
  case 'fogpotential':parts.push('Nebel möglich, Sichtweite nicht bestätigt');break;
 }
 return parts.join(' · ')||'Konkrete Menge bzw. Intensität nicht belastbar verfügbar';
}
export function modelEvents(d,p,t){
 if(!d||d.schema!==1||d.warningPolicyVersion!==2||d.mode!=='risk'||!Number.isFinite(d.generated)||d.generated>t||t-d.generated>5400||!d.grid||!Array.isArray(d.periods)||d.periods.length>17)return [];
 const n=cellsForPoint(d.grid,p);if(n<0)return [];
 if(!d.periods.every(x=>Number.isFinite(x.start)&&x.end-x.start===10800&&x.layers))return [];
 if(!d.periods[0]?.decoded)decodeRisk(d);
 const events=[];
 for(const kind of Object.keys(TYPES))for(const stage of ['active','upcoming'])for(const e of groupWarnings(d.periods,d.grid,kind,n,stage,t)){
  if(e.code<11||e.code>15||e.end<=t)continue;
  events.push({kind,level:modelLevel(e.code),start:e.start,end:e.end,source:'Regionale Modellwarnung',evidenceAt:d.generated,evidenceType:'model',summary:e.summary,details:modelDetails(kind,e.stats),detailType:'Prognose',validatedFuture:true});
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
 return radarHazards(v*.12,code).map(h=>({...h,start:Math.floor(stamp/1000),end:Math.floor(stamp/1000)+1200,source:'DWD Radar / HymecNG',evidenceAt:Math.floor(stamp/1000),evidenceType:'radar',summary:h.kind==='ice'?'Gefrierender Niederschlag; örtliche Straßenvereisung nicht direkt gemessen.':'Aktuelle Radar-Gefahrenanalyse.',details:'Radarintensität '+num(v*.12)+' l/m²/h (aus 5 min, keine Stundensumme)'+(['freezing','ice'].includes(h.kind)?' · Ursache: Eisregen / gefrierender Sprühregen; Straßenvereisung nicht gemessen':''),detailType:'Radaranalyse'}));
}
export function stormEvents(d,p,t){
 if(!stormFresh(d,t))return [];
 return d.cells.flatMap(c=>{
  // A projected corridor is not a confirmed hit. Only the current footprint or a
  // short lead with lightning and severe measured/classified impacts is notified.
  const hit=stormHit(c,p,t),level=stormLevel(c);
  if(!hit||level<2||(!hit.current&&(!(c.lightning>0)||hit.time>t+1800||hit.time<t)))return [];
  const rain=c.rainFlag>0?'Starkregen'+(positive(c.rainMm)&&positive(c.rainMinutes)?' (Zellpotenzial '+num(c.rainMm)+' l/m² / '+num(c.rainMinutes)+' min)':''):'';
  const gust=c.gustFlag>0?'Gewitterböen'+(positive(c.gustKmh)?' bis '+num(c.gustKmh)+' km/h (Radarschätzung)':''):'';
  const hail=c.hailFlag>0||c.hailArea>0?(c.largeHailArea>0?'Signal für großen Hagel':'Hagelsignal; Korngröße unbekannt'):'';
  const all=[c.lightning>0?'Blitzgefahr':'',rain,gust,hail].filter(Boolean).join(' · ');
  const flags={storm:level,stormrain:c.rainFlag,rain:c.rainFlag,hail:c.hailFlag,stormwind:c.gustFlag,wind:c.gustFlag};
  return stormKinds(c).filter(kind=>Number.isInteger(flags[kind])&&flags[kind]>=2&&flags[kind]<=3).map(kind=>({kind,level:flags[kind],start:hit.current?d.observed:hit.time,end:Math.max(t+300,hit.current?t+600:hit.time+900),source:'Radar-Zellanalyse',evidenceAt:d.observed,evidenceType:hit.current?'observed-cell':'forecast-track',summary:hit.current?'Aktuelle Gefahrenzelle.':'Gefahrenzelle nähert sich; Zugbahn kann sich ändern.',detailType:hit.current?'Radar-Zellschätzung':'Zellprognose, Zugbahn unsicher',details:kind==='storm'?all:['rain','stormrain'].includes(kind)?rain:kind==='hail'?hail:gust,estimatedWindow:true,validatedFuture:true}));
 });
}
const canonicalKind=kind=>kind==='freezing'?'ice':kind;
const canonicalEvent=e=>e.kind==='freezing'?{...e,kind:canonicalKind(e.kind)}:e;
export function selectEvents(events,t,min=2){
 // Only the fresh corroborated forecast packet or a short-lead confirmed
 // radar cell can authorize a future notice; an unverified outlook cannot.
 const accepted=events.filter(e=>Number.isInteger(e.level)&&e.level>=Math.max(MIN_LEVEL,min)&&e.level<=5&&Number.isFinite(e.start)&&Number.isFinite(e.end)&&e.end>Math.max(t,e.start)&&(e.start<=t||e.validatedFuture===true)).map(canonicalEvent);
 const merged=[];
 for(const e of accepted.sort((a,b)=>String(a.placeId??'').localeCompare(String(b.placeId??''))||a.kind.localeCompare(b.kind)||a.start-b.start)){
  const last=merged.at(-1);
  if(last&&last.placeId===e.placeId&&last.kind===e.kind&&e.start<=last.end){last.end=Math.max(last.end,e.end);if(e.level>last.level||e.level===last.level&&e.details&&!last.details){last.level=e.level;last.summary=e.summary;last.source=e.source;last.evidenceAt=e.evidenceAt;last.evidenceType=e.evidenceType;last.details=e.details;last.detailType=e.detailType;last.detailStart=e.start;last.detailEnd=e.end;last.estimatedWindow=e.estimatedWindow}}
  else merged.push({...e,detailStart:e.start,detailEnd:e.end});
 }
 return merged;
}
const REPEAT_GRACE_SECONDS=1800;
// Notification identity is local to the already-normalized subscription place.
// A positive shared interval is evidence of continuity. An adjacent/different
// interval may still inherit the existing anti-repeat grace, but never its ID.
const sameLocationKind=(a,b)=>a.placeId===b.placeId&&a.kind===b.kind;
const overlapSeconds=(a,b)=>Math.max(0,Math.min(a.end,b.end)-Math.max(a.start,b.start));
const graceMatch=(a,b)=>sameLocationKind(a,b)&&a.start<=b.end+REPEAT_GRACE_SECONDS&&b.start<=a.end+REPEAT_GRACE_SECONDS;
const makeId=(e,firstSeen)=>['wn-local-v1',encodeURIComponent(e.placeId??''),e.kind,e.start,e.end,firstSeen].join(':');
const currentLevel=e=>e.level;
const notifiedLevel=e=>Number.isInteger(e.notifiedLevel)&&e.notifiedLevel>=e.level&&e.notifiedLevel<=5?e.notifiedLevel:e.level;
function asPrevious(e,t){
 // Legacy rows already contain the last notified maximum in level. Preserve
 // it without a fresh notification when migrating existing D1 JSON state.
 const x=canonicalEvent(e),firstSeen=Number.isFinite(x.firstSeen)?x.firstSeen:t;
 return {...x,eventId:typeof x.eventId==='string'&&x.eventId.startsWith('wn-local-v1:')?x.eventId:makeId(x,firstSeen),firstSeen,notifiedLevel:notifiedLevel(x)};
}
function changes(old,e,t){
 const active=e.start<=t;
 if(!old)return 'issued';
 if(e.level>currentLevel(old))return 'upgraded';
 if(e.level<currentLevel(old))return 'downgraded';
 // A previously forecast event becomes active without a second notification.
 if(active&&!old.live)return 'activated';
 if(e.end>old.end)return 'extended';
 if(e.end<old.end)return 'shortened';
 if(old.start!==e.start||old.source!==e.source||old.details!==e.details||old.summary!==e.summary||old.status==='unconfirmed')return 'updated';
 return 'unchanged';
}
export function planNotifications(previous,events,t,minLevel){
 const prior=Array.isArray(previous)?previous.filter(x=>x&&Number.isFinite(x.start)&&Number.isFinite(x.end)&&x.start<x.end&&x.end>t-REPEAT_GRACE_SECONDS&&Number.isInteger(x.level)&&x.level>=MIN_LEVEL&&x.level<=5).map(x=>asPrevious(x,t)):[];
 const current=selectEvents(events,t,minLevel),next=[],send=[];
 // Assign old IDs exactly once, preferring the greatest shared duration and
 // then highest fraction of the combined window. This explicitly handles a
 // real split/merge without giving two disjoint events one identity.
 const pairs=[],intersections=current.map(()=>[]),coveredOld=new Set();
 const groups=new Map(),key=e=>JSON.stringify([e.placeId,e.kind]);
 prior.forEach((p,pi)=>{const k=key(p),list=groups.get(k)??[];list.push(pi);groups.set(k,list)});
 for(let ci=0;ci<current.length;ci++)for(const pi of groups.get(key(current[ci]))??[]){
  const e=current[ci],p=prior[pi];if(!sameLocationKind(e,p))continue;
  const overlap=overlapSeconds(e,p);if(!overlap)continue;
  intersections[ci].push(pi);coveredOld.add(pi);
  pairs.push({ci,pi,overlap,fraction:overlap/(Math.max(e.end,p.end)-Math.min(e.start,p.start)),distance:Math.abs(e.start-p.start)+Math.abs(e.end-p.end)});
 }
 pairs.sort((a,b)=>b.overlap-a.overlap||b.fraction-a.fraction||a.distance-b.distance||a.ci-b.ci||prior[a.pi].eventId.localeCompare(prior[b.pi].eventId));
 const identity=new Map(),claimedIds=new Set();
 const claim=pi=>claimedIds.add(prior[pi].eventId);
 for(const a of pairs)if(!identity.has(a.ci)&&!claimedIds.has(prior[a.pi].eventId)){identity.set(a.ci,a.pi);claim(a.pi);}
 // The former 30-minute grace still protects a single ambiguous continuation
 // against repeated delivery after a missing poll. It is not proof of event
 // continuity; it cannot extend an event interval or take the identity of
 // another locally visible event. Disconnected current events stay distinct.
 const grace=[];
 for(let ci=0;ci<current.length;ci++)if(!intersections[ci].length)
  for(const pi of groups.get(key(current[ci]))??[])if(!coveredOld.has(pi)&&graceMatch(current[ci],prior[pi])){
   const e=current[ci],p=prior[pi];grace.push({ci,pi,distance:Math.max(e.start-p.end,p.start-e.end,0)});
  }
 grace.sort((a,b)=>a.distance-b.distance||a.ci-b.ci||prior[a.pi].eventId.localeCompare(prior[b.pi].eventId));
 const repeat=new Map();for(const a of grace)if(!repeat.has(a.ci)&&!claimedIds.has(prior[a.pi].eventId)){repeat.set(a.ci,a.pi);claim(a.pi);}
 for(let ci=0;ci<current.length;ci++){
  const e=current[ci],old=identity.has(ci)?prior[identity.get(ci)]:null;
  // Already-notified overlap can suppress a duplicate after a split/merge,
  // even where this segment needs a new ID. No event windows are unioned.
  const history=intersections[ci].length?intersections[ci].map(pi=>prior[pi]):repeat.has(ci)?[prior[repeat.get(ci)]]:[];
  const peak=Math.max(0,...history.map(notifiedLevel));
  const wasLive=history.some(x=>x.live===true||x.status==='active');
  const changed=!history.length||e.level>peak||(!wasLive&&e.start<Math.min(...history.map(x=>x.start))-3600&&e.start>t);
  const firstSeen=old?.firstSeen??t,eventId=old?.eventId??makeId(e,firstSeen);
  const transition=old?changes(old,e,t):intersections[ci].length?'split':repeat.has(ci)?'repeat-grace':'issued';
  // `lastSeen` is the processing timestamp, not meteorological freshness;
  // evidenceAt remains the actual producer/model or observation timestamp.
  const item={...e,eventId,firstSeen,lastSeen:t,status:e.start<=t?'active':'upcoming',transition,notifiedLevel:Math.max(e.level,peak),live:wasLive||e.start<=t};
  if(changed)send.push(item);
  next.push(item);
 }
 // An empty poll can mean unavailable data, so it is NOT authoritative
 // cancellation/all-clear. The existing bounded expiry/grace is preserved.
 // Previously admitted events that were absorbed by current overlap, or used
 // for a grace suppression, do not survive as duplicate state records.
 const retainedIds=new Set(next.map(e=>e.eventId));
 for(let pi=0;pi<prior.length;pi++)if(!coveredOld.has(pi)&&!claimedIds.has(prior[pi].eventId)&&!retainedIds.has(prior[pi].eventId)){
  next.push({...prior[pi],status:'unconfirmed',transition:'unconfirmed'});retainedIds.add(prior[pi].eventId);
 }
 return {send,next};
}
export function eventTitle(kind,level){return hazardTitle(canonicalKind(kind),level)}
async function packet(path){
 // Workers fetch supports manual/follow only; !r.ok below rejects 3xx without following.
 const r=await fetch(ROOT+path+'?v='+Math.floor(Date.now()/300000),{redirect:'manual',signal:AbortSignal.timeout(12000)});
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
