/* Deutschlandweite Warnlage. Official warnings and model signals are never interchangeable. */
(()=>{
'use strict';
const ROOT='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App/';
const MOBILE_ROOT='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/';
const TYPES={frost:'Luftfrost',wind:'Wind / Sturm',heat:'Hitze',fog:'Nebel',fogpotential:'Nebelpotenzial',snow:'Schneefall',ice:'Glättegefahr',rain:'Starkregen',durationrain:'Dauerregen',storm:'Gewitter',stormwind:'Gewitterböen-Potenzial',stormrain:'Konvektiver Starkregen',hail:'Hagelpotenzial',rotation:'Rotationspotenzial (STP)'};
const RADAR_ONLY={mixed:'Intensiver Mischniederschlag'};
const OPTIONAL=['stormwind','stormrain','hail','rotation','durationrain','fogpotential'];
const METRICS={frost:['°C',0,'Lufttemperatur'],heat:['°C',0,'Lufttemperatur'],wind:['km/h',0,'Böen'],stormwind:['km/h',0,'Böen'],fog:['m',0,'Sichtweite'],snow:['cm',0,'Neuschnee (geschätzt)'],rain:['l/m²',0,'Niederschlagssumme'],freezing:['l/m²',0,'Niederschlagssumme'],durationrain:['l/m²',0,'Niederschlagssumme'],stormrain:['l/m²',0,'Niederschlagssumme'],hail:['cm',1,'Potenzielle Hagelgröße']};
const ACCUMULATED=new Set(['snow','rain','freezing','durationrain','stormrain']);
const HINT={fogpotential:'Taupunkt nahe der Lufttemperatur, schwacher Wind; Nebel besonders in Mulden möglich. Keine bestätigte Sichtweite.',storm:'Konvektionssignal bzw. CAPE, CIN, Scherung und Niederschlag.',stormwind:'Konvektionssignal zusammen mit modellierten Böen; kein gemessener Gewitterwind.',stormrain:'Konvektionssignal und modellierte 3-h-Niederschlagsmenge.',hail:'Hagelgröße nur bei direktem RUC-Modellwert; SHIP allein ist ein Potenzialsignal.',rotation:'STP ≥ 1 bei Konvektionssignal; keine Tornadovorhersage.'};
const OFFICIAL=['#f3cf35','#f58b25','#de343b','#8d247f'],OWN=['#edc844','#f18b26','#e13c49','#912b8f','#450568'];
const ICON_NAMES={...TYPES,thaw:'Tauwetter',other:'Sonstige Warnung'};
const GLYPHS={
 snow:'<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9 5l3 3 3-3M9 19l3-3 3 3M4.4 11.1l4.1-1.1-1.1-4.1M16.6 18.1l-1.1-4.1 4.1-1.1M7.4 18.1l1.1-4.1-4.1-1.1M19.6 11.1l-4.1-1.1 1.1-4.1"/>',
 wind:'<path d="M4 3v18M2 21h6M4 5l15 3-3 7L4 12M8 6v7M12 7l-1 7M16 8l-1 6"/>',
 rain:'<path d="M12 3C10 7 6.5 10.7 6.5 15a5.5 5.5 0 0 0 11 0C17.5 10.7 14 7 12 3Z" fill="currentColor" stroke="none"/><path d="M9 15c0 2 1.3 3.1 2.5 3.3" stroke="#fff"/>',
 frost:'<path d="M7 5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0ZM9 10v7M16 4v10M12 6l8 6M12 12l8-6"/><circle cx="9" cy="18" r="1.7" fill="currentColor" stroke="none"/>',
 freezing:'<path d="M16 5C14 9 10 13 10 17a6 6 0 0 0 12 0C22 13 18 9 16 5Z" fill="currentColor" stroke="none"/><g class="wx-ice-warning"><polygon points="7.5,2 13.5,12.392 1.5,12.392" fill="#fff" stroke="#d52229" stroke-width="1.7" stroke-linejoin="round"/><path d="M7.5 5.2v3.4" stroke="#151515" stroke-width="1.3" stroke-linecap="round"/><circle cx="7.5" cy="10.2" r=".65" fill="#151515" stroke="none"/></g>',
 ice:'<path d="M3 18c2-3 4 3 6 0s4 3 6 0 4 3 6 0M5 14l5-8 7 4M9 4l4 2M15 15l5-5"/>',
 fog:'<path d="M3 7h18M5 12h14M3 17h18" stroke-width="2.8"/>',
 heat:'<path d="M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0ZM12 8v10M17 5h3M17 9h3"/><circle cx="12" cy="18" r="2" fill="currentColor" stroke="none"/>',
 storm:'<path d="M13 2 5 13h6l-1 9 9-13h-6l1-7Z" fill="currentColor" stroke="none"/>',
 stormwind:'<path d="M8 2 2 11h4l-1 6 6-9H7l1-6Z" fill="currentColor" stroke="none"/><path d="M12 5v16M12 7l10 2-3 6-7-3M15 8v5M18 9l-1 5"/>',
 stormrain:'<path d="M8 2 2 11h4l-1 6 6-9H7l1-6Z" fill="currentColor" stroke="none"/><path d="M17 8c-2 4-5 6-5 9a5 5 0 0 0 10 0c0-3-3-5-5-9Z" fill="#0079cb" stroke="none"/>',
 hail:'<circle cx="7" cy="8" r="3.1" fill="currentColor" stroke="none"/><circle cx="17" cy="8" r="3.1" fill="currentColor" stroke="none"/><circle cx="12" cy="17" r="3.1" fill="currentColor" stroke="none"/>',
 rotation:'<path d="M3 8c2-6 16-7 18 0 2 5-7 9-12 5-3-3 1-6 5-4 3 2-1 6-5 9l-2 3"/>',
 thaw:'<path d="M8 2v10M3 5l10 5M3 10l10-5M16 9c-2 4-5 6-5 9a5 5 0 0 0 10 0c0-3-3-5-5-9Z"/>',
 other:'<path d="M12 3 22 21H2L12 3ZM12 9v5m0 3v.2"/>'
};
const ICON_COLOR={snow:'#0077c8',rain:'#006fbc',frost:'#056bba',freezing:'#006fbc',ice:'#14569a',heat:'#cf3f19',storm:'#865500',stormwind:'#865500',stormrain:'#865500',hail:'#8b3396',rotation:'#8b3396',thaw:'#006fbc'};
const warningTriangleSmall='<polygon points="7.5,2 13.5,12.392 1.5,12.392" fill="#fff" stroke="#d52229" stroke-width="1.7" stroke-linejoin="round"/><path d="M7.5 5.2v3.4" stroke="#151515" stroke-width="1.3" stroke-linecap="round"/><circle cx="7.5" cy="10.2" r=".65" fill="#151515" stroke="none"/>';
function warningGlyph(kind,level=0){if(kind==='durationrain')kind='rain';if(kind==='fogpotential')kind='fog';let glyph=GLYPHS[kind]||GLYPHS.other;
 // A filter tile has no warning severity; only actual map/list events use it.
 if(kind==='storm'&&Number.isInteger(level)&&level>=3&&level<=5)glyph='<path d="M17 3 10 13h5l-1 9 9-12h-5l1-7Z" fill="#ffce3d" stroke="#d29d2d" stroke-width=".7"/><g class="wx-storm-warning">'+warningTriangleSmall+'</g>';
 if(kind==='wind'&&Number.isInteger(level)&&level>=1&&level<=5)glyph='<path d="M4 3v18M2 21h6"/><path class="wx-windsock-flag" d="M4 5l15 3-3 7L4 12Z" fill="'+(level===1?'#ffffff':'#d51f32')+'" stroke="'+(level===1?'#536579':'#8c1523')+'"/>';
 return `<g color="${ICON_COLOR[kind]||'#263e55'}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>`}
function warningIcon(kind,level=0){return `<svg class="nw-icon" viewBox="0 0 24 24" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${warningGlyph(kind,level)}</svg>`}
function officialKind(a){const e=String(a.event||a.headline||'').toLowerCase();if(/tauwetter/.test(e))return 'thaw';if(/glatteis|gefrier|eisregen/.test(e))return 'ice';if(/schnee/.test(e))return 'snow';if(/glätte/.test(e))return 'ice';if(/frost/.test(e))return 'frost';if(/gewitter/.test(e))return 'storm';if(/hagel/.test(e))return 'hail';if(/wind|sturm|orkan/.test(e))return 'wind';if(/regen/.test(e))return 'rain';if(/nebel/.test(e))return 'fog';if(/hitze/.test(e))return 'heat';return 'other'}
const fmt=t=>new Date(t*1000).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'});
const berlinZone=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',timeZoneName:'short'});
const zoneAt=t=>berlinZone.formatToParts(new Date(t*1000)).find(p=>p.type==='timeZoneName')?.value;
function displayWarningWindow(start,end,endQualifier=''){
 const a=zoneAt(start),b=zoneAt(end),difference=a&&b&&a!==b;
 return fmt(start)+(difference?' '+a:'')+' – '+endQualifier+fmt(end)+(difference?' '+b:'');
}
const now=()=>Math.floor(Date.now()/1000),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fresh=(d,age,t=now())=>d?.schema===1&&Number.isFinite(d.generated)&&d.generated<=t+300&&t-d.generated<=age;
// The packet creation time is not a model run time and two ICON
// resolutions are not independent forecasts. Match the importer grouping.
function modelCoverage(packet){
 const entries=Array.isArray(packet?.models)?packet.models:[];
 const runs=entries.filter(m=>typeof m?.model==='string'&&m.model.trim()&&Number.isFinite(m.run)&&m.run>0);
 const expected=['ICON','IFS','GFS'];
 const modelIds=runs.map(m=>m.model.trim().toUpperCase());
 const families=new Set(modelIds.map(id=>id==='ICON-D2'||id==='ICON-EU'?'ICON':id).filter(id=>expected.includes(id)));
 const missing=expected.filter(id=>!families.has(id));
 const limited=missing.length?'Im Modell-Warnpaket fehlt: '+missing.join(', ')+'.':'';
 const notice=entries.length===0||runs.length===0?'Modellherkunft nicht belegt. Keine Entwarnung.':
  families.size<2?'Weniger als zwei unabhängige Modellfamilien verfügbar. Keine modellbasierte Bestätigung. '+limited+' Keine Entwarnung.':
  missing.length?limited+' Keine Entwarnung.':'';
 return {families:families.size,runs,notice};
}

function alertStage(a,t=now()){
 if(a.end<=t||a.start>=t+96*3600)return null;
 if(a.start>=t+86400)return 'upcoming';
 if(a.possible)return 'risk';
 return 'active';
}
function modelStage(code){return code>=11&&code<=15||code>=31&&code<=35?'active':code>=1&&code<=5||code>=21&&code<=25?'risk':null}
function stageMatches(code,stage){return stage==='upcoming'?modelStage(code)==='active':modelStage(code)===stage}
const timedGridCache=new WeakMap();
// The producer confidence code determines eligibility, not a second universal timer.
// The separately delivered extended outlook remains potential only.
function timedStage(code,start,end,t,outlook=false){const state=modelStage(code);if(!state||end<=t)return null;if(state==='risk'||outlook)return 'risk';return start<=t?'active':'upcoming'}
function modelLevel(code){return code%10}
const activeSeverity=Uint8Array.from({length:256},(_,c)=>modelStage(c)==='active'?modelLevel(c):0);
// One naming scheme for map, local warnings and push. Labels do not change thresholds.
const HAZARD_NAMES=Object.freeze({
 "storm": [
  "Leichtes Gewitter",
  "Kräftiges Gewitter",
  "Schweres Gewitter",
  "Schweres Unwetter",
  "Extremes Unwetter"
 ],
 "rain": [
  "Starkregen",
  "Kräftiger Starkregen",
  "Heftiger Starkregen",
  "Unwetterartiger Starkregen",
  "Extremer Starkregen"
 ],
 "durationrain": [
  "Dauerregen",
  "Ergiebiger Dauerregen",
  "Sehr ergiebiger Dauerregen",
  "Unwetterartiger Dauerregen",
  "Extremer Dauerregen"
 ],
 "snow": [
  "Leichter Schneefall",
  "Kräftiger Schneefall",
  "Heftiger Schneefall",
  "Unwetterartiger Schneefall",
  "Extremer Schneefall"
 ],
 "wind": [
  "Starke Böen",
  "Sturmböen",
  "Schwere Sturmböen",
  "Orkanböen",
  "Extreme Orkanböen"
 ],
 "frost": [
  "Leichter Frost",
  "Strenger Frost",
  "Sehr strenger Frost"
 ],
 "heat": [
  "Wärmebelastung",
  "Erhöhte Wärmebelastung",
  "Starke Hitze",
  "Sehr starke Hitze",
  "Extreme Hitze"
 ],
 "fog": [
  "Nebel",
  "Dichter Nebel",
  "Sehr dichter Nebel"
 ],
 "fogpotential": [
  "Nebelpotenzial"
 ],
 "freezing": [
  "Gefrierender Niederschlag möglich",
  "Eisregen / gefrierender Sprühregen"
 ],
 "ice": [
  "Glättegefahr",
  "Erhebliche Glättegefahr",
  "Schwere Glättegefahr",
  "Unwetterartige Glättegefahr",
  "Extreme Glättegefahr"
 ],
 "hail": [
  "Hagelpotenzial",
  "Potenzial für größeren Hagel",
  "Potenzial für großen Hagel",
  "Potenzial für sehr großen Hagel",
  "Potenzial für extrem großen Hagel"
 ],
 "stormwind": [
  "Gewitterböen-Potenzial",
  "Potenzial für stürmische Gewitterböen",
  "Potenzial für schwere Gewitterböen",
  "Potenzial für Orkanböen im Gewitter",
  "Potenzial für extreme Orkanböen"
 ],
 "stormrain": [
  "Konvektiver Starkregen",
  "Kräftiger konvektiver Starkregen",
  "Heftiger konvektiver Starkregen",
  "Unwetterartiger konvektiver Starkregen",
  "Extremer konvektiver Starkregen"
 ],
 "rotation": [
  "Rotationspotenzial (STP)"
 ],
 "mixed": [
  "Intensiver Mischniederschlag",
  "Starker Mischniederschlag",
  "Sehr starker Mischniederschlag"
 ]
});
function hazardTitle(kind,level){return HAZARD_NAMES[kind]?.[level-1]||TYPES[kind]||RADAR_ONLY[kind]||'Wettergefahr'}
function localHazardTitle(type,level,kind){
 const aliases={'Luftfrost':'frost','Sturm / Orkan':'wind','Glättegefahr':'ice','Gefrierender Niederschlag':'ice','Schneefall':'snow','Nebel':'fog','Hitze':'heat','Starkregen':'rain','Dauerregen':'durationrain'};
 if(/potenzial|hinweis/i.test(type||'')&&!kind)return type;
 const key=kind||aliases[type],known=typeof key==='string'&&(Object.hasOwn(HAZARD_NAMES,key)||Object.hasOwn(TYPES,key)||Object.hasOwn(RADAR_ONLY,key));return known?hazardTitle(key,level):type||'Wettergefahr';
}

function frostLevel(t){return !Number.isFinite(t)||t>=0?0:t< -20?3:t<=-10?2:1}
// Same local measured-visibility matrix as the point warning, including legacy cached observation assets.
function fogStationWarningLevel(v){return globalThis.WeatherObservation?.fogWarningLevel?.(v)??(!Number.isFinite(v)||v<0||v>500?0:v<50?3:v<150?2:1);}
function fogMapAt(point,observation=globalThis.WeatherObservation,terrain=globalThis.WeatherWarningTerrain,app=globalThis.WEATHER_APP_CONTEXT){
 if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))return null;
 // The terrain cache already serves the warning map. Low-zoom relief
 // cannot establish a local height in fog-prone mountains; exact station
 // markers keep their observation even if no detailed tile is available.
 const localHeight=app?.localTerrainHeight?.(point);
 const height=Number.isFinite(localHeight)?localHeight:terrain?.elevation?.(point[0],point[1],11);
 return observation?.fogAt?.(point,Number.isFinite(height)?height:NaN)??null;
}
// Older snapshots used -5/-10/-20 boundaries. Convert their stored codes
// conservatively at the individual cell, never promoting by area or range.
function legacyFrostCode(code,temp){
 if(!modelStage(code))return code;
 const old=modelLevel(code),level=old<=2?1:old===3?2:3;
 const cap=Number.isFinite(temp)?frostLevel(temp):Math.min(level,2);
 const safe=Math.min(level,cap);return safe?code-old+safe:0;
}
function pointInRing(x,y,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
 const [ax,ay]=ring[i],[bx,by]=ring[j];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
 }return inside}
const latitudeIndex=new WeakMap();
function pointInRingIndexed(x,y,ring){
 // Keep the original crossing equation on precisely the same geographic
 // edge coordinates. Latitude buckets only skip edges that cannot cross.
 let bands=latitudeIndex.get(ring);
 if(!bands){
  bands=new Map();
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [ax,ay]=ring[i],[bx,by]=ring[j];
   if(ay===by)continue;
   const lower=Math.floor(8*Math.min(ay,by)),upper=Math.floor(8*Math.max(ay,by));
   if(!Number.isFinite(lower)||!Number.isFinite(upper)||upper-lower>1440)return pointInRing(x,y,ring);
   const edge=[ax,ay,bx,by];
   for(let band=lower;band<=upper;band++){
    let list=bands.get(band);if(!list)bands.set(band,list=[]);
    list.push(edge);
   }
  }
  latitudeIndex.set(ring,bands);
 }
 const edges=bands.get(Math.floor(8*y));
 let inside=false;
 if(edges)for(const [ax,ay,bx,by] of edges)if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
 return inside;
}
function inPolygons(p,polygons){return polygons.some(poly=>pointInRing(...p,poly[0])&&!poly.slice(1).some(r=>pointInRing(...p,r)))}
const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
function stormFresh(d,t=now()){return fresh(d,1200,t)&&Number.isFinite(d.observed)&&d.observed<=t+60&&t-d.observed<=1200&&Array.isArray(d.cells)&&d.cells.every(c=>typeof c.id==='string'&&validPoint(c.point)&&Array.isArray(c.polygons)&&c.polygons.every(r=>r.length>=3&&r.every(validPoint))&&Array.isArray(c.path)&&c.path.every(p=>validPoint(p.point)&&Number.isFinite(p.time)&&p.time>d.observed&&p.time<=d.observed+3600&&Array.isArray(p.ellipse)))}
// Native MCD observations are independent diagnostics only. Source intensity
// is never an input to stormKinds/stormLevel, map markers, warnings or Push.
function validMcdPacket(d,t=now()){
 if(d?.schema!==1||d.product!=='DWD-MCD-observed'||!['ok','error'].includes(d.check?.status)||!Number.isInteger(d.check.checkedAt)||d.check.checkedAt>t+60||d.check.checkedAt<0)return false;
 if(d.check.status==='ok'&&d.check.error!==null||d.check.status==='error'&&typeof d.check.error!=='string')return false;
 const s=d.snapshot;if(s===null)return d.check.status==='error';
 if(!s||!Number.isInteger(s.observed)||s.observed<=0||s.observed>t+60||s.observed%300!==0||!Number.isInteger(s.sourceLastModifiedAt)||!Number.isInteger(s.fetchedAt)||s.observed>s.sourceLastModifiedAt||s.fetchedAt<s.observed||s.sourceLastModifiedAt>s.fetchedAt+30||s.fetchedAt>d.check.checkedAt+60||!(/^[a-f0-9]{64}$/.test(s.sourceSha256))||!Array.isArray(s.radarSites)||!Array.isArray(s.missingRadarSites)||!Array.isArray(s.objects)||s.objects.length>300)return false;
 const sites='ASB BOO DRS EIS ESS FBG FLD HNR ISN MEM NEU NHB OFT PRO ROS TUR UMD'.split(' ');
 if(!s.radarSites.length||new Set([...s.radarSites,...s.missingRadarSites]).size!==sites.length||s.radarSites.length+s.missingRadarSites.length!==sites.length||[...s.radarSites,...s.missingRadarSites].some(x=>!sites.includes(x)))return false;
 const expected='meso_'+new Date(s.observed*1000).toISOString().slice(0,10).replace(/-/g,'')+'_'+new Date(s.observed*1000).toISOString().slice(11,16).replace(':','')+'.xml';
 if(s.sourceFile!==expected)return false;
 const ids=new Set();
 return s.objects.every(o=>o&&o.observed===s.observed&&typeof o.sourceId==='string'&&/^[A-Za-z0-9._-]{1,48}$/.test(o.sourceId)&&o.id==='dwd-mcd:'+s.observed+':'+o.sourceId&&!ids.has(o.id)&&ids.add(o.id)&&validPoint(o.point)&&(o.sourceIntensity===null||Number.isInteger(o.sourceIntensity)&&o.sourceIntensity>=0&&o.sourceIntensity<=5)&&o.diagnostics&&typeof o.diagnostics==='object'&&Object.values(o.diagnostics).every(v=>v===null||Number.isFinite(v)));
}
function mcdState(d,t=now(),transportError=false){
 if(!validMcdPacket(d,t))return {state:'unavailable',snapshot:null};
 const s=d.snapshot;
 if(transportError||d.check.status==='error'||t-d.check.checkedAt>900||!s||t-s.observed>1200||s.observed>t)return {state:'degraded',snapshot:s||null};
 return {state:'observed',snapshot:s};
}
function linkedMcdObjects(d,storm,c,t=now(),transportError=false){
 const state=mcdState(d,t,transportError),s=state.snapshot;
 if(state.state!=='observed'||!stormFresh(storm,t)||s.observed!==storm.observed||!storm.cells.some(v=>v===c))return [];
 // Only the MCD center inside one unique original observed KONRAD polygon.
 // No association by proximity, fallback ellipse or future corridor.
 return s.objects.filter(o=>{const cells=storm.cells.filter(v=>v.polygons.some(r=>pointInRing(...o.point,r)));return cells.length===1&&cells[0]===c});
}
function stormKinds(c){const k=[];if(c.lightning>0)k.push('storm');if(c.rainFlag>0)k.push('stormrain','rain');if(c.hailFlag>0||c.hailArea>0)k.push('hail');if(c.gustFlag>0)k.push('stormwind','wind');return k}
function stormTitle(c){return c.lightning>0?'Gewitterzelle':'Konvektive Radar-Zelle'}
// DWD lineage/volumetric evidence is descriptive, not a WetterNah warning level.
function stormObservationEvidence(c){
 const d=c?.diagnostics;if(!d||typeof d!=='object')return [];
 const result=[];
 if(Number.isInteger(d.detections)&&d.detections>0)result.push(['Radar-Erfassungen',d.detections,'']);
 if(Array.isArray(d.lightningHistory5Min)&&d.lightningHistory5Min.some(v=>Number.isFinite(v)&&v>0)&&!(c.lightning>0))result.push(['Blitze in früheren Zellscans','Ja · aktuell kein Blitzsignal','']);
 if(Number.isFinite(d.vilKgM2)&&d.vilKgM2>=0)result.push(['VIL · Flüssigwasser-Säulenwert',d.vilKgM2,'kg/m²']);
 if(Number.isFinite(d.vilDensityGM3)&&d.vilDensityGM3>=0)result.push(['VIL-Dichte',d.vilDensityGM3,'g/m³']);
 if(Number.isFinite(d.verticalExtentM)&&d.verticalExtentM>=0)result.push(['Vertikale Echoausdehnung',d.verticalExtentM,'m']);
 if(Number.isFinite(d.assignedMesocyclones)&&d.assignedMesocyclones>0)result.push(['Radar-Rotationssignal','Mesozyklone im Zellprodukt · kein Tornadonachweis','']);
 if(d.splitEvent===true)result.push(['Zellteilung','Im Radarprodukt erkannt','']);
 if(d.mergeEvent===true)result.push(['Zellverschmelzung','Im Radarprodukt erkannt','']);
 return result;
}
function stormLevel(c){return Math.max(0,...[c.hailFlag,c.rainFlag,c.gustFlag].filter(v=>Number.isFinite(v)&&v>=0&&v<=3))}
function kmVector(a,b){return [(b[0]-a[0])*111.195*Math.cos((a[1]+b[1])/2*Math.PI/180),(b[1]-a[1])*111.195]}
function direction(c){const f=c.path.find(p=>Math.hypot(...kmVector(c.point,p.point))>.15);if(!f)return null;const [x,y]=kmVector(c.point,f.point);return (Math.atan2(x,y)*180/Math.PI+360)%360}
function offsetKm(p,x,y){return [p[0]+x/(111.195*Math.max(.15,Math.cos(p[1]*Math.PI/180))),p[1]+y/111.195]}
function stormRadius(c){return Math.max(.75,Math.sqrt(Math.max(0,c.areaKm2||0)/Math.PI),...c.polygons.flatMap(r=>r.map(p=>Math.hypot(...kmVector(c.point,p)))))}
function stormFootprint(c){return c.polygons.length?c.polygons:[Number.isFinite(c.areaKm2)&&c.areaKm2>0?stormEllipse(c.point,stormRadius(c),[0,0,0]):[]].filter(r=>r.length)}
function stormEllipse(p,r,e){const a=r+Math.max(0,e[0]||0),b=r+Math.max(0,e[1]||0),angle=(e[2]||0)*Math.PI/180;return Array.from({length:24},(_,i)=>{const k=i*Math.PI/12,x=a*Math.cos(k),y=b*Math.sin(k);return offsetKm(p,x*Math.sin(angle)+y*Math.cos(angle),x*Math.cos(angle)-y*Math.sin(angle))})}
function hull(points){const p=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const half=arr=>{const h=[];for(const q of arr){while(h.length>1&&cross(h.at(-2),h.at(-1),q)<=0)h.pop();h.push(q)}return h.slice(0,-1)};return half(p).concat(half([...p].reverse()))}
function stormCorridor(c,t){const r=stormRadius(c),steps=[{point:c.point,time:0,ellipse:[0,0,0]},...c.path],out=[];for(let i=1;i<steps.length;i++){const a=steps[i-1],b=steps[i];if(b.time<=t)continue;const poly=hull([...stormEllipse(a.point,r,a.ellipse),...stormEllipse(b.point,r,b.ellipse)]);if(poly.length>=3)out.push({ring:poly,time:b.time})}return out}
function stormHit(c,p,t){if(stormFootprint(c).some(r=>pointInRing(...p,r)))return {current:true};const f=stormCorridor(c,t).find(x=>pointInRing(...p,x.ring));return f?{current:false,time:f.time}:null}
function normalizeOfficial(doc,t){if(doc?.type!=='FeatureCollection'||!Array.isArray(doc.features)||Number.isFinite(doc.numberMatched)&&doc.numberMatched>doc.features.length)throw Error('Incomplete DWD WFS');const alerts=[];for(const f of doc.features){const p=f.properties||{},g=f.geometry||{};if(p.STATUS!=='Actual'||!['Alert','Update'].includes(p.MSGTYPE)||p.SCOPE!=='Public')continue;const start=Date.parse(p.ONSET||p.EFFECTIVE)/1000,end=Date.parse(p.EXPIRES)/1000,sent=Date.parse(p.SENT)/1000;if(![start,end,sent].every(Number.isFinite)||end<=Math.max(t,start)||sent>t+300)continue;const polygons=g.type==='MultiPolygon'?g.coordinates:g.type==='Polygon'?[g.coordinates]:[];if(!Array.isArray(polygons)||!polygons.length||!polygons.every(poly=>poly.length&&poly.every(r=>r.length>=4&&r.every(c=>validPoint(c)&&c[0]>=4&&c[0]<=17&&c[1]>=46&&c[1]<=56))))continue;alerts.push({id:p.IDENTIFIER||f.id,start,end,sent,level:({Minor:1,Moderate:2,Severe:3,Extreme:4})[p.SEVERITY]||0,possible:['Possible','Unknown','Unlikely'].includes(p.CERTAINTY)||/VORAB/i.test(p.HEADLINE||''),certainty:p.CERTAINTY,event:p.EVENT,headline:p.HEADLINE,description:p.DESCRIPTION,instruction:p.INSTRUCTION,altitude:p.ALTITUDE,ceiling:p.CEILING,polygons})}return {schema:1,generated:t,source:'DWD WFS live',alerts}}
function pickPeriods(d,t,window){if(!d)return [];if(window==='now')return d.periods.filter(p=>p.start<=t&&p.end>t);const start=window==='6-12'?t+21600:window==='12-24'?t+43200:t,end=window==='0-6'?t+21600:window==='6-12'?t+43200:t+86400;return d.periods.filter(p=>p.end>start&&p.start<end)}
function radarKind(code){return code===2||code===3?'rain':code===4||code===5?'freezing':code===7?'snow':code===6?'mixed':code===9||code===10?'hail':'precip'}
// A time-matched HymecNG freezing-phase classification is a glatteis signal even at trace rates.
// Not proof that every road surface is icy; missing or unclassified phase cannot create this signal.
// Rain rates are observation signals, not measured 1/3/6-hour totals.
 // Existing model, KONRAD, official and non-rain radar warnings are unchanged.
function radarHazards(rate,phase){if(!Number.isFinite(rate)||rate<=0)return [];const kind=radarKind(phase);if(kind==='precip'||kind==='rain')return [];if(kind==='freezing')return [{kind:'ice',level:2}];const level=rate>=60?3:rate>=30?2:rate>=15?1:0;return level?[{kind,level}]:[]}
function radarRateDecision(sample,phase,evidence,corroborated=false){
 const hazards=radarHazards(sample?.rate,phase),kind=radarKind(phase);
 const confirmedQuality=!!sample&&evidence?.quality==='repeated-isolated-crosscheck'&&evidence.time===sample.time&&Math.abs(evidence.rate-sample.rate)<1e-6;
 const qualify=kind==='rain'&&sample?.priority===0&&sample.rateFactor===12&&/DWD/.test(sample.source||'')&&confirmedQuality&&!corroborated;
 const rateSignal=['rain','precip'].includes(kind)&&Number.isFinite(sample?.rate)&&sample.rate>=15?{kind,rate:sample.rate,time:sample.time,source:sample.source}:null;
 // Keep the original suspect measurement and unqualified signal visible.
 return {hazards,quality:qualify?evidence:null,rawQuality:confirmedQuality?evidence:null,rateSignal};
}
// Give a time-matched freezing radar signal one place in the active point
// detail: enrich an overlapping ice forecast, otherwise show it on its own.
function radarIceForecastIndex(events,t){
 return events.findIndex(e=>e.kind==='ice'&&(e.regionalEventPhases?e.regionalEventPhases.some(p=>p.state==='active'&&p.start<=t&&t<p.end):e.start<=t&&t<e.end&&modelStage(e.code)==='active'));
}

function radarPhaseCode(phase,p,time){if(!phase||!p||!Number.isFinite(time)||Math.abs(phase.time-time)>300000)return null;const n=cellsForPoint(phase.grid,p);return n<0?null:phase.raw.charCodeAt(n)}
function eventsInWindow(events,periods){return events.filter(e=>periods.some(p=>(e.riskIntervals||[e]).some(r=>p.end>r.start&&p.start<r.end)))}
function cellsForPoint(g,p){const x=Math.round((p[0]-g.west)/g.step),y=Math.round((p[1]-g.south)/g.step);return x>=0&&y>=0&&x<g.nx&&y<g.ny?y*g.nx+x:-1}
// Warning contours span connected areas; numeric details must NEVER aggregate
// unrelated cells in that contour. Sample the clicked cell only.
const packetCache=new Map();let packetBytes=0;
function clearPackets(){packetCache.clear();packetBytes=0;}
function packedShape(s,width,size){
 if(typeof s!=='string')return false;
 if(!s.startsWith('r1:'))return s.length===4*Math.ceil(size*width/3);
 return s.startsWith('r1:'+width+':')&&s.length<=5+4*Math.ceil(size*width/3);
}
function runPacket(s,width){
 if(!s.startsWith('r1:'+width+':'))return null;
 const b=atob(s.slice(5)),stride=4+width;if(!b.length||b.length%stride)throw Error('warning runs');
 return {b,stride,count:b.length/stride};
}
function runEnd(b,o){return (b.charCodeAt(o)|b.charCodeAt(o+1)<<8|b.charCodeAt(o+2)<<16|b.charCodeAt(o+3)<<24)>>>0}
function packedValue(s,n,width){
 if(typeof s!=='string'||n<0)return undefined;
 if(s.startsWith('r1:')){
  const {b,stride,count}=runPacket(s,width);let lo=0,hi=count;
  while(lo<hi){const m=(lo+hi)>>>1;if(runEnd(b,m*stride)<=n)lo=m+1;else hi=m}
  if(lo===count)return undefined;const o=lo*stride+4;
  return width===1?b.charCodeAt(o):(b.charCodeAt(o)|b.charCodeAt(o+1)<<8)<<16>>16;
 }
 const i=n*width,j=Math.floor(i/3)*4,b=atob(s.slice(j,j+8)),o=i%3;
 if(o+width>b.length)return undefined;
 return width===1?b.charCodeAt(o):(b.charCodeAt(o)|b.charCodeAt(o+1)<<8)<<16>>16;
}
function unpackRisk(s,size,width=1){
 if(!packedShape(s,width,size))throw Error('warning packet size');
 const old=packetCache.get(s);if(old){packetCache.delete(s);packetCache.set(s,old);return old}
 const a=width===1?new Uint8Array(size):new Int16Array(size);
 if(s.startsWith('r1:')){
  const {b,stride,count}=runPacket(s,width);let start=0;
  for(let i=0;i<count;i++){const o=i*stride,end=runEnd(b,o),v=width===1?b.charCodeAt(o+4):(b.charCodeAt(o+4)|b.charCodeAt(o+5)<<8)<<16>>16;
   if(end<=start||end>size)throw Error('warning run bounds');a.fill(v,start,end);start=end}
  if(start!==size)throw Error('incomplete warning runs');
 }else{const b=atob(s);if(b.length!==size*width)throw Error('warning length');for(let i=0;i<size;i++)a[i]=width===1?b.charCodeAt(i):(b.charCodeAt(i*2)|b.charCodeAt(i*2+1)<<8)<<16>>16}
 packetCache.set(s,a);packetBytes+=a.byteLength;
 while(packetBytes>8*1024*1024&&packetCache.size>1){const k=packetCache.keys().next().value;packetBytes-=packetCache.get(k).byteLength;packetCache.delete(k)}
 return a;
}
const SNOW_PROVENANCE=['snowBasis','snowBasisHours','snowBasisOrog','snowBasisSource'];
const SNOW_TIMING_PROVENANCE=['snowBasisEnd','snowEventStart','snowEventEnd'];
const FREEZING_ALT_FIELDS=['freezingAlt','freezingAltSource','freezingAltGround','freezingAltBound'];
const ICE_FREEZING_ALT_FIELDS=['iceFreezingAlt','iceFreezingAltSource','iceFreezingAltGround','iceFreezingAltBound'];
function metricAt(period,kind,n){
 if((['snow','snowMin','snowMax',...SNOW_PROVENANCE,...SNOW_TIMING_PROVENANCE,'durationrain','durationrainBasis','durationrainBasisHours','stormhour','iceCause','iceGround','icePrecip','icePrecipHours','freezingGround','freezingUpper','iceFreezingUpper',...FREEZING_ALT_FIELDS,...ICE_FREEZING_ALT_FIELDS].includes(kind))&&period.metricVersion!==2)return NaN;
 const m=period.metricValues?.[kind];if(n<0)return NaN;let v;
 if(m){if(n*2+1>=m.length)return NaN;v=(m.charCodeAt(n*2)|(m.charCodeAt(n*2+1)<<8))<<16>>16;}
 else {const raw=period.metricPackets?.[kind];if(typeof raw!=='string')return NaN;try{v=packedValue(raw,n,2);}catch{return NaN}}
 return !Number.isFinite(v)||v===-32768?NaN:v/10;
}
// The producer carries a single qualifying non-overlapping rolling window;
// repeated evidence on adjacent slots is never an amount to add.
const RAIN_PROVENANCE=['durationrainBasisEnd','durationrainEventStart','durationrainEventEnd','durationrainEventAmount','durationrainSource'];
function durationrainBasis(period,n,code){
 const amount=metricAt(period,'durationrainBasis',n),hours=metricAt(period,'durationrainBasisHours',n);
 if(!(Number.isFinite(amount)&&amount>0&&[12,24,48,72].includes(hours)&&modelStage(code)))return null;
 const [basisEnd,eventStart,eventEnd,eventAmount,sourceIndex]=RAIN_PROVENANCE.map(k=>metricAt(period,k,n));
 const ambiguous=metricAt(period,'durationrainAmbiguous',n)===1;
 const source=period.durationrainSources?.[sourceIndex];
 const end=period.end+basisEnd*3600,start=end-hours*3600,from=period.end+eventStart*3600,to=period.end+eventEnd*3600;
 const exact=source&&Number.isInteger(basisEnd)&&Number.isInteger(eventStart)&&Number.isInteger(eventEnd)&&from<=start&&end<=to&&to>from&&Number.isFinite(eventAmount)&&eventAmount>=amount-.1;
 return {amount,hours,level:modelLevel(code),...(ambiguous?{ambiguous:true}:{}),...(exact?{start,end,eventStart:from,eventEnd:to,eventAmount,source}:{} )};
}
function strongerRainBasis(a,b){
 if(!a)return b||null;if(!b)return a;
 return b.level>a.level||b.level===a.level&&(b.hours<a.hours||b.hours===a.hours&&b.amount>a.amount)?b:a;
}
function rainBasisText(b,level){return b&&b.level===level?' Grundlage für L'+level+': '+b.amount.toLocaleString('de-DE',{maximumFractionDigits:1})+' l/m² in '+b.hours+' h'+(b.ambiguous?' (mögliche Obergrenze des Flüssiganteils; Niederschlagsphase nicht durchgehend eindeutig)':'')+(b.source?' ('+b.source.model+', '+displayWarningWindow(b.start,b.end)+'). Modelliertes Gesamtereignis '+displayWarningWindow(b.eventStart,b.eventEnd)+': '+b.eventAmount.toLocaleString('de-DE',{maximumFractionDigits:1})+' l/m².':' (rollierender Modellzeitraum).'):'';}
function snowWarningBasis(period,n,code){
 if(!modelStage(code))return null;
 const [amount,hours,orog,sourceIndex]=SNOW_PROVENANCE.map(k=>metricAt(period,k,n));
 const source=period.snowBasisSources?.[sourceIndex];
 if(!(Number.isFinite(amount)&&amount>0&&Number.isFinite(hours)&&hours>0&&source?.model))return null;
 const result={amount,hours,orog:Number.isFinite(orog)?orog*10:null,source,level:modelLevel(code)};
 // Only native hourly evidence carries exact window timing. An inherited
 // coarse envelope (or a legacy packet) cannot reconstruct these offsets.
 if(!period.hourlyWarningPhase||!Number.isInteger(hours)||!Number.isInteger(source.run)||source.run<=0||!Number.isFinite(source.step)||source.step<=0)return result;
 const [basisEnd,eventStart,eventEnd]=SNOW_TIMING_PROVENANCE.map(k=>metricAt(period,k,n));
 const end=period.end+basisEnd*3600,start=end-hours*3600;
 if(Number.isInteger(basisEnd)&&basisEnd>=0&&start>=source.run&&start<=period.start&&end>=period.end){
  result.start=start;result.end=end;
  const from=period.end+eventStart*3600,to=period.end+eventEnd*3600;
  if(Number.isInteger(eventStart)&&Number.isInteger(eventEnd)&&from>=source.run&&from<=start&&to>=end&&to>from){result.eventStart=from;result.eventEnd=to;}
 }
 return result;
}
function strongerSnowBasis(a,b){if(!a)return b||null;if(!b)return a;return b.level>a.level||b.level===a.level&&(b.hours<a.hours||b.hours===a.hours&&b.amount>a.amount)?b:a;}
function snowBasisText(b,level){
 if(!b||b.level!==level)return '';
 const n=v=>v.toLocaleString('de-DE',{maximumFractionDigits:1});
 return ' Grundlage für L'+level+': '+n(b.amount)+' cm geschätzter Neuschnee in '+n(b.hours)+' h ('+b.source.model+(Number.isFinite(b.orog)?', Modellgelände '+n(b.orog)+' m':'')+(Number.isFinite(b.start)&&Number.isFinite(b.end)?', '+displayWarningWindow(b.start,b.end):'')+').'+(Number.isFinite(b.eventStart)&&Number.isFinite(b.eventEnd)?' Zusammenhängende Schneefallphase in diesem Modell: '+displayWarningWindow(b.eventStart,b.eventEnd)+'.':'');
}
const SHORT_BASIS_FIELDS=['shortRainBasis','shortRainMeta','stormRainBasis','stormRainMeta','hailShip'];
function shortRainEvidence(period,n,kind){
 const k=kind==='stormrain'?'stormRain':'shortRain',amount=metricAt(period,k+'Basis',n),meta=metricAt(period,k+'Meta',n),code=period.decoded[kind]?.[n];
 if(!Number.isFinite(amount)||amount<=0||!Number.isInteger(meta)||meta<0||!modelStage(code))return null;
 const source=period.durationrainSources?.[Math.floor(meta/100)],rest=meta%100,cls=Math.floor(rest/20),hours=[1,3,6][cls],offset=Math.floor((rest%20)/2)-3,uncertain=!!(rest%2);
 const end=(period.shortBasisAnchor??period.end)+offset*3600,start=end-hours*3600;
 if(!source||!hours||offset< -2||offset>5||start>=period.end||end<=period.start)return null;
 return {amount,hours,level:modelLevel(code),source,start,end,uncertain};
}
function strongerShortBasis(a,b){
 if(!a)return b||null;if(!b)return a;
 return b.level>a.level||b.level===a.level&&(a.uncertain&&!b.uncertain||a.uncertain===b.uncertain&&(b.hours<a.hours||b.hours===a.hours&&b.amount>a.amount))?b:a;
}
function shortBasisText(b){
 if(!b)return '';
 return b.amount.toLocaleString('de-DE',{maximumFractionDigits:1})+' l/m² in '+b.hours+' h ('+b.source.model+', '+displayWarningWindow(b.start,b.end)+')'+(b.uncertain?'; mögliche Obergrenze des Flüssiganteils; Phase im Zeitraum nicht lückenlos belegt':'');
}
function freezingBound(period,kind,n){
 if(kind!=='ice'&&kind!=='freezing')return null;
 const amount=metricAt(period,kind==='ice'?'iceFreezingUpper':'freezingUpper',n);
 const end=period.freezingBoundEnd??period.end,hours=period.freezingBoundHours??(period.end-period.start)/3600;
 return Number.isFinite(amount)&&amount>0&&[1,3].includes(hours)?{amount,hours,start:end-hours*3600,end}:null;
}
function strongerFreezingBound(a,b){return !a?b||null:!b?a:b.amount>a.amount?b:a;}
function freezingBoundText(b){
 if(!b)return '';
 return ' Im Modell höchstens '+b.amount.toLocaleString('de-DE',{maximumFractionDigits:1})+' l/m² gefrierender Niederschlag in '+b.hours+' h ('+displayWarningWindow(b.start,b.end)+'); Gesamtniederschlag im Intervall, gefrierender Anteil nicht sicher bestimmbar. Eisauflage nicht belastbar quantifizierbar.';
}
function freezingAltEvidence(period,kind,n){
 if(kind!=='ice'&&kind!=='freezing')return null;
 const [amount,sourceIndex,ground,bound]=(kind==='ice'?ICE_FREEZING_ALT_FIELDS:FREEZING_ALT_FIELDS).map(k=>metricAt(period,k,n));
 const source=period.snowBasisSources?.[sourceIndex],end=period.freezingBoundEnd??period.end,hours=period.freezingBoundHours??(period.end-period.start)/3600,start=end-hours*3600;
 if(!modelStage(period.decoded[kind]?.[n])||!(Number.isFinite(amount)&&amount>0&&Number.isInteger(sourceIndex)&&sourceIndex>=0&&source?.model&&Number.isInteger(source.run)&&source.run<=start&&source.run>0&&Number.isFinite(source.step)&&source.step>0&&Number.isFinite(ground)&&ground<=0&&[0,1].includes(bound)&&[1,3].includes(hours)&&start<period.end&&end>period.start))return null;
 return {amount,source,ground,start,end,hours,bound:bound===1};
}
function strongerFreezingAlt(a,b){return !a?b||null:!b?a:a.bound!==b.bound?(a.bound?b:a):b.amount>a.amount?b:a;}
function freezingAltText(b){
 if(!b)return '';
 const n=v=>v.toLocaleString('de-DE',{maximumFractionDigits:1});
 return ' Ein weiteres beteiligtes Modell ('+b.source.model+') berechnet '+(b.bound?'höchstens ':'')+n(b.amount)+' l/m² in '+b.hours+' h ('+displayWarningWindow(b.start,b.end)+')'+(b.bound?' als Gesamtniederschlag; Gefrieranteil nicht durchgehend bestimmbar.':' mit Gefrierphase an den Intervallgrenzen.')+' Modellierte Bodentemperatur '+n(b.ground)+' °C am Intervallende. Einzelmodellwert, keine Ereignisgesamtsumme oder gemessene Eisdicke.';
}
function areaStats(period,g,kind,n,stage){
 const v=metricAt(period,kind,n),known=Number.isFinite(v),maxFrost=kind==='frost'?metricAt(period,'frostMax',n):NaN;
 const signal=k=>modelStage(period.decoded[k]?.[n])!==null;
 const gust=signal('stormwind')?metricAt(period,'stormwind',n):NaN;
 const hour=signal('stormrain')?metricAt(period,'stormhour',n):NaN;
 const rain3=signal('stormrain')?metricAt(period,'stormrain',n):NaN;
 const snowMin=kind==='snow'?metricAt(period,'snowMin',n):NaN,snowMax=kind==='snow'?metricAt(period,'snowMax',n):NaN;
 const hailCm=signal('hail')&&period.warningVersion===3?metricAt(period,'hail',n):NaN;
 const rainHour=kind==='rain'?metricAt(period,'rainHour',n):NaN,stau=kind==='durationrain'&&metricAt(period,'rainStau',n)>0;
 const ground=kind==='ice'?metricAt(period,'iceGround',n):kind==='freezing'?metricAt(period,'freezingGround',n):NaN;
 const snowKnown=Number.isFinite(snowMin)&&Number.isFinite(snowMax)&&snowMin>=0&&snowMax>=snowMin;
 return {lo:known?v:Infinity,hi:known?(Number.isFinite(maxFrost)?Math.max(v,maxFrost):v):-Infinity,sum:known?v:0,known:+known,count:1,
  snowLo:snowKnown?snowMin:0,snowHi:snowKnown?snowMax:0,snowKnown:+snowKnown,...(kind==='snow'?{snowBasis:snowWarningBasis(period,n,period.decoded[kind]?.[n])}:{}),
  freezingBound:freezingBound(period,kind,n),freezingAlt:freezingAltEvidence(period,kind,n),groundLo:Number.isFinite(ground)?ground:Infinity,groundHi:Number.isFinite(ground)?ground:-Infinity,icePrecip:metricAt(period,'icePrecip',n),icePrecipHours:metricAt(period,'icePrecipHours',n),iceCause:metricAt(period,'iceCause',n)||0,iceAmount:metricAt(period,'iceAmount',n),iceHours:metricAt(period,'iceHours',n),gust:Number.isFinite(gust)?gust:-Infinity,
  hour:Number.isFinite(hour)?hour:-Infinity,rain3:Number.isFinite(rain3)?rain3:-Infinity,
  rainHour:Number.isFinite(rainHour)?rainHour:-Infinity,shortRainBasis:kind==='rain'?shortRainEvidence(period,n,'rain'):null,stormRainBasis:signal('stormrain')?shortRainEvidence(period,n,'stormrain'):null,hailShip:signal('hail')?metricAt(period,'hailShip',n):NaN,stau,...(kind==='durationrain'?{rainBasis:durationrainBasis(period,n,period.decoded[kind]?.[n])}:{}),hail:signal('hail'),hailCm:Number.isFinite(hailCm)?hailCm:-Infinity,windRisk:signal('stormwind'),rainRisk:signal('stormrain')};
}
function iceCauseLabels(bits){return [[1,'überfrierende Nässe'],[2,'Schneeglätte'],[4,'Eisregen / gefrierender Sprühregen'],[8,'Reifglätte'],[16,'Schneematsch']].filter(([b])=>bits&b).map(([,s])=>s)}
function wholeTemperature(v){return Number.isFinite(v)?String(Math.sign(v)*Math.round(Math.abs(v))||0):'—'}
function eventSummary(kind,stats,stage,level=1,qualifier='',modern=true,daily=false){
 const title=hazardTitle(kind,level),prefix=qualifier?qualifier+' ':'';
 const verb=stage==='risk'?'sind möglich':'werden erwartet';
 const n=v=>v.toLocaleString('de-DE',{maximumFractionDigits:1}),range=(a,b)=>a===b?n(a):n(Math.min(a,b))+' bis '+n(Math.max(a,b));
 if(modern&&kind==='frost'&&Number.isFinite(stats.lo)){const a=wholeTemperature(stats.hi),b=wholeTemperature(stats.lo),label=daily&&level===1?'leichter Dauerfrost':title==='Luftfrost'?'Luftfrost':title[0].toLowerCase()+title.slice(1);return prefix+(qualifier?'wird ':'Es wird ')+label+' mit Temperaturen '+(a===b?'von '+a:'zwischen '+a+' und '+b)+' °C '+(stage!=='risk'?'erwartet.':'für möglich gehalten.');}
 if(modern&&kind==='snow'&&stats.snowKnown===stats.count&&stats.snowHi>0){const lo=Math.floor(stats.snowLo),hi=Math.max(1,Math.ceil(stats.snowHi));return prefix+range(lo,hi)+' cm Neuschnee '+(stage==='risk'?'möglich.':'werden erwartet.')+snowBasisText(stats.snowBasis,level);}
 if(modern&&kind==='hail'&&Number.isFinite(stats.hi)&&stats.hi>0)return 'Hagel bis '+n(stats.hi)+' cm möglich (modellierte maximale Korngröße).';
 if(kind==='hail'&&Number.isFinite(stats.hailShip)&&stats.hailShip>=1)return 'Hagelpotenzial: Modellindex SHIP '+n(stats.hailShip)+' (dimensionslos). Korngröße nicht belastbar ableitbar.';
 if(kind==='wind'||kind==='stormwind'){if(Number.isFinite(stats.hi)){const complete=stats.known===stats.count&&Number.isFinite(stats.lo)&&stats.count>0,lo=Math.round(stats.lo),hi=Math.round(stats.hi),different=complete&&lo<hi;return prefix+(different?'Böen von '+lo+' bis '+hi:'Böen bis '+hi)+' km/h '+(stage==='risk'?'möglich.':'werden erwartet.')+(different?' Spanne berechneter Modellwerte im Ereigniszeitraum.':complete?'':' Maximum verfügbarer Modellwerte.');}}
 if(kind==='durationrain'&&stats.known===stats.count&&stats.sum>0)return (stats.stau?'In Staulagen ':'')+n(stats.sum)+' l/m² Niederschlag im '+(stage==='risk'?'angegebenen Zeitraum möglich.':'Warnzeitraum werden erwartet.')+rainBasisText(stats.rainBasis,level)+(stats.rainBasis?.level===level?'':' Maßgeblicher Akkumulationszeitraum nicht belegt.');
 if(kind==='durationrain'&&rainBasisText(stats.rainBasis,level))return 'Dauerregen im Zeitraum '+(stage==='risk'?'möglich.':'wird erwartet.')+' Gesamtsumme nicht vollständig verfügbar.'+rainBasisText(stats.rainBasis,level);
 if(kind==='rain'||kind==='stormrain'){
  const b=kind==='rain'?stats.shortRainBasis:stats.stormRainBasis;
  if(b&&b.level===level)return (kind==='rain'?'Starkregen':'Konvektiver Starkregen')+' '+(stage==='risk'?'möglich.':'wird erwartet.')+' Grundlage für L'+level+': '+shortBasisText(b)+'.'+(kind==='stormrain'?' Konvektionssignal im Warnabschnitt; Menge nicht durchgehend konvektiv belegt.':'');
 }
 if(kind==='rain'&&Number.isFinite(stats.rainHour)&&stats.rainHour>=15)return 'Starkregen mit Mengen bis '+n(stats.rainHour)+' l/m² innerhalb einer Stunde '+verb+'.'+(stats.known===stats.count?' Im Warnzeitraum insgesamt '+n(stats.sum)+' l/m².':'');
 const subject=kind==='frost'?'Luftfrost':TYPES[kind];let lead=stage!=='risk'?'Am ausgewählten Ort wird '+subject+' erwartet.':'Am ausgewählten Ort besteht die Möglichkeit für '+subject+'.';
 const groundText=Number.isFinite(stats.groundLo)&&Number.isFinite(stats.groundHi)?' Modellierte Bodentemperatur: '+range(stats.groundLo,stats.groundHi)+' °C (keine direkte Fahrbahnmessung).':'';
 if(kind==='freezing')return (qualifier?qualifier+': ':'')+'Glättegefahr durch gefrierenden Regen oder Sprühregen am ausgewählten Ort.'+groundText+(stats.known===stats.count&&stats.sum>0?' Modellierter Niederschlag mit durchgehend belegter Gefrierphase: '+n(stats.sum)+' l/m² im Zeitraum.':stats.known===stats.count&&stats.sum===0?' Gefrierphase signalisiert, keine positive Menge in der Modellauflösung der gewählten Grundlage nachgewiesen.':' Quantitative Eisregenmenge nicht vollständig belegt.')+freezingBoundText(stats.freezingBound)+freezingAltText(stats.freezingAlt);
 if(kind==='ice'){
  const causes=iceCauseLabels(stats.iceCause);
  return (qualifier?qualifier+': ':'')+'Glättegefahr am ausgewählten Ort.'+(causes.length?' Mögliche Ursache: '+causes.join(', ')+'.':' Ursache nicht aus den verfügbaren Modelldaten ableitbar.')+(Number.isFinite(stats.iceAmount)&&Number.isFinite(stats.iceHours)&&stats.iceAmount>0&&stats.iceHours>0?' Modelliertes Eisregenereignis: '+n(stats.iceAmount)+' l/m² in '+n(stats.iceHours)+' h. Eisansatz möglich; keine gemessene Eisdicke.':'')+groundText+(Number.isFinite(stats.icePrecip)&&stats.icePrecip>0&&Number.isFinite(stats.icePrecipHours)&&stats.icePrecipHours>0?' Modellierter Intervallniederschlag bis '+n(stats.icePrecip)+' l/m² in '+n(stats.icePrecipHours)+' h (keine Eisdicke).':(stats.iceCause&4)&&stats.icePrecip===0?' Gefrierphase signalisiert, keine positive Menge in der Modellauflösung der gewählten Grundlage nachgewiesen.':'')+freezingBoundText(stats.freezingBound)+freezingAltText(stats.freezingAlt);
 }
 if(kind==='storm'){
  const hints=[];if(stats.windRisk)hints.push('Gefahr von Sturmböen'+(Number.isFinite(stats.gust)?' bis '+Math.round(stats.gust)+' km/h':''));
  if(stats.hail)hints.push(Number.isFinite(stats.hailCm)?'Hagel bis '+stats.hailCm.toLocaleString('de-DE')+' cm (RUC-Modellpotenzial)':Number.isFinite(stats.hailShip)&&stats.hailShip>=1?'Hagelpotenzial (SHIP '+n(stats.hailShip)+', Korngröße nicht ableitbar)':'Hagel möglich');
  if(stats.rainRisk)hints.push('Starkregen'+(stats.stormRainBasis?' '+shortBasisText(stats.stormRainBasis):Number.isFinite(stats.hour)?' bis '+stats.hour.toLocaleString('de-DE')+' l/m² in einer Stunde (Modellmaximum)':Number.isFinite(stats.rain3)?' bis '+stats.rain3.toLocaleString('de-DE')+' l/m² in 3 Stunden':''));
  return lead+(hints.length?' Begleitgefahren: '+hints.join(' · ')+'.':'');
 }
 if(kind==='snow'){
  const basis=snowBasisText(stats.snowBasis,level);
  // These counters describe only this source phase, not the independently
  // qualified multi-phase event. The rolling threshold witness is not additive.
  if(basis)return lead+basis+(stats.snowKnown===stats.count?'':' Für diesen Modellabschnitt ist die Neuschneesumme nicht vollständig berechenbar.');
  if(stats.snowKnown===stats.count&&stats.snowHi>0){
   const lower=stats.snowLo>0&&stats.snowLo<1?'unter 1':Math.floor(stats.snowLo).toLocaleString('de-DE');
   const upper=Math.max(1,Math.ceil(stats.snowHi)).toLocaleString('de-DE');
   return lead+' Möglicher Neuschnee: '+(lower===upper?upper+' cm':lower+' bis '+upper+' cm')+' im angegebenen Zeitraum (Spanne verfügbarer Modellwerte, keine kalibrierte Unsicherheit).';
  }
  if(!stats.snowKnown||stats.snowKnown<stats.count)return lead+' Schneefallsignal vorhanden, aber die Neuschneemenge ist nicht ausreichend berechenbar.';
  return lead+' Schneefall signalisiert, aber kein messbarer Neuschneezuwachs berechnet; keine belastbare Zentimeterangabe.';
 }
 if(kind==='fogpotential')return 'Örtlich kann sich Nebel bilden, besonders in Mulden und Tallagen. Die tatsächliche Sichtweite ist derzeit nicht gesichert.';
 if(kind==='fog'&&Number.isFinite(stats.lo)){
  // The regional metric uses 0.1 km storage steps, not metre precision.
  const sight=v=>v===0?'unter 50 m':n(v*1000)+' m';
  return lead+' Sichtweite: '+(stats.lo===stats.hi?sight(stats.lo):sight(stats.lo)+' bis '+sight(stats.hi))+' (Modellangabe, auf 100 m gerundet).';
 }
 if(!METRICS[kind])return lead;
 if(!Number.isFinite(stats.lo))return lead+' '+METRICS[kind][2]+': keine verfügbaren Modellwerte.';
 const [unit,digits,label]=METRICS[kind],factor=kind==='fog'?1000:1,num=v=>(v*factor).toLocaleString('de-DE',{maximumFractionDigits:digits});
 if(ACCUMULATED.has(kind))return lead+' '+label+': '+(stats.known===stats.count?num(stats.sum)+' '+unit+' im angegebenen Zeitraum.':'keine vollständige Modellabdeckung für die Gesamtsumme.');
 if(kind==='wind'||kind==='stormwind')return lead+' Böen bis '+num(stats.hi)+' '+unit+'.';
 return lead+' '+label+': '+(num(stats.lo)===num(stats.hi)?num(stats.lo):num(stats.lo)+' bis '+num(stats.hi))+' '+unit+'.';
}
// Meteorological component ledger: the parent event and component window are
// distinct. The producer's convective-context fields are not physical proof
// of a particular radar cell or of a measured ground gust. Keep plain wind /
// rain warnings independent until an explicit, validated source event link.
function stormComponentLedger(periods,n,event){
 if(!Number.isInteger(n)||n<0||event?.kind!=='storm'||!Number.isFinite(event.start)||!Number.isFinite(event.end)||event.end<=event.start)return {components:[],quantities:[]};
 const components=[],seen=new Set();
 const append=x=>{const key=[x.kind,x.start,x.end,x.level,x.state,x.source?.model,x.source?.run,x.value,x.basis?.start,x.basis?.end].join('|');if(!seen.has(key)){seen.add(key);components.push(x)}};
 for(const p of periods){
  if(!Number.isFinite(p.start)||!Number.isFinite(p.end)||p.end<=p.start||p.start<event.start||p.end>event.end||!modelStage(p.decoded?.storm?.[n]))continue;
  for(const [kind,label,unit] of [['stormrain','Niederschlag im Gewitterzeitfenster','l/m²'],['stormwind','Böen im Gewitterzeitfenster','km/h'],['hail','Hagelpotenzial','cm']]){
   const code=p.decoded?.[kind]?.[n],state=modelStage(code);if(!state)continue;
   const entry={kind,label,unit,start:p.start,end:p.end,state:state==='active'?'forecast':'risk',level:modelLevel(code),relation:'model-context-only',complete:false,source:{product:'Regionale Warnanalyse'},value:null,basis:null};
   if(kind==='stormrain'){
    const b=shortRainEvidence(p,n,kind);
    // Rolling maxima may overlap several slots. Keep one actual basis window;
    // never turn a rate or a sum of overlapping bases into an event amount.
    if(b?.source?.model&&Number.isFinite(b.source.run)&&Number.isFinite(b.source.step)&&b.source.step>0&&b.source.run<=b.start&&b.start>=event.start&&b.end<=event.end){
     Object.assign(entry,{value:b.amount,basis:b,source:b.source,relation:'producer-convective-rain-context'});
     // Exact forecast accumulation, not a pure convective fraction, only when
     // the producer has not marked the phase/amount as an upper bound.
     entry.complete=!b.uncertain;
    }else if(b){entry.basis=b;entry.note='Bezugsfenster überschreitet das Gewitterereignis oder Herkunft nicht vollständig belegt.';}
   }else if(kind==='stormwind'){
    const v=metricAt(p,kind,n);if(Number.isFinite(v)&&v>0){entry.value=v;entry.note='Verfügbares Modellmaximum im Kontext; weder durchgehend noch Gewitterursache oder Bodenmessung belegt.';}
   }else if(p.warningVersion===3){
    const v=metricAt(p,'hail',n),ship=metricAt(p,'hailShip',n);
    if(Number.isFinite(v)&&v>0){entry.value=v;entry.source={product:'ICON-D2-RUC',parameter:'modellierte maximale Hagelgröße'};entry.note='Modellpotenzial, nicht beobachtete Korngröße und nicht eindeutig derselben Zelle zugeordnet.';}
    else if(Number.isFinite(ship)&&ship>=1)entry.note='SHIP '+ship.toLocaleString('de-DE',{maximumFractionDigits:1})+' (dimensionslos); keine Korngröße ableitbar.';
   }
   append(entry);
  }
 }
 const quantities=[],basisSeen=new Set();
 // In the main view use only complete model accumulation windows. Keep all
 // other component signals (incl. risk-phase, model peaks, upper bounds) as
 // structured context for details. Never infer a continuous warning level.
 for(const x of components){if(x.kind!=='stormrain'||!x.complete||!x.basis)continue;const b=x.basis,k=[b.source.model,b.source.run,b.source.step,b.start,b.end,b.amount].join('|');if(basisSeen.has(k))continue;basisSeen.add(k);quantities.push({label:x.label,unit:x.unit,range:[b.amount,b.amount],start:b.start*1000,end:b.end*1000,complete:true,state:x.state,level:x.level,source:b.source,relation:x.relation,note:'Modellsumme im konkreten Bezugsfenster; nicht durchgehend konvektiv bestätigt.'})}
 return {components,quantities};
}
// Explicit source-object attribution is required to suppress a separate
// generic hazard. This function accepts only independently validated links
// from the event producer. A source component can be folded into one storm
// card only for the SAME source object and complete interval, never by
// geographic/time proximity or matching peak numbers. Existing packets do
// not yet carry these links; in that case preserve all independent records.
function coalesceLinkedStormRecords(events){
 if(!Array.isArray(events))return [];
 const link=e=>{const l=e?.stormSourceLink;return l?.schema===1&&l.verified===true&&typeof l.source==='string'&&l.source.length>0&&typeof l.eventId==='string'&&l.eventId.length>0&&typeof l.pointKey==='string'&&l.pointKey.length>0&&Number.isFinite(l.start)&&Number.isFinite(l.end)&&l.end>l.start&&l.start===e.start&&l.end===e.end?l:null};
 const same=(a,b)=>a&&b&&a.source===b.source&&a.eventId===b.eventId&&a.pointKey===b.pointKey;
 const out=events.map(e=>({...e})),removed=new Set();
 for(let i=0;i<out.length;i++){
  const child=out[i],cl=link(child);if(!cl||!['rain','wind','stormrain','stormwind','hail'].includes(child.kind))continue;
  const parents=out.map((e,j)=>({e,j})).filter(({e})=>e.kind==='storm'&&same(link(e),cl)&&e.start<=child.start&&e.end>=child.end);
  if(parents.length!==1)continue;
  const {e:parent,j}=parents[0];
  // Preserve the component's own level, state, exact quantitative basis and
  // full original record. No promotion or change to warning/push eligibility.
  const c={...child,relation:'verified-source-event-link'};
  out[j]={...parent,linkedStormComponents:[...(parent.linkedStormComponents||[]),c]};removed.add(i);
 }
 return out.filter((_,i)=>!removed.has(i));
}

function hourlyRows(p,kind){return p.hourlyDecoded?.[kind]||null}
function pointPeriods(periods,kind,n){
 return periods.flatMap(p=>{
  const rows=hourlyRows(p,kind);if(!rows||rows.every(r=>r.code[n]===254))return [p];
  return rows.map((row,i)=>{const inherited=row.code[n]===254,r=inherited?{code:p.decoded[kind]}:row;return {hourlyWarningPhase:!inherited,start:p.start+i*3600,end:p.start+(i+1)*3600,warningVersion:3,metricVersion:2,snowBasisSources:p.snowBasisSources,durationrainSources:p.durationrainSources,shortBasisAnchor:inherited?p.end:p.start+(i+1)*3600,freezingBoundEnd:inherited?p.end:p.start+(i+1)*3600,freezingBoundHours:inherited?(p.end-p.start)/3600:1,
   decoded:Object.defineProperty(Object.create(p.decoded),kind,{value:r.code,enumerable:true}),metricValues:{...p.metricValues,[kind]:r.value,...(kind==='freezing'?{freezingUpper:inherited?p.metricValues?.freezingUpper:r.freezingUpper}:{}),...(kind==='ice'?{iceFreezingUpper:inherited?p.metricValues?.iceFreezingUpper:r.freezingUpper}:{}),...(['ice','freezing'].includes(kind)?Object.fromEntries((kind==='ice'?ICE_FREEZING_ALT_FIELDS:FREEZING_ALT_FIELDS).map(k=>[k,undefined])):{}),...(kind==='snow'?{snowMin:r.lo,snowMax:r.hi,...Object.fromEntries([...SNOW_PROVENANCE,...SNOW_TIMING_PROVENANCE].map(k=>[k,inherited?p.metricValues?.[k]:r[k+'']]))}:{}),...(kind==='frost'?{frostMax:r.value}:{}),...(kind==='rain'?{rainHour:r.value,...Object.fromEntries(SHORT_BASIS_FIELDS.slice(0,2).map(k=>[k,inherited?p.metricValues?.[k]:r[k]]))}:{}),...(kind==='durationrain'?{durationrainBasis:r.durationrainBasis,durationrainBasisHours:r.durationrainBasisHours,durationrainAmbiguous:r.durationrainAmbiguous,...Object.fromEntries(RAIN_PROVENANCE.map(k=>[k,r[k]]))}:{}),...(kind==='ice'?{iceCause:inherited?p.metricValues?.iceCause:r.value,iceAmount:inherited?p.metricValues?.iceAmount:r.iceAmount,iceHours:inherited?p.metricValues?.iceHours:r.iceHours,iceGround:inherited?p.metricValues?.iceGround:r.iceGround,icePrecip:inherited?p.metricValues?.icePrecip:r.icePrecip,icePrecipHours:inherited?p.metricValues?.icePrecipHours:r.icePrecipHours}:{})},
   metricPackets:{...p.metricPackets,[kind]:r.valuePacket,...(kind==='snow'?{snowMin:r.loPacket,snowMax:r.hiPacket,...Object.fromEntries([...SNOW_PROVENANCE,...SNOW_TIMING_PROVENANCE].map(k=>[k,inherited?p.metricPackets?.[k]:r[k+'Packet']]))}:{}),...(kind==='frost'?{frostMax:r.valuePacket}:{}),...(kind==='rain'?{rainHour:r.valuePacket,...Object.fromEntries(SHORT_BASIS_FIELDS.slice(0,2).map(k=>[k,inherited?p.metricPackets?.[k]:r[k+'Packet']]))}:{}),...(kind==='durationrain'?{durationrainBasis:r.durationrainBasisPacket,durationrainBasisHours:r.durationrainBasisHoursPacket,durationrainAmbiguous:r.durationrainAmbiguousPacket,...Object.fromEntries(RAIN_PROVENANCE.map(k=>[k,r[k+'Packet']]))}:{}),...(kind==='freezing'?{freezingGround:inherited?p.metricPackets?.freezingGround:r.iceGroundPacket,freezingUpper:inherited?p.metricPackets?.freezingUpper:r.freezingUpperPacket}:{}),...(['ice','freezing'].includes(kind)?Object.fromEntries((kind==='ice'?ICE_FREEZING_ALT_FIELDS:FREEZING_ALT_FIELDS).map((k,j)=>[k,inherited?p.metricPackets?.[k]:r[FREEZING_ALT_FIELDS[j]+'Packet']])):{}),...(kind==='ice'?{iceCause:inherited?p.metricPackets?.iceCause:r.valuePacket,iceAmount:inherited?p.metricPackets?.iceAmount:r.iceAmountPacket,iceHours:inherited?p.metricPackets?.iceHours:r.iceHoursPacket,iceGround:inherited?p.metricPackets?.iceGround:r.iceGroundPacket,icePrecip:inherited?p.metricPackets?.icePrecip:r.icePrecipPacket,icePrecipHours:inherited?p.metricPackets?.icePrecipHours:r.icePrecipHoursPacket,iceFreezingUpper:inherited?p.metricPackets?.iceFreezingUpper:r.freezingUpperPacket}:{})},timingDecoded:{frostDaily:p.timingDecoded?.frostDaily}}});
 });
}
function windowBounds(t,window){return window==='now'?[t,t+1]:window==='0-6'?[t,t+21600]:window==='6-12'?[t+21600,t+43200]:window==='12-24'?[t+43200,t+86400]:[t,t+86400]}
function arraysInWindow(p,kind,start,end){
 const rows=hourlyRows(p,kind),base=p.decoded[kind];if(kind==='snow'&&p.timingDecoded?.snowStart&&p.timingDecoded?.snowEnd)return stageArrays(p,kind).filter(r=>r.from<end&&r.to>start).map(r=>r.a);if(!rows||!base)return base?[base]:[];
 return rows.flatMap((r,i)=>p.start+i*3600<end&&p.start+(i+1)*3600>start?(()=>{const code=r.code;return [code.some(v=>v===254)?Uint8Array.from(code,(v,j)=>v===254?base[j]:v):code]})():[]);
}
// Meteorological episode overview only: adjacent positive model signals remain
// one episode even where confidence or level changes. The active/upcoming
// warning path below remains unchanged and cannot inherit a risk's level.
function groupDurationrainRisks(periods,g,n,t,outlook){
 const episodes=[];
 for(const p of periods){const code=p.decoded.durationrain?.[n],state=modelStage(code),level=modelLevel(code);
  if(!state||p.end<=p.start)continue;const risk=outlook||state==='risk',stats=areaStats(p,g,'durationrain',n,'risk');
  let e=episodes.at(-1);
  if(!e||e.end!==p.start){e={kind:'durationrain',code:0,start:p.start,end:p.start,stats:{sum:0,count:0,known:0,rainBasis:null,stau:false},modern:p.warningVersion===3,phases:[],riskIntervals:[],durationrainOverview:true};episodes.push(e)}
  e.end=p.end;e.stats.sum+=stats.sum;e.stats.known+=stats.known;e.stats.count++;e.stats.stau||=stats.stau;
  const phase=e.phases.at(-1),category=risk?'risk':'warning';
  if(phase&&phase.end===p.start&&phase.category===category&&phase.level===level){phase.end=p.end;phase.basis=strongerRainBasis(phase.basis,stats.rainBasis);phase.sum+=stats.sum;phase.known+=stats.known;phase.count++}
  else e.phases.push({start:p.start,end:p.end,category,level,basis:stats.rainBasis,sum:stats.sum,known:stats.known,count:1});
  if(risk){e.riskIntervals.push({start:p.start,end:p.end,level});if(level>modelLevel(e.code))e.code=outlook?level:code;e.stats.rainBasis=strongerRainBasis(e.stats.rainBasis,stats.rainBasis)}
 }
 // Fold separately coded risk fragments only when the producer proves
 // the same uninterrupted source-model event. Never use such metadata
 // to extend a forecast warning or recolor an unqualified time/cell.
 const qualified=episodes.filter(e=>e.code>0&&e.riskIntervals.some(p=>t===null||p.end>t));
 const sameEvent=(a,b)=>a?.source&&b?.source&&JSON.stringify(a.source)===JSON.stringify(b.source)&&a.eventStart===b.eventStart&&a.eventEnd===b.eventEnd;
 const merged=[];
 for(const current of qualified){
  const b=current.stats.rainBasis,e=merged.find(x=>sameEvent(x.stats.rainBasis,b));
  if(!e){merged.push(current);continue;}
  e.start=Math.min(e.start,current.start);e.end=Math.max(e.end,current.end);
  e.phases.push(...current.phases);e.riskIntervals.push(...current.riskIntervals);
  e.stats.sum+=current.stats.sum;e.stats.known+=current.stats.known;e.stats.count+=current.stats.count;e.stats.stau||=current.stats.stau;
  if(modelLevel(current.code)>modelLevel(e.code))e.code=current.code;
  e.stats.rainBasis=strongerRainBasis(e.stats.rainBasis,b);
 }
 return merged.map(e=>{
  const hours=(e.end-e.start)/3600,level=modelLevel(e.code),basis=e.stats.rainBasis?.level===level?e.stats.rainBasis:null;
  e.minimumDurationProven=Boolean(basis)||hours>=12;
  const exact=basis?.source&&basis.eventStart<=e.start&&basis.eventEnd>=e.end&&e.phases.filter(p=>p.category==='risk').every(p=>sameEvent(p.basis,basis));
  if(exact){e.start=basis.eventStart;e.end=basis.eventEnd;e.sourceEvent=true;}
  e.horizonLimited=e.end>=periods.at(-1)?.end;
  e.variableSeverity=new Set(e.phases.map(p=>p.level)).size>1;
  // Legacy packets can expose only a clipped interval. Do not silently erase
  // the map signal, but don't diagnose a sub-12h isolated Dauerregen event.
  const nfmt=v=>v.toLocaleString('de-DE',{maximumFractionDigits:1});
  const duration=basis?.source?'Zusammenhängendes Dauerregenereignis im Modell möglich; abgedeckte Risikophasen siehe Details.':hours>=12?'Zusammenhängendes Dauerregenereignis möglich ('+(e.horizonLimited?'mindestens ':'')+nfmt(hours)+' h im verfügbaren Zeitraum).':basis?'Dauerregen-Signal; nur '+nfmt(hours)+' h Risikophase in den verfügbaren Zeitabschnitten.':'Dauerregen-Signal – Mindestdauer von 12 h nicht belegt.';
  const sum=e.stats.known===e.stats.count&&e.stats.sum>0?' '+nfmt(e.stats.sum)+' l/m² in den abgedeckten Zeitabschnitten möglich (Teilprognosen).':' Gesamtsumme nicht vollständig verfügbar.';
  e.summary=duration+sum+rainBasisText(basis,level)+(basis?'':' Maßgeblicher Akkumulationszeitraum nicht belegt.');
  return e;
 });
}
// Long-watch cards are all risks, even when the underlying model signal has
// a stronger confidence code. Combine adjacent display cards only at this
// selected cell; keep each original interval, strength and quantitative basis.
function groupOutlookRiskCards(events,g,n,qualify=e=>e){
 const out=[];
 for(const original of events){
  if(original.kind==='durationrain'){out.push(original);continue;}
  const e=qualify(original);
  const phase={start:e.start,end:e.end,code:e.code,level:modelLevel(e.code),summary:e.summary,daily:e.daily===true,causePhases:e.causePhases,severityPhases:e.severityPhases||[{start:e.start,end:e.end,level:modelLevel(e.code)}]};
  const last=out.at(-1);
  if(last&&last.kind===e.kind&&last.end===e.start&&last.outlookPhases){
   const phases=[...last.outlookPhases,phase];
   out[out.length-1]={...last,end:e.end,code:phase.level>modelLevel(last.code)?e.code:last.code,...(e.kind==='frost'?{daily:false}:{}),summary:'Zusammenhängendes Modell-Risikofenster. Quantitative Begründungen je Teilphase; keine durchgehende Warnstufe.',outlookPhases:phases,riskIntervals:phases.flatMap(p=>p.severityPhases)};
  }else out.push({...e,outlookPhases:[phase],outlookQualified:true,outlookId:[e.kind,g.west,g.south,g.step,n,e.start].join(':')});
 }
 return out.map(e=>{if(e.outlookPhases?.length!==1)return e;const {outlookPhases,...single}=e;return single;});
}
function outlookRiskSummary(e,start,end,t){
 const hits=e.outlookPhases.map((p,i)=>({p,i,level:Math.max(0,...p.severityPhases.filter(q=>q.end>Math.max(start,t)&&q.start<end).map(q=>q.level))})).filter(x=>x.level>0);
 const peak=hits.sort((a,b)=>b.level-a.level||b.p.level-a.p.level||a.p.start-b.p.start)[0];
 if(!peak)return e;
 const {p,i}=peak;
 return {...e,outlookRepresentative:i,summary:'Teilphase L'+p.level+' · '+displayWarningWindow(p.start,p.end)+': '+p.summary+' Weitere Risikophasen in den Details; keine durchgehende Warnstufe.'};
}
function renderOutlookRiskPhases(e){
 if(!(e.outlookPhases?.length>1))return '';
 return '<div class="nw-cause-phases"><b>Risikophasen</b><ol>'+e.outlookPhases.map((p,i)=>'<li>'+esc(displayWarningWindow(p.start,p.end))+' · '+esc(p.code>=31?'Regionalmodell':p.code>=11?'Mehrere Modellfamilien':'Ein Modell')+' · L'+p.level+esc(i===e.outlookRepresentative?' · Begründung oben':' · '+p.summary)+(p.severityPhases.length>1?'<ul>'+p.severityPhases.map(q=>'<li>'+esc(displayWarningWindow(q.start,q.end))+' · L'+q.level+'</li>').join('')+'</ul>':'')+renderCausePhases(p,'risk')+'</li>').join('')+'</ol><small>Prognostiziertes Risiko, keine aktive Warnung. Keine Addition der Mengen aus überlappenden Bezugsfenstern.</small></div>';
}
function durationrainLevelInWindow(e,start,end,t){
 return Math.max(0,...(e.riskIntervals||[]).filter(p=>p.end>Math.max(start,t)&&p.start<end).map(p=>p.level));
}
function renderDurationrainPhases(e){
 if(!e.durationrainOverview||!e.phases.length)return '';
 return '<div class="nw-cause-phases"><b>Ereignisphasen</b><ol>'+e.phases.map(p=>'<li>'+esc(displayWarningWindow(p.start,p.end))+' · '+(p.category==='risk'?'Risiko':'Warnphase laut Modell')+' L'+p.level+esc(rainBasisText(p.basis,p.level))+'</li>').join('')+'</ol><small>Risiko und Warnphase bleiben getrennt. Höchste Risikostufe gilt nicht automatisch für Warnphasen.</small></div>';
}
function groupWarnings(periods,g,kind,n,stage,t=null,outlook=false,trackSeverity=false){
 periods=pointPeriods(periods,kind,n);
 if(kind==='durationrain'&&stage==='risk')return groupDurationrainRisks(periods,g,n,t,outlook);
 const events=[];for(const p of periods){const c=p.decoded[kind]?.[n];if(t===null?!stageMatches(c,stage):!modelStage(c))continue;const stats=areaStats(p,g,kind,n,stage),last=events.at(-1);
 const timing=p.timingDecoded;const starts=kind==='snow'?timing?.snowStart:kind==='frost'?timing?.frostStart:null,ends=kind==='snow'?timing?.snowEnd:kind==='frost'?timing?.frostEnd:null;
 const from=starts?p.start+3600*starts[n]:p.start,to=ends?p.start+3600*ends[n]:p.end;
 const dailyCandidate=kind==='frost'&&modelLevel(c)===1&&timing?.frostDaily?.[n]===1;
 // Only a frost-day flag can affect this classification. Avoid constructing
 // a timezone formatter on every other hazard slot and ordinary frost slot.
 const hour=dailyCandidate?Number(new Intl.DateTimeFormat('de-DE',{hour:'2-digit',hourCycle:'h23',timeZone:'Europe/Berlin'}).formatToParts(new Date(from*1000)).find(x=>x.type==='hour')?.value):NaN;
 const daily=dailyCandidate&&hour>=12&&hour<16;
 if(to<=from)continue;
 // Only producer-supplied hourly cause evidence can time a phase; a
 // fallback 3-hour envelope has no recoverable order of its causes.
 const cause=kind==='ice'&&p.hourlyWarningPhase&&Number.isInteger(stats.iceCause)&&stats.iceCause>0&&stats.iceCause<=31?stats.iceCause:null;
 // Severity changes are updates to one contiguous hazard. Confidence
 // transitions and even one hour without a signal are not bridged. Frost
 // keeps its previous severity/daytime partition unchanged.
 const joins=last&&last.end===from&&modelStage(last.code)===modelStage(c)&&
  (kind!=='frost'||p.warningVersion!==3||modelLevel(last.code)===modelLevel(c)&&last.daily===daily);
 if(joins){if(trackSeverity){const phase=last.severityPhases.at(-1),level=modelLevel(c);if(phase.level===level&&phase.end===from)phase.end=to;else last.severityPhases.push({start:from,end:to,level});}if(kind!=='frost'&&modelLevel(last.code)!==modelLevel(c))last.variableSeverity=true;last.end=to;extendCausePhases(last,from,to,cause);last.code=modelLevel(c)>modelLevel(last.code)?c:last.code;const s=last.stats;last.stats={lo:Math.min(s.lo,stats.lo),hi:Math.max(s.hi,stats.hi),sum:s.sum+stats.sum,known:s.known+stats.known,count:s.count+stats.count,snowLo:s.snowLo+stats.snowLo,snowHi:s.snowHi+stats.snowHi,snowKnown:s.snowKnown+stats.snowKnown,...(kind==='snow'?{snowBasis:strongerSnowBasis(s.snowBasis,stats.snowBasis)}:{}),freezingBound:strongerFreezingBound(s.freezingBound,stats.freezingBound),freezingAlt:strongerFreezingAlt(s.freezingAlt,stats.freezingAlt),groundLo:Math.min(s.groundLo,stats.groundLo),groundHi:Math.max(s.groundHi,stats.groundHi),icePrecip:(Number.isFinite(stats.icePrecip)&&(!Number.isFinite(s.icePrecip)||stats.icePrecip>s.icePrecip))?stats.icePrecip:s.icePrecip,icePrecipHours:(Number.isFinite(stats.icePrecip)&&(!Number.isFinite(s.icePrecip)||stats.icePrecip>s.icePrecip))?stats.icePrecipHours:s.icePrecipHours,iceCause:s.iceCause|stats.iceCause,iceAmount:(stats.iceAmount>(s.iceAmount||0)||!Number.isFinite(s.iceAmount))?stats.iceAmount:s.iceAmount,iceHours:(stats.iceAmount>(s.iceAmount||0)||!Number.isFinite(s.iceAmount))?stats.iceHours:s.iceHours,gust:Math.max(s.gust,stats.gust),hour:Math.max(s.hour,stats.hour),rain3:Math.max(s.rain3,stats.rain3),rainHour:Math.max(s.rainHour??-Infinity,stats.rainHour??-Infinity),shortRainBasis:strongerShortBasis(s.shortRainBasis,stats.shortRainBasis),stormRainBasis:strongerShortBasis(s.stormRainBasis,stats.stormRainBasis),hailShip:Math.max(s.hailShip||0,stats.hailShip||0),stau:s.stau||stats.stau,...(kind==='durationrain'?{rainBasis:strongerRainBasis(s.rainBasis,stats.rainBasis)}:{}),hail:s.hail||stats.hail,hailCm:Math.max(s.hailCm??-Infinity,stats.hailCm??-Infinity),windRisk:s.windRisk||stats.windRisk,rainRisk:s.rainRisk||stats.rainRisk}}
 else events.push({kind,code:c,start:from,end:to,stats,modern:p.warningVersion===3,daily,...(trackSeverity?{severityPhases:[{start:from,end:to,level:modelLevel(c)}]}:{}),...(cause!==null?{causePhases:[{start:from,end:to,cause}]}:{})})}
 return events.filter(e=>t===null||timedStage(e.code,e.start,e.end,t,outlook)===stage).map(e=>({...e,...(kind==='storm'?stormComponentLedger(periods,n,e):{}),summary:eventSummary(kind,e.stats,stage,modelLevel(e.code),'',e.modern,e.daily)}));
}

// Build a single local regional event from the already admitted source phases.
// This neither changes the warning raster nor its eligibility. It does not
// join different hazards, bridge a genuine time gap or manufacture amounts.
// A maximum is not an accumulation. Compute it from all disjoint, completely
// quantified source windows, keeping actual warning and risk peaks distinct.
function regionalWindEventSummary(windows,start,end){
 if(!Array.isArray(windows)||!windows.length||!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return null;
 const rows=[...windows].sort((a,b)=>a.start-b.start||a.end-b.end);let cursor=start;
 for(const r of rows){if(r.start!==cursor||r.end<=r.start||r.end>end||!Number.isFinite(r.maximum)||r.maximum<0||!['active','upcoming','forecast','risk'].includes(r.state))return null;cursor=r.end;}
 if(cursor!==end)return null;
 const max=xs=>Math.max(...xs.map(r=>r.maximum)),f=n=>Math.round(n).toLocaleString('de-DE'),concrete=rows.filter(r=>r.state!=='risk'),risk=rows.filter(r=>r.state==='risk');
 if(concrete.length&&risk.length)return 'Im Ereigniszeitraum modellierte Böen bis '+f(max(rows))+' km/h. In den Warnphasen bis '+f(max(concrete))+' km/h erwartet; in den Risikophasen bis '+f(max(risk))+' km/h möglich.';
 return 'Im gesamten Ereigniszeitraum Böen bis '+f(max(rows))+' km/h '+(concrete.length?'erwartet.':'möglich.')+' Modellwerte.';
}
function regionalMapEvents(periods,g,kind,n,requestedStage,t,start,end,qualify=e=>e){
 const inputs=['active','upcoming','risk'].flatMap(state=>groupWarnings(periods,g,kind,n,state,t,false,true).map(e=>({...qualify(e,state),phaseStage:state})));
 inputs.sort((a,b)=>a.start-b.start||a.end-b.end);const groups=[];
 for(const row of inputs){const last=groups.at(-1);if(last&&last.end===row.start){last.end=row.end;last.sourcePhases.push(row)}else groups.push({start:row.start,end:row.end,sourcePhases:[row]})}
 const label={active:'Aktive Modellwarnprognose',upcoming:'Bevorstehende Warnprognose',risk:'Prognostiziertes Risiko'};
 return groups.flatMap(group=>{
  const matches=group.sourcePhases.filter(e=>e.phaseStage===requestedStage&&e.start<end&&e.end>start);if(!matches.length)return [];
  const inWindow=e=>{const phases=e.severityPhases?.filter(q=>q.end>start&&q.start<end)||[];return phases.length?Math.max(...phases.map(q=>q.level)):modelLevel(e.code)};const peak=matches.reduce((a,b)=>inWindow(b)>inWindow(a)?b:a),level=inWindow(peak);
  if(group.sourcePhases.length===1)return [{...peak,displayLevel:level}];
  // Cross-stage quantities are independent source windows, possibly with
  // overlapping rolling bases; display dated evidence, never add them.
  const phases=group.sourcePhases.flatMap(x=>(x.severityPhases||[{start:x.start,end:x.end,level:modelLevel(x.code)}]).map(q=>({...q,state:x.phaseStage})));
  let concise=kind==='snow'?'Neuschnee für den gesamten Zeitraum noch nicht belastbar. ':kind==='rain'||kind==='stormrain'?'Niederschlagsmengen für die jeweiligen Bezugszeiten, keine addierte Gesamtsumme. ':'';
  const wind=kind==='wind'?regionalWindEventSummary(group.sourcePhases.filter(x=>x.stats?.known===x.stats?.count&&x.stats.count>0).map(x=>({start:x.start,end:x.end,state:x.phaseStage,maximum:x.stats.hi})),group.start,group.end):null;
  concise=wind||concise+label[peak.phaseStage]+' · '+displayWarningWindow(peak.start,peak.end)+': '+peak.summary;
  return [{...peak,...group,displayLevel:level,regionalEventPhases:phases,summary:concise,variableSeverity:true}];
 });
}
// Source event linkage for Dauerregen: the same underlying source event must
// be verified at every original admitted slot, without changing its code or
// level. A stronger rolling basis alone does not establish event identity.
function regionalDurationMapEvents(periods,g,n,requestedStage,t,start,end,models){
 const stages=['active','upcoming','risk'],by=Object.fromEntries(stages.map(stage=>[stage,groupWarnings(periods,g,'durationrain',n,stage,t,false,true)]));
 const old=stage=>eventsInWindow(by[stage],[{start,end}]);
 const fallback=()=>requestedStage==='risk'?old('risk'):attachAdjacentRisk(old(requestedStage),by.risk);
 if(!Array.isArray(models)||!models.length||!by.risk.length||(!by.active.length&&!by.upcoming.length))return fallback();
 const recordIntervals=(e,state)=>state==='risk'?e.riskIntervals||[]:e.severityPhases||[];
 const all=stages.flatMap(stage=>by[stage].map(e=>({e,stage,intervals:recordIntervals(e,stage)})));
 const key=b=>JSON.stringify([b.source.model,b.source.run,b.source.step,b.source.sourceProduct,b.eventStart,b.eventEnd,b.eventAmount,b.ambiguous===true]);
 const groups=[];
 for(const slot of pointPeriods(periods,'durationrain',n)){
  const code=slot.decoded.durationrain?.[n],level=modelLevel(code);if(!modelStage(code)||slot.end<=t)continue;
  const matches=all.filter(r=>r.intervals.some(p=>p.start<=slot.start&&p.end>=slot.end&&p.level===level));if(matches.length!==1)return fallback();
  const state=matches[0].stage,b=areaStats(slot,g,'durationrain',n,state).rainBasis;
  const valid=b?.source&&b.eventStart<=slot.start&&b.eventEnd>=slot.end&&b.level===level&&Number.isFinite(b.eventAmount)&&b.eventEnd-b.eventStart>=43200&&models.some(q=>q.model===b.source.model&&q.sourceProduct===b.source.sourceProduct&&q.run===b.source.run&&Math.abs(q.step-b.source.step)<1e-8);
  const id=valid?key(b):null,phase={start:slot.start,end:slot.end,state,level,basis:valid?b:null},last=groups.at(-1);
  if(id&&last&&last.key===id&&last.end===slot.start){last.end=slot.end;last.slots.push(phase)}else groups.push({start:slot.start,end:slot.end,key:id,slots:[phase]});
 }
 const consumed=new Set(),merged=[];
 for(const group of groups){
  const b=group.slots[0].basis;if(!group.key||!group.slots.some(p=>p.state==='risk')||!group.slots.some(p=>p.state!=='risk')||group.start!==b.eventStart||group.end!==b.eventEnd)continue;
  const records=all.filter(r=>r.intervals.some(p=>p.start<group.end&&p.end>group.start));
  if(!records.length||!records.some(r=>r.stage==='risk')||!records.some(r=>r.stage!=='risk')||records.some(r=>consumed.has(r)||r.intervals.some(p=>p.start<group.start||p.end>group.end)))continue;
  // Only fully attributable, whole original records are absorbed. Other
  // overlapping/adjacent model signals are left unchanged, not suppressed.
  for(const r of records)consumed.add(r);
  const hits=group.slots.filter(p=>p.state===requestedStage&&p.end>start&&p.start<end);if(!hits.length)continue;
  const level=Math.max(...hits.map(p=>p.level)),peak=hits.find(p=>p.level===level),rep=records.find(r=>r.stage===requestedStage&&r.intervals.some(p=>p.start<=peak.start&&p.end>=peak.end&&p.level===level));if(!rep)continue;
  const phases=[];for(const p of group.slots){const last=phases.at(-1);if(last&&last.end===p.start&&last.state===p.state&&last.level===p.level)last.end=p.end;else phases.push({start:p.start,end:p.end,state:p.state,level:p.level});}
  const amount=b.eventAmount.toLocaleString('de-DE',{maximumFractionDigits:1}),summary='Modelliertes Dauerregenereignis: '+(b.ambiguous?'mögliche Obergrenze des Flüssiganteils ':'etwa ')+amount+' l/m² im gesamten Ereigniszeitraum. Warn- und Risikophasen siehe Details.';
  merged.push({...rep.e,kind:'durationrain',start:group.start,end:group.end,summary,displayLevel:level,variableSeverity:true,durationrainOverview:false,regionalEventPhases:phases,sourcePhases:records.map(r=>({...r.e,phaseStage:r.stage})),durationSourceEvent:{source:b.source,start:b.eventStart,end:b.eventEnd,amount:b.eventAmount,upperBound:b.ambiguous===true}});
 }
 const remaining=all.filter(r=>!consumed.has(r));const chosen=eventsInWindow(remaining.filter(r=>r.stage===requestedStage).map(r=>r.e),[{start,end}]);const forStage=requestedStage==='risk'?chosen:attachAdjacentRisk(chosen,remaining.filter(r=>r.stage==='risk').map(r=>r.e));
 return [...forStage,...merged].sort((a,b)=>a.start-b.start||a.end-b.end);
}

function qualifyRegionalMapSnow(e,tile,snapshot,point,t,quantity){
 // Only a detailed, pinned regional source; never an overview or mutable
 // fallback, and never a whole-event amount calculated from phase summaries.
 if(e.kind!=='snow'||(!e.regionalEventPhases&&!e.phaseStage)||tile?.overview||tile?.mode!=='risk'||typeof quantity!=='function'||!Number.isFinite(tile.generated)||!(/^[a-f0-9]{40}$/.test(snapshot||''))||!Array.isArray(tile.models)||!tile.models.length)return e;
 const p=e.sourcePhases||(e.phaseStage?[e]:[]);if(!p?.length||p[0].start!==e.start||p.at(-1).end!==e.end||p.some((v,i)=>i>0&&v.start!==p[i-1].end))return e;
 const sourceWindows=p.map(v=>({kind:'snow',eventSource:'regional-model',sourceGeneration:tile.generated,sourceSnapshot:snapshot,sourceModels:tile.models,sourceGrid:{...tile.grid},sourceCell:cellsForPoint(tile.grid,point),snowSourceBasis:v.stats?.snowBasis??null,start:v.start*1000,end:v.end*1000,state:v.phaseStage==='risk'?'risk':'forecast',level:modelLevel(v.code)}));
 const q=quantity({kind:'snow',type:'Schneefall',state:sourceWindows.every(v=>v.state==='risk')?'risk':'mixed',start:e.start*1000,end:e.end*1000,sourceWindows},point,t*1000);
 if(!q||q.start!==e.start*1000||q.end!==e.end*1000||typeof q.line!=='string')return e;
 // Main text is the exact event quantity or explicitly bounded estimate. The
 // originally admitted phase quantities and threshold basis stay in details.
 const display=q.display&&typeof q.display.line==='string'&&typeof q.display.detail==='string'?q.display:null;
 const warned=(e.regionalEventPhases||[]).filter(p=>p.state!=='risk'),risk=(e.regionalEventPhases||[]).some(p=>p.state==='risk');
 const scope=display&&warned.length&&risk?' Konkrete Warnphase: '+warned.map(p=>displayWarningWindow(p.start,p.end)+' (L'+p.level+')').join('; ')+'. Übrige Zeitfenster: Risiko.':e.regionalEventPhases?' Warn- und Risikophasen siehe Details.':' Warnbasis siehe Details.';
 return {...e,summary:(display?.line||q.line)+scope,...(display?{snowQuantityDetail:display.detail}:{}),...(e.regionalEventPhases?{}:{snowOriginalSummary:e.summary}),snowQuantityScope:q.remaining?'remaining-model-interval':q.exact?'complete-model-interval':'bounded-model-interval'};
}

function renderRegionalMapPhases(e){if(!e.regionalEventPhases)return '';
 const names={active:'Aktive Modellwarnprognose',upcoming:'Bevorstehende Warnprognose',risk:'Risiko · keine Warnung'};
 // A verified full-event source ledger can cover all intervals even if the
 // individual warning-product records do not contain additive phase amounts.
 const fullSnow=e.kind==='snow'&&['complete-model-interval','bounded-model-interval'].includes(e.snowQuantityScope);
 const incompletePhase=fullSnow&&e.sourcePhases.some(p=>Number.isFinite(p.stats?.count)&&p.stats.count>0&&Number.isFinite(p.stats.snowKnown)&&p.stats.snowKnown<p.stats.count);
 const quantityScope=incompletePhase?'<small>Die Neuschneemenge für das Gesamtereignis wurde oben separat aus den Modellfeldern berechnet. Die folgenden Angaben betreffen jeweils den Modellabschnitt und seine Warnschwelle.</small>':'';
 return '<div class="nw-cause-phases"><b>Ereignisphasen</b><ol>'+e.regionalEventPhases.map(p=>'<li>'+esc(displayWarningWindow(p.start,p.end))+' · '+names[p.state]+' L'+p.level+'</li>').join('')+'</ol><small>Die Warnstufe gilt nur für die entsprechende Teilphase.</small>'+quantityScope+'<ol>'+e.sourcePhases.map(p=>'<li>'+esc(displayWarningWindow(p.start,p.end))+': '+esc(p.summary)+renderCausePhases(p,p.phaseStage)+'</li>').join('')+'</ol></div>';
}
// Under Aktiv, a currently qualifying warning keeps its full event and
// peak basis. The level on the card must match the admitted current phase,
// rather than borrowing a stronger phase from the future or the past.
function withActiveWarningPhase(event,t,stage){
 if(stage!=='active'||!Array.isArray(event.severityPhases))return event;
 const phase=event.severityPhases.find(p=>p.start<=t&&t<p.end);
 if(!phase||!Number.isInteger(phase.level)||phase.level<1||phase.level>5)return event;
 const peak=modelLevel(event.code);if(!event.variableSeverity||!Number.isInteger(peak)||peak<phase.level)return event;
 return {...event,displayLevel:phase.level,activeSeverityDisplay:true,activePhase:phase,summary:'Aktuelle Modellphase: L'+phase.level+' ('+displayWarningWindow(phase.start,phase.end)+'). Ereignisspitze: L'+peak+'. '+event.summary};
}
function withUpcomingWarningWindow(event,start,end){
 if(!event.variableSeverity||!Array.isArray(event.severityPhases))return event;
 const visible=event.severityPhases.filter(p=>p.start<end&&p.end>start&&Number.isInteger(p.level)&&p.level>=1&&p.level<=5);
 if(!visible.length)return event;
 const level=Math.max(...visible.map(p=>p.level)),peak=modelLevel(event.code);
 if(!Number.isInteger(peak)||peak<level)return event;
 return {...event,displayLevel:level,upcomingSeverityDisplay:true,upcomingWindow:{start,end},summary:'Im ausgewählten 24-Stunden-Fenster: bis L'+level+'. Ereignisspitze: L'+peak+'. '+event.summary};
}
function renderActiveWarningPhases(event){
 if(!event.activeSeverityDisplay&&!event.upcomingSeverityDisplay)return '';
 return '<div class="nw-cause-phases" data-nw-severity-phases><b>Warnstufen im Ereigniszeitraum</b><ol>'+event.severityPhases.map(p=>'<li>'+esc(displayWarningWindow(p.start,p.end))+' · L'+p.level+(p===event.activePhase?' · aktuell':event.upcomingWindow&&p.start<event.upcomingWindow.end&&p.end>event.upcomingWindow.start?' · im 24-Stunden-Fenster':'')+'</li>').join('')+'</ol><small>Die Ereignisspitze gilt nur in den entsprechenden Teilphasen.</small></div>';
}
function extendCausePhases(event,start,end,cause){
 const phases=event.causePhases;if(!phases)return;
 if(cause===null){delete event.causePhases;return;}
 const last=phases.at(-1);
 if(last.cause===cause)last.end=end;
 else phases.push({start,end,cause});
}
function renderCausePhases(event,stage){
 if(!(event.causePhases?.length>1))return '';
 return '<div class="nw-cause-phases"><b>Glättephasen laut Modell</b><ol>'+event.causePhases.map(p=>'<li>'+esc(displayWarningWindow(p.start,p.end))+' · '+esc(iceCauseLabels(p.cause).join(', '))+'</li>').join('')+'</ol><small>'+(stage==='risk'?'Modellpotenzial, keine Warnung.':'Die Warnung gilt durchgehend.')+' Örtliche Straßenvereisung nicht direkt gemessen.</small></div>';
}
// A less certain adjacent phase is context, never a continuation of the
// warning itself. This only consumes events for the same selected grid cell.
function attachAdjacentRisk(warnings,risks){
 const byStart=new Map(risks.filter(r=>r.end>r.start).map(r=>[r.kind+'/'+r.start,r]));
 return warnings.map(w=>{
  const durationPhase=w.kind==='durationrain'?risks.flatMap(r=>r.durationrainOverview?r.phases:[]).find(p=>p.category==='risk'&&p.start===w.end):null;
  if(durationPhase){const p=durationPhase;return {...w,nextRisk:{kind:w.kind,start:p.start,end:p.end,code:p.level,summary:eventSummary(w.kind,{sum:p.sum,count:p.count,known:p.known,lo:Number.NaN,rainBasis:p.basis},'risk',p.level)}}}
  const risk=byStart.get(w.kind+'/'+w.end);
  return risk?{...w,nextRisk:risk}:w;
 });
}
// Standalone geometry and projection: no reliance on app.js initialization,
// CSS canvas sizing, a canvas context, network tiles or ResizeObserver.
const MAP_W=600,MAP_H=780,MAP_WEST=5.25,MAP_NORTH=55.2;
const MAP_SCALE=Math.min((MAP_W-12)/10.2/Math.cos(51*Math.PI/180),(MAP_H-12)/8.3),MAP_DX=MAP_SCALE*Math.cos(51*Math.PI/180),MAP_DY=MAP_SCALE;
const MAP_X=(MAP_W-10.2*MAP_DX)/2,MAP_Y=(MAP_H-8.3*MAP_DY)/2;
const project=(lon,lat)=>[MAP_X+(lon-MAP_WEST)*MAP_DX,MAP_Y+(MAP_NORTH-lat)*MAP_DY];
function unproject(x,y,width,height){const scale=Math.min(width/MAP_W,height/MAP_H);return [(x-(width-MAP_W*scale)/2)/scale/MAP_DX-MAP_X/MAP_DX+MAP_WEST,MAP_NORTH-((y-(height-MAP_H*scale)/2)/scale-MAP_Y)/MAP_DY]}
const MAX_ZOOM=16;
const clampRange=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
function mapView(zoom=1,cx=MAP_W/2,cy=MAP_H/2){zoom=clampRange(zoom,1,MAX_ZOOM);const w=MAP_W/zoom,h=MAP_H/zoom;cx=clampRange(cx,w/2,MAP_W-w/2);cy=clampRange(cy,h/2,MAP_H-h/2);return {zoom,cx,cy,x:cx-w/2,y:cy-h/2,w,h}}
function screenMap(view,x,y,width,height){const scale=Math.min(width/view.w,height/view.h);return [view.cx+(x-width/2)/scale,view.cy+(y-height/2)/scale]}
function mapPoint(view,x,y,width,height){const [mx,my]=screenMap(view,x,y,width,height);return [MAP_WEST+(mx-MAP_X)/MAP_DX,MAP_NORTH-(my-MAP_Y)/MAP_DY]}
function zoomMap(view,zoom,from,to,width,height){const held=screenMap(view,from[0],from[1],width,height);zoom=clampRange(zoom,1,MAX_ZOOM);const scale=Math.min(width/MAP_W,height/MAP_H)*zoom;return mapView(zoom,held[0]-(to[0]-width/2)/scale,held[1]-(to[1]-height/2)/scale)}
function panMap(view,dx,dy,width,height){const scale=Math.min(width/view.w,height/view.h);return mapView(view.zoom,view.cx-dx/scale,view.cy-dy/scale)}
function decodeMapRing(encoded){let i=0,x=0,y=0;const points=[];const read=()=>{let n=0,s=0,c;do{c=encoded.charCodeAt(i++)-63;n+=(c&31)*2**s;s+=5}while(c>=32&&i<encoded.length);return n%2?-(n+1)/2:n/2};while(i<encoded.length){x+=read();y+=read();points.push([x/1e4,y/1e4])}return points}
function mapRings(record){return (record?.[3]||[]).map(decodeMapRing).filter(r=>r.length>=3)}
const rounded=v=>Number(v.toFixed(1));
function ringPath(ring){return ring.length?'M'+ring.map(p=>project(...p).map(rounded).join(',')).join('L')+'Z':''}
function districtRingPath(ring){
 if(ring.length<5)return ringPath(ring);
 // Simplify the DISPLAY line only; geographic hit testing retains full
 // district coordinates. Subpixel error in the overview, even at zoom.
 const p=ring.map(q=>project(...q)),keep=new Uint8Array(p.length),stack=[[0,p.length-1]],tol=.18**2;keep[0]=keep[p.length-1]=1;
 while(stack.length){const [a,b]=stack.pop(),[x,y]=p[a],dx=p[b][0]-x,dy=p[b][1]-y,len=dx*dx+dy*dy;let best=tol,j=-1;for(let i=a+1;i<b;i++){const u=len?clampRange(((p[i][0]-x)*dx+(p[i][1]-y)*dy)/len,0,1):0,d=(p[i][0]-x-u*dx)**2+(p[i][1]-y-u*dy)**2;if(d>best){best=d;j=i}}if(j>=0){keep[j]=1;stack.push([a,j],[j,b])}}
 const q=p.filter((_,i)=>keep[i]);return q.length>=3?'M'+q.map(v=>v.map(rounded).join(',')).join('L')+'Z':ringPath(ring);
}
const CITIES=[['Hamburg',10,53.55],['Berlin',13.4,52.52],['Köln',6.96,50.94],['Frankfurt',8.68,50.11],['München',11.58,48.14],['Stuttgart',9.18,48.78],['Dresden',13.74,51.05]];
function mapGeometry(base,extra){const rings=mapRings(extra?.germany);if(!rings.length)return null;const districts=(base?.districts||[]).map(d=>({id:d[0],name:d[1],type:d[2],rings:mapRings(d)})).map(d=>({...d,boxes:d.rings.map(r=>polygonBounds([r])),path:d.rings.map(districtRingPath).join('')}));const neighbors=(extra?.countries||[]).filter(c=>['DNK','POL','CZE','AUT','CHE','FRA','LUX','BEL','NLD'].includes(c.id)).flatMap(c=>c.geometry.type==='MultiPolygon'?c.geometry.coordinates:c.geometry.type==='Polygon'?[c.geometry.coordinates]:[]).flatMap(p=>p).filter(r=>{const b=polygonBounds([r]);return b[0]<17&&b[2]>4&&b[1]<56&&b[3]>46}).map(ringPath).join('');return {rings,boxes:rings.map(r=>polygonBounds([r])),outline:rings.map(ringPath).join(''),states:(base?.states||[]).flatMap(mapRings).map(ringPath).join(''),districts,districtPaths:districts.map(d=>d.path).join(''),neighbors}}
function districtAt(geo,p){return geo?.districts.find(d=>d.rings.some((r,i)=>{const b=d.boxes[i];return p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]&&pointInRing(...p,r)}))}
// A district is context only, never a warning decision or a paint mask. Work
// from the already-admitted overview in exactly the selected stage/window.
// Assign every raster centre using the same geography as the point heading;
// do not invent county-wide warnings, or merge risk and warning stages.
const broadRegionalKinds=new Set(['snow','wind','durationrain']);
const regionalCellsCache=new WeakMap();
function regionalDistrictCells(geo,g,district){
 let cache=regionalCellsCache.get(geo);if(!cache){cache=new Map();regionalCellsCache.set(geo,cache)}
 const key=[district.id,g.west,g.south,g.step,g.nx,g.ny].join('/');
 if(cache.has(key)){const a=cache.get(key);cache.delete(key);cache.set(key,a);return a}
 const ids=new Set(),clamp=(n,max)=>Math.max(0,Math.min(max,n));
 for(const box of district.boxes){const x0=clamp(Math.ceil((box[0]-g.west)/g.step),g.nx-1),x1=clamp(Math.floor((box[2]-g.west)/g.step),g.nx-1),y0=clamp(Math.ceil((box[1]-g.south)/g.step),g.ny-1),y1=clamp(Math.floor((box[3]-g.south)/g.step),g.ny-1);for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
  const p=[g.west+x*g.step,g.south+y*g.step];
  if(districtAt(geo,p)!==district)continue;
  if(!geo.rings.some((ring,i)=>{const b=geo.boxes[i];return p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]&&pointInRingIndexed(...p,ring)}))continue;
  ids.add(y*g.nx+x);
 }}
 const a=[...ids];cache.set(key,a);while(cache.size>12)cache.delete(cache.keys().next().value);return a;
}
function regionalWarningCoverage(packet,geo,p,kind,stage,t,start,end,outlook=false){
 if(!packet?.grid||!Array.isArray(packet.periods)||!geo||!p||!broadRegionalKinds.has(kind)||!['active','upcoming','risk'].includes(stage)||![t,start,end].every(Number.isFinite)||start>=end)return null;
 const g=packet.grid,district=districtAt(geo,p),cell=cellsForPoint(g,p);if(!district||cell<0)return null;
 const result=timedGrid(packet.periods,kind,g.nx*g.ny,t,stage,start,end,forecastWindowKey(packet.periods,t,start,end),outlook);if(!result.hazard[cell])return null;
 const ids=regionalDistrictCells(geo,g,district);if(!ids.includes(cell))return null;
 const levels=new Uint32Array(6);let noStatus=0;
 for(const i of ids){const level=result.hazard[i];if(level>0&&level<=5)levels[level]++;else if(!result.known[i])noStatus++}
 const positive=levels.reduce((sum,v)=>sum+v,0);if(!positive)return null;
 return {kind,stage,district:district.type+' '+district.name,total:ids.length,positive,noStatus,levels:Array.from(levels),start,end};
}
function regionalWarningContext(packet,geo,p,events,stage,t,start,end,outlook=false){
 const kinds=[...new Set(events.map(e=>e.kind).filter(k=>broadRegionalKinds.has(k)))];
 const rows=kinds.map(k=>regionalWarningCoverage(packet,geo,p,k,stage,t,start,end,outlook)).filter(Boolean);if(!rows.length)return '';
 const lines=rows.map(r=>{const ls=r.levels.map((v,i)=>v?i:0).filter(Boolean),level=ls.length>1?'L'+ls[0]+'–L'+ls.at(-1):'L'+ls[0],scope=r.positive===r.total?'Alle ausgewerteten Rasterpunkte betroffen':'Teilgebiete betroffen';return `<li><b>${esc(TYPES[r.kind])}: ${scope}</b> · ${level}<br>${r.positive.toLocaleString('de-DE')} von ${r.total.toLocaleString('de-DE')} Rasterpunkten ${stage==='risk'?'mit Risikosignal':'mit Warnprognose'}${r.noStatus?'; '+r.noStatus.toLocaleString('de-DE')+' ohne auswertbaren Warnstatus':''}.</li>`}).join('');
 return `<details class="nw-more" data-nw-regional-context><summary>Räumliche Einordnung · ${esc(rows[0].district)}</summary><small>${stage==='active'?'Aktueller Kartenzeitpunkt':'Ausgewählter Kartenzeitraum '+esc(displayWarningWindow(start,end))}. Auswertung des vorhandenen Warnrasters, keine pauschale Kreiswarnung. Zeiten und Stufen können örtlich abweichen; Risiken und Warnungen bleiben getrennt. Keine Entwarnung für übrige Gebiete.</small><ul>${lines}</ul></details>`;
}
function cityMarkup(places=[],view=mapView()){const threshold=view.zoom>=10?300:view.zoom>=6?3000:view.zoom>=3?18000:view.zoom>=1.6?70000:Infinity,chosen=[],names=new Set();const pool=[...CITIES,...places.filter(c=>c[3]>=threshold)];for(const [name,lon,lat] of pool){const [x,y]=project(lon,lat).map(rounded);if(names.has(name)||x<view.x||x>view.x+view.w||y<view.y||y>view.y+view.h||chosen.some(c=>Math.abs(c.x-x)*view.zoom<90&&Math.abs(c.y-y)*view.zoom<27))continue;chosen.push({name,x,y});names.add(name);if(chosen.length>=35)break}return chosen.map(({name,x,y})=>`<g transform="translate(${x} ${y})"><g class="nw-zoom-stable"><circle cx="0" cy="0" r="2.7" stroke="none"/><text x="6" y="-3">${esc(name)}</text><text x="6" y="-3" stroke="none">${esc(name)}</text></g></g>`).join('')}
function matchOfficial(a,key){return key==='all'||officialKind(a)===key}
function polygonBounds(poly){return poly[0].reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[Infinity,Infinity,-Infinity,-Infinity])}
function polygonAnchor(poly,b=polygonBounds(poly)){let best=null,span=0;for(const f of [.5,.25,.75,.125,.875]){const lat=b[1]+(b[3]-b[1])*f,xx=[];for(let i=0,j=poly[0].length-1;i<poly[0].length;j=i++){const a=poly[0][i],z=poly[0][j];if((a[1]>lat)!==(z[1]>lat))xx.push(a[0]+(lat-a[1])*(z[0]-a[0])/(z[1]-a[1]))}xx.sort((a,b)=>a-b);for(let i=0;i+1<xx.length;i+=2){const p=[(xx[i]+xx[i+1])/2,lat],w=xx[i+1]-xx[i];if(w>span&&inPolygons(p,[poly])){best=p;span=w}}}return best}
function markerCandidates(){const byKind=new Map();return {add(kind,level,p){const [x,y]=project(...p);if(x<12||y<12||x>MAP_W-12||y>MAP_H-12)return;let slots=byKind.get(kind);if(!slots)byKind.set(kind,slots=new Map());const sx=Math.floor(x/84),sy=Math.floor(y/84),key=sx+','+sy,dist=Math.hypot(x-(sx+.5)*84,y-(sy+.5)*84),old=slots.get(key);if(!old||level>old.level||level===old.level&&dist<old.dist)slots.set(key,{kind,level,x,y,p,dist})},byKind}}
function collectOfficialMarkers(collector,a){const kind=officialKind(a);for(const poly of a.polygons){if(!poly[0]?.length)continue;const b=polygonBounds(poly),anchor=polygonAnchor(poly,b);if(anchor)collector.add(kind,a.level,anchor);const [x1,y1]=project(b[0],b[3]),[x2,y2]=project(b[2],b[1]);for(let y=Math.ceil(y1/29)*29;y<=y2;y+=29)for(let x=Math.ceil(x1/29)*29;x<=x2;x+=29){const p=unproject(x,y,MAP_W,MAP_H);if(inPolygons(p,[poly]))collector.add(kind,a.level,p)}}}
function selectMarkers(collector){const groups=[...collector.byKind.values()].map(m=>[...m.values()].sort((a,b)=>b.level-a.level||a.dist-b.dist)).sort((a,b)=>b[0].level-a[0].level||a.length-b.length),used=[];const fit=c=>used.every(p=>Math.hypot(p.x-c.x,p.y-c.y)>=54);for(const group of groups){const c=group.find(fit);if(c)used.push(c)}const all=groups.flat().sort((a,b)=>b.level-a.level||a.dist-b.dist);for(const c of all){if(used.length>=36)break;if(fit(c))used.push(c)}return used}
function markerMarkup(m){const x=rounded(m.x),y=rounded(m.y);return `<g data-warning-kind="${m.kind}" data-warning-lon="${m.p[0]}" data-warning-lat="${m.p[1]}" transform="translate(${x} ${y})" role="img" aria-label="${esc(ICON_NAMES[m.kind])}"><title>${esc(ICON_NAMES[m.kind])}</title><g class="nw-zoom-stable"><circle r="18.5" fill="#fff" stroke="#24364a" stroke-width="2"/><g transform="translate(-13.5 -13.5) scale(1.125)">${warningGlyph(m.kind,m.level)}</g></g></g>`}
function gridContour(values,nx,ny,threshold,exact=false){
 // Marching squares on cell centres. Ambiguous diagonal cells stay separate.
 const inside=(x,y)=>x>=0&&y>=0&&x<nx&&y<ny&&(exact?values[y*nx+x]===threshold:values[y*nx+x]>=threshold&&values[y*nx+x]<=5);
 const stride=2*nx+3,graph=new Map(),key=(x,y)=>(y+1)*stride+x+1;
 const pairs=[[],[[3,0]],[[0,1]],[[3,1]],[[1,2]],[[3,0],[1,2]],[[0,2]],[[3,2]],[[2,3]],[[0,2]],[[0,1],[2,3]],[[1,2]],[[1,3]],[[0,1]],[[3,0]],[]];
 const link=(a,b)=>{if(!graph.has(a))graph.set(a,[]);if(!graph.has(b))graph.set(b,[]);graph.get(a).push(b);graph.get(b).push(a)};
 for(let y=-1;y<ny;y++)for(let x=-1;x<nx;x++){
  const code=(inside(x,y)?1:0)|(inside(x+1,y)?2:0)|(inside(x+1,y+1)?4:0)|(inside(x,y+1)?8:0);
  if(!pairs[code].length)continue;
  const a=[key(2*x+2,2*y+1),key(2*x+3,2*y+2),key(2*x+2,2*y+3),key(2*x+1,2*y+2)];
  for(const [i,j] of pairs[code])link(a[i],a[j]);
 }
 const pt=k=>[(k%stride-1)/2,(Math.floor(k/stride)-1)/2],fmt=p=>p.map(v=>Number(v.toFixed(3))).join(' ');
 const toward=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]),t=Math.min(.22,d/3)/d;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]};
 let path='';
 while(graph.size){
  const start=graph.keys().next().value,ring=[];let v=start,prev=null,closed=false;
  do{const links=graph.get(v);if(!links)break;const next=links.find(k=>k!==prev);ring.push(pt(v));graph.delete(v);if(next===start){closed=true;break}if(next===undefined)break;prev=v;v=next;}while(true);
  if(!closed||ring.length<3)continue;
  const corners=ring.filter((p,i)=>{const a=ring[(i+ring.length-1)%ring.length],b=ring[(i+1)%ring.length];return (p[0]-a[0])*(b[1]-p[1])!==(p[1]-a[1])*(b[0]-p[0])});
  if(corners.length<3)continue;
  path+='M'+fmt(toward(corners[0],corners.at(-1)));
  for(let i=0;i<corners.length;i++){const p=corners[i],a=toward(p,corners[(i+corners.length-1)%corners.length]),b=toward(p,corners[(i+1)%corners.length]);path+='L'+fmt(a)+'Q'+fmt(p)+' '+fmt(b)}path+='Z';
 }
 return path;
}
function complexMask(values,nx,ny,threshold,exact=false,limit=12000){
 const hit=v=>exact?v===threshold:v>=threshold&&v<=5;let edges=0;
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=y*nx+x,a=hit(values[i]);
  if(a!== (x>0&&hit(values[i-1])))edges++;
  if(a!== (y>0&&hit(values[i-nx])))edges++;
  if(edges>limit)return true;
 }return false
}
function rasterMask(values,g,color,threshold,exact){
 if(typeof document==='undefined')return '';
 const c=document.createElement('canvas');c.width=g.nx;c.height=g.ny;
 try{const ctx=c.getContext('2d');if(!ctx)return '';const im=ctx.createImageData(g.nx,g.ny),rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  for(let y=0;y<g.ny;y++)for(let x=0;x<g.nx;x++){const v=values[y*g.nx+x];if(exact?v!==threshold:v<threshold||v>5)continue;const i=((g.ny-1-y)*g.nx+x)*4;im.data[i]=rgb[0];im.data[i+1]=rgb[1];im.data[i+2]=rgb[2];im.data[i+3]=255}
  ctx.putImageData(im,0,0);const [x,y]=project(g.west-g.step/2,g.south+(g.ny-.5)*g.step);
  return `<image x="${x}" y="${y}" width="${g.nx*g.step*MAP_DX}" height="${g.ny*g.step*MAP_DY}" preserveAspectRatio="none" style="image-rendering:pixelated" href="${c.toDataURL('image/png')}"/>`;
 }finally{c.width=1;c.height=1}
}
function cellMaskPath(values,nx,ny,level,exact=false){
 const hit=v=>exact?v===level:v>=level&&v<=5;let out='';
 for(let y=0;y<ny;y++)for(let x=0;x<nx;){if(!hit(values[y*nx+x])){x++;continue}let end=x+1;while(end<nx&&hit(values[y*nx+end]))end++;out+='M'+x+' '+y+'h'+(end-x)+'v1h-'+(end-x)+'Z';x=end;}
 return out;
}
function contourMarkup(values,g,missing=false,exactCells=false){
 const [x,y]=project(g.west-g.step/2,g.south-g.step/2),transform=`translate(${x} ${y}) scale(${g.step*MAP_DX} ${-g.step*MAP_DY})`;
 const make=(color,level,exact=false)=>{if(typeof document!=='undefined'&&complexMask(values,g.nx,g.ny,level,exact)){const raster=rasterMask(values,g,color,level,exact);if(raster||!exactCells)return raster}const d=exactCells?cellMaskPath(values,g.nx,g.ny,level,exact):gridContour(values,g.nx,g.ny,level,exact);return d?`<path transform="${transform}" fill-rule="evenodd" fill="${color}" d="${d}"/>`:''};
 // An empty severity cannot contribute edges or pixels. Scan once rather than
 // tracing up to six full grids (and complexity masks) for a sparse warning.
 let highest=0,hasMissing=false;
 for(let i=0;i<values.length;i++){const v=values[i];if(v===255)hasMissing=true;else if(v>highest&&v<=5)highest=v;if(highest===5&&(!missing||hasMissing))break;}
 return [missing&&hasMissing?make('#85929b',255,true):'',...OWN.map((color,i)=>i<highest?make(color,i+1):'')];
}
function composeWarningAreas(areas){
 // Draw all source masks by ascending severity, not by source order.
 // Unknown cells stay below all warnings; high severity cannot be obscured.
 return '<g clip-path="url(#nw-de-clip)">'+[0,1,2,3,4,5].map(i=>areas.map(a=>a?.[i]||'').join('')).join('')+'</g>';
}
function heightSteps(max=4000){const out=[];for(let h=200;h<=Math.min(max,1000);h+=200)out.push(h);for(let h=1500;h<=max;h+=500)out.push(h);return out}
function terrainValue(raw,i){if(!raw||i<0)return NaN;const v=typeof raw==='string'?((raw.charCodeAt(i*2)|raw.charCodeAt(i*2+1)<<8)<<16>>16):raw[i];return !Number.isFinite(v)||v===-32768?NaN:v}
const reliefCache=new WeakMap();
function terrainMarkup(d){
 if(!d?.terrainRaw)return '';if(reliefCache.has(d))return reliefCache.get(d);
 const g=d.grid,raw=d.terrainRaw,n=g.nx*g.ny,values=Float32Array.from({length:n},(_,i)=>terrainValue(raw,i)),mask=new Uint8Array(n),[x,y]=project(g.west-g.step/2,g.south-g.step/2),transform=`translate(${x} ${y}) scale(${g.step*MAP_DX} ${-g.step*MAP_DY})`;
 const paths=heightSteps().map(h=>{for(let i=0;i<n;i++)mask[i]=values[i]>=h?1:0;const p=complexMask(mask,g.nx,g.ny,1)?'':gridContour(mask,g.nx,g.ny,1);return p?`<path d="${p}" fill="none" stroke-width="${h%1000===0?0.8:0.4}" stroke-opacity="${h%1000===0?.45:.26}" vector-effect="non-scaling-stroke"/>`:''}).join('');
 const out=`<g class="nw-terrain" clip-path="url(#nw-de-clip)" pointer-events="none"><g stroke="#526775" transform="${transform}">${paths}</g></g>`;reliefCache.set(d,out);return out;
}
function heightQualifier(d,event,n,stage,actualHeight=NaN){
 if(!d?.terrainRaw||!['snow','frost','wind','ice','freezing'].includes(event.kind))return '';
 const g=d.grid,x=n%g.nx,y=Math.floor(n/g.nx),r=Math.max(3,Math.round(.22/g.step)),samples=[];
 const periods=d.periods.filter(p=>p.start<event.end&&p.end>event.start),target=modelLevel(event.code),arrays=periods.flatMap(p=>arraysInWindow(p,event.kind,event.start,event.end));
 for(let yy=Math.max(0,y-r);yy<=Math.min(g.ny-1,y+r);yy++)for(let xx=Math.max(0,x-r);xx<=Math.min(g.nx-1,x+r);xx++){
  const i=yy*g.nx+xx,h=terrainValue(d.terrainRaw,i);if(!Number.isFinite(h))continue;
  let valid=false,hit=false;for(const a of arrays){const c=a[i];if(c!==undefined&&c!==255)valid=true;if(stageMatches(c,stage)&&modelLevel(c)>=target)hit=true}
  if(valid)samples.push([h,hit]);
 }
 if(samples.length<20)return '';
 let best=null;
 for(const h of heightSteps(4000)){
  const a=samples.filter(q=>q[0]>=h),b=samples.filter(q=>q[0]<h);if(a.length<8||b.length<8)continue;
  const hi=a.filter(q=>q[1]).length/a.length,lo=b.filter(q=>q[1]).length/b.length;
  const at=terrainValue(d.terrainRaw,n),diff=Math.abs(hi-lo);
  if(diff>=.75&&((hi>=.85&&lo<=.1&&at>=h)||(lo>=.85&&hi<=.1&&at<h))&&(!best||diff>best.diff))best={h,diff,above:hi>lo};
 }
 if(best){const real=Number.isFinite(actualHeight)?actualHeight:globalThis.WeatherWarningTerrain?.elevation?.(g.west+x*g.step,g.south+y*g.step);if(Number.isFinite(real)&&(real>=best.h)!==best.above)return '';}return best?(best.above?'Oberhalb':'Unterhalb')+' von '+best.h+' m Höhe':'';
}
function validRisk(d){const g=d?.grid;return d?.schema===1&&(!d.overview||d.tileSize===64&&Number.isFinite(d.detailEnd))&&g&&(g.nx===481&&g.ny===411&&g.step===.02||g.nx===193&&g.ny===165&&g.step===.05||g.nx===241&&g.ny===206&&g.step===.04)&&g.west===5.5&&g.south===47&&Array.isArray(d.models)&&Array.isArray(d.periods)&&d.periods.length<=(g.step===.04?25:17)&&d.periods.every(p=>Number.isFinite(p.start)&&p.end-p.start===10800&&Object.keys(TYPES).every(k=>OPTIONAL.includes(k)&&p.layers?.[k]===undefined||packedShape(p.layers?.[k],1,g.nx*g.ny)))}
// Export side-effect-free rules for unit tests.
if(typeof module!=='undefined'&&module.exports){module.exports={TYPES,modelCoverage,displayWarningWindow,decodeRisk,attachAdjacentRisk,renderCausePhases,withActiveWarningPhase,renderActiveWarningPhases,withUpcomingWarningWindow,renderDurationrainPhases,groupOutlookRiskCards,outlookRiskSummary,renderOutlookRiskPhases,durationrainLevelInWindow,timedStage,timedGrid,forecastWindowKey,radarHazards,radarRateDecision,radarSampleAt,radarKind,radarPhaseCode,radarIceForecastIndex,eventsInWindow,alertStage,modelStage,stageMatches,groupWarnings,areaStats,eventSummary,modelLevel,frostLevel,fogStationWarningLevel,fogMapAt,legacyFrostCode,pointInRing,pointInRingIndexed,inPolygons,pickPeriods,cellsForPoint,validRisk,fresh,project,unproject,mapGeometry,districtAt,regionalWarningCoverage,regionalWarningContext,gridContour,cellMaskPath,contourMarkup,composeWarningAreas,complexMask,heightSteps,heightQualifier,hazardTitle,localHazardTitle,iceCauseLabels,wholeTemperature,packedValue,unpackRisk,upcomingPacketBounds,pointPeriods,arraysInWindow,cityMarkup,officialKind,warningGlyph,markerCandidates,collectOfficialMarkers,selectMarkers,markerMarkup,mapView,screenMap,mapPoint,zoomMap,panMap,MAX_ZOOM,MAP_W,MAP_H,stormFresh,validMcdPacket,mcdState,linkedMcdObjects,stormKinds,stormTitle,stormLevel,stormObservationEvidence,direction,stormCorridor,stormHit,normalizeOfficial,regionalDurationMapEvents,durationRainEventWitness,qualifyRegionalMapSnow,regionalMapEvents,regionalWindEventSummary,regionalEventRiskEvidence,localViewEvidence,emptyLocalWarningText,renderRegionalMapPhases,stormComponentLedger,coalesceLinkedStormRecords};return}
const host=document.getElementById('national-warning');if(!host)return;
let mcdData=null,mcdError=false,mcdChecked=-Infinity,mcdRequest=null;
let stage='active',filter='all',windowId='all',point=null,risk=null,watchRisk=null,lastRiskGenerated=0,lastWatchGenerated=0,errorWatch=false,stormData=null,selectedStorm=null,request=null,last=0,lastRiskCheck=0,errorR=false,errorStorm=false,showRadar=true;
host.innerHTML=`<div class="nw-head"><div><h2>Warnlage Deutschland</h2><p class="nw-note">Nicht amtliche Wetterwarnungen von WetterNah.</p></div><button type="button" id="nw-refresh" aria-label="Warnlage aktualisieren">↻</button></div>
<div class="nw-tabs" role="group" aria-label="Warnlage"><button data-nw-stage="active" aria-pressed="true">Aktiv</button><button data-nw-stage="upcoming" aria-pressed="false">Bevorstehend</button><button data-nw-stage="risk" aria-pressed="false">Risiken</button></div>
<div class="nw-controls"><label id="nw-time-label">Zeitraum<select id="nw-time"><option value="all">Nächste 24 h</option><option value="now">Aktueller Zeitraum</option><option value="0-6">0–6 h</option><option value="6-12">6–12 h</option><option value="12-24">12–24 h</option><option value="24-96">24–96 h</option></select></label></div><p id="nw-explain" class="nw-note"></p><aside id="nw-type-tiles" class="nw-type-tiles" aria-label="Gefahren auf der Karte"></aside><div class="nw-map-layout"><div class="nw-map"><img class="nw-map-base" src="assets/national-map.svg" alt="Deutschland mit Bundeslandgrenzen"><svg id="nw-canvas" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP_W} ${MAP_H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Deutschlandkarte der Wettergefahren. Ort antippen für Details."></svg><div id="nw-map-status" class="nw-map-status" role="status" aria-live="polite" hidden></div><div class="nw-zoom-controls" aria-label="Kartenzoom"><button type="button" id="nw-zoom-plus" aria-label="Hineinzoomen">+</button><button type="button" id="nw-zoom-minus" aria-label="Herauszoomen">−</button><button type="button" id="nw-zoom-reset" aria-label="Deutschlandübersicht" title="Deutschlandübersicht">⌂</button></div><span class="nw-zoom-level" id="nw-zoom-level">1×</span><section id="nw-popup" class="nw-popup" aria-label="Details zum gewählten Kartenpunkt" hidden><div class="nw-popup-head"><strong>Information zum Kartenpunkt</strong><button type="button" id="nw-close" aria-label="Information schließen">×</button></div><div id="nw-detail" class="nw-detail" aria-live="polite"></div></section></div></div><p class="nw-note nw-map-help">Warngebiet antippen für Details</p><p id="nw-station-freezing-note" class="nw-note" hidden>Violette Raute: DWD-Stationsmeldung zu gefrierendem Niederschlag. Nur am Messort, keine Flächenwarnung.</p>
<button type="button" id="nw-my-location" class="nw-location">◎ Warnlage an meinem Ort</button>
<label id="nw-radar-label" class="nw-radar"><input id="nw-radar" type="checkbox" checked> Radar-Beobachtungen &amp; Hinweise</label>
<div class="nw-legend" id="nw-level-legend"><span><i style="background:#edc844"></i>1 Leicht</span><span><i style="background:#f18b26"></i>2 Markant</span><span><i style="background:#e13c49"></i>3 Unwetter</span><span><i style="background:#912b8f"></i>4 Extrem</span><span><i style="background:#450568"></i>5 Außergewöhnlich*</span><span id="nw-rate-legend" hidden><i style="background:#557d92"></i>Hohe Radarrate · keine Warnstufe</span></div><details class="nw-more nw-note"><summary>Quellen und Hinweise</summary><p class="nw-note" id="nw-sources" role="status"></p><p>Eigene, nicht amtliche Warnlage. Rohdaten: Deutscher Wetterdienst (ICON-D2, KONRAD3D und Mesozyklonenerkennung), ECMWF IFS (CC BY 4.0), NOAA GFS. Geometrien © GeoBasis-DE / BKG 2021, modifiziert. Detailrelief: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen/Tilezen Terrain Tiles</a> · <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Höhendaten und Lizenzen</a>. Warnauflösung bleibt modellabhängig. Keine Entwarnung bei fehlenden Daten. *L5 bezeichnet außergewöhnliche Gefahr; Modellprognose bleibt eine Prognose.</p></details>`;
const $=s=>host.querySelector(s),canvas=$('#nw-canvas');
// Compare our input, not serialized innerHTML: SVG parsing normalizes markup,
// and terrain/viewport callbacks legitimately mutate the existing nodes.
const markupCache=new WeakMap();
function updateMarkup(node,markup){
 if(markupCache.get(node)===markup)return false;
 node.innerHTML=markup;markupCache.set(node,markup);return true;
}
function clearMapMarkup(){canvas.innerHTML='';markupCache.delete(canvas);}
let viewport=mapView(),gesture=null,mouseDrag=null,suppressClickUntil=0;
function applyViewport(){
 canvas.setAttribute('viewBox',[viewport.x,viewport.y,viewport.w,viewport.h].join(' '));
 const cities=canvas.querySelector?.('.nw-cities');if(cities)cities.innerHTML=cityMarkup(globalThis.WEATHER_BASEMAP?.places,viewport);
 canvas.querySelectorAll('.nw-zoom-stable').forEach(g=>g.setAttribute('transform',`scale(${1/viewport.zoom})`));
 canvas.style?.setProperty('touch-action',viewport.zoom>1?'none':'pan-y');
 const r=canvas.getBoundingClientRect?.(),base=$('.nw-map-base');if(r?.width&&r?.height&&base?.style){const k=Math.min(r.width/MAP_W,r.height/MAP_H)*viewport.zoom;base.style.transform=`translate(${(MAP_W/2-viewport.cx)*k}px,${(MAP_H/2-viewport.cy)*k}px) scale(${viewport.zoom})`}
 $('#nw-zoom-plus').disabled=viewport.zoom>=MAX_ZOOM;$('#nw-zoom-minus').disabled=viewport.zoom<=1;$('#nw-zoom-reset').disabled=viewport.zoom<=1;$('#nw-zoom-level').textContent=Number(viewport.zoom.toFixed(1))+'×';
 if(r?.width&&r?.height&&canvas.querySelector('#nw-detail-relief')&&globalThis.WeatherWarningTerrain){
  const v=viewport,bounds={west:MAP_WEST+(v.x-MAP_X)/MAP_DX,east:MAP_WEST+(v.x+v.w-MAP_X)/MAP_DX,north:MAP_NORTH-(v.y-MAP_Y)/MAP_DY,south:MAP_NORTH-(v.y+v.h-MAP_Y)/MAP_DY},scale=Math.min(r.width/v.w,r.height/v.h),rect={x:v.x,y:v.y,w:v.w,h:v.h};
  WeatherWarningTerrain.request(bounds,rect,v.w*scale,v.h*scale,document.documentElement.dataset.theme!=='light',(image,rect)=>{
   for(const [id,href] of [['nw-detail-relief',image?.relief],['nw-detail-contours',image?.contours]]){
    const node=canvas.querySelector('#'+id);if(!node)continue;
    if(!href){node.removeAttribute('href');continue}node.setAttribute('x',rect.x);node.setAttribute('y',rect.y);node.setAttribute('width',rect.w);node.setAttribute('height',rect.h);node.setAttribute('href',href);
   }
   canvas.classList.toggle('nw-terrain-ready',!!image);if(image)canvas.dataset.terrainZoom=String(image.zoom);else delete canvas.dataset.terrainZoom;
  });
 }
}
function setView(v){viewport=v;applyViewport()}
function localPoint(clientX,clientY,r){return [clientX-r.left,clientY-r.top]}
function centerZoom(factor){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const p=[r.width/2,r.height/2];setView(zoomMap(viewport,viewport.zoom*factor,p,p,r.width,r.height))}
function pinchPoint(touches,r){const a=localPoint(touches[0].clientX,touches[0].clientY,r),b=localPoint(touches[1].clientX,touches[1].clientY,r);return {mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],distance:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}}
function startTouch(e){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;if(e.touches.length>=2){gesture={kind:'pinch',start:viewport,...pinchPoint(e.touches,r),moved:true};suppressClickUntil=Date.now()+450;if(e.cancelable)e.preventDefault()}else if(e.touches.length===1&&viewport.zoom>1){gesture={kind:'pan',start:viewport,p:localPoint(e.touches[0].clientX,e.touches[0].clientY,r),moved:false}}else gesture=null}
function moveTouch(e){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;if(e.touches.length>=2){if(gesture?.kind!=='pinch')startTouch(e);if(gesture?.kind!=='pinch')return;const q=pinchPoint(e.touches,r);if(e.cancelable)e.preventDefault();setView(zoomMap(gesture.start,gesture.start.zoom*q.distance/gesture.distance,gesture.mid,q.mid,r.width,r.height));suppressClickUntil=Date.now()+450;return}if(gesture?.kind==='pan'&&e.touches.length===1){const q=localPoint(e.touches[0].clientX,e.touches[0].clientY,r),dx=q[0]-gesture.p[0],dy=q[1]-gesture.p[1];if(!gesture.moved&&Math.hypot(dx,dy)<5)return;gesture.moved=true;if(e.cancelable)e.preventDefault();setView(panMap(gesture.start,dx,dy,r.width,r.height));suppressClickUntil=Date.now()+450}}
function endTouch(e){if(gesture?.moved)suppressClickUntil=Date.now()+450;gesture=null;if(e.touches.length)startTouch(e)}
$('#nw-zoom-plus').addEventListener('click',()=>centerZoom(1.6));$('#nw-zoom-minus').addEventListener('click',()=>centerZoom(1/1.6));$('#nw-zoom-reset').addEventListener('click',()=>setView(mapView()));
canvas.addEventListener('touchstart',startTouch,{passive:false});canvas.addEventListener('touchmove',moveTouch,{passive:false});canvas.addEventListener('touchend',endTouch);canvas.addEventListener('touchcancel',()=>{gesture=null;suppressClickUntil=Date.now()+450});
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||viewport.zoom<=1||e.button!==0)return;mouseDrag={id:e.pointerId,start:viewport,x:e.clientX,y:e.clientY,moved:false}});
canvas.addEventListener('pointermove',e=>{if(!mouseDrag||e.pointerId!==mouseDrag.id)return;const dx=e.clientX-mouseDrag.x,dy=e.clientY-mouseDrag.y;if(!mouseDrag.moved&&Math.hypot(dx,dy)<4)return;if(!mouseDrag.moved)canvas.setPointerCapture?.(e.pointerId);mouseDrag.moved=true;const r=canvas.getBoundingClientRect();if(r.width&&r.height)setView(panMap(mouseDrag.start,dx,dy,r.width,r.height))});
function endMouse(e){if(mouseDrag?.id!==e.pointerId)return;if(mouseDrag.moved)suppressClickUntil=Date.now()+250;mouseDrag=null}
canvas.addEventListener('pointerup',endMouse);canvas.addEventListener('pointercancel',endMouse);
canvas.addEventListener('wheel',e=>{if(!e.ctrlKey)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;e.preventDefault();const p=localPoint(e.clientX,e.clientY,r);setView(zoomMap(viewport,viewport.zoom*Math.exp(-e.deltaY*.003),p,p,r.width,r.height))},{passive:false});
canvas.addEventListener('click',e=>{if(Date.now()<suppressClickUntil)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const station=e.target?.closest?.('[data-nw-ice-site]'),marker=station||e.target?.closest?.('[data-warning-kind]');const anchor=marker?[Number(marker.dataset.warningLon),Number(marker.dataset.warningLat)]:null;point=anchor?.every(Number.isFinite)?anchor:mapPoint(viewport,e.clientX-r.left,e.clientY-r.top,r.width,r.height);showDetails()});
if(typeof ResizeObserver==='function')new ResizeObserver(applyViewport).observe(canvas);
let geometry=null;function getGeometry(){return geometry||(geometry=mapGeometry(globalThis.WEATHER_BASEMAP,globalThis.WEATHER_EXTRA_GEO))}
function currentRadarWindow(){return stage==='active'}
function trackingCells(t){return stormFresh(stormData,t)?stormData.cells.filter(c=>c.point[0]>=4&&c.point[0]<=17&&c.point[1]>=46&&c.point[1]<=56||c.path.some(p=>p.point[0]>=5&&p.point[0]<=15.5&&p.point[1]>=47&&p.point[1]<=55.2)):[]}
// Tracking colors distinguish observed lightning, not the WetterNah warning scale.
function stormColor(c){return c.lightning>0?'#8742bb':'#277ca7'}
function stormMarkup(c,t){const color=stormColor(c),id=esc(c.id),isSelected=selectedStorm===c.id,[x,y]=project(...c.point).map(rounded),future=c.path.filter(p=>p.time>t),line=[c.point,...future.map(p=>p.point)].map(p=>project(...p).map(rounded).join(',')).join(' ');const corridor=stormCorridor(c,t).map(p=>ringPath(p.ring)).join('');return `<g data-storm-id="${id}" role="button" tabindex="0" aria-label="${stormTitle(c)} · Details"><title>${stormTitle(c)} · Zugbahn möglich</title>${corridor?`<path d="${corridor}" fill="${color}" fill-opacity=".16" stroke="${color}" stroke-dasharray="5 4" stroke-width="1.2"/>`:''}<path d="${stormFootprint(c).map(ringPath).join('')}" fill="${color}" fill-opacity=".62" stroke="${color}" stroke-width="2"/>${future.length?`<polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-dasharray="5 3"/>${future.filter(p=>(p.time-stormData.observed)%900===0||p===future.at(-1)).map(p=>{const [px,py]=project(...p.point).map(rounded);return `<g transform="translate(${px} ${py})"><g class="nw-zoom-stable"><circle r="3.5" fill="${color}" stroke="white"/><text x="5" y="-5" font-size="11" fill="${color}" stroke="white" stroke-width="2" paint-order="stroke">${Math.round((p.time-stormData.observed)/60)}′</text></g></g>`}).join('')}`:''}<g transform="translate(${x} ${y})"><g class="nw-zoom-stable"><circle r="${isSelected?13:10}" fill="${color}" stroke="white" stroke-width="2"/>${c.lightning>0?'<path d="M2 -7 -5 1h5l-2 7 8-10H1Z" fill="white"/>':'<circle r="3" fill="white"/>'}</g></g></g>`}
function riskData(t){return fresh(risk,5400,t)&&validRisk(risk)?risk:null}
function longRiskWindow(){return stage==='risk'&&windowId==='24-96'}
function displayRisk(t){return longRiskWindow()?(fresh(watchRisk,5400,t)&&validRisk(watchRisk)?watchRisk:null):riskData(t)}
// Only this display view selects concrete local onsets in the next 24 hours.
// Producer confidence/lead-time decisions and the full local event remain unchanged.
function upcomingPacketBounds(packet,t){return [t,Math.min(t+86400,packet?.periods?.at(-1)?.end??t)]}
function stageBounds(t){return stage==='active'?[t,t+1]:stage==='upcoming'?upcomingPacketBounds(displayRisk(t),t):longRiskWindow()?[t+86400,t+96*3600]:windowBounds(t,windowId)}
function modelPeriods(t){const d=displayRisk(t);if(!d)return [];const [start,end]=stageBounds(t);return d.periods.filter(p=>p.end>start&&p.start<end)}
function inGermany(p){const g=getGeometry();return !!g&&g.rings.some((r,i)=>{const b=g.boxes[i];return p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]&&pointInRingIndexed(...p,r)})}
let mask=new Uint8Array(0);function germanCell(g,i){if(mask.length!==g.nx*g.ny)mask=new Uint8Array(g.nx*g.ny);if(!mask[i])mask[i]=inGermany([g.west+i%g.nx*g.step,g.south+Math.floor(i/g.nx)*g.step])?1:2;return mask[i]===1}
let radarCache={key:'',rows:[]};
function radarRows(){try{const rows=globalThis.WEATHER_APP_CONTEXT?.radarSources?.()??(typeof radarObservationSources==='function'?radarObservationSources():[]),key=rows.map(s=>s.source+' '+s.time).join('|');if(key===radarCache.key)return radarCache.rows;
 radarCache={key,rows:rows.map(s=>({...s,raw:atob(s.amount)}))};return radarCache.rows}catch{return []}}
function radarSampleAt(rows,p){let rate=NaN,time=NaN,latest=-Infinity,priority=Infinity,source=null,rateFactor=null;for(const s of rows){const g=s.grid,n=cellsForPoint(g,p);if(n<0)continue;const v=(s.raw.charCodeAt(n*2)|(s.raw.charCodeAt(n*2+1)<<8))<<16>>16;if(v<0)continue;if(latest===-Infinity)latest=s.time;if(latest-s.time>300000)break;const rank=s.priority??2;if(rank<priority){rate=v*g.scale*s.rateFactor;time=s.time;priority=rank;source=s.source;rateFactor=s.rateFactor}}return {rate,time,priority,source,rateFactor}}
function rateAt(rows,p){return radarSampleAt(rows,p).rate}
function radarDecisionAt(sample,phase,p){
 if(radarKind(phase)!=='rain'||!(sample.rate>=15)||sample.priority!==0||sample.rateFactor!==12)return radarRateDecision(sample,phase,null);
 const o=globalThis.WeatherObservation,e=o?.radarQualityAt?.(p,sample.time,sample.rate);
 if(!e)return radarRateDecision(sample,phase,null);
 // A fresh nearby positive surface phase or an actually observed cell
 // footprint protects the hint. A forecast corridor alone is not observation.
 const ground=o.phaseAt?.(p,NaN,sample.time);
 const observed=ground?.kind==='ground'&&ground.time<=sample.time&&sample.time-ground.time<=15*60000&&ground.code>=2&&ground.code<=11;
 const cell=stormFresh(stormData,now())&&Math.abs(stormData.observed*1000-sample.time)<=10*60000&&stormData.cells.some(c=>stormFootprint(c).some(r=>pointInRing(...p,r)));
 return radarRateDecision(sample,phase,e,observed||cell);
}

let phaseCache=null;function radarPhaseContext(){try{const d=globalThis.WEATHER_APP_CONTEXT?.radarPhase?.()??(typeof radarPhaseData==='undefined'?null:radarPhaseData),time=Date.parse(d?.time);if(!Number.isFinite(time)||time>Date.now()||Date.now()-time>1200000)return null;if(phaseCache?.time!==time)phaseCache={time,grid:d.grid,raw:atob(d.classes)};return phaseCache}catch{return null}}
function rectPath(lon,lat,w,h){const [x,y]=project(lon,lat).map(rounded);return `M${x},${y}h${rounded(w*MAP_DX)}v${rounded(h*MAP_DY)}h-${rounded(w*MAP_DX)}Z`}
const areaCache=new Map();let activeRadarGeometry={key:'',path:'',markers:[]};
// The producer retains full coarse timing in point detail. Match its
// projection into the overview without inventing hourly amounts or changing
// the existing event classification. Explicit hourly phases always take priority.
function stageArrays(p,kind){
 const rows=hourlyRows(p,kind),base=p.decoded[kind];if(!base)return [];
 const start=kind==='snow'&&p.warningVersion===3?p.timingDecoded?.snowStart:null,end=kind==='snow'&&p.warningVersion===3?p.timingDecoded?.snowEnd:null;
 const qualified=start?.length===base.length&&end?.length===base.length&&p.end-p.start===10800;
 if(qualified){
  const raw=rows?.map(r=>r.code),eligible=new Uint8Array(base.length);
  for(let n=0;n<base.length;n++)if(modelStage(base[n])&&start[n]<end[n]&&end[n]<=3&&(!raw||raw.every(a=>a[n]===254)))eligible[n]=1;
  return [0,1,2].map(i=>({from:p.start+i*3600,to:p.start+(i+1)*3600,modern:true,a:Uint8Array.from(raw?.[i]??base,(c,n)=>eligible[n]&&(i<start[n]||i>=end[n])?0:c===254?base[n]:c)}));
 }
 return rows?rows.map((r,i)=>{const code=r.code;return {from:p.start+i*3600,to:p.start+(i+1)*3600,a:code.includes(254)?Uint8Array.from(code,(v,j)=>v===254?base[j]:v):code,modern:p.warningVersion===3}}):[{from:p.start,to:p.end,a:base,modern:p.warningVersion===3}];
}
// A model grid is unchanged between its exact slot boundaries. Represent
// every comparison in stageArrays/timedGrid/timedStage, including future
// onset; never round the clock or delay a transition.
function forecastWindowKey(periods,t,start,end){
 if(![t,start,end].every(Number.isFinite))return [t,start,end].join('/');
 const slot=(a,b)=>String.fromCharCode(65+(a<end?1:0)+(b>start?2:0)+(b>t?4:0)+(a<=t?8:0));
 let signature='';
 for(const p of periods){
  if(!Number.isFinite(p.start)||!Number.isFinite(p.end))return [t,start,end].join('/');
  const a=p.start;
  signature+=slot(a,p.end)+slot(a,a+3600)+slot(a+3600,a+7200)+slot(a+7200,a+10800);
 }
 return signature;
}
// The chronological current slot determines the instantaneous active view:
// it already began. Future/risk windows must still track the event onset.
function currentForecastSlot(periods,kind,n,t){
 if(!Number.isInteger(t))return null;
 let current=null,last=-Infinity;
 for(const p of periods){
  if(!Number.isInteger(p.start)||p.end!==p.start+10800||p.start<last)return null;
  if(p.start<=t&&t<p.end)current=p;
  last=p.end;
 }
 const hazard=new Uint8Array(n),known=new Uint8Array(n),base=current?.decoded[kind];
 if(!base)return {hazard,known};
 const rows=hourlyRows(current,kind),raw=kind==='snow'&&current.timingDecoded?.snowStart&&current.timingDecoded?.snowEnd?stageArrays(current,kind).find(r=>r.from<=t&&t<r.to)?.a??null:rows?rows[Math.floor((t-current.start)/3600)].code:null;
 for(let i=0;i<n;i++){
  const c=raw&&raw[i]!==254?raw[i]:base[i];
  known[i]=c===255?0:1;hazard[i]=activeSeverity[c];
 }
 return {hazard,known};
}
function timedGrid(periods,kind,n,t,stage,start,end,boundary=forecastWindowKey(periods,t,start,end),outlook=false){
 const key=[kind,n,stage,boundary,outlook].join('/');let cache=timedGridCache.get(periods);if(!cache){cache=new Map();timedGridCache.set(periods,cache)}if(cache.has(key))return cache.get(key);
 const remember=result=>{cache.set(key,result);while(cache.size>Object.keys(TYPES).length*2)cache.delete(cache.keys().next().value);return result};
 if(stage==='active'&&start===t&&end===t+1){const current=currentForecastSlot(periods,kind,n,t);if(current)return remember(current);}
 const hazard=new Uint8Array(n),known=new Uint8Array(n),lastCode=new Uint8Array(n),onset=new Float64Array(n);
 let previousEnd=-Infinity;
 for(const p of periods){
  if(p.start>=end)continue;
  for(const {a,from,to,modern} of stageArrays(p,kind)){
   if(from>=end)break;
   const contiguous=from===previousEnd,overlaps=to>start;
   for(let i=0;i<n;i++){
    const code=a[i],previousCode=lastCode[i];
    if(!contiguous||code!==previousCode&&(modelStage(code)!==modelStage(previousCode)||kind==='frost'&&modern&&modelLevel(code)!==modelLevel(previousCode)))onset[i]=from;
    lastCode[i]=code;
    if(overlaps){
     if(code!==255)known[i]=1;
     if(code!==0&&code!==255&&timedStage(code,onset[i],to,t,outlook)===stage)hazard[i]=Math.max(hazard[i],modelLevel(code));
    }
   }
   previousEnd=to;
  }
 }
 return remember({hazard,known});
}
// Local status uses the same original time slots and stage decision as the
// map, without deriving a warning from neighboring cells or filling holes.
// This is only an explanation of an empty detail, not a warning producer.
function localViewEvidence(periods,kinds,n,stage,t,start,end,outlook=false){
 const result={visible:[],risks:[],missing:[],known:[]};
 for(const kind of kinds){
  // Project only this point into a one-cell packet and use the exact same
  // timedGrid routine that renders the map, including its hourly inheritance.
  const local=periods.filter(p=>p.start<end).map(p=>({start:p.start,end:p.end,warningVersion:p.warningVersion,
   decoded:{[kind]:Uint8Array.of(p.decoded?.[kind]?.[n]??255)},
   hourlyDecoded:p.decoded?.[kind]&&hourlyRows(p,kind)?{[kind]:hourlyRows(p,kind).map(r=>({code:Uint8Array.of(r.code[n]??255)}))}:undefined,
   timingDecoded:kind==='snow'&&p.timingDecoded?.snowStart&&p.timingDecoded?.snowEnd?{snowStart:Uint8Array.of(p.timingDecoded.snowStart[n]),snowEnd:Uint8Array.of(p.timingDecoded.snowEnd[n])}:undefined}));
  const rendered=timedGrid(local,kind,1,t,stage,start,end,undefined,outlook);
  const risks=stage==='risk'?rendered:timedGrid(local,kind,1,t,'risk',start,end,undefined,outlook);
  // "Known" on the map means at least one valid slot, not continuous
  // coverage. Detect actual missing subintervals separately for the text.
  let cursor=start,hasMissing=false;
  for(const p of local)for(const {a,from,to} of stageArrays(p,kind)){
   const left=Math.max(start,from),right=Math.min(end,to);if(right<=left)continue;
   if(left>cursor||a[0]===255)hasMissing=true;cursor=Math.max(cursor,right);
  }
  if(cursor<end)hasMissing=true;
  if(rendered.known[0])result.known.push(kind);
  if(hasMissing)result.missing.push(kind);
  if(rendered.hazard[0])result.visible.push(kind);
  if(risks.hazard[0])result.risks.push(kind);
 }
 return result;
}
function emptyLocalWarningText(e,stage){
 const types=items=>items.slice(0,3).map(k=>TYPES[k]).join(', ')+(items.length>3?', weitere':'');
 if(!e?.known.length)return '<p data-nw-local-status="missing">Örtlicher Warnstatus für diesen Zeitraum nicht verfügbar. Keine Entwarnung.</p>';
 const incomplete=e.missing.length?' Einzelne Gefahrenarten oder Zeitabschnitte sind nicht vollständig bewertet.':'';
 if(e.visible.length)return '<p data-nw-local-status="detail-unavailable">'+(stage==='risk'?'Modellrisiko':'Warnfläche')+' vorhanden ('+esc(types(e.visible))+'). Örtliche Einzelheiten derzeit nicht verfügbar.'+incomplete+' Keine Entwarnung.</p>';
 if(e.risks.length)return '<p data-nw-local-status="risk-only"><b>Modellrisiko, keine konkrete Warnung:</b> '+esc(types(e.risks))+'.'+incomplete+' Einzelheiten unter Risiken. Keine Entwarnung.</p>';
 return '<p data-nw-local-status="'+(e.missing.length?'partial':'no-signal')+'">'+(stage==='risk'?'Kein Risikosignal':'Keine WetterNah-Warnung')+' im ausgewählten Zeitraum.'+incomplete+' Keine amtliche Entwarnung.</p>';
}
function modelArea(g,ks,collector,t=now()){
 const [start,end]=stageBounds(t),packet=displayRisk(t),allPeriods=packet.periods,boundary=forecastWindowKey(allPeriods,t,start,end);
 const cacheKey=[packet.generated,g.step,stage,filter,windowId,boundary].join('/'),cached=areaCache.get(cacheKey);if(cached){areaCache.delete(cacheKey);areaCache.set(cacheKey,cached);for(const m of cached.markers)collector.add(m.kind,m.level,m.p);return cached.markup}
 const n=g.nx*g.ny,level=new Uint8Array(n),known=new Uint8Array(n);for(const k of ks){const result=timedGrid(allPeriods,k,n,t,stage,start,end,boundary,longRiskWindow()),hazard=result.hazard;for(let i=0;i<n;i++){known[i]|=result.known[i];level[i]=Math.max(level[i],hazard[i])}const stride=Math.max(1,Math.round(.1/g.step));for(let y=0;y<g.ny;y++)for(let x=0;x<g.nx;x++){const i=y*g.nx+x;if(hazard[i]&&((x%stride===0&&y%stride===0)||(x===0||!hazard[i-1])&&(y===0||!hazard[i-g.nx]))&&germanCell(g,i))collector.add(k,hazard[i],[g.west+x*g.step,g.south+y*g.step])}}
 for(let i=0;i<n;i++)if(!known[i])level[i]=255;
 const markup=contourMarkup(level,g,true,true),chars=markup.reduce((n,layer)=>n+layer.length,0);
 // Three loaded tabs can retain their map geometry; cap total retained text,
 // including encoded masks. Packet refresh and leaving the page clear this.
 areaCache.set(cacheKey,{markup,chars,markers:[...collector.byKind.values()].flatMap(m=>[...m.values()])});
 let retained=[...areaCache.values()].reduce((n,item)=>n+item.chars,0);
 while(areaCache.size>4||retained>2*1024*1024){
  const first=areaCache.keys().next().value;retained-=areaCache.get(first).chars;areaCache.delete(first);
 }
 return markup;
}
// Neutral rate observations are a separate binary layer and never enter
// the warning colour or count collector. Existing model/cell masks render above.
function neutralRadarArea(kindFilter='all'){
 // An intensity-only observation is never a warning-category filter.
 // Keep it in the general overview, in its own colour and legend.
 const a=activeRadarGeometry;if(!a.rateSignals||kindFilter!=='all'||!a.hasSignal)return '';
 const key='neutral-all';if(a.paths.has(key))return a.paths.get(key);
 const mask=a.rateSignals;
 if(!mask.some(v=>v>0))return '';
 const g=a.grid,[x,y]=project(g.west-g.step/2,g.south-g.step/2),transform=`translate(${x} ${y}) scale(${g.step*MAP_DX} ${-g.step*MAP_DY})`,color='#557d92';
 const raster=typeof document!=='undefined'&&complexMask(mask,g.nx,g.ny,1)?rasterMask(mask,g,color,1,false):null;
 const path=raster?'':cellMaskPath(mask,g.nx,g.ny,1,false);
 const markup=`<g data-nw-radar-rate-signal aria-label="Hohe Radar-Niederschlagsrate, keine bestätigte Warnstufe" clip-path="url(#nw-de-clip)" opacity=".8" pointer-events="none">${raster||'<path transform="'+transform+'" fill="'+color+'" stroke="#385368" stroke-width="1" vector-effect="non-scaling-stroke" fill-rule="evenodd" d="'+path+'"/>'}</g>`;
 a.paths.set(key,markup);return markup;
}
function radarWarningArea(rows,collector,kindFilter='all'){
 const phase=radarPhaseContext(),key=[radarCache.key,phase?.time??'unknown',!!getGeometry()].join('|');
 if(activeRadarGeometry.key!==key){const markers=[],step=.01,nx=961,ny=821,all=new Uint8Array(nx*ny),byKind=new Map(),rateSignals=new Uint8Array(nx*ny);let hasSignal=false;
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const p=[5.5+x*step,47+y*step],sample=radarSampleAt(rows,p),{rate,time}=sample,i=y*nx+x;if(!Number.isFinite(rate)||rate<=0)continue;
   const code=radarPhaseCode(phase,p,time);if(rate<15&&code!==4&&code!==5)continue;
   const decision=radarRateDecision(sample,code,null);
   if(decision.rateSignal){rateSignals[i]=decision.rateSignal.kind==='rain'?1:2;if(!hasSignal&&inGermany(p))hasSignal=true;}
   for(const {kind,level:l} of decision.hazards){if(!byKind.has(kind))byKind.set(kind,new Uint8Array(nx*ny));const levels=byKind.get(kind);levels[i]=l;all[i]=Math.max(all[i],l);if(((x%8===0&&y%8===0)||(!x||!levels[i-1])&&(!y||!levels[i-nx]))&&inGermany(p))markers.push({kind,level:l,p})}
  }activeRadarGeometry={key,grid:{west:5.5,south:47,step,nx,ny},all,byKind,paths:new Map(),markers,rateSignals,hasSignal}
 }
 const a=activeRadarGeometry,levels=kindFilter==='all'?a.all:a.byKind.get(kindFilter);for(const m of a.markers)if(kindFilter==='all'||m.kind===kindFilter)collector.add(m.kind,m.level,m.p);if(!levels)return '';if(!a.paths.has(kindFilter))a.paths.set(kindFilter,contourMarkup(levels,a.grid));return a.paths.get(kindFilter);
}

let frostCache=null;
function observedFrost(collector){
 const f=globalThis.WeatherObservation?.gridField('temp2');if(!f)return '';
 const key=globalThis.WeatherObservation.revision;
 if(frostCache?.key!==key){const g=f.grid,levels=new Uint8Array(f.values.length),markers=[];
  for(let i=0;i<levels.length;i++){const v=f.values[i],l=frostLevel(v);if(!l)continue;levels[i]=l;const x=i%g.nx,y=Math.floor(i/g.nx);if(x%5===0&&y%5===0){const p=[g.west+x*g.step,g.south+y*g.step];if(inGermany(p))markers.push({level:l,p});}}
  frostCache={key,markers,markup:contourMarkup(levels,g)};
 }for(const m of frostCache.markers)collector.add('frost',m.level,m.p);return frostCache.markup;
}
function fogWindow(){return stage!=='upcoming'&&['all','now','0-6'].includes(windowId)}
let fogCache=null;
function currentFogRisk(){
 const o=globalThis.WeatherObservation;if(!o?.mapField)return null;const f=['temp2','dew','rh2','wind'].map(k=>o.mapField(k));if(!f.every(x=>x?.kind==='analysis'&&!x.stale&&x.time===f[0].time))return null;
 if(fogCache?.time===f[0].time)return fogCache;
 const g=f[0].grid,levels=new Uint8Array(g.nx*g.ny),markers=[];for(let i=0;i<levels.length;i++)if(o.fogPotential(f[0].values[i],f[1].values[i],f[2].values[i],f[3].values[i])){levels[i]=1;const x=i%g.nx,y=Math.floor(i/g.nx);if(x%8===0&&y%8===0){const p=[g.west+x*g.step,g.south+y*g.step];if(inGermany(p))markers.push(p)}}
 fogCache={time:f[0].time,markers,markup:contourMarkup(levels,g)};return fogCache;
}
function currentFogArea(collector){
 const o=globalThis.WeatherObservation;if(!o)return '';
 if(stage==='active'&&(filter==='all'||filter==='fog')){for(const r of o.fogStations?.()||[]){const p=[r.lon,r.lat],level=fogStationWarningLevel(r.values.visibility);if(level&&inGermany(p))collector.add('fog',level,p)}}
 // The standard Germany view includes a SEPARATE potential overlay. Its
 // symbol and label must never imply that fog has already been observed.
 if(stage==='risk'&&(filter==='all'||filter==='fogpotential')){const f=currentFogRisk();if(!f)return '';for(const p of f.markers)collector.add('fogpotential',1,p);return f.markup;}
 return '';
 return '';
}
function stationFreezingRows(t){
 return currentRadarWindow()&&(filter==='all'||filter==='ice')
  ?(globalThis.WeatherObservation?.freezingPrecipitationStations?.(t*1000)??[]).filter(r=>inGermany([r.lon,r.lat])):[];
}
function stationFreezingMarker(r){
 const [x,y]=project(r.lon,r.lat).map(rounded),label='Gefrierender Niederschlag gemeldet · DWD-Messstation '+r.name;
 return `<g data-nw-ice-site="${esc(r.id)}" data-warning-lon="${r.lon}" data-warning-lat="${r.lat}" role="button" tabindex="0" aria-label="${esc(label)}" transform="translate(${x} ${y})"><title>${esc(label)}</title><g class="nw-zoom-stable"><circle r="13" fill="transparent"/><path d="M0 -7L7 0 0 7 -7 0Z" fill="#7955b5" stroke="white" stroke-width="2"/></g></g>`;
}
function draw(t,stationFreezing){
 const geo=getGeometry(),dark=document.documentElement.dataset.theme!=='light';
 const periods=modelPeriods(t),g=displayRisk(t)?.grid,ks=filter==='all'?Object.keys(TYPES):TYPES[filter]?[filter]:[],collector=markerCandidates();
 // Always leave the independent local SVG basemap visible if a render fails.
 let out=geo?`<defs><clipPath id="nw-de-clip"><path d="${geo.outline}"/></clipPath></defs><path d="${geo.neighbors}" fill="${dark?'#263745':'#e3e9e6'}" stroke="${dark?'#627180':'#9aa6a5'}" stroke-width=".7" fill-rule="evenodd"/><path d="${geo.outline}" fill="${dark?'#2a4258':'#f8fafb'}"/>`:'';
 if(geo)out+='<g fill="'+(dark?'#9caebe':'#667773')+'" font-size="11" font-family="system-ui,sans-serif" text-anchor="middle" pointer-events="none">'+[['NL',5.3,52.4],['BE',4.8,50.8],['LU',6.03,49.66],['FR',5.2,48.4],['CH',8,47.12],['AT',12.6,47.2],['CZ',14.5,49.7],['PL',15.25,52.3],['DK',9.6,55.1]].map(([name,lon,lat])=>{const [x,y]=project(lon,lat).map(rounded);return '<g transform="translate('+x+' '+y+')"><text class="nw-zoom-stable">'+name+'</text></g>'}).join('')+'</g>';
 if(geo)out+='<image id="nw-detail-relief" clip-path="url(#nw-de-clip)" preserveAspectRatio="none" pointer-events="none"/>';
 const areas=[];
 if(geo&&periods.length&&g&&ks.length)areas.push(modelArea(g,ks,collector,t));
 if(geo&&currentRadarWindow()&&showRadar){const rows=radarRows();if(rows.length){areas.push(radarWarningArea(rows,collector,filter));out+=neutralRadarArea(filter)}}
 if(geo&&currentRadarWindow()&&(filter==='all'||filter==='frost'))areas.push(observedFrost(collector));
 if(geo&&fogWindow())areas.push(currentFogArea(collector));
 if(geo){out+=composeWarningAreas(areas.filter(Array.isArray));out+=terrainMarkup(displayRisk(t));out+='<image id="nw-detail-contours" clip-path="url(#nw-de-clip)" preserveAspectRatio="none" pointer-events="none"/>';}
 if(geo)out+=`<g fill="none" stroke-linejoin="round" pointer-events="none"><path class="nw-districts" d="${geo.districtPaths}" stroke="${dark?'#9eb2c7':'#475b70'}" stroke-opacity=".48" stroke-width=".45" vector-effect="non-scaling-stroke"/><path d="${geo.states}" stroke="${dark?'#a1b1c2':'#748392'}" stroke-opacity=".8" stroke-width=".9" vector-effect="non-scaling-stroke"/><path d="${geo.outline}" stroke="${dark?'#d3dce7':'#48586a'}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></g><g class="nw-cities" fill="${dark?'#f3f8ff':'#253444'}" font-size="15" font-family="system-ui,sans-serif" stroke="${dark?'#213347':'#fff'}" stroke-width="2.5" paint-order="stroke">${cityMarkup(globalThis.WEATHER_BASEMAP?.places,viewport)}</g>`;
 out+=selectMarkers(collector).map(markerMarkup).join('');
 if(geo)out+=stationFreezing.map(stationFreezingMarker).join('');
 if(point){const [x,y]=project(...point).map(rounded);out+=`<g transform="translate(${x} ${y})"><g class="nw-zoom-stable"><circle r="7" fill="#fff" stroke="#162951" stroke-width="3"/></g></g>`}
 if(updateMarkup(canvas,out))applyViewport();
}
let localDetail=null,localDetailKey='',localDetailTask=null,localDetailError=false,localDetailRetryAt=0;
function detailKey(d,n){const size=d.tileSize,x=n%d.grid.nx,y=Math.floor(n/d.grid.nx);return [d.generated,longRiskWindow()?'watch':'risk',Math.floor(x/size),Math.floor(y/size),d.snapshot||'legacy'].join('/')}
function requestLocalDetail(d,n){
 const key=detailKey(d,n);if(localDetailKey===key&&(localDetail||localDetailTask||localDetailError&&now()<localDetailRetryAt))return;
 localDetail=null;localDetailKey=key;localDetailError=false;localDetailRetryAt=0;
 const [generation,mode,x,y,snapshot]=key.split('/'),size=d.tileSize,g=d.grid;
 const task=fetchData(snapshot==='legacy'?'mobile-warning-data':snapshot,'details/'+mode+'-'+x+'-'+y+'.json.gz',MOBILE_ROOT).then(tile=>{
  const tg=tile?.grid,expectedX=+x*size,expectedY=+y*size;
  if(tile.schema!==1||tile.generated!==+generation||tile.mode!==mode||!tg||tg.step!==g.step||Math.abs(tg.west-(g.west+expectedX*g.step))>1e-7||Math.abs(tg.south-(g.south+expectedY*g.step))>1e-7||tg.nx!==Math.min(size,g.nx-expectedX)||tg.ny!==Math.min(size,g.ny-expectedY)||!Array.isArray(tile.periods)||tile.periods.length>25||!tile.periods.every(p=>Number.isFinite(p.start)&&p.end-p.start===10800))throw Error('warning detail mismatch');
  if(localDetailKey!==key||localDetailTask!==task)return;decodeRisk(tile);localDetail=tile;
 }).catch(()=>{if(localDetailKey===key&&localDetailTask===task){localDetailError=true;localDetailRetryAt=now()+15}}).finally(()=>{if(localDetailKey===key&&localDetailTask===task){localDetailTask=null;if(page.classList.contains('active')&&point)render();}});
 localDetailTask=task;
}
function selectedModels(t){
 const d=displayRisk(t);if(!point||!d||!inGermany(point))return [];const n=cellsForPoint(d.grid,point);if(n<0)return [];
 let source=d,cell=n;if(d.overview){const key=detailKey(d,n);if(localDetailKey!==key||!localDetail){requestLocalDetail(d,n)}else{source=localDetail;cell=cellsForPoint(source.grid,point);if(cell<0)return []}}
 const [start,end]=stageBounds(t);
 return (filter==='all'?Object.keys(TYPES):TYPES[filter]?[filter]:[]).flatMap(k=>{const full=k==='frost'?source.periods.filter(p=>p.end>t):source.periods;const outlook=stage==='risk'&&longRiskWindow()&&!source.overview;if(!source.overview&&!outlook&&k==='durationrain'&&source.mode==='risk'&&/^[a-f0-9]{40}$/.test(d.snapshot||''))return regionalDurationMapEvents(full,source.grid,cell,stage,t,start,end,source.models);if(!source.overview&&!outlook&&k!=='durationrain'){return regionalMapEvents(full,source.grid,k,cell,stage,t,start,end,(e,state)=>{const h=heightQualifier(d,e,n,state);return h&&e.modern?{...e,summary:eventSummary(e.kind,e.stats,state,modelLevel(e.code),h,true,e.daily)}:e});}const grouped=groupWarnings(full,source.grid,k,cell,stage,t,longRiskWindow(),outlook||stage==='active'||stage==='upcoming');const events=eventsInWindow(outlook?groupOutlookRiskCards(grouped,source.grid,cell,e=>{const h=heightQualifier(d,e,n,stage);return h&&e.modern?{...e,summary:eventSummary(e.kind,e.stats,stage,modelLevel(e.code),h,true,e.daily)}:e}):grouped,[{start,end}]);return stage!=='risk'&&events.length?attachAdjacentRisk(events,groupWarnings(full,source.grid,k,cell,'risk',t)):events}).map(e=>{if(e.outlookPhases)e=outlookRiskSummary(e,start,end,t);if(e.durationrainOverview||e.outlookPhases){const displayLevel=durationrainLevelInWindow(e,start,end,t)||modelLevel(e.code);e={...e,displayLevel,summary:e.summary+(displayLevel!==modelLevel(e.code)?' Gewählter Zeitraum: L'+displayLevel+'; Risikomaximum des Ereignisses: L'+modelLevel(e.code)+'.':'')}}if(e.regionalEventPhases||e.kind==='snow'&&e.phaseStage)return qualifyRegionalMapSnow(e,source,d.snapshot,point,t,globalThis.WEATHER_APP_CONTEXT?.mapSnowEventQuantity);if(e.outlookQualified)return e;if(source.overview)return {...e,overviewOnly:true,summary:'Modellhinweis aus der Warnkarte. Örtliche Mengen, Intensität und vollständige Ereignisdauer noch nicht gesichert.'};const h=heightQualifier(d,e,n,stage);return h&&e.modern?{...e,summary:eventSummary(e.kind,e.stats,stage,modelLevel(e.code),h,true,e.daily)}:e}).map(e=>e.regionalEventPhases?e:stage==='upcoming'?withUpcomingWarningWindow(e,start,end):withActiveWarningPhase(e,t,stage))
}
const stormNumber=(v,unit='')=>Number.isFinite(v)?Math.round(v).toLocaleString('de-DE')+(unit?' '+unit:''):'Nicht verfügbar';
function stormDirection(c){const d=direction(c);return d===null?'Keine sichere Zugrichtung':`${['N','NO','O','SO','S','SW','W','NW'][Math.round(d/45)%8]} · ${Math.round(d)}°`}
function stormHazards(c){const out=[];if(c.lightning>0)out.push('Blitzaktivität');if(c.rainFlag>0)out.push('Starkregenpotenzial (Zellprodukt)');if(c.hailFlag>0||c.hailArea>0)out.push('Hagelsignal');if(c.gustFlag>0)out.push('Böenpotenzial (Zellprodukt)');return out.length?out.join(' · '):'Kein Gefahrensignal im Zellprodukt'}
function stormModel(c,t){const d=riskData(t);if(!d)return 'Modellkontext nicht verfügbar';const n=cellsForPoint(d.grid,c.point);if(n<0)return 'Außerhalb des Modellrasters';const list=[];for(const k of ['storm','stormwind','stormrain','hail','rotation']){const levels=pickPeriods(d,t,'0-6').map(p=>p.decoded[k]?.[n]).filter(v=>modelStage(v));if(levels.length)list.push(TYPES[k])}return list.length?'Modellhinweise für die nächsten 6 h: '+list.join(' · '):'Keine passenden Modellhinweise am Zellzentrum (keine Entwarnung)'}
function radarHourText(point,t,quality=null){
 const h=point&&globalThis.WeatherObservation?.radarHourAt?.(point,t*1000);
 const future=point&&globalThis.WeatherRadarNowcast?.rollingHourAt?.(point,t*1000);
 if(!h&&!future)return '';
 const interval=v=>fmt(v.start/1000)+' – '+fmt(v.end/1000);
 const value=v=>v.amountMm.toLocaleString('de-DE',{maximumFractionDigits:2})+' l/m²';
 const rows=[];
 // A suspect RY input is not a missing or dry interval. Qualify only a
 // window including that very same five-minute observation at this point.
 const includesQuality=v=>quality?.quality==='repeated-isolated-crosscheck'&&v.start<=quality.time-300000&&v.end>=quality.time;
 const rawQuality=h?.raw&&includesQuality(h.raw);
 const futureQuality=future&&future.observationMinutes>=5&&quality?.time===future.base&&includesQuality(future);
 if(h?.corrected)rows.push('<p><b>Stundenanalyse (DWD RW): '+esc(value(h.corrected))+'</b><br>'+esc(interval(h.corrected))+' · mit Niederschlagsmessstationen angeeichte Radaranalyse.</p>');
 if(h?.raw)rows.push('<p><b>Rollierende Radar-Rohsumme (DWD RY): '+esc(value(h.raw))+'</b><br>'+esc(interval(h.raw))+' · Wasseräquivalent; mögliche Radarartefakte, Niederschlagsphase nicht bestätigt.'+(rawQuality?' Enthält einen zeitlich zugeordneten auffälligen RY-Messschritt.':'')+'</p>');
 // Independent station water equivalent at a gauge in the same radar
 // cell and identical interval. RW is gauge-adjusted, not an independent
 // radar control; no new warning is inferred from this comparison alone.
 for(const ref of [h?.raw,h?.corrected].filter((r,i,a)=>r&&a.findIndex(v=>v?.start===r.start&&v?.end===r.end)===i)){
  const gauge=globalThis.WeatherObservation?.stationGaugeAt?.(point,ref,t*1000);if(!gauge)continue;
  const distance=Math.round(gauge.distanceKm*1000).toLocaleString('de-DE');
  rows.push('<p data-nw-station-gauge><b>DWD-Stationsmessung: '+esc(value(gauge))+'</b><br>'+esc(interval(gauge))+' · Messstation im selben Radarraster ('+distance+' m entfernt) · '+(gauge.coverage==='reported-hour'?'gemeldete Stundenmenge':'6 gemessene Zehnminutenintervalle')+'. Wasseräquivalent; Stations-QC und Niederschlagsphase separat. RW ist bereits stationsangeeicht.</p>');
 }
 if(future)rows.push('<p data-nw-rv-rolling-hour><b>Höchste rollierende Stundenmenge bis +120 Min.: '+esc(value(future))+'</b><br>'+esc(interval(future))+' · DWD RV/RY, Lauf '+esc(fmt(future.base/1000))+' · '+(future.observationMinutes?future.observationMinutes+' Min. Radar-Messintervalle + '+(60-future.observationMinutes)+' Min. Prognose':'60 Min. Prognose')+'<br>'+future.complete+' von '+future.total+' noch nicht abgelaufenen Stundenfenstern vollständig. '+(future.complete<future.total?'Nur Maximum der vollständig verfügbaren Fenster. ':'')+'Wasseräquivalent, Niederschlagsphase und Prognosesicherheit nicht bestätigt.'+(futureQuality?' Enthält einen zeitlich zugeordneten auffälligen RY-Messschritt; keine bestätigte Niederschlagsmenge.':'')+'</p>');
 return '<details class="nw-more" data-nw-radar-hour><summary>Radar-Niederschlagsmengen</summary>'+rows.join('')+'<small>Momentane Rate in mm/h ist keine gefallene Stundenmenge. '+(h?.sameWindow?'Beide Beobachtungsquellen haben denselben Bezugszeitraum. ':'Unterschiedliche Bezugszeiträume werden nicht addiert. ')+'Kein eigenständiger Nachweis einer Warnstufe, keine Entwarnung.</small></details>';
}
function mcdSourceText(t){
 const v=mcdState(mcdData,t,mcdError),s=v.snapshot;
 if(v.state==='unavailable')return 'DWD-MCD: Daten nicht verfügbar';
 if(v.state==='degraded')return 'DWD-MCD: Quelle eingeschränkt'+(s?' · letzter Messzeitpunkt '+fmt(s.observed):'')+' · keine Entwarnung';
 return 'DWD-MCD '+fmt(s.observed)+' · '+s.radarSites.length+' Radarstandorte · '+s.objects.length+' Radarobjekte (keine Wetterwarnung)';
}
function mcdDetail(c,t){
 const hits=linkedMcdObjects(mcdData,stormData,c,t,mcdError);
 if(!hits.length)return '';
 const nr=(x,u)=>Number.isFinite(x)?x.toLocaleString('de-DE',{maximumFractionDigits:2})+' '+u:'Nicht verfügbar';
 return '<details class="nw-more" data-nw-mcd-diagnostic><summary>DWD-Mesozyklonenerkennung · Radardiagnostik</summary>'+hits.map(o=>'<p>Radar-Rotationshinweis am Messzeitpunkt '+esc(fmt(o.observed))+'<br>Maximale Radarscherung: '+esc(nr(o.diagnostics.shearMaxMSKm,'m/s/km'))+'<br>Geschätzte Rotationsgeschwindigkeit in Radarhöhe: '+esc(nr(o.diagnostics.rotationalMaxMS,'m/s'))+'</p>').join('')+'<small>Zuordnung im gleichzeitig beobachteten Zellpolygon. Kein Tornadonachweis, keine Bodenböe und keine eigene Wetterwarnung.</small></details>';
}
function stormDetail(c,t,hit){const rain=c.rainMm!=null?`${stormNumber(c.rainMm,'mm')}${c.rainMinutes>0?' / '+stormNumber(c.rainMinutes,'min'):''}`:'Nicht verfügbar';const hail=c.largeHailArea>0?'Radar: großer Hagel klassifiziert':c.hailArea>0?'Radar: Hagel klassifiziert':c.hailFlag>0?'Hagelpotenzial':Number.isFinite(c.hailFlag)?'Kein Hagel-Warnsignal':'Nicht verfügbar';const rate=rateAt(radarRows(),c.point);const evidence=stormObservationEvidence(c);const metric=(label,value)=>`<div><small>${label}</small><strong>${esc(value)}</strong></div>`;return `<article class="nw-storm-details" style="--storm-color:${stormColor(c)}"><h3>${stormTitle(c)} · Storm Tracking</h3><p><b>${esc(stormHazards(c))}</b>${hit?'<br>'+ (hit.current?'Zuletzt beobachteter Zellbereich am gewählten Ort':'Möglicher Zellbereich am gewählten Ort · Vorhersagekorridor, keine gesicherte Ankunftszeit oder Aufenthaltsdauer'):''}</p><div class="nw-storm-metrics">${metric('Zugrichtung',stormDirection(c))}${metric('Zuggeschwindigkeit',stormNumber(c.speedKmh,'km/h'))}${metric('Reflektivität max.',stormNumber(c.dbz,'dBZ'))}${metric('Blitze letzte 5 min',stormNumber(c.lightning))}${metric('Geschätzte Menge beim Durchzug des stärksten Zellbereichs',rain)}${metric('Radar-Rate am Zentrum',stormNumber(rate,'mm/h'))}${metric('Böen (Radarschätzung)',stormNumber(c.gustKmh,'km/h'))}${metric('Hagel (Radar)',hail)}${metric('Zellfläche',stormNumber(c.areaKm2,'km²'))}${metric('Echo-Obergrenze über NN',stormNumber(c.echoTopM,'m'))}</div><p class="nw-note">${esc(stormModel(c,t))}.</p><p class="nw-note">Radar-Analyse ${fmt(stormData.observed)} · ${c.firstSeen?'Erste Erfassung '+fmt(c.firstSeen)+' · ':''}Durchgezogen: zuletzt beobachteter Zellbereich. Gestrichelte Zugbahn und Korridor: mögliche Ausbreitung bis 60 Minuten nach der Beobachtung, keine Wetterwarnung. Die Durchzugsmenge ist ein Radarmodell-Maximum, falls der stärkste Zellbereich einen Punkt überquert; keine Ortsprognose. Rate und geschätzte Menge sind unterschiedliche Größen. Hagelgröße am Boden und gemessene Böen sind aus diesem Produkt nicht belegbar.</p>${evidence.length?`<details class="nw-more"><summary>Radar-Zellanalyse · DWD</summary><div class="nw-storm-metrics">${evidence.map(([label,value,unit])=>metric(label,typeof value==='number'?stormNumber(value,unit):value)).join('')}</div></details>`:''}${mcdDetail(c,t)}</article>`}
canvas.addEventListener('keydown',e=>{const marker=e.target?.closest?.('[data-nw-ice-site]');if(!marker||!['Enter',' '].includes(e.key))return;const p=[Number(marker.dataset.warningLon),Number(marker.dataset.warningLat)];if(p.every(Number.isFinite)){e.preventDefault();point=p;showDetails()}});
function clearSelection(){point=null;$('#nw-popup').hidden=true;$('#nw-detail').innerHTML=''}
function showDetails(){render();$('#nw-detail').scrollTop=0}
// The tab list needs names only. Keep the three warm views without holding
// a second national-sized grid cache or recomputing all weather parameters.
const forecastKindsCache=new WeakMap();
function forecastKinds(packet,t){
 const [start,end]=stageBounds(t),n=packet.grid.nx*packet.grid.ny,boundary=forecastWindowKey(packet.periods,t,start,end);
 let cache=forecastKindsCache.get(packet);
 if(!cache){cache=new Map();forecastKindsCache.set(packet,cache);}
 const key=[stage,windowId,boundary].join('/');
 if(cache.has(key)){const kinds=cache.get(key);cache.delete(key);cache.set(key,kinds);return kinds;}
 const kinds=[];
 for(const k in TYPES){const {hazard}=timedGrid(packet.periods,k,n,t,stage,start,end,boundary,longRiskWindow());if(hazard.some((c,i)=>c>0&&germanCell(packet.grid,i)))kinds.push(k);}
 cache.set(key,kinds);while(cache.size>8)cache.delete(cache.keys().next().value);return kinds;
}
function render(){
 if(stormPageActive()){renderStormTracking();return;}
 if(!warningPageActive()&&typeof MutationObserver==='function')return;
 const t=now(),r=displayRisk(t),sf=stormFresh(stormData,t),coverage=modelCoverage(r);
 $('#nw-time-label').hidden=stage!=='risk';$('#nw-radar-label').hidden=!currentRadarWindow();$('#nw-level-legend').hidden=false;host.querySelectorAll('[data-nw-stage]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.nwStage===stage)));
 $('#nw-explain').textContent=stage==='active'?'Aktive Gefahren · aktueller Zeitraum':stage==='upcoming'?'Bevorstehende Warnungen · Beginn innerhalb 24 Stunden':'Mögliche Gefahren · ausgewählter Zeitraum';
 $('#nw-sources').textContent=[r?'Warnpaket '+fmt(r.generated):'Modelldaten fehlen',...coverage.runs.map(m=>m.model+(m.model==='IFS'&&['ifs-fallback-de','ifs-short-fallback-de'].includes(m.sourceProduct)&&Math.abs(m.step-.25)<1e-8?' (0,25° Ersatzlauf)':'')+' '+fmt(m.run)),Array.isArray(r?.ifsSources)&&r.ifsSources.length>1?'IFS nach Gültigkeitszeit: '+r.ifsSources.map(m=>fmt(m.run)+' / '+String(m.step).replace('.',',')+'°').join(' · '):'',stage==='active'?(sf?'Radar '+fmt(stormData.observed):'Zellanalyse fehlt'):'',stage==='active'&&sf&&stormData.missingRadarSites?.length?'Radarabdeckung eingeschränkt':'',stage==='active'?mcdSourceText(t):''].filter(Boolean).join(' · ');
 const available=new Set(r?forecastKinds(r,t):[]);if(currentRadarWindow()){if(globalThis.WeatherObservation?.gridField('temp2')?.values.some(v=>v<0))available.add('frost');/* KONRAD cell flags are diagnostic only. They are not admitted active WetterNah warnings. */const rows=showRadar?radarRows():[];if(rows.length){radarWarningArea(rows,markerCandidates());// Neutral rate signals never create an active warning category.
  for(const m of activeRadarGeometry.markers)available.add(m.kind);}}
 if(fogWindow()){if(stage==='active'&&globalThis.WeatherObservation?.fogStations?.().some(r=>fogStationWarningLevel(r.values.visibility)>0&&inGermany([r.lon,r.lat])))available.add('fog');if(stage==='risk'&&currentFogRisk()?.markers.length)available.add('fogpotential');}
 if(filter!=='all'&&!available.has(filter))filter='all';
 const stationFreezing=stationFreezingRows(t);$('#nw-station-freezing-note').hidden=stationFreezing.length===0;
 const rateVisible=currentRadarWindow()&&showRadar&&filter==='all'&&radarRows().length>0&&activeRadarGeometry.hasSignal;$('#nw-rate-legend').hidden=!rateVisible;
 const status=$('#nw-map-status'),hasInputs=!!r||stationFreezing.length>0||currentRadarWindow()&&((showRadar&&radarRows().length>0)||!!globalThis.WeatherObservation?.gridField('temp2'))||fogWindow()&&((globalThis.WeatherObservation?.fogStations?.().length||0)>0||!!currentFogRisk()?.markers.length);
 const noFresh=!hasInputs;
 const lastGenerated=longRiskWindow()?lastWatchGenerated:lastRiskGenerated;
 const lastPacket=lastGenerated?' · '+(longRiskWindow()?'letztes Risikopaket ':'letztes Warnpaket ')+fmt(lastGenerated):'';
 const statusText=noFresh?'Keine aktuellen Warnkartendaten: Datenimport verzögert'+lastPacket+'. Keine Entwarnung.':
  r&&coverage.notice?coverage.notice:
  !r?'Aktuelles Modell-Warnpaket fehlt'+lastPacket+'. Verfügbare Beobachtungen werden separat angezeigt. Keine Entwarnung.':
  available.size===0&&!stationFreezing.length?(rateVisible?'Hohe Radar-Niederschlagsrate ohne bestätigte Warnstufe. Keine Entwarnung.':'Für diese Ansicht liegen keine erkannten Gefahrensignale vor. Das ist keine amtliche Entwarnung.'):'';
 status.hidden=!statusText;status.textContent=statusText;
 const tiles=$('#nw-type-tiles');updateMarkup(tiles,[['all','Alle'],...Object.entries({...TYPES,...RADAR_ONLY}).filter(([k])=>available.has(k))].map(([k,v])=>`<button type="button" data-nw-kind="${k}" aria-pressed="${filter===k}">${k==='all'?'<span class="nw-all-icon">▦</span>':warningIcon(k)}<span>${esc(v)}</span></button>`).join(''));
 const signals=selectedModels(t);
 const detail=$('#nw-detail'),popup=$('#nw-popup');
 if(point){
  popup.hidden=false;
  const district=point&&districtAt(getGeometry(),point),heading=point?`<h3>${district?esc(district.type+' '+district.name):'Gewähltes Gebiet'}</h3>`:'';
  const wasRadarOpen=detail.querySelector('[data-nw-radar-hour]')?.open===true;
  const wasRegionOpen=detail.querySelector('[data-nw-regional-context]')?.open===true;
  const [regionStart,regionEnd]=stageBounds(t),regionText=point&&r?regionalWarningContext(r,getGeometry(),point,signals,stage,t,regionStart,regionEnd,longRiskWindow()):'';
  if(currentRadarWindow()&&point&&showRadar&&globalThis.WeatherRadarNowcast?.requestRollingHour){
   const requested=point.slice();globalThis.WeatherRadarNowcast.requestRollingHour(requested).then(changed=>{if(changed&&currentRadarWindow()&&point&&point[0]===requested[0]&&point[1]===requested[1])render()}).catch(()=>{});
  }
  const sample=currentRadarWindow()&&point&&showRadar?radarSampleAt(radarRows(),point):{rate:NaN,time:NaN},rate=sample.rate;
  const pointPhase=radarPhaseContext(),decision=point&&currentRadarWindow()&&showRadar?radarDecisionAt(sample,radarPhaseCode(pointPhase,point,sample.time),point):{hazards:[],quality:null,rateSignal:null};
  const radar=decision.hazards.filter(h=>filter==='all'||filter===h.kind);
  const rateSignal=filter==='all'?decision.rateSignal:null;
  const rateText=rateSignal&&!decision.quality?'<p data-nw-neutral-rate><b>Hohe Radar-Niederschlagsrate · keine bestätigte Warnstufe</b><br>'+rateSignal.rate.toLocaleString('de-DE',{maximumFractionDigits:2})+' mm/h · '+esc(rateSignal.source||'Radar')+' · '+esc(fmt(rateSignal.time/1000))+'. Keine gesicherte Stundenmenge; mögliche örtliche Gefahr, keine Entwarnung.</p>':'';
  const quality=filter==='all'?decision.quality:null;
  const qualityText=quality?'<p data-nw-radar-quality><b>Radarauffälligkeit – Intensität unsicher</b><br>'+quality.rate.toLocaleString('de-DE',{maximumFractionDigits:2})+' mm/h Roh-Radarrate. Wiederholt isolierte Signale am selben Radarbildpunkt; '+quality.rawMm.toLocaleString('de-DE',{maximumFractionDigits:2})+' l/m² RY gegenüber '+quality.rwMm.toLocaleString('de-DE',{maximumFractionDigits:2})+' l/m² RW im selben abgeschlossenen Stundenfenster ('+esc(displayWarningWindow(quality.matchedStart/1000,quality.matchedEnd/1000))+'). Aus dieser Radarrate kein bestätigter Starkregenbeleg, keine Entwarnung.</p>':'';
  const stationIce=point&&stationFreezing.find(r=>r.lon===point[0]&&r.lat===point[1]);
  const stationIceText=stationIce?`<p data-nw-station-ice-detail><b>Gefrierender Niederschlag am Messort gemeldet</b><br>DWD SYNOP · Messstation ${esc(stationIce.name)} · ${stationIce.values.freezingPrecipitationReportMinutes===10?'im 10-Minuten-Intervall bis ':'Meldung vom '}${fmt(stationIce.time)}. Keine Flächenwarnung; örtliche Straßenvereisung nicht direkt gemessen.</p>`:'';
  const freezingDetail='Ursache: Eisregen / gefrierender Sprühregen (DWD HymecNG); örtliche Straßenvereisung nicht direkt gemessen.';
  const amount=()=>rate.toLocaleString('de-DE',{maximumFractionDigits:2})+' mm/h Wasseräquivalent';
  const combinedIce=radar.some(h=>h.kind==='ice')?radarIceForecastIndex(signals,t):-1;
  const modelText=signals.map((x,i)=>`<article class="nw-warning-card" ${x.outlookId?`data-outlook-id="${esc(x.outlookId)}"`:'' } style="--warning-color:${OWN[(x.displayLevel??modelLevel(x.code))-1]}"><b class="nw-inline-kind">${warningIcon(x.kind,x.displayLevel??modelLevel(x.code))} ${x.daily?'Leichter Dauerfrost':x.durationrainOverview&&!x.minimumDurationProven?'Dauerregen-Signal':hazardTitle(x.kind,x.displayLevel??modelLevel(x.code))} · L${x.displayLevel??modelLevel(x.code)}</b><small>${x.regionalEventPhases?'Zusammenhängendes Ereignis · Warn- und Risikophasen siehe Details':stage==='risk'?'Prognostiziertes Risiko':stage==='upcoming'?'Bevorstehende Warnprognose':'Aktive Modellwarnprognose'}</small><small>${displayWarningWindow(x.start,x.end,(x.durationrainOverview&&x.horizonLimited||(stage==='active'||stage==='upcoming')&&x.end>=(displayRisk(t)?.detailEnd??displayRisk(t)?.periods.at(-1)?.end))?'mindestens ':'')}</small>${x.overviewOnly?'<small>Zeitraum in der Kartenübersicht, vollständige Dauer noch nicht gesichert.</small>':''}<p>${esc(x.summary)}</p>${i===combinedIce?`<p><b>Aktuelle Radarbeobachtung · L2</b><br>${amount()} · ${freezingDetail}</p>`:''}<details class="nw-more"><summary>${stage==='risk'?'Potenzial':'Prognose'} · Details</summary><small>${x.outlookPhases?'Modellpotenzial · Teilphasen separat':x.durationrainOverview?'Modellpotenzial · Warnphasen separat':x.code>=31?'Regionalmodell':x.code>=11?'Mehrere Modellfamilien':'Ein Modell'}${HINT[x.kind]?'<br>'+HINT[x.kind]:''}</small>${x.variableSeverity&&!x.activeSeverityDisplay&&!x.upcomingSeverityDisplay&&!x.durationrainOverview&&!x.outlookPhases&&!x.regionalEventPhases?'<small>Höchste Stufe im angegebenen Zeitraum.</small>':''}${x.snowQuantityDetail?`<p>${esc(x.snowQuantityDetail)}</p>`:''}${x.snowOriginalSummary?`<p>${esc(x.snowOriginalSummary)}</p>`:''}${renderRegionalMapPhases(x)}${renderActiveWarningPhases(x)}${x.overviewOnly?'':renderDurationrainPhases(x)}${renderOutlookRiskPhases(x)}${x.nextRisk?`<p class="nw-next-risk"><b>Danach möglich · keine Warnung</b><br>${displayWarningWindow(x.nextRisk.start,x.nextRisk.end)}<br>${esc(x.nextRisk.summary)}</p>`:''}</details></article>`).join('');
  const radarText=radar.filter(h=>h.kind!=='ice'||combinedIce<0).map(h=>`<p><b>Aktueller Radar-Gefahrenhinweis · ${esc(h.kind==='ice'?hazardTitle('ice',h.level):({...TYPES,...RADAR_ONLY})[h.kind])} · L${h.level}</b><br>${amount()} · ${h.kind==='ice'?freezingDetail:'Momentane Radarrate (auf 1 h hochgerechnet), keine gemessene Stundenmenge.'}</p>`).join('');
  const frostValue=currentRadarWindow()&&point&&(filter==='all'||filter==='frost')?globalThis.WeatherObservation?.gridValue('temp2',point):NaN;const frostText=frostValue<0?'<p><b>Aktueller Luftfrost · L'+frostLevel(frostValue)+' · DWD SYNOP</b><br>'+stormNumber(frostValue,'°C')+' · räumliche Beobachtungsanalyse, keine Prognose.</p>':'';const fog=fogWindow()&&point?fogMapAt(point):null, fogText=fog&&(stage==='active'&&fog.state==='observed'&&(filter==='all'||filter==='fog')||stage==='risk'&&fog.state==='risk'&&(filter==='all'||filter==='fogpotential'))?'<p><b>'+(fog.state==='observed'?'Nebel beobachtet'+(fogStationWarningLevel(fog.visibility)?'':Number.isFinite(fog.visibility)?' · keine lokale Sichtweitenwarnung':' · Warnstufe nicht belegt'):'Nebel möglich · nicht bestätigt')+'</b><br>'+(Number.isFinite(fog.visibility)?'Sicht an Messstation: '+stormNumber(fog.visibility,'m'):'Keine gesicherte Sichtweite')+'</p><details class="nw-more"><summary>Quelle</summary><small>'+esc(fog.source)+'</small></details>':'';const detailPending=point&&r?.overview&&inGermany(point)&&cellsForPoint(r.grid,point)>=0&&(!localDetail||localDetailKey!==detailKey(r,cellsForPoint(r.grid,point)));detail.innerHTML=heading+stationIceText+frostText+fogText+modelText+regionText+radarText+rateText+qualityText+(currentRadarWindow()&&point&&showRadar?radarHourText(point,t,decision.rawQuality):'')+(detailPending?'<p>'+(localDetailError?'Örtliche Warnungsdetails derzeit nicht verfügbar. Keine Entwarnung.':'Örtliche Warnungsdetails werden geladen …')+'</p>':!modelText&&!radarText&&!rateText&&!qualityText&&!frostText&&!fogText&&!stationIceText?emptyLocalWarningText(point&&r&&inGermany(point)&&cellsForPoint(r.grid,point)>=0?localViewEvidence(r.periods,filter==='all'?Object.keys(TYPES):TYPES[filter]?[filter]:[],cellsForPoint(r.grid,point),stage,t,regionStart,regionEnd,longRiskWindow()):null,stage):'');
  if(wasRadarOpen){const pane=detail.querySelector('[data-nw-radar-hour]');if(pane)pane.open=true;}
  if(wasRegionOpen){const pane=detail.querySelector('[data-nw-regional-context]');if(pane)pane.open=true;}
 }else{popup.hidden=true;detail.innerHTML=''}
 try{draw(t,stationFreezing)}catch(e){clearMapMarkup();console.warn('Warnkarte: lokale Grundkarte bleibt sichtbar',e);$('#nw-sources').textContent+=' · Kartenebene konnte nicht dargestellt werden.'}
}
async function fetchData(branch,file,root=ROOT,revalidate=false){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),30000),limit=24*1024*1024;
 // A validated immutable commit cannot change: don't redownload large warning
 // maps and detail tiles every minute. Keep mutable refs explicitly uncached.
 const immutable=root===MOBILE_ROOT&&/^[a-f0-9]{40}$/.test(branch);
 try{const res=await fetch(root+branch+'/'+file+(immutable&&!revalidate?'':'?v='+Math.floor(now()/60)),{signal:c.signal,cache:immutable&&!revalidate?'force-cache':'no-store',credentials:'omit'});if(!res.ok)throw Error('HTTP '+res.status);
 if(!res.body){const bytes=await res.arrayBuffer();if(bytes.byteLength>limit)throw Error('warning packet too large');return JSON.parse(new TextDecoder().decode(bytes))}
 const reader=res.body.getReader(),first=await reader.read();if(first.done)throw Error('empty packet');
 const stream=new ReadableStream({start(ctrl){ctrl.enqueue(first.value)},async pull(ctrl){try{const r=await reader.read();if(r.done)ctrl.close();else ctrl.enqueue(r.value)}catch(e){ctrl.error(e)}},cancel(){return reader.cancel()}});
 const decoded=first.value[0]===31&&first.value[1]===139?stream.pipeThrough(new DecompressionStream('gzip')):stream;
 const input=decoded.getReader(),decoder=new TextDecoder(),chunks=[];let total=0;
 try{while(true){const r=await input.read();if(r.done)break;total+=r.value.byteLength;if(total>limit)throw Error('warning packet too large');chunks.push(decoder.decode(r.value,{stream:true}));}chunks.push(decoder.decode());return JSON.parse(chunks.join(''));}
 finally{await input.cancel().catch(()=>{});}
 }finally{clearTimeout(timer)}
}
let warningPublication=null,warningPublicationAt=0,warningPublicationTask=null,warningAuthorityAt=-Infinity;
const WARNING_REF='refs/heads/mobile-warning-data',WARNING_API_ROOT='https://api.github.com/repos/colinheinz07-spec/Wetter-App-Mobile/';
function validWarningPublication(p,t=now()){
 return p?.schema===1&&/^[a-f0-9]{40}$/.test(p.snapshot)&&Number.isInteger(p.generated)&&fresh(p,5400,t)&&p.generated<=t+300;
}
function acceptWarningPublication(p){
 if(!validWarningPublication(p))throw Error('invalid warning publication');
 if(!warningPublication||p.generated>warningPublication.generated||p.generated===warningPublication.generated&&p.snapshot===warningPublication.snapshot)warningPublication=p;
 return warningPublication;
}
async function readWarningAuthority(t=now()){
 // A mutable raw branch may lag several publication cycles. Resolve the
 // actual public Git ref and read its immutable pointer only as recovery,
 // with a bounded 5-minute budget even when a user presses refresh.
 if(t-warningAuthorityAt<300)return null;
 warningAuthorityAt=t;
 try{const ref=await fetchData('git/ref/heads','mobile-warning-data',WARNING_API_ROOT);
  if(ref?.ref!==WARNING_REF||ref.object?.type!=='commit'||!(/^[a-f0-9]{40}$/.test(ref.object.sha)))return null;
  return acceptWarningPublication(await fetchData(ref.object.sha,'publication.json',MOBILE_ROOT));
 }catch{return null;}
}
async function readWarningPublication(force=false){
 if(warningPublicationTask)return warningPublicationTask;
 const t=now();
 if(!force&&t-warningPublicationAt<60)return validWarningPublication(warningPublication,t)?warningPublication:null;
 warningPublicationAt=t;
 warningPublicationTask=(async()=>{
  let received=null;
  try{received=await fetchData('mobile-warning-data','publication.json',MOBILE_ROOT);acceptWarningPublication(received);}catch{received=null;}
  // Verify a lagging (>8 min) or unavailable pointer against the public
  // commit ref rather than accepting a stale mutable response indefinitely.
  if(!received||!validWarningPublication(warningPublication)||now()-warningPublication.generated>480)await readWarningAuthority();
  // A transient transport failure does not invalidate known immutable bytes.
  // Honor the original 90-minute freshness gate; never invent a timestamp.
  return validWarningPublication(warningPublication)?warningPublication:null;
 })().finally(()=>warningPublicationTask=null);
 return warningPublicationTask;
}
async function fetchPinnedWarning(p,file){
 let d=await fetchData(p.snapshot,file,MOBILE_ROOT);
 // If an intermediary returned inconsistent cached bytes, verify once
 // without the immutable cache. Never mix overlay and detail generations.
 if(d.generated!==p.generated)d=await fetchData(p.snapshot,file,MOBILE_ROOT,true);
 if(d.generated!==p.generated)throw Error('warning snapshot generation mismatch');
 return {...d,snapshot:p.snapshot};
}
async function fetchMobileWarning(file,force=false){
 const p=await readWarningPublication(force);
 if(p){try{return await fetchPinnedWarning(p,file);}catch(e){if(!force){const newer=await readWarningPublication(true);if(newer&&newer.snapshot!==p.snapshot)return fetchPinnedWarning(newer,file);}throw e;}}
 return fetchData('mobile-warning-data',file,MOBILE_ROOT);
}
let watchRequest=null,lastWatchCheck=0;
function decodeRisk(d){
 const size=d.grid.nx*d.grid.ny;
 if(packedShape(d.terrain,2,size))try{d.terrainRaw=unpackRisk(d.terrain,size,2)}catch{}
 const missing=new Uint8Array(size);missing.fill(255);
 const lazy=(obj,k,packet)=>Object.defineProperty(obj,k,{enumerable:true,configurable:true,get(){try{return packet?unpackRisk(packet,size):missing}catch{return missing}}});
 for(const p of d.periods){
  p.decoded={};p.metricValues={};p.metricPackets={};
  for(const k in TYPES)lazy(p.decoded,k,p.layers[k]);
  for(const k of [...Object.keys(METRICS),'iceCause','iceAmount','iceHours','iceGround','icePrecip','icePrecipHours','freezingGround','freezingUpper','iceFreezingUpper',...FREEZING_ALT_FIELDS,...ICE_FREEZING_ALT_FIELDS,'stormhour','snowMin','snowMax','rainHour','rainStau','frostMax','durationrainBasis','durationrainBasisHours',...SNOW_PROVENANCE,...RAIN_PROVENANCE,'durationrainAmbiguous',...SHORT_BASIS_FIELDS])if(packedShape(p.metrics?.[k],2,size))p.metricPackets[k]=p.metrics[k];
  if(p.warningVersion===3&&p.timing){p.timingDecoded={};for(const k of ['snowStart','snowEnd','frostStart','frostEnd','frostDaily'])if(packedShape(p.timing[k],1,size))lazy(p.timingDecoded,k,p.timing[k]);}
  p.hourlyDecoded={};for(const k of ['frost','snow','rain','durationrain','wind','freezing','ice']){
   const rows=p.hourly?.[k];if(!Array.isArray(rows)||rows.length!==3||!rows.every(r=>packedShape(r.code,1,size)&&(d.overview||packedShape(r.value,2,size)&&(k!=='snow'||packedShape(r.lo,2,size)&&packedShape(r.hi,2,size)))))continue;
   p.hourlyDecoded[k]=rows.map(r=>{const a={valuePacket:r.value,...(k==='rain'?Object.fromEntries(SHORT_BASIS_FIELDS.slice(0,2).filter(k=>packedShape(r[k],2,size)).map(k=>[k+'Packet',r[k]])):{}),...(k==='snow'?{loPacket:r.lo,hiPacket:r.hi,...Object.fromEntries([...SNOW_PROVENANCE,...SNOW_TIMING_PROVENANCE].filter(k=>packedShape(r[k],2,size)).map(k=>[k+'Packet',r[k]]))}:{}),...(['ice','freezing'].includes(k)?Object.fromEntries(['iceGround','icePrecip','icePrecipHours','freezingUpper',...(FREEZING_ALT_FIELDS.every(key=>packedShape(r[key],2,size))?FREEZING_ALT_FIELDS:[])].filter(k=>packedShape(r[k],2,size)).map(k=>[k+'Packet',r[k]])):{}),...(k==='ice'&&packedShape(r.iceAmount,2,size)&&packedShape(r.iceHours,2,size)?{iceAmountPacket:r.iceAmount,iceHoursPacket:r.iceHours}:{}),...(k==='durationrain'&&packedShape(r.durationrainBasis,2,size)&&packedShape(r.durationrainBasisHours,2,size)?{durationrainBasisPacket:r.durationrainBasis,durationrainBasisHoursPacket:r.durationrainBasisHours,durationrainAmbiguousPacket:r.durationrainAmbiguous,...Object.fromEntries(RAIN_PROVENANCE.filter(k=>packedShape(r[k],2,size)).map(k=>[k+'Packet',r[k]]))}:{})};lazy(a,'code',r.code);return a});
  }
  if(p.frostThresholdVersion!==2){const a=p.decoded.frost.slice();let metric=null;try{metric=unpackRisk(p.metricPackets.frost,size,2)}catch{}for(let i=0;i<a.length;i++)a[i]=legacyFrostCode(a[i],metric&&metric[i]!==-32768?metric[i]/10:NaN);Object.defineProperty(p.decoded,'frost',{value:a,enumerable:true});}
 }
}
function requireFreshWarningPacket(d,watch=false,t=now()){
 if(!validRisk(d)||(watch&&d.grid.step!==.04)||!Number.isFinite(d.generated)||d.generated<=0||d.generated>t+300)throw Error('invalid warning packet');
 // Keep metadata only. Expired warnings never reach the decoder or UI layers.
 if(watch)lastWatchGenerated=Math.max(lastWatchGenerated,d.generated);
 else lastRiskGenerated=Math.max(lastRiskGenerated,d.generated);
 if(!fresh(d,5400,t))throw Error('stale warning packet');
 return d;
}
async function refreshWatch(force=false){
 if(watchRequest)return watchRequest;if(!force&&now()-lastWatchCheck<300)return;
 lastWatchCheck=now();
 watchRequest=fetchMobileWarning('national-watches.json.gz',force).then(d=>{
  requireFreshWarningPacket(d,true);
  if(!force&&typeof MutationObserver==='function'&&!page.classList.contains('active'))return;if(watchRisk&&watchRisk.generated>=d.generated){errorWatch=false;return}
  decodeRisk(d);
  watchRisk=d;areaCache.clear();errorWatch=false;
 }).catch(()=>{errorWatch=true}).finally(()=>{watchRequest=null;if(longRiskWindow()&&(force||page.classList.contains('active')||typeof MutationObserver==='undefined'))render()});return watchRequest;
}
function refreshMcd(force=false){
 if((!stormPageActive()&&stage!=='active')||mcdRequest||now()-mcdChecked<300)return;
 mcdChecked=now();
 // Separate optional diagnostics request in the same central refresh cadence;
 // never joins/waits on core warning promises or refreshes on map taps.
 mcdRequest=fetchData('storm-tracks-data','mesocyclones.json',MOBILE_ROOT).then(d=>{
  if(!validMcdPacket(d)||mcdData&&d.check.checkedAt<mcdData.check.checkedAt)throw Error('invalid/late MCD diagnostic');
  if(mcdData?.snapshot&&d.snapshot&&d.snapshot.observed<mcdData.snapshot.observed)throw Error('older MCD observation');
  mcdData=d;mcdError=false;
 }).catch(()=>{mcdError=true}).finally(()=>{mcdRequest=null;if(warningOrStormActive())render()});
}
async function refresh(force=false){render();refreshMcd(force);if(request)return request;if(!force&&now()-last<60)return;last=now();const forecast=async()=>{if(!force&&riskData(now())&&now()-lastRiskCheck<300)return;lastRiskCheck=now();let d;try{d=requireFreshWarningPacket(await fetchMobileWarning('national-risks.json.gz',force))}catch{d=requireFreshWarningPacket(await fetchData('national-risks-data','national-risks.json.gz'))}
 if(!force&&typeof MutationObserver==='function'&&!warningOrStormActive())return;errorR=false;
 // Caches for the rolling branches and fallback are independent. Treat a
 // newer generation as authoritative; use resolution only to break a tie.
 if(!risk||d.generated>risk.generated||(d.generated===risk.generated&&d.grid.step<risk.grid.step)){decodeRisk(d);risk=d;areaCache.clear()}};request=Promise.allSettled([Promise.resolve(globalThis.WEATHER_APP_CONTEXT?.refreshRadar?.()),fetchData('storm-tracks-data','storm-tracks.json',MOBILE_ROOT).then(d=>{if(!stormFresh(d))throw Error('stale storm tracking');if(!stormData||d.observed>=stormData.observed)stormData=d;errorStorm=false;if(force||warningOrStormActive())render()}).catch(()=>{errorStorm=true}),forecast().catch(()=>{errorR=true})]).finally(()=>{request=null;if(force||warningOrStormActive())render()});return request}
host.querySelectorAll('[data-nw-stage]').forEach(b=>b.addEventListener('click',()=>{clearSelection();stage=b.dataset.nwStage;filter='all';windowId='all';$('#nw-time').value='all';return refresh()}));$('#nw-type-tiles').addEventListener('click',e=>{const b=e.target.closest?.('[data-nw-kind]');if(b){clearSelection();filter=b.dataset.nwKind;render()}});$('#nw-time').addEventListener('change',e=>{clearSelection();windowId=e.target.value;render();if(longRiskWindow())return refreshWatch()});$('#nw-refresh').addEventListener('click',()=>{localDetailError=false;return longRiskWindow()?Promise.all([refresh(true),refreshWatch(true)]):refresh(true)});$('#nw-close').addEventListener('click',()=>{clearSelection();render()});
$('#nw-my-location').addEventListener('click',()=>{try{const place=globalThis.WEATHER_APP_CONTEXT?.getLocation?.(),p=place?[place.lon,place.lat]:null;if(p){point=p;showDetails()}}catch{}});
$('#nw-radar').addEventListener('change',e=>{showRadar=e.target.checked;if(showRadar)Promise.resolve(globalThis.WEATHER_APP_CONTEXT?.refreshRadar?.()).then(render);render()});
const page=document.getElementById('page-warnings'),stormPage=document.getElementById('page-storm'),stormHost=document.getElementById('storm-tracking');
function warningPageActive(){return page.classList.contains('active')}
function stormPageActive(){return !!stormPage?.classList.contains('active')}
function warningOrStormActive(){return warningPageActive()||stormPageActive()}

let trackingPoint=null,trackingViewport=mapView(),trackingDrag=null,trackingGesture=null,trackingSuppressClick=0;
function trackingNode(s){return stormHost?.querySelector(s)}
function resetTrackingSelection(){
 selectedStorm=null;trackingPoint=null;trackingViewport=mapView();trackingDrag=null;trackingGesture=null;
 for(const id of ['#st-canvas','#st-cell-list','#st-detail']){const node=trackingNode(id);if(node)updateMarkup(node,'');}
}
function trackingPosition(c){
 const district=districtAt(getGeometry(),c.point);
 return (district?district.name+' · ':'')+c.point[1].toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+'° N / '+c.point[0].toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+'° O';
}
function applyTrackingViewport(){
 const surface=trackingNode('#st-canvas');if(!surface)return;
 const v=trackingViewport;
 surface.setAttribute('viewBox',[v.x,v.y,v.w,v.h].join(' '));
 surface.querySelectorAll('.nw-zoom-stable').forEach(g=>g.setAttribute('transform','scale('+1/v.zoom+')'));
 surface.style?.setProperty('touch-action',v.zoom>1?'none':'pan-y');
 const base=trackingNode('.nw-map-base'),r=surface.getBoundingClientRect?.();
 if(r?.width&&r?.height&&base?.style){const k=Math.min(r.width/MAP_W,r.height/MAP_H)*v.zoom;base.style.transform='translate('+((MAP_W/2-v.cx)*k)+'px,'+((MAP_H/2-v.cy)*k)+'px) scale('+v.zoom+')';}
 trackingNode('#st-zoom-plus').disabled=v.zoom>=MAX_ZOOM;trackingNode('#st-zoom-minus').disabled=v.zoom<=1;trackingNode('#st-zoom-reset').disabled=v.zoom<=1;
 trackingNode('#st-zoom-level').textContent=Number(v.zoom.toFixed(1))+'×';
}
function renderStormTracking(){
 const surface=trackingNode('#st-canvas');if(!surface)return;
 const t=now(),freshTracking=stormFresh(stormData,t),cells=trackingCells(t);
 let selected=cells.find(c=>c.id===selectedStorm);
 if(!selected)selectedStorm=null;
 const hits=trackingPoint?cells.map(c=>({c,hit:stormHit(c,trackingPoint,t)})).filter(x=>x.hit):[];
 trackingNode('#st-status').textContent=(!freshTracking?'Aktuelle Zellbeobachtungen fehlen. '+(stormData?'Letzter verfügbarer Scan: '+fmt(stormData.observed)+'. ':'')+'Keine Entwarnung.':(errorStorm?'Abruf eingeschränkt · letzter verfügbarer Scan ': 'Beobachtung ')+fmt(stormData.observed)+' · '+cells.length+' erkannte Radar-Zellen im Kartengebiet'+(stormData.missingRadarSites?.length?' · Radarabdeckung eingeschränkt':'')+'. '+(cells.length?'Zugbahnen sind Prognosen.':'Keine erkannten Zellen; das ist keine Entwarnung.'));
 trackingNode('#st-source').textContent='DWD KONRAD3D · Zellprodukt'+(freshTracking?' · '+(stormData.radarSites??'–')+' Radarstandorte':'')+' · '+mcdSourceText(t);
 // The tracking page draws only measured cell footprints, predicted paths and their uncertainty.
 // No warning levels, warning area geometry or warning category controls are exposed here.
 let markup=cells.map(c=>stormMarkup(c,t)).join('');
 if(trackingPoint){const [x,y]=project(...trackingPoint).map(rounded);markup+='<g transform="translate('+x+' '+y+')"><g class="nw-zoom-stable"><circle r="7" fill="#fff" stroke="#1b374a" stroke-width="2"/></g></g>'}
 if(updateMarkup(surface,markup))applyTrackingViewport();
 const list=trackingNode('#st-cell-list');
 updateMarkup(list,cells.map(c=>'<button type="button" class="nw-storm-row nw-kind" data-st-cell="'+esc(c.id)+'" aria-pressed="'+(c===selected)+'" style="--storm-color:'+stormColor(c)+'"><span><b>'+esc(stormTitle(c))+'</b><small>'+esc(trackingPosition(c))+'</small><small>'+esc(stormDirection(c))+' · '+esc(stormNumber(c.speedKmh,'km/h'))+'</small></span><span aria-hidden="true">›</span></button>').join(''));
 const detail=trackingNode('#st-detail');
 const opened=Array.from(detail.querySelectorAll('details[open]')).map(q=>q.querySelector('summary')?.textContent);
 const title=trackingPoint?'<h3>Gewählter Kartenpunkt · '+esc(trackingPoint[1].toFixed(2))+'° N / '+esc(trackingPoint[0].toFixed(2))+'° O</h3>':'';
 let text=selected?'<p class="nw-note">Zellzentrum: '+esc(trackingPosition(selected))+'</p>'+stormDetail(selected,t,hits.find(h=>h.c===selected)?.hit):'';
 text+=hits.filter(h=>h.c!==selected).map(h=>stormDetail(h.c,t,h.hit)).join('');
 if(!text&&trackingPoint)text='<p class="nw-note">'+(freshTracking?'Kein zuletzt beobachteter oder prognostizierter Zellbereich an diesem Punkt.':'Zellbezug derzeit nicht prüfbar.')+' Keine Entwarnung.</p>';
 if(!text&&!trackingPoint&&cells.length)text='<p class="nw-note">Wähle eine Zelle auf der Karte oder in der Liste, um Zugbahn und Details zu öffnen.</p>';
 if(updateMarkup(detail,title+text))for(const d of detail.querySelectorAll('details'))if(opened.includes(d.querySelector('summary')?.textContent))d.open=true;
}
function setupStormTracking(){
 if(!stormHost)return;
 stormHost.innerHTML='<div class="nw-head"><div><h2>Radar-Zellverfolgung</h2><p class="nw-note">Beobachtete Zellen und mögliche Zugbahnen, keine Wetterwarnkarte.</p></div><button type="button" id="st-refresh" aria-label="Zellanalyse aktualisieren">↻</button></div><p class="nw-note" id="st-status" role="status">Zellanalyse wird geladen …</p><div class="nw-map"><img class="nw-map-base" src="assets/national-map.svg" alt="Deutschland mit Bundeslandgrenzen"><svg xmlns="http://www.w3.org/2000/svg" id="st-canvas" viewBox="0 0 '+MAP_W+' '+MAP_H+'" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Radar-Zellen und mögliche Zugbahnen, Zelle zur Auswahl antippen"></svg><div class="nw-zoom-controls" aria-label="Kartenzoom"><button type="button" id="st-zoom-plus" aria-label="Hineinzoomen">+</button><button type="button" id="st-zoom-minus" aria-label="Herauszoomen">−</button><button type="button" id="st-zoom-reset" aria-label="Deutschlandübersicht">⌂</button></div><span class="nw-zoom-level" id="st-zoom-level">1×</span></div><div class="nw-legend"><span><i style="background:#8742bb"></i>Blitzsignal · Gewitterzelle</span><span><i style="background:#277ca7"></i>Andere Radar-Zelle</span><span><i class="st-forecast-legend"></i>Prognose-Zugbahn und Unsicherheitskorridor</span></div><button type="button" class="nw-location" id="st-my-location">◎ Zellbezug an meinem Ort</button><div id="st-cell-list" aria-label="Erkannte Zellen"></div><section id="st-detail" aria-live="polite"></section><details class="nw-more"><summary>Quellen und Hinweise</summary><p id="st-source"></p><p>KONRAD3D-Zugbahnen sind extrapolierte Radarprognosen bis 60 Minuten nach der Erfassung. Sie sind keine Genauigkeits- oder Gefahrengarantie. Reale WetterNah-Warnungen bleiben auf der Warnkarte und sind nicht amtlich.</p></details>';
 const surface=trackingNode('#st-canvas');
 const pickCell=id=>{if(!trackingCells(now()).some(c=>c.id===id))return;selectedStorm=id;trackingPoint=null;renderStormTracking();};
 trackingNode('#st-cell-list').addEventListener('click',e=>{const cell=e.target?.closest?.('[data-st-cell]');if(cell)pickCell(cell.dataset.stCell)});
 const choosePoint=(point)=>{trackingPoint=point;selectedStorm=null;renderStormTracking()};
 surface.addEventListener('click',e=>{if(Date.now()<trackingSuppressClick)return;const cell=e.target?.closest?.('[data-storm-id]');if(cell){pickCell(cell.dataset.stormId);return}const r=surface.getBoundingClientRect();if(r.width&&r.height)choosePoint(mapPoint(trackingViewport,e.clientX-r.left,e.clientY-r.top,r.width,r.height))});
 surface.addEventListener('keydown',e=>{const cell=e.target?.closest?.('[data-storm-id]');if(cell&&['Enter',' '].includes(e.key)){e.preventDefault();pickCell(cell.dataset.stormId)}});
 trackingNode('#st-my-location').addEventListener('click',()=>{const p=globalThis.WEATHER_APP_CONTEXT?.getLocation?.();if(p&&Number.isFinite(p.lon)&&Number.isFinite(p.lat))choosePoint([p.lon,p.lat]);});
 trackingNode('#st-refresh').addEventListener('click',()=>refresh(true));
 const zoom=factor=>{const r=surface.getBoundingClientRect();if(!r.width||!r.height)return;const c=trackingCells(now()).find(v=>v.id===selectedStorm),anchor=c?project(...c.point):[trackingViewport.cx,trackingViewport.cy];trackingViewport=mapView(trackingViewport.zoom*factor,...anchor);applyTrackingViewport()};
 trackingNode('#st-zoom-plus').addEventListener('click',()=>zoom(1.6));trackingNode('#st-zoom-minus').addEventListener('click',()=>zoom(1/1.6));trackingNode('#st-zoom-reset').addEventListener('click',()=>{trackingViewport=mapView();applyTrackingViewport()});
 surface.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||trackingViewport.zoom<=1||e.button!==0)return;trackingDrag={id:e.pointerId,x:e.clientX,y:e.clientY,start:trackingViewport,moved:false}});
 surface.addEventListener('pointermove',e=>{if(trackingDrag?.id!==e.pointerId)return;const dx=e.clientX-trackingDrag.x,dy=e.clientY-trackingDrag.y;if(!trackingDrag.moved&&Math.hypot(dx,dy)<5)return;if(!trackingDrag.moved)surface.setPointerCapture?.(e.pointerId);trackingDrag.moved=true;const r=surface.getBoundingClientRect();if(r.width&&r.height){trackingViewport=panMap(trackingDrag.start,dx,dy,r.width,r.height);applyTrackingViewport()}});
 const end=e=>{if(trackingDrag?.id!==e.pointerId)return;if(trackingDrag.moved)trackingSuppressClick=Date.now()+250;trackingDrag=null};
 surface.addEventListener('pointerup',end);surface.addEventListener('pointercancel',end);
 // Native touch scrolling remains possible at overview zoom. At larger zoom,
 // pinch or one-finger pan changes only this tracking map's independent view.
 const touchStart=e=>{const r=surface.getBoundingClientRect();if(!r.width||!r.height)return;if(e.touches.length>=2){trackingGesture={kind:'pinch',start:trackingViewport,...pinchPoint(e.touches,r),moved:true};trackingSuppressClick=Date.now()+450;if(e.cancelable)e.preventDefault()}else if(e.touches.length===1&&trackingViewport.zoom>1){trackingGesture={kind:'pan',start:trackingViewport,p:localPoint(e.touches[0].clientX,e.touches[0].clientY,r),moved:false}}else trackingGesture=null;};
 const touchMove=e=>{const r=surface.getBoundingClientRect();if(!r.width||!r.height)return;if(e.touches.length>=2){if(trackingGesture?.kind!=='pinch')touchStart(e);if(trackingGesture?.kind!=='pinch')return;const q=pinchPoint(e.touches,r);if(e.cancelable)e.preventDefault();trackingViewport=zoomMap(trackingGesture.start,trackingGesture.start.zoom*q.distance/trackingGesture.distance,trackingGesture.mid,q.mid,r.width,r.height);applyTrackingViewport();trackingSuppressClick=Date.now()+450;return;}if(trackingGesture?.kind==='pan'&&e.touches.length===1){const q=localPoint(e.touches[0].clientX,e.touches[0].clientY,r),dx=q[0]-trackingGesture.p[0],dy=q[1]-trackingGesture.p[1];if(!trackingGesture.moved&&Math.hypot(dx,dy)<5)return;trackingGesture.moved=true;if(e.cancelable)e.preventDefault();trackingViewport=panMap(trackingGesture.start,dx,dy,r.width,r.height);applyTrackingViewport();trackingSuppressClick=Date.now()+450;}};
 const touchEnd=e=>{if(trackingGesture?.moved)trackingSuppressClick=Date.now()+450;trackingGesture=null;if(e.touches.length)touchStart(e);};
 surface.addEventListener('touchstart',touchStart,{passive:false});surface.addEventListener('touchmove',touchMove,{passive:false});surface.addEventListener('touchend',touchEnd);surface.addEventListener('touchcancel',()=>{trackingGesture=null;trackingSuppressClick=Date.now()+450});

 if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(stormPageActive())applyTrackingViewport()}).observe(surface);
}
setupStormTracking();

let homeTile=null,homeTileKey='',homeTileRequest=null,homeTileChecked=0,liveRenderTimer=null;
function homePointKey(p){return p&&p.every(Number.isFinite)?p.map(x=>x.toFixed(5)).join(','):''}
function pointTileKey(p){const x=Math.round((p[0]-5.5)/.02),y=Math.round((p[1]-47)/.02);return x>=0&&x<481&&y>=0&&y<411?[Math.floor(x/64),Math.floor(y/64)].join('-'):''}
const pointHeightQualifierCache=new WeakMap();
function cachedPointHeightQualifier(d,e,n,state,actualHeight){
 if(!d.terrainRaw)return '';let cache=pointHeightQualifierCache.get(d);if(!cache){cache=new Map();pointHeightQualifierCache.set(d,cache)}
 const key=[n,e.kind,e.start,e.end,e.code,state,Number.isFinite(actualHeight)?actualHeight:''].join('/');
 if(!cache.has(key)){cache.set(key,heightQualifier(d,e,n,state,actualHeight));while(cache.size>64)cache.delete(cache.keys().next().value)}return cache.get(key);
}
function durationRainEventWitness(e,provenance){
 // This is the model's entire meteorological event, which can extend beyond
 // the admitted warning or risk phase. Never sum rolling thresholds or
 // silently use the source event duration as the concrete warning duration.
 const b=e?.stats?.rainBasis,s=b?.source;
 if(e?.kind!=='durationrain'||!s||typeof s.model!=='string'||typeof s.sourceProduct!=='string'||!Number.isFinite(s.run)||!Number.isFinite(s.step)||s.step<=0||!Number.isFinite(b.eventAmount)||!Number.isFinite(b.amount)||b.eventAmount<b.amount-.1||b.amount<=0||!Number.isFinite(b.eventStart)||!Number.isFinite(b.eventEnd)||b.eventEnd-b.eventStart<43200||!Number.isFinite(b.start)||!Number.isFinite(b.end)||b.start<b.eventStart||b.end>b.eventEnd||b.end-b.start!==b.hours*3600||![12,24,48,72].includes(b.hours)||b.level!==modelLevel(e.code)||b.eventStart>e.start||b.eventEnd<e.end||!provenance?.sourceSnapshot||!Number.isFinite(provenance.sourceGeneration))return null;
 if(!provenance.sourceModels?.some(q=>q.model===s.model&&q.run===s.run&&q.sourceProduct===s.sourceProduct&&Math.abs(q.step-s.step)<1e-8))return null;
 return {start:b.eventStart*1000,end:b.eventEnd*1000,amount:b.eventAmount,upperBound:b.ambiguous===true,source:s,sourceGeneration:provenance.sourceGeneration,sourceSnapshot:provenance.sourceSnapshot,basis:{start:b.start*1000,end:b.end*1000,amount:b.amount,level:b.level}};
}

function regionalPointQuantities(e,state){
 const q=e.stats,kind=e.kind;
 if(!q||!Number.isFinite(q.count)||q.count<=0||q.known!==q.count)return [];
 const base={start:e.start*1000,end:e.end*1000,complete:true,state:state==='risk'?'risk':'forecast',source:{product:'Regionale Warnanalyse'},level:modelLevel(e.code)};
 if(kind==='wind'&&Number.isFinite(q.hi)&&q.hi>=0)return [{...base,label:'Erwartetes Böenmaximum',unit:'km/h',range:[q.hi,q.hi]}];
 if((kind==='frost'||kind==='heat')&&Number.isFinite(q.lo)&&Number.isFinite(q.hi)&&q.hi>=q.lo)return [{...base,label:'Erwartete Temperaturspanne',unit:'°C',range:[q.lo,q.hi]}];
 if(kind==='fog'&&Number.isFinite(q.lo)&&Number.isFinite(q.hi)&&q.lo>0&&q.hi>=q.lo)return [{...base,label:'Modellierte Sichtweite (auf 100 m gerundet)',unit:'m',range:[q.lo*1000,q.hi*1000]}];
 return [];
}
// Only already admitted regional risks within a connected model event
// that also has a concrete warning. These are card context, not new warnings;
// the legacy point-warning array and badge/push inputs remain unchanged.
function regionalEventRiskEvidence(periods,grid,n,t,provenance,admitted){
 if(!/^[a-f0-9]{40}$/.test(provenance?.sourceSnapshot||'')||!Array.isArray(admitted))return [];
 const kinds=[...new Set(admitted.filter(w=>w.state==='forecast'&&w.sourceSnapshot===provenance.sourceSnapshot&&w.kind!=='durationrain').map(w=>w.kind))];
 return kinds.flatMap(kind=>{
  // Reuse the already computed concrete point list. This avoids running
  // each point/event calculation twice and keeps the original list intact.
  const concrete=admitted.filter(w=>w.kind===kind&&w.state==='forecast'&&w.sourceSnapshot===provenance.sourceSnapshot).map(w=>({start:w.start/1000,end:w.end/1000,phaseStage:'warning'}));
  const risks=groupWarnings(periods,grid,kind,n,'risk',t,false,true).map(e=>({...e,phaseStage:'risk'}));
  const all=[...concrete,...risks].sort((a,b)=>a.start-b.start||a.end-b.end);
  const groups=[];for(const e of all){const last=groups.at(-1);if(last&&last.end===e.start){last.end=e.end;last.phases.push(e);}else groups.push({start:e.start,end:e.end,phases:[e]});}
  return groups.filter(g=>g.phases.some(e=>e.phaseStage!=='risk')).flatMap(g=>g.phases.filter(e=>e.phaseStage==='risk').map(e=>({kind,type:TYPES[kind],level:modelLevel(e.code),start:e.start*1000,end:e.end*1000,peakStart:e.start*1000,peakEnd:e.end*1000,value:NaN,unit:'',period:(e.end-e.start)/3600,models:['Regionale Warnanalyse'],note:e.summary,state:'risk',range:null,exceptionalCandidate:false,...provenance,regionalEventContext:true,...(kind==='snow'?{snowSourceBasis:e.stats.snowBasis??null,snowSourceModels:provenance.sourceModels}:{}),severityPhases:e.severityPhases.map(p=>({start:p.start*1000,end:p.end*1000,level:p.level})),...(kind==='storm'?{stormComponents:e.components,quantities:e.quantities}:{quantities:regionalPointQuantities(e,'risk')})})));
 });
}
function pointWarnings(p,at=Date.now(),actualHeight=NaN){
 const t=Math.floor(at/1000),d=homeTile;if(!d||homeTileKey!==pointTileKey(p)||!fresh(d,5400,t))return null;const n=cellsForPoint(d.grid,p);if(n<0)return null;
 const provenance={eventSource:'regional-model',sourceGeneration:d.generated,sourceSnapshot:typeof d.snapshot==='string'&&/^[a-f0-9]{40}$/.test(d.snapshot)?d.snapshot:null,sourceGrid:{...d.grid},sourceCell:n,sourcePoint:[...p],sourceModels:Array.isArray(d.models)?d.models.map(m=>({...m})):[]};
 const out=[];for(const [kind,type] of Object.entries(TYPES))for(const state of ['active','upcoming'])for(const e of groupWarnings(d.periods,d.grid,kind,n,state,t,false,true)){
  const h=cachedPointHeightQualifier(d,e,n,state,actualHeight),summary=h?eventSummary(kind,e.stats,state,modelLevel(e.code),h,e.modern,e.daily)+' (Höhenbezug aus Modellterrain.)':e.summary;
  out.push({kind,type,level:modelLevel(e.code),start:e.start*1000,end:e.end*1000,peakStart:e.start*1000,peakEnd:e.end*1000,value:NaN,unit:'',period:(e.end-e.start)/3600,models:['Regionale Warnanalyse'],note:summary,state:'forecast',range:null,exceptionalCandidate:false,...provenance,...(kind==='durationrain'?{rainSourceEvent:durationRainEventWitness(e,provenance)}:{}),...(kind==='snow'?{snowSourceBasis:e.stats.snowBasis??null,snowSourceModels:provenance.sourceModels}:{}),...(e.severityPhases?{severityPhases:e.severityPhases.map(p=>({start:p.start*1000,end:p.end*1000,level:p.level}))}:{}),...(e.kind==='storm'?{stormComponents:e.components,quantities:e.quantities}:{quantities:regionalPointQuantities(e,state)})});
 }
 // The local overview must consume the same authoritative Dauerregen risks
 // as the map. Retain the meteorological episode and its individual risk
 // intervals, but do not promote any risk interval to a forecast warning.
 for(const e of groupWarnings(d.periods,d.grid,'durationrain',n,'risk',t,false)){
  const riskIntervals=(e.riskIntervals||[]).filter(p=>p.end>t).map(p=>({start:p.start*1000,end:p.end*1000,level:p.level}));
  if(!riskIntervals.length)continue;
  out.push({kind:'durationrain',type:TYPES.durationrain,level:modelLevel(e.code),start:e.start*1000,end:e.end*1000,peakStart:e.start*1000,peakEnd:e.end*1000,value:NaN,unit:'',period:(e.end-e.start)/3600,models:['Regionale Warnanalyse'],note:e.summary,state:'risk',range:null,exceptionalCandidate:false,regionalEpisode:true,minimumDurationProven:e.minimumDurationProven,riskIntervals,...provenance,rainSourceEvent:durationRainEventWitness(e,provenance)});
 }
 const eventRisk=regionalEventRiskEvidence(d.periods,d.grid,n,t,provenance,out);
 Object.defineProperty(out,'eventRiskPhases',{value:eventRisk,enumerable:false});
 // A source-bound snowfall proof is also useful to ordinary forecasts
 // below warning criteria. This is source provenance only, never an alert.
 const forecastSources=provenance.sourceModels.filter(m=>m.model==='ICON-D2'&&m.sourceProduct==='icon-d2-de'&&/^[a-f0-9]{64}$/.test(m.snowLedgerSource?.sourceMapManifestSha256||''));
 if(forecastSources.length&&provenance.sourceSnapshot)Object.defineProperty(out,'forecastSnowProvenance',{value:{...provenance,sourceModels:forecastSources},enumerable:false});
 return out;
}
async function refreshPoint(p){
 if(!p||!p.every(Number.isFinite))return;const key=pointTileKey(p);if(!key)return;
 const t=now();if(key===homeTileKey&&(homeTileRequest||t-homeTileChecked<300))return homeTileRequest;
 homeTileKey=key;homeTileChecked=t;const [x,y]=key.split('-').map(Number);
 const task=fetchMobileWarning('details/risk-'+key+'.json.gz').then(d=>{
  const g=d?.grid;if(homeTileKey!==key||!fresh(d,5400)||d.mode!=='risk'||!g||g.step!==.02||Math.abs(g.west-(5.5+x*64*.02))>1e-7||Math.abs(g.south-(47+y*64*.02))>1e-7||g.nx!==Math.min(64,481-x*64)||g.ny!==Math.min(64,411-y*64)||!Array.isArray(d.periods)||d.periods.length>17||!d.periods.every(p=>Number.isFinite(p.start)&&p.end-p.start===10800&&Object.keys(TYPES).every(k=>OPTIONAL.includes(k)&&p.layers?.[k]===undefined||packedShape(p.layers?.[k],1,g.nx*g.ny))))throw Error('invalid point warning tile');
  if(fresh(homeTile,5400)&&homeTile.generated>=d.generated&&homeTile.grid?.west===g.west&&homeTile.grid?.south===g.south)return;decodeRisk(d);homeTile=d;globalThis.WEATHER_APP_CONTEXT?.refreshHomeWarnings?.();
 }).catch(()=>{if(homeTileKey===key&&!fresh(homeTile,5400))homeTile=null;}).finally(()=>{if(homeTileRequest===task)homeTileRequest=null;});homeTileRequest=task;return task;
}
globalThis.WeatherWarningSystem=Object.freeze({pointWarnings,refreshPoint,hazardTitle,localHazardTitle,regionalWindEventSummary,liveChanged(){if(liveRenderTimer!==null||!warningOrStormActive()||document.hidden)return;liveRenderTimer=setTimeout(()=>{liveRenderTimer=null;render()},100);}});
render();if(typeof MutationObserver==='function'){const observer=new MutationObserver(()=>{if(!warningPageActive()){clearSelection();clearMapMarkup();globalThis.WeatherWarningTerrain?.release?.();}if(!stormPageActive())resetTrackingSelection();if(warningOrStormActive())refresh();else{areaCache.clear();clearPackets();localDetail=null;localDetailKey='';localDetailTask=null;localDetailError=false;risk=null;watchRisk=null;radarCache={key:'',rows:[]};phaseCache=null;activeRadarGeometry={key:'',path:'',markers:[]};frostCache=null;fogCache=null;lastRiskCheck=0;lastWatchCheck=0;last=0;}});observer.observe(page,{attributes:true,attributeFilter:['class']});if(stormPage)observer.observe(stormPage,{attributes:true,attributeFilter:['class']});}setInterval(()=>{if(!document.hidden&&warningOrStormActive()){refresh();if(warningPageActive()&&longRiskWindow())refreshWatch()}},60000);if(warningOrStormActive())refresh();
})();

