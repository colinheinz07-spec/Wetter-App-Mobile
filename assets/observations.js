/* Observation-only surface field and precipitation ledger. No forecast input. */
((root)=>{
'use strict';
const H=3600000,MIN=60000,URL='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/';
let surface=null,radar=null,analysis=null,satellite=null,analysisGust=null,gustAttemptKey=null,gustAttemptTime=0,revision=0,lastCheck=0,request=null,memo=new Map(),grids=new Map(),mapGrids=new Map(),cloudGrid=null;
const loadErrors={};
const sourceNames=['surface','radar','analysis','satellite'];
const fields=['temp2','dew','rh2','wind','winddir','slp','cloud','visibility','gust'];
const finite=Number.isFinite;
// Optional, additive metadata from the gust descriptor's own reporting
// period. Older reports and ambiguous BUFR groups have no known duration.
function gustEvidenceValid(r){
 const e=r?.gustEvidence;if(e===undefined)return true;
 return !!e&&typeof e==='object'&&!Array.isArray(e)&&Object.keys(e).length>0&&Object.keys(e).every(k=>k==='durationMinutes'||k==='hourlyKmh')&&finite(r.values?.gust)&&
  (e.durationMinutes===undefined||[10,30,60].includes(e.durationMinutes))&&
  (e.hourlyKmh===undefined||finite(e.hourlyKmh)&&e.hourlyKmh>=0&&e.hourlyKmh<=300)&&
  (e.durationMinutes!==60||e.hourlyKmh===undefined||e.hourlyKmh===r.values.gust);
}
// Measurement height is separate from station terrain elevation. Unknown
// legacy data remain usable as observations, never become proved 10-m values.
function windSensorHeightsValid(r){
 const h=r?.windSensorHeightsM;if(h===undefined)return true;
 return !!h&&typeof h==='object'&&!Array.isArray(h)&&Object.keys(h).length>0&&Object.entries(h).every(([k,v])=>
  finite(v)&&v>=.1&&v<=100&&(['wind','winddir','gust'].includes(k)?finite(r.values?.[k]):k==='gustHourly'&&finite(r.gustEvidence?.hourlyKmh)));
}
function windSensorHeight(r,id){
 const h=r?.windSensorHeightsM?.[id];return finite(h)&&h>=.1&&h<=100?h:null;
}
function isWindMeasurement(id){return ['wind','winddir','gust'].includes(id);}
const heightText=h=>h.toLocaleString('de-DE',{maximumFractionDigits:2})+' m über Grund';
function windHeightLabel(h){return finite(h)?'Messhöhe '+heightText(h):'Messhöhe nicht bestätigt';}
function spatialWindHeightLabel(sites,id){
 const heights=sites.map(x=>windSensorHeight(x.r,id)),known=heights.filter(finite);
 if(!known.length)return 'Messhöhen nicht bestätigt';
 const lo=Math.min(...known),hi=Math.max(...known);
 return (lo===hi?'Messhöhe '+heightText(lo):'Messhöhen '+lo.toLocaleString('de-DE',{maximumFractionDigits:2})+'–'+heightText(hi))+
  (known.length!==heights.length?' · weitere Messhöhen nicht bestätigt':'');
}
function commonGustDuration(sites){
 const periods=sites.map(x=>x.r.gustEvidence?.durationMinutes??null);
 if(periods.every(v=>v===null))return null;
 return periods.every(v=>v===periods[0])?periods[0]:NaN;
}
function mergeStationRows(old,r){
 const row={...old,...r,values:{...old.values,...r.values}};
 if(finite(r.values.gust)&&r.gustEvidence===undefined)delete row.gustEvidence;
 const heights={...old.windSensorHeightsM};
 for(const k of ['wind','winddir','gust']){
  if(!finite(r.values[k]))continue;
  for(const field of k==='gust'?['gust','gustHourly']:[k]){
   delete heights[field];if(finite(r.windSensorHeightsM?.[field]))heights[field]=r.windSensorHeightsM[field];
  }
 }
 if(Object.keys(heights).length)row.windSensorHeightsM=heights;else delete row.windSensorHeightsM;
 return row;
}
// Optional source-only gauge evidence. The report's UTC interval and
// measured water equivalent are distinct from an instantaneous radar rate.
const validatedStationPrecipitation=new WeakMap();
function validStationPrecipitation(q,generated){
 if(q?.schema!==1||q.product!=='DWD-SYNOP-station-water-equivalent'||q.amountUnit!=='mm'||q.quality!=='unverified-national-SYNOP'||q.warningEligible!==false||!Array.isArray(q.records)||q.records.length>18000||!Number.isInteger(generated))return false;
 const seen=new Set();for(const r of q.records){
  if(!r||!finite(r.lon)||r.lon<4||r.lon>17||!finite(r.lat)||r.lat<46||r.lat>56||!finite(r.height)||r.height< -100||r.height>3200||!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.end>generated||r.end<generated-95*60||r.end%60!==0||![10,60].includes(r.durationMinutes)||r.end-r.start!==r.durationMinutes*60||!finite(r.amountMm)||r.amountMm<0||typeof r.sourceFile!=='string'||r.sourceFile.length>180||!/^Z__C_EDZW_[0-9]{14}_[A-Za-z0-9_%,-]+\.geojson\.gz$/.test(r.sourceFile)||!Number.isInteger(r.retrievedAt)||r.retrievedAt<r.end||r.retrievedAt>generated+600)return false;
  if(r.durationMinutes===60?(r.method!=='weighing'||r.sensorHeightM!==undefined):(!finite(r.sensorHeightM)||r.sensorHeightM<.1||r.sensorHeightM>100||r.method!==undefined))return false;
  const key=JSON.stringify([r.lon,r.lat,r.height,r.end,r.durationMinutes]);if(seen.has(key))return false;seen.add(key);
 }validatedStationPrecipitation.set(q,generated);return true;
}
function surfacePacket(d,now){
 if(d?.schema!==1||d.product!=='DWD-SYNOP-observations'||!finite(d.generated)||d.generated*1000>now+MIN||now-d.generated*1000>3*H||!Array.isArray(d.rows)||d.rows.length>80000)throw Error('invalid observations');
 const valid=d.rows.filter(r=>typeof r.id==='string'&&finite(r.lon)&&finite(r.lat)&&finite(r.height)&&r.lon>=4&&r.lon<=17&&r.lat>=46&&r.lat<=56&&finite(r.time)&&r.time*1000<=now&&r.time*1000>=now-30*H&&r.values&&typeof r.values==='object').map(r=>{const row={...r,name:String(r.name||r.id).replace(/[<>&"']/g,'')};if(!gustEvidenceValid(row))delete row.gustEvidence;if(!windSensorHeightsValid(row))delete row.windSensorHeightsM;return row;});
 if(!valid.length)throw Error('empty observations');const g=d.grid,n=g?.nx*g?.ny;const grid=g?.nx===481&&g?.ny===411&&g.step===.02&&g.west===5.5&&g.south===47&&g.scale===.1&&g.missing===-32768&&['temp2','wind','cloud'].every(k=>typeof g.fields?.[k]==='string'&&g.fields[k].length===4*Math.ceil(n*2/3))?g:null;const {stationPrecipitation,...rest}=d;return {...rest,rows:valid,grid,...(validStationPrecipitation(stationPrecipitation,d.generated)?{stationPrecipitation}:{})};
}
// Raw RY water-equivalent accumulation is not a phase/quality-confirmed
// Starkregen warning. The optional producer ledger is not retained in UI memory.
function validRollingHour(h,g,now){
 return h?.schema===1&&h.product==='RY-rolling-hour'&&h.amountUnit==='mm'&&h.intervalMinutes===60&&Number.isInteger(h.start)&&Number.isInteger(h.end)&&h.end-h.start===3600&&h.end%300===0&&h.end*1000<=now&&h.coverageCount===12&&Array.isArray(h.missingIntervalEnds)&&h.missingIntervalEnds.length===0&&h.encoding==='row-rle-i32-v1'&&Array.isArray(h.rows)&&h.rows.length===g.ny&&h.rows.every(s=>typeof s==='string'&&s.length>=12&&s.length<=4*Math.ceil(g.nx*8/3));
}
function rollingRawHourAt(packet,point,now=Date.now()){
 const h=packet?.rollingHour,g=packet?.grid;if(!g||!point||!validRollingHour(h,g,now)||now-h.end*1000>20*MIN)return null;
 const x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);if(x<0||x>=g.nx||y<0||y>=g.ny)return null;
 try{const b=atob(h.rows[y]);if(b.length%8)return null;const read=i=>(b.charCodeAt(i)|b.charCodeAt(i+1)<<8|b.charCodeAt(i+2)<<16|b.charCodeAt(i+3)<<24);let pos=0,amount=null;
 for(let i=0;i<b.length;i+=8){const count=read(i),v=read(i+4);if(count<=0||v<0&&v!==g.missing||v>32767*12)return null;if(x>=pos&&x<pos+count&&v>=0)amount=v*g.scale;pos+=count;}
 return pos===g.nx&&amount!==null?{amountMm:amount,start:h.start*1000,end:h.end*1000,source:'DWD RADOLAN RY · Rohsummierung',phaseConfirmed:false}:null;
 }catch{return null;}
}
// Optional central quality evidence. Never invalidate the original radar
// history or create a missing-to-zero conversion when this metadata is absent.
function validRadarQuality(q,g,now){
 if(q?.schema!==1||q.product!=='RY-RW-isolated-crosscheck'||!Number.isInteger(q.end)||q.end%300!==0||q.end*1000>now||!Array.isArray(q.cells)||q.cells.length>4096)return false;
 return q.cells.every((a,j)=>Array.isArray(a)&&a.length===7&&a.every(Number.isInteger)&&a[0]>=0&&a[0]<g.nx*g.ny&&(!j||q.cells[j-1][0]<a[0])&&a[1]%3600===0&&a[1]<q.end&&q.end-a[1]<=90*60&&a[2]>=500&&a[2]<=32767*12&&a[3]>=0&&a[3]<=20&&a[4]>=2&&a[4]<=11&&a[5]%300===0&&a[5]>a[1]-3600&&a[5]<a[1]&&a[6]>=125&&a[6]<=32767);
}
const radarQualityIndexes=new WeakMap();
function radarQualityEvidence(packet,p,time,rate,now=Date.now()){
 const q=packet?.radarQuality,g=packet?.grid;if(!q||!g||!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||time!==q.end*1000||now-time>20*MIN||now<time||!Number.isFinite(rate)||rate<15)return null;
 const x=Math.round((p[0]-g.west)/g.step),y=Math.round((p[1]-g.south)/g.step);if(x<0||x>=g.nx||y<0||y>=g.ny)return null;
 let index=radarQualityIndexes.get(q);
 if(!index){if(!validRadarQuality(q,g,now))return null;index=new Map(q.cells.map(a=>[a[0],a]));radarQualityIndexes.set(q,index)}
 const a=index.get(y*g.nx+x);if(!a||Math.abs(rate-a[6]*.12)>1e-6)return null;
 return {time,matchedStart:(a[1]-3600)*1000,matchedEnd:a[1]*1000,rawMm:a[2]/100,rwMm:a[3]/100,pulses:a[4],lastPulse:a[5]*1000,rate,quality:'repeated-isolated-crosscheck'};
}
function radarPacket(d,now){
 const g=d?.grid,n=g?.nx*g?.ny;
 if(d?.schema!==1||d.product!=='RADOLAN-observed-history'||!finite(d.generated)||d.generated*1000>now+MIN||now-d.generated*1000>3*H||!g||!Number.isInteger(n)||n<=0||n>2000000||!finite(g.west)||!finite(g.south)||!(g.step>0)||g.scale!==.01||g.missing!==-32768||!Array.isArray(d.intervals)||d.intervals.length>350)throw Error('invalid history');
 let end=-Infinity;for(const r of d.intervals){const packed=typeof r.amount==='string'&&r.amount.length===4*Math.ceil(n*2/3),rle=r.encoding==='row-rle-v1'&&Array.isArray(r.rows)&&r.rows.length===g.ny&&r.rows.every(s=>typeof s==='string'&&s.length>=8&&s.length<=4*Math.ceil(g.nx*4/3));if(!['RW','RY'].includes(r.product)||!finite(r.start)||!finite(r.end)||r.start<end||r.end-r.start!==(r.product==='RW'?3600:300)||r.end*1000>now||!packed&&!rle)throw Error('invalid radar interval');end=r.end;}
 const {rollingRy,rollingHour,radarQuality,...rest}=d;
 return {...rest,...(validRollingHour(rollingHour,g,now)?{rollingHour}:{}),...(validRadarQuality(radarQuality,g,now)&&radarQuality.end<=d.generated?{radarQuality:{schema:1,product:radarQuality.product,end:radarQuality.end,cells:radarQuality.cells}}:{})};
}
const distance=(r,p)=>111.195*Math.hypot(r.lat-p[1],(r.lon-p[0])*Math.cos(p[1]*Math.PI/180));
// At the measured site, a coarse terrain cell must not suppress a direct
// observation. For all nearby-but-distinct points, retain the height guard.
const sameSite=x=>x.d<=.025;
const heightMatches=(x,height,limit=120)=>sameSite(x)||!finite(height)||x.dh<=limit;
function nearby(rows,point,height,max=45){
 if(!point||!point.every(finite))return [];
 return rows.map(r=>({r,d:distance(r,point),dh:finite(height)?Math.abs(r.height-height):0})).filter(x=>x.d<=max&&heightMatches(x,height,250)).sort((a,b)=>a.d-b.d);
}
// Aliases with identical station coordinates/elevation cannot supply a
// second independent observation. Do not merge distinct nearby stations.
function fieldSites(candidates,id){
 const recent=candidates.filter(x=>finite(x.r.values[id])).sort((a,b)=>b.r.time-a.r.time);
 const ids=new Set(),places=new Set(),sites=[];
 for(const x of recent){
  const r=x.r,key=[r.lon,r.lat,r.height].join('/');
  if(ids.has(r.id)||places.has(key))continue;
  ids.add(r.id);places.add(key);sites.push(x);
 }
 return sites.sort((a,b)=>a.d-b.d);
}
function interpolate(rows,point,height,id){
 const a=fieldSites(nearby(rows,point,height,id==='cloud'?65:45),id).slice(0,8);
 // At least two independent sites; no extrapolation from a single station.
 if(a.length<2||a[0].d>25||(!finite(height)&&a.some(x=>Math.abs(x.r.height-a[0].r.height)>250)))return NaN;
 if(id==='gust'&&Number.isNaN(commonGustDuration(a)))return NaN;
 const w=x=>1/(4+x.d*x.d+(finite(height)?(x.dh/35)**2:0));
 if(id==='winddir'){let x=0,y=0;for(const q of a){const t=q.r.values[id]*Math.PI/180;x+=Math.sin(t)*w(q);y+=Math.cos(t)*w(q)}return Math.hypot(x,y)<1e-8?NaN:(Math.atan2(x,y)*180/Math.PI+360)%360;}
 return a.reduce((s,x)=>s+x.r.values[id]*w(x),0)/a.reduce((s,x)=>s+w(x),0);
}
function latestRows(rows,at,maxAge=75*MIN,field=null){
 const seen=new Map();for(const r of rows){const t=r.time*1000;if(t>at||at-t>maxAge||field&&!finite(r.values[field]))continue;const old=seen.get(r.id);if(!old||r.time>old.time)seen.set(r.id,r);}
 return [...seen.values()];
}
function current(point,height,now=Date.now()){
 if(!surface||now-surface.generated*1000>3*H)return null;
 const key=['current',revision,point?.join(','),height,Math.floor(now/MIN)].join('/');if(memo.has(key))return memo.get(key);
 const result={},localRows=nearby(surface.rows,point,height,65).map(x=>x.r);for(const id of fields){const rows=latestRows(localRows,now,75*MIN,id),near=nearby(rows,point,height,65),direct=near.find(x=>x.d<=1.5&&heightMatches(x,height)&&finite(x.r.values[id]));
  if(direct){
   const r=direct.r,localField=['temp2','wind','winddir','gust'].includes(id),atSite=sameSite(direct),nearbyEstimate=localField&&!atSite;
   const distanceM=Math.round(direct.d*1000),sensorHeightM=id==='temp2'?(surface.temperatureSensorHeightM===2?2:null):isWindMeasurement(id)?windSensorHeight(r,id):null;
   // Do not turn a neighbouring station's value into an observed value at
   // the user's coordinate. Keep its actual time, position and height.
   const source='DWD SYNOP · '+(nearbyEstimate?'Stationsnahe Schätzung aus Messstation ':'Messstation ')+r.name+' ('+distanceM+' m Entfernung)'+(nearbyEstimate&&!finite(height)?' · Geländehöhe am Ort nicht bestätigt':'');
   result[id]={value:r.values[id],kind:nearbyEstimate?'estimate':'observation',provenance:nearbyEstimate?'station-nearby':'station',time:r.time*1000,cell:point,analysisId:'synop/'+r.id+'/'+r.time,
    source:source+(id==='gust'?(r.gustEvidence?.durationMinutes?' · Böenmaximum der letzten '+r.gustEvidence.durationMinutes+' Min.':' · Böen-Meldeintervall nicht belegt'):'')+(isWindMeasurement(id)?' · '+windHeightLabel(sensorHeightM):''),
    ...(localField?{stationPoint:[r.lon,r.lat],distanceM,stationHeightM:r.height,sameSite:atSite,sensorHeightM}:{}),
    ...(isWindMeasurement(id)?{nominal10m:sensorHeightM!==null&&sensorHeightM>=9.5&&sensorHeightM<=10.5}:{}),
    ...(id==='gust'?{gustInterval:r.gustEvidence?.durationMinutes??null}:{})};continue;
  }
  const value=interpolate(near.map(x=>x.r),point,height,id);if(!finite(value))continue;
  // Observation timestamps are not model valid times. Use the oldest of the
  // contributing sites as conservative source age for this estimate.
  const used=fieldSites(nearby(rows,point,height,id==='cloud'?65:45),id).slice(0,8),time=Math.min(...used.map(x=>x.r.time*1000));
  result[id]={value,kind:'observation',provenance:'spatial',time,cell:point,analysisId:'synop/'+surface.generated,source:'DWD SYNOP · räumliche Beobachtungsanalyse · '+used.length+' Messorte'+(id==='gust'?(commonGustDuration(used)?' · Böenmaxima '+commonGustDuration(used)+' Min.':' · Böen-Meldeintervalle nicht belegt'):'')+(isWindMeasurement(id)?' · '+spatialWindHeightLabel(used,id):''),...(isWindMeasurement(id)?{nominal10m:used.every(x=>windSensorHeight(x.r,id)!==null&&windSensorHeight(x.r,id)>=9.5&&windSensorHeight(x.r,id)<=10.5)}:{}),...(id==='gust'?{gustInterval:commonGustDuration(used)}:{})};
 }
 memo.set(key,result);if(memo.size>24)memo.delete(memo.keys().next().value);return result;
}
// Snow depth is the measured cover at a single station, not an areal
// field, precipitation phase, forecast or new-snow amount.
function snowDepthAt(point,height,now=Date.now()){
 if(!surface||!finite(now)||now<surface.generated*1000||now-surface.generated*1000>3*H)return null;
 const rows=surface.rows.filter(r=>finite(r.values.snowDepth)&&r.values.snowDepth>=0&&r.values.snowDepth<=1500);
 const hit=nearby(latestRows(rows,now,26*H,'snowDepth'),point,height,1.5)
  .find(x=>sameSite(x)||finite(height)&&heightMatches(x,height));
 return hit?{value:hit.r.values.snowDepth,time:hit.r.time*1000,station:hit.r.name,distance:Math.round(hit.d*1000)}:null;
}
function phaseAt(point,height,now=Date.now()){
 if(!surface)return null;
 const a=nearby(latestRows(surface.rows,now,60*MIN),point,height,2).filter(x=>Number.isInteger(x.r.values.phase)&&x.r.values.phase>=2&&x.r.values.phase<=11&&(!finite(height)?x.d<=1.5:heightMatches(x,height,150)));
 const r=a[0]?.r;if(!r)return null;return {code:r.values.phase,time:r.time*1000,kind:'ground',intensity:r.values.strong?'strong':undefined,source:'DWD SYNOP · '+r.name+' · beobachtete Niederschlagsart',distance:a[0].d*1000};
}
function series(point,height,start,end){
 if(!surface||!point)return [];
 const key=['series',revision,point.join(','),height,start,Math.floor(end/MIN)].join('/');if(memo.has(key))return memo.get(key);
 const bins=new Map();for(const {r} of nearby(surface.rows,point,height)){const time=r.time*1000;if(time<start||time>end||!finite(r.values.temp2))continue;if(!bins.has(time))bins.set(time,[]);bins.get(time).push(r);}
 const out=[...bins].sort((a,b)=>a[0]-b[0]).map(([time,rows])=>{const direct=nearby(rows,point,height,1.5).find(x=>heightMatches(x,height));return {time,temperature:direct?.r.values.temp2??interpolate(rows,point,height,'temp2'),gust:direct?.r.values.gust??interpolate(rows,point,height,'gust')};}).filter(r=>finite(r.temperature));
 memo.set(key,out);if(memo.size>24)memo.delete(memo.keys().next().value);return out;
}
// Daily extrema require genuinely local evidence. A spatial analysis from
// five distant SYNOP sites is useful context, but cannot establish an exact
// daily maximum in a valley with shallow inversion fog.
// Persistent point observations: never replace historical measurements with
// a newer forecast. Pin each index and tile to one immutable publication.
const stationFields={temp2:[-65,55],dew:[-80,50],rh2:[0,100],wind:[0,220],winddir:[0,360],slp:[850,1100],cloud:[0,100],visibility:[0,150000],gust:[0,300],snowDepth:[0,1500],phase:[2,11],strong:[0,1],fog:[1,1],fogRime:[1,1],freezingPrecipitationReportMinutes:[0,10]};
const stationTileId=r=>`${Math.floor(r.lon)}-${Math.floor(r.lat)}`;
function stationTiles(point){
 if(!point||!point.every(finite)||point[0]<4||point[0]>17||point[1]<46||point[1]>56)return [];
 const dx=12/(111.195*Math.cos(point[1]*Math.PI/180)),dy=12/111.195,keys=[];
 for(let y=Math.max(46,Math.floor(point[1]-dy));y<=Math.min(56,Math.floor(point[1]+dy));y++)for(let x=Math.max(4,Math.floor(point[0]-dx));x<=Math.min(17,Math.floor(point[0]+dx));x++)keys.push(`${x}-${y}`);
 return keys;
}
function stationManifest(d,now){
 if(d?.schema!==1||d.product!=='DWD-SYNOP-station-history-index'||!Number.isInteger(d.generated)||d.generated*1000>now+MIN||now-d.generated*1000>26*H||!Number.isInteger(d.sourcePacketGenerated)||d.sourcePacketGenerated>d.generated||!Number.isInteger(d.valid)||d.valid>d.sourcePacketGenerated||!d.tiles||typeof d.tiles!=='object'||Array.isArray(d.tiles)||Object.keys(d.tiles).length>154)throw Error('invalid station archive index');
 let bytes=0,count=0;for(const [key,f] of Object.entries(d.tiles)){
  if(!/^(?:[4-9]|1[0-7])-(?:4[6-9]|5[0-6])$/.test(key)||!/^[a-f0-9]{64}$/.test(f.sha256)||f.file!==`station-${key}-${f.sha256}.json.gz`||!Number.isInteger(f.bytes)||f.bytes<=0||!Number.isInteger(f.count)||f.count<=0)throw Error('invalid station archive tile reference');bytes+=f.bytes;count+=f.count;
 }if(!count||count>180000||bytes>12*1024*1024)throw Error('station archive cap');return d;
}
function stationTilePacket(d,key,ref,manifest){
 if(d?.schema!==1||d.product!=='DWD-SYNOP-station-history-tile'||d.tile!==key||!Array.isArray(d.rows)||d.rows.length!==ref.count)throw Error('invalid station archive tile');const seen=new Set();
 for(const r of d.rows){
  if(typeof r.id!=='string'||!r.id||r.id.length>128||typeof r.name!=='string'||r.name.length>256||!finite(r.lon)||r.lon<4||r.lon>17||!finite(r.lat)||r.lat<46||r.lat>56||!finite(r.height)||r.height< -100||r.height>3200||stationTileId(r)!==key||!Number.isInteger(r.time)||r.time>manifest.valid||r.time<manifest.generated-26*3600||!r.values||typeof r.values!=='object'||Array.isArray(r.values)||!Object.keys(r.values).length)throw Error('invalid station archive row');
  const id=JSON.stringify([r.id,r.time]);if(seen.has(id))throw Error('duplicate station report');seen.add(id);
  for(const [k,v] of Object.entries(r.values)){if(!Object.hasOwn(stationFields,k)||!finite(v)||v<stationFields[k][0]||v>stationFields[k][1]||(['phase','strong','fog','fogRime','freezingPrecipitationReportMinutes'].includes(k)&&!Number.isInteger(v))||(k==='phase'&&![2,3,4,5,6,7,8,9,11].includes(v))||(k==='freezingPrecipitationReportMinutes'&&v!==0&&v!==10))throw Error('invalid station archive value');}
  if(!gustEvidenceValid(r))throw Error('invalid station archive gust evidence');
  if(!windSensorHeightsValid(r))throw Error('invalid station archive wind sensor heights');
  r.name=r.name.replace(/[<>&"']/g,'');
 }return d;
}
const stationArchiveCache=new Map(),stationArchivePending=new Map(),stationArchiveAttempts=new Map();
let stationArchiveState=null,stationArchiveChecked=-Infinity,stationArchiveIndexTask=null;
async function stationJSON(ref,file,cap,fresh=false){const r=await fetch(URL+ref+'/'+file+(fresh?'?t='+Math.floor(Date.now()/MIN):''),{signal:AbortSignal.timeout(18000),cache:'default'});if(!r.ok||!r.body)throw Error('station metadata unavailable');return JSON.parse(new TextDecoder().decode(await boundedStationBytes(r.body,cap)));}
async function readStationArchive(){
 const now=Date.now();if(stationArchiveIndexTask)return stationArchiveIndexTask;if(now-stationArchiveChecked<5*MIN)return stationArchiveState;stationArchiveChecked=now;
 stationArchiveIndexTask=(async()=>{const p=await stationJSON('mobile-station-history','publication.json',4096,true);if(p?.schema!==1||!/^[a-f0-9]{40}$/.test(p.snapshot)||!Number.isInteger(p.generated)||p.generated*1000>now+MIN||now-p.generated*1000>26*H)throw Error('invalid station publication');
 if(stationArchiveState?.snapshot===p.snapshot&&stationArchiveState.manifest.generated===p.generated)return stationArchiveState;
 const m=stationManifest(await stationJSON(p.snapshot,'index.json',100000),now);if(m.generated!==p.generated)throw Error('station publication mismatch');
 if(!stationArchiveState||m.generated>stationArchiveState.manifest.generated||(m.generated===stationArchiveState.manifest.generated&&p.snapshot===stationArchiveState.snapshot))stationArchiveState={manifest:m,snapshot:p.snapshot};
 return stationArchiveState;})().catch(()=>stationArchiveState).finally(()=>{stationArchiveIndexTask=null});return stationArchiveIndexTask;
}
async function boundedStationBytes(stream,cap){const reader=stream.getReader();const parts=[];let n=0;try{for(;;){const {value,done}=await reader.read();if(done)break;n+=value.length;if(n>cap)throw Error('station tile exceeds cap');parts.push(value);}}finally{await reader.cancel().catch(()=>{});}const bytes=new Uint8Array(n);let i=0;for(const p of parts){bytes.set(p,i);i+=p.length;}return bytes;}
async function stationTileFetch(key,f,m,snapshot){
 const r=await fetch(URL+snapshot+'/'+f.file,{signal:AbortSignal.timeout(18000),cache:'default'});if(!r.ok||!r.body)throw Error('station tile inaccessible');const b=await boundedStationBytes(r.body,f.bytes);
 if(b.length!==f.bytes)throw Error('station tile size mismatch');const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(digest!==f.sha256)throw Error('station tile hash mismatch');
 const raw=await boundedStationBytes(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')),16*1024*1024);return stationTilePacket(JSON.parse(new TextDecoder().decode(raw)),key,f,m);
}
function refreshStationArchive(point,onChange){
 const keys=stationTiles(point);if(!keys.length)return;
 readStationArchive().then(state=>{if(!state)return;const {manifest:m,snapshot}=state,now=Date.now();
  for(const [f,t] of stationArchiveAttempts)if(now-t>=5*MIN)stationArchiveAttempts.delete(f);
  for(const key of keys){const f=m.tiles[key];if(!f||stationArchiveCache.get(key)?.file===f.file||stationArchivePending.has(key)||stationArchiveAttempts.has(f.file))continue;
   stationArchiveAttempts.set(f.file,now);let changed=false;
   const job=historyLimited(()=>stationTileFetch(key,f,m,snapshot)).then(d=>{
    const cached=stationArchiveCache.get(key);if(cached&&cached.generation>m.generated)return;
    stationArchiveCache.delete(key);stationArchiveCache.set(key,{file:f.file,generation:m.generated,rows:d.rows});while(stationArchiveCache.size>16)stationArchiveCache.delete(stationArchiveCache.keys().next().value);stationArchiveAttempts.delete(f.file);changed=true;
   }).catch(()=>{}).finally(()=>{stationArchivePending.delete(key);if(changed||stationArchiveState?.manifest?.tiles[key]?.file!==f.file)onChange?.();});stationArchivePending.set(key,job);
  }
 });
}
function stationHistoryRows(point,start,end){
 if(!point||!point.every(finite)||nowInvalid(start,end))return [];
 const byId=new Map(),now=Date.now();const collect=(r,archived=false)=>{if(r.time*1000<Math.max(start,archived?now-26*H:-Infinity)||r.time*1000>Math.min(end,now)||distance(r,point)>12)return;const k=JSON.stringify([r.id,r.time]),old=byId.get(k);if(old&&['lon','lat','height'].some(a=>old[a]!==r[a])){byId.set(k,r);return;}byId.set(k,old?mergeStationRows(old,r):r);};
 for(const key of stationTiles(point))for(const r of stationArchiveCache.get(key)?.rows||[])collect(r,true);
 // Fresh packet's fields take precedence, only exact observation times and station IDs merge.
 for(const r of surface?.rows||[])collect(r);return [...byId.values()];
}

function localTemperatureSeries(point,height,start,end){
 if(!point||!point.every(finite)||nowInvalid(start,end))return [];
 const bins=new Map();
 for(const {r,d,dh} of nearby(stationHistoryRows(point,start,end),point,height,12)){
  const time=r.time*1000;
  if(time<start||time>end||!finite(r.values.temp2))continue;
  if(!bins.has(time))bins.set(time,[]);
  bins.get(time).push({r,d,dh});
 }
 return [...bins].sort((a,b)=>a[0]-b[0]).flatMap(([time,rows])=>{
  const direct=rows.find(q=>q.d<=1.5&&heightMatches(q,height));
  if(direct)return [{time,temperature:direct.r.values.temp2,kind:'direct',source:'DWD SYNOP · örtliche Station '+direct.r.name}];
  const close=fieldSites(rows.filter(q=>q.d<=10&&heightMatches(q,height)),'temp2');
  if(close.length<2||close[0].d>5||Math.max(...close.slice(0,4).map(q=>q.r.values.temp2))-Math.min(...close.slice(0,4).map(q=>q.r.values.temp2))>2.5)return [];
  const temperature=interpolate(close.map(q=>q.r),point,height,'temp2');
  return finite(temperature)?[{time,temperature,kind:'estimate',source:'DWD SYNOP · eng begrenzte lokale Schätzung'}]:[];
 });
}
const pointHistoryCache=new Map(),pointHistoryPending=new Map();let historyIndex=null,historyIndexCheck=0,historyIndexPending=null,historyActive=0,activeHistoryTile=null;const historyAttempts=new Map();const historyQueue=[];
function historyTile(point,g={west:2,south:45,step:.02,nx:801,ny:601}){const x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);return x>=0&&x<g.nx&&y>=0&&y<g.ny?Math.floor(x/50)+'-'+Math.floor(y/50):null;}
function validHistoryGust(g,run){return g&&[0,60].includes(g.intervalMinutes)&&Date.parse(g.valid)===run*1000&&Date.parse(g.run)===run*1000-g.intervalMinutes*MIN;}
const historicalMapFields=['temp2','wind','gust'],historicalMapCache=new Map(),historyMapFailures=new Map();
let historyMapRequest=null,requestedHistoryMap=null;
function validHistoryMaps(f){const maps=f.maps;if(maps===undefined)return true;return maps&&typeof maps==='object'&&!Array.isArray(maps)&&Object.entries(maps).every(([k,v])=>historicalMapFields.includes(k)&&f.fields.includes(k)&&v&&Number.isInteger(v.bytes)&&v.bytes>0&&v.bytes<=1500000&&typeof v.sha256==='string'&&/^[a-f0-9]{64}$/.test(v.sha256));}
function historyManifest(d,now){const g=d?.grid;if(d?.schema!==2||d.product!=='ruc-point-history-index'||!validGrid(g)||g.west!==2||g.south!==45||g.nx!==801||g.ny!==601||g.step!==.02||g.scale!==.1||g.missing!==-32768||d.tileSize!==50||!Array.isArray(d.runs)||d.runs.length>30)throw Error('invalid history index');let previous=0;for(const f of d.runs){if(!Number.isInteger(f.run)||f.run<=previous||f.run>now/1000||!finite(f.generated)||f.generated<f.run||f.generated>now/1000+60||!Array.isArray(f.fields)||!f.fields.includes('temp2')||f.fields.some(k=>!['temp2','dew','wind','winddir','rh2','cloud','gust','slp'].includes(k))||f.tileCount!==Math.ceil(g.nx/50)*Math.ceil(g.ny/50)||!finite(f.bytes)||f.bytes<=0||f.fields.includes('gust')&&!validHistoryGust(f.gust,f.run)||!validHistoryMaps(f)||!f.coverage||f.fields.some(k=>!Number.isInteger(f.coverage[k])||f.coverage[k]<0||f.coverage[k]>g.nx*g.ny))throw Error('invalid history run');previous=f.run;}if(d.runs.length&&d.valid!==d.runs.at(-1).run)throw Error('invalid history valid time');return d;}
function historyPacket(d,now){const g=d?.grid;if(d?.schema!==2||d.product!=='ruc-point-history'||!validGrid(g)||g.step!==.02||g.scale!==.1||g.missing!==-32768||g.nx>50||g.ny>50||!Number.isInteger(d.run)||d.run>now/1000||!finite(d.generated)||d.generated<d.run||d.generated>now/1000+60||typeof d.fields?.temp2!=='string'||('gust' in d.fields&&!validHistoryGust(d.gust,d.run))||Object.values(d.fields).some(v=>typeof v!=='string'||v.length!==4*Math.ceil(g.nx*g.ny*2/3)))throw Error('invalid history tile');return d;}
function historyLimited(job){return new Promise((resolve,reject)=>{historyQueue.push({job,resolve,reject});historyPump();});}
function historyPump(){while(historyActive<3&&historyQueue.length){const {job,resolve,reject}=historyQueue.shift();historyActive++;Promise.resolve().then(job).then(resolve,reject).finally(()=>{historyActive--;historyPump();});}}
async function readHistoryIndex(){const now=Date.now();if(historyIndexPending)return historyIndexPending;if(now-historyIndexCheck<5*MIN)return historyIndex;historyIndexCheck=now;historyIndexPending=fetchPacket('mobile-live-history','index.json',historyManifest).then(d=>{if(!historyIndex||d.valid>=historyIndex.valid)historyIndex=d;return historyIndex;}).catch(()=>historyIndex).finally(()=>{historyIndexPending=null});return historyIndexPending;}
function validateHistoricalMap(d,m,f,id){
 const g=m.grid;
 if(d?.schema!==1||d.product!=='ruc-history-map'||d.run!==f.run||d.generated!==f.generated||d.field!==id||!historicalMapFields.includes(id)||Object.keys(g).some(k=>d.grid?.[k]!==g[k])||typeof d.values!=='string'||d.values.length!==4*Math.ceil(g.nx*g.ny*2/3)||id==='gust'&&JSON.stringify(d.gust||null)!==JSON.stringify(f.gust||null))throw Error('invalid historical map identity');
 const b=atob(d.values),a=new Float32Array(g.nx*g.ny);let count=0;if(b.length!==a.length*2)throw Error('invalid historical map data');
 for(let i=0;i<a.length;i++){const v=(b.charCodeAt(2*i)|b.charCodeAt(2*i+1)<<8)<<16>>16;a[i]=v===g.missing?NaN:v*g.scale;if(v!==g.missing)count++;}
 if(count!==f.coverage[id])throw Error('invalid historical map coverage');
 return {grid:g,values:a,time:f.run*1000,kind:'analysis',source:'DWD ICON-D2-RUC · historische +0-Analyse',gustInterval:f.gust?.intervalMinutes};
}
function historicalMapKey(id,at){return id+'/'+at;}
function historicalMap(id,at){return historicalMapCache.get(historicalMapKey(id,at))||null;}
async function fetchHistoricalMap(m,f,id){
 const spec=f.maps[id],res=await fetch(URL+'mobile-live-history/history-map-'+f.run+'-'+id+'.json.gz?v='+spec.sha256,{signal:AbortSignal.timeout(18000),cache:'default'});
 if(!res.ok)throw Error('HTTP '+res.status);
 const a=await res.arrayBuffer();if(a.byteLength!==spec.bytes)throw Error('historical map byte length mismatch');
 const hash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',a)),x=>x.toString(16).padStart(2,'0')).join('');if(hash!==spec.sha256)throw Error('historical map digest mismatch');
 const d=await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 return validateHistoricalMap(d,m,f,id);
}
function refreshHistoricalMap(id,at,onChange){
 const key=historicalMapKey(id,at),now=Date.now();
 if(!historicalMapFields.includes(id)||!Number.isInteger(at)||at%H!==0||at>now||now-at>26*H)return;
 requestedHistoryMap={id,at,key,onChange};
 if(historicalMapCache.has(key)||historyMapRequest||now-(historyMapFailures.get(key)||0)<5*MIN)return historyMapRequest;
 historyMapRequest=readHistoryIndex().then(async m=>{
  if(requestedHistoryMap?.key!==key)return;
  const f=m?.runs.find(r=>r.run*1000===at&&r.maps?.[id]);
  if(!f){historyMapFailures.set(key,Date.now());return;}
  const value=await fetchHistoricalMap(m,f,id);
  if(requestedHistoryMap?.key!==key)return;
  historicalMapCache.set(key,value);while(historicalMapCache.size>4)historicalMapCache.delete(historicalMapCache.keys().next().value);
  historyMapFailures.delete(key);
 }).catch(()=>historyMapFailures.set(key,Date.now())).finally(()=>{
  historyMapRequest=null;for(const [k,t] of historyMapFailures)if(Date.now()-t>5*MIN)historyMapFailures.delete(k);while(historyMapFailures.size>80)historyMapFailures.delete(historyMapFailures.keys().next().value);
  const next=requestedHistoryMap;if(next?.key!==key){refreshHistoricalMap(next.id,next.at,next.onChange);return;}
  if(historicalMapCache.has(key))onChange?.();
 });
 return historyMapRequest;
}
function validateHistoryTile(d,m,f,key){const g=m.grid,[x,y]=key.split('-').map(Number),want={west:g.west+x*50*g.step,south:g.south+y*50*g.step,nx:Math.min(50,g.nx-x*50),ny:Math.min(50,g.ny-y*50)};if(d.run!==f.run||d.generated!==f.generated||Math.abs(d.grid.west-want.west)>1e-8||Math.abs(d.grid.south-want.south)>1e-8||d.grid.nx!==want.nx||d.grid.ny!==want.ny||Object.keys(d.fields).sort().join()!==f.fields.slice().sort().join()||JSON.stringify(d.gust||null)!==JSON.stringify(f.gust||null))throw Error('history tile identity mismatch');return d;}
function refreshPointHistory(point,onChange,start=Date.now()-26*H,end=Date.now()){if(!point||!point.every(finite))return;refreshStationArchive(point,onChange);const key=historyTile(point);if(!key)return;activeHistoryTile=key;if(pointHistoryPending.has(key))return;let rows=pointHistoryCache.get(key);if(!rows){rows=new Map();pointHistoryCache.set(key,rows);while(pointHistoryCache.size>8)pointHistoryCache.delete(pointHistoryCache.keys().next().value);}const promise=readHistoryIndex().then(async m=>{if(!m)return;for(const t of rows.keys())if(t<Date.now()-26*H)rows.delete(t);for(const [k,t] of historyAttempts)if(Date.now()-t>5*MIN)historyAttempts.delete(k);const missing=m.runs.filter(f=>f.run*1000>=start&&f.run*1000<=end&&!rows.has(f.run*1000)&&!historyAttempts.has(key+'/'+f.run));const results=await Promise.allSettled(missing.map(f=>historyLimited(async()=>{if(activeHistoryTile!==key)return false;historyAttempts.set(key+'/'+f.run,Date.now());const d=validateHistoryTile(await fetchPacket('mobile-live-history','history-'+f.run+'-'+key+'.json.gz',historyPacket),m,f,key);if(!rows.has(d.run*1000))rows.set(d.run*1000,d);historyAttempts.delete(key+'/'+f.run);return true;})));if(activeHistoryTile===key&&results.some(r=>r.status==='fulfilled'&&r.value===true))onChange?.();}).finally(()=>pointHistoryPending.delete(key));pointHistoryPending.set(key,promise);return promise;}
function pointHistory(point,start,end){const key=historyTile(point),rows=pointHistoryCache.get(key);if(!rows)return [];return [...rows.values()].filter(f=>f.run*1000>=start&&f.run*1000<=end).sort((a,b)=>a.run-b.run).flatMap(f=>{const g=f.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);if(x<0||x>=g.nx||y<0||y>=g.ny)return [];const values={},n=(y*g.nx+x)*2,i=n%3;for(const [id,p] of Object.entries(f.fields)){const b=atob(p.slice(Math.floor(n/3)*4,Math.floor(n/3)*4+8)),v=(b.charCodeAt(i)|b.charCodeAt(i+1)<<8)<<16>>16;if(v!==g.missing)values[id]=v*g.scale;}return [{time:f.run*1000,generation:f.generated*1000,kind:'analysis',source:'DWD ICON-D2-RUC · historische +0-Analyse',gustInterval:f.gust?.intervalMinutes,values}];});}
// A timestamped local value at an elapsed instant, never a forecast.
function localHistoricalSurface(point,height,start,end){
 const archive=pointHistory(point,start,end),bins=new Map(),history=new Map(archive.map(r=>[r.time,r]));
 // The co-timed +0 live sidecar may already exist when its identical
 // history tile is still in the publication queue. Only a genuinely
 // contained, validated 60-minute maximum can close that history slot.
 const f=analysisGust;
 if(analysis&&f?.run===analysis.run&&f.generated===analysis.generated&&f.gustInterval===60&&f.time>start&&f.time<=end&&f.gustStart>=start){
  const value=sampleField(f,point),previous=history.get(f.time);
  if(finite(value)&&value>=0&&!finite(previous?.values?.gust)){
   history.set(f.time,{...previous,time:f.time,kind:'analysis',source:previous?.source||f.source,gustInterval:60,values:{...previous?.values,gust:value}});
  }
 }
 for(const {r,d,dh} of nearby(stationHistoryRows(point,start,end),point,height,12)){const time=r.time*1000;if(time<start||time>end)continue;if(!bins.has(time))bins.set(time,[]);bins.get(time).push({r,d,dh});}
 for(const [time,rows] of bins){const previous=history.get(time),values={...previous?.values};let direct=null,gustInterval=previous?.gustInterval;
  for(const id of [...fields,'snowDepth']){const hit=rows.find(q=>q.d<=1.5&&heightMatches(q,height)&&finite(q.r.values[id]));if(hit){
   if(id==='gust'){
    const e=hit.r.gustEvidence;
    // A native reported hour maximum is distinct from a ten-minute
    // maximum. Use only a complete hour inside the requested interval.
    if(finite(e?.hourlyKmh)&&time-60*MIN>=start){values[id]=e.hourlyKmh;gustInterval=60;}
    else if(!finite(values[id])||gustInterval!==60){values[id]=hit.r.values[id];gustInterval=e?.durationMinutes??null;}
   }else values[id]=hit.r.values[id];
   continue;
  }
   // Only tightly constrained local interpolation; never infer phase from distant sites.
   const close=fieldSites(rows.filter(q=>q.d<=10&&heightMatches(q,height)),id);
   if(close.length>=2&&close[0].d<=5){const v=interpolate(close.map(q=>q.r),point,height,id);if(finite(v)&&!finite(values[id])){values[id]=v;if(id==='gust')gustInterval=commonGustDuration(close.slice(0,8));}}
  }
  direct=rows.find(q=>q.d<=1.5&&heightMatches(q,height));
  if(direct){const v=direct.r.values;for(const id of ['phase','fog','fogRime','strong'])if(finite(v[id]))values[id]=v[id];}
  if(Object.keys(values).length)history.set(time,{time,values,gustInterval,kind:'analysis',source:previous?'RUC + örtliche Beobachtungen':'DWD SYNOP · örtliche Beobachtungsanalyse'});
 }
 return [...history.values()].sort((a,b)=>a.time-b.time);
}
function nowInvalid(start,end){return !finite(start)||!finite(end)||end<start;}
function temperatureAt(point,height,time){
 const a=series(point,height,time-20*MIN,time);return a.at(-1)?.temperature??NaN;
}
function gridField(id,now=Date.now()){
 const g=surface?.grid,t=g?.times?.[id]*1000;if(!g||!finite(t)||t>now||now-t>75*MIN||!g.fields[id])return null;
 if(!grids.has(id)){const b=atob(g.fields[id]),a=new Float32Array(g.nx*g.ny);for(let i=0;i<a.length;i++){const v=(b.charCodeAt(2*i)|b.charCodeAt(2*i+1)<<8)<<16>>16;a[i]=v===g.missing?NaN:v*g.scale;}grids.set(id,{grid:g,values:a,time:t});}return grids.get(id);
}
function gridValue(id,point,now=Date.now()){const f=gridField(id,now);if(!f)return NaN;const g=f.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);return x>=0&&x<g.nx&&y>=0&&y<g.ny?f.values[y*g.nx+x]:NaN;}
function validGrid(g){return g&&Number.isInteger(g.nx)&&Number.isInteger(g.ny)&&g.nx>0&&g.ny>0&&g.nx*g.ny<=2000000&&finite(g.west)&&finite(g.south)&&g.step>0&&g.step<=.1;}
function validTime(d,t,now,max){return d?.schema===1&&finite(d.generated)&&d.generated*1000<=now+MIN&&finite(t)&&t*1000<=now&&now-t*1000<=max&&d.generated>=t;}
function analysisPacket(d,now){const g=d?.grid;if(!validTime(d,d?.run,now,150*MIN)||d.product!=='ruc-surface-map'||!validGrid(g)||g.scale!==.1||g.missing!==-32768||!['temp2','dew','wind','winddir','rh2'].every(k=>typeof d.fields?.[k]==='string'&&d.fields[k].length===4*Math.ceil(g.nx*g.ny*2/3)))throw Error('invalid analysis map');return d;}
// The existing archive sidecar is generated from the exact same native
// cells as the live map. Only a co-timed, co-registered gust field with an
// explicit valid reporting interval is eligible for the current map.
function analysisGustPacket(d,primary,now){
 const g=primary?.grid,p=d?.fields?.gust;
 if(!primary||!validTime(d,d?.run,now,150*MIN)||d.product!=='ruc-history-map-extras'||d.run!==primary.run||d.generated!==primary.generated||!validGrid(d.grid)||Object.keys(g).some(k=>d.grid?.[k]!==g[k])||!validHistoryGust(d.gust,d.run)||typeof p!=='string'||p.length!==4*Math.ceil(g.nx*g.ny*2/3))throw Error('invalid or mismatched RUC gust sidecar');
 const b=atob(p),a=new Float32Array(g.nx*g.ny);if(b.length!==a.length*2)throw Error('invalid RUC gust bytes');
 let n=0;for(let i=0;i<a.length;i++){const v=(b.charCodeAt(2*i)|b.charCodeAt(2*i+1)<<8)<<16>>16;if(v!==g.missing&&(v<0||v>3000))throw Error('invalid RUC gust value');a[i]=v===g.missing?NaN:v*g.scale;if(v!==g.missing)n++;}
 if(!n)throw Error('empty RUC gust map');
 return {run:d.run,generated:d.generated,grid:g,values:a,time:d.run*1000,kind:'analysis',source:'DWD ICON-D2-RUC · '+(d.gust.intervalMinutes===60?'Böenmaximum der vorangegangenen Stunde':'Diagnostizierte Böe zum Gültigkeitszeitpunkt'),gustInterval:d.gust.intervalMinutes,gustStart:d.run*1000-d.gust.intervalMinutes*MIN};
}
async function refreshAnalysisGust(onChange){
 const primary=analysis;if(!primary)return;
 const key=primary.run+'/'+primary.generated,now=Date.now();
 if(analysisGust?.run===primary.run&&analysisGust.generated===primary.generated||gustAttemptKey===key&&now-gustAttemptTime<5*MIN)return;
 gustAttemptKey=key;gustAttemptTime=now;
 try{const field=await fetchPacket('mobile-live-data','history-source.json.gz',(d,t)=>analysisGustPacket(d,primary,t));if(analysis!==primary)return;analysisGust=field;delete loadErrors.gustAnalysis;revision++;onChange?.();}
 catch(e){/* Optional sidecar failure must not invalidate the core fields. */loadErrors.gustAnalysis={at:Date.now(),message:String(e?.message||e).slice(0,180)};}
}
function satellitePacket(d,now){const g=d?.grid;if(!validTime(d,d?.time,now,45*MIN)||d.product!=='DWD-METEOSAT-CTH'||!validGrid(g)||typeof d.cloud!=='string'||d.cloud.length!==4*Math.ceil(g.nx*g.ny/3))throw Error('invalid satellite cloud mask');return d;}
function gridWindHeightLabel(g){
 const h=g?.windHeightProvenance;
 if(!h||!Number.isInteger(h.stations)||!Number.isInteger(h.known)||h.known<=0||h.known>h.stations||!finite(h.minM)||!finite(h.maxM)||h.minM<.1||h.maxM>100||h.minM>h.maxM)return {label:'Messhöhen nicht bestätigt',nominal10m:false};
 return {label:(h.minM===h.maxM?'Messhöhe '+heightText(h.minM):'Messhöhen '+h.minM.toLocaleString('de-DE',{maximumFractionDigits:2})+'–'+heightText(h.maxM))+(h.known<h.stations?' · weitere Messhöhen nicht bestätigt':''),nominal10m:h.known===h.stations&&h.minM>=9.5&&h.maxM<=10.5};
}
function mapField(id,now=Date.now()){
 if(id==='gust'&&analysis&&analysisGust?.run===analysis.run&&analysisGust.generated===analysis.generated&&now>=analysisGust.time&&now-analysisGust.time<=150*MIN){
  const f=analysisGust;return now-f.time>90*MIN?{...f,stale:true,source:f.source+' · älter als 90 Min.'}:f;
 }
 if(id!=='gust'&&analysis&&now-analysis.run*1000<=150*MIN&&now>=analysis.run*1000&&analysis.fields[id]){
  if(!mapGrids.has(id)){const g=analysis.grid,b=atob(analysis.fields[id]),a=new Float32Array(g.nx*g.ny);for(let i=0;i<a.length;i++){const v=(b.charCodeAt(2*i)|b.charCodeAt(2*i+1)<<8)<<16>>16;a[i]=v===g.missing?NaN:v*g.scale;}mapGrids.set(id,{grid:g,values:a,time:analysis.run*1000,kind:'analysis',source:'DWD ICON-D2-RUC · +0 h · messdatengestützte Analyse'});}const f=mapGrids.get(id);return now-f.time>90*MIN?{...f,stale:true,source:f.source+' · älter als 90 Min.'}:f;
 }
 const f=gridField(id,now),height=id==='wind'?gridWindHeightLabel(f?.grid):null;
 return f?{...f,kind:'observation',source:'DWD SYNOP · räumliche Beobachtungsanalyse'+(height?' · '+height.label:''),...(height?{nominal10m:height.nominal10m}:{})}:null;
}
function cloudField(now=Date.now()){
 if(!satellite||now-satellite.time*1000>45*MIN||now<satellite.time*1000)return null;
 if(!cloudGrid){const g=satellite.grid,b=atob(satellite.cloud),a=new Float32Array(g.nx*g.ny);for(let i=0;i<a.length;i++){const v=b.charCodeAt(i);a[i]=v<=100?v:NaN;}cloudGrid={grid:g,values:a,time:satellite.time*1000,kind:'satellite',source:'DWD / EUMETSAT · Meteosat CTH'};}return cloudGrid;
}
// A compact point check of the actual CTH opacity values. The mask can show
// opaque clouds aloft, but cannot prove surface fog or a low cloud base.
function opaqueSatelliteCloudAt(point,now=Date.now()){
 if(!satellite||!Array.isArray(point)||point.length<2||!point.every(finite)||!finite(now))return null;
 const time=satellite.time*1000;if(!finite(time)||time>now||now-time>45*MIN)return null;
 const {grid:g,cloud}=satellite,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);
 if(x<1||x>=g.nx-1||y<1||y>=g.ny-1)return null;
 try{
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
   const n=j*g.nx+i,start=Math.floor(n/3)*4,v=atob(cloud.slice(start,start+4)).charCodeAt(n%3);
   if(!finite(v)||v<90||v>100)return null;
  }
 }catch{return null;}
 return {time,source:'DWD / EUMETSAT · Meteosat CTH · zusammenhängende Wolken im Satellitenbild'};
}
function sampleField(f,point){if(!f)return NaN;const g=f.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);return x>=0&&x<g.nx&&y>=0&&y<g.ny?f.values[y*g.nx+x]:NaN;}
// Separate, actual station reports for the clicked raster cell. This uses
// the same cell selection as sampleField/realModelValue, not a nearest-site
// search. It neither changes the grid nor calls the spatial interpolator.
function stationCellMeasurements(grid,point,id,now=Date.now()){
 if(!surface||!validGrid(grid)||!Array.isArray(point)||point.length!==2||!point.every(finite)||!finite(now)||
  surface.generated*1000>now||now-surface.generated*1000>3*H||!['temp2','wind','gust'].includes(id)||
  id==='temp2'&&surface.temperatureSensorHeightM!==2)return [];
 const ix=lon=>Math.round((lon-grid.west)/grid.step),iy=lat=>Math.round((lat-grid.south)/grid.step),x=ix(point[0]),y=iy(point[1]);
 if(x<0||x>=grid.nx||y<0||y>=grid.ny)return [];
 // Cache only the rows physically in this cell (not their age-dependent
 // values), so repeated map repaints avoid scanning the rolling archive.
 const key=['station-cell',revision,grid.west,grid.south,grid.step,grid.nx,grid.ny,x,y].join('/');
 let rows=memo.get(key);
 if(rows===undefined){rows=surface.rows.filter(r=>ix(r.lon)===x&&iy(r.lat)===y).sort((a,b)=>b.time-a.time||a.id.localeCompare(b.id));memo.set(key,rows);if(memo.size>24)memo.delete(memo.keys().next().value);}
 const found=[],seenIds=new Set(),seenSites=new Set();
 const limits=stationFields[id];
 for(const r of rows){
  const time=r.time*1000,site=[r.lon,r.lat,r.height].join('/');
  if(time>now||now-time>75*MIN||r.height< -100||r.height>3200||seenIds.has(r.id)||seenSites.has(site))continue;
  let value=r.values[id],intervalMinutes=null,sensorHeightM=isWindMeasurement(id)?windSensorHeight(r,id):null;
  const e=r.gustEvidence;
  if(id==='gust'){
   if(!e||!gustEvidenceValid(r))continue;
   if([10,30,60].includes(e.durationMinutes))intervalMinutes=e.durationMinutes;
   else if(finite(e.hourlyKmh)){value=e.hourlyKmh;intervalMinutes=60;sensorHeightM=windSensorHeight(r,'gustHourly');}
   else continue; // An unidentified report interval is not a map measurement comparison.
  }
  if(!finite(value)||value<limits[0]||value>limits[1])continue;
  const hourlyKmh=id==='gust'&&intervalMinutes!==60&&finite(e?.hourlyKmh)?e.hourlyKmh:undefined;
  const hourlyHeightM=hourlyKmh===undefined?null:windSensorHeight(r,'gustHourly');
  found.push({id:r.id,name:r.name,lon:r.lon,lat:r.lat,height:r.height,time,value,intervalMinutes,...(sensorHeightM===null?{}:{sensorHeightM}),...(hourlyKmh===undefined?{}:{hourlyKmh,...(hourlyHeightM===null?{}:{hourlyHeightM})})});
  seenIds.add(r.id);seenSites.add(site);
 }
 return found;
}
function mapValue(id,point,now=Date.now()){return sampleField(mapField(id,now),point);}
function dewpointFromHumidity(t,rh){
 if(!finite(t)||!finite(rh)||t< -60||t>60||rh<1||rh>100)return NaN;
 const gamma=Math.log(rh/100)+17.62*t/(243.12+t),v=243.12*gamma/(17.62-gamma);
 return finite(v)&&v<=t+.2?v:NaN;
}
function fogPotential(t,dew,rh,wind){return [t,dew,wind].every(finite)&&t-dew>=-.5&&t-dew<=1&&wind>=0&&wind<=12&&(!finite(rh)||rh>=94);}
// A visibility sensor measures range, not the cause. Only an explicit,
// sufficiently local report confirms fog or rime.
function stationFog(r){const v=r.values;return v.fog===1&&(!finite(v.visibility)||v.visibility<=1000);}
// Explicit local warning matrix, separate from the broader fog diagnosis.
// A missing measurement must not acquire an intensity level.
function fogWarningLevel(visibility){return !finite(visibility)||visibility<0||visibility>500?0:visibility<50?3:visibility<150?2:1;}
// Independent present-weather reports remain at the station. A newer
// incomplete report supersedes an older observation without implying all-clear.
function reportedFreezingPrecipitation(packet,now=Date.now()){
 if(packet?.product!=='DWD-SYNOP-observations'||!finite(packet.generated)||!finite(now)||packet.generated*1000>now||now-packet.generated*1000>3*H||!Array.isArray(packet.rows))return [];
 return latestRows(packet.rows,now,60*MIN).filter(r=>r.values?.freezingPrecipitationReportMinutes===0||r.values?.freezingPrecipitationReportMinutes===10);
}
let freezingCache=null;
function freezingPrecipitationStations(now=Date.now()){
 // surfacePacket rejects future station times at load. Only a new
 // packet or a real expiry can change this result in forward time.
 if(freezingCache?.packet!==surface||now<freezingCache.start||now>freezingCache.until){
  const rows=reportedFreezingPrecipitation(surface,now),generated=(surface?.generated??-Infinity)*1000;
  let until=!surface?Infinity:now<generated?generated-1:now>generated+3*H?Infinity:generated+3*H;
  for(const r of rows)until=Math.min(until,r.time*1000+60*MIN);
  freezingCache={packet:surface,start:now,until,rows};
 }
 return freezingCache.rows;
}
function fogStations(now=Date.now()){return surface?latestRows(surface.rows,now,60*MIN).filter(stationFog):[];}
function stationFogAt(rows,point,height,now=Date.now()){
 const candidates=nearby(latestRows(rows,now,60*MIN),point,height,1.5).filter(x=>heightMatches(x,height));
 // A nearby fog report is not direct evidence when the height of the
 // queried terrain is unknown. An actual measurement-site click is exempt.
 const direct=candidates.find(x=>stationFog(x.r)&&(sameSite(x)||finite(height)));
 if(direct){const r=direct.r,rime=r.values.fogRime===1;
  let previous=null;
  for(const sample of rows)if(sample.id===r.id&&sample.lon===r.lon&&sample.lat===r.lat&&sample.height===r.height&&
   sample.time<=r.time-15*60&&sample.time>=r.time-75*60&&finite(sample.values.visibility)&&sample.values.visibility>=0&&(!previous||sample.time>previous.time))previous=sample;
  const vis=r.values.visibility,before=previous?.values.visibility;
  // Only repeated, station-confirmed fog with finite local visibility
  // supports persistence. A substantial visibility recovery or drying
  // leaves the ordinary forecast intact; wind speed alone is not a veto.
  const spread=v=>finite(v.temp2)&&finite(v.dew)?v.temp2-v.dew:NaN;
  const ttd=spread(r.values),oldTtd=previous?spread(previous.values):NaN;
  const liftTrend=previous&&stationFog(previous)&&finite(vis)&&vis>=0?
   vis>=Math.max(before+100,2*before)||finite(ttd)&&finite(oldTtd)&&ttd>=1.2&&ttd-oldTtd>=.7:null;
  return {state:'observed',time:r.time*1000,visibility:vis,rime,liftTrend,source:'DWD SYNOP · '+r.name+' · '+(rime?'Nebel mit Reifbildung gemeldet':'lokale Nebelmeldung')+(!sameSite(direct)?' · Messstation '+Math.round(direct.d*1000)+' m entfernt auf '+Math.round(r.height)+' m Höhe':'')};}
 const unqualified=candidates.find(x=>stationFog(x.r));
 if(unqualified){const r=unqualified.r;return {state:'risk',time:r.time*1000,visibility:r.values.visibility,source:'DWD SYNOP · '+r.name+' · Nebel an Messstation '+Math.round(unqualified.d*1000)+' m entfernt auf '+Math.round(r.height)+' m Höhe bestätigt; Geländehöhe am gewählten Ort nicht bestätigt'};}
 const reported=candidates.find(x=>x.r.values.fog===1&&x.r.values.visibility>1000);
 if(reported){const r=reported.r;return {state:'risk',time:r.time*1000,visibility:r.values.visibility,source:'DWD SYNOP · '+r.name+' · Nebel gemeldet, Sicht über 1000 m; örtliche Nebelbänke möglich'};}
 const reduced=candidates.find(({r:{values:v}})=>finite(v.visibility)&&v.visibility<=1000&&!(v.phase>=2)&&finite(v.temp2)&&finite(v.dew)&&v.temp2-v.dew<=1&&v.temp2-v.dew>=-.5);
 if(reduced){const r=reduced.r;return {state:'risk',time:r.time*1000,visibility:r.values.visibility,source:'DWD SYNOP · '+r.name+' · geringe Messsicht, Ursache nicht bestätigt'};}
 const near=candidates.find(({r:{values:v}})=>!(v.phase>=2)&&fogPotential(v.temp2,v.dew,v.rh2,v.wind));
 if(near)return {state:'risk',time:near.r.time*1000,source:'DWD SYNOP · '+near.r.name+' · nahezu gesättigte Luft und schwacher Wind; Nebel möglich, nicht bestätigt'};
 return null;
}
function fogAt(point,height,now=Date.now()){
 const station=surface?stationFogAt(surface.rows,point,height,now):null;
 if(station)return station;
 const a=['temp2','dew','rh2','wind'].map(k=>mapField(k,now));
 const [tf,df,rhf,wf]=a;
 if([tf,rhf,wf].every(f=>f?.kind==='analysis'&&!f.stale&&f.time===tf.time)){
  const t=sampleField(tf,point),rh=sampleField(rhf,point),wind=sampleField(wf,point);
  const dew=df?.kind==='analysis'&&!df.stale&&df.time===tf.time?sampleField(df,point):NaN;
  const d=finite(dew)?dew:dewpointFromHumidity(t,rh);
  if(fogPotential(t,d,rh,wind))return {state:'risk',time:tf.time,source:'ICON-D2-RUC · nahezu gesättigte Luft, Taupunkt '+(finite(dew)?'modellanalysiert':'aus Temperatur und relativer Feuchte berechnet')+' und schwacher Wind; besonders in Muldenlagen möglich, nicht beobachtet'};
 }
 return null;
}
function cellAmount(packet,r,point){
 const g=packet.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);if(x<0||x>=g.nx||y<0||y>=g.ny)return NaN;
 if(r.encoding==='row-rle-v1'){try{const b=atob(r.rows[y]);let pos=0,value=NaN;if(b.length%4)return NaN;for(let i=0;i<b.length;i+=4){const count=b.charCodeAt(i)|b.charCodeAt(i+1)<<8,v=(b.charCodeAt(i+2)|b.charCodeAt(i+3)<<8)<<16>>16;if(!count)return NaN;if(x>=pos&&x<pos+count)value=v<0?NaN:v*g.scale;pos+=count;}return pos===g.nx?value:NaN;}catch{return NaN}}
 const n=(y*g.nx+x)*2,start=Math.floor(n/3)*4,b=atob(r.amount.slice(start,start+8)),i=n%3,v=(b.charCodeAt(i)|b.charCodeAt(i+1)<<8)<<16>>16;return v<0?NaN:v*g.scale;
}
// The delayed gauge-adjusted RW hour is shown separately. It may
// disagree with RY; neither comparison nor an unavailable value clears a warning.
function radarHourEvidence(packet,point,now=Date.now()){
 if(!packet?.grid||!Array.isArray(packet.intervals)||!Array.isArray(point)||!point.every(finite))return null;
 const raw=rollingRawHourAt(packet,point,now);
 const r=packet.intervals.findLast(r=>r.product==='RW'&&r.end-r.start===3600&&r.end%3600===0&&r.end*1000<=now&&now-r.end*1000<=100*MIN);
 const mm=r?cellAmount(packet,r,point):NaN;
 const corrected=finite(mm)&&mm>=0?{amountMm:mm,start:r.start*1000,end:r.end*1000,source:'DWD RADOLAN RW · angeeichte Stundenanalyse',phaseConfirmed:false}:null;
 return raw||corrected?{raw,corrected,sameWindow:!!(raw&&corrected&&raw.start===corrected.start&&raw.end===corrected.end)}:null;
}
// Exact same 60-minute interval and same radar raster cell; no spatial
// extrapolation or use of a partially covered station series. A 60-minute
// original report takes precedence over six complete 10-minute reports.
// This evidence does not confirm liquid phase or create a warning level.
function stationGaugeEvidence(packet,radarGrid,point,reference,now=Date.now()){
 const q=packet?.stationPrecipitation,g=radarGrid;if(!q||!g||!Array.isArray(point)||point.length!==2||!point.every(finite)||!reference||!Number.isSafeInteger(reference.start)||!Number.isSafeInteger(reference.end)||reference.end-reference.start!==H||reference.end>now||now-reference.end>95*MIN||!Number.isInteger(packet.generated)||(validatedStationPrecipitation.get(q)!==packet.generated&&!validStationPrecipitation(q,packet.generated)))return null;
 const cell=(lon,lat)=>{const x=Math.round((lon-g.west)/g.step),y=Math.round((lat-g.south)/g.step);return x>=0&&x<g.nx&&y>=0&&y<g.ny?y*g.nx+x:-1};
 const index=cell(...point);if(index<0)return null;
 const sites=new Map();for(const r of q.records){if(r.retrievedAt*1000>now||r.start*1000<reference.start||r.end*1000>reference.end||cell(r.lon,r.lat)!==index)continue;const d=distance(r,point);if(d>1.5)continue;
  const key=JSON.stringify([r.lon,r.lat,r.height]);if(!sites.has(key))sites.set(key,{d,records:[]});sites.get(key).records.push(r);
 }
 const candidates=[];for(const site of sites.values()){
  const direct=site.records.find(r=>r.durationMinutes===60&&r.start*1000===reference.start&&r.end*1000===reference.end);
  if(direct){candidates.push({amountMm:direct.amountMm,distanceKm:site.d,coverage:'reported-hour',start:reference.start,end:reference.end});continue;}
  const parts=site.records.filter(r=>r.durationMinutes===10).sort((a,b)=>a.start-b.start);
  if(parts.length!==6||parts[0].start*1000!==reference.start||parts[5].end*1000!==reference.end||parts.some((r,i)=>i>0&&(parts[i-1].end!==r.start||r.sensorHeightM!==parts[0].sensorHeightM)))continue;
  candidates.push({amountMm:parts.reduce((s,r)=>s+r.amountMm,0),distanceKm:site.d,coverage:'six-measured-intervals',start:reference.start,end:reference.end});
 }
 candidates.sort((a,b)=>a.distanceKm-b.distanceKm);return candidates[0]||null;
}
function observedIntervals(point,start,end){
 if(!radar||!point)return [];
 return radar.intervals.filter(r=>r.start*1000>=start&&r.end*1000<=end).map(r=>({start:r.start*1000,end:r.end*1000,amount:cellAmount(radar,r,point),source:'DWD RADOLAN '+r.product}));
}
function accumulation(point,start,end){
 const rows=observedIntervals(point,start,end);let cursor=start,sum=0,covered=0,gaps=0;
 for(const r of rows){if(r.start!==cursor)gaps++;cursor=r.end;if(finite(r.amount)){sum+=r.amount;covered+=r.end-r.start;}else gaps++;}
 return {sum:covered?sum:NaN,covered,through:cursor,complete:covered===end-start&&!gaps&&cursor===end,rows};
}
function combineDayTemperature(observed,future,now){
 const samples=[...observed.filter(x=>x.time<=now).map(x=>({start:x.time,end:x.time,temperature:x.temperature,observed:true})),...future.filter(x=>x.end>now&&finite(x.temperature)&&!x.observed)];
 const valid=samples.filter(x=>finite(x.temperature));return {hi:valid.length?Math.max(...valid.map(x=>x.temperature)):NaN,lo:valid.length?Math.min(...valid.map(x=>x.temperature)):NaN,maxHour:valid.reduce((a,b)=>!a||b.temperature>a.temperature?b:a,null),minHour:valid.reduce((a,b)=>!a||b.temperature<a.temperature?b:a,null),observedCount:observed.length};
}
async function decodedPacket(bytes,decode){const b=new Uint8Array(bytes),d=b[0]===31&&b[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(bytes));return decode(d,Date.now());}
async function fetchPacket(branch,file,decode,withBytes=false){const r=await fetch(URL+branch+'/'+file+'?t='+Math.floor(Date.now()/MIN),{signal:AbortSignal.timeout(18000),cache:'default'});if(!r.ok)throw Error('HTTP '+r.status);const bytes=await r.arrayBuffer(),data=await decodedPacket(bytes,decode);return withBytes?{data,bytes}:data}
// Reuse only the last validated observation packet when GitHub is slow or
// unavailable on reload. It has its original scientific times and missing
// mask; the interval ledger still marks any newer uncovered slots missing.
// No extra HTTP request, no forecast as observation, no location cache.
const radarHistoryCacheKey='/__radar-cache/history-v1';
let radarHistoryCacheStarted=false;
async function restoreRadarHistory(accept){
 if(radarHistoryCacheStarted||typeof caches==='undefined')return;
 radarHistoryCacheStarted=true;
 try{const c=await caches.open('wetter-live-radar-v1'),r=await c.match(radarHistoryCacheKey);if(!r)return;const bytes=await r.arrayBuffer();if(bytes.byteLength>32*1024*1024)return;accept('radar',await decodedPacket(bytes,radarPacket));}catch{}
}
async function persistRadarHistory(data,bytes){
 if(typeof caches==='undefined'||bytes.byteLength>32*1024*1024)return;
 try{const c=await caches.open('wetter-live-radar-v1'),old=await c.match(radarHistoryCacheKey),end=observationSnapshotTime('radar',data),prior=Number(old?.headers.get('X-WetterNah-Data-Time')),generated=Number(old?.headers.get('X-WetterNah-Generated'));
  if(radar!==data||prior>end||prior===end&&generated>=data.generated)return;
  await c.put(radarHistoryCacheKey,new Response(bytes,{headers:{'X-WetterNah-Data-Time':String(end),'X-WetterNah-Generated':String(data.generated)}}));
 }catch{}
}
// Compare identical products by observation/run time before arrival time.
// Ordered RADOLAN intervals are validated before the newest end is used.
function observationSnapshotTime(kind,d){
 if(kind==='satellite')return d.time;
 if(kind==='analysis')return d.run;
 if(kind==='radar')return d.intervals.at(-1)?.end;
 return d.generated; // SYNOP is a rolling multi-station packet.
}
function acceptSnapshot(kind,next,previous){
 const time=observationSnapshotTime(kind,next);
 if(!finite(time)||time>next.generated)throw Error('invalid observation snapshot time');
 if(!previous)return true;
 const previousTime=observationSnapshotTime(kind,previous);
 return time>previousTime||time===previousTime&&next.generated>previous.generated;
}
function refresh(onChange,force=false){
 if(request)return request;if(!force&&Date.now()-lastCheck<2*MIN)return;lastCheck=Date.now();
 const accept=(kind,d)=>{const old={surface,radar,analysis,satellite}[kind];if(!acceptSnapshot(kind,d,old))return false;if(kind==='surface'){surface=d;grids.clear();}else if(kind==='radar')radar=d;else if(kind==='analysis'){analysis=d;analysisGust=null;mapGrids.clear();}else{satellite=d;cloudGrid=null;}revision++;memo.clear();onChange?.();return true;};
 request=Promise.allSettled([fetchPacket('mobile-observed-surface','surface-observations.json.gz',surfacePacket).then(d=>accept('surface',d)),fetchPacket('mobile-radar-history','radar-history.json.gz',radarPacket,true).then(async({data,bytes})=>{if(accept('radar',data))await persistRadarHistory(data,bytes)}),fetchPacket('mobile-live-data','analysis-map.json.gz',analysisPacket).then(async d=>{accept('analysis',d);await refreshAnalysisGust(onChange)}),fetchPacket('mobile-satellite-cloud','satellite-cloud.json.gz',satellitePacket).then(d=>accept('satellite',d)),restoreRadarHistory(accept)]).then(results=>{for(let i=0;i<sourceNames.length;i++){const r=results[i],name=sourceNames[i];if(r.status==='fulfilled')delete loadErrors[name];else loadErrors[name]={at:Date.now(),message:String(r.reason?.message||r.reason).slice(0,180)};}}).finally(()=>{request=null});return request;
}
function diagnostics(now=Date.now()){
 const packets={surface,radar,analysis,satellite};
 const newestSurface=surface?.rows.reduce((t,r)=>Object.values(r.values).some(finite)?Math.max(t,r.time):t,-Infinity);
 const time={surface:newestSurface,radar:radar?.intervals.at(-1)?.end,analysis:analysis?.run,satellite:satellite?.time};
 const sources=Object.fromEntries(sourceNames.map(name=>{
  const t=Number.isFinite(time[name])?time[name]*1000:null;
  return [name,{loaded:!!packets[name],dataTime:t,publishedAt:finite(packets[name]?.generated)?packets[name].generated*1000:null,ageMinutes:t===null?null:Math.max(0,Math.round((now-t)/60000)),error:loadErrors[name]||null}];
 }));
 sources.gustAnalysis={loaded:!!analysisGust,dataTime:analysisGust?.time??null,publishedAt:analysisGust?.generated*1000||null,ageMinutes:analysisGust?Math.max(0,Math.round((now-analysisGust.time)/MIN)):null,error:loadErrors.gustAnalysis||null};
 return {lastCheckedAt:lastCheck||null,pending:!!request,sources};
}
const api={refresh,analysisGustPacket,refreshHistoricalMap,historicalMap,validateHistoricalMap,refreshPointHistory,pointHistory,historyPacket,historyManifest,localHistoricalSurface,diagnostics,current,snowDepthAt,phaseAt,series,localTemperatureSeries,temperatureAt,gridField,gridValue,mapField,mapValue,stationCellMeasurements,cloudField,opaqueSatelliteCloudAt,sampleField,analysisPacket,satellitePacket,fogPotential,dewpointFromHumidity,fogAt,stationFogAt,fogStations,reportedFreezingPrecipitation,freezingPrecipitationStations,stationFog,fogWarningLevel,observedIntervals,accumulation,combineDayTemperature,interpolate,latestRows,surfacePacket,radarPacket,cellAmount,rollingRawHourAt,radarHourEvidence,stationGaugeEvidence,stationGaugeAt:(p,ref,now)=>stationGaugeEvidence(surface,radar?.grid,p,ref,now),radarHourAt:(p,now)=>radarHourEvidence(radar,p,now),radarQualityEvidence,radarQualityAt:(p,time,rate,now)=>radarQualityEvidence(radar,p,time,rate,now),rollingRainAt:(p,now)=>rollingRawHourAt(radar,p,now),get revision(){return revision},get surface(){return surface},get radar(){return radar}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WeatherObservation=api;
})(globalThis);
