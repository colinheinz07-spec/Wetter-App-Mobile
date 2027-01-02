(function(){
const uiPaths={pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',chevron:'<path d="m6 9 6 6 6-6"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',weather:'<path d="M12 2v2m-8 8H2m3-7 1.5 1.5M20 20H8a4 4 0 0 1-.7-7.9 6 6 0 0 1 11.2 1.1A3.5 3.5 0 0 1 20 20Z"/><path d="M8 9a4 4 0 0 1 6-3"/>',road:'<path d="M8 3 5 21M16 3l3 18M12 3v3m0 4v4m0 4v3"/>',map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',alert:'<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5m0 3h.01"/>',chart:'<path d="M4 4v16h16M7 14l4-4 4 3 5-7"/>',wind:'<path d="M3 8h12a3 3 0 1 0-3-3M3 12h16a2.5 2.5 0 1 1-2.5 2.5M3 16h8a3 3 0 1 1-3 3"/>',drop:'<path d="M12 3c-2 4-7 8-7 12a7 7 0 0 0 14 0c0-4-5-8-7-12Z"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',pressure:'<circle cx="12" cy="12" r="9"/><path d="m12 12 4-4M6 12h1m10 0h1M12 6v1"/>',eye:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>'};
const ui=(name,size=20,cls='')=>'<svg class="'+cls+'" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+uiPaths[name]+'</svg>';
const weather=(key,label='',tooltip='',windLevel,stormLevel=0,detail={})=>WeatherIcons.render(key,label,tooltip,windLevel,stormLevel,detail);
const el=id=>document.getElementById(id);
const locations=[{"name":"Berlin","region":"Berlin","offset":0},{"name":"Hamburg","region":"Hamburg","offset":1},{"name":"München","region":"Bayern","offset":-1},{"name":"Köln","region":"Nordrhein-Westfalen","offset":3},{"name":"Frankfurt am Main","region":"Hessen","offset":2},{"name":"Stuttgart","region":"Baden-Württemberg","offset":2},{"name":"Dresden","region":"Sachsen","offset":-1},{"name":"Leipzig","region":"Sachsen","offset":0}];
const hours=[
 ['Jetzt',7,'05_stark_bewoelkt',10,0,18,35],['13 Uhr',8,'03_leicht_bewoelkt',5,0,17,32],['14 Uhr',8,'02_heiter',5,0,16,29],['15 Uhr',7,'04_wolkig',10,0,18,34],['16 Uhr',6,'16_schauer_1',45,.4,20,41],['17 Uhr',5,'12_regen_2',75,1.2,20,42],['18 Uhr',4,'65_regen_nacht',65,.7,19,38],['19 Uhr',4,'09_nachts_wolkig',20,0,17,32],['20 Uhr',3,'08_nachts_leicht_bewoelkt',10,0,13,24],['21 Uhr',2,'07_klare_nacht',5,0,10,18],['22 Uhr',1,'08_nachts_leicht_bewoelkt',5,0,8,15],['23 Uhr',1,'43_nebel',10,0,7,14]
];
const days=[
 ['Heute','15.11.',1,8,'05_stark_bewoelkt','Wolkig, später einzelne Regenschauer.',[['Vormittag',5,'05_stark_bewoelkt',10],['Nachmittag',8,'16_schauer_1',60],['Abend',4,'65_regen_nacht',65],['Nacht',1,'08_nachts_leicht_bewoelkt',10]]],
 ['Montag','16.11.',-1,5,'28_schneeregen_1','Kühl, zeitweise Schneeregen; morgens und in den frühen Abendstunden örtliche Glätte, besonders auf Nebenstrecken.',[['Vormittag',1,'28_schneeregen_1',70],['Nachmittag',5,'04_wolkig',25],['Abend',1,'27_schneeschauer_nacht',45],['Nacht',-1,'07_klare_nacht',10]]],
 ['Dienstag','17.11.',-2,4,'02_heiter','Nach frostiger Nacht zeitweise Sonnenschein.',[['Vormittag',0,'02_heiter',5],['Nachmittag',4,'01_sonnig',0],['Abend',0,'07_klare_nacht',0],['Nacht',-2,'07_klare_nacht',0]]],
 ['Mittwoch','18.11.',-1,3,'22_schnee_3','Vorübergehend Schneefall, örtlich kräftiger.',[['Vormittag',0,'21_schnee_2',80],['Nachmittag',3,'22_schnee_3',85],['Abend',1,'64_schneefall_nacht',70],['Nacht',-1,'09_nachts_wolkig',30]]],
 ['Donnerstag','19.11.',-2,5,'04_wolkig','Wechselnd bewölkt und überwiegend trocken.',[['Vormittag',0,'03_leicht_bewoelkt',10],['Nachmittag',5,'04_wolkig',20],['Abend',1,'09_nachts_wolkig',10],['Nacht',-2,'08_nachts_leicht_bewoelkt',5]]],
 ['Freitag','20.11.',1,8,'13_regen_3','Meist bedeckt mit zeitweiligem Regen.',[['Vormittag',3,'12_regen_2',80],['Nachmittag',8,'13_regen_3',90],['Abend',5,'65_regen_nacht',75],['Nacht',1,'10_nachts_bedeckt',40]]],
 ['Samstag','21.11.',4,10,'03_leicht_bewoelkt','Milder, zeitweise freundlich.',[['Vormittag',5,'04_wolkig',20],['Nachmittag',10,'02_heiter',10],['Abend',7,'09_nachts_wolkig',10],['Nacht',4,'08_nachts_leicht_bewoelkt',5]]]
];
let location=locations[0], selectedHour=0, openDay=-1, openPeriod=-1, activePage='weather', mapRegion='Deutschland', mapLayer='temp2';
const degrees=n=>n+location.offset+'°';
const metric=(icon,label,value,unit)=>'<div class="metric"><div class="metric-label">'+ui(icon,13)+label+'</div><strong>'+value+' <span>'+unit+'</span></strong></div>';
const simpleMetric=(icon,label,value,unit,desc)=>'<article class="mini"><div class="label">'+ui(icon,15)+label+'</div><b>'+value+' <span>'+unit+'</span></b><p>'+desc+'</p></article>';
const warningContent=()=>ui('alert',25)+'<div><b>Glättegefahr · Montag</b><div class="warning-window">05–09 Uhr &amp; 17–20 Uhr</div><p>Örtlich glatte Fahrbahnen, besonders auf Nebenstrecken und Brücken. Stufe 2 · Demo</p></div>';
const parameterValue=([label,value,unit='',desc=''])=>'<div class="parameter-value"><div class="p-label">'+label+'</div><strong>'+value+(unit?' <span>'+unit+'</span>':'')+'</strong>'+(desc?'<div class="p-desc">'+desc+'</div>':'')+'</div>';
const parameterGroup=([title,icon,items],i)=>'<details class="parameter-group" '+(i===0?'open':'')+'><summary><span class="group-icon">'+ui(icon,17)+'</span><span class="group-title">'+title+'</span><span class="group-count">'+items.length+' Werte</span>'+ui('chevron',16,'chev')+'</summary><div class="parameter-grid">'+items.map(parameterValue).join('')+'</div></details>';
const currentGroups=()=>{const now=homeCurrentSample();return [
 ['Temperatur & Feuchtigkeit','sun',[
  ['Lufttemperatur (2 m)',now.temp,'°C','Aktuell'],['Gefühlte Temperatur',now.feels,'°C','Windkühle'],['Taupunkt',now.temp-3,'°C','2 m'],['Relative Feuchtigkeit',81,'%'],['Lufttemperatur (5 cm)',now.temp-2,'°C','Knapp über Grund'],['Bodentemperatur (5 cm Tiefe)',now.temp-1,'°C'],['Temperatur (850 hPa)',-2,'°C','Freie Atmosphäre']
 ]],
 ['Niederschlag','drop',[
  ['Niederschlag aktuell',fmt(now.rate),'mm/h'],['Letzte 6 Stunden','0,0','mm'],['Letzte 24 Stunden','1,4','mm'],['Heute · 24 h','2,3','mm','Prognosesumme'],['Niederschlagswahrsch.','10','%','Aktuelle Stunde'],['Niederschlagsart',now.type==='none'?'Trocken':now.condition,'','Aktuell']
 ]],
 ['Wind & Luftdruck','wind',[
  ['Mittlerer Wind (10 m)',now.wind,'km/h'],['Windböen (10 m)',now.gust,'km/h'],['Windrichtung',Math.round(now.direction),'°'],['Luftdruck (NN)',1017,'hPa'],['Drucktendenz','+2','hPa/3 h'],['Wind (850 hPa)',42,'km/h']
 ]],
 ['Wolken, Nebel & Sicht','eye',[
  ['Gesamtbewölkung',85,'%'],['Tiefe Bewölkung',75,'%'],['Mittelhohe Wolken',40,'%'],['Hohe Wolken',15,'%'],['Wolkenuntergrenze',800,'m','Über Grund'],['Sichtweite',12,'km'],['Nebelwahrscheinlichkeit',10,'%']
 ]],
 ['Schnee, Frost & Glätte','weather',[
  ['Neuschnee heute',0,'cm/24 h'],['Neuschnee 6 h',0,'cm'],['Schneefallgrenze',750,'m'],['Nullgradgrenze',1000,'m'],['Frostwahrscheinlichkeit',5,'%','Aktuelle Stunde'],['Fahrbahntemperatur',now.temp-1,'°C','Beispiel; keine Messung'],['Fahrbahnzustand','Feucht','','Beispiel; keine Messung']
 ]],
 ['Sonne & Strahlung','sun',[
  ['Sonnenaufgang','07:35','Uhr'],['Sonnenuntergang','16:13','Uhr'],['Tageslänge','8 h 38','min'],['Sonnenschein heute','2,1','h','Prognose'],['UV-Index',1,'','Gering'],['Globalstrahlung',110,'W/m²']
 ]]
]};
function currentParameters(){const groups=currentGroups();return '<section class="panel parameter-panel"><div class="section-head"><div><h2>Wetter im Detail</h2><p>Aktuelle Mess- und Prognosewerte · Beispiel</p></div><span class="badge">'+groups.reduce((n,g)=>n+g[2].length,0)+' Werte</span></div><div class="parameter-groups">'+groups.map(parameterGroup).join('')+'</div></section>'}
const hourExtras=[
 [81,4,85,12,1017,'SW'],[76,4,30,15,1018,'SW'],[73,3,20,18,1018,'SW'],[78,3,60,14,1018,'SW'],[84,3,80,9,1018,'WSW'],[91,4,95,7,1019,'W'],[94,3,100,6,1019,'W'],[88,2,65,10,1020,'W'],[85,1,35,13,1020,'WNW'],[86,0,5,12,1021,'NW'],[90,-1,25,8,1021,'NW'],[99,1,80,.7,1021,'NW']
];
const dailyExtras=[
 {prec:[0,1.6,.7,0],snow:0,depth:0,wind:18,gust:42,dir:'SW–W',sun:'2,1',uv:1,pressure:1017,frost:'Gering'},
 {prec:[1.1,.2,.6,0],snow:1,depth:1,wind:15,gust:32,dir:'NW',sun:'1,0',uv:1,pressure:1020,frost:'Hoch'},
 {prec:[0,0,0,0],snow:0,depth:1,wind:9,gust:19,dir:'O',sun:'5,4',uv:1,pressure:1025,frost:'Hoch'},
 {prec:[1.5,2.4,1.1,0],snow:4,depth:5,wind:20,gust:48,dir:'O–SO',sun:'0,3',uv:0,pressure:1015,frost:'Hoch'},
 {prec:[0,0,0,0],snow:0,depth:3,wind:11,gust:26,dir:'S',sun:'2,0',uv:1,pressure:1019,frost:'Hoch'},
 {prec:[2,3.2,1.8,.2],snow:0,depth:0,wind:26,gust:55,dir:'SW',sun:'0,2',uv:0,pressure:1008,frost:'Gering'},
 {prec:[0,0,0,0],snow:0,depth:0,wind:17,gust:34,dir:'W',sun:'3,2',uv:1,pressure:1018,frost:'Gering'}
];
const fmt=n=>n.toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1});
const overviewClockOptions={weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
let overviewClockTimer;
function updateOverviewClock(){
 clearTimeout(overviewClockTimer);
 const stamp=new Date(),node=el('welcome-date');
 if(node){
  const value=localTime(stamp,{...overviewClockOptions,timeZoneName:'short'});
  if(node.textContent!==value){node.textContent=value;node.dateTime=stamp.toISOString();}
 }
 if(!document.hidden)overviewClockTimer=setTimeout(updateOverviewClock,60000-stamp.getTime()%60000);
}
// Preserve native activation when a data callback arrives between pointer-down
// and pointer-up. The forecast DOM is replaced on a full weather render; doing
// so mid-gesture detaches the pressed button and can suppress its click event.
let forecastPointerGesture=null,weatherRenderDeferred=false;
function finishForecastPointerGesture(gesture=forecastPointerGesture){
 if(!gesture||forecastPointerGesture!==gesture)return;
 clearTimeout(gesture.timeout);clearTimeout(gesture.release);forecastPointerGesture=null;
 if(weatherRenderDeferred){weatherRenderDeferred=false;if(activePage==='weather')refreshPointUI();}
}
function bindForecastPointerRenderGuard(){
 const control='#weather-right [data-day], #weather-right [data-period], #weather-right [data-close-period]';
 document.addEventListener('pointerdown',e=>{
  // Multi-pointer gestures are scrolling/zooming, not a single activation.
  if(forecastPointerGesture&&(!e.isPrimary||e.pointerId!==forecastPointerGesture.id)){finishForecastPointerGesture();return;}
  if(!e.isPrimary||e.button!==0||!e.target?.closest?.(control))return;
  finishForecastPointerGesture();
  const gesture={id:e.pointerId,timeout:null,release:null};forecastPointerGesture=gesture;
  // A lost input event must not pause automatic refresh indefinitely.
  gesture.timeout=setTimeout(()=>finishForecastPointerGesture(gesture),2000);
 },true);
 document.addEventListener('pointerup',e=>{
  const gesture=forecastPointerGesture;
  if(gesture?.id===e.pointerId){
   // Keep the node alive through the following native click (including touch).
   gesture.release=setTimeout(()=>finishForecastPointerGesture(gesture),350);
  }
 },true);
 document.addEventListener('pointercancel',e=>{if(forecastPointerGesture?.id===e.pointerId)finishForecastPointerGesture();},true);
 document.addEventListener('click',()=>finishForecastPointerGesture(),true);
 window.addEventListener('blur',()=>finishForecastPointerGesture());
}
function renderWeather(){
 if(forecastPointerGesture){weatherRenderDeferred=true;return;}
 weatherRenderDeferred=false;
 updateOverviewClock();
 el('location-name').textContent=location.name;el('location-region').textContent=[location.region,location.country||'Deutschland'].filter((v,i,a)=>v&&a.indexOf(v)===i).join(' · ');
 document.querySelectorAll('[data-home-jump]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-home-jump]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});document.querySelector(b.dataset.homeJump)?.scrollIntoView({block:'start',behavior:'instant'})});
 if(weatherRealEnabled)return renderRealWeather();
  const h=hours[selectedHour],now=homeCurrentSample();const hero='<section class="panel hero"><div class="hero-head"><span class="tag">AKTUELL</span><span class="small" style="color:#c1d2e4">12:00 UTC · Demo</span></div><div class="hero-weather"><div><div class="temp">'+now.temp+'<span>°C</span></div><div class="condition">'+now.condition+'</div><div class="feels">Gefühlt '+now.feels+' °C</div></div>'+weather(now.icon,now.condition)+'</div><p class="hi-lo">Tiefstwert '+degrees(days[0][2])+' &nbsp;·&nbsp; Höchstwert '+degrees(days[0][3])+'</p><div class="metrics">'+metric('wind','Wind',now.wind,'km/h')+metric('wind','Böen',now.gust,'km/h')+metric('drop','Feuchte',81,'%')+'</div></section>';
  const hourly='<section class="panel hourly"><div class="section-head"><div><h2>Stundenverlauf</h2><p>Vorhersage für die nächsten Stunden</p></div><span class="badge">Stündlich</span></div><div class="hour-scroll">'+hours.map((a,i)=>'<button class="hour '+(selectedHour===i?'active':'')+'" data-hour="'+i+'" aria-pressed="'+(selectedHour===i)+'"><span class="hour-time">'+a[0]+'</span>'+weather(a[2],'')+'<strong>'+degrees(a[1])+'</strong><span class="rain">'+a[3]+' %</span></button>').join('')+'</div><div class="hour-detail" id="hour-detail">'+hourDetails(h)+'</div></section>';
  const warn='<button class="warning" id="go-warning">'+warningContent()+ui('chevron',18)+'</button>';
  el('weather-left').innerHTML=hero+hourly+warn;
  const forecast='<section class="panel forecast"><div class="section-head"><div><h2>7-Tage-Prognose</h2><p>Tippe auf einen Tag für mehr Details</p></div><span class="badge">7 Tage</span></div>'+days.map((d,i)=>dayRow(d,i)).join('')+'</section>';
  el('weather-right').innerHTML=forecast+currentParameters()+homeMapCards()+'<p class="demo-note">Designprototyp · Alle Werte und Warnungen sind frei erfunden.<br>Keine Wettervorhersage.</p>';
  renderHomeMaps();
  document.querySelectorAll('[data-hour]').forEach(b=>b.addEventListener('click',()=>{selectedHour=+b.dataset.hour;document.querySelectorAll('[data-hour]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',x===b?'true':'false')});el('hour-detail').innerHTML=hourDetails(hours[selectedHour])}));
  document.querySelectorAll('[data-day]').forEach(b=>b.addEventListener('click',()=>{openDay=openDay===+b.dataset.day?-1:+b.dataset.day;renderWeather();if(openDay>=0)document.querySelector('[data-day="'+openDay+'"]').scrollIntoView({block:'nearest',behavior:'smooth'})}));
  el('go-warning').addEventListener('click',()=>setPage('warnings'));
}
function hourDetails(h){const e=hourExtras[hours.indexOf(h)];return [['Niederschlag',fmt(h[4])+' mm'],['Wind',h[5]+' km/h'],['Böen',h[6]+' km/h'],['Windrichtung',e[5]],['Taupunkt',degrees(e[1])+'C'],['Luftfeuchte',e[0]+' %'],['Bewölkung',e[2]+' %'],['Sichtweite',e[3].toLocaleString('de-DE')+' km'],['Luftdruck (NN)',e[4]+' hPa']].map(([label,value])=>'<div class="detail-item">'+label+'<b>'+value+'</b></div>').join('')}
// Forecast temperatures use the same rounded integer as the visible value.
// A distinct freezing band avoids assigning 0 °C to the green mild-weather band.
const forecastTempBands=[
 [-Infinity,'#8a217e','#ffffff'],
 [-19,'#c044a6','#ffffff'],
 [-14,'#254aae','#ffffff'],
 [-9,'#3875c7','#ffffff'],
 [-4,'#8fd5fa','#102e4a'],
 [1,'#167045','#ffffff'],
 [5,'#71c96a','#163a20'],
 [10,'#b9e884','#24390e'],
 [15,'#f8e68a','#493a10'],
 [20,'#f3ad54','#482d09'],
 [25,'#c45515','#ffffff'],
 [30,'#ff9a96','#491d1c'],
 [35,'#a92131','#ffffff'],
 [40,'#b51f69','#ffffff'],
 [45,'#811043','#ffffff']
];
function roundedForecastTemp(v){return Number.isFinite(v)?Math.sign(v)*Math.round(Math.abs(v))||0:NaN}
function forecastTempBand(v){
 const t=roundedForecastTemp(v);if(!Number.isFinite(t))return null;
 // The severe frost boundary is inclusive at -15, -10 and -5.
 if(t<=-20)return forecastTempBands[0];
 if(t<=-15)return forecastTempBands[1];
 if(t<=-10)return forecastTempBands[2];
 if(t<=-5)return forecastTempBands[3];
 if(t<=0)return forecastTempBands[4];
 for(let i=forecastTempBands.length-1;i>=5;i--)if(t>=forecastTempBands[i][0])return forecastTempBands[i];
 return forecastTempBands[5];
}
function forecastTemperature(v,role='',estimated=false,windowLabel=''){
 const t=roundedForecastTemp(v),band=forecastTempBand(v),label=windowLabel||(role==='low'?'Tiefstwert':role==='high'?'Höchstwert':'Temperatur');
 return '<span class="forecast-temperature '+role+(band?'':' forecast-temperature-missing')+'" aria-label="'+label+': '+(band?(estimated?'geschätzt / unvollständig, ':'')+t+' Grad Celsius':'nicht verfügbar')+'"'+(band?' style="--forecast-temp-bg:'+band[1]+';--forecast-temp-fg:'+band[2]+'"':'')+'>'+(band?t+'°':'—')+'</span>';
}
function forecastTempGradient(lo,hi){
 const a=forecastTempBand(lo),b=forecastTempBand(hi);if(!a||!b)return '';
 return 'background:linear-gradient(90deg,'+a[1]+','+b[1]+')';
}

function dayTemperatureRange(nightLow,dayHigh,min,span){
 // Range is formed from the available extrema; the caller handles local
 // calendar-day boundaries and incomplete coverage.
 const track='<span class="range" aria-hidden="true">';
 if(![nightLow,dayHigh,min,span].every(Number.isFinite)||span<0)return '<span class="range range-missing" aria-hidden="true"></span>';
 const lo=Math.min(nightLow,dayHigh),hi=Math.max(nightLow,dayHigh);
 const pos=v=>span===0?50:Math.max(0,Math.min(100,100*(v-min)/span));
 const dot=roundedForecastTemp(lo)===roundedForecastTemp(hi);
 const gradient=forecastTempGradient(lo,hi);
 if(dot)return track+'<span class="range-fill range-point" style="--range-point:'+pos(lo+(hi-lo)/2).toFixed(2)+'%;'+gradient+'"></span></span>';
 const width=Math.min(100,Math.max(2,pos(hi)-pos(lo))),left=Math.max(0,Math.min(100-width,pos(lo)));
 return track+'<span class="range-fill" style="left:'+left.toFixed(2)+'%;width:'+width.toFixed(2)+'%;'+gradient+'"></span></span>';
}

function dayRow(d,i){
 const left=(d[2]+3)/14*100,width=(d[3]-d[2])/14*100,extra=dailyExtras[i];
 const daysValues=[['Niederschlag (24 h)',fmt(extra.prec.reduce((a,b)=>a+b,0)),'mm'],['Max. Böen',extra.gust,'km/h'],['Mittlerer Wind',extra.wind,'km/h'],['Windrichtung',extra.dir],['Neuschnee',extra.snow,'cm/24 h'],['Schneehöhe',extra.depth,'cm'],['Sonnenschein',extra.sun,'h'],['UV-Index',extra.uv],['Mittl. Luftdruck',extra.pressure,'hPa'],['Frostgefahr',extra.frost]];
 const warning=i===1?'<span class="day-alert" title="Glättegefahr">'+ui('alert',14)+'</span>':'';
 const warningNote=i===1?'<div class="day-warning">'+ui('alert',17)+'<span>Glätte · 05–09 Uhr und 17–20 Uhr<br>Besonders auf Nebenstrecken und Brücken.</span></div>':'';
 return '<button class="day" data-day="'+i+'" aria-expanded="'+(openDay===i)+'"><div><div class="dayname">'+d[0]+warning+'</div><div class="daydate">'+d[1]+'</div></div>'+weather(d[4],d[5])+'<div class="tempgroup">'+forecastTemperature(d[2]+location.offset,'low')+'<div class="range"><div class="range-fill" style="left:'+left+'%;width:'+width+'%;'+forecastTempGradient(d[2]+location.offset,d[3]+location.offset)+'"></div></div>'+forecastTemperature(d[3]+location.offset,'high')+'</div>'+ui('chevron',18,'chev')+'</button>'+(openDay===i?'<div class="day-open"><p class="day-summary">'+d[5]+'</p>'+warningNote+'<div class="period-grid">'+d[6].map((p,j)=>'<div class="period"><span>'+p[0]+'</span>'+weather(p[2])+'<b>'+forecastTemperature(p[1]+location.offset)+'</b><span class="rain">'+p[3]+' %</span><span class="rain">'+fmt(extra.prec[j])+' mm</span>'+((i===1&&(j===0||j===2))?'<span class="period-risk">Glätte</span>':'')+'</div>').join('')+'</div><p class="section-label">Tageswerte</p><div class="day-values">'+daysValues.map(parameterValue).join('')+'</div></div>':'')
}
function setPage(page){if(page!=='map')stopPlay();if(activePage==='map'&&page!=='map')releaseMapGraphics();activePage=page;document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+page));document.querySelectorAll('[data-page]').forEach(b=>{b.classList.toggle('active',b.dataset.page===page);if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});window.scrollTo(0,0);if(weatherRealEnabled&&page==='weather')renderWeather();if(weatherRealEnabled&&page==='warnings')renderLocalWarnings();if(weatherRealEnabled&&page==='expert')renderRealExpert();if(page==='map'){renderMap();if(mapSource==='model'&&modelDataMode==='real')fetchMapAvailability(mapModel);else{fetchLiveImagery();if(liveLayer==='doppler')fetchDoppler();if(solarLayers.has(liveLayer))fetchSolar();}}if(page==='hazards')window.WeatherHazards?.open()}
window.WEATHER_APP_CONTEXT={mapSnowEventQuantity:(event,point,now)=>mapSnowEventQuantity(event,point,now),getLocation:()=>{
 const point=homeLocationPoint(location);
 return point?{...location,lon:point[0],lat:point[1]}:null;
},localTerrainHeight:point=>point?localHeights.get(pointKey(point)):NaN,radarSources:()=>radarObservationSources(),radarPhase:()=>ownRadarFresh(radarPhaseData,20)?radarPhaseData:null,refreshRadar:()=>refreshRadarClock(),refreshHomeWarnings:()=>{if(activePage==='weather')refreshPointUI()},localLivePhase:(point,at=Date.now())=>{const radar=pointRadarAt(point,at);return {radar,phase:resolveLivePhase(point,radar,at)}}};
const nav=[['weather','Wetter','weather'],['map','Karte','map'],['warnings','Warnungen','alert'],['hazards','Gefahren','road'],['expert','Experten','chart']];
el('navigation').innerHTML=nav.map(([id,label,icon])=>'<button data-page="'+id+'" class="'+(id==='weather'?'active':'')+'" '+(id==='weather'?'aria-current="page"':'')+'>'+ui(icon,24)+label+'</button>').join('');
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>setPage(b.dataset.page)));
document.querySelectorAll('[data-quick-nav]').forEach(b=>b.addEventListener('click',()=>setPage(b.dataset.quickNav)));
// Weather-independent map layer. Geometry: © GeoBasis-DE / BKG 2019 (VG250
// 31.12.2018, simplified and encoded); municipality points: Destatis GV3Q.
const BASEMAP = globalThis.WEATHER_BASEMAP;
const EXTRA_GEO = globalThis.WEATHER_EXTRA_GEO;
const germanPlaceNames={'Vienna':'Wien','Brussels':'Brüssel','Warsaw':'Warschau','Prague':'Prag','København':'Kopenhagen','Luxembourg':'Luxemburg','Strasbourg':'Straßburg','Zurich':'Zürich','Genève':'Genf','Geneva':'Genf','Liège':'Lüttich','Antwerp':'Antwerpen','Gent':'Gent','Wrocław':'Breslau','Szczecin':'Stettin','Gdańsk':'Danzig','Poznań':'Posen','Kraków':'Krakau','Plzeň':'Pilsen','Brno':'Brünn','Liberec':'Reichenberg'};
const mapPlaceRecords=[...BASEMAP.places,...EXTRA_GEO.places.map(p=>germanPlaceNames[p[0]]?[germanPlaceNames[p[0]],...p.slice(1),p[0]]:p)].sort((a,b)=>b[3]-a[3]);
let basemapDecoded=null,showDistricts=true,showPlaces=true,showRoads=true,showTerrain=true,showWater=true;
function decodeRing(encoded){
 let i=0,x=0,y=0,ring=[];
 function read(){let v=0,shift=0,c;do{c=encoded.charCodeAt(i++)-63;v+=(c&31)*2**shift;shift+=5}while(c>=32&&i<encoded.length);return v%2?-(v+1)/2:v/2}
 while(i<encoded.length){x+=read();y+=read();ring.push([x/1e4,y/1e4])}
 return ring;
}
function ringAreaCenter(ring){
 let area=0,cx=0,cy=0;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [x1,y1]=ring[j],[x2,y2]=ring[i],cross=x1*y2-x2*y1;area+=cross;cx+=(x1+x2)*cross;cy+=(y1+y2)*cross}
 return Math.abs(area)>1e-10?{area:Math.abs(area),center:[cx/(3*area),cy/(3*area)]}:{area:0,center:ring[0]};
}
function decodeArea(record){
 let [id,name,type,encoded]=record;
 let bounds=[Infinity,Infinity,-Infinity,-Infinity],center=null,largest=0;
 const rings=encoded.map(s=>{const coords=decodeRing(s),box=[Infinity,Infinity,-Infinity,-Infinity];for(const [lon,lat] of coords){box[0]=Math.min(box[0],lon);box[1]=Math.min(box[1],lat);box[2]=Math.max(box[2],lon);box[3]=Math.max(box[3],lat)}bounds[0]=Math.min(bounds[0],box[0]);bounds[1]=Math.min(bounds[1],box[1]);bounds[2]=Math.max(bounds[2],box[2]);bounds[3]=Math.max(bounds[3],box[3]);const a=ringAreaCenter(coords);if(a.area>largest){largest=a.area;center=a.center}return {coords,box}});
 return {id,name,type,rings,bounds,center:center||[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2]};
}
function basemapData(){return basemapDecoded||(basemapDecoded={states:BASEMAP.states.map(decodeArea),districts:BASEMAP.districts.map(decodeArea),germany:decodeArea(EXTRA_GEO.germany),europeBorders:EXTRA_GEO.europeBorders.map(s=>{const coords=decodeRing(s);return {coords,box:lineBounds(coords)}})})}
function visibleBox(box,b){return box[2]>=b.west&&box[0]<=b.east&&box[3]>=b.south&&box[1]<=b.north}
function pathRing(ctx,coords,b){if(!coords.length)return;const sx=b.w/(b.east-b.west),sy=b.h/(b.north-b.south);ctx.moveTo((coords[0][0]-b.west)*sx,(b.north-coords[0][1])*sy);for(let i=1;i<coords.length;i++)ctx.lineTo((coords[i][0]-b.west)*sx,(b.north-coords[i][1])*sy);ctx.closePath()}
function drawAdmin(ctx,features,b,color,width){
 ctx.beginPath();
 for(const f of features){if(!visibleBox(f.bounds,b))continue;for(const r of f.rings)if(visibleBox(r.box,b))pathRing(ctx,r.coords,b)}
 ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
}
function drawBasemap(ctx,b){
 const data=basemapData(),detailed=mapRegion==='Deutschland'||mapZoom>=2.5;
 const coverage=detailedBoundaryTiles(b);
 ctx.save();if(coverage.length)clipBoundaryCoverage(ctx,b,coverage,true);
 ctx.beginPath();
 for(const f of data.europeBorders)if(visibleBox(f.box,b))pathLine(ctx,f.coords,b);
 ctx.lineJoin='round';ctx.lineWidth=2.4;ctx.strokeStyle='#fffaf1a0';ctx.stroke();ctx.lineWidth=1.45;ctx.strokeStyle='#141414e8';ctx.stroke();
 if(detailed){
  if(showDistricts&&mapZoom>=1.65)drawAdmin(ctx,data.districts,b,'#141414b8',mapZoom>=5?1.05:.8);
  drawAdmin(ctx,data.states,b,'#fffaf1bb',2.7);drawAdmin(ctx,data.states,b,'#171717',1.55);
 }
 drawAdmin(ctx,[data.germany],b,'#fffaf1e6',detailed?4.3:3.1);drawAdmin(ctx,[data.germany],b,'#080808',detailed?2.65:1.9);
 ctx.restore();drawOnlineBorders(ctx,b,coverage);
}
function labelCollision(box,occupied){return occupied.some(a=>box[0]<a[2]+3&&box[2]+3>a[0]&&box[1]<a[3]+3&&box[3]+3>a[1])}
function drawTextLabel(ctx,text,x,y,occupied,size=13,district=false){
 ctx.font=(district?'normal ':'bold ')+size+'px Arial,sans-serif';const width=ctx.measureText(text).width;
 const box=[x-1,y-size*.75,x+width+1,y+size*.75];
 if(box[0]<3||box[2]>mapView.w-3||box[1]<2||box[3]>mapView.h-2||labelCollision(box,occupied))return false;
 occupied.push(box);ctx.textBaseline='middle';ctx.textAlign='left';ctx.lineJoin='round';ctx.lineWidth=district?2.4:3.0;
 ctx.strokeStyle=terrainMode==='topo'?'#fffdf3eb':'#122436ee';ctx.strokeText(text,x,y);ctx.fillStyle=terrainMode==='topo'?(district?'#324034':'#151a19'):(district?'#d9e8f4':'#fff');ctx.fillText(text,x,y);return true;
}
function drawMapPlaces(ctx,b){
 const occupied=[],detailed=mapRegion==='Deutschland'||mapZoom>=2.5;
 const threshold=mapRegion==='Europa'&&mapZoom<2.5?500000:mapZoom<1.6?160000:mapZoom<2.6?65000:mapZoom<4.5?20000:mapZoom<7?6000:mapZoom<12?1800:mapZoom<17?500:0;
 if(showPlaces){
  for(const [name,lon,lat,pop] of mapPlaceRecords){if(pop<threshold)break;if(lon<b.west||lon>b.east||lat<b.south||lat>b.north)continue;const [x,y]=xy(lon,lat,b);if(!drawTextLabel(ctx,name,x+5,y-6,occupied,pop>=100000?14:12))continue;ctx.beginPath();ctx.arc(x,y,pop>=100000?2.7:1.8,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=.8;ctx.strokeStyle='#132a3a';ctx.stroke()}
  drawTilePlaces(ctx,b,occupied);
 }
 if(showDistricts&&detailed&&mapZoom>=3.3){
  for(const f of basemapData().districts){if(!visibleBox(f.bounds,b))continue;const [x,y]=xy(...f.center,b),label=(f.type==='Landkreis'?'LK ':f.type==='Kreis'?'Kreis ':'')+f.name;drawTextLabel(ctx,label,x-18,y+10,occupied,11,true)}
 }
 drawGeographicLabels(ctx,b,occupied);
 drawRoadLabels(ctx,b,occupied);
}
function mapSearch(query){
 const q=query.trim().toLocaleLowerCase('de-DE');if(q.length<2)return [];
 const places=mapPlaceRecords.filter(p=>p[0].toLocaleLowerCase('de-DE').includes(q)||(p[6]||'').toLocaleLowerCase('de-DE').includes(q)).slice(0,50).map(p=>({name:p[0],lon:p[1],lat:p[2],type:p[4]?'Ort · '+p[4]:'Gemeinde',zoom:15,exact:p[0].toLocaleLowerCase('de-DE')===q||(p[6]||'').toLocaleLowerCase('de-DE')===q}));
 const districts=basemapData().districts.filter(f=>f.name.toLocaleLowerCase('de-DE').includes(q)).map(f=>({name:f.name,lon:f.center[0],lat:f.center[1],type:f.type,zoom:6,exact:f.name.toLocaleLowerCase('de-DE')===q}));
 return [...places,...districts].sort((a,b)=>Number(b.exact)-Number(a.exact)).slice(0,8);
}
function districtAt(lon,lat){
 for(const f of basemapData().districts){
  const b=f.bounds;if(lon<b[0]||lon>b[2]||lat<b[1]||lat>b[3])continue;let inside=false;
  for(const {coords,box} of f.rings){if(lon<box[0]||lon>box[2]||lat<box[1]||lat>box[3])continue;for(let i=0,j=coords.length-1;i<coords.length;j=i++){const [x,y]=coords[i],[px,py]=coords[j];if((y>lat)!==(py>lat)&&lon<(px-x)*(lat-y)/(py-y)+x)inside=!inside}}
  if(inside)return f;
 }
 return null;
}

// Natural Earth public-domain context layers (generalized at 1:10m).
// These polygons describe named ranges, not a digital elevation model.
let geoCache=null;
function lineBounds(coords){
 let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
 for(const [x,y] of coords){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}
 return [a,b,c,d];
}
function contextGeo(){
 if(geoCache)return geoCache;
 const decodeLine=([name,rank,s])=>{const coords=decodeRing(s);return {name,rank,coords,box:lineBounds(coords)}};
 const decodePolygon=([name,rank,rings])=>{
  const paths=rings.map(decodeRing),largest=paths.reduce((a,b)=>ringAreaCenter(a).area>ringAreaCenter(b).area?a:b);
  return {name,rank,paths,box:lineBounds(paths.flat()),center:ringAreaCenter(largest).center};
 };
 return geoCache={rivers:EXTRA_GEO.rivers.map(decodeLine),lakes:EXTRA_GEO.lakes.map(decodePolygon),ranges:EXTRA_GEO.region.map(decodePolygon)};
}
function pathLine(ctx,coords,b){
 if(!coords.length)return;
 const a=xy(...coords[0],b);ctx.moveTo(...a);
 for(let i=1;i<coords.length;i++)ctx.lineTo(...xy(...coords[i],b));
}
function drawGeography(ctx,b){
 const {ranges,rivers,lakes}=contextGeo(),z=mapRegion==='Europa'?mapZoom/3:mapZoom;
 ctx.save();
 // The named range extents remain label anchors only. The visible relief
 // now comes from actual elevations, not generalized mountain polygons.
 if(showWater){
  const minRank=z<.8?5:z<1.8?7:z<4?9:12;
  ctx.beginPath();for(const f of rivers)if(f.rank<=minRank&&visibleBox(f.box,b))pathLine(ctx,f.coords,b);
  ctx.lineWidth=z>=3?1.2:.8;ctx.strokeStyle='#104e7788';ctx.stroke();
  for(const f of lakes){if(f.rank>minRank||!visibleBox(f.box,b))continue;ctx.beginPath();for(const p of f.paths)pathRing(ctx,p,b);ctx.fillStyle='#2a80b326';ctx.fill('evenodd');ctx.strokeStyle='#245e8d99';ctx.lineWidth=.8;ctx.stroke()}
 }
 ctx.restore();
}
const localRanges=[
 ['Eifel',6.62,50.28],['Westerwald',7.93,50.64],['Hunsrück',7.28,49.90],
 ['Taunus',8.32,50.24],['Sauerland',8.35,51.22],['Rothaargebirge',8.24,51.03],
 ['Schwarzwald',8.13,48.17],['Schwäbische Alb',9.38,48.38],['Rhön',9.91,50.48],
 ['Spessart',9.40,50.01],['Odenwald',8.85,49.64],['Thüringer Wald',10.71,50.67],
 ['Fichtelgebirge',11.91,50.03],['Bayerischer Wald',13.06,49.05],
 ['Teutoburger Wald',8.51,51.96],['Fränkische Alb',11.25,49.06],['Pfälzerwald',7.91,49.28]
];
function geoLabel(ctx,text,lon,lat,b,occupied,size=11){
 if(lon<b.west||lon>b.east||lat<b.south||lat>b.north)return false;
 const [x,y]=xy(lon,lat,b);return drawTextLabel(ctx,text,x+4,y,occupied,size,true);
}
function drawGeographicLabels(ctx,b,occupied){
 const z=mapRegion==='Europa'?mapZoom/3:mapZoom;if(!showTerrain&&!showWater)return;
 ctx.save();
 if(showTerrain){
  const {ranges}=contextGeo();
  for(const f of ranges)if((z>=1||f.rank<=3)&&visibleBox(f.box,b))geoLabel(ctx,f.name,...f.center,b,occupied,z>=2?12:11);
  if(z>=2)for(const [name,lon,lat] of localRanges)geoLabel(ctx,name,lon,lat,b,occupied,11);
  if(z>=3.5)for(const [name,lon,lat,elev,rank] of EXTRA_GEO.peaks){
   if(z<7&&rank>8)continue;if(geoLabel(ctx,name+' · '+elev+' m',lon,lat,b,occupied,11)){
    const [x,y]=xy(lon,lat,b);ctx.beginPath();ctx.moveTo(x-3,y+3);ctx.lineTo(x,y-3);ctx.lineTo(x+3,y+3);ctx.closePath();ctx.fillStyle='#f6eadb';ctx.fill();ctx.strokeStyle='#4c382c';ctx.stroke();
   }
  }
 }
 if(showWater&&z>=2){
  const {lakes,rivers}=contextGeo(),seen=new Set();
  for(const f of lakes){if(!f.name||f.rank>9||!visibleBox(f.box,b))continue;geoLabel(ctx,f.name,...f.center,b,occupied,10)}
  for(const f of rivers){
   if(!f.name||f.rank>8||seen.has(f.name)||!visibleBox(f.box,b))continue;
   const p=f.coords[Math.floor(f.coords.length/2)];if(geoLabel(ctx,f.name,...p,b,occupied,10))seen.add(f.name);
  }
 }
 ctx.restore();
}

// OpenFreeMap / OpenMapTiles / OpenStreetMap live vector tile overlay.
// Decode only the needed MVT layers; no external JavaScript, keys or routing.
const tileCache=new Map(),tilePending=new Set(),tileRetry=new Map();
let tileActive=[],tileQueue=[],tileLoading=0,tileViewKey='';
const MAX_TILE_CACHE=100;
const mvtText=new TextDecoder();
class MvtReader{
 constructor(bytes){this.a=bytes;this.i=0}
 varint(){let n=0,k=1;for(let j=0;j<10;j++){if(this.i>=this.a.length)throw Error('Truncated MVT');const c=this.a[this.i++];n+=(c&127)*k;if(c<128)return n;k*=128}throw Error('Invalid MVT')}
 bytes(){const n=this.varint(),e=this.i+n;if(e>this.a.length)throw Error('Truncated MVT');const v=this.a.subarray(this.i,e);this.i=e;return v}
 skip(w){if(w===0)this.varint();else if(w===1)this.i+=8;else if(w===2)this.bytes();else if(w===5)this.i+=4;else throw Error('Unsupported MVT field');if(this.i>this.a.length)throw Error('Truncated MVT')}
 fields(fn){while(this.i<this.a.length){const tag=this.varint();if(!fn(tag>>>3,tag&7,this))this.skip(tag&7)}}
}
function mvtPacked(bytes){const r=new MvtReader(bytes),a=[];while(r.i<bytes.length)a.push(r.varint());return a}
function mvtValue(bytes){
 let value=null;new MvtReader(bytes).fields((f,w,r)=>{
  if(f===1&&w===2){value=mvtText.decode(r.bytes());return true}
  if((f===4||f===5||f===6||f===7)&&w===0){const v=r.varint();value=f===6?mvtDelta(v):f===7?!!v:v;return true}
  if((f===2&&w===5)||(f===3&&w===1)){const n=w===5?4:8;if(r.i+n>r.a.length)throw Error('Truncated MVT');const d=new DataView(r.a.buffer,r.a.byteOffset+r.i,n);value=n===4?d.getFloat32(0,true):d.getFloat64(0,true);r.i+=n;return true}
  return false;
 });return value;
}
const mvtDelta=n=>n%2?-(n+1)/2:n/2;
function mvtFeature(bytes){
 const f={tags:[],type:0,geom:[]};new MvtReader(bytes).fields((n,w,r)=>{
  if(n===2&&w===2){f.tags=mvtPacked(r.bytes());return true}if(n===3&&w===0){f.type=r.varint();return true}if(n===4&&w===2){f.geom=mvtPacked(r.bytes());return true}return false
 });return f;
}
function tileLonLat(x,y,z){const n=2**z;return [x/n*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI]}
function tileX(lon,z){return (lon+180)/360*2**z}
function tileY(lat,z){const r=clamp(lat,-85.051,85.051)*Math.PI/180;return (1-Math.asinh(Math.tan(r))/Math.PI)/2*2**z}
function mvtPaths(geom,tile,extent){
 let x=0,y=0,i=0,path=null,paths=[];
 while(i<geom.length){
  const c=geom[i++],cmd=c&7,n=Math.floor(c/8);if(!n||n>geom.length)throw Error('Invalid MVT command');
  if(cmd===1||cmd===2){
   if(i+n*2>geom.length)throw Error('Truncated MVT geometry');
   for(let j=0;j<n;j++){x+=mvtDelta(geom[i++]);y+=mvtDelta(geom[i++]);if(cmd===1){path=[];paths.push(path)}if(!path)throw Error('Missing MVT move');path.push(tileLonLat(tile.x+x/extent,tile.y+y/extent,tile.z))}
  }else if(cmd===7){if(path?.length)path.push(path[0])}else throw Error('Invalid MVT command');
 }return paths;
}
function decodeMvtTile(bytes,tile){
 const out={roads:[],labels:[],boundaries:[],places:[]};
 new MvtReader(bytes).fields((field,w,top)=>{
  if(field!==3||w!==2)return false;
  const layer=top.bytes();let name='',extent=4096,features=[],keys=[],values=[];
  new MvtReader(layer).fields((f,w,r)=>{
   if(f===1&&w===2){name=mvtText.decode(r.bytes());return true}
   if(f===2&&w===2){features.push(r.bytes());return true}
   if(f===3&&w===2){keys.push(mvtText.decode(r.bytes()));return true}
   if(f===4&&w===2){values.push(mvtValue(r.bytes()));return true}
   if(f===5&&w===0){extent=r.varint();return true}
   return false;
  });
  if(!['transportation','transportation_name','boundary','place'].includes(name)||!extent)return true;
  for(const raw of features){
   const f=mvtFeature(raw),p={};for(let j=0;j+1<f.tags.length;j+=2)p[keys[f.tags[j]]]=values[f.tags[j+1]];
   const roadClass=p.class,major=roadClass==='motorway'||roadClass==='trunk',primary=roadClass==='primary',secondary=roadClass==='secondary';
   if(name==='transportation'||name==='transportation_name'){
    if(f.type!==2||!(major||(tile.z>=8&&primary)||(tile.z>=10&&secondary)))continue;
    if(p.ramp===1||p.ramp===true)continue;
    const ref=String(p.ref||'').split(';')[0].trim();
    if(name==='transportation_name'&&(!ref||(!major&&tile.z<10)))continue;
    for(const coords of mvtPaths(f.geom,tile,extent)){if(coords.length<2)continue;
     if(name==='transportation')out.roads.push({coords,cls:roadClass,box:lineBounds(coords)});
     else out.labels.push({coords,ref,cls:roadClass,box:lineBounds(coords)});
    }
   }else if(name==='boundary'){
    const level=Number(p.admin_level);if(f.type!==2||!Number.isFinite(level)||level<2||level>8||(level>4&&tile.z<8)||(level>6&&tile.z<10)||p.maritime===1||p.maritime===true)continue;
    for(const coords of mvtPaths(f.geom,tile,extent)){if(coords.length<2)continue;
     // Detailed online boundaries replace generalized offline boundaries.
     out.boundaries.push({coords,level,box:lineBounds(coords)});
    }
   }else if(name==='place'&&f.type===1&&tile.z>=8){
    const label=p['name:de']||p.name_de||p.name||p['name:latin'];const rank=Number(p.rank||0);
    if(!label||!['city','town','village','hamlet','suburb'].includes(p.class)||p.class==='hamlet'&&tile.z<10)continue;
    for(const coords of mvtPaths(f.geom,tile,extent)){if(coords.length&&coords[0]&&!districtAt(...coords[0]))out.places.push({label,point:coords[0],rank,cls:p.class})}
   }
  }
  return true;
 });return out;
}
function tilesForView(b){
 let z=clamp(Math.floor(Math.log2(360*b.w/(256*(b.east-b.west)))),4,11),list=[];
 do{
  list=[];const n=2**z,x0=clamp(Math.floor(tileX(b.west,z)),0,n-1),x1=clamp(Math.floor(tileX(b.east,z)),0,n-1),y0=clamp(Math.floor(tileY(b.north,z)),0,n-1),y1=clamp(Math.floor(tileY(b.south,z)),0,n-1);
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)list.push({z,x,y,key:z+'/'+x+'/'+y});
  if(list.length<=20||z<=4)break;z--;
 }while(true);
 return list.sort((a,c)=>Math.hypot(a.x+.5-tileX((b.west+b.east)/2,z),a.y+.5-tileY((b.north+b.south)/2,z))-Math.hypot(c.x+.5-tileX((b.west+b.east)/2,z),c.y+.5-tileY((b.north+b.south)/2,z)));
}
function updateTileStatus(){
 const status=el('map-tile-status');if(!showRoads&&!showDistricts&&!showPlaces){status.textContent='';return}
 if(!tileActive.length){status.textContent='Straßen und zusätzliche Ortsdetails werden online geladen.';return}
 const loaded=tileActive.filter(t=>tileCache.has(t.key)).length,failed=tileActive.filter(t=>tileRetry.has(t.key)&&tileRetry.get(t.key)>Date.now()).length;
 status.textContent=loaded===tileActive.length?'Online-Grundkarte verfügbar · OpenStreetMap':failed&&loaded===0&&failed===tileActive.length?'Online-Karte nicht erreichbar · Offline-Grundkarte bleibt verfügbar':failed?'Online-Grundkarte teilweise verfügbar · fehlende Kacheln werden bei Bewegung erneut geladen':'Online-Grundkarte wird geladen …';
}
function requestMapTiles(b){
 if(activePage!=='map')return;
 const next=tilesForView(b),key=next.map(t=>t.key).join(',');
 if(key!==tileViewKey){tileViewKey=key;tileActive=next}
 tileQueue=next.filter(t=>!tileCache.has(t.key)&&!tilePending.has(t.key)&&!(tileRetry.get(t.key)>Date.now()));
 updateTileStatus();pumpTiles();
}
function pumpTiles(){
 while(tileLoading<4&&tileQueue.length){
  const t=tileQueue.shift();if(tileCache.has(t.key)||tilePending.has(t.key))continue;
  tilePending.add(t.key);tileLoading++;
  fetch('https://tiles.openfreemap.org/planet/latest/'+t.key+'.pbf',{mode:'cors',credentials:'omit',signal:typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(12000):undefined})
   .then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.arrayBuffer()})
   .then(async buffer=>{
    let bytes=new Uint8Array(buffer);if(bytes[0]===31&&bytes[1]===139&&typeof DecompressionStream!=='undefined'){const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));bytes=new Uint8Array(await new Response(stream).arrayBuffer())}
    tileCache.set(t.key,decodeMvtTile(bytes,t));tileRetry.delete(t.key);
    while(tileCache.size>MAX_TILE_CACHE){const old=[...tileCache.keys()].find(k=>!tileActive.some(t=>t.key===k));if(old===undefined)break;tileCache.delete(old)}
   }).catch(()=>{tileRetry.set(t.key,Date.now()+30000);if(tileRetry.size>200)tileRetry.delete(tileRetry.keys().next().value)})
   .finally(()=>{tileLoading--;tilePending.delete(t.key);if(activePage==='map'){updateTileStatus();if(tileActive.some(a=>a.key===t.key))scheduleMap();pumpTiles()}});
 }
}
function tileFeatures(b,field){
 const list=[];for(const t of tileActive){const data=tileCache.get(t.key);if(data)for(const f of data[field])if(!f.box||visibleBox(f.box,b))list.push(f)}return list;
}
// A loaded detailed vector tile is authoritative for its geographic extent.
// Clip BOTH sources to disjoint areas, including at partially loaded views.
function detailedBoundaryTiles(b){
 return tileActive.filter(t=>t.z>=8&&tileCache.has(t.key)).map(t=>{
  const nw=tileLonLat(t.x,t.y,t.z),se=tileLonLat(t.x+1,t.y+1,t.z),a=xy(...nw,b),c=xy(...se,b);
  return [Math.max(0,a[0]),Math.max(0,a[1]),Math.min(b.w,c[0]),Math.min(b.h,c[1])];
 }).filter(r=>r[2]>r[0]&&r[3]>r[1]);
}
function clipBoundaryCoverage(ctx,b,rects,offline){
 ctx.beginPath();if(offline)ctx.rect(0,0,b.w,b.h);
 for(const [x,y,r,d] of rects)ctx.rect(x,y,r-x,d-y);
 ctx.clip(offline?'evenodd':'nonzero');
}
function drawOnlineBorders(ctx,b,rects){
 if(!rects.length)return;
 ctx.save();clipBoundaryCoverage(ctx,b,rects,false);
 const borders=tileFeatures(b,'boundaries');
 for(const level of [8,6,4,2]){
  if(level>4&&!showDistricts)continue;
  ctx.beginPath();for(const f of borders)if((f.level<=2?2:f.level<=4?4:f.level<=6?6:8)===level)pathLine(ctx,f.coords,b);
  ctx.lineJoin='round';ctx.lineCap='round';
  if(level<=4){ctx.strokeStyle='#fffaf1bb';ctx.lineWidth=level===2?4.3:2.7;ctx.stroke()}
  ctx.strokeStyle=level===2?'#080808':level===4?'#171717':level===6?'#141414b8':'#16161675';ctx.lineWidth=level===2?2.65:level===4?1.55:level===6?1.05:.7;ctx.stroke();
 }
 ctx.restore();
}
function drawOnlineMap(ctx,b,fast=false){
 if(!fast)requestMapTiles(b);ctx.save();
 if(showRoads){
  const roads=tileFeatures(b,'roads');ctx.lineJoin='round';ctx.lineCap='round';
  for(const [cls,outer,inner,width] of [['secondary','#20394b75','#dfdfdbaa',.8],['primary','#18334488','#f4e7baad',1.2],['trunk','#243349a0','#f5dc9bbd',1.6],['motorway','#344458b0','#fff0bfe0',2.1]]){
   ctx.beginPath();for(const f of roads)if(f.cls===cls)pathLine(ctx,f.coords,b);ctx.lineWidth=width+1.2;ctx.strokeStyle=outer;ctx.stroke();ctx.lineWidth=width;ctx.strokeStyle=inner;ctx.stroke();
  }
 }
 ctx.restore();
}
function drawTilePlaces(ctx,b,occupied){
 if(!showPlaces)return;const features=tileFeatures(b,'places').sort((a,b)=>a.rank-b.rank),seen=new Set();
 for(const f of features){if(seen.has(f.label))continue;const [x,y]=xy(...f.point,b);if(drawTextLabel(ctx,f.label,x+4,y-5,occupied,11)){seen.add(f.label);ctx.beginPath();ctx.arc(x,y,1.6,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill()}}
}
function drawRoadLabels(ctx,b,occupied){
 if(!showRoads||mapZoom<1.5)return;
 const seen=new Map();ctx.save();ctx.font='600 10px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 for(const f of tileFeatures(b,'labels')){
  const a=f.coords[Math.floor(f.coords.length/2)],p=xy(...a,b),[x,y]=p,w=ctx.measureText(f.ref).width+9;
  if(x<w/2+2||x>b.w-w/2-2||y<9||y>b.h-9)continue;
  if((seen.get(f.ref)||[]).some(q=>Math.hypot(x-q[0],y-q[1])<95))continue;
  const box=[x-w/2,y-7,x+w/2,y+7];if(labelCollision(box,occupied))continue;occupied.push(box);
  const prev=seen.get(f.ref)||[];prev.push(p);seen.set(f.ref,prev);
  ctx.fillStyle=f.cls==='motorway'?'#255688':'#594e37';ctx.strokeStyle='#f4f7fb';ctx.lineWidth=.8;ctx.fillRect(box[0],box[1],w,14);ctx.strokeRect(box[0],box[1],w,14);ctx.fillStyle='#fff';ctx.fillText(f.ref,x,y+.3);
 }
 ctx.restore();
}

// Topographic relief: actual NOAA ETOPO1 offline grid + Mapzen/Tilezen
// Terrarium elevation tiles online. Weather values/raster are independent.
const topoStops=[0,100,300,600,1000,1500,2500,3500,5000];
const topoPalette=['#d6e7b8','#b7d49d','#98bd80','#b7c38b','#d4c39e','#cfaa80','#b88f72','#d1beb3','#f6f3ee'];
const topoRGB=topoPalette.map(c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)]);
let terrainMode='weather-relief',terrainBase=null,terrainCanvas=null,terrainRenderKey='';
let demCache=new Map(),demPending=new Set(),demFailed=new Map(),demQueue=[],demVisible=[],demLoading=0,demVersion=0;
function offlineTerrain(){
 if(terrainBase)return terrainBase;
 const grid=EXTRA_GEO.terrain,s=atob(grid.values),v=new Int16Array(grid.width*grid.height);
 for(let i=0;i<v.length;i++){const n=s.charCodeAt(2*i)+256*s.charCodeAt(2*i+1);v[i]=n>32767?n-65536:n}
 return terrainBase={...grid,v};
}
function bilinearHeight(v,w,h,x,y){
 x=clamp(x,0,w-1);y=clamp(y,0,h-1);
 const i=Math.floor(x),j=Math.floor(y),ix=Math.min(w-1,i+1),jy=Math.min(h-1,j+1),dx=x-i,dy=y-j;
 return (v[j*w+i]*(1-dx)+v[j*w+ix]*dx)*(1-dy)+(v[jy*w+i]*(1-dx)+v[jy*w+ix]*dx)*dy;
}
function offlineHeight(lon,lat){
 const g=offlineTerrain();return bilinearHeight(g.v,g.width,g.height,(lon-g.west)/g.step,(g.north-lat)/g.step);
}
function demComplete(){return demVisible.length>0&&demVisible.every(t=>demCache.has(t.key))}
function onlineHeight(lon,lat){
 if(!demVisible.length)return null;
 const z=demVisible[0].z,tx=tileX(lon,z),ty=tileY(lat,z),x=Math.floor(tx),y=Math.floor(ty);
 const tile=demCache.get(z+'/'+x+'/'+y);if(!tile)return null;
 // Pixel centres are half a pixel beyond the tile edges. Interpolate across
 // tile boundaries from the adjacent tile when available (no invented seams).
 const w=tile.w,h=tile.h,u=tx*w-.5,v=ty*h-.5,ix=Math.floor(u),iy=Math.floor(v),dx=u-ix,dy=v-iy;
 function sample(px,py){
  const xx=Math.floor(px/w),yy=Math.floor(py/h),t=demCache.get(z+'/'+xx+'/'+yy);
  if(t)return t.v[(py-yy*h)*w+(px-xx*w)];
  return tile.v[clamp(py-y*h,0,h-1)*w+clamp(px-x*w,0,w-1)];
 }
 return (sample(ix,iy)*(1-dx)+sample(ix+1,iy)*dx)*(1-dy)+(sample(ix,iy+1)*(1-dx)+sample(ix+1,iy+1)*dx)*dy;
}
function terrainHeight(lon,lat,online=demComplete()){return online?(onlineHeight(lon,lat)??offlineHeight(lon,lat)):offlineHeight(lon,lat)}
function decodeTerrarium(data,w,h){
 const v=new Float32Array(w*h);
 for(let i=0;i<v.length;i++)v[i]=data[4*i]*256+data[4*i+1]+data[4*i+2]/256-32768;
 return {v,w,h};
}
async function loadDem(tile){
 const res=await fetch('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+tile.key+'.png',{mode:'cors',credentials:'omit',signal:typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(14000):undefined});
 if(!res.ok)throw Error('DEM HTTP '+res.status);const blob=await res.blob();
 let bitmap;
 if(typeof createImageBitmap==='function')bitmap=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
 else bitmap=await new Promise((resolve,reject)=>{const url=URL.createObjectURL(blob),im=new Image();im.onload=()=>{URL.revokeObjectURL(url);resolve(im)};im.onerror=()=>{URL.revokeObjectURL(url);reject(Error('DEM image'))};im.src=url});
 const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);bitmap.close?.();
 const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
 return decodeTerrarium(data,canvas.width,canvas.height);
}
function terrainStatus(){
 const node=el('map-terrain-status');
 if(terrainMode==='weather'){node.textContent='';return}
 const count=demVisible.filter(t=>demCache.has(t.key)).length,failed=demVisible.filter(t=>demFailed.get(t.key)>Date.now()).length;
 node.textContent=demComplete()?'Detailrelief · echte Terrarium-Höhendaten':failed?'Grobes Offline-Relief (NOAA, 20′) · Detaildaten derzeit nicht vollständig erreichbar':'Grobes Offline-Relief (NOAA, 20′) · Detailrelief wird geladen '+(demVisible.length?'('+count+'/'+demVisible.length+')':'');
}
function requestTerrain(b){
 if(activePage!=='map'||terrainMode==='weather')return;
 demVisible=tilesForView(b);
 demQueue=demVisible.filter(t=>!demCache.has(t.key)&&!demPending.has(t.key)&&!(demFailed.get(t.key)>Date.now()));
 terrainStatus();pumpTerrain();
}
function pumpTerrain(){
 while(demLoading<3&&demQueue.length){
  const tile=demQueue.shift();if(demPending.has(tile.key)||demCache.has(tile.key))continue;
  demLoading++;demPending.add(tile.key);
  loadDem(tile).then(d=>{
   demCache.set(tile.key,d);demFailed.delete(tile.key);demVersion++;
   while(demCache.size>72){const old=[...demCache.keys()].find(k=>!demVisible.some(t=>t.key===k));if(old===undefined)break;demCache.delete(old)}
  }).catch(()=>{demFailed.set(tile.key,Date.now()+45000);if(demFailed.size>200)demFailed.delete(demFailed.keys().next().value)})
   .finally(()=>{demLoading--;demPending.delete(tile.key);if(activePage==='map'){terrainStatus();if(demVisible.some(t=>t.key===tile.key))scheduleMap();pumpTerrain()}});
 }
}
function topoColor(h){
 h=Math.max(0,h);let i=0;while(i<topoStops.length-2&&h>topoStops[i+1])i++;
 const f=clamp((h-topoStops[i])/(topoStops[i+1]-topoStops[i]),0,1),a=topoRGB[i],b=topoRGB[i+1];
 return a.map((v,j)=>Math.round(v+(b[j]-v)*f));
}
function hillshade(east,west,north,south,lat,dx,dy,online){
 // Physical horizontal distances, then vertically exaggerated for cartography.
 const sx=(east-west)/(2*dx*111320*Math.cos(lat*Math.PI/180)),sy=(north-south)/(2*dy*111320),ex=online?3.2:12;
 const nx=-sx*ex,ny=-sy*ex,nz=1,norm=Math.hypot(nx,ny,nz);
 // NW illumination at 45° elevation; neutral illumination on flat ground.
 const illumination=(-.5*nx+.5*ny+Math.SQRT1_2*nz)/norm;
 return clamp((illumination-Math.SQRT1_2)*1.9,-.86,.48);
}
function drawTerrain(ctx,b,fast=false){
 if(terrainMode==='weather'){terrainStatus();return}
 if(!fast)requestTerrain(b);
 const online=demComplete(),key=[b.west,b.east,b.south,b.north,b.w,b.h,online,online?demVersion:0,terrainMode,fast].join('/');
 if(!terrainCanvas)terrainCanvas=document.createElement('canvas');
 if(key!==terrainRenderKey){
  terrainRenderKey=key;
  const w=Math.min(fast?104:440,b.w),h=Math.round(w*b.h/b.w),topo=terrainMode==='topo';
  terrainCanvas.width=w;terrainCanvas.height=h;
  const out=terrainCanvas.getContext('2d'),img=out.createImageData(w,h),dx=(b.east-b.west)/w,dy=(b.north-b.south)/h;
  // Sample a padded height grid once; reuse neighboring samples for slope.
  const heights=new Float32Array((w+2)*(h+2)),stride=w+2;
  // Project each column and row once, rather than calling Mercator math and
  // constructing tile keys for every pixel during every map frame.
  const z=online?demVisible[0].z:0,g=offlineTerrain();
  const cols=Array.from({length:stride},(_,i)=>{const lon=b.west+(i-.5)*dx;return {offline:(lon-g.west)/g.step,online:online?tileX(lon,z):0}});
  const rows=Array.from({length:h+2},(_,j)=>{const lat=b.north-(j-.5)*dy;return {offline:(g.north-lat)/g.step,online:online?tileY(lat,z):0,lat}});
  const tileRows=new Map();
  function pixel(tx,ty){
   const x=Math.floor(tx/256),y=Math.floor(ty/256),t=tileRows.get(y)?.get(x);
   return t?t.v[(ty-y*256)*256+tx-x*256]:NaN;
  }
  if(online)for(const t of demVisible){
   const d=demCache.get(t.key);if(!d||d.w!==256||d.h!==256)continue;
   if(!tileRows.has(t.y))tileRows.set(t.y,new Map());tileRows.get(t.y).set(t.x,d);
  }
  for(let j=0;j<h+2;j++)for(let i=0;i<stride;i++){
   const c=cols[i],r=rows[j];let e=NaN;
   if(online){
    const u=c.online*256-.5,v=r.online*256-.5,x=Math.floor(u),y=Math.floor(v),fx=u-x,fy=v-y;
    const a=pixel(x,y),b=pixel(x+1,y),d=pixel(x,y+1),f=pixel(x+1,y+1);
    e=(a*(1-fx)+b*fx)*(1-fy)+(d*(1-fx)+f*fx)*fy;
    if(!Number.isFinite(e)){
     const t=tileRows.get(Math.floor(r.online))?.get(Math.floor(c.online));
     if(t)e=bilinearHeight(t.v,t.w,t.h,(c.online%1)*256-.5,(r.online%1)*256-.5);
    }
   }
   heights[j*stride+i]=Number.isFinite(e)?e:bilinearHeight(g.v,g.width,g.height,c.offline,r.offline);
  }
  let land=null;
  if(topo){
   const mask=document.createElement('canvas');mask.width=w;mask.height=h;const m=mask.getContext('2d',{willReadFrequently:true}),mb={...b,w,h};
   m.fillStyle='#fff';
   for(const f of mapBoundaries){const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;for(const poly of polys){m.beginPath();for(const ring of poly)pathRing(m,ring,mb);m.fill('evenodd')}}
   land=m.getImageData(0,0,w,h).data;
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const k=(j+1)*stride+i+1,n=(j*w+i)*4,e=heights[k],lat=b.north-(j+.5)*dy;
   let shade=hillshade(heights[k+1],heights[k-1],heights[k-stride],heights[k+stride],lat,dx,dy,online);
   const ocean=topo?land[n+3]<128:e<-5;
   if(ocean)shade=0;
   if(topo){
    const c=ocean?[185,211,225]:topoColor(e);const factor=shade<0?1+shade*.45:1+shade*.18;
    img.data[n]=Math.round(c[0]*factor);img.data[n+1]=Math.round(c[1]*factor);img.data[n+2]=Math.round(c[2]*factor);img.data[n+3]=255;
   }else{
    const c=shade>0?255:0;img.data[n]=img.data[n+1]=img.data[n+2]=c;
    img.data[n+3]=Math.round(Math.min(.34,Math.abs(shade)*.43)*255);
   }
  }
  out.putImageData(img,0,0);
 }
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(terrainCanvas,0,0,b.w,b.h);ctx.restore();if(!fast)terrainStatus();
}

// Observation-map prototype. Replace demoObservationAdapter with a licensed
// observation feed; a model forecast is never presented as an observation.
const temperatureMapStops=[-40,-30,-20,-10,0,10,20,35,50];
const windMapStops=[0,5,10,20,40,60,100,150,200];
const temperatureMapColors=['#321355','#5b2495','#424fbc','#409add','#67d5d4','#f8d56d','#f59248','#d9444e','#72104b'];
const windMapColors=['#e6f1df','#92d7b9','#53bfaa','#3e99b6','#6654b4','#b74d9d','#f18b60','#e36036','#821834'];
const liveLayers={
 radar:{label:'Niederschlagsradar',unit:'mm/h',stops:[0.1,0.5,2,5,10,15,25,50],colors:['#a3dcff','#62b5ff','#2984e8','#2058c6','#15368d','#542382','#401468','#260839']},
 reflectivity:{label:'Maximale Radarreflektivität · DMAX',unit:'dBZ',stops:[5,15,25,35,45,50,55,60],colors:['#9acbff','#377ce5','#3bbc68','#d2e838','#f9a52b','#ed412e','#b70082','#6400aa']},
 doppler:{label:'Doppler · Radialwind VRADH',unit:'m/s',stops:[-30,-20,-10,-2,0,2,10,20,30],colors:['#004525','#008b49','#27c374','#96e6ae','#b9c3c8','#ffc1a3','#f77157','#d6303c','#7e102f']},
 sunshine:{label:'Sonnenscheindauer · letzte Stunde',unit:'min',stops:[0,1,10,20,30,45,55],colors:['#3a495e','#718da5','#c0caa8','#f1e07c','#ffc94a','#f8971f','#de5717']},
 solar:{label:'Globalstrahlung · Stundenmittel',unit:'W/m²',stops:[0,10,50,100,200,400,700],colors:['#3a495e','#718da5','#c0caa8','#f1e07c','#ffc94a','#f8971f','#de5717']},
 satellite:{label:'Meteosat · GeoColour',unit:'',stops:[],colors:[]},
 types:{label:'Niederschlagsart',unit:'',stops:['Regen','Schneeregen','Schnee','Gefr. Regen','Hagel'],colors:['#2984e8','#ad9be1','#e261a0','#e6a249','#ff00e6']},
 snowfall:{label:'Schneefall (Wasseräquivalent)',unit:'mm/h',stops:[0.1,0.5,1,2,5,10],colors:['#ffd0e7','#f99fc9','#ed6eab','#d64288','#b52069','#790c47']},
 snowcover:{label:'Schneehöhe',unit:'cm',stops:[1,3,5,10,20,40,80],colors:['#ffe1ef','#ffc1df','#f99fc9','#ed6eab','#d64288','#b52069','#790c47']},
 temperature:{label:'Aktuelle Temperatur · 2 m',unit:'°C',stops:temperatureMapStops,colors:temperatureMapColors},
 wind:{label:'Mittlerer Wind · 10 m',unit:'km/h',stops:windMapStops,colors:windMapColors},
 gust:{label:'Windböen · 10 m',unit:'km/h',stops:windMapStops,colors:windMapColors},
 lightning:{label:'Blitzaktivität · letzte 30 Min.',unit:'Alter',stops:['0–5 min','5–15 min','15–30 min'],colors:['#ffec55','#ffaa3b','#e97143']}
};
let weatherForecastBridge=null;
let mapSource='model',liveLayer='satellite',liveScenario='winter',liveMinute=0,liveLightning=false,liveSymbols=true,liveTempDay=0,liveTempHour=12,liveRadarDaily=false;
const liveTimeBases={winter:Date.UTC(2026,10,15,12,0),summer:Date.UTC(2026,6,15,14,0)};
const nowcastLayers=new Set(['radar','types','snowfall']);
const imageLayers=new Set(['reflectivity','satellite','doppler','sunshine','solar']);
const solarLayers=new Set(['sunshine','solar']);
function liveHasDayTabs(){return ['temperature','wind','gust'].includes(liveLayer)||nowcastLayers.has(liveLayer)}
function liveHourlyMode(){return liveHasDayTabs()&&(!nowcastLayers.has(liveLayer)||liveRadarDaily)}
function liveMaxMinute(){if(liveLayer==='satellite'&&realLiveEnabled)return satelliteRvTimelineMax();return nowcastLayers.has(liveLayer)?(realLiveEnabled?typedRadarTimelineMax():90):0}
function liveBaseHour(){return typeof realLiveEnabled!=='undefined'&&realLiveEnabled?new Date().getUTCHours():liveScenario==='summer'?14:12}
function liveDisplayMinute(){return liveHourlyMode()?liveTempDay*1440+(liveTempHour-liveBaseHour())*60:clamp(liveMinute,liveLayer==='satellite'&&realLiveEnabled?-1440:-120,liveMaxMinute())}
function liveIsFuture(){return liveDisplayMinute()>0}
function liveTimeKind(){return liveIsFuture()?(liveLayer==='temperature'?'Temperaturprognose':liveLayer==='wind'?'Windprognose':liveLayer==='gust'?'Böenprognose':liveHourlyMode()?'Niederschlagsprognose':'Radarprognose'):'Beobachtung'}
function resetLiveTime(){satelliteTimelineAnchor=null;typedRadarAnchor=null;liveMinute=0;liveTempDay=0;liveTempHour=liveBaseHour();liveRadarDaily=false}
function firstLiveDay(){return ['temperature','wind','gust'].includes(liveLayer)&&realLiveEnabled?-1:0}
function selectLiveDay(day){stopPlay();liveTempDay=clamp(day,firstLiveDay(),2);if(nowcastLayers.has(liveLayer))liveRadarDaily=true;scheduleMap()}
function selectLiveNowcast(minute=0){stopPlay();liveRadarDaily=false;setLiveTimelineMinute(clamp(minute,-120,liveMaxMinute()));scheduleMap()}
const liveGrid=.025;
const liveGauss=(x,y,cx,cy,sx,sy)=>Math.exp(-.5*((x-cx)/sx)**2-.5*((y-cy)/sy)**2);
let thermalShiftMinute=null,thermalShiftScenario='',thermalShiftValue=0;
function demoThermalShift(minute,scenario){
 if(thermalShiftMinute===minute&&thermalShiftScenario===scenario)return thermalShiftValue;
 const t=minute/60,baseHour=scenario==='summer'?14:12,amplitude=scenario==='summer'?5.5:3.2;
 const dailyCycle=h=>Math.cos((h-14.5)*Math.PI/12);
 thermalShiftMinute=minute;thermalShiftScenario=scenario;return thermalShiftValue=amplitude*(dailyCycle(baseHour+t)-dailyCycle(baseHour))+(scenario==='winter'?-1.7:.8)*t/24;
}
function liveObservation(lon,lat,minute=liveMinute,scenario=liveScenario){
 const t=minute/60,dx=lon-10,dy=lat-51;
 const texture=.68+.32*Math.sin(lon*19+lat*13)*Math.cos(lat*25-lon*7);
 let rate=0,temp=18,cover=0,hail=false,freezing=false;
 if(scenario==='summer'){
  const cells=[[7.4,50.2,48,.32,.23],[9.1,51.0,65,.28,.22],[10.3,49.4,32,.35,.25],[12.3,52.6,49,.3,.23],[13.2,48.5,40,.26,.2],[5.4,47.6,28,.4,.25]];
  for(const [x,y,a,sx,sy] of cells){rate+=a*liveGauss(lon,lat,x+t*.55,y+t*.2,sx,sy)+3.2*liveGauss(lon,lat,x+t*.55,y+t*.2,sx*2.5,sy*2.1)}
  rate*=texture;temp=23-dy*.65-dx*.14-Math.max(0,offlineHeight(lon,lat))*.005;
  // Explicit simulated hail cores in selected example storms; intensity
  // alone is NOT a hail classifier for a future live observation feed.
  hail=liveGauss(lon,lat,9.1+t*.55,51+t*.2,.12,.10)>.46||liveGauss(lon,lat,7.4+t*.55,50.2+t*.2,.10,.08)>.55;
 }else{
  const frontX=8.5+t*.7+(lat-51)*.38+Math.sin(lat*1.8)*.37;
  const band=liveGauss(lon,lat,frontX,51,.63,4.5);
  rate=(band*(3.4+4.8*liveGauss(lon,lat,9+t*.7,49.6,1.5,1.4))+2.5*liveGauss(lon,lat,13+t*.5,52.5,1.4,.85))*texture;
  const h=Math.max(0,offlineHeight(lon,lat));temp=4.4-dy*.62-dx*.34-h*.006;
  // A small simulated cold-air pool beneath warmer air aloft allows the
  // freezing-rain symbol and separate orange field to be tested.
  freezing=liveGauss(lon,lat,8.9,51.65,.34,.20)>.48;
  cover=offlineHeight(lon,lat)<-5?0:Math.max(0,Math.min(110,(-temp+.2)*2.4+Math.max(0,h-650)*.025));
 }
 // Additional synthetic systems arrive during the multi-day forecast.
 // The original short-range radar motion is unchanged through +90 min.
 if(t>1.5){
  const incoming=(hour,x,y,sx,sy,a)=>{const dt=t-hour;return a*liveGauss(lon,lat,x+dt*.52,y+dt*.08,sx,sy)*Math.exp(-.5*(dt/9)**2)};
  if(scenario==='winter')rate+=texture*(incoming(24,8.2,51.5,.85,3.8,6.7)+incoming(48,10.0,49.2,1.1,2.1,5.4));
  else rate+=texture*(incoming(25,8.2,50.3,.38,.30,29)+incoming(28,10.2,51.3,.42,.33,41)+incoming(49,7.1,49.2,.45,.37,32)+incoming(53,11.1,52.2,.4,.33,38));
 }
 // Hourly temperature evolution, anchored to the original observation.
 temp+=demoThermalShift(minute,scenario);
 if(rate<.1)rate=0;
 const type=rate===0?'none':hail?'hail':freezing?'freezing':temp<=-.7?'snow':temp<=1.1?'mixed':'rain';
 const wind=Math.max(0,12+19*liveGauss(lon,lat,7.8+t*.2,53.9,3,1.8)+9*liveGauss(lon,lat,12,48,2.1,1.1)+5*Math.sin(lon*.8+lat*.6+t*.3));
 const direction=(240+22*Math.sin(lon*.6+lat*.2)+t*4+360)%360;
 return {rate,type,snowfall:type==='snow'?rate:type==='mixed'?rate*.4:0,cover,temp,wind,direction};
}
// Fixed, deterministic demo strikes: positions and times are stable between
// zooms and playback frames. Their age is relative to the displayed frame.
function makeDemoStrikes(){
 const strikes=[];let seed=117;
 const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
 const cells=[[7.4,50.2],[9.1,51],[10.3,49.4],[12.3,52.6],[13.2,48.5],[5.4,47.6]];
 for(let m=-150;m<=0;m+=2)for(const [x,y] of cells){
  if(rand()<.32)continue;
  strikes.push({lon:x+m/60*.55+(rand()-.5)*.6,lat:y+m/60*.2+(rand()-.5)*.45,minute:m});
 }
 return strikes;
}
const demoStrikes=makeDemoStrikes();
const demoObservationAdapter={
 kind:'demo',sample:(lon,lat,minute,scenario)=>liveObservation(Math.round(lon/liveGrid)*liveGrid,Math.round(lat/liveGrid)*liveGrid,minute,scenario),
 strikes:(minute,scenario)=>scenario==='summer'?demoStrikes.filter(s=>s.minute<=minute&&s.minute>minute-30):[]
};
function liveTime(){return typeof realLiveEnabled!=='undefined'&&realLiveEnabled?realLiveTime():new Date(liveTimeBases[liveScenario]+liveDisplayMinute()*60000)}
function liveColor(layer,s){
 const p=liveLayers[layer];let i;
 if(['temperature','wind','gust'].includes(layer)){
  const v=layer==='temperature'?s.temp:s.wind;let k=0;
  while(k<p.stops.length-2&&v>p.stops[k+1])k++;
  const a=rgbForLive(p.colors[k]),b=rgbForLive(p.colors[k+1]),f=clamp((v-p.stops[k])/(p.stops[k+1]-p.stops[k]),0,1);
  return '#'+a.map((c,j)=>Math.round(c+(b[j]-c)*f).toString(16).padStart(2,'0')).join('');
 }
 if(layer==='types'){i=['rain','mixed','snow','freezing','hail'].indexOf(s.type);return i<0?null:p.colors[i]}
 if(layer==='radar'){
  if(s.rate<.1||s.type==='none')return null;
  if(s.type==='hail')return liveLayers.types.colors[4];
  if(s.type==='mixed')return liveLayers.types.colors[1];
  if(s.type==='freezing')return liveLayers.types.colors[3];
  if(s.type==='snow')return liveColor('snowfall',s);
 }
 const v=layer==='radar'?s.rate:layer==='snowfall'?s.snowfall:s.cover;
 if(v<p.stops[0])return null;
 i=0;while(i<p.stops.length-1&&v>=p.stops[i+1])i++;return p.colors[i];
}
const liveRGB=new Map();
function rgbForLive(hex){if(!liveRGB.has(hex))liveRGB.set(hex,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));return liveRGB.get(hex)}
let liveBuffer=null,liveRasterKey='';
function drawLiveBase(ctx,b,neutral=liveLayer==='satellite'&&realLiveEnabled){
 ctx.fillStyle=neutral?'#263c45':'#7e9faf';ctx.fillRect(0,0,b.w,b.h);
 ctx.fillStyle=neutral?'#294b36':'#739369';
 for(const f of mapBoundaries){const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;for(const poly of polys){ctx.beginPath();for(const ring of poly)pathRing(ctx,ring,b);ctx.fill('evenodd')}}
}
function drawLiveField(ctx,b,fast){
 if(imageLayers.has(liveLayer)&&!realLiveEnabled)return;
 if(typeof realLiveEnabled!=='undefined'&&realLiveEnabled)return drawRealLiveField(ctx,b,fast);
 if(liveLayer==='lightning')return;
 const minute=liveDisplayMinute(),w=Math.round(b.w/(fast?7:2.5)),h=Math.round(b.h/(fast?7:2.5)),key=[liveLayer,liveScenario,minute,b.west,b.east,b.south,b.north,w,h].join('/');
 if(!liveBuffer)liveBuffer=document.createElement('canvas');
 if(key!==liveRasterKey){
  liveRasterKey=key;liveBuffer.width=w;liveBuffer.height=h;
  const c=liveBuffer.getContext('2d'),im=c.createImageData(w,h),samples=new Map();
  for(let j=0;j<h;j++){
   const lat=b.north-(j+.5)/h*(b.north-b.south),iy=Math.round(lat/liveGrid);
   for(let i=0;i<w;i++){
    const lon=b.west+(i+.5)/w*(b.east-b.west),ix=Math.round(lon/liveGrid),k=ix+':'+iy;
    if(!samples.has(k))samples.set(k,liveColor(liveLayer,demoObservationAdapter.sample(lon,lat,minute,liveScenario)));
    const color=samples.get(k);if(!color)continue;
    const rgb=rgbForLive(color),n=(j*w+i)*4;
    im.data[n]=rgb[0];im.data[n+1]=rgb[1];im.data[n+2]=rgb[2];im.data[n+3]=layerAlpha(liveLayer);
   }
  }
  c.putImageData(im,0,0);
 }
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(liveBuffer,0,0,b.w,b.h);ctx.restore();
}
function drawLiveWindArrows(ctx,b,minute=liveDisplayMinute(),scenario=liveScenario,spacing=80,scale=1){
 const real=typeof realLiveEnabled!=='undefined'&&realLiveEnabled,info=real?realLiveInfo():null;if(real&&!info.observedGrid&&!info.model)return;
 ctx.save();ctx.lineWidth=1.6*scale;ctx.strokeStyle='#1c2b3dcc';ctx.lineCap='round';ctx.lineJoin='round';
 for(let y=spacing/2;y<b.h;y+=spacing)for(let x=spacing/2;x<b.w;x+=spacing){
  const [lon,lat]=lonlat(x,y,b),point=[lon,lat],s=real?(info.observedGrid?{direction:WeatherObservation.mapValue('winddir',point),wind:WeatherObservation.mapValue('wind',point)}:realLiveSample(lon,lat,info.date.getTime(),info.model)):demoObservationAdapter.sample(lon,lat,minute,scenario);if(!Number.isFinite(s.direction)||real&&!(s.wind>=2))continue;
  const a=(s.direction+180)*Math.PI/180,dx=Math.sin(a)*9*scale,dy=-Math.cos(a)*9*scale;
  ctx.beginPath();ctx.moveTo(x-dx,y-dy);ctx.lineTo(x+dx,y+dy);ctx.lineTo(x+dx*.46-dy*.45,y+dy*.46+dx*.45);
  ctx.moveTo(x+dx,y+dy);ctx.lineTo(x+dx*.46+dy*.45,y+dy*.46-dx*.45);ctx.stroke();
 }ctx.restore();
}
function layerAlpha(layer){return layer==='snowcover'?185:255}
// Lightweight, geographically anchored marks. They describe the sampled
// precipitation type and supplement, rather than replace, the color scale.
function liveSymbolPath(ctx,type,x,y,r){
 ctx.beginPath();
 const drop=type==='rain'||type==='freezing';
 if(drop){
  ctx.moveTo(x,y-r);ctx.bezierCurveTo(x-r*.45,y-r*.35,x-r*.75,y+.02*r,x-r*.75,y+r*.30);
  ctx.bezierCurveTo(x-r*.75,y+r*1.2,x+r*.75,y+r*1.2,x+r*.75,y+r*.30);
  ctx.bezierCurveTo(x+r*.75,y+.02*r,x+r*.45,y-r*.35,x,y-r);ctx.closePath();
 }else{
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3,vx=Math.cos(a),vy=Math.sin(a),px=-vy,py=vx;
   ctx.moveTo(x,y);ctx.lineTo(x+vx*r,y+vy*r);
   for(const sign of [-1,1]){
    ctx.moveTo(x+vx*r*.64,y+vy*r*.64);
    ctx.lineTo(x+vx*r*.38+sign*px*r*.26,y+vy*r*.38+sign*py*r*.26);
   }
  }
 }
 ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=3.8;ctx.strokeStyle='#14283be6';ctx.stroke();
 if(drop){ctx.fillStyle=type==='freezing'?'#e6a249':'#e4f6ff';ctx.fill()}
 ctx.lineWidth=1.8;ctx.strokeStyle='#fff';ctx.stroke();
}
function drawLiveSymbols(ctx,b){
 if(typeof realLiveEnabled!=='undefined'&&realLiveEnabled){
  if(liveLayer==='satellite')return drawOwnRadarSymbols(ctx,b,displayedSatelliteRadar(realLiveInfo())?.frame,'radar');
  if(!['radar','types','snowfall'].includes(liveLayer)||liveHourlyMode())return 0;
  return drawOwnRadarSymbols(ctx,b,readyRadarFrame(ownRadarFrame(realLiveTime(),liveMinute===0),liveLayer,liveMinute===0),liveLayer);
 }
 if(!liveSymbols||!['radar','types','snowfall'].includes(liveLayer))return 0;
 const dx=(b.east-b.west)*76/b.w,dy=(b.north-b.south)*76/b.h;
 let count=0;ctx.save();
 for(let j=Math.ceil(b.south/dy);j<=Math.floor(b.north/dy);j++)for(let i=Math.ceil(b.west/dx);i<=Math.floor(b.east/dx);i++){
  // Check the center and nearby samples to show a mark even in a narrow band.
  let best=null;
  for(const [ox,oy] of [[0,0],[-.23,0],[.23,0],[0,-.23],[0,.23]]){
   const lon=(i+ox)*dx,lat=(j+oy)*dy,[x,y]=xy(lon,lat,b);
   if(x<12||x>b.w-12||y<12||y>b.h-12)continue;
   const s=demoObservationAdapter.sample(lon,lat,liveDisplayMinute(),liveScenario);
   if(!['snow','mixed','freezing'].includes(s.type)||s.rate<.5||liveLayer==='snowfall'&&s.snowfall<.5)continue;
   best={x,y,s};break;
  }
  if(!best)continue;
  const {x,y,s}=best,r=8.5;
  // Rain stays unmarked. Mixed precipitation always gets a pair; freezing
  // rain has its own orange drop, never a snowflake.
  if(s.type==='mixed'){liveSymbolPath(ctx,'rain',x-7,y,6);liveSymbolPath(ctx,'snow',x+7,y,6)}
  else liveSymbolPath(ctx,s.type==='freezing'?'freezing':'snow',x,y,r);
  count++;
 }
 ctx.restore();return count;
}
function drawLiveStrikes(ctx,b){
 if(typeof realLiveEnabled!=='undefined'&&realLiveEnabled)return;
 if(liveIsFuture()||liveLayer!=='lightning'&&!liveLightning)return;
 const minute=liveDisplayMinute();ctx.save();const strikes=demoObservationAdapter.strikes(minute,liveScenario);
 for(const s of strikes){
  if(s.lon<b.west||s.lon>b.east||s.lat<b.south||s.lat>b.north)continue;
  const [x,y]=xy(s.lon,s.lat,b),age=minute-s.minute,r=mapZoom>=5?4:3;
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=liveLayers.lightning.colors[age<=5?0:age<=15?1:2];ctx.fill();ctx.strokeStyle='#4f3322';ctx.lineWidth=1;ctx.stroke();
 }
 ctx.restore();
}
function precipitationRateText(rate){return !Number.isFinite(rate)||rate<0?'—':rate>0&&rate<.1?'unter 0,1':localFormat(rate,1);}
function radarSampleLabel(r){if(!r||!Number.isFinite(r.rate)||r.rate<0)return 'Keine Messung';if(r.rate===0)return 'Trocken · 0 mm/h';const rate=precipitationRateText(r.rate);return (r.code===1?'Niederschlag (Art offen)':radarTypeNames[r.code])+(r.estimated?' (geschätzt)':'')+' · '+rate+' mm/h';}
function compactLiveMap(){
 return mapSource==='live'&&terrainMode!=='topo'&&typeof realLiveEnabled!=='undefined'&&realLiveEnabled&&['satellite','radar','types','snowfall','reflectivity','doppler'].includes(liveLayer);
}
function mapSampleCopy(detail,visible,technical=visible){
 if(detail){detail.text=technical;return visible}
 return technical;
}
function liveSampleText(lon,lat,detail=null){
 if(liveLayer==='satellite'&&realLiveEnabled&&liveMinute!==0){
  const info=selectedSatelliteInfo(),point=[lon,lat],cloud=WeatherObservation.sampleField(info.mask,point);
  const shown=timelineRadarView(info),r=timelineRadarSample(shown,point);
  const inside=info.img&&lon>=1&&lon<=19&&lat>=44&&lat<=58,projected=info.prediction&&lon>=info.prediction.bounds[0]&&lon<=info.prediction.bounds[2]&&lat>=info.prediction.bounds[1]&&lat<=info.prediction.bounds[3];
  const value=(Number.isFinite(cloud)?Math.round(cloud)+' % Wolkenopazität':projected?'Satelliten-Wolkenprognose':info.hold?'Letzte Satellitenmessung '+localTime(info.hold.time,{hour:'2-digit',minute:'2-digit'}):inside?'Satellit':'Wolkenbild lädt')+' · '+(r?radarSampleLabel(r)+(r.time!==info.date.getTime()||r.source?.includes('OPERA NIMBUS')?' · '+localTime(r.time,{hour:'2-digit',minute:'2-digit'}):''):'Radar lädt / außerhalb Messgebiet');
  return mapSampleCopy(detail,value,value+(detail&&r?.source?' · '+r.source:''));
 }
 if(liveLayer==='satellite'&&realLiveEnabled){const info=satelliteLayerInfo(),v=WeatherObservation.sampleField(info.mask,[lon,lat]),frame=displayedSatelliteRadar(info)?.frame,r=observedMapRadarPixel(frame,[lon,lat]);const value=(Number.isFinite(v)?(v===0?'Wolkenfrei':Math.round(v)+' % Wolkenopazität') :info.useImage?'Satellitenbild':'Keine Wolkenmaskendaten')+' · '+(r?radarSampleLabel(r):'Keine Radarmessung am Punkt'),regional=!!r?.source?.includes('OPERA NIMBUS'),time=regional?' · '+localTime(r.time,{hour:'2-digit',minute:'2-digit'}):'';return mapSampleCopy(detail,value+time,value+(regional?' · '+r.source+time:detail&&r?.source?' · '+r.source:''));}
 if(solarLayers.has(liveLayer)){const p=currentLiveImage(),v=solarValue(p,[lon,lat]);return Number.isFinite(v)?localFormat(v)+' '+p.unit+' · '+timeText(new Date(p.time))+' · DUETT':'Keine aktuelle Rasteranalyse am Punkt'}
 if(imageLayers.has(liveLayer))return realLiveEnabled?'Bildprodukt · keine numerische Punktabfrage':'Nur als echtes Bildprodukt verfügbar';
 if(typeof realLiveEnabled!=='undefined'&&realLiveEnabled){const info=realLiveInfo();if(!info.available)return 'Keine Daten';if(info.temperatureHistory){const r=nearestTemperatureStation(info.temperatureHistory,[lon,lat]);return r?temperatureText(r.values.temp2)+' °C · '+stationTemperatureTime(r):'Keine Stationsmessung an diesem Punkt';}if(info.observedGrid){const v=WeatherObservation.sampleField(info.observedGrid,[lon,lat]);return Number.isFinite(v)?displayValue(v,liveLayers[liveLayer].unit)+' '+liveLayers[liveLayer].unit+' · '+info.observedGrid.source:'Außerhalb verfügbarer Analyseabdeckung';}if(info.radar){const frame=readyRadarFrame(ownRadarFrame(info.date,liveMinute===0),liveLayer,liveMinute===0);if(!frame)return 'Radardaten werden geladen / nicht verfügbar';const raw=liveLayer==='radar'?observedMapRadarPixel(frame,[lon,lat]):ownRadarPixel(frame,[lon,lat]),ground=liveMinute===0&&!frame.forecast&&raw?resolveLivePhase([lon,lat],raw,Date.now()):null,sample=ground?.kind==='ground'?{...raw,code:ground.code,source:ground.source+' '+localTime(ground.time,{hour:'2-digit',minute:'2-digit'})+' · Rate: '+raw.source,time:raw.time,estimated:false}:raw;if(!sample)return 'Keine Rasterdaten am Punkt';const value=radarTypeNames[sample.code]+(sample.estimated?' · geschätzt':'')+(Number.isFinite(sample.rate)?' · '+precipitationRateText(sample.rate)+' mm/h':''),time=Number.isFinite(sample.time)?' · '+localTime(sample.time,{hour:'2-digit',minute:'2-digit'}):'';return mapSampleCopy(detail,value+time,value+(sample.source?' · '+sample.source:'')+time);}
  if(['types','snowfall'].includes(liveLayer)&&info.model){const f={...info.model,point:[lon,lat]},v=frameVal(f,'rainrate');return Number.isFinite(v)?radarTypeNames[modelPhaseAtPoint(f,v>0)]+' · '+precipitationRateText(v)+' mm/h · Modell':'Keine Daten'}const s=realLiveSample(lon,lat,info.date.getTime(),info.model);return displayValue(liveLayer==='temperature'?s.temp:liveLayer==='wind'?s.wind:liveLayer==='gust'?s.gust:liveLayer==='radar'?s.rate:s.cover,liveLayers[liveLayer].unit)+' '+liveLayers[liveLayer].unit+' · Modell';}
 const s=demoObservationAdapter.sample(lon,lat,liveDisplayMinute(),liveScenario),f=v=>v.toLocaleString('de-DE',{maximumFractionDigits:1});
 const typeName=({none:'Trocken',rain:'Regen',mixed:'Schneeregen',snow:'Schnee',freezing:'Gefrierender Regen',hail:'Hagel'})[s.type];
 if(liveLayer==='types')return typeName;
 if(liveLayer==='radar')return typeName+' · '+f(s.rate)+' mm/h';
 if(liveLayer==='temperature')return temperatureText(s.temp)+' °C';
 if(['wind','gust'].includes(liveLayer))return f(s.wind)+' km/h · '+Math.round(s.direction)+'°';
 if(liveLayer==='lightning'){
  const count=demoObservationAdapter.strikes(liveDisplayMinute(),liveScenario).filter(p=>Math.hypot((p.lon-lon)*111*Math.cos(lat*Math.PI/180),(p.lat-lat)*111)<=20).length;
  return count+' Blitze / 20 km';
 }
 return f(liveLayer==='radar'?s.rate:liveLayer==='snowfall'?s.snowfall:s.cover)+' '+liveLayers[liveLayer].unit;
}
function liveLegend(){
 if(liveLayer==='satellite'){el('legend-name').textContent='Satellitenwolken + Niederschlagsradar';el('legend-unit').textContent='mm/h';return realRadarLegend()}
 if(typeof realLiveEnabled!=='undefined'&&realLiveEnabled&&(['types','snowfall'].includes(liveLayer)||liveLayer==='radar'&&!liveHourlyMode())){el('legend-name').textContent=liveLayer==='types'?'Niederschlagsart':liveLayer==='snowfall'?'Schneefall · Wasseräquivalent':'Niederschlagsradar';el('legend-unit').textContent=liveLayer==='types'?'':'mm/h';return realRadarLegend()}
 if(typeof realLiveEnabled!=='undefined'&&realLiveEnabled&&liveLayer==='radar'){const p=liveLayers.radar;el('legend-name').textContent='Mittlere Niederschlagsrate · Modell';el('legend-unit').textContent='mm/h';el('radar-type-legend').hidden=true;el('legend-strip').style.background='linear-gradient(90deg,'+p.colors.join(',')+')';el('legend-ticks').innerHTML=p.stops.map(v=>'<span>'+v.toLocaleString('de-DE')+'</span>').join('');el('live-lightning-note').hidden=true;return}
 const p=liveLayers[liveLayer],windGrid=liveLayer==='wind'&&realLiveEnabled&&liveTempDay===0&&liveTempHour===new Date().getUTCHours()&&typeof WeatherObservation!=='undefined'?WeatherObservation.mapField('wind'):null;el('legend-name').textContent=liveLayer==='temperature'?'Temperatur · 2 m':liveLayer==='wind'?(windGrid?.kind==='observation'&&windGrid.nominal10m!==true?'Mittlerer Wind · Stationsmesshöhen':'Mittlerer Wind · 10 m'):liveLayer==='radar'&&liveHourlyMode()?'Niederschlagsintensität':p.label;el('legend-unit').textContent=p.unit;
 if(liveLayer==='radar'){
  el('legend-strip').hidden=true;el('legend-ticks').hidden=true;
  const row=(name,scale)=>'<div class="radar-key-row"><b>'+name+'</b><div class="radar-key-swatches">'+scale.colors.map((c,i)=>'<span><i style="background:'+c+'"></i>'+scale.stops[i].toLocaleString('de-DE')+'</span>').join('')+'</div></div>';
  const box=el('radar-type-legend');box.hidden=false;
  box.innerHTML=row('Regen / Starkregen',p)+row('Schnee',liveLayers.snowfall)+
   '<div class="radar-key-categories">'+[1,3,4].map(i=>'<span><i style="background:'+liveLayers.types.colors[i]+'"></i>'+liveLayers.types.stops[i]+'</span>').join('')+'</div><small>Werte sind die Untergrenzen in mm/h. Hagel ist als Niederschlagsart separat markiert.</small>';
  el('live-lightning-note').hidden=!liveLightning||liveIsFuture();return;
 }
 const n=p.colors.length;el('legend-strip').style.background='linear-gradient(90deg,'+(['temperature','wind','gust'].includes(liveLayer)?p.colors.join(','):p.colors.map((c,i)=>c+' '+(i/n*100)+'%, '+c+' '+((i+1)/n*100)+'%').join(','))+')';
 el('legend-ticks').innerHTML=p.stops.map(v=>'<span>'+v.toLocaleString('de-DE')+'</span>').join('');
 el('live-lightning-note').hidden=liveLayer==='lightning'||!liveLightning||liveIsFuture();
}
function selectLiveLayer(id){
 stopPlay();if(liveLayer==='satellite'&&id!=='satellite')satelliteFrames.cancelObsolete();
 if(nowcastLayers.has(id)&&!nowcastLayers.has(liveLayer)){typedRadarAnchor=null;liveMinute=0;}
 else if(!nowcastLayers.has(id))typedRadarAnchor=null;
 liveLayer=id;if(!liveHasDayTabs())liveMinute=clamp(liveMinute,-120,liveMaxMinute());
 if(['temperature','wind','gust'].includes(id)){liveTempDay=0;liveTempHour=liveBaseHour();}
 if(imageLayers.has(id)){satelliteTimelineAnchor=null;liveMinute=0;if(realLiveEnabled){if(id==='doppler')fetchDoppler();else if(solarLayers.has(id))fetchSolar();else fetchLiveImagery()}}
 el('map-live-layer').value=id;scheduleMap();
}
function syncLiveTimeControls(){
 const enabled=mapSource==='live'&&terrainMode!=='topo',days=enabled&&liveHasDayTabs(),hourly=enabled&&liveHourlyMode(),radar=enabled&&nowcastLayers.has(liveLayer),nowcast=radar&&!hourly;
 const satellite=enabled&&liveLayer==='satellite'&&realLiveEnabled;
 // Keep the observation clock unchanged; the official RV run has its own clock.
 if(satellite){if(liveMinute===0)satelliteControlAnchor=satelliteTime();refreshSatelliteRvHorizon();}
 if(nowcast&&realLiveEnabled)refreshSatelliteRvHorizon();
 const rvEnd=satellite?satelliteRvEndpoint(satelliteTimelineAnchor??satelliteControlAnchor):nowcast&&realLiveEnabled?typedRadarRvEndpoint():null;
 const separateEnd=!!rvEnd&&rvEnd.offset!==120,showRvEnd=!!rvEnd&&(nowcast||separateEnd),key=el('map-nowcast-key'),now=el('map-nowcast-now'),end=el('map-nowcast-forward');
 el('map-temperature-days').hidden=!days;key.hidden=!(nowcast||separateEnd);now.hidden=satellite&&separateEnd;
 key.querySelector('span').textContent=showRvEnd?'DWD RV · Basis '+localTime(rvEnd.run,{hour:'2-digit',minute:'2-digit'}):'−120 Min.';
 if(showRvEnd){const valid=localTime(rvEnd.end,{hour:'2-digit',minute:'2-digit'});end.textContent='RV +120 Min. · '+valid;end.setAttribute('aria-label','Zum letzten veröffentlichten DWD-RV-Zeitschritt springen: '+valid+', 120 Minuten ab Modelllauf, '+rvEnd.offset+' Minuten ab Zeitregler-Basis');}
 else if(nowcast){const max=liveMaxMinute();end.textContent='+'+max+' Min. · Prognose';end.setAttribute('aria-label',max+' Minuten in die Radarprognose springen');}
 const radarButton=el('map-radar-nowcast');radarButton.hidden=!radar;radarButton.classList.toggle('active',nowcast);radarButton.setAttribute('aria-pressed',String(nowcast));
 if(radar){const caption='Kurzfrist<br>'+liveMaxMinute()+' Min.';if(radarButton.innerHTML!==caption)radarButton.innerHTML=caption;}
  el('map-time-controls').hidden=terrainMode==='topo'||enabled&&imageLayers.has(liveLayer)&&!(liveLayer==='satellite'&&realLiveEnabled);el('doppler-site-control').hidden=!(enabled&&liveLayer==='doppler'&&realLiveEnabled);el('doppler-volume-control').hidden=el('doppler-site-control').hidden;
 el('satellite-now').hidden=!(enabled&&liveLayer==='satellite'&&realLiveEnabled);
 if(!enabled)return;
 const slider=el('map-time');
 slider.removeAttribute('aria-valuetext');
 for(const id of ['map-time','map-back','map-next','map-play'])el(id).disabled=false;
 if(liveLayer==='satellite'&&realLiveEnabled){
  slider.min=-1440;slider.max=liveMaxMinute();slider.step=5;slider.value=liveMinute;
  slider.setAttribute('aria-label','Satellit und Radar, 24 Stunden zurück bis '+(liveMaxMinute()===120?'zwei Stunden':liveMaxMinute()+' Minuten')+' voraus');
  slider.setAttribute('aria-valuetext',el('map-time-label').textContent);
  return;
 }
 if(days){
  const base=typeof realLiveEnabled!=='undefined'&&realLiveEnabled?new Date():new Date(liveTimeBases[liveScenario]);
  document.querySelectorAll('[data-temperature-day]').forEach(b=>{
   const d=+b.dataset.temperatureDay,date=new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth(),base.getUTCDate()+d));
   b.hidden=d<firstLiveDay();
   b.textContent=['Gestern','Heute','Morgen','Übermorgen'][d+1]+' · '+date.toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit',timeZone:'UTC'});
   b.classList.toggle('active',hourly&&liveTempDay===d);b.setAttribute('aria-pressed',String(hourly&&liveTempDay===d));
  });
 }
 if(hourly){
  slider.min=0;slider.max=23;slider.step=1;slider.value=liveTempHour;slider.setAttribute('aria-label','Stunde der Wetterkarte (UTC)');
 }else{
  slider.min=-120;slider.max=liveMaxMinute();slider.step=5;slider.value=clamp(liveMinute,-120,liveMaxMinute());
  slider.setAttribute('aria-label',nowcast?'Radarzeit: zwei Stunden zurück bis '+liveMaxMinute()+' Minuten voraus'+(realLiveEnabled?'':' (Demo)'):'Beobachtungszeit'+(realLiveEnabled?'':' (Demo)'));
 }
}
function advanceLiveTime(){
 if(liveHourlyMode()){if(liveTempHour===23){liveTempHour=0;liveTempDay=(liveTempDay+1)%3}else liveTempHour++}
 else setLiveTimelineMinute(liveMinute>=liveMaxMinute()?(liveLayer==='satellite'&&realLiveEnabled?-1440:-120):liveMinute+5);
}
function setMapSource(source){
 weatherForecastBridge=null;stopPlay();endMapGesture();if(mapSource==='live'&&source!=='live'&&liveLayer==='satellite')satelliteFrames.cancelObsolete();mapSource=source;
 if(terrainMode==='topo'){terrainMode='weather-relief';el('map-terrain-mode').value=terrainMode}
 renderMap();if(source==='model'&&modelDataMode==='real')fetchMapAvailability(mapModel);
}

// Local preview cards and a full-screen presentation of the SAME interactive
// map. No duplicate map instance, network requests, or forecast state.
let mapFullScreen=false,mapFullReturn='map',mapFullScroll=0,mapInfoOpen=false;
const homeMapLayers=[['radar','Satellit + Niederschlagsradar','Wolken und Niederschlag'],['temperature','Temperaturkarte','Lufttemperatur · 2 m'],['wind','Windkarte','Spitzenböen · 10 m']];
const homePreviewCache=new Map();
function homeLocationPoint(place){
 if(Number.isFinite(place.lon)&&Number.isFinite(place.lat))return [place.lon,place.lat];
 const p=mapPlaceRecords.find(p=>p[0]===place.name)||mapPlaceRecords.find(p=>p[0].startsWith(place.name+' ('));
 return p?[p[1],p[2]]:null;
}
function homeCurrentSample(){
 const p=homeLocationPoint(location),s=p?demoObservationAdapter.sample(...p,0,'winter'):{temp:7+location.offset,wind:18,direction:225,rate:0,type:'none',cover:0};
 const weather={none:['Stark bewölkt','05_stark_bewoelkt'],rain:['Regen','12_regen_2'],snow:['Schneefall','21_schnee_2'],mixed:['Schneeregen','29_schneeregen_2'],freezing:['Gefrierender Regen','33_gefrierender_regen'],hail:['Hagel','36_starkes_gewitter']}[s.type];
 return {...s,temp:Math.round(s.temp),wind:Math.round(s.wind),gust:Math.round(s.wind*1.7),feels:Math.round(s.temp-3),condition:weather[0],icon:weather[1]};
}
function homeMapCards(group="all"){
 const live=group==="radar",layers=homeMapLayers.filter(([id])=>group==="all"||(id==="radar")===live);
 return '<section class="panel home-maps'+(live?' home-live-radar':group==='other'?' home-other-maps':'')+'"><div class="section-head"><div><h2>'+(live?'Live-Radar':group==='other'?'Weitere Wetterkarten':'Radar &amp; Live-Karten')+'</h2></div></div><div class="home-map-grid">'+layers.map(([id,title,desc])=>'<button class="home-map-card" data-home-map="'+id+'" aria-label="'+title+' im Vollbild öffnen"><div class="home-map-head"><div><strong>'+title+'</strong><small>'+desc+'</small></div><span aria-hidden="true">⛶</span></div><canvas id="home-map-'+id+'" width="'+(live?720:360)+'" height="'+(live?320:160)+'" aria-hidden="true"></canvas><div class="home-map-foot"><span id="home-value-'+id+'">'+(typeof weatherRealEnabled!=='undefined'&&weatherRealEnabled?'Daten werden geladen':'Demo')+'</span><b>Vollbild ›</b></div>'+(live?'<div class="home-cloud-time" id="home-cloud-time">Satellit lädt …</div>':'')+'</button>').join('')+'</div></section>';
}
function previewBounds(point){
 const [lon,lat]=point;return {west:lon-2.6,east:lon+2.6,south:lat-1.55,north:lat+1.55,w:360,h:160};
}
function previewField(canvas,layer,point,name){
 const b=previewBounds(point),ctx=canvas.getContext('2d');drawLiveBase(ctx,b);
 const small=document.createElement('canvas'),w=120,h=64;small.width=w;small.height=h;const c=small.getContext('2d'),img=c.createImageData(w,h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const [lon,lat]=lonlat((i+.5)/w*b.w,(j+.5)/h*b.h,b),s=demoObservationAdapter.sample(lon,lat,0,'winter'),color=liveColor(layer,s);
  if(!color)continue;const rgb=rgbForLive(color),n=(j*w+i)*4;img.data[n]=rgb[0];img.data[n+1]=rgb[1];img.data[n+2]=rgb[2];img.data[n+3]=255;
 }
 c.putImageData(img,0,0);ctx.imageSmoothingEnabled=layer!=='radar';ctx.drawImage(small,0,0,b.w,b.h);
 const geo=basemapData();drawAdmin(ctx,geo.states,b,'#222a3990',.65);drawAdmin(ctx,[geo.germany],b,'#202838',1.25);
 ctx.beginPath();for(const f of geo.europeBorders)if(visibleBox(f.box,b))pathLine(ctx,f.coords,b);ctx.strokeStyle='#2a3443b5';ctx.lineWidth=.8;ctx.stroke();
 if(layer==='wind')drawLiveWindArrows(ctx,b,0,'winter',50,.65);
 const [x,y]=xy(...point,b);ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#142b42';ctx.stroke();
 ctx.font='bold 12px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.strokeStyle='#172a40';ctx.lineWidth=3;ctx.strokeText(name,x,y-9);ctx.fillStyle='#fff';ctx.fillText(name,x,y-9);
}
function renderHomeMaps(){
 document.querySelectorAll('[data-home-map]').forEach(b=>b.onclick=()=>openHomeMap(b.dataset.homeMap));
 const point=homeLocationPoint(location);if(!point)return;
 if(typeof weatherRealEnabled!=='undefined'&&weatherRealEnabled){if(homeMapsVisible())renderRealHomeMaps(point);return}
 for(const [id] of homeMapLayers){
  const canvas=el('home-map-'+id),key=location.name+'/'+point.join(',')+'/'+id;
  if(!homePreviewCache.has(key)){
   const preview=document.createElement('canvas');preview.width=360;preview.height=160;previewField(preview,id,point,location.name);homePreviewCache.set(key,preview);
   if(homePreviewCache.size>24)homePreviewCache.delete(homePreviewCache.keys().next().value);
  }
  canvas.getContext('2d').drawImage(homePreviewCache.get(key),0,0);
  const s=demoObservationAdapter.sample(...point,0,'winter'),f=v=>v.toLocaleString('de-DE',{maximumFractionDigits:1});
  el('home-value-'+id).textContent=id==='radar'?(s.rate>0?f(s.rate)+' mm/h':'Trocken'):id==='temperature'?f(s.temp)+' °C':f(s.wind)+' km/h';
 }
}
let homePreviewObserver=null,homeMapRefreshTimer=null;
function homeMapsVisible(panel){
 if(activePage!=='weather'||document.hidden)return false;
 const visible=node=>{if(!node?.isConnected)return false;const b=node.getBoundingClientRect();return b.bottom>=-160&&b.top<innerHeight+160};
 return panel?visible(panel):Array.from(document.querySelectorAll('.home-maps')).some(visible);
}
// Model/radar packets arrive independently; combine notifications and
// never decode or paint offscreen previews in the background.
function scheduleHomeMaps(){
 if(!homeMapsVisible()||homeMapRefreshTimer!==null)return;
 homeMapRefreshTimer=setTimeout(()=>{homeMapRefreshTimer=null;if(homeMapsVisible())renderHomeMaps()},120);
}
function deferHomeMaps(){
 homePreviewObserver?.disconnect();const panels=document.querySelectorAll('.home-maps');if(!panels.length)return;
 document.querySelectorAll('[data-home-map]').forEach(b=>b.onclick=()=>openHomeMap(b.dataset.homeMap));
 if(typeof IntersectionObserver==='function'){
  homePreviewObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting&&e.target.isConnected))scheduleHomeMaps()},{rootMargin:'160px'});
  panels.forEach(panel=>homePreviewObserver.observe(panel));
 }else scheduleHomeMaps();
}
function setMapInfo(open){
 mapInfoOpen=!!open;el('page-map').classList.toggle('map-info-open',mapInfoOpen);
 el('map-info-toggle').setAttribute('aria-expanded',String(mapInfoOpen));
 if(mapInfoOpen)el('map-source-details').open=true;
}
function enterMapFull(returnPage='map',point=null){
 mapFullReturn=returnPage;mapFullScroll=typeof window!=='undefined'?window.scrollY:0;
 mapFullScreen=true;el('page-map').classList.toggle('map-fullscreen',true);document.body?.classList.toggle('map-fullscreen-active',true);setMapInfo(false);
 if(activePage!=='map')setPage('map');
 if(point)centerView(...point);
 renderMap();scheduleMap();
}
function exitMapFull(){
 if(!mapFullScreen)return;
 stopPlay();endMapGesture();setMapInfo(false);mapFullScreen=false;el('page-map').classList.toggle('map-fullscreen',false);document.body?.classList.toggle('map-fullscreen-active',false);
 if(mapFullReturn!=='map'){setPage(mapFullReturn);if(typeof window!=='undefined')window.scrollTo({top:mapFullScroll,behavior:'instant'})}
 else{refreshMap();if(typeof window!=='undefined')window.scrollTo({top:mapFullScroll,behavior:'instant'})}
}
function openHomeMap(id){
 if(!homeMapLayers.some(p=>p[0]===id))return;
 weatherForecastBridge=null;stopPlay();endMapGesture();mapSource='live';liveLayer=id==='radar'?'satellite':id==='wind'?'gust':id;liveScenario='winter';resetLiveTime();terrainMode='weather-relief';
 if(typeof weatherRealEnabled!=='undefined'&&weatherRealEnabled){realLiveEnabled=true;el('map-live-data-mode').value='real';resetLiveTime()}
 if(liveLayer==='satellite'&&realLiveEnabled)fetchLiveImagery();
 el('map-live-layer').value=liveLayer;el('map-live-scenario').value=liveScenario;el('map-terrain-mode').value=terrainMode;
 mapRegion='Deutschland';mapZoom=3.2;const point=homeLocationPoint(location);mapCenter=null;mapPoint=point;mapPointName=point?location.name:'';
 if(point){const b=baseBounds();if(point[0]<b.west||point[0]>b.east||point[1]<b.south||point[1]>b.north){mapRegion='Europa';mapZoom=13}}
 // Use the selected town as the camera anchor; adjust against full-size bounds.
 if(point)centerView(...point);
 enterMapFull('weather',point);
}
function compactMapSourceLabels(layer,model,data,valid){
 // Only abbreviate known source chains. Keep last-capture times and explicit
 // unavailable / loading / fallback statuses; do not infer time from slider.
 const shortRadar=s=>{
  if(/^(?:Keine |Letzte |Letzter |Radar lädt|Radarquelle|Außerhalb)/.test(s))return s;
  if(/DWD RV|Radar-Nowcast|Radarprognose/.test(s))return 'Radarprognose'+(/Ersatz|Fortschreibung/.test(s)?' · geschätzt':'')+(/Phase nicht verfügbar|Phasendaten fehlen/.test(s)?' · Art offen':'');
  if(/DWD RY|RADOLAN|OPERA NIMBUS|MeteoSchweiz|Radar-Messung/.test(s))return 'Radar-Messung'+(/Phase nicht verfügbar|Phasendaten fehlen/.test(s)?' · Art offen':'');
  return s;
 };
 if(layer==='satellite'){
  if(/Wolkenfortschreibung/.test(model))model='Wolkenprognose · geschätzt';
  else if(/CTH|GeoColour/.test(model)&&!/^Letzte |^Keine |^Satellit · /.test(model))model='Satellit · Beobachtung';
  return {model,data:shortRadar(data)};
 }
 if(['radar','types','snowfall'].includes(layer)&&model.startsWith('Eigenes Radar · ')){
  if(/^Radar-Messung:/.test(valid))model='Radar-Messung';
  else if(/^Radarprognose:/.test(valid))model=shortRadar(model);
 }
 return {model,data};
}
function updateFullMapLabels(){
 el('map-full-title').textContent=el('map-layer-title').textContent;
 const valid=modelValidDate();el('map-full-subtitle').textContent=terrainMode==='topo'?'Topografie':mapSource==='live'?timeText(liveTime())+(liveIsFuture()?' · Prognose (Demo)':' · DEMO'):mapModel+' · '+(valid?(modelDataMode==='real'?forecastTimeText(valid):timeText(valid)):'Keine zukünftigen Daten')+' · '+(modelDataMode==='demo'?'DEMO':realData()?modelProvider(mapModel):'AUSSTEHEND');
 el('map-full-layer-tabs').hidden=mapSource!=='live'||terrainMode==='topo';
 document.querySelectorAll('[data-full-layer]').forEach(b=>{const on=b.dataset.fullLayer===liveLayer;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});
 const compact=compactLiveMap()||bridgedModelWeather(),fold=el('map-source-details'),help=el('map-parameter-help');
 // The technical text is kept once: the interval already has its own node.
 el('map-info-summary').textContent=terrainMode==='topo'?'Geländehöhen in Metern.':mapSource==='live'?el('map-layer-title').textContent+(liveIsFuture()?' · Simulierte Prognose, keine Messdaten.':' · Simulierte Beobachtungen, keine Messdaten.')+(['wind','gust'].includes(liveLayer)?' Pfeile zeigen die Strömungsrichtung.':''):el('map-layer-title').textContent+' · '+mapModel+' · '+el('map-valid').textContent;
 if(mapSource==='live'&&terrainMode!=='topo'&&typeof realLiveEnabled!=='undefined'&&realLiveEnabled){
  const valid=el('map-valid').textContent,notice=el('map-data-notice').textContent,model=el('map-overlay-model').textContent,data=el('map-overlay-data').textContent;
  el('map-full-subtitle').textContent=valid+' · '+notice;
  el('map-info-summary').textContent=[el('map-view-description').textContent,valid,model,data].filter((v,i,a)=>v&&a.indexOf(v)===i).join(' · ');
  if(compact){const short=compactMapSourceLabels(liveLayer,model,data,valid);el('map-overlay-model').textContent=short.model;el('map-overlay-data').textContent=short.data;}
 }
 el('map-view-description').hidden=compact;
 if(fold.dataset.compact!==String(compact)){fold.dataset.compact=String(compact);fold.open=!compact||mapInfoOpen;}
 const explanation=mapSource==='model'&&terrainMode!=='topo'?parameterExplanation(mapLayer):null;
 help.hidden=!explanation&&!compact;
 help.setAttribute('aria-label',compact?'Karteninformationen und Quellen':'Aktuellen Kartenparameter erklären');
 if(compact){help.setAttribute('aria-controls','map-source-details');help.setAttribute('aria-expanded',String(fold.open))}
 else{help.removeAttribute('aria-controls');help.removeAttribute('aria-expanded');}
 if(bridgedModelWeather()){
  const d=realData(),provider=d?modelProvider(d.model):null;
  el('map-full-subtitle').textContent=(d?d.model+(ifsFallback(d)?' · 0,25° Ersatzlauf':'')+' · ':'')+el('map-valid').textContent+' · Modell';
  el('map-info-summary').textContent='Modellvorhersage, keine Radar- oder Satellitenbeobachtung.'+(d?' Quelle: '+(provider==='DWD'?'Deutscher Wetterdienst, eigene Auswertung · GeoNutzV':provider==='ECMWF'?'ECMWF Open Data · CC BY 4.0 · eigene Auswertung':'NOAA / NCEP GFS')+'.':'');
 }
 if(explanation)el('map-info-summary').textContent+=' · '+explanation;

}
function bindFullMap(){
 el('map-full-open').addEventListener('click',()=>enterMapFull('map'));
 el('map-full-close').addEventListener('click',exitMapFull);
 el('map-info-toggle').addEventListener('click',()=>setMapInfo(!mapInfoOpen));el('map-info-close').addEventListener('click',()=>setMapInfo(false));
 document.querySelectorAll('[data-full-layer]').forEach(b=>b.addEventListener('click',()=>selectLiveLayer(b.dataset.fullLayer)));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mapFullScreen&&!el('parameter-help-dialog').open){if(mapInfoOpen)setMapInfo(false);else exitMapFull()}});
 if(typeof window!=='undefined')window.addEventListener('resize',()=>{if(mapFullScreen)scheduleMap()});
}

// Fast offline municipality lookup plus explicit Photon/OpenStreetMap
// fallback for villages, hamlets, districts and postcodes. The public Photon
// endpoint is for low-volume demo use; deploy a dedicated instance later.
const locationOnlineEndpoint='https://photon.komoot.io/api';
let locationIndex=null,placeSearchResults=[],placeOnlineResults=[],placeQuery='',placeRequest=null,placeRequestId=0,placeStatus='';
const placeDetailsCache=new Map(),placeOnlineCache=new Map();
function placeText(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])}
function placeNorm(s){
 return String(s??'').toLocaleLowerCase('de-DE').replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
function placePlain(s){return String(s??'').toLocaleLowerCase('de-DE').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
const countryNames={DE:'Deutschland',AT:'Österreich',CH:'Schweiz',FR:'Frankreich',BE:'Belgien',NL:'Niederlande',LU:'Luxemburg',DK:'Dänemark',PL:'Polen',CZ:'Tschechien',GB:'Vereinigtes Königreich',IT:'Italien',ES:'Spanien',NO:'Norwegen',SE:'Schweden',FI:'Finnland',IE:'Irland'};
function countryName(code,fallback=''){
 if(countryNames[code])return countryNames[code];try{return new Intl.DisplayNames(['de'],{type:'region'}).of(code)||fallback||code}catch{return fallback||code||''}
}
function supportedPlace(lon,lat){return Number.isFinite(lon)&&Number.isFinite(lat)&&lon>=-25&&lon<=42&&lat>=34&&lat<=71}
function placeId(name,lon,lat){return placeNorm(name)+'@'+lon.toFixed(5)+','+lat.toFixed(5)}
function getLocationIndex(){
 if(locationIndex)return locationIndex;
 const germanNames=new Set(BASEMAP.places.map(p=>placeNorm(p[0])));
 return locationIndex=mapPlaceRecords.filter(p=>supportedPlace(p[1],p[2])&&(!p[4]||p[4]!=='DE'||!germanNames.has(placeNorm(p[0])))).map(p=>{
  const [name,lon,lat,pop,cc]=p,countryCode=cc||'DE',alias=p[6]||'';
  return {id:placeId(name,lon,lat),name,lon,lat,pop:pop||0,countryCode,norm:placeNorm(name),plain:placePlain(name),alias:placeNorm(alias),source:'offline'};
 });
}
function placeRank(p,q,plain){
 if(p.norm===q||p.plain===plain||p.alias===q)return 0;
 // Parenthetical names are common in the German municipality register.
 if(p.norm.startsWith(q+' ')||p.plain.startsWith(plain+' '))return 1;
 if(p.norm.startsWith(q)||p.plain.startsWith(plain)||p.alias.startsWith(q))return 2;
 if(p.norm.includes(' '+q)||p.plain.includes(' '+plain))return 3;
 if(p.norm.includes(q)||p.plain.includes(plain)||p.alias.includes(q))return 4;
 return Infinity;
}
function offlinePlaceDetails(p){
 if(p.region)return p;
 if(placeDetailsCache.has(p.id))return placeDetailsCache.get(p.id);
 const district=p.countryCode==='DE'?districtAt(p.lon,p.lat):null;
 const state=district?basemapData().states.find(s=>s.id===district.id.slice(0,2)):null;
 const result={...p,region:state?.name||countryName(p.countryCode),district:district?.name===p.name?'':district?.name||'',country:countryName(p.countryCode),kind:p.countryCode==='DE'?'Gemeinde':'Ort'};
 if(placeDetailsCache.size>1500)placeDetailsCache.delete(placeDetailsCache.keys().next().value);
 placeDetailsCache.set(p.id,result);return result;
}
function searchOfflinePlaces(query,limit=35){
 const q=placeNorm(query),plain=placePlain(query);if(q.length<2)return [];
 const hits=[];
 for(const p of getLocationIndex()){const rank=placeRank(p,q,plain);if(Number.isFinite(rank))hits.push({p,rank})}
 hits.sort((a,b)=>a.rank-b.rank||Number(b.p.countryCode==='DE')-Number(a.p.countryCode==='DE')||b.p.pop-a.p.pop||a.p.name.localeCompare(b.p.name,'de'));
 return hits.slice(0,limit).map(h=>offlinePlaceDetails(h.p));
}
function defaultLocationResults(){
 const choices=[location,...savedPlaces(),...locations],seen=new Set(),out=[];
 for(const l of choices){
  const point=homeLocationPoint(l);if(!point)continue;
  const id=placeId(l.name,...point);if(seen.has(id))continue;seen.add(id);
  const cc=placeCountryCode(l);out.push({...l,id,lon:point[0],lat:point[1],countryCode:cc,country:l.country||countryName(cc),region:l.region||countryName(cc)||'Europa',kind:l.kind||'Ort'});
 }
 return out;
}
function normalizePhoton(data){
 const out=[];
 for(const feature of data?.features||[]){
  const p=feature.properties||{},coords=feature.geometry?.coordinates;
  if(feature.geometry?.type!=='Point'||!Array.isArray(coords)||!supportedPlace(coords[0],coords[1])||typeof p.name!=='string'||!p.name.trim())continue;
  const [lon,lat]=coords,cc=String(p.countrycode||'').toUpperCase();
  const tags={city:'Stadt',town:'Stadt',village:'Dorf',hamlet:'Weiler',suburb:'Stadtteil',neighbourhood:'Ortsteil',quarter:'Ortsteil',locality:'Ort',municipality:'Gemeinde'};
  const name=/^\d+$/.test(p.name.trim())?(p.city||p.district||''):p.name.trim();
  if(!name)continue;
  const country=countryName(cc,p.country),region=p.state||p.county||country;
  out.push({id:placeId(name,lon,lat),name,lon,lat,countryCode:cc,country,region,district:[p.district,p.city,p.county].filter(x=>x&&x!==name&&x!==region).filter((x,i,a)=>a.indexOf(x)===i).join(' · '),postcode:String(p.postcode||''),kind:tags[p.osm_value]||(p.type==='district'?'Ortsteil':'Ort'),source:'online'});
 }
 return out;
}
function combinePlaces(local,online){
 const out=[...local];
 for(const p of online)if(!out.some(q=>placeNorm(q.name)===placeNorm(p.name)&&Math.hypot(q.lon-p.lon,q.lat-p.lat)<.012))out.push(p);
 return out;
}
function placeSubtitle(p){
 return [p.kind,p.district,p.region,p.country,p.postcode].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join(' · ');
}
function selectWeatherPlace(p,{fromGps=false}={}){
 const temp=demoObservationAdapter.sample(p.lon,p.lat,0,'winter').temp;
 location={name:p.name,region:p.region||p.country||'Europa',country:p.country||countryName(placeCountryCode(p)),countryCode:placeCountryCode(p),timeZone:validatedZone(p.timeZone),lon:p.lon,lat:p.lat,district:p.district||'',kind:p.kind,offset:clamp(Math.round(temp-7),-15,15)};
 rememberWeatherPlace(location,fromGps);selectedHour=0;openDay=-1;openPeriod=-1;closeDialog();
 renderQuickPlaces();renderPreferenceControls();setPage('weather');
 // setPage renders the real forecast. Do not rebuild it twice per place change.
 if(!weatherRealEnabled)renderWeather();
}
function cancelPlaceLookup(){
 placeRequestId++;if(placeRequest){placeRequest.abort();placeRequest=null}
}
function drawPlaceResults(){
 const list=combinePlaces(placeSearchResults,placeOnlineResults);
 const container=el('location-results');container.replaceChildren();
 if(!list.length){const note=document.createElement('p');note.className='empty';note.textContent=placeQuery.length<2?'Mindestens zwei Zeichen eingeben.':'Keine lokalen Treffer. Versuche die Online-Suche.';container.appendChild(note)}
 for(const p of list){
  const row=document.createElement('div');row.className='location-result-row';const button=document.createElement('button');button.className='location-result';button.type='button';
  const labels=document.createElement('div'),name=document.createElement('strong'),sub=document.createElement('small');name.textContent=p.name;sub.textContent=placeSubtitle(p);labels.append(name,sub);button.append(labels);button.addEventListener('click',()=>selectWeatherPlace(p));row.appendChild(button);
  const star=document.createElement('button');star.className='result-star';star.type='button';const on=isFavorite(p);star.textContent=on?'★':'☆';star.setAttribute('aria-label',p.name+(on?' aus Favoriten entfernen':' als Favorit speichern'));star.setAttribute('aria-pressed',String(on));star.addEventListener('click',()=>toggleFavorite(p));row.appendChild(star);container.appendChild(row);
 }
 el('place-search-status').textContent=placeStatus||(!placeQuery?'Aktuelle und vorgeschlagene Orte':placeSearchResults.length+' lokale Treffer'+(placeSearchResults.length===35?' (Auswahl)':''));
 el('place-online-search').disabled=placeQuery.length<2||!!placeRequest;
}
function renderLocations(){
 cancelPlaceLookup();placeQuery=el('search-input').value.trim();placeOnlineResults=[];placeStatus='';
 placeSearchResults=!placeQuery?defaultLocationResults():searchOfflinePlaces(placeQuery);
 if(placeOnlineCache.has(placeNorm(placeQuery)))placeOnlineResults=placeOnlineCache.get(placeNorm(placeQuery));
 drawPlaceResults();
}
async function searchOnlinePlaces(){
 const query=el('search-input').value.trim();if(query.length<2||placeRequest)return;
 if(query!==placeQuery)renderLocations();
 const key=placeNorm(query);if(placeOnlineCache.has(key)){placeOnlineResults=placeOnlineCache.get(key);placeStatus='Online-Treffer aus dem Suchcache';drawPlaceResults();return}
 const id=++placeRequestId,controller=new AbortController();placeRequest=controller;placeStatus='Weitere Orte werden online gesucht …';drawPlaceResults();
 const timeout=setTimeout(()=>controller.abort(),9000);
 try{
  const url=new URL(locationOnlineEndpoint);url.searchParams.set('q',query);url.searchParams.set('lang','de');url.searchParams.set('limit','30');url.searchParams.set('bbox','-25,34,42,71');
  for(const layer of ['city','district','locality','county'])url.searchParams.append('layer',layer);
  const response=await fetch(url.toString(),{mode:'cors',credentials:'omit',signal:controller.signal});
  if(!response.ok)throw Error('HTTP '+response.status);
  const found=normalizePhoton(await response.json());if(id!==placeRequestId)return;
  placeOnlineResults=found;placeOnlineCache.set(key,found);if(placeOnlineCache.size>40)placeOnlineCache.delete(placeOnlineCache.keys().next().value);
  placeStatus=found.length?found.length+' Online-Treffer · OpenStreetMap':'Keine zusätzlichen Orte online gefunden.';
 }catch(e){if(id===placeRequestId)placeStatus='Online-Suche nicht erreichbar. Lokale Ortsdaten bleiben verfügbar.'}
 finally{clearTimeout(timeout);if(id===placeRequestId){placeRequest=null;drawPlaceResults()}}
}

// Device-local preferences. No backend/account, no push registration, and
// location access only after explicit user selection of GPS or GPS startup.
const preferenceKey='wetter.preferences.v1';
const defaultPreferences=()=>({theme:'system',startup:'last',push:false,minLevel:2,warnScope:'favorites-current',favorites:[],last:null});
function storedPlace(p){
 if(!p||typeof p.name!=='string'||!p.name.trim())return null;
 const point=homeLocationPoint(p);if(!point||!supportedPlace(...point))return null;
 const [lon,lat]=point;
 return {id:placeId(p.name,lon,lat),name:p.name,lon,lat,region:p.region||p.country||'Europa',country:p.country||countryName(placeCountryCode(p)),countryCode:placeCountryCode(p),timeZone:validatedZone(p.timeZone),district:p.district||'',kind:p.kind||'Ort',offset:Number.isFinite(p.offset)?p.offset:0};
}
function loadPreferences(){
 const defaults=defaultPreferences();
 try{
  const raw=JSON.parse(localStorage.getItem(preferenceKey)||'null');if(!raw||typeof raw!=='object')return defaults;
  const favorites=Array.isArray(raw.favorites)?raw.favorites.map(storedPlace).filter(Boolean):[];
  return {theme:['system','dark','light'].includes(raw.theme)?raw.theme:defaults.theme,startup:['last','gps','favorite'].includes(raw.startup)?raw.startup:'last',push:raw.push===true,minLevel:Number.isInteger(raw.minLevel)&&raw.minLevel>=2&&raw.minLevel<=5?raw.minLevel:2,warnScope:['current','favorites-current','favorites'].includes(raw.warnScope)?raw.warnScope:defaults.warnScope,favorites:favorites.filter((p,i,a)=>a.findIndex(q=>q.id===p.id)===i).slice(0,100),last:storedPlace(raw.last)};
 }catch{return defaults}
}
let preferences=defaultPreferences(),geoRequestId=0,locationIsGps=false,geoStatus='';
function savePreferences(){try{localStorage.setItem(preferenceKey,JSON.stringify(preferences));return true}catch{return false}}
function savedPlaces(){return preferences.favorites}
function isFavorite(p){const stored=storedPlace(p);return !!stored&&savedPlaces().some(q=>q.id===stored.id)}
function toggleFavorite(p){
 const stored=storedPlace(p);if(!stored)return;
 const i=preferences.favorites.findIndex(q=>q.id===stored.id);
 if(i>=0)preferences.favorites.splice(i,1);else if(preferences.favorites.length<100)preferences.favorites.push(stored);
 savePreferences();syncWarningPush();renderQuickPlaces();renderPreferenceControls();if(el('location-dialog').classList.contains('open'))drawPlaceResults();
}
function rememberWeatherPlace(p,fromGps=false){
 geoRequestId++;locationIsGps=fromGps;geoStatus='';
 // Automatic GPS results do not overwrite the manually selected fallback.
 if(!fromGps){preferences.last=storedPlace(p);savePreferences()}
 syncWarningPush();
}
function applyTheme(){
 const dark=preferences.theme==='dark'||(preferences.theme==='system'&&!(typeof matchMedia==='function'&&matchMedia('(prefers-color-scheme: light)').matches));
 document.documentElement.dataset.theme=dark?'dark':'light';
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#101d30':'#f4f7fb');
}
function renderQuickPlaces(){
 const current=storedPlace(location);const favorite=isFavorite(location);
 el('favorite-current').textContent=favorite?'★ Gemerkt':'☆ Merken';el('favorite-current').setAttribute('aria-pressed',String(favorite));
 el('current-gps').classList.toggle('active',locationIsGps);
 el('quick-places').innerHTML=savedPlaces().map((p,i)=>'<button class="'+(current?.id===p.id?'active':'')+'" data-favorite-index="'+i+'">'+placeText(p.name)+'</button>').join('');
 el('favorite-empty').hidden=savedPlaces().length>0;
 document.querySelectorAll('[data-favorite-index]').forEach(b=>b.addEventListener('click',()=>{const p=savedPlaces()[+b.dataset.favoriteIndex];if(p)selectWeatherPlace(p)}));
 el('geo-status').textContent=geoStatus;el('geo-status').hidden=!geoStatus;
 el('dialog-gps-status').textContent=geoStatus;el('dialog-gps-status').hidden=!geoStatus;
}
function renderPreferenceControls(){
 el('pref-theme').value=preferences.theme;el('pref-startup').value=preferences.startup;el('pref-push').checked=preferences.push;
 el('pref-level').value=String(preferences.minLevel);el('pref-scope').value=preferences.warnScope;el('pref-push-detail').hidden=!preferences.push;
 el('pref-favorites').innerHTML=savedPlaces().length?savedPlaces().map((p,i)=>'<div class="saved-place"><button data-favorite-open="'+i+'" class="saved-name"><strong>'+placeText(p.name)+'</strong><small>'+placeText(placeSubtitle(p))+'</small></button><button data-favorite-remove="'+i+'" class="saved-remove" aria-label="'+placeText(p.name)+' entfernen">×</button></div>').join(''):'<p class="muted small">Noch keine Favoriten. Suche einen Ort und tippe auf den Stern.</p>';
 document.querySelectorAll('[data-favorite-open]').forEach(b=>b.addEventListener('click',()=>{const p=savedPlaces()[+b.dataset.favoriteOpen];if(p)selectWeatherPlace(p)}));
 document.querySelectorAll('[data-favorite-remove]').forEach(b=>b.addEventListener('click',()=>{const p=savedPlaces()[+b.dataset.favoriteRemove];if(p)toggleFavorite(p)}));
 el('pref-status').textContent=geoStatus;
}
function nearestWeatherPlace(lon,lat){
 if(!supportedPlace(lon,lat))return null;
 let nearest=null,best=Infinity;const lonScale=Math.cos(lat*Math.PI/180);
 for(const p of getLocationIndex()){
  const d=((p.lon-lon)*lonScale)**2+(p.lat-lat)**2;if(d<best){nearest=p;best=d}
 }
 return nearest&&Math.sqrt(best)*111<60?offlinePlaceDetails(nearest):null;
}
function requestCurrentPlace(){
 const id=++geoRequestId;geoStatus='Standort wird ermittelt …';renderQuickPlaces();renderPreferenceControls();
 const finish=message=>{if(id!==geoRequestId)return;geoStatus=message;renderQuickPlaces();renderPreferenceControls()};
 if(typeof navigator==='undefined'||!navigator.geolocation){finish('Standortzugriff ist in diesem Browser nicht verfügbar. Bitte einen Ort auswählen.');return}
 try{navigator.geolocation.getCurrentPosition(position=>{
  if(id!==geoRequestId)return;
  const p=nearestWeatherPlace(position.coords.longitude,position.coords.latitude);
  if(!p){finish('Kein Ort im unterstützten Kartengebiet gefunden.');return}
  selectWeatherPlace(p,{fromGps:true});geoStatus='Standort · nächster Ort: '+p.name;renderQuickPlaces();renderPreferenceControls();
 },err=>finish(err.code===1?'Standortfreigabe fehlt. Du kannst jederzeit einen Ort manuell auswählen.':'Standort momentan nicht verfügbar. Bitte erneut versuchen.'),{enableHighAccuracy:false,timeout:10000,maximumAge:300000})}catch{finish('Der Browser erlaubt momentan keinen Standortzugriff. Bitte einen Ort auswählen.')}
}
function pushPreferences(){
 const current=storedPlace(location),favorites=savedPlaces(),places=preferences.warnScope==='current'?[current]:preferences.warnScope==='favorites'?favorites:[current,...favorites];
 const valid=places.filter(p=>p&&p.countryCode==='DE').filter((p,i,a)=>a.findIndex(q=>q.id===p.id)===i);
 return {enabled:preferences.push,minLevel:Math.max(2,preferences.minLevel),places:valid};
}
function syncWarningPush(interactive=false){
 const p=globalThis.WeatherPush;if(!p)return Promise.resolve(false);
 if(!preferences.push&&!interactive&&!p.hasRegistration())return Promise.resolve(false);
 if(preferences.push&&!interactive&&!p.hasRegistration())return Promise.resolve(false);
 return p.set(pushPreferences(),interactive);
}
function initPreferences(){
 preferences=loadPreferences();applyTheme();
 if(typeof matchMedia==='function'){
  const media=matchMedia('(prefers-color-scheme: light)');const changed=()=>{if(preferences.theme==='system')applyTheme()};
  if(media.addEventListener)media.addEventListener('change',changed);else media.addListener?.(changed);
 }
 const initial=preferences.startup==='favorite'&&savedPlaces().length?savedPlaces()[0]:preferences.last;
 if(initial)location={...initial,offset:clamp(Math.round(demoObservationAdapter.sample(initial.lon,initial.lat,0,'winter').temp-7),-15,15)};
 el('settings-open').addEventListener('click',()=>{renderPreferenceControls();setPage('settings')});
 el('settings-footer').addEventListener('click',()=>{renderPreferenceControls();setPage('settings')});
 el('settings-back').addEventListener('click',()=>setPage('weather'));
 el('info-back').addEventListener('click',()=>setPage('weather'));
 el('favorite-current').addEventListener('click',()=>toggleFavorite(location));
 el('current-gps').addEventListener('click',requestCurrentPlace);
 const favoritesToggle=el('favorites-toggle'),favoritesPanel=el('favorites-panel');
 favoritesToggle?.addEventListener('click',()=>{
  favoritesPanel.hidden=!favoritesPanel.hidden;
  favoritesToggle.setAttribute('aria-expanded',String(!favoritesPanel.hidden));
 });
 document.addEventListener('visibilitychange',updateOverviewClock);
 el('dialog-gps').addEventListener('click',requestCurrentPlace);
 el('pref-gps-now').addEventListener('click',requestCurrentPlace);
 el('pref-add-place').addEventListener('click',openDialog);
 for(const [id,key] of [['pref-theme','theme'],['pref-startup','startup'],['pref-level','minLevel'],['pref-scope','warnScope']]){
  el(id).addEventListener('change',e=>{preferences[key]=key==='minLevel'?Number(e.target.value):e.target.value;savePreferences();if(key==='minLevel'||key==='warnScope')syncWarningPush();if(key==='theme')applyTheme();if(key==='startup'){geoRequestId++;geoStatus='';if(preferences.startup==='gps')requestCurrentPlace();}renderPreferenceControls();renderQuickPlaces()});
 }
 el('pref-push').addEventListener('change',e=>{preferences.push=e.target.checked;savePreferences();renderPreferenceControls();const checkbox=e.target;checkbox.disabled=true;syncWarningPush(true).then(ok=>{if(preferences.push&&!ok){preferences.push=false;savePreferences();renderPreferenceControls()}}).finally(()=>checkbox.disabled=false)});
 el('pref-push-test')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{await globalThis.WeatherPush?.test()}finally{b.disabled=false}});
 el('pref-reset').addEventListener('click',()=>{if(!window.confirm('Alle lokal gespeicherten Favoriten und Einstellungen zurücksetzen?'))return;geoRequestId++;preferences=defaultPreferences();syncWarningPush(true);locationIsGps=false;geoStatus='';savePreferences();applyTheme();renderPreferenceControls();renderQuickPlaces()});
 document.querySelectorAll('[data-info]').forEach(b=>b.addEventListener('click',()=>openInfo(b.dataset.info)));
 if(preferences.push&&!globalThis.WeatherPush?.hasRegistration()){preferences.push=false;savePreferences()}
 renderPreferenceControls();renderQuickPlaces();syncWarningPush();window.addEventListener('online',()=>syncWarningPush());
 if(preferences.startup==='gps')requestCurrentPlace();
}
const infoPages={
 imprint:['Impressum','<p class="legal-notice">Entwicklungsstand · Noch kein vollständiges Impressum.</p><h3>Anbieter</h3><p>Verantwortlicher Anbieter, ladungsfähige Anschrift und Kontaktdaten werden vor Veröffentlichung ergänzt.</p><p>Weitere erforderliche Anbieterangaben werden nach Festlegung der Betriebsform geprüft. <a href="https://www.gesetze-im-internet.de/ddg/__5.html" target="_blank" rel="noopener noreferrer">Informationen zu § 5 DDG</a></p>'],
 contact:['Kontakt & Support','<p>Hier werden später die Kontaktmöglichkeiten für Fragen, Fehlerberichte, Rückmeldungen und Datenschutzanfragen hinterlegt.</p><p class="legal-notice">Eine Support-E-Mail-Adresse und ein Kontaktformular sind in dieser Demo noch nicht eingerichtet.</p>'],
 privacy:['Datenschutz','<p class="legal-notice">Vorläufige technische Hinweise zur Demo · keine abschließende Datenschutzerklärung.</p><h3>Lokale Einstellungen</h3><p>Design, Favoriten, manuell gewählter Ort und Warnpräferenzen werden lokal im Browser gespeichert. Es gibt derzeit kein Nutzerkonto.</p><h3>Standort</h3><p>Standortzugriff erfolgt nur nach deiner Auswahl und Browserfreigabe. Die Koordinaten werden lokal einem Ort zugeordnet; der genaue GPS-Wert wird nicht als Einstellung gespeichert. Beim Öffnen von Karten können externe Kartenkacheln für die gewählte Region geladen werden.</p><h3>Freiwillige Push-Warnungen</h3><p>Bei Aktivierung werden eine Push-Adresse mit Verschlüsselungsdaten, ausgewählte Warnorte im 0,02°-Raster, Warnstufe und Versandstatus in der Datenbank des Zustelldienstes gespeichert. Nachrichten werden über den Push-Anbieter des Browsers zugestellt. Die Funktion ist freiwillig; bei Abmeldung werden die Abonnementdaten gelöscht, soweit die Verbindung zum Dienst verfügbar ist. Es findet keine laufende GPS-Verfolgung statt.</p><h3>Externe Dienste</h3><p>Die Online-Ortssuche sendet den Suchbegriff an Photon. Karten- und Höhendaten können von externen Kartenservern geladen werden. Die vollständigen Angaben zu Anbietern, Datenverarbeitung und Betroffenenrechten folgen vor Veröffentlichung.</p>'],
 terms:['AGB & Nutzungsbedingungen','<p class="legal-notice">Platzhalter · Die verbindlichen Nutzungsbedingungen werden vor Veröffentlichung erstellt und geprüft.</p><h3>Designprototyp</h3><p>Ausdrücklich als Demo markierte Warnungen und Wetterfelder sind simuliert. Standortdaten werden aus ICON-Modellen und verfügbaren DWD-Stationsmeldungen gewonnen. ICON-Realdaten sind separat als DWD gekennzeichnet. Die Anwendung ist kein amtlicher Warnservice. Für sicherheitsrelevante Entscheidungen bitte amtliche Informationen nutzen.</p><h3>Geplante Anwendung</h3><p>Funktionen, Verfügbarkeit der Daten, Bedingungen der Nutzung und gegebenenfalls weitere Vertragsinformationen werden für die veröffentlichte Version festgelegt.</p>'],
 sources:['Datenquellen & Wettermodelle','<p>Offizielle Anbieter und geplante Quellen. Echte ICON-Felder werden aus DWD Open Data erzeugt; IFS-Felder werden aus ECMWF Open Data (CC BY 4.0) abgeleitet; Standortwerte nutzen ICON und IFS und verfügbare SYNOP-Messungen; RV-Radar wird direkt vom DWD angezeigt. Nicht angebundene Werte bleiben leer. Warnungen sind Demo.</p><div class="source-links"><a href="https://opendata.dwd.de/weather/nwp/v1/m/icon-d2/" target="_blank" rel="noopener noreferrer"><strong>ICON-D2</strong><small>Deutscher Wetterdienst · Open Data</small></a><a href="https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/" target="_blank" rel="noopener noreferrer"><strong>ICON-EU</strong><small>Deutscher Wetterdienst · Open Data</small></a><a href="https://www.ecmwf.int/en/forecasts/datasets/open-data" target="_blank" rel="noopener noreferrer"><strong>IFS</strong><small>ECMWF · IFS Open Data · CC BY 4.0 · aufbereitet</small></a><a href="https://www.nco.ncep.noaa.gov/pmb/products/gfs/" target="_blank" rel="noopener noreferrer"><strong>GFS</strong><small>NOAA / NCEP</small></a><a href="https://kachelmannwetter.com/de/modellkarten/" target="_blank" rel="noopener noreferrer"><strong>Super HD / Swiss HD</strong><small>Kachelmannwetter · mögliche spätere Integration, Rechte noch zu klären</small></a><a href="https://opendata.dwd.de/weather/radar/" target="_blank" rel="noopener noreferrer"><strong>Radar</strong><small>DWD Open Data · RV-Komposit</small></a></div><h3>Geografie</h3><p><a href="https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Regionales/Gemeindeverzeichnis/_inhalt.html" target="_blank" rel="noopener noreferrer">Destatis</a> · <a href="https://www.bkg.bund.de" target="_blank" rel="noopener noreferrer">BKG / GeoBasis-DE</a> · <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> · <a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> · <a href="https://photon.komoot.io/" target="_blank" rel="noopener noreferrer">Photon</a> · <a href="https://www.ncei.noaa.gov/products/etopo-global-relief-model" target="_blank" rel="noopener noreferrer">NOAA ETOPO</a> · <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener noreferrer">Terrain Tiles</a></p><p>Konkrete Quellen- und Lizenzhinweise sind zusätzlich in den Karteninformationen verfügbar. Vor Anbindung jedes Modells werden die Nutzungsrechte geprüft.</p>'],
 about:['Über die App','<p>Wetter-App · Designprototyp</p><p>Lokales Wetter, eine Ortsprognose für bis zu 14 Kalendertage einschließlich heute, Karten und meteorologische Spezialparameter. WetterNah nutzt verfügbare Modell- und Messdaten. Eigene Warnhinweise sind nicht amtlich. Fehlende Daten bedeuten keine Entwarnung.</p>']
};
infoPages.sources[1]=infoPages.sources[1]
 .replace('IFS-Felder werden aus ECMWF Open Data (CC BY 4.0) abgeleitet; Standortwerte nutzen ICON und IFS und verfügbare SYNOP-Messungen','IFS, AIFS und AIFS-ENS Control werden aus ECMWF Open Data (CC BY 4.0) abgeleitet; Die Ortsprognose basiert auf Modellwerten. Für die laufende Stunde und die kurzfristige Entwicklung kann WetterNah aktuelle Ortsanalysen und Beobachtungen einbeziehen; ihre Herkunft wird getrennt ausgewiesen')
 .replace('Warnungen sind Demo.','Modellwarnhinweise sind keine amtlichen Warnungen.')
 .replace('<h3>Geografie</h3>','<h3>ECMWF KI-Modelle</h3><div class="source-links"><a href="https://www.ecmwf.int/en/forecasts/datasets/open-data" target="_blank" rel="noopener noreferrer"><strong>AIFS / AIFS-ENS Control</strong><small>ECMWF · global · 15 Tage · Kontrolllauf, kein Ensemblemittel · Daten räumlich reduziert</small></a><a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer"><strong>CC BY 4.0</strong><small>ECMWF-Daten, mit Quellenangabe und Kennzeichnung der Aufbereitung kommerziell nutzbar.</small></a></div><p>Die neuen Modelle werden erst nach erfolgreichem Datenimport angezeigt. Kein kostenpflichtiger API-Schlüssel erforderlich. Fehlende Parameter bleiben leer.</p><h3>Geografie</h3>');
infoPages.sources[1]+='<h3>Radar-Verbund</h3><p>Deutscher Wetterdienst (RY, HymecNG), EUMETNET OPERA (CC BY 4.0) und MeteoSchweiz PRECIP (RZC). Die Messraster werden auf ein gemeinsames Raster gebracht. Fehlende Messwerte sind nicht gleich trocken.</p><div class="source-links"><a href="https://data.geo.admin.ch/api/stac/v1/collections/ch.meteoschweiz.ogd-radar-precip" target="_blank" rel="noopener noreferrer"><strong>MeteoSchweiz</strong><small>Quelle: MeteoSchweiz · offene Radardaten · räumlich aufbereitet</small></a><a href="https://www.eumetnet.eu/activities/observations-programme/current-activities/opera/" target="_blank" rel="noopener noreferrer"><strong>EUMETNET OPERA</strong><small>CC BY 4.0 · räumlich aufbereitet</small></a></div>';
infoPages.sources[1]+='<h3>Sonne & Strahlung</h3><p>DUETT (Deutscher Wetterdienst, Satelliten- und Bodenmessungen), CC BY 4.0. Stündliche Beobachtungsanalyse im 2-km-Raster, für die Karten auf geografische Zellen umprojiziert. Keine Momentanmessung oder Modellvorhersage.</p><div class="source-links"><a href="https://opendata.dwd.de/climate_environment/CDC/grids_germany/hourly/duett/" target="_blank" rel="noopener noreferrer"><strong>DUETT</strong><small>DWD CDC · CC BY 4.0</small></a></div>';
function openInfo(key){const page=infoPages[key];if(!page)return;el('info-title').textContent=page[0];el('info-content').innerHTML=page[1];setPage('info')}

// Only verified, explicitly identified data can enter the real model mode.
const realModelFiles={'ICON-D2':'icon-d2','ICON-D2-RUC':'icon-d2-ruc','ICON-EU':'icon-eu','IFS':'ifs','GFS':'gfs','AIFS':'aifs','AIFS-ENS Control':'aifs-ens-control'};
const coreForecastModels=['ICON-D2','ICON-EU','IFS','GFS'];
const forecastPriority=[...coreForecastModels,'AIFS','AIFS-ENS Control'];
const longForecastPriority=['IFS','AIFS','AIFS-ENS Control','GFS','ICON-EU','ICON-D2'];
function forecastLeadPriority(model,at,now){return (at-now>=120*HOUR_MS?longForecastPriority:forecastPriority).indexOf(model);}
// This is an Ortsprognose selection rule, not a change to the warning-model blend
// or the observation and radar overrides. Existing admission limits still apply.
function localPrimaryD2(d,end,now){
 const run=Date.parse(d.run);
 return d.model==='ICON-D2'&&end<=now+48*HOUR_MS&&run<=now&&now-run<=modelAgeLimit(d.model)*HOUR_MS;
}
const modelProvider=model=>model==='IFS'||model.startsWith('AIFS')?'ECMWF':model==='GFS'?'NOAA':'DWD';
const modelMax=model=>model==='ICON-D2'?48:model==='ICON-D2-RUC'?27:model==='ICON-EU'?120:model.startsWith('AIFS')?360:240;
const modelAgeLimit=model=>model==='ICON-D2-RUC'?6:modelProvider(model)==='DWD'?18:36;
let modelDataMode='demo',realModelRevision=0;
const realModelCache=new Map(),realModelRequests=new Map(),realDecoded=new Map(),realModelErrors=new Map();
const hourlyModelCache=new Map(),hourlyModelRequests=new Map();
const pointModelCache=new Map(),pointWeatherRequests=new Map(),pointWeatherChecks=new Map();
const pointKey=p=>p?`${p[0].toFixed(5)},${p[1].toFixed(5)}`:'';
const pointRuns=(model,p)=>(pointModelCache.get(pointKey(p))||[]).filter(d=>d.model===model);
// A point packet stores exactly the selected native grid cell, never a station.
const ifsFallback=d=>d?.model==='IFS'&&['ifs-fallback','ifs-fallback-de','ifs-short-fallback','ifs-short-fallback-de'].includes(d.sourceProduct)&&d.sourceResolutionDegrees===.25&&Math.abs(d.grid?.step-.25)<1e-8;
function completeIFSFallbackHours(hours,regional=false,short=false){if(!Array.isArray(hours))return false;if(short)return regional?hours.length>=31&&hours.length<=49&&hours.every((h,i)=>h===3*i):hours.length===16&&hours.every((h,i)=>h===6*i);const expected=regional?[...Array.from({length:49},(_,i)=>i*3),...Array.from({length:36},(_,i)=>150+i*6)]:Array.from({length:41},(_,i)=>i*6);return hours.length===expected.length&&hours.every((h,i)=>h===expected[i]);}
function validIFSShortFallbackCycle(m){const t=Date.parse(m.run),g=Date.parse(m.generated);if(!Number.isFinite(t)||!Number.isFinite(g)||g<t||t>Date.now()||Date.now()-t>36*3600000||g>Date.now()+5*60000)return false;const run=new Date(t);return [6,18].includes(run.getUTCHours())&&run.getUTCMinutes()===0&&run.getUTCSeconds()===0&&run.getUTCMilliseconds()===0;}
const ifsResolutionOrder=(a,b)=>a?.model==='IFS'&&b?.model==='IFS'?(a.grid.step-b.grid.step):0;
const locationRuns=(model,p)=>[...pointRuns(model,p),...(hourlyModelCache.get(model)||[]),...modelRuns(model)].sort((a,b)=>Date.parse(b.run)-Date.parse(a.run)||Number(!!b.pointNative)-Number(!!a.pointNative)||ifsResolutionOrder(a,b)||a.hours[1]-b.hours[1]);
let nativeTemperatureMeta=null,nativeTemperatureCheck=0,nativeTemperatureRequest=null;
const nativeTemperatureTiles=new Map(),nativeTemperatureRequests=new Map();
function nativeTemperatureCell(point,meta=nativeTemperatureMeta){
 if(!point||!meta)return null;const g=meta.grid,s=meta.tileSize,x=Math.round((point[0]-g.west)/g.dx),y=Math.round((point[1]-g.south)/g.dy);
 if(x<0||y<0||x>=g.nx||y>=g.ny)return null;
 const tx=Math.floor(x/s),ty=Math.floor(y/s),nx=Math.min(s,g.nx-tx*s),ny=Math.min(s,g.ny-ty*s);
 return {key:tx+'-'+ty,n:(y% s)*nx+x%s,nx,ny};
}
const nativeExtraMeta=new Map(),nativeExtraTiles=new Map(),nativeExtraRequests=new Map(),nativeExtraChecks=new Map();
const nativeTemperatureRoots=['icon-d2-temperature','icon-d2-anchor-temperature','icon-d2-map-temperature','icon-eu-temperature','icon-eu-anchor-temperature','icon-eu-map-temperature','ifs-temperature','ifs-short-temperature','gfs-temperature','aifs-temperature','aifs-ens-control-temperature'];
function nativeTemperatureTile(d,point,h=null){
 if(!d||!point)return null;
 const match=m=>m&&m.model===d.model&&Date.parse(m.run)===Date.parse(d.run)&&(h==null||m.hours?.includes(h));
 if(d.model==='ICON-D2'&&Date.parse(d.run)===Date.parse(nativeTemperatureMeta?.run)){
  const cell=nativeTemperatureCell(point,nativeTemperatureMeta),tile=cell&&nativeTemperatureTiles.get(cell.key);
  if(tile&&tile.generated===nativeTemperatureMeta.generated&&(h==null||tile.frames[h]?.temp2))return {cell,tile,meta:nativeTemperatureMeta};
 }
 for(const [root,meta] of nativeExtraMeta){
  if(!match(meta))continue;
  const cell=nativeTemperatureCell(point,meta),tile=cell&&nativeExtraTiles.get(root+'/'+cell.key);
  if(tile&&tile.generated===meta.generated&&(h==null||tile.frames[h]?.temp2))return {cell,tile,meta};
 }
 return null;
}
function nativeTemperatureValue(d,point,h,id){
 if(d?.pointNative)return pointKey(d.pointLocation)===pointKey(point)?realModelValue(d,{id},point[0],point[1],h):null;
 const hit=nativeTemperatureTile(d,point,h);if(!hit)return null;
 const {cell,tile}=hit,packed=tile.frames[h]?.[id];if(!packed)return NaN;
 const byte=cell.n*2,offset=Math.floor(byte/3)*4,shift=byte%3;
 const b=atob(packed.slice(offset,offset+(shift===2?8:4))),v=(b.charCodeAt(shift)|(b.charCodeAt(shift+1)<<8))<<16>>16;
 return v===-32768?NaN:v*.1;
}
const frameTemperatureNative=f=>!!f&&(f.interpolated?frameTemperatureNative(f.before)&&frameTemperatureNative(f.after):Number.isFinite(nativeTemperatureValue(f.d,f.point,f.hour,'temp2'))&&nativeTemperatureValue(f.d,f.point,f.hour,'temp2')!==null);
function validateIconSourceGrid(m,model){
 const g=m.sourceGrid;if(g===undefined)return m;
 if(!['ICON-D2','ICON-EU'].includes(model)||!g||g.type!=='unstructured_grid'||g.mapping!=='nearest-cell-center'||typeof g.uuid!=='string'||!/^(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.test(g.uuid)||!Number.isFinite(g.maxDistanceKm)||g.maxDistanceKm<=0)throw Error('Ungültige ICON-Rasterherkunft');
 return {...m,sourceGrid:{type:g.type,uuid:g.uuid.toLowerCase(),mapping:g.mapping,maxDistanceKm:g.maxDistanceKm}};
}
const iconMappedGrid=d=>['ICON-D2','ICON-EU'].includes(d?.model)&&d.sourceGrid?.type==='unstructured_grid'&&d.sourceGrid.mapping==='nearest-cell-center';
const iconMappedLabel='ICON-Dreiecksraster · Rasterabbildung';
const temperatureRaster=(d,point)=>{if(ifsFallback(d))return 'IFS-Ersatzlauf · 0,25° Originalraster';if(iconMappedGrid(d))return iconMappedLabel+' auf '+d.grid.step.toLocaleString('de-DE',{maximumFractionDigits:5})+'°';if(d?.pointNative)return 'Originalraster '+d.grid.step.toLocaleString('de-DE',{maximumFractionDigits:5})+'°';const r=nativeTemperatureTile(d,point);return r?(iconMappedGrid(r.meta)?iconMappedLabel+' auf ':'Originalraster ')+r.meta.grid.dx.toLocaleString('de-DE',{maximumFractionDigits:5})+'°':d?'Reduziertes '+d.grid.step.toLocaleString('de-DE')+'°-Raster':null};
const shortModelCache=new Map(),modelCheckTimes=new Map();
const modelRuns=model=>[shortModelCache.get(model),realModelCache.get(model)].filter(Boolean).sort((a,b)=>Date.parse(b.run)-Date.parse(a.run));
const weatherCodesCache=new Map();
function supplementalWeatherField(d,h){
 const extra=weatherCodesCache.get(d.model);
 if(!extra||Date.parse(extra.run)!==Date.parse(d.run)||['west','south','step','nx','ny'].some(k=>extra.grid?.[k]!==d.grid[k]))return null;
 return extra.frames?.[h];
}
const nativeMapModels=new Map(),nativeMapChecks=new Map(),nativeMapLoading=new Map(),nativeFieldLoading=new Map();
const nativeReads=new Map(),nativeMapFailures=new Map(),nativeFieldFailures=new Map();
const germanyMapFiles=new Set(['icon-d2','icon-eu','gfs','ifs','ifs-short','ifs-fallback','ifs-short-fallback']);
const mapFiles=model=>[realModelFiles[model],...(model==='IFS'?['ifs-short','ifs-fallback','ifs-short-fallback']:[])].filter(Boolean);
const germanyMapRegion=()=>typeof mapRegion!=='undefined'&&mapRegion==='Deutschland';
function mapModelRuns(model,germany=germanyMapRegion()){
 const files=mapFiles(model),order=(a,b)=>Date.parse(b.run)-Date.parse(a.run)||ifsResolutionOrder(a,b);
 const detailed=germany?files.map(f=>nativeMapModels.get(f+'-de')).filter(d=>d&&mapLeadTime(d,d.hours.at(-1))>Date.now()).sort(order):[];
 if(detailed.length){
  if(model!=='IFS')return detailed;
  // At equal initialization, any available 0.1° product outranks 0.25°;
  // keep same-resolution regional products ahead of global alternatives.
  const sameCycle=files.map(f=>nativeMapModels.get(f)).filter(d=>d&&detailed.some(r=>r.run===d.run)&&mapLeadTime(d,d.hours.at(-1))>Date.now());
  return [...detailed,...sameCycle].sort(order);
 }
 const native=files.map(f=>nativeMapModels.get(f)).filter(Boolean).sort(order);
 return native.length?native:modelRuns(model);
}
// A model's initialization time is not the validity time of a forecast.
const mapLeadTime=(d,h)=>Date.parse(d.run)+h*3600000;
function futureMapRuns(model,now=Date.now()){
 const valid=d=>Date.parse(d.run)<=now&&mapLeadTime(d,d.hours.at(-1))>now;
 const native=mapModelRuns(model).filter(valid);
 const alternatives=germanyMapRegion()?mapFiles(model).map(f=>nativeMapModels.get(f)).filter(d=>d&&valid(d)&&!native.includes(d)):[];
 return native.length?[...native,...alternatives]:modelRuns(model).filter(valid);
}
function realData(now=Date.now()){
 if(modelDataMode!=='real')return null;const runs=futureMapRuns(mapModel,now),explicit=runs.filter(d=>Date.parse(d.run)===selectedMapRun);
 if(bridgedModelWeather()){
  // Do not fill the linked timeline with a different cycle, stale packet,
  // compact point fallback, or synthesized validity. One admitted model/run.
  return (explicit.length?explicit:runs).find(d=>bridgedWeatherHours(d,now).length)||null;
 }
 const candidates=explicit.length?explicit:runs,p=fields[mapLayer];
 // Prefer the regional original grid, but do not hide a parameter merely
 // because one of the same model's available snapshots lacks that field.
 return candidates.find(d=>futureMapHours(d,p,now).length)||candidates[0]||null;
}
function nativeMapRoot(file){return 'https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App/generated-native-'+file+'/'}
async function cachedNativePacket(url){try{if(typeof caches==='undefined')return null;return (await (await caches.open('wetter-native-fields-v1')).match(url))||null}catch{return null}}
async function rememberNativePacket(url,bytes){try{if(typeof caches==='undefined'||bytes.byteLength>2_000_000)return;const c=await caches.open('wetter-native-fields-v1');await c.put(url,new Response(bytes));const keys=await c.keys();for(const k of keys.slice(0,Math.max(0,keys.length-24)))await c.delete(k)}catch{}}
async function nativeMapRead(file,path,zip=false,version='',timeout=zip?25000:10000){
 const url=nativeMapRoot(file)+path+'?v='+encodeURIComponent(version||Math.floor(Date.now()/60000));
 if(nativeReads.has(url))return nativeReads.get(url);
 const task=(async()=>{try{
  // The generated version is immutable from the client's perspective. The
  // packet header is still validated against the manifest on every read.
  const cached=zip&&version?await cachedNativePacket(url):null,r=cached||await fetch(url,{cache:version?'default':'no-cache',credentials:'omit',signal:AbortSignal.timeout(timeout)});
  if(!r.ok)return null;if(!zip)return await r.json();
  const a=await r.arrayBuffer(),b=new Uint8Array(a);
  const packet=b[0]===31&&b[1]===139?await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(a));if(!cached&&version&&packet.generated===version&&packet.schema===2)rememberNativePacket(url,a);return packet;
 }catch{return null}})().finally(()=>nativeReads.delete(url));
 nativeReads.set(url,task);return task;
}
function validateNativeMapManifest(m,model,file){
 const g=m?.grid;
 if(m?.schema!==2||m.model!==model||!Number.isFinite(Date.parse(m.run))||!Number.isFinite(Date.parse(m.generated))||!g||![g.west,g.south,g.step].every(Number.isFinite)||g.step<=0||g.scale!==.1||g.missing!==-32768||![g.nx,g.ny].every(n=>Number.isInteger(n)&&n>1)||g.nx*g.ny>2000000)throw Error('Ungültiges Originalraster');
 const fields=m.frames,hs=m.hours;
 const fallback=['ifs-fallback','ifs-fallback-de','ifs-short-fallback','ifs-short-fallback-de'].includes(file),shortFallback=fallback&&file.startsWith('ifs-short-');
 if(fallback&&(!ifsFallback(m)||m.sourceProduct!==file||!completeIFSFallbackHours(hs,file.endsWith('-de'),shortFallback)||shortFallback&&!validIFSShortFallbackCycle(m)))throw Error('Ungültiger IFS-Ersatzlauf');
 if(!Array.isArray(hs)||hs.length<2||hs[0]!==0||!hs.every((h,i)=>Number.isInteger(h)&&(!i||h>hs[i-1])))throw Error('Ungültige Modellzeiten');
 const hailProduct=model==='ICON-D2-RUC'&&m.product==='hail'&&m.gridMapping==='nearest-source-cell',coreHours=m.coreHours??hs;if(model==='ICON-D2-RUC'&&!hailProduct||!Array.isArray(coreHours)||(!hailProduct&&!coreHours.includes(0))||(hailProduct&&coreHours.length!==0)||coreHours.some(h=>!hs.includes(h)))throw Error('Ungültige Grundfeldzeiten');
 const fs={};
 for(const h of hs){
  if(!Array.isArray(fields?.[h])||!fields[h].length||(hailProduct&&(fields[h].length!==1||fields[h][0]!=='hail'))||(coreHours.includes(h)&&!['temp2','dew','wind','slp','cloud','rainTotal'].every(k=>fields[h].includes(k))))throw Error('Unvollständiger Originalmodelllauf');
  fs[h]={};for(const k of fields[h]){
   if(typeof k!=='string'||!/^\w+$/.test(k)||!Number.isFinite(m.scales?.[k])||m.scales[k]<=0)throw Error('Ungültiges Modellfeld');
   fs[h][k]=true;
  }
 }
 return {...validateIconSourceGrid(m,model),...(fallback?{sourceProduct:file}:{}),frames:fs,nativeMap:true,file,decoded:new Map()};
}
async function fetchNativeMapModel(model,force=false,germany=germanyMapRegion()){
 if(!realModelFiles[model])return;
 const base=mapFiles(model),files=germany?[...base,...base.filter(f=>germanyMapFiles.has(f)).map(f=>f+'-de')]:base;
 for(const [key,t] of nativeMapChecks)if(Date.now()-t>5*60000)nativeMapChecks.delete(key);
 await Promise.all(files.map(async file=>{
  if(nativeMapLoading.has(file))return nativeMapLoading.get(file);
  if(!force&&Date.now()-(nativeMapChecks.get(file)||0)<(nativeMapFailures.has(file)?15000:120000))return;
  nativeMapChecks.set(file,Date.now());
  const task=(async()=>{try{
   const raw=await nativeMapRead(file,'index.json'),m=validateNativeMapManifest(raw,model,file);
   nativeMapFailures.delete(file);
   if(newerSnapshot(m,nativeMapModels.get(file))){nativeMapModels.set(file,m);realModelRevision++;if(activePage==='map'){if(mapSource==='model'&&mapModel===model)renderMap();else if(mapSource==='live')scheduleMap()}else if(activePage==='weather')scheduleHomeMaps()}
  }catch{nativeMapFailures.set(file,Date.now());if(activePage==='map')setTimeout(()=>{if(activePage==='map'&&(mapModel===model||mapSource==='live'))scheduleMap()},15500)}})().finally(()=>{nativeMapLoading.delete(file);if(activePage==='map'&&mapModel===model)scheduleMap();if(activePage==='expert')updateExpertModelAvailability()});
  nativeMapLoading.set(file,task);return task;
 }));
}
function diagnosticKeys(id){
 if(/^wind(?:p|dirp)\d+$/.test(id)){const lev=id.match(/\d+$/)[0];return ['u'+lev,'v'+lev]}
 if(/^q\d+$/.test(id)){const lev=id.slice(1);return ['t'+lev,'rh'+lev]}
 return ({tt:['t850','rh850','t500'],ki:['t850','rh850','t700','rh700','t500'],s850500:['u850','v850','u500','v500'],lclApprox:['temp2','dew'],ehi03:['mlcape','srh03'],dcapeSpeed:['dcape']})[id]||null;
}
function mapInterval(d,id,h){
 const key=id==='radiation'?'solarTotal':'rainTotal',before=d.hours.filter(t=>t<h&&d.frames?.[t]?.[key]).at(-1);
 return Number.isFinite(before)?h-before:NaN;
}
function mapFieldRequirements(d,p,h){
 if(p.id==='weathercombo'){const interval=mapInterval(d,'rainrate',h);return [[h,'cloud'],[h,'rainTotal'],[Number.isFinite(interval)?h-interval:-1,'rainTotal'],...['ww','ptype','temp2','dew','rh2'].filter(k=>d.frames?.[h]?.[k]).map(k=>[h,k])];}
 if(p.id==='synoptic')return [[h,'z500'],[h,'slp']];
 if(p.id==='syn850')return [[h,'t850'],[h,'slp']];
 if(p.id==='syn500')return [[h,'t500'],[h,'z500']];
 if(p.id==='jet'&&d.frames?.[h]?.u300&&d.frames?.[h]?.v300)return [[h,'u300'],[h,'v300']];
 const id=p.id==='rh'?'rh2':p.id,dynamic=id==='rainrate'||id==='radiation',interval=dynamic?mapInterval(d,id,h):/^rain\d+$/.test(id)||id==='conv'||id==='strat'?p.interval:0;
 if(dynamic&&!Number.isFinite(interval))return [[-1,id==='radiation'?'solarTotal':'rainTotal']];
 const keys=diagnosticKeys(id)|| (id==='radiation'?['solarTotal']:id==='conv'?['convTotal']:id==='strat'?['convTotal','rainTotal']:interval?['rainTotal']:[id]);
 return keys.flatMap(k=>interval?[[h,k],[h-interval,k]]:[[h,k]]);
}
const nativeFieldQueue=[];let nativeFieldActive=0,nativeMapEpoch=0;
function pumpNativeFields(){
 while(nativeFieldActive<2&&nativeFieldQueue.length){
  const job=nativeFieldQueue.shift();nativeFieldActive++;
  job.run().then(job.resolve,()=>job.resolve(false)).finally(()=>{nativeFieldActive--;pumpNativeFields()});
 }
}
function fetchNativeMapFields(d,p,h,priority=true){
 if(!d?.nativeMap)return;
 const requirements=mapFieldRequirements(d,p,h);
 if(!requirements.every(([t,k])=>d.frames[t]?.[k]))return;
 const pending=requirements.filter(([t,k])=>!d.decoded.has(t+'/'+k));
 if(!pending.length){for(const [t,k] of requirements){const id=t+'/'+k,a=d.decoded.get(id);d.decoded.delete(id);d.decoded.set(id,a)}return;}
 const tasks=pending.map(([t,k])=>{
  const id=t+'/'+k,key=d.file+'/'+d.generated+'/'+id;
  if(nativeFieldLoading.has(key)){
   if(priority){const i=nativeFieldQueue.findIndex(j=>j.key===key);if(i>0)nativeFieldQueue.unshift(nativeFieldQueue.splice(i,1)[0]);}
   return nativeFieldLoading.get(key);
  }
  if(Date.now()-(nativeFieldFailures.get(key)||0)<10000)return Promise.resolve(false);
  const epoch=nativeMapEpoch;
  const run=async()=>{
   if(epoch!==nativeMapEpoch)return null;
   const v=await nativeMapRead(d.file,t+'-'+k+'.json.gz',true,d.generated);
   if(epoch!==nativeMapEpoch)return null;
   if(!v||v.schema!==2||v.run!==d.run||v.generated!==d.generated||v.hour!==t||v.field!==k||typeof v.values!=='string'){
    // The rolling generated branch may have changed during the download.
    if(v&&v.generated!==d.generated)nativeMapChecks.delete(d.file);
    return false;
   }
   try{const raw=atob(v.values);if(raw.length!==d.grid.nx*d.grid.ny*2)return false;
    const a=new Int16Array(raw.length/2);for(let n=0;n<a.length;n++)a[n]=(raw.charCodeAt(n*2)|(raw.charCodeAt(n*2+1)<<8))<<16>>16;
    // Preserve recently read fields and bound decoded memory per model run.
    d.decoded.set(id,a);while(d.decoded.size>24)d.decoded.delete(d.decoded.keys().next().value);return true;
   }catch{return false}
  };
  let resolve;const task=new Promise(r=>resolve=r).then(ok=>{if(ok)nativeFieldFailures.delete(key);else if(ok===false){nativeFieldFailures.set(key,Date.now());if(priority)setTimeout(()=>{if(activePage==='map'&&(mapSource==='live'||realData()===d&&mapHour===h))scheduleMap();else if(activePage==='weather')scheduleHomeMaps()},10500)}return ok}).finally(()=>nativeFieldLoading.delete(key));
  nativeFieldLoading.set(key,task);const job={key,run,resolve};if(priority)nativeFieldQueue.unshift(job);else nativeFieldQueue.push(job);
  // Rapid scrubbing may supersede pending frames. Do not accumulate an
  // unbounded queue; any cancelled selection can be requested again.
  while(nativeFieldQueue.length>24){const discarded=nativeFieldQueue.pop();discarded.resolve(null)}
  pumpNativeFields();return task;
 });
 return Promise.all(tasks).then(a=>{if(a.some(Boolean)){realModelRevision++;if(activePage==='map')scheduleMap();else if(activePage==='weather')scheduleHomeMaps()}return a.every(Boolean)});
}
function prefetchNextMapField(d,p,h){
 if(!d?.nativeMap||!nativeFieldsReady(d,p,h)||nativeFieldLoading.size||document.hidden||navigator.connection?.saveData)return;
 const hours=bridgedModelWeather()?bridgedWeatherHours(d):futureMapHours(d,p),i=hours.indexOf(h),next=hours[i+1];
 if(next!==undefined&&!nativeFieldsReady(d,p,next))fetchNativeMapFields(d,p,next,false);
}
function nativeFieldsReady(d,p,h){return !!d?.nativeMap&&mapFieldRequirements(d,p,h).every(([t,k])=>d.decoded.has(t+'/'+k));}
let selectedMapRun=null;
// Filter by the actual forecast timestamp AND the required fields. For a sum,
// earlier inputs may still be needed internally, not as selectable past maps.
function futureMapHours(d,p,now=Date.now()){
 if(!d||!p)return [];
 return d.hours.filter(h=>mapLeadTime(d,h)>now&&mapFieldRequirements(d,p,h).every(([t,k])=>!!d.frames?.[t]?.[k]));
}
// The handoff shares the existing native model canvas and its real valid times.
// It is a forecast, NOT a longer radar/satellite observation or a 5-minute
// interpolation. Limit the linked view to the next 72 hours; other maps keep
// their full native timelines.
function bridgedModelWeather(){
 return !!weatherForecastBridge&&mapSource==='model'&&modelDataMode==='real'&&mapLayer==='weathercombo'&&terrainMode!=='topo';
}
function bridgedWeatherHours(d,now=Date.now(),bridge=weatherForecastBridge){
 if(!bridge||!d?.nativeMap||!Number.isFinite(now))return [];
 const run=Date.parse(d.run),age=now-run;
 if(!Number.isFinite(run)||age<0||age>modelAgeLimit(d.model)*3600000)return [];
 const from=Number.isFinite(bridge.start)?Math.max(now,bridge.start):now;
 return futureMapHours(d,{id:'weathercombo'},now).filter(h=>mapLeadTime(d,h)>=from&&mapLeadTime(d,h)<=now+72*3600000);
}
function bridgeWeatherCoverage(model,now=Date.now()){
 const candidates=futureMapRuns(model,now),valid=candidates.map(d=>({d,hours:bridgedWeatherHours(d,now)})).find(c=>c.hours.length);
 return valid?mapLeadTime(valid.d,valid.hours.at(-1))-now:-1;
}
function mapCadence(d,p){
 if(!d)return '';
 const hours=d.hours.filter(h=>mapFieldRequirements(d,p,h).every(([t,k])=>!!d.frames?.[t]?.[k]));
 if(hours.length<2)return '';
 const runs=[];
 for(let i=1;i<hours.length;i++){const step=hours[i]-hours[i-1],last=runs.at(-1);if(last?.step===step)last.end=hours[i];else runs.push({step,end:hours[i]})}
 return 'Original-Zeitschritte: '+runs.map((r,i)=>r.step+' h'+(i<runs.length-1?' bis +'+r.end+' h':'')).join(', danach ');
}
function nextMapSelection(d,hours,target=null,now=Date.now()){
 if(!d||!hours.length)return {hour:NaN,target};
 const future=target!==null&&target>now;
 const hour=future?(hours.find(h=>mapLeadTime(d,h)>=target)??hours.at(-1)):hours[0];
 return {hour,target:future?target:null};
}
function realModelSupported(p,step,max,anyHour=false){
 const d=realData(),id=p.id==='rh'?'rh2':p.id;if(!d)return false;
 if(anyHour){const runs=futureMapRuns(mapModel).filter(r=>selectedMapRun===null||Date.parse(r.run)===selectedMapRun);return runs.some(r=>futureMapHours(r,p).length>0)}
 if(p.interval>max)return false;
 const available=h=>mapFieldRequirements(d,p,h).every(([t,k])=>!!d.frames?.[t]?.[k]);
 return mapLeadTime(d,mapHour)>Date.now()&&available(mapHour);
}
function effectiveModel(){
 const base=mapModels[mapModel],d=realData();
 if(d)return {...base,step:d.hours[1]-d.hours[0],max:d.hours.at(-1),grid:d.nativeMap?d.grid.step:mapLayer==='temp2'&&matchingNativeMap()?matchingNativeMap().meta.grid.dx:d.grid.step};
 if(modelDataMode==='real'&&realModelFiles[mapModel])return {...base,step:mapModel==='ICON-D2'?3:6,max:modelMax(mapModel)};
 return base;
}
function modelRunDate(){const d=realData();return modelDataMode==='real'?(d?new Date(d.run):null):new Date(Date.UTC(2026,10,15,mapRun))}
function modelValidDate(){const d=modelRunDate();if(!d||!Number.isFinite(mapHour))return null;const t=d.getTime()+mapHour*3600000;return modelDataMode==='real'&&t<=Date.now()?null:new Date(t)}
function validateRealData(d,model){
 if(!d||d.schema!==1||d.model!==model||!Number.isFinite(Date.parse(d.run))||!Number.isFinite(Date.parse(d.generated)))throw Error('Ungültiger Modelllauf');
 const g=d.grid;if(!g||!Number.isFinite(g.west)||!Number.isFinite(g.south)||!(g.step>0)||g.scale!==.1||g.missing!==-32768||!Number.isInteger(g.nx)||!Number.isInteger(g.ny)||g.nx<2||g.ny<2||g.nx*g.ny>500000)throw Error('Ungültiges Modellraster');
 if(!Array.isArray(d.hours)||d.hours.length<2||d.hours[0]!==0||!d.hours.every((h,i)=>Number.isInteger(h)&&h===i*d.hours[1])||d.hours[1]<=0)throw Error('Ungültige Prognoseschritte');
 const encodedLength=4*Math.ceil(g.nx*g.ny*2/3);
 for(const h of d.hours){const frame=d.frames?.[h];for(const p of ['temp2','dew','wind','slp','cloud','rainTotal'])if(typeof frame?.[p]!=='string')throw Error('Unvollständiges Modellfeld: '+p);for(const [p,packed] of Object.entries(frame))if(typeof packed!=='string'||packed.length!==encodedLength)throw Error('Ungültiges Modellfeld: '+p);}
 return validateIconSourceGrid(d,model);
}
function decodeRealField(d,h,id){
 if(d.nativeMap)return d.decoded.get(h+'/'+id)||null;
 const k=d.model+'/'+d.run+'/'+d.hours[1]+'/'+d.generated+'/'+h+'/'+id;if(realDecoded.has(k))return realDecoded.get(k);
 const packed=d.frames?.[h]?.[id]||(id==='ww'?supplementalWeatherField(d,h):null);if(!packed)return null;
 try{
  const binary=atob(packed),g=d.grid;if(binary.length!==g.nx*g.ny*2)return null;
  const values=new Int16Array(binary.length/2);
  for(let i=0;i<values.length;i++)values[i]=(binary.charCodeAt(i*2)|(binary.charCodeAt(i*2+1)<<8))<<16>>16;
  realDecoded.set(k,values);if(realDecoded.size>48)realDecoded.delete(realDecoded.keys().next().value);return values;
 }catch{return null}
}
function realModelValue(d,p,lon,lat,h){
 if(!d)return NaN;const g=d.grid,x=Math.round((lon-g.west)/g.step),y=Math.round((lat-g.south)/g.step);
 if(x<0||x>=g.nx||y<0||y>=g.ny)return NaN;
 const n=y*g.nx+x;
 // Point queries decode only the requested 16-bit cell, not an entire raster.
 const read=(hour,id)=>{const scale=id==='ww'?1:d.scales?.[id]??g.scale;let v;
  if(d.nativeMap)v=d.decoded.get(hour+'/'+id)?.[n];
  else{const packed=d.frames?.[hour]?.[id]||(id==='ww'?supplementalWeatherField(d,hour):null);v=packedCell(packed,n)}
  return v===undefined||v===g.missing||!Number.isFinite(scale)||scale<=0?NaN:v*scale};
 // Pressure-level indices derived from the same run, cell and valid time.
 if(p.id==='tt'||p.id==='ki'){
  const td=lev=>{const t=read(h,'t'+lev),rh=read(h,'rh'+lev);if(!Number.isFinite(t)||!(rh>0&&rh<=100))return NaN;const a=Math.log(rh/100)+17.625*t/(243.04+t);return 243.04*a/(17.625-a)};
  const t850=read(h,'t850'),t500=read(h,'t500'),td850=td(850);
  return p.id==='tt'?t850+td850-2*t500:t850-t500+td850-(read(h,'t700')-td(700));
 }
 const diagnostic=derivedPointValue(p.id,id=>read(h,id));if(diagnostic!==null)return diagnostic;
 if(p.id==='rainrate'||(/^rain\d+$/.test(p.id))){
  const interval=p.id==='rainrate'?(p.mapIntervalHours??mapInterval(d,p.id,h)):p.interval;
  if(!Number.isFinite(interval)||h<interval)return NaN;
  if(d.pointNative&&d.nativeMassRecords&&typeof nativeMassForFrame==='function'&&Number.isInteger(interval)&&Number.isInteger(h)&&d.hours?.[1]===1){
   let sum=0,used=false,valid=true;const point=[lon,lat],run=Date.parse(d.run);
   for(let q=h-interval+1;q<=h;q++){
    const mass=nativeMassForFrame({d,hour:q,time:run+q*3600000,point}),delta=mass?mass[0]:read(q,'rainTotal')-read(q-1,'rainTotal');
    if(mass)used=true;if(!Number.isFinite(delta)||delta<-.5)valid=false;else sum+=Math.max(0,delta);
   }
   if(used)return valid?sum/(p.id==='rainrate'?interval:1):NaN;
  }
  const amount=read(h,'rainTotal')-read(h-interval,'rainTotal');
  if(amount<-.5)return NaN;return Math.max(0,amount)/(p.id==='rainrate'?interval:1);
 }
 if(p.id==='radiation'||p.id==='conv'||p.id==='strat'){
  const interval=p.id==='radiation'?(p.mapIntervalHours??mapInterval(d,p.id,h)):p.interval||24;
  const delta=id=>read(h,id)-read(h-interval,id);
  if(!Number.isFinite(interval)||h<interval)return NaN;
  if(p.id==='radiation'){const amount=delta('solarTotal');return amount>=0?amount*1000/(interval*3600):NaN}
  const conv=delta('convTotal'),total=delta('rainTotal');
  if(!Number.isFinite(conv)||conv<-.15)return NaN;
  return p.id==='conv'?Math.max(0,conv):total-conv>=-.15?Math.max(0,total-conv):NaN;
 }
 return read(h,p.id==='rh'?'rh2':p.id);
}
function packedCell(packed,n){if(typeof packed!=='string'||!Number.isInteger(n)||n<0)return undefined;const byte=n*2,offset=Math.floor(byte/3)*4,shift=byte%3;try{const b=atob(packed.slice(offset,offset+(shift===2?8:4)));if(b.length<shift+2)return undefined;return (b.charCodeAt(shift)|(b.charCodeAt(shift+1)<<8))<<16>>16}catch{return undefined}}
function derivedPointValue(id,read){
 if(/^wind(?:p|dirp)\d+$/.test(id)){const lev=id.match(/\d+$/)[0],u=read('u'+lev),v=read('v'+lev);if(!Number.isFinite(u)||!Number.isFinite(v))return NaN;return id.startsWith('winddir')?(Math.hypot(u,v)<.05?NaN:(Math.atan2(-u,-v)*180/Math.PI+360)%360):Math.hypot(u,v)}
 if(/^q\d+$/.test(id)){const lev=+id.slice(1),t=read('t'+lev),rh=read('rh'+lev);if(!Number.isFinite(t)||t<=-243||!(rh>=0&&rh<=100))return NaN;const e=rh/100*6.112*Math.exp(17.67*t/(t+243.5));return e<lev?1000*.622*e/(lev-.378*e):NaN}
 if(id==='synoptic')return read('z500');
 if(id==='syn850')return read('t850');
 if(id==='syn500')return read('t500');
 if(id==='jet'){const u=read('u300'),v=read('v300');return Number.isFinite(u)&&Number.isFinite(v)?Math.hypot(u,v):read('jet');}
 if(id==='s850500')return Math.hypot(read('u500')-read('u850'),read('v500')-read('v850'));
 if(id==='lclApprox'){const t=read('temp2'),td=read('dew');return Number.isFinite(t)&&Number.isFinite(td)&&td<=t+.3?125*Math.max(0,t-td):NaN}
 if(id==='ehi03'){const cape=read('mlcape'),srh=read('srh03');return cape>=0&&Number.isFinite(srh)?cape*srh/160000:NaN}
 if(id==='dcapeSpeed'){const d=read('dcape');return d>=0?3.6*Math.sqrt(2*d):NaN}
 return null;
}
async function snapshotMetadata(file){
 try{const r=await fetch(dataRoot+file+'.meta.json?t='+Math.floor(Date.now()/60000),{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});return r.ok?await r.json():null}catch{return null}
}
const newerSnapshot=(a,b)=>!b||Date.parse(a.run)>Date.parse(b.run)||Date.parse(a.run)===Date.parse(b.run)&&Date.parse(a.generated)>Date.parse(b.generated);
async function fetchRealModel(model,force=false,short=false){
 const file=short?'ifs-short':realModelFiles[model],key=short?'IFS-short':model,cache=short?shortModelCache:realModelCache;if(!file)return;
 if(realModelRequests.has(key))return realModelRequests.get(key);
 if(cache.has(model)&&!force)return;
 if(!force&&realModelErrors.has(model)&&Date.now()-(modelCheckTimes.get(key)||0)<60000)return;
 realModelErrors.delete(model);
 let changed=false;
 const task=(async()=>{
  let failure;
  const local='data/'+file+'.json',remote=dataRoot+file+'.json',previous=cache.get(model),meta=await snapshotMetadata(file);
  if(meta&&previous&&!newerSnapshot(meta,previous))return;
  if(!meta&&previous&&Date.now()-(modelCheckTimes.get(key)||0)<15*60000)return;
  modelCheckTimes.set(key,Date.now());
  const compressed=typeof DecompressionStream==='function';
  const candidates=[remote,local];
  for(const url of candidates.flatMap(url=>compressed?[url+'.gz',url]:[url])){
   try{
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),modelProvider(model)!=='DWD'?90000:45000);let response;
    try{response=await fetch(url+(meta&&url.startsWith(remote)?'?v='+encodeURIComponent(meta.generated):''),{cache:meta?'default':'no-cache',credentials:'omit',signal:controller.signal});if(!response.ok)throw Error('HTTP '+response.status);
    let payload;if(url.endsWith('.gz')){const raw=await response.arrayBuffer(),bytes=new Uint8Array(raw);payload=bytes[0]===31&&bytes[1]===139?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(raw))}else payload=await response.json();
    const d=validateRealData(payload,model);
    const previous=cache.get(model);
    if(meta&&url.startsWith(remote)&&newerSnapshot(meta,d))continue;
    if(newerSnapshot(d,previous)){cache.set(model,d);for(const k of realDecoded.keys())if(k.startsWith(model+'/'))realDecoded.delete(k);realModelRevision++;changed=true}
    if(previous&&Date.parse(d.run)<Date.parse(previous.run))continue;
    return;}finally{clearTimeout(timeout)}
   }catch(e){failure=e}
  }
  realModelErrors.set(model,String(failure?.message||'Nicht erreichbar'));
 })();
 realModelRequests.set(key,task);
 try{await task}finally{realModelRequests.delete(key);if(activePage==='map'&&mapSource==='model'&&mapModel===model&&modelDataMode==='real')renderMap();if(changed&&typeof weatherRealEnabled!=='undefined'&&weatherRealEnabled){if(['weather','warnings','expert'].includes(activePage))refreshPointUI();else if(activePage==='map'&&mapSource==='live')scheduleMap()}}
}
function profileFieldNote(d,h,id){return Array.isArray(d?.derivedFields?.[h])&&d.derivedFields[h].some(k=>(diagnosticKeys(id)||[id]).includes(k))}
function modelStatus(){
 if(modelDataMode!=='real')return {label:'Testdaten · keine Vorhersage',detail:'Modellkarte · synthetische Testfelder'};
 const d=realData();
 if(d){
  if(mapSource==='model'&&!Number.isFinite(mapHour))return {label:'Keine zukünftigen Daten',detail:'Für diesen Parameter gibt es im Modelllauf keine verfügbaren zukünftigen Zeitpunkte.'};
  const provider=modelProvider(d.model),old=Date.now()-Date.parse(d.run)>modelAgeLimit(d.model)*3600000;
  const count=new Set(Object.values(d.frames).flatMap(Object.keys)).size;
  if(d.nativeMap){const ready=nativeFieldsReady(d,fields[mapLayer],mapHour),available=realModelSupported(fields[mapLayer],d.hours[1],d.hours.at(-1)),failed=available&&mapFieldRequirements(d,fields[mapLayer],mapHour).some(([h,k])=>nativeFieldFailures.has(d.file+'/'+d.generated+'/'+h+'/'+k));return {label:ready?(ifsFallback(d)?'IFS-Ersatzlauf · Originalraster':iconMappedGrid(d)?iconMappedLabel:d.gridMapping==='nearest-source-cell'?'RUC · Rasterabbildung':'Originalraster'):failed?'Datenabruf wird erneut versucht':available?(iconMappedGrid(d)?'Modellfelder werden geladen':'Originaldaten werden geladen'):(iconMappedGrid(d)?'Keine Modellfelder':'Keine Originaldaten'),detail:provider+' · '+(iconMappedGrid(d)?iconMappedLabel+' · nächste Modellzelle · ':d.gridMapping==='nearest-source-cell'?'ICON-D2-RUC · nächste Originalzelle · ':'')+d.grid.step.toLocaleString('de-DE',{maximumFractionDigits:5})+((iconMappedGrid(d)||d.gridMapping==='nearest-source-cell')?'° Darstellungsraster · keine räumliche Glättung':'° Originalraster · keine räumliche Glättung')+(profileFieldNote(d,mapHour,mapLayer)?' · Druckflächenprofil · Näherung':'')+(old?' · nicht aktuell':'')}}
  if(mapLayer==='temp2'){const n=matchingNativeMap();return {label:n?(iconMappedGrid(n.meta)?iconMappedLabel:'Originalraster'):'Temperaturdaten ausstehend',detail:provider+' · '+(n?n.meta.grid.dx.toLocaleString('de-DE',{maximumFractionDigits:5})+(iconMappedGrid(n.meta)?'° Darstellungsraster · nächste Modellzelle':'° Originalraster · ungeglättete Modellzellen'):'Passende Temperaturdaten werden geladen · keine Ersatzwerte')+(old?' · nicht aktuell':'')}}
  return {label:'Originaldaten ausstehend',detail:'Quelle: '+(provider==='ECMWF'?'ECMWF '+d.model+' · CC BY 4.0 · aufbereitet':provider==='NOAA'?'NOAA / NCEP GFS':'Deutscher Wetterdienst')+' · Originalraster wird importiert · keine gröberen Ersatzkarten'+(old?' · nicht aktuell':'')};
 }
 if(!realModelFiles[mapModel])return {label:'Noch nicht angebunden',detail:'Für dieses Modell stehen noch keine echten Daten bereit.'};
 return {label:(realModelRequests.has(mapModel)||mapFiles(mapModel).some(f=>nativeMapLoading.has(f)||nativeMapLoading.has(f+'-de')))?'Modell wird geladen …':'Keine Realdaten verfügbar',detail:modelProvider(mapModel)+'-Modelllauf noch nicht verfügbar. Aktualisieren oder ausdrücklich Demo wählen.'};
}
function selectModelDataMode(mode){
 if(mode!=='real')weatherForecastBridge=null;stopPlay();modelDataMode=mode;realModelRevision++;renderMap();if(mode==='real')fetchMapAvailability(mapModel);
}
// Maps normally need only a manifest and the selected original field, not
// the legacy 30–90 MB all-fields JSON packages intended for point fallback.
async function fetchMapAvailability(model,force=false){
 const region=germanyMapRegion();await fetchNativeMapModel(model,force,region);
 if(activePage!=='map'||mapSource!=='model'||modelDataMode!=='real'||mapModel!==model||region!==germanyMapRegion())return;
 scheduleMap();
}
function initModelData(){
 el('map-data-mode').addEventListener('change',e=>selectModelDataMode(e.target.value));
 el('map-data-refresh').addEventListener('click',()=>{if(modelDataMode==='real'){nativeFieldFailures.clear();fetchMapAvailability(mapModel,true)}});
 modelDataMode='real';el('map-data-mode').value='real';renderMap();
}

// Weather home uses real grids and real station observations only. Missing
// measurements stay missing; a model value is never labelled a measurement.
let weatherRealEnabled=false,stationData=null,stationRequest=null;
const dataRoot='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App/main/data/';
const localFormat=(v,digits=0)=>Number.isFinite(v)?(Math.abs(v)<.5*10**(-digits)?0:v).toLocaleString('de-DE',{maximumFractionDigits:digits}):'—';
const temperatureText=v=>Number.isFinite(v)?String(Math.sign(v)*Math.round(Math.abs(v))||0):'—';
// Applies meteorological windchill / heat-index equations only in their valid ranges.
// In calm cold weather the air temperature itself is a useful approximation.
function modelComfort(t,windKmh,rh){
 if(!Number.isFinite(t))return {value:NaN,label:'Kein belastbarer Index'};
 if(Number.isFinite(windKmh)&&t<=10&&windKmh>=4.8){
  const v=Math.pow(windKmh,.16);
  return {value:13.12+.6215*t-11.37*v+.3965*t*v,label:'Windchill · aus Modellwind'};
 }
 if(Number.isFinite(windKmh)&&windKmh>=0&&windKmh<4.8&&t<=10)return {value:t,label:'Lufttemperatur · kaum Windchill'};
 if(t>=27&&Number.isFinite(rh)&&rh>=40&&rh<=100){
  const F=t*9/5+32,H=rh;
  let HI=-42.379+2.04901523*F+10.14333127*H-.22475541*F*H-.00683783*F*F-.05481717*H*H+.00122874*F*F*H+.00085282*F*H*H-.00000199*F*F*H*H;
  if(H<13&&F>=80&&F<=112)HI-=((13-H)/4)*Math.sqrt((17-Math.abs(F-95))/17);
  if(H>85&&F>=80&&F<=87)HI+=((H-85)/10)*((87-F)/5);
  return {value:(HI-32)*5/9,label:'Hitzeindex · aus Temperatur & Feuchte'};
 }
 // Steadman outdoor apparent temperature (shade, vapour pressure in hPa,
 // wind in m/s) covers conditions outside the windchill/heat-index domain.
 if(Number.isFinite(windKmh)&&windKmh>=0&&Number.isFinite(rh)&&rh>=0&&rh<=100){
  const e=rh/100*6.105*Math.exp(17.27*t/(237.7+t));
  return {value:t+.33*e-.70*windKmh/3.6-4,label:'Gefühlte Temperatur · Steadman, ohne Sonne'};
 }
 return {value:NaN,label:'Kein belastbarer Index für diese Bedingungen'};
}
function windBeaufort(kmh){
 if(!Number.isFinite(kmh)||kmh<0)return NaN;
 return [1,6,12,20,29,39,50,62,75,89,103,118].findIndex(x=>kmh<x)===-1?12:[1,6,12,20,29,39,50,62,75,89,103,118].findIndex(x=>kmh<x);
}
const displayValue=(v,unit)=>unit==='°C'?temperatureText(v):unit==='mm/h'?precipitationRateText(v):localFormat(v);
// Reuse small ICU formatters across forecast renders and animation frames.
const dateFormats=new Map();
function displayDate(value,locale,zone,opts={}){
 const date=new Date(value);
 if(!Number.isFinite(date.getTime()))return 'Invalid Date';
 const key=locale+'/'+zone+'/'+JSON.stringify(opts);
 let format=dateFormats.get(key);
 if(!format){
  // Date#toLocaleString(), unlike Intl.DateTimeFormat(), defaults to a
  // date *and* time when no display fields are supplied.
  const fields=Object.keys(opts).length?opts:{year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'};
  format=new Intl.DateTimeFormat(locale,{timeZone:zone,...fields});
  if(dateFormats.size>=24)dateFormats.delete(dateFormats.keys().next().value);
  dateFormats.set(key,format);
 }
 return format.format(date);
}
// Civil time is the selected place's time, not the browser's timezone.
// The existing location-search product only covers Europe; countries with
// several zones outside that area require an explicit IANA timezone before
// they can become selectable. Unknown location metadata means UTC, not an
// invented local clock.
const europeanZones={AD:'Europe/Andorra',AL:'Europe/Tirane',AT:'Europe/Vienna',BA:'Europe/Sarajevo',BE:'Europe/Brussels',BG:'Europe/Sofia',BY:'Europe/Minsk',CH:'Europe/Zurich',CY:'Asia/Nicosia',CZ:'Europe/Prague',DE:'Europe/Berlin',DK:'Europe/Copenhagen',EE:'Europe/Tallinn',ES:'Europe/Madrid',FI:'Europe/Helsinki',FO:'Atlantic/Faroe',FR:'Europe/Paris',GB:'Europe/London',GE:'Asia/Tbilisi',GG:'Europe/Guernsey',GI:'Europe/Gibraltar',GR:'Europe/Athens',HR:'Europe/Zagreb',HU:'Europe/Budapest',IE:'Europe/Dublin',IM:'Europe/Isle_of_Man',IS:'Atlantic/Reykjavik',IT:'Europe/Rome',JE:'Europe/Jersey',LI:'Europe/Vaduz',LT:'Europe/Vilnius',LU:'Europe/Luxembourg',LV:'Europe/Riga',MA:'Africa/Casablanca',MC:'Europe/Monaco',MD:'Europe/Chisinau',ME:'Europe/Podgorica',MK:'Europe/Skopje',MT:'Europe/Malta',NL:'Europe/Amsterdam',NO:'Europe/Oslo',PL:'Europe/Warsaw',PT:'Europe/Lisbon',RO:'Europe/Bucharest',RS:'Europe/Belgrade',SE:'Europe/Stockholm',SI:'Europe/Ljubljana',SK:'Europe/Bratislava',SM:'Europe/San_Marino',TN:'Africa/Tunis',TR:'Europe/Istanbul',UA:'Europe/Kyiv',VA:'Europe/Vatican',XK:'Europe/Belgrade',DZ:'Africa/Algiers'};
const validZones=new Map();
function validatedZone(zone){
 if(!zone||typeof zone!=='string')return null;
 if(!validZones.has(zone)){try{new Intl.DateTimeFormat('en',{timeZone:zone});validZones.set(zone,zone)}catch{validZones.set(zone,null)}}
 return validZones.get(zone);
}
function placeCountryCode(place){
 const cc=String(place?.countryCode||'').trim().toUpperCase();if(cc)return cc;
 if(place?.country==='Deutschland'||(typeof locations!=='undefined'&&locations.some(p=>p.name===place?.name&&p.region===place?.region)))return 'DE';
 return '';
}
function placeTimeZone(place){
 if(!place)return 'Europe/Berlin'; // Existing default German location.
 const explicit=validatedZone(place.timeZone);if(explicit)return explicit;
 const cc=placeCountryCode(place);
 if(cc==='RU')return place.lon<24?'Europe/Kaliningrad':'Europe/Moscow'; // Supported western extent only.
 if(cc==='PT'&&place.lon< -20)return 'Atlantic/Azores';
 return validatedZone(europeanZones[cc])||(cc==='UA'?validatedZone('Europe/Kiev'):null)||'UTC';
}
const selectedTimeZone=()=>placeTimeZone(typeof location==='undefined'?null:location);
const localTime=(t,opts={},zone=selectedTimeZone())=>displayDate(t,'de-DE',zone,opts);
const berlinDayOptions={year:'numeric',month:'2-digit',day:'2-digit'};
const localDay=(t,zone=selectedTimeZone())=>displayDate(t,'sv-SE',zone,berlinDayOptions);

// Sunrise and sunset are computed at actual UTC instants for the selected
// civil day. The same apparent-horizon test drives the night icons.
function solarAltitudeSin(time,point){
 const rad=Math.PI/180,days=time/86400000-.5+2440588-2451545;
 const M=rad*(357.5291+.98560028*days);
 const L=M+rad*(1.9148*Math.sin(M)+.02*Math.sin(2*M)+.0003*Math.sin(3*M)+102.9372)+Math.PI;
 const e=23.4397*rad,decl=Math.asin(Math.sin(L)*Math.sin(e));
 const rightAscension=Math.atan2(Math.sin(L)*Math.cos(e),Math.cos(L));
 const angle=rad*(280.16+360.9856235*days+point[0])-rightAscension,lat=point[1]*rad;
 return Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(angle);
}
const solarHorizon=Math.sin(-.833*Math.PI/180),solarCache=new Map();
function localSolarTimes(point,at=Date.now(),zone=selectedTimeZone()){
 if(!Array.isArray(point)||!Number.isFinite(point[0])||!Number.isFinite(point[1])||Math.abs(point[0])>180||Math.abs(point[1])>90)return null;
 const key=[point[0],point[1],zone,localDay(at,zone)].join('/');
 if(solarCache.has(key))return solarCache.get(key);
 const start=localBoundary(at,0,0,zone),end=localBoundary(at,1,0,zone);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return null;
 const values=[],sample=t=>[t,solarAltitudeSin(t,point)-solarHorizon];
 for(let t=start;t<end;t+=1800000)values.push(sample(t));
 values.push(sample(end));
 // Near a polar transition a very short daylight or darkness interval
 // could lie between the regular samples. Include local extrema as well.
 const extrema=[];
 for(let i=1;i<values.length-1;i++){
  const [a,v,b]=values.slice(i-1,i+2),max=v[1]>a[1]&&v[1]>b[1],min=v[1]<a[1]&&v[1]<b[1];
  if(!max&&!min)continue;
  let lo=a[0],hi=b[0],sign=max?1:-1;
  for(let k=0;k<18;k++){
   const l=lo+(hi-lo)/3,r=hi-(hi-lo)/3;
   if(sign*sample(l)[1]<sign*sample(r)[1])lo=l;else hi=r;
  }
  extrema.push(sample((lo+hi)/2));
 }
 values.push(...extrema);values.sort((a,b)=>a[0]-b[0]);
 let daylight=0,rise=null,set=null,light=values[0][1]>=0,previous=start;
 for(let i=1;i<values.length;i++){
  const next=values[i][1]>=0;if(next===light)continue;
  let lo=values[i-1][0],hi=values[i][0];
  while(hi-lo>1000){const mid=(lo+hi)/2;if((sample(mid)[1]>=0)===light)lo=mid;else hi=mid}
  const crossing=(lo+hi)/2;
  if(light){daylight+=crossing-previous;if(set===null)set=new Date(crossing)}
  else if(rise===null)rise=new Date(crossing);
  previous=crossing;light=next;
 }
 if(light)daylight+=end-previous;
 const polar=!rise&&!set?(light?'day':'night'):null;
 const result={rise,set,hours:polar==='day'?24:daylight/3600000,...(polar?{polar}:{})};
 if(solarCache.size>=64)solarCache.delete(solarCache.keys().next().value);
 solarCache.set(key,result);return result;
}

const realPoint=(d,p,id,h,interval=0)=>p?realModelValue(d,{id,interval},p[0],p[1],h):NaN;
const pointCore=['temp2','dew','wind','slp','cloud','rainTotal'];
const pointStoreKey='wetterapp-point-v3';
function validatePointManifest(m,model){
 const g=m?.grid,hs=m?.hours,s=m?.tileSize;if(m?.schema!==3||m.model!==model||!Number.isFinite(Date.parse(m.run))||!Number.isFinite(Date.parse(m.generated))||!g||![g.west,g.south,g.step].every(Number.isFinite)||g.step<=0||g.missing!==-32768||g.scale!==.1||![g.nx,g.ny,s].every(Number.isInteger)||g.nx<2||g.ny<2||g.nx*g.ny>2000000||s<8||s>100||!Array.isArray(hs)||hs.length<2||!hs.every((h,i)=>Number.isInteger(h)&&h===i*hs[1])||hs[1]<=0)throw Error('Ungültiges Ortsraster');
 for(const h of hs){const keys=m.frames?.[h];if(!Array.isArray(keys)||!(model==='ICON-D2-RUC'?m.product==='hail'&&m.gridMapping==='nearest-source-cell'&&keys.length===1&&keys[0]==='hail':pointCore.every(k=>keys.includes(k)))||keys.some(k=>typeof k!=='string'||!/^\w+$/.test(k)||!(m.scales?.[k]>0)))throw Error('Unvollständige Ortsprognose')}
 return validateIconSourceGrid(m,model);
}
function pointCell(m,p){const g=m.grid,x=Math.round((p[0]-g.west)/g.step),y=Math.round((p[1]-g.south)/g.step),s=m.tileSize;if(x<0||y<0||x>=g.nx||y>=g.ny)return null;const tx=Math.floor(x/s),ty=Math.floor(y/s),nx=Math.min(s,g.nx-tx*s),ny=Math.min(s,g.ny-ty*s);return {key:tx+'-'+ty,n:(y%s)*nx+x%s,nx,ny,x,y}}
const packPointCell=v=>btoa(String.fromCharCode(v&255,(v>>8)&255));
function decodeNativeIntervalMass(m,t,cell){
 const g=m?.grid,s=m?.sourceGrid,ext=m?.nativeIntervalMass;
 if(m?.model!=='ICON-D2'||m?.schema!==3||ext?.schema!==1||ext.codec!=='bitmap-f32le-shuffle8'||ext.unit!=='mm'||ext.intervalHours!==1||ext.sourceGridUUID!==s?.uuid||s?.type!=='unstructured_grid'||s?.mapping!=='nearest-cell-center'||!/^[a-f0-9]{32}$/.test(s?.uuid||'')||m.hours?.[0]!==0||!m.hours.every((h,i)=>h===i)||m.hours.at(-1)>48||t?.schema!==3||t.run!==m.run||t.generated!==m.generated||t.key!==cell?.key||!g||!Number.isInteger(cell.n)||!Number.isInteger(cell.nx)||!Number.isInteger(cell.ny)||cell.nx<1||cell.ny<1||cell.nx>m.tileSize||cell.ny>m.tileSize||cell.n<0||cell.n>=cell.nx*cell.ny)return null;
 const n=cell.nx*cell.ny,offset=Math.ceil(n/8),data=t.nativeIntervalMassV1;if(!data||typeof data!=='object'||Array.isArray(data))return null;
 let result={};for(const [key,val] of Object.entries(data)){
  const h=Number(key);if(!Number.isInteger(h)||h<1||!m.hours.includes(h)||String(h)!==key||typeof val!=='string'||val.length>4*Math.ceil((offset+8*n)/3)||!m.frames?.[h]?.includes('rainTotal')||!m.frames[h]?.includes('snowConTotal')||!m.frames[h]?.includes('snowGspTotal')||!m.frames?.[h-1]?.includes('rainTotal')||!m.frames[h-1]?.includes('snowConTotal')||!m.frames[h-1]?.includes('snowGspTotal'))return null;
  let bytes;try{bytes=Uint8Array.from(atob(val),c=>c.charCodeAt(0))}catch{return null}if(bytes.length<offset||btoa(String.fromCharCode(...bytes))!==val)return null;
  if(n%8&&bytes[offset-1]>>> (n%8))return null;
  let count=0,rank=0,found=false;for(let i=0;i<n;i++)if(bytes[i>>3]&(1<<(i&7))){if(i===cell.n){rank=count;found=true;}count++;}
  if(count===0||bytes.length!==offset+8*count)return null;
  // Reject invalid/nonphysical pairs anywhere in a packet; malformed data
  // cannot masquerade as zero or bypass prior classification checks.
  const decoded=new DataView(new ArrayBuffer(8));for(let i=0;i<count;i++){
   for(let b=0;b<8;b++)decoded.setUint8(b,bytes[offset+b*count+i]);const water=decoded.getFloat32(0,true),solid=decoded.getFloat32(4,true);if(!Number.isFinite(water)||!Number.isFinite(solid)||water<0||solid<0||solid>water+1e-8)return null;if(found&&i===rank)result[h]=[water,solid];
  }
 }
 return result;
}
// Only exact native forecast point intervals, never observations or radar.
function nativeMassForFrame(f,before=null){
 const d=f?.d,h=f?.hour,run=Date.parse(d?.run),m=d?.nativeIntervalMass;
 if(!d?.pointNative||d.model!=='ICON-D2'||d.grid?.nx!==1||d.grid?.ny!==1||d.grid.scale!==.1||m?.schema!==1||m.codec!=='bitmap-f32le-shuffle8'||m.unit!=='mm'||m.intervalHours!==1||m.sourceGridUUID!==d.sourceGrid?.uuid||d.sourceGrid?.type!=='unstructured_grid'||d.sourceGrid?.mapping!=='nearest-cell-center'||!Number.isInteger(h)||h<1||h>48||!d.hours?.includes(h-1)||!d.hours?.includes(h)||f.interpolated||!Number.isFinite(run)||f.time!==run+h*3600000||!f.point||!d.pointLocation||pointKey(f.point)!==pointKey(d.pointLocation))return null;
 const b=before||{...f,hour:h-1,time:f.time-3600000};
 if(b.d!==d||b.interpolated||b.hour!==h-1||b.time!==f.time-3600000||!b.point||pointKey(b.point)!==pointKey(f.point))return null;
 const pair=d.nativeMassRecords?.[h];if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isFinite)||pair[0]<0||pair[1]<0||pair[1]>pair[0]+1e-8)return null;
 const delta=id=>{if(d.scales?.[id]!==.1)return NaN;const a=frameVal(b,id),v=frameVal(f,id);return Number.isFinite(a)&&Number.isFinite(v)&&a>=0&&v>=0?v-a:NaN;};
 const total=delta('rainTotal'),solid=delta('snowGspTotal')+delta('snowConTotal');
 if(!Number.isFinite(total)||!Number.isFinite(solid)||Math.abs(total-pair[0])>.1+1e-8||Math.abs(solid-pair[1])>.2+1e-8)return null;
 if(!(solid>total+1e-8||pair[0]>0&&pair[0]<.1&&total>0&&Math.abs(solid)<1e-8||pair[0]>0&&Math.abs(total)<1e-8))return null;
 return pair;
}
function pointDataset(m,t,p,cell){
 if(t?.schema!==3||t.run!==m.run||t.generated!==m.generated||t.key!==cell.key)throw Error('Modelllauf des Ortsrasters stimmt nicht');
 const frames={},len=4*Math.ceil(cell.nx*cell.ny*2/3);
 for(const h of m.hours){const f=t.frames?.[h];if(!f||!m.frames[h].every(k=>typeof f[k]==='string'&&f[k].length===len))throw Error('Unvollständiges Ortsraster');frames[h]={};for(const k of m.frames[h]){const v=packedCell(f[k],cell.n);if(v===undefined)throw Error('Ungültige Gitterzelle');frames[h][k]=packPointCell(v)}}
 const nativeMassRecords=typeof decodeNativeIntervalMass==='function'?decodeNativeIntervalMass(m,t,cell):null;
 return {...m,schema:1,pointNative:true,pointLocation:[...p],grid:{...m.grid,west:m.grid.west+cell.x*m.grid.step,south:m.grid.south+cell.y*m.grid.step,nx:1,ny:1},frames,...(nativeMassRecords?{nativeMassRecords}:{})};
}
function compactLocationRun(d,p){
 if(d.pointNative||d.pointLocation)return d;const g=d.grid,x=Math.round((p[0]-g.west)/g.step),y=Math.round((p[1]-g.south)/g.step);if(x<0||y<0||x>=g.nx||y>=g.ny)return null;const n=y*g.nx+x,frames={};
 for(const h of d.hours){frames[h]={};for(const [k,packed] of Object.entries(d.frames[h])){const v=packedCell(packed,n);if(v!==undefined)frames[h][k]=packPointCell(v)}}
 return {...d,pointNative:false,pointLocation:[...p],grid:{...g,west:g.west+x*g.step,south:g.south+y*g.step,nx:1,ny:1},frames};
}
function putPointRun(p,d){
 const key=pointKey(p),runs=pointModelCache.get(key)||[],same=x=>x.model===d.model&&x.run===d.run&&x.hours[1]===d.hours[1]&&!!x.pointNative===!!d.pointNative&&(d.model!=='IFS'||!d.pointNative||Math.abs(x.grid.step-d.grid.step)<1e-8);
 if(runs.some(x=>same(x)&&!newerSnapshot(d,x)))return false;
 const next=[d,...runs.filter(x=>!same(x)&&Date.parse(x.run)+x.hours.at(-1)*3600000>=Date.now()-DAY_MS)].slice(0,28);pointModelCache.set(key,next);while(pointModelCache.size>5)pointModelCache.delete(pointModelCache.keys().next().value);return true;
}
function restorePointWeather(p){
 if(!p||pointModelCache.has(pointKey(p)))return;
 try{const c=JSON.parse(localStorage.getItem(pointStoreKey)||'null');if(c?.key!==pointKey(p)||!Array.isArray(c.runs))return;
  for(const d of c.runs){if(!forecastPriority.includes(d.model)||pointKey(d.pointLocation)!==pointKey(p)||d.grid?.nx!==1||d.grid?.ny!==1||!Number.isFinite(Date.parse(d.run))||!Number.isFinite(Date.parse(d.generated))||Date.parse(d.run)>Date.now()||!Array.isArray(d.hours)||d.hours.length<2||!d.hours.every((h,i)=>h===i*d.hours[1])||d.hours[1]<=0||!d.hours.every(h=>pointCore.every(k=>typeof d.frames?.[h]?.[k]==='string'&&d.frames[h][k].length===4)))continue;putPointRun(p,d)}
 }catch{}
}
let savePointTimer=null,pointRefreshTimer=null;
// Coalesce independent background source completion callbacks into one UI render.
// User-driven navigation/day selection still renders immediately.
function refreshPointUI(){if(pointRefreshTimer!==null)return;pointRefreshTimer=setTimeout(()=>{pointRefreshTimer=null;if(document.hidden)return;if(activePage==='weather')renderWeather();else if(activePage==='warnings')renderLocalWarnings();else if(activePage==='expert')renderRealExpert()},450)}
function cachePointWeather(p){if(savePointTimer!==null||!p)return;savePointTimer=setTimeout(()=>{savePointTimer=null;if(pointKey(homeLocationPoint(location))!==pointKey(p))return;try{const runs=forecastPriority.flatMap(model=>locationRuns(model,p).filter(d=>Date.parse(d.run)+d.hours.at(-1)*3600000>=Date.now()-DAY_MS).filter((d,i,a)=>model!=='IFS'||!a.slice(0,i).some(x=>x.run===d.run&&x.hours.at(-1)>=d.hours.at(-1)&&x.grid.step<=d.grid.step&&!!x.pointNative===!!d.pointNative)).slice(0,4).map(d=>compactLocationRun(d,p)).filter(Boolean));if(runs.length)localStorage.setItem(pointStoreKey,JSON.stringify({key:pointKey(p),runs}));}catch{}},500)}
// Fast current-only point packets are isolated from full forecast runs.
const quickCurrentCache=new Map(),quickCurrentRequests=new Map(),quickCurrentChecks=new Map();
const quickStoreKey='wetterapp-live-point-v1';let quickRestoredPoint=null;
function quickRuns(model,p){const d=quickCurrentCache.get(model+'/'+pointKey(p));return d?[d]:[]}
function restoreQuickWeather(p){
 const key=pointKey(p);if(quickRestoredPoint===key)return;quickRestoredPoint=key;
 try{const saved=JSON.parse(localStorage.getItem(quickStoreKey)||'null');if(saved?.key!==pointKey(p)||!Array.isArray(saved.runs))return;
 for(const d of saved.runs){if(!['ICON-D2','ICON-EU'].includes(d.model)||!d.quick||!d.pointNative||pointKey(d.pointLocation)!==pointKey(p)||d.grid?.nx!==1||d.grid?.ny!==1||!Number.isFinite(Date.parse(d.run))||Date.parse(d.run)>Date.now()||!Array.isArray(d.hours)||d.hours.length<2||d.hours.length>13||!d.hours.every((h,i)=>h===i*d.hours[1]&&pointCore.every(k=>typeof d.frames?.[h]?.[k]==='string'&&d.frames[h][k].length===4)))continue;
 const key=d.model+'/'+pointKey(p);if(newerSnapshot(d,quickCurrentCache.get(key)))quickCurrentCache.set(key,d)}
 }catch{}
}
async function fetchQuickWeather(p,model,root){
 const key=model+'/'+pointKey(p);if(quickCurrentRequests.has(key))return quickCurrentRequests.get(key);
 if(Date.now()-(quickCurrentChecks.get(key)||0)<60000)return false;
 quickCurrentChecks.set(key,Date.now());
 const task=(async()=>{try{
  const m=validatePointManifest(await pointRead(root,'point-index.json'),model),cell=pointCell(m,p);
  if(!m.quick||m.hours.length>13||!cell||Date.parse(m.run)>Date.now()||Date.parse(m.run)+m.hours.at(-1)*3600000<Date.now()-3600000)return false;
  if(!newerSnapshot(m,quickCurrentCache.get(key)))return true;
  const packet=await pointRead(root,'point-'+cell.key+'.json.gz',true,m.generated),d=pointDataset(m,packet,p,cell);
  quickCurrentCache.set(key,d);while(quickCurrentCache.size>10)quickCurrentCache.delete(quickCurrentCache.keys().next().value);
  if(pointKey(homeLocationPoint(location))===pointKey(p)){try{localStorage.setItem(quickStoreKey,JSON.stringify({key:pointKey(p),runs:['ICON-D2','ICON-EU'].flatMap(m=>quickRuns(m,p))}))}catch{}refreshPointUI();refreshLiveHero()}
  return true;
 }catch{return false}})().finally(()=>quickCurrentRequests.delete(key));quickCurrentRequests.set(key,task);return task;
}
const pointReads=new Map();
async function pointRead(root,path,zip=false,version=''){
 const liveRoot=root.includes('/generated-live-ruc/')||root.includes('/mobile-live-data/'),url=root+path+'?v='+encodeURIComponent(version||Math.floor(Date.now()/(liveRoot?60000:120000)));if(pointReads.has(url))return pointReads.get(url);
 const task=(async()=>{try{const r=await fetch(url,{credentials:'omit',cache:version?'default':'no-cache',priority:root.includes('/quick/')||liveRoot?'high':'low',signal:AbortSignal.timeout(zip?20000:7000)});if(!r.ok)return null;if(!zip)return await r.json();const a=await r.arrayBuffer(),b=new Uint8Array(a);return b[0]===31&&b[1]===139?await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(a));}catch{return null}})().finally(()=>pointReads.delete(url));pointReads.set(url,task);return task;
}
async function fetchLocationTile(p,model,root){
 const key=pointKey(p)+'/'+root;if(pointWeatherRequests.has(key))return pointWeatherRequests.get(key);if(Date.now()-(pointWeatherChecks.get(key)||0)<120000)return false;
 pointWeatherChecks.set(key,Date.now());const task=(async()=>{
  try{let m=validatePointManifest(await pointRead(root,'point-index.json'),model);const file=root.endsWith('/generated-native-ifs-short-fallback/')?'ifs-short-fallback':root.endsWith('/generated-native-ifs-fallback/')?'ifs-fallback':null,fallback=!!file,shortFallback=file==='ifs-short-fallback';
   if(fallback&&(!ifsFallback(m)||m.sourceProduct!==file||!completeIFSFallbackHours(m.hours,false,shortFallback)||shortFallback&&!validIFSShortFallbackCycle(m)))return false;
   const cell=pointCell(m,p);if(!cell||Date.parse(m.run)>Date.now())return false;
   if(fallback&&pointRuns(model,p).some(d=>d.pointNative&&Math.abs(d.grid.step-.1)<1e-8&&Date.parse(d.run)>=Date.parse(m.run)&&Date.parse(d.run)+d.hours.at(-1)*3600000>=Date.parse(m.run)+m.hours.at(-1)*3600000))return true;
   if(pointRuns(model,p).some(d=>d.pointNative&&d.run===m.run&&d.generated===m.generated&&d.hours[1]===m.hours[1]&&(model!=='IFS'||Math.abs(d.grid.step-m.grid.step)<1e-8)))return true;
   const t=await pointRead(root,'point-'+cell.key+'.json.gz',true,m.generated),d=pointDataset(m,t,p,cell);
   if(putPointRun(p,d)&&pointKey(homeLocationPoint(location))===pointKey(p)){refreshPointUI();cachePointWeather(p)}return true;
  }catch{return false}
 })().then(ok=>{if(!ok)pointWeatherChecks.set(key,Date.now()-105000);return ok}).finally(()=>pointWeatherRequests.delete(key));pointWeatherRequests.set(key,task);return task;
}
let locationRefreshKey='',locationRefreshTime=0;
function fetchLocationForecast(p,force=false){
 if(!p)return;const key=pointKey(p);restorePointWeather(p);restoreQuickWeather(p);
 if(!force&&key===locationRefreshKey&&Date.now()-locationRefreshTime<60000)return;locationRefreshKey=key;locationRefreshTime=Date.now();
 if(nowcastPointKey&&nowcastPointKey!==key)setTimeout(()=>{if(pointKey(homeLocationPoint(location))===key)fetchRadarNowcast()},0);
 const base='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App/',hourly=model=>base+'generated-points-'+realModelFiles[model]+'/',regional=['ICON-D2','ICON-EU'];
 const same=()=>pointKey(homeLocationPoint(location))===key;
 const quick=Promise.allSettled(regional.map(model=>fetchQuickWeather(p,model,hourly(model)+'quick/')));
 // The full packets also start promptly if the new quick product is not
 // published yet. All subsequent downloads are background work.
 // Successful, changed packets already notify refreshPointUI. Failed or
 // unchanged requests must not rebuild the entire forecast and its DOM.
 Promise.race([quick,new Promise(resolve=>setTimeout(resolve,600))]).then(()=>{if(same())return Promise.allSettled(regional.map(model=>fetchLocationTile(p,model,hourly(model))))});
 setTimeout(()=>{if(same())Promise.allSettled(['IFS','GFS'].map(model=>fetchLocationTile(p,model,base+'generated-native-'+realModelFiles[model]+'/')).concat([fetchLocationTile(p,'IFS',base+'generated-native-ifs-short/').then(()=>same()?fetchLocationTile(p,'IFS',base+'generated-native-ifs-short-fallback/'):false),fetchLocationTile(p,'IFS',base+'generated-native-ifs-fallback/'),fetchLocationTile(p,'GFS',base+'generated-native-gfs-de/')]))},1800);
 setTimeout(()=>{if(same())Promise.allSettled(regional.flatMap(model=>[fetchLocationTile(p,model,hourly(model)+'anchor/'),fetchLocationTile(p,model,base+'generated-native-'+realModelFiles[model]+'/')]))},4000);
 setTimeout(()=>{if(same())Promise.allSettled(['AIFS','AIFS-ENS Control'].map(model=>fetchLocationTile(p,model,base+'generated-native-'+realModelFiles[model]+'/')))},6500);
}
function chooseLocationModel(t,p,preferFuture=false,models=forecastPriority){
 if(!p)return null;
 for(const model of models)for(const d of locationRuns(model,p)){
  const run=Date.parse(d.run),target=(t-run)/3600000,step=d.hours[1]-d.hours[0];
  if(target<0||target>d.hours.at(-1))continue;
  const hour=preferFuture?Math.ceil(target/step)*step:Math.round(target/step)*step;
  if(Number.isFinite(realPoint(d,p,'temp2',hour)))return {d,hour,time:run+hour*3600000,point:p};
 }
 return null;
}
function modelLocationFrames(p,now=Date.now(),includeToday=false){
 const frames=[],covered=[];
 const today=includeToday?localDay(now):null;
 for(const model of forecastPriority){
  const d=realModelCache.get(model);if(!d)continue;
  const rows=d.hours.map(hour=>({d,hour,time:Date.parse(d.run)+hour*3600000,point:p})).filter(x=>(x.time>=now||today&&localDay(x.time)===today)&&(model!=='ICON-D2'||x.time<=now+48*3600000)&&Number.isFinite(realPoint(d,p,'temp2',x.hour)));
  if(!rows.length)continue;
  frames.push(...rows.filter(x=>!covered.some(([start,end])=>x.time>=start&&x.time<=end)));
  covered.push([rows[0].time,rows.at(-1).time]);
 }
 return frames.sort((a,b)=>a.time-b.time);
}
function frameVal(f,id,interval=0){
 if(!f)return NaN;
 if(f.interpolated){
  // Only instantaneous continuous parameters may be interpolated in time.
  if(!['temp2','dew','wind','slp','cloud','snowdepth','visibility','rh2'].includes(id))return NaN;
  const a=frameVal(f.before,id,interval),b=frameVal(f.after,id,interval);return Number.isFinite(a)&&Number.isFinite(b)?a+(b-a)*f.fraction:NaN;
 }
 if(id==='rainrate'&&typeof nativeMassForFrame==='function'){const mass=nativeMassForFrame(f);if(mass)return mass[0];}
 if(['temp2','tmin','tmax'].includes(id)){const v=nativeTemperatureValue(f.d,f.point,f.hour,id);if(v!==null)return v;}
 return realPoint(f.d,f.point,id,f.hour,interval);
}
// The model-based forecast frame is separate from the current live analysis.
function currentGridFrame(point,now=Date.now(),models=forecastPriority){
 if(!point)return null;const fallback=[];
 for(const model of models){const runs=[...locationRuns(model,point),...quickRuns(model,point)],candidates=runs.flatMap(d=>{const run=Date.parse(d.run),hour=d.hours.filter(h=>run+h*3600000<=now).at(-1);return hour==null?[]:[{d,hour,time:run+hour*3600000,point}]});
  candidates.sort((a,b)=>b.time-a.time||Number(!!b.d.pointNative)-Number(!!a.d.pointNative)||Date.parse(b.d.run)-Date.parse(a.d.run)||Number(!!a.d.quick)-Number(!!b.d.quick)||a.d.hours[1]-b.d.hours[1]);
  const f=candidates.find(f=>now-f.time<=6*3600000&&now-Date.parse(f.d.run)<=modelAgeLimit(f.d.model)*3600000&&Number.isFinite(frameVal(f,'temp2')));
  if(f){if(now-f.time<=90*60000)return f;fallback.push(f)}
 }return fallback.sort((a,b)=>b.time-a.time)[0]||null;
}
// Independent, native triangular-cell surface analysis. Forecasts and
// weather-station packets never supply an "analysis" value for the location.
const liveAnalysisRoot='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App/generated-live-ruc/';
const mobileLiveAnalysisRoot='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/mobile-live-data/';
const liveAnalysisCache=new Map(),liveAnalysisRequests=new Map(),liveAnalysisChecks=new Map(),liveGustEvidence=new Map();
function pairedNativeGust(key,a){
 const g=liveGustEvidence.get(key);
 return a&&g&&g.run===a.run&&g.center?.length===2&&g.center.every((v,i)=>v===a.center?.[i])&&usableRucGust(g)?g:null;
}
function keepNativeGust(key,a){
 if(!usableRucGust(a))return false;
 const old=liveGustEvidence.get(key);
 if(old&&(old.run>a.run||old.run===a.run&&old.generated>=a.generated))return false;
 liveGustEvidence.delete(key);liveGustEvidence.set(key,a);
 while(liveGustEvidence.size>6)liveGustEvidence.delete(liveGustEvidence.keys().next().value);
 return true;
}
const liveContextOrigins=new WeakMap(),liveContextValues=new WeakMap(),liveContextTasks=new WeakMap();
const liveContextFallbackSamples=new Map(),liveContextFallbackTasks=new Map();
let liveContextOpenKey='',liveContextClickLoadingKey='';
const liveFogContextAttempts=new WeakSet();
const liveAge=90*60000;
const lastAnalysisAge=6*3600000;
const liveAnalysisStore='wetter-mobile-local-analysis-v1';
const localHeights=new Map(),localHeightRequests=new Map(),localHeightChecks=new Map();
const liveFields=['temp2','wind','gust','dew','rh2','winddir','slp','cloud'];
const liveCore=liveFields.filter(id=>id!=='gust');
function liveDistanceM(a,b){const rad=Math.PI/180,d=(b[1]-a[1])*rad,l=(b[0]-a[0])*rad,h=Math.sin(d/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(l/2)**2;return 12742000*Math.asin(Math.sqrt(Math.min(1,h)))}
function validLiveValue(id,v){return Number.isFinite(v)&&(id==='temp2'||id==='dew'?v>=-80&&v<=60:id==='rh2'||id==='cloud'?v>=0&&v<=100:id==='winddir'?v>=0&&v<=360:id==='slp'?v>=850&&v<=1100:v>=0&&v<=300)}
function validLocalHeight(h){return Number.isFinite(h)&&h>=-500&&h<=9000}
// Estimate the LOCAL horizontal temperature/elevation relationship using
// same-run native grid cells. Reject weak fits and extrapolation rather
// than hardcoding a standard lapse rate (inversions can reverse it).
function localTerrainFit(rows){
 if(rows.length<10)return null;const low=Math.min(...rows.map(r=>r.h)),high=Math.max(...rows.map(r=>r.h));if(high-low<300)return null;
 let w=0,h=0,t=0;for(const r of rows){const weight=1/(1+(r.d/2200)**2);w+=weight;h+=weight*r.h;t+=weight*r.t}h/=w;t/=w;
 let hh=0,ht=0,tt=0;for(const r of rows){const weight=1/(1+(r.d/2200)**2);hh+=weight*(r.h-h)**2;ht+=weight*(r.h-h)*(r.t-t);tt+=weight*(r.t-t)**2}
 const slope=ht/hh,r2=ht*ht/(hh*tt),error=Math.sqrt(Math.max(0,tt-ht*ht/hh)/w);
 return Number.isFinite(slope)&&Math.abs(slope)<=.012&&r2>=.45&&error<=1.5?{slope,low,high,error}:null;
}
function adjustedLocalTemperature(sample,height){
 const fit=sample?.terrainFit,h=sample?.modelElevation;if(!fit||!validLocalHeight(height)||!validLocalHeight(h)||!validLiveValue('temp2',sample.values?.temp2)||Math.abs(height-h)<120||Math.abs(height-h)>600||!validLocalHeight(fit.low)||!validLocalHeight(fit.high)||fit.high-fit.low<300||height<fit.low||height>fit.high||!Number.isFinite(fit.slope)||Math.abs(fit.slope)>.012||!Number.isFinite(fit.error)||fit.error<0||fit.error>1.5)return NaN;
 const corrected=sample.values.temp2+fit.slope*(height-h);return validLiveValue('temp2',corrected)?corrected:NaN;
}
async function fetchLocalHeight(point){
 if(!point||typeof loadDem!=='function')return;const key=pointKey(point),now=Date.now();if(localHeights.has(key)||localHeightRequests.has(key)||now-(localHeightChecks.get(key)||0)<300000)return;
 localHeightChecks.set(key,now);while(localHeightChecks.size>24)localHeightChecks.delete(localHeightChecks.keys().next().value);
 const task=(async()=>{try{const z=12,tx=tileX(point[0],z),ty=tileY(point[1],z),x=Math.floor(tx),y=Math.floor(ty),tileKey=z+'/'+x+'/'+y;
  const d=typeof demCache!=='undefined'&&demCache.get(tileKey)||await loadDem({key:tileKey});
  const ix=Math.min(d.w-1,Math.max(0,Math.floor((tx-x)*d.w))),iy=Math.min(d.h-1,Math.max(0,Math.floor((ty-y)*d.h))),h=d.v[iy*d.w+ix];if(!validLocalHeight(h))return;
  localHeights.set(key,h);while(localHeights.size>12)localHeights.delete(localHeights.keys().next().value);if(pointKey(homeLocationPoint(location))===key)refreshLiveHero();
 }catch{}})().finally(()=>localHeightRequests.delete(key));localHeightRequests.set(key,task);return task;
}
const liveTileKey=p=>Math.floor(p[0])+'_'+Math.floor(p[1]);
function validateLiveAnalysis(m,now,maxAge=liveAge){
 const run=Date.parse(m?.run),generated=Date.parse(m?.generated);
 if(m?.schema!==1||m.product!=='ruc-surface-analysis'||m.model!=='ICON-D2-RUC'||m.gridMapping!=='native-triangular-cells'||m.coordScale!==.00001||m.scale!==.1||m.tileStep!==1||m.missing!==-32768||!Number.isFinite(run)||!Number.isFinite(generated)||run>now||now-run>maxAge||generated<run||generated>now+60000||!Array.isArray(m.fields)||!liveCore.every(k=>m.fields.includes(k))||m.fields.some(k=>!liveFields.includes(k))||!Array.isArray(m.tiles)||m.tiles.length>3000||m.tiles.some(k=>!/^-?\d{1,3}_-?\d{1,3}$/.test(k)))return null;
 if(m.fields.includes('gust')&&(Date.parse(m.gust?.valid)!==run||![0,60].includes(m.gust?.intervalMinutes)||Date.parse(m.gust?.run)!==run-m.gust.intervalMinutes*60000))return null;
 return m;
}
function decodeLiveTile(m,t,point){
 const key=liveTileKey(point),n=t?.count;
 if(t?.schema!==1||t.run!==m.run||t.generated!==m.generated||t.key!==key||!Number.isInteger(n)||n<=0||n>20000||typeof t.lon!=='string'||typeof t.lat!=='string'||t.lon.length!==4*Math.ceil(n*4/3)||t.lat.length!==4*Math.ceil(n*4/3)||!m.fields.every(k=>typeof t.values?.[k]==='string'&&t.values[k].length===4*Math.ceil(n*2/3)))return null;
 let lon,lat;try{lon=atob(t.lon);lat=atob(t.lat)}catch{return null}
 if(lon.length!==n*4||lat.length!==n*4)return null;
 const read=(b,i)=>(b.charCodeAt(i*4)|b.charCodeAt(i*4+1)<<8|b.charCodeAt(i*4+2)<<16|b.charCodeAt(i*4+3)<<24)*m.coordScale;
 let nearest=-1,distance=Infinity,center=null;
 for(let i=0;i<n;i++){const p=[read(lon,i),read(lat,i)];if(Math.abs(p[0])>180||Math.abs(p[1])>90)continue;const d=liveDistanceM(point,p);if(d<distance){distance=d;nearest=i;center=p}}
 // Do not extrapolate across model boundaries or use a distant grid cell.
 if(nearest<0||distance>3500)return null;
 const values={};for(const id of m.fields){const v=packedCell(t.values[id],nearest);if(v!==undefined&&v!==m.missing&&validLiveValue(id,v*m.scale))values[id]=v*m.scale;}
 if(!liveCore.some(id=>Number.isFinite(values[id])))return null;
 let modelElevation=null,terrainFit=null;
 if(m.terrainScale===1&&typeof t.terrain==='string'&&t.terrain.length===4*Math.ceil(n*2/3)){
  const height=packedCell(t.terrain,nearest);if(validLocalHeight(height)){modelElevation=height;const rows=[];
   for(let i=0;i<n;i++){const p=[read(lon,i),read(lat,i)],d=liveDistanceM(point,p);if(d>7000)continue;const h=packedCell(t.terrain,i),v=packedCell(t.values.temp2,i);if(validLocalHeight(h)&&v!==m.missing&&validLiveValue('temp2',v*m.scale))rows.push({h,t:v*m.scale,d})}
   terrainFit=localTerrainFit(rows);
  }
 }
 const sample={run:Date.parse(m.run),generated:Date.parse(m.generated),center,distance,values,gust:m.gust||null,modelElevation,terrainFit};
 const descriptor=validLiveContextMeta(m.modelContext);
 if(descriptor)liveContextOrigins.set(sample,{descriptor,run:m.run,generated:m.generated,key,count:n,nearest});
 return sample;
}
function validLiveContextMeta(d){
 const references={ceiling:'mean-sea-level',visibility:'surface'};
 return d?.edition===1&&d.kind==='model-analysis'&&d.leadMinutes===0&&d.unit==='m'&&d.encoding==='float32-le'&&d.missing===-1&&d.tilePrefix==='context-'&&/^[a-f0-9]{32}$/.test(d.gridUuid)&&
  Array.isArray(d.fields)&&d.fields.length>0&&d.fields.length<=2&&new Set(d.fields).size===d.fields.length&&
  d.fields.every(k=>Object.hasOwn(references,k)&&d.verticalReference?.[k]===references[k])?d:null;
}
function decodeLiveContext(origin,t){
 const {descriptor:d,run,generated,key,count,nearest}=origin;
 if(t?.schema!==1||t.run!==run||t.generated!==generated||t.key!==key||t.count!==count||t.gridUuid!==d.gridUuid)return null;
 const fields=Object.keys(t.modelContext||{});
 if(fields.length!==d.fields.length||!d.fields.every(k=>fields.includes(k)
  &&typeof t.modelContext[k]==='string'&&t.modelContext[k].length===4*Math.ceil(count*4/3)))return null;
 const values={};
 for(const k of fields){
  const byte=nearest*4,offset=byte%3,base=Math.floor(byte/3)*4;
  let raw;try{raw=atob(t.modelContext[k].slice(base,base+8))}catch{return null}
  if(raw.length<offset+4)return null;
  const bytes=Uint8Array.from(raw.slice(offset,offset+4),c=>c.charCodeAt(0));
  const value=new DataView(bytes.buffer).getFloat32(0,true);
  if(Number.isFinite(value)&&value>=0)values[k]=value;
 }
 return values;
}
// CEILING is relative to mean sea level; convert only against the terrain
// of the exact native cell already selected for this analysis.
function liveCeilingAboveModelGround(ceiling,modelElevation){
 if(!Number.isFinite(ceiling)||ceiling<0||!validLocalHeight(modelElevation)||ceiling<modelElevation)return null;
 return ceiling-modelElevation;
}
function activeLiveContextSample(point,now){
 if(!point)return null;
 const key=pointKey(point),usable=s=>s&&s.run<=now&&now-s.run<=liveAge&&liveContextOrigins.get(s)?.root;
 const core=liveAnalysisCache.get(key),context=liveContextFallbackSamples.get(key);
 if(usable(context)&&(!usable(core)||context.run>core.run||context.run===core.run&&context.generated>core.generated))return context;
 return usable(core)?core:null;
}
// The main analysis keeps using the freshest compatible surface product.
// A second producer may have a newer surface snapshot without VIS/CEILING.
// Explicit detail requests can use their own independently dated model column.
async function findLiveContextSample(point,now){
 if(!point)return null;
 const key=pointKey(point),cached=activeLiveContextSample(point,now);
 if(cached)return cached;
 if(liveContextFallbackTasks.has(key))return liveContextFallbackTasks.get(key);
 const task=(async()=>{try{
  const root=mobileLiveAnalysisRoot;
  const m=validateLiveAnalysis(await pointRead(root,'index.json'),Date.now(),liveAge);
  const tile=liveTileKey(point);
  if(!m||!validLiveContextMeta(m.modelContext)||!m.tiles.includes(tile))return null;
  const packet=await pointRead(root,'tile-'+tile+'.json.gz',true,m.generated);
  const sample=decodeLiveTile(m,packet,point),origin=sample&&liveContextOrigins.get(sample);
  if(!origin||sample.run>Date.now()||Date.now()-sample.run>liveAge)return null;
  origin.root=root;
  liveContextFallbackSamples.delete(key);
  liveContextFallbackSamples.set(key,sample);
  while(liveContextFallbackSamples.size>6)liveContextFallbackSamples.delete(liveContextFallbackSamples.keys().next().value);
  return activeLiveContextSample(point,Date.now());
 }catch{return null}})().finally(()=>liveContextFallbackTasks.delete(key));
 liveContextFallbackTasks.set(key,task);return task;
}
async function requestLiveContext(point,now=Date.now()){
 const s=await findLiveContextSample(point,now);
 if(!s)return null;
 if(liveContextValues.has(s))return liveContextValues.get(s);
 if(liveContextTasks.has(s))return liveContextTasks.get(s);
 const origin=liveContextOrigins.get(s);
 const task=(async()=>{try{
  const sidecar=await pointRead(origin.root,'context-'+origin.key+'.json.gz',true,origin.generated);
  if(activeLiveContextSample(point,Date.now())!==s)return null;
  const values=decodeLiveContext(origin,sidecar);
  if(values)liveContextValues.set(s,values);
  return values;
 }catch{return null}finally{liveContextTasks.delete(s)}})();
 liveContextTasks.set(s,task);
 return task;
}
// One background request per active native sample, only where local analysis
// already identified a potential. A failed request never changes that analysis.
function prefetchLiveFogContext(point,now,radar){
 if(!point||radar?.rate>0||document.hidden||activePage!=='weather')return;
 const s=activeLiveContextSample(point,now)||liveAnalysisCache.get(pointKey(point));
 if(!s||now-s.run>60*60000||liveFogContextAttempts.has(s)||liveContextValues.has(s))return;
 const fog=globalThis.WeatherObservation?.fogAt?.(point,observationHeight(point),now);
 if(!rucFogEligible(fog,s,now,point))return;
 liveFogContextAttempts.add(s);
 requestLiveContext(point,now).then(values=>{
  if(values&&activePage==='weather'&&pointKey(homeLocationPoint(location))===pointKey(point))refreshLiveHero();
 });
}
function restoreLocalAnalysis(point,now){
 const key=pointKey(point);if(!point||liveAnalysisCache.has(key))return;
 try{const saved=JSON.parse(localStorage.getItem(liveAnalysisStore)),a=saved?.sample;if(saved?.key!==key||!a||!Number.isFinite(a.run)||a.run>now||now-a.run>lastAnalysisAge||!Number.isFinite(a.generated)||a.generated<a.run||a.generated>now+60000||!Array.isArray(a.center)||a.center.length!==2||!a.center.every(Number.isFinite)||liveDistanceM(point,a.center)>3500||!validLiveValue('temp2',a.values?.temp2)||Object.entries(a.values).some(([k,v])=>!liveFields.includes(k)||!validLiveValue(k,v)))return;
  if('gust' in a.values&&(Date.parse(a.gust?.valid)!==a.run||![0,60].includes(a.gust?.intervalMinutes)||Date.parse(a.gust?.run)!==a.run-a.gust.intervalMinutes*60000))return;
  liveAnalysisCache.set(key,a);while(liveAnalysisCache.size>6)liveAnalysisCache.delete(liveAnalysisCache.keys().next().value);
 }catch{}
}
async function fetchLiveAnalysis(point,force=false){
 if(!point)return;fetchLocalHeight(point);const key=pointKey(point),now=Date.now();if(liveAnalysisRequests.has(key))return liveAnalysisRequests.get(key);
 const cached=liveAnalysisCache.get(key),checkInterval=cached&&now-cached.run<=60*60000?120000:60000;
 if(!force&&now-(liveAnalysisChecks.get(key)||0)<checkInterval)return;liveAnalysisChecks.set(key,now);while(liveAnalysisChecks.size>16)liveAnalysisChecks.delete(liveAnalysisChecks.keys().next().value);
 const load=async root=>{try{
  const m=validateLiveAnalysis(await pointRead(root,'index.json'),Date.now(),lastAnalysisAge);if(!m)return;
  const tile=liveTileKey(point);if(!m.tiles.includes(tile))return;
  const previous=liveAnalysisCache.get(key),run=Date.parse(m.run);
  const canFillGust=previous?.run===run&&m.fields.includes('gust')&&!usableRucGust(previous)&&!pairedNativeGust(key,previous);
  if(previous&&(previous.run>run||previous.run===run&&previous.generated>=Date.parse(m.generated)&&!canFillGust))return;
  const t=await pointRead(root,'tile-'+tile+'.json.gz',true,m.generated),sample=decodeLiveTile(m,t,point);
  if(!sample)return;
  const gustChanged=keepNativeGust(key,sample);
  const latest=liveAnalysisCache.get(key);
  if(latest&&(latest.run>sample.run||latest.run===sample.run&&latest.generated>=sample.generated)){
   if(gustChanged&&!usableRucGust(latest)&&pairedNativeGust(key,latest)&&pointKey(homeLocationPoint(location))===key)refreshLiveHero();
   return;
  }
  const origin=liveContextOrigins.get(sample);if(origin)origin.root=root;
  liveAnalysisCache.set(key,sample);while(liveAnalysisCache.size>6)liveAnalysisCache.delete(liveAnalysisCache.keys().next().value);
  if(pointKey(homeLocationPoint(location))===key){try{localStorage.setItem(liveAnalysisStore,JSON.stringify({key,sample}))}catch{}refreshLiveHero()}
 }catch{}};
 const task=Promise.allSettled([load(mobileLiveAnalysisRoot),load(liveAnalysisRoot)]).finally(()=>liveAnalysisRequests.delete(key));liveAnalysisRequests.set(key,task);return task;
}
// DWD's +0 VMAX can contain a zero placeholder despite positive mean
// wind in the same model cell. Never present it as a valid gust or fill it
// from mean wind. A previous-run maximum has a different time reference.
function usableRucGust(a){
 return validLiveValue('gust',a.values.gust)&&!(a.gust?.intervalMinutes===0&&a.values.gust===0&&a.values.wind>=.5);
}
function lastLocalAnalysis(point,now,id='temp2'){
 const a=point&&liveAnalysisCache.get(pointKey(point));
 return a&&a.run<=now&&now-a.run>liveAge&&now-a.run<=lastAnalysisAge&&(id==='gust'?usableRucGust(a):validLiveValue(id,a.values[id]))?{value:a.values[id],time:a.run}:null;
}
// A regional model's explicitly published hour-zero initial state is an
// analysis fallback, but any positive forecast lead is forbidden here.
function liveInitialState(f,point,now){
 if(!point)return null;
 const candidates=[];
 const add=d=>{const time=Date.parse(d?.run),generated=Date.parse(d?.generated);if(!['ICON-D2','ICON-EU'].includes(d?.model)||!d.pointNative||pointKey(d.pointLocation)!==pointKey(point)||!d.hours?.includes(0)||!Number.isFinite(time)||time>now||now-time>liveAge||!Number.isFinite(generated)||generated<time||generated>now+60000)return;const row={d,hour:0,time,point};if(validLiveValue('temp2',frameVal(row,'temp2')))candidates.push(row)};
 if(f?.hour===0&&!f.interpolated)add(f.d);
 for(const model of ['ICON-D2','ICON-EU'])for(const d of [...locationRuns(model,point),...quickRuns(model,point)])add(d);
 return candidates.sort((a,b)=>b.time-a.time||Number(b.d.model==='ICON-D2')-Number(a.d.model==='ICON-D2')||Date.parse(b.d.generated)-Date.parse(a.d.generated))[0]||null;
}
// Use the published +0-hour RUC area analysis if a native location tile is
// missing. The area grid masks cells over 3.5 km from the original model grid.
// These are model analyses, never station measurements or future forecasts.
function liveAreaAnalysisFallback(id,point,now){
 if(!point||!['temp2','dew','rh2','wind','winddir'].includes(id)||typeof WeatherObservation==='undefined'||typeof WeatherObservation.mapField!=='function'||typeof WeatherObservation.sampleField!=='function')return null;
 const field=WeatherObservation.mapField(id,now);
 if(!field||field.kind!=='analysis'||field.stale||!Number.isFinite(field.time)||field.time>now||now-field.time>liveAge)return null;
 const value=WeatherObservation.sampleField(field,point);
 if(!validLiveValue(id,value))return null;
 return {value,kind:'analysis',time:field.time,cell:point,analysisId:'ICON-D2-RUC/area/'+field.time,source:'DWD ICON-D2-RUC · +0 h · 0,02° Flächenanalyse aus nativen Modellzellen (keine Messung)'};
}
function liveSample(id,f,point,now,initial=liveInitialState(f,point,now)){
 const a=point&&liveAnalysisCache.get(pointKey(point)),fresh=a&&a.run<=now&&now-a.run<=liveAge;
 const iv=initial&&id!=='gust'?(id==='rh2'?frameHumidity(initial):frameVal(initial,id)):NaN;
 const nativeValid=fresh&&(id==='gust'?usableRucGust(a):validLiveValue(id,a.values[id]));
 if(id==='gust'&&fresh&&!nativeValid){
  const g=pairedNativeGust(pointKey(point),a);
  if(g){const isInterval=g.gust.intervalMinutes===60;return {value:g.values.gust,kind:isInterval?'interval':'analysis',time:g.run,cell:g.center,analysisId:'ICON-D2-RUC/'+g.run,
    source:'ICON-D2-RUC · '+localTime(g.run,{hour:'2-digit',minute:'2-digit'})+' Uhr · 2,2-km-Originalzelle · '+(isInterval?'letzte Stunde (Modell)':'diagnostizierte Böe zur Analysezeit')};}
 }
 if(validLiveValue(id,iv)&&(!nativeValid||initial.time>a.run))return {value:iv,kind:'analysis',time:initial.time,cell:point,analysisId:initial.d.model+'/'+initial.d.run,source:initial.d.model+' · '+localTime(initial.time,{hour:'2-digit',minute:'2-digit'})+' Uhr · '+(initial.d.sourceGrid?.mapping==='nearest-cell-center'?'ICON-Dreiecksraster · Rasterabbildung':'Originalraster')+' · Anfangszustand (+0 h)'};
 if(nativeValid){
  const time=localTime(a.run,{hour:'2-digit',minute:'2-digit'}),source='ICON-D2-RUC · '+time+' Uhr · 2,2-km-Originalzelle';
  if(id==='temp2'){
   const height=localHeights.get(pointKey(point)),adjusted=adjustedLocalTemperature(a,height),terrain=validLocalHeight(height)&&validLocalHeight(a.modelElevation)?' · Ort '+Math.round(height)+' m / Modell '+Math.round(a.modelElevation)+' m':'';
   if(Number.isFinite(adjusted))return {value:adjusted,kind:'estimate',time:a.run,source:source+' · lokale Höhenkorrektur (Schätzung)'+terrain,cell:a.center,analysisId:'terrain/'+a.run};
   if(terrain)return {value:a.values[id],kind:'analysis',time:a.run,source:source+' · Analyse'+terrain+(Math.abs(height-a.modelElevation)>=120?' · Höhenabweichung, unkorrigiert':''),cell:a.center,analysisId:'ICON-D2-RUC/'+a.run};
  }
  // Initial diagnosed gust is a model estimate; the optional previous-run
  // maximum is explicitly a completed interval, not a live measurement.
  if(id==='gust')return {value:a.values[id],kind:a.gust?.intervalMinutes===0?'analysis':'interval',time:a.run,source:source+(a.gust?.intervalMinutes===0?' · diagnostizierte Böe zur Analysezeit':' · letzte Stunde (Modell)'),cell:a.center,analysisId:'ICON-D2-RUC/'+a.run};
  return {value:a.values[id],kind:'analysis',time:a.run,source:source+' · Analyse',cell:a.center,analysisId:'ICON-D2-RUC/'+a.run};
 }
 return liveAreaAnalysisFallback(id,point,now)||{value:NaN,kind:'missing',source:'Keine frische Ortsanalyse · Vorhersage separat'};
}
// A missing dewpoint may be diagnosed from a co-located temperature/RH
// analysis. Never combine different times or different source cells.
function derivedDewpoint(t,rh){
 if(!Number.isFinite(t)||!Number.isFinite(rh)||t< -60||t>60||rh<1||rh>100)return NaN;
 const gamma=Math.log(rh/100)+17.62*t/(243.12+t);
 const dew=243.12*gamma/(17.62-gamma);
 return Number.isFinite(dew)&&dew<=t+.2?dew:NaN;
}
function matchingLiveSamples(a,b){
 return !!a&&!!b&&['observation','analysis'].includes(a.kind)&&a.kind===b.kind&&Number.isFinite(a.time)&&a.time===b.time&&a.analysisId===b.analysisId&&a.cell?.[0]===b.cell?.[0]&&a.cell?.[1]===b.cell?.[1];
}
function liveLocalWeather(f,point,now){
 restoreLocalAnalysis(point,now);
 const initial=liveInitialState(f,point,now);
 const observed=typeof WeatherObservation!=='undefined'?WeatherObservation.current(point,observationHeight(point),now):null;
 const values=Object.fromEntries(liveFields.map(id=>[id,observed?.[id]||liveSample(id,f,point,now,initial)]));
 const cloud=resolveCurrentCloud(f,point,now,values.cloud,initial);
 if(cloud.sample)values.cloud=cloud.sample;
 if(!Number.isFinite(values.dew?.value)&&matchingLiveSamples(values.temp2,values.rh2)){
  const dew=derivedDewpoint(values.temp2.value,values.rh2.value);
  if(Number.isFinite(dew))values.dew={value:dew,kind:'estimate',time:values.temp2.time,cell:values.temp2.cell,analysisId:values.temp2.analysisId,source:'Taupunkt aus zeitgleicher Orts-Temperatur und relativer Feuchte berechnet (Magnus-Näherung, keine direkte Messung)'};
 }
 return values;
}
function observationHeight(point){return point?(localHeights.get(pointKey(point))??(typeof warningElevation==='function'?warningElevation(point):NaN)):NaN;}
function refreshObservations(force=false){if(typeof WeatherObservation==='undefined')return;return WeatherObservation.refresh(()=>{if(['weather','warnings'].includes(activePage))refreshPointUI();radarRevision++;scheduleMap()},force);}
let radarPhaseData=null,radarPhaseRequest=null;
function decodeRadarPhase(d){
 const g=d?.grid;if(d?.schema!==1||d.product!=='HymecNG'||!Number.isFinite(Date.parse(d.time))||!g||!Number.isInteger(g.nx)||!Number.isInteger(g.ny)||g.nx<2||g.ny<2||g.nx*g.ny>3000000||g.missing!==255||!Number.isFinite(g.west)||!Number.isFinite(g.south)||!(g.step>0)||typeof d.classes!=='string'||d.classes.length!==4*Math.ceil(g.nx*g.ny/3))throw Error('Invalid HymecNG grid');
 return d;
}
function radarPhaseAt(d,point,now=Date.now(),allowMissing=false){
 const time=Date.parse(d?.time);if(!point||!Number.isFinite(time)||time>now||now-time>20*60000)return null;
 const g=d.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);
 if(x<0||x>=g.nx||y<0||y>=g.ny)return null;
 const n=y*g.nx+x,offset=Math.floor(n/3)*4;
 try{const v=atob(d.classes.slice(offset,offset+4)).charCodeAt(n%3);return Number.isInteger(v)&&(v>=0&&v<=10||allowMissing&&v===255)?{code:v,time}:null}catch{return null}
}
// Ground reports are independent evidence of precipitation phase only.
// Never use their temperature, wind or other observations as the local grid.
const observedPhaseCache=new Map(),observedPhaseRequests=new Map(),observedPhaseChecks=new Map();
function decodeObservedPhase(packet,point,height,now){
 const rows=Array.isArray(packet?.weather)?packet.weather:[],sources=packet?.sources||[];
 const codes={snow:7,sleet:6,rain:3,hail:9,dry:0};
 const candidates=[];
 for(const w of rows){
  const time=Date.parse(w.timestamp),code=codes[w.condition],id=w.fallback_source_ids?.condition??w.source_id,s=sources.find(x=>x.id===id);
  if(!Number.isInteger(code)||!Number.isFinite(time)||time>now||now-time>60*60000||!s||!['current','historical'].includes(s.observation_type)||!Number.isFinite(s.lon)||!Number.isFinite(s.lat)||!Number.isFinite(s.height))continue;
  const distance=111200*Math.hypot(s.lat-point[1],(s.lon-point[0])*Math.cos(point[1]*Math.PI/180));
  if(distance>2000||!Number.isFinite(height)||Math.abs(height-s.height)>120)continue;
  candidates.push({code,time,distance,height:s.height,kind:'ground',source:'Bodenbeobachtung '+String(s.station_name||'Wetterstation').replace(/[<>&"']/g,'')+' · '+localTime(time,{hour:'2-digit',minute:'2-digit'})});
 }
 return candidates.sort((a,b)=>b.time-a.time||a.distance-b.distance)[0]||null;
}
function observedPhaseAt(point,radar,now){
 if(!point||!(radar?.rate>0))return null;
 const phase=observedPhaseCache.get(pointKey(point));
 return phase&&phase.code>=2&&phase.time<=now&&now-phase.time<=60*60000&&Math.abs(radar.time-phase.time)<=45*60000?phase:null;
}
// The observation and phase feeds publish independently. Reuse an actual
// matched, already available archive scan if the newest phase packet has
// not arrived or is out of sync. Do not extrapolate or promote a model.
function matchedLiveRadarPhase(point,radar,now){
 const matches=p=>p&&(!radar||Math.abs(radar.time-p.time)<=5*60000)&&!(radar?.rate>0&&p.code===0)&&!(radar?.rate===0&&p.code>=2);
 const livePhase=radarPhaseAt(radarPhaseData,point,now);
 // A valid, synchronized explicit unknown or dry phase is not overridden
 // by an older classification. Only truly missing/misaligned packets fall back.
 if(livePhase&&(!radar||Math.abs(radar.time-livePhase.time)<=5*60000))return matches(livePhase)?livePhase:null;
 if(radar?.rate>0&&typeof satelliteFrames!=='undefined'){
  const archived=satelliteFrames.atOrBefore('phase',radar.time,5*60000),p=archived&&radarPhaseAt(archived.value,point,now);
  if(matches(p)&&p.time<=radar.time&&p.code>=2)return {...p,source:'DWD HymecNG · '+localTime(p.time,{hour:'2-digit',minute:'2-digit'})+' · zeitlich passende Radararchiv-Beobachtung'};
 }
 return matches(livePhase)?livePhase:null;
}
function resolveLivePhase(point,radar,now){
 const valid=matchedLiveRadarPhase(point,radar,now);
 const ground=typeof WeatherObservation!=='undefined'?WeatherObservation.phaseAt(point,point?localHeights.get(pointKey(point)):NaN,now):null;
 if(ground&&(!radar?now-ground.time<=30*60000:Math.abs(radar.time-ground.time)<=30*60000&&(radar.rate>0||ground.time>=radar.time-10*60000)))return ground;
 if(valid&&valid.code>=2&&valid.code!==6)return valid;
 return observedPhaseAt(point,radar,now)||valid;
}
async function fetchObservedPhase(point,radar,now=Date.now()){
 if(!point||!(radar?.rate>0))return;
 const phase=matchedLiveRadarPhase(point,radar,now);
 if(phase&&phase.code>=2&&phase.code!==6&&Math.abs(radar.time-phase.time)<=5*60000)return;
 const key=pointKey(point),analysis=liveAnalysisCache.get(key),height=localHeights.get(key)??(analysis&&now-analysis.run<=liveAge?analysis.modelElevation:NaN);
 if(!Number.isFinite(height)||observedPhaseRequests.has(key)||now-(observedPhaseChecks.get(key)||0)<5*60000)return;
 observedPhaseChecks.set(key,now);while(observedPhaseChecks.size>24)observedPhaseChecks.delete(observedPhaseChecks.keys().next().value);
 const task=(async()=>{try{
  const params=new URLSearchParams({lat:String(point[1]),lon:String(point[0]),max_dist:'2000',date:new Date(now-65*60000).toISOString(),last_date:new Date(now).toISOString()});
  const r=await fetch('https://api.brightsky.dev/weather?'+params,{signal:AbortSignal.timeout(8500),credentials:'omit'});if(!r.ok)return;
  // Only the CORS-enabled observation endpoint is available to browser clients.
  // Forecast condition entries are explicitly rejected by the decoder.
  const p=decodeObservedPhase(await r.json(),point,height,Date.now());
  if(!p)return;
  observedPhaseCache.set(key,p);while(observedPhaseCache.size>12)observedPhaseCache.delete(observedPhaseCache.keys().next().value);
  if(activePage==='weather'&&pointKey(homeLocationPoint(location))===key){refreshPointUI();refreshLiveHero()}
 }catch{}})().finally(()=>observedPhaseRequests.delete(key));observedPhaseRequests.set(key,task);return task;
}
// Restore only timestamp-validated recent scans across reloads. The network
// refresh runs independently so a cached scan never blocks a newer one.
async function readRadarCache(name,decode,accept){
 if(typeof caches==='undefined')return;
 try{const c=await caches.open('wetter-live-radar-v1'),r=await c.match('/__radar-cache/'+name);if(r){const a=await r.arrayBuffer(),b=new Uint8Array(a),d=decode(b[0]===31&&b[1]===139?await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(a)));accept(d)}}catch{}
}
async function writeRadarCache(name,a){
 if(typeof caches==='undefined')return;
 try{const c=await caches.open('wetter-live-radar-v1');await c.put('/__radar-cache/'+name,new Response(a))}catch{}
}
function acceptRadarPhase(d){const t=Date.parse(d.time),now=Date.now();if(t>now||now-t>20*60000)return false;if(!radarPhaseData||t>Date.parse(radarPhaseData.time)){radarPhaseData=d;if(activePage==='weather'){refreshLiveHero();refreshPointUI()}refreshOwnRadarViews();return true}return false}
const mobileRadarRoot='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/mobile-radar-';
async function fetchRadarSnapshots(kind,legacyBranch,file,decode,accept,cacheKey){
 const suffix=file+'?t='+Math.floor(Date.now()/60000),urls=[mobileRadarRoot+kind+'/'+suffix,dataRoot.replace('/main/data/','/'+legacyBranch+'/')+suffix];
 for(const [i,url] of urls.entries())try{const r=await fetch(url,{signal:AbortSignal.timeout(i?12000:10000),cache:'default',credentials:'omit',priority:'high'});if(!r.ok)continue;
  const a=await r.arrayBuffer(),b=new Uint8Array(a),d=decode(b[0]===31&&b[1]===139?await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(a)));
  if(!ownRadarFresh(d,20))continue;if(accept(d))writeRadarCache(cacheKey,a);return;
 }catch{}
}
let radarPhaseCheck=0;
async function fetchRadarPhase(){
 if(radarPhaseRequest)return radarPhaseRequest;
 if(Date.now()-radarPhaseCheck<60000)return;radarPhaseCheck=Date.now();
 if(!radarPhaseData)readRadarCache('phase',decodeRadarPhase,acceptRadarPhase);
 radarPhaseRequest=fetchRadarSnapshots('phase','radar-phase-data','radar-phase.json.gz',decodeRadarPhase,acceptRadarPhase,'phase').finally(()=>radarPhaseRequest=null);return radarPhaseRequest;
}
let radarPointData=null,radarPointRequest=null;
function decodeRadarPoints(d){
 const g=d?.grid;if(d?.schema!==1||d.product!=='RY'||d.intervalMinutes!==5||!Number.isFinite(Date.parse(d.time))||!g||!Number.isInteger(g.nx)||!Number.isInteger(g.ny)||g.nx<2||g.ny<2||g.nx*g.ny>3000000||g.scale!==.01||g.missing!==-32768||!Number.isFinite(g.west)||!Number.isFinite(g.south)||!(g.step>0))throw Error('Invalid radar point grid');
 if(typeof d.amount!=='string'||d.amount.length!==4*Math.ceil(g.nx*g.ny*2/3))throw Error('Invalid radar data length');return d;
}
function radarGridAt(d,point,now=Date.now()){
 if(!point||!d||Date.parse(d.time)>now||now-Date.parse(d.time)>20*60000)return null;
 const g=d.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);if(x<0||x>=g.nx||y<0||y>=g.ny)return null;
 const v=packedCell(d.amount,y*g.nx+x);if(!Number.isFinite(v)||v===g.missing||v<0)return null;
 const amount=v*g.scale;return {amount,rate:amount*60/d.intervalMinutes,time:Date.parse(d.time),source:d.source||'DWD RY'};
}
function acceptRadarPoints(d){const t=Date.parse(d.time),now=Date.now();if(t>now||now-t>20*60000)return false;if(!radarPointData||t>Date.parse(radarPointData.time)||t===Date.parse(radarPointData.time)&&d.product==='RY'&&radarPointData.product!=='RY'){radarPointData=d;if(activePage==='weather'){refreshLiveHero();refreshPointUI()}refreshOwnRadarViews();return true}return false}
let radarPointCheck=0;
async function fetchRadarPoints(){
 if(radarPointRequest)return radarPointRequest;
 if(Date.now()-radarPointCheck<60000)return;radarPointCheck=Date.now();
 if(!radarPointData)readRadarCache('rate',decodeRadarPoints,acceptRadarPoints);
 if(!ownRadarFresh(radarPointData,12))setTimeout(()=>{if(!ownRadarFresh(radarPointData,12))fetchBrightRadar()},750);
 radarPointRequest=fetchRadarSnapshots('ry','radar-observation-data','radar-points.json.gz',decodeRadarPoints,acceptRadarPoints,'rate');try{await radarPointRequest}finally{radarPointRequest=null}
}
// Quantitative RV forecasts: each value is a separate five-minute amount,
// not a cumulative total or a radar image colour. Missing is not zero.
let radarNowcastData=null,radarNowcastRequest=null,nowcastWorker=null,nowcastMessageId=0,nowcastPointKey='';
const nowcastMessages=new Map(),nowcastMapFrames=new Map(),nowcastFramePending=new Map(),nowcastFrameFailures=new Map();
let satelliteRvRun=null,satelliteRvHorizonRequest=null,satelliteRvHorizonChecked=-Infinity;
function noteSatelliteRvRun(run,now=Date.now()){
 if(!Number.isFinite(run)||run%300000!==0||run>now||now-run>25*60000||Number.isFinite(satelliteRvRun)&&run<=satelliteRvRun)return false;
 satelliteRvRun=run;return true;
}
function satelliteRvFrameReference(frame,now=Date.now()){
 const match=/^fc\/(\d+)\/(\d+)(?:\/|$)/.exec(frame?.key||'');if(!match||!frame.forecast)return null;
 const run=Number(match[1]),lead=Number(match[2]);
 return Number.isFinite(run)&&run%300000===0&&run<=now&&now-run<=25*60000&&lead>=5&&lead<=120&&lead%5===0&&frame.time===run+lead*60000?{run,lead}:null;
}
function refreshSatelliteRvHorizon(){
 if(satelliteRvHorizonRequest)return satelliteRvHorizonRequest;
 const now=Date.now();if(now-satelliteRvHorizonChecked<30000)return;
 satelliteRvHorizonChecked=now;
 satelliteRvHorizonRequest=workerNowcast('horizon',{}).then(d=>{
  if(d?.leadMinutes===120&&noteSatelliteRvRun(Date.parse(d.time)))scheduleMap();
 }).finally(()=>{satelliteRvHorizonRequest=null});return satelliteRvHorizonRequest;
}
let lastNowcastPointCheck=0;
function workerNowcast(type,details){
 if(typeof Worker!=='function')return Promise.resolve(null);
 try{
  if(!nowcastWorker){
   nowcastWorker=new Worker('assets/nowcast-worker.js?v=989e6de669b7ee8a');
   nowcastWorker.onmessage=({data})=>{const entry=nowcastMessages.get(data.id);if(entry){nowcastMessages.delete(data.id);clearTimeout(entry.timer);if(entry.type==='frame'){const rv=satelliteRvFrameReference(data.result);if(rv)noteSatelliteRvRun(rv.run)}else if(entry.type==='point'&&data.result&&Object.keys(data.result.frames||{}).length===24)noteSatelliteRvRun(Date.parse(data.result.time));entry.resolve(data.result)}};
   nowcastWorker.onerror=()=>{nowcastWorker?.terminate();nowcastWorker=null;for(const e of nowcastMessages.values()){clearTimeout(e.timer);e.resolve(null)}nowcastMessages.clear()};
  }
  const id=++nowcastMessageId,now=Date.now(),urls=[mobileRadarRoot+'rv/radar-nowcast.json.gz?t='+Math.floor(now/300000),dataRoot.replace('/main/data/','/radar-nowcast-data/')+'radar-nowcast.json.gz?t='+Math.floor(now/300000),new URL('data/radar-nowcast.json.gz',document.baseURI).href];
  return new Promise(resolve=>{const timer=setTimeout(()=>{nowcastMessages.delete(id);resolve(null)},65000);nowcastMessages.set(id,{resolve,timer,type});try{nowcastWorker.postMessage({id,type,now,urls,frameRoot:mobileRadarRoot+'rv-frames/',...details})}catch{clearTimeout(timer);nowcastMessages.delete(id);resolve(null)}});
 }catch{return Promise.resolve(null)}
}
function decodeRadarNowcast(d){
 const g=d?.grid;if(d?.schema!==1||d.product!=='RV'||d.intervalMinutes!==5||!Number.isFinite(Date.parse(d.time))||!g||!Number.isInteger(g.nx)||!Number.isInteger(g.ny)||g.nx<2||g.ny<2||g.nx*g.ny>3000000||g.scale!==.01||g.missing!==-32768||!Number.isFinite(g.west)||!Number.isFinite(g.south)||!(g.step>0))throw Error('Invalid RV grid');
 const len=4*Math.ceil(g.nx*g.ny*2/3);for(let h=5;h<=120;h+=5)if(typeof d.frames?.[h]!=='string'||d.frames[h].length!==len)throw Error('Incomplete RV forecast');return d;
}
function radarForecastRows(d,point,now,includeRecent=false){
 const base=Date.parse(d?.time);if(!point||!Number.isFinite(base)||base>now||now-base>25*60000)return [];
 const g=d.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);if(x<0||x>=g.nx||y<0||y>=g.ny)return [];
 const rows=[];for(let lead=5;lead<=120;lead+=5){const end=base+lead*60000,start=end-300000,v=packedCell(d.frames[lead],y*g.nx+x);if((end>now||includeRecent&&end>now-15*60000)&&Number.isFinite(v)&&v>=0)rows.push({start,end,amount:v*g.scale,source:'DWD RV',...(includeRecent?{issued:base}:{})});}return rows;
}
// Selected-location rolling-hour diagnostic from the existing RV point tiles.
const rollingRadarCache=new Map(),rollingRadarChecked=new Map();let rollingRadarPending=null;
const rollingRadarKey=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=3.995&&p[0]<=17.005&&p[1]>=45.995&&p[1]<=56.005?Math.round((p[0]-4)/.01)+'/'+Math.round((p[1]-46)/.01):'';
function rollingRadarPacketMatches(d,p,now){
 const g=d?.grid,base=Date.parse(d?.time),q=d?.rollingHourDiagnostic;
 return !!(q&&q.time===d.time&&q.waterEquivalent===true&&q.phaseConfirmed===false&&g?.nx===1&&g.ny===1&&g.step===.01&&p&&Math.round((p[0]-g.west)/g.step)===0&&Math.round((p[1]-g.south)/g.step)===0&&base<=now&&now-base<=25*60000);
}
function rollingRadarPacketAt(p,now){
 const k=rollingRadarKey(p);if(!k)return null;
 const ds=[radarNowcastData,rollingRadarCache.get(k)].filter(d=>rollingRadarPacketMatches(d,p,now));
 return ds.sort((a,b)=>Date.parse(b.time)-Date.parse(a.time))[0]||null;
}
function rollingRadarForecastAt(p,now=Date.now()){
 const d=rollingRadarPacketAt(p,now);if(!d)return null;
 const base=Date.parse(d.time),q=d.rollingHourDiagnostic,cut=Math.floor((now-base)/300000),v=q.maxima?.[cut];
 if(!Number.isInteger(cut)||cut<0||cut>5||!v||!Number.isInteger(v.maxHundredthsMm)||v.maxHundredthsMm<0||!Number.isInteger(v.endLead)||v.endLead<=cut*5||v.endLead>120)return null;
 const mask=q.completeWindows&~((1<<cut)-1),complete=Array.from({length:24},(_,j)=>Boolean(mask&(1<<j))).filter(Boolean).length;
 if(!complete)return null;
 const end=base+v.endLead*60000,start=end-3600000;if(end<=now)return null;
 return {amountMm:v.maxHundredthsMm/100,start,end,base,complete,total:24-cut,observationMinutes:Math.max(0,60-v.endLead),waterEquivalent:true,phaseConfirmed:false};
}
async function requestRollingRadarForecast(p){
 const now=Date.now(),key=rollingRadarKey(p);if(!key||document.hidden||rollingRadarPending)return false;
 const have=rollingRadarPacketAt(p,now);if(have&&now-Date.parse(have.time)<7*60000)return false;
 if(now-(rollingRadarChecked.get(key)||0)<60000)return false;
 rollingRadarChecked.delete(key);rollingRadarChecked.set(key,now);while(rollingRadarChecked.size>8)rollingRadarChecked.delete(rollingRadarChecked.keys().next().value);
 const task=workerNowcast('diagnostic',{point:p.slice()});rollingRadarPending=task;
 try{
  const d=await task;if(!rollingRadarPacketMatches(d,p,Date.now())||have&&Date.parse(d.time)<=Date.parse(have.time))return false;
  rollingRadarCache.delete(key);rollingRadarCache.set(key,d);while(rollingRadarCache.size>4)rollingRadarCache.delete(rollingRadarCache.keys().next().value);return true;
 }finally{if(rollingRadarPending===task)rollingRadarPending=null;}
}
globalThis.WeatherRadarNowcast={rollingHourAt:rollingRadarForecastAt,requestRollingHour:requestRollingRadarForecast};
async function fetchRadarNowcast(){
 if(radarNowcastRequest)return radarNowcastRequest;
 const point=homeLocationPoint(location);if(!point)return;
 const key=pointKey(point);
 if(key===nowcastPointKey&&Date.now()-lastNowcastPointCheck<30000)return;
 nowcastPointKey=key;lastNowcastPointCheck=Date.now();
 radarNowcastRequest=workerNowcast('point',{point}).then(d=>{
  if(pointKey(homeLocationPoint(location))!==key)return;
  if(d&&(!radarNowcastData||Date.parse(d.time)>Date.parse(radarNowcastData.time)||d.grid.west!==radarNowcastData.grid.west||d.grid.south!==radarNowcastData.grid.south)){
   radarNowcastData=d;refreshPointUI();refreshOwnRadarViews()
  }
 }).finally(()=>{radarNowcastRequest=null;if(pointKey(homeLocationPoint(location))!==key)fetchRadarNowcast()});
 return radarNowcastRequest;
}
function radarFrameInputVersion(){
 return [typeof radarPointData!=='undefined'&&radarPointData?.time,typeof radarPointData!=='undefined'&&radarPointData?.product,typeof radarPhaseData!=='undefined'&&radarPhaseData?.time,typeof radarNowcastData!=='undefined'&&radarNowcastData?.time,typeof satelliteRvRun!=='undefined'&&satelliteRvRun,typeof operaRadarData!=='undefined'&&operaRadarData?.time,typeof swissRadarData!=='undefined'&&swissRadarData?.time].join('/');
}
function fetchNowcastMapFrame(date){
 const time=date.getTime();if(!Number.isFinite(time)||time>Date.now()+120*60000)return;
 const anchor=typeof typedRadarAnchor!=='undefined'&&Number.isFinite(typedRadarAnchor)?typedRadarAnchor:radarBaseTime();
 if(time<=anchor&&liveLayer!=='satellite'){if(typeof satelliteFrames!=='undefined'&&(satelliteFrames.file('radar',time)||satelliteFrames.pending?.('radar',time)))return;fetchBrightRadarFrame(date,false);return;}
 if(nowcastFramePending.has(time))return nowcastFramePending.get(time);
 if(nowcastFramePending.size>=3)return;
 const version=radarFrameInputVersion(),last=nowcastFrameFailures.get(time);
 if(last?.version===version&&Date.now()-last.time<30000)return;
 const forecastOnly=liveLayer==='satellite'?liveMinute>0||time>Date.now():time>anchor;
 const task=workerNowcast('frame',{time}).then(d=>{
  if(d){nowcastFrameFailures.delete(time);nowcastMapFrames.set(time,d);while(nowcastMapFrames.size>4)nowcastMapFrames.delete(nowcastMapFrames.keys().next().value);refreshOwnRadarViews()}
  else {
   // A missing frame is redrawn immediately; don't let that redraw spin the worker.
   nowcastFrameFailures.delete(time);nowcastFrameFailures.set(time,{time:Date.now(),version});
   while(nowcastFrameFailures.size>60)nowcastFrameFailures.delete(nowcastFrameFailures.keys().next().value);
   fetchBrightRadarFrame(date,forecastOnly);
  }
 }).finally(()=>{nowcastFramePending.delete(time);scheduleMap()});nowcastFramePending.set(time,task);return task;
}
function parameterAt(id,point,time,preferred,interval=0){
 const frames=[preferred,...forecastPriority.map(model=>chooseLocationModel(time,point,false,[model]))].filter(Boolean);
 for(const frame of frames){const value=frameVal(frame,id,interval);if(Number.isFinite(value))return {frame,value}}
 return {frame:null,value:NaN};
}
// Native point profiles are sampled from the original map payload at the
// selected coordinate. Keep just one Int16 per field, never dozens of full grids.
let pointProfile=null,pointProfileTask=null,pointProfileCheck=0,pointProfileKey='';
const profileLevels=[1000,975,950,925,900,850,800,700,600,500,400,300,250,200,150,100];
// A pressure field can have a numerical value even below the model surface.
// Require pressure and height evidence from the very same model column.
function profileLevelUsable(read,p){
 const ps=read('ps'),ground=read('orog'),height=read('z'+p)*10;
 return ps>400&&ps<1100&&p<ps&&Number.isFinite(ground)&&Number.isFinite(height)&&height>ground+10;
}
const localPressureDepends={tt:[850,500],ki:[850,700,500],thetae:[850],lapse:[850,500],lapse7:[700,500],s850500:[850,500],jet:[300],synoptic:[500],syn850:[850],syn500:[500]};
function localProfileValue(frame,id,interval=0){
 if(id==='nearGroundContrast')return NaN;
 const pressure=/^(?:t|rh|q|z|u|v|windp|winddirp)(\d+)$/.exec(id);
 const level=pressure&&Number(pressure[1]);
 const required=profileLevels.includes(level)?[level]:Object.hasOwn(localPressureDepends,id)?localPressureDepends[id]:null;
 if(required&&!required.every(p=>profileLevelUsable(k=>frameVal(frame,k),p)))return NaN;
 return frameVal(frame,id,interval);
}
// A short, model-relative layer diagnostic. No terrain correction or warning
// input: a model column can have the wrong near-surface stratification.
function nearGroundTemperatureContrast(read){
 const ground=read('orog'),ps=read('ps'),surface=read('temp2'),target=200;
 if(!Number.isFinite(ground)||!(ps>400&&ps<1100)||!Number.isFinite(surface))return NaN;
 let z0=2,t0=surface;
 for(const p of profileLevels){
  if(p>=ps)continue;
  const z=read('z'+p)*10-ground,t=read('t'+p);
  // Do not skip a missing overground level and then bridge its gap.
  if(!Number.isFinite(z)||!Number.isFinite(t)||z<=z0||z-z0>300)return NaN;
  if(z<=10)continue; // same terrain clearance as the other profile diagnostics
  if(z>=target)return t0+(t-t0)*(target-z0)/(z-z0)-surface;
  z0=z;t0=t;
 }
 return NaN;
}
const profileFields=new Set(['s01','s03','s06','srh01','srh03','stormrel','lcl','lfc','el','cape','cin','li','thetae','lapse','lapse7','freezing','ehi03']);
// Derive point diagnostics from ONE model, initialization, cell and time.
// Height interpolation is vertical only; never interpolate model times.
function calculateExpertProfile(read){
 const out={},t=read('temp2'),td=read('dew'),speed=read('wind')/3.6,dir=read('winddir')*Math.PI/180;
 const ground=read('orog'),ps=read('ps');
 const levels=profileLevels.filter(p=>profileLevelUsable(read,p)).map(p=>({p,z:read('z'+p)*10,t:read('t'+p),rh:read('rh'+p),u:read('u'+p),v:read('v'+p)}));
 const pressureValue=(id,p)=>levels.find(l=>l.p===p)?.[id]??NaN;
 const e=(t,rh=100)=>rh/100*6.112*Math.exp(17.67*t/(t+243.5));
 const mixing=(p,t,rh)=>{const v=e(t,rh);return v>=0&&v<p ? .622*v/(p-v) : NaN};
 const theta=(p,t,rh)=>{const v=e(t,rh),r=mixing(p,t,rh),a=Math.log(v/6.112),d=243.5*a/(17.67-a)+273.15,k=t+273.15,tl=1/(1/(d-56)+Math.log(k/d)/800)+56;return rh>0&&rh<=100?(k*(1000/(p-v))**(2/7)*(k/tl)**(.28*r))*Math.exp((3036/tl-1.78)*r*(1+.448*r)):NaN};
 out.thetae=theta(850,pressureValue('t',850),pressureValue('rh',850));
 for(const [p,id] of [[850,'lapse'],[700,'lapse7']]){const dz=(pressureValue('z',500)-pressureValue('z',p))/1000;out[id]=dz>0?(pressureValue('t',p)-pressureValue('t',500))/dz:NaN}
 if(Number.isFinite(t)&&Number.isFinite(td)&&td<=t+.3)out.lcl=125*Math.max(0,t-td);
 if(!Number.isFinite(ground))return out;
 const above=levels.map(l=>({...l,z:l.z-ground})).sort((a,b)=>a.z-b.z);
 const u0=Number.isFinite(read('u10'))?read('u10'):-speed*Math.sin(dir),v0=Number.isFinite(read('v10'))?read('v10'):-speed*Math.cos(dir);
 const winds=[{z:0,u:u0,v:v0},...above.filter(l=>Number.isFinite(l.u)&&Number.isFinite(l.v))];
 const at=(rows,z,key)=>{const hi=rows.findIndex(r=>r.z>=z);if(hi<0)return NaN;if(rows[hi].z===z)return rows[hi][key];if(!hi)return NaN;const a=rows[hi-1],b=rows[hi];return a[key]+(b[key]-a[key])*(z-a.z)/(b.z-a.z)};
 const vector=z=>[at(winds,z,'u'),at(winds,z,'v')];
 for(const [id,z] of [['s01',1000],['s03',3000],['s06',6000]]){const [u,v]=vector(z);out[id]=Math.hypot(u-u0,v-v0)}
 const meanWind=(a,b)=>{const zs=[a,...winds.filter(r=>r.z>a&&r.z<b).map(r=>r.z),b];return ['u','v'].map(k=>zs.slice(1).reduce((s,z,i)=>s+(at(winds,z,k)+at(winds,zs[i],k))*.5*(z-zs[i]),0)/(b-a))};
 const low=meanWind(0,500),high=meanWind(5500,6000),mean=meanWind(0,6000),du=high[0]-low[0],dv=high[1]-low[1],mag=Math.hypot(du,dv);
 if(mag>.1&&[...mean,du,dv].every(Number.isFinite)){
  const cu=mean[0]+7.5*dv/mag,cv=mean[1]-7.5*du/mag;
  const srh=depth=>{const zs=[0,...winds.filter(r=>r.z>0&&r.z<depth).map(r=>r.z),depth];return zs.slice(1).reduce((sum,z,i)=>{const [a,b]=vector(zs[i]),[c,d]=vector(z);return sum+(c-cu)*(b-cv)-(a-cu)*(d-cv)},0)};
  out.srh01=srh(1000);out.srh03=srh(3000);const m=meanWind(0,1000);out.stormrel=Math.hypot(m[0]-cu,m[1]-cv);
  const ml=read('mlcape');if(Number.isFinite(ml)&&ml>=0)out.ehi03=ml*out.srh03/160000;
 }
 // Surface-parcel ascent on the model pressure levels (Bolton LCL and
 // pseudoadiabatic ascent). Results are profile approximations, not native indices.
 if(!(ps>400&&ps<1100)||!Number.isFinite(t)||!Number.isFinite(td)||td>t+.3)return out;
 const env=[{z:0,p:ps,t,rh:Math.max(0,Math.min(100,100*e(td)/e(t)))},...above.filter(l=>l.p<ps&&Number.isFinite(l.t)&&l.rh>=0&&l.rh<=100)];
 if(env.length<4||env.some((l,i)=>i&&l.p>=env[i-1].p))return out;
 const tk=t+273.15,tdk=Math.min(td,t)+273.15,tl=1/(1/(tdk-56)+Math.log(tk/tdk)/800)+56,pl=ps*(tl/tk)**(1004/287.05);
 const altitude=p=>{const i=env.findIndex(l=>l.p<=p);if(i===0)return 0;if(i<0)return NaN;const a=env[i-1],b=env[i];return a.z+(b.z-a.z)*Math.log(p/a.p)/Math.log(b.p/a.p)};
 const zl=altitude(pl);if(Number.isFinite(zl))out.lcl=zl;
 for(let i=1;i<env.length;i++){const a=env[i-1],b=env[i];if(a.t>=0&&b.t<0){out.freezing=ground+a.z+(b.z-a.z)*a.t/(a.t-b.t);break}}
 if(!Number.isFinite(zl))return out;
 const parcel=p=>{if(p>=pl)return tk*(p/ps)**(287.05/1004);let T=tl,lp=Math.log(pl),target=Math.log(p);while(lp-target>1e-8){const dl=-Math.min(.015,lp-target),r=mixing(Math.exp(lp+dl/2),T-273.15,100);if(!Number.isFinite(r))return NaN;T+=dl*(287.05*T+2.5e6*r)/(1004+(2.5e6)**2*r*.622/(287.05*T*T));lp+=dl}return T};
 const r0=mixing(ps,td,100),buoy=({p,t,rh})=>{const pt=parcel(p),rp=p>=pl?r0:mixing(p,pt-273.15,100),re=mixing(p,t,rh),tv=(t+273.15)*(1+re/.622)/(1+re),pv=pt*(1+rp/.622)/(1+rp);return 9.80665*(pv-tv)/tv};
 const l500=env.find(l=>l.p===500);if(l500)out.li=l500.t+273.15-parcel(500);
 const nodes=env.map(l=>({...l,b:buoy(l)}));if(nodes.some(l=>!Number.isFinite(l.b)))return out;
 // Insert the LCL explicitly to avoid starting free convection below it.
 if(zl>0&&!nodes.some(l=>Math.abs(l.z-zl)<1e-6)){const eAt={z:zl,p:pl,t:at(env,zl,'t'),rh:at(env,zl,'rh')};nodes.push({...eAt,b:buoy(eAt)});nodes.sort((a,b)=>a.z-b.z)}
 let lfc=NaN,el=NaN,cape=0,cin=0;
 for(let i=1;i<nodes.length;i++){const a=nodes[i-1],b=nodes[i];if(b.z<=zl){cin+=Math.min(0,(a.b+b.b)*.5)*(b.z-a.z);continue}const cross=a.b*b.b<0?a.z+(b.z-a.z)*(-a.b)/(b.b-a.b):NaN;
  if(!Number.isFinite(lfc)&&(a.b>0||b.b>0))lfc=Math.max(zl,a.b>0?a.z:Number.isFinite(cross)?cross:b.z);
  if(Number.isFinite(lfc)){if(a.b>0&&b.b<0)el=Number.isFinite(cross)?cross:b.z;if(b.b>0)el=NaN;cape+=a.b>=0&&b.b>=0?(a.b+b.b)*.5*(b.z-a.z):Number.isFinite(cross)?(a.b>0?a.b*(cross-a.z):b.b*(b.z-cross))*.5:0;}else cin+=Math.min(0,(a.b+b.b)*.5)*(b.z-a.z);
 }
 if(Number.isFinite(lfc))out.lfc=lfc;if(Number.isFinite(el))out.el=el;
 if(env.at(-1).p<=200){if(Number.isFinite(el)){out.cape=Math.max(0,cape);out.cin=Math.min(0,cin)}else if(!Number.isFinite(lfc)){out.lfcAbsent=true;out.elAbsent=true;out.cape=0;}}
 return out;
}
const profileCache=new WeakMap();
function derivedExpertSample(frame,id){
 if(!frame||!profileFields.has(id)||frame.interpolated)return null;
 let cache=profileCache.get(frame.d);if(!cache){cache=new Map();profileCache.set(frame.d,cache)}const key=frame.hour+'/'+pointKey(frame.point);if(!cache.has(key)){cache.set(key,calculateExpertProfile(k=>frameVal(frame,k)));if(cache.size>40)cache.delete(cache.keys().next().value)}const result=cache.get(key);return {value:result[id]??NaN,absent:!!result[id+'Absent']};
}
function derivedSurfaceSample(f,id){
 if(!['snowdepth','snowWater','snowDensity','rh2','wind100','snowline'].includes(id))return NaN;
 const get=k=>frameVal(f,k),depth=get('snowdepth'),water=get('snowWater'),density=get('snowDensity');
 if(id==='snowdepth')return water===0?0:water>=0&&density>0?100*water/density:NaN;
 if(id==='snowWater')return depth===0?0:depth>0&&density>0?depth*density/100:NaN;
 if(id==='snowDensity')return depth>0&&water>0?100*water/depth:NaN;
 if(id==='rh2')return frameHumidity(f);
 if(id==='wind100')return Math.hypot(get('u100'),get('v100'))*3.6;
 if(id==='snowline'){
  const ground=get('orog');if(!Number.isFinite(ground))return NaN;
  const rows=[{t:get('temp2'),rh:frameHumidity(f),z:ground},...profileLevels.filter(p=>profileLevelUsable(get,p)).map(p=>({t:get('t'+p),rh:get('rh'+p),z:get('z'+p)*10}))].filter(r=>Number.isFinite(r.z)&&r.z>=ground&&r.t>=-20&&r.t<=50&&r.rh>=5&&r.rh<=100).sort((a,b)=>a.z-b.z);
  const tw=(t,rh)=>t*Math.atan(.151977*Math.sqrt(Math.min(rh,99)+8.313659))+Math.atan(t+rh)-Math.atan(rh-1.676331)+.00391838*rh**1.5*Math.atan(.023101*rh)-4.686035;
  for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i],u=tw(a.t,a.rh),v=tw(b.t,b.rh);if(u>=0&&v<0&&b.z>a.z)return a.z+(b.z-a.z)*u/(u-v)}
 }return NaN;
}
function currentParameterAt(id,point,now,preferred,interval=0){
 if(id==='hail'){for(const d of pointRuns('ICON-D2-RUC',point)){if(now-Date.parse(d.run)>6*HOUR_MS)continue;const h=d.hours.filter(h=>mapLeadTime(d,h)<=now).at(-1),time=mapLeadTime(d,h);if(!Number.isFinite(time)||now-time>2*HOUR_MS)continue;const frame={d,hour:h,time,point},value=localProfileValue(frame,id);if(Number.isFinite(value))return {frame,value};}return {frame:null,value:NaN};}
 const native=pointProfile&&pointProfile.point.every((x,i)=>x===point?.[i])&&pointProfile.time<=now&&now-pointProfile.time<=6*HOUR_MS&&now-Date.parse(pointProfile.d.run)<=modelAgeLimit(pointProfile.d.model)*HOUR_MS?pointProfile:null;
 // Preserve the original time and source of every individual value.
 const frames=[native,preferred,...forecastPriority.map(model=>currentGridFrame(point,now,[model]))].filter(Boolean);
 if(id==='nearGroundContrast'){
  const recent=frames.filter(f=>f.time<=now&&now-f.time<=3*HOUR_MS&&(f.d.nativeMap||f.d.pointNative)).sort((a,b)=>b.time-a.time);
  for(const frame of recent){
   if(frame.interpolated)continue;
   // Direct native sample; the generic 2 m accessor can substitute a
   // different temperature product, breaking the single-column comparison.
   const value=nearGroundTemperatureContrast(k=>realPoint(frame.d,frame.point,k,frame.hour));
   if(Number.isFinite(value))return {frame,value,derived:true};
  }
  return {frame:null,value:NaN};
 }
 for(const frame of frames){if(frame.time>now)continue;const value=localProfileValue(frame,id,interval);if(Number.isFinite(value))return {frame,value};}
 // Optional diagnostics may be provided every 3/6 h even when the base
 // products are hourly. Search valid past samples instead of inventing them.
 for(const model of forecastPriority)for(const d of [...quickRuns(model,point),...locationRuns(model,point)]){const run=Date.parse(d.run);if(now-run>modelAgeLimit(model)*HOUR_MS)continue;for(const h of d.hours.filter(h=>run+h*HOUR_MS<=now&&run+h*HOUR_MS>=now-6*HOUR_MS).reverse()){const frame={d,hour:h,time:run+h*HOUR_MS,point},value=localProfileValue(frame,id,interval);if(Number.isFinite(value))return {frame,value};if(profileFields.has(id)||['snowdepth','snowWater','snowDensity','snowline','rh2','wind100'].includes(id))frames.push(frame);}}
 for(const frame of frames){if(frame.time>now)continue;const surface=derivedSurfaceSample(frame,id);if(Number.isFinite(surface))return {frame,value:surface,derived:true};const derived=derivedExpertSample(frame,id);if(derived&&(Number.isFinite(derived.value)||derived.absent))return {frame,...derived,derived:true};}
 return {frame:null,value:NaN};
}
function currentSource(frame){return frame?frame.d.model+' · '+localTime(frame.time,{hour:'2-digit',minute:'2-digit'})+' · '+(iconMappedGrid(frame.d)?iconMappedLabel:frame.d.gridMapping==='nearest-source-cell'?'2,2-km-Modellzelle · Rasterabbildung':frame.d.pointNative||frame.d.nativeMap?'Originalraster':frame.d.grid.step.toLocaleString('de-DE')+'°-Raster'):'Nicht verfügbar'}
async function fetchPointProfile(point,preferred){
 if(!point)return;const model=preferred?.d.model||'ICON-D2',key=model+'/'+point.join('/');
 if(pointProfileTask||key===pointProfileKey&&Date.now()-pointProfileCheck<120000)return;
 pointProfileKey=key;pointProfileCheck=Date.now();
 pointProfileTask=(async()=>{
  // Prefer the compact point tiles that are already being downloaded for
  // local weather. A full native map field is only a last-resort input.
  const pending=[...pointWeatherRequests].filter(([k])=>k.startsWith(pointKey(point)+'/')).map(([,task])=>task);
  if(pending.length)await Promise.race([Promise.allSettled(pending),new Promise(resolve=>setTimeout(resolve,1800))]);
  await fetchNativeMapModel(model,false,true);const now=Date.now();
  const d=[...mapModelRuns(model,true),...mapModelRuns(model,false)].find(d=>d.nativeMap&&now-Date.parse(d.run)<=modelAgeLimit(d.model)*HOUR_MS&&Date.parse(d.run)<=now&&point[0]>=d.grid.west-d.grid.step/2&&point[0]<=d.grid.west+(d.grid.nx-.5)*d.grid.step&&point[1]>=d.grid.south-d.grid.step/2&&point[1]<=d.grid.south+(d.grid.ny-.5)*d.grid.step);if(!d)return;
  const hour=d.hours.filter(h=>Date.parse(d.run)+h*HOUR_MS<=now&&d.frames[h]?.temp2).at(-1),time=Date.parse(d.run)+hour*HOUR_MS,g=d.grid;
  const x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);if(!Number.isFinite(time)||now-time>6*HOUR_MS||x<0||y<0||x>=g.nx||y>=g.ny)return;
  const n=y*g.nx+x,previous=pointProfile,profileKey=d.file+'/'+d.generated+'/'+hour+'/'+point.join('/');if(previous?.profileKey===profileKey&&previous.complete)return;
  const local={...d,grid:{...g,west:point[0],south:point[1],nx:1,ny:1},decoded:new Map(previous?.profileKey===profileKey?previous.d.decoded:[])};
  const requested=new Map();const ids=[...new Set([...Object.values(expertMapLinks),'temp2','dew','rh2','wind','winddir','gust','slp','cloud','lowcloud','midcloud','highcloud','tground','visibility','snowdepth','snowWater','snowDensity','snowWaterTotal','snowGspTotal','snowConTotal','snownew','tsnow','ground','sunhours','uv','pop','ww','ptype','rainrate','rain24','pwat','freezing','snowline','wind100','radiation'])];
  for(const id of ids)for(const [h,k] of mapFieldRequirements(d,fields[id]||{id,interval:0},hour))if(d.frames[h]?.[k])requested.set(h+'/'+k,[h,k]);
  for(const k of ['orog','ps','u10','v10',...profileLevels.flatMap(p=>['t','rh','z','u','v'].map(f=>f+p))])if(d.frames[hour]?.[k])requested.set(hour+'/'+k,[hour,k]);
  const pointPackets=pointRuns(model,point).filter(r=>r.pointNative&&Date.parse(r.run)===Date.parse(d.run)&&Math.abs(r.grid.step-g.step)<1e-8&&Math.abs(r.grid.west-(g.west+x*g.step))<1e-7&&Math.abs(r.grid.south-(g.south+y*g.step))<1e-7);
  for(const [id,[h,k]] of requested){if(local.decoded.has(id))continue;const packet=pointPackets.find(r=>r.scales?.[k]===d.scales?.[k]&&typeof r.frames[h]?.[k]==='string');if(packet){const v=packedCell(packet.frames[h][k],0);if(v!==undefined)local.decoded.set(id,new Int16Array([v]))}}
  function publishProfile(complete=false){if(!local.decoded.size||pointKey(homeLocationPoint(location))!==pointKey(point))return;profileCache.delete(local);pointProfile={d:local,point:[...point],hour,time,profileKey,complete};refreshPointUI()}
  publishProfile();
  let completed=0;
  const queue=[...requested.values()].filter(([h,k])=>!local.decoded.has(h+'/'+k));await Promise.all(Array.from({length:4},async()=>{while(queue.length){
   if(homeLocationPoint(location)?.join('/')!==point.join('/'))return;
   const [h,k]=queue.shift(),id=h+'/'+k;let v=d.decoded.get(id)?.[n];
   if(v===undefined){const raw=await nativeMapRead(d.file,h+'-'+k+'.json.gz',true,d.generated,12000);if(raw?.schema!==2||raw.run!==d.run||raw.generated!==d.generated||raw.hour!==h||raw.field!==k||typeof raw.values!=='string'||raw.values.length!==4*Math.ceil(g.nx*g.ny*2/3))continue;v=packedCell(raw.values,n)}
   if(v!==undefined){local.decoded.set(id,new Int16Array([v]));if(++completed%12===0)publishProfile()}
  }}));
  publishProfile(local.decoded.size===requested.size);
 })().catch(()=>{}).finally(()=>{pointProfileTask=null;if(homeLocationPoint(location)?.join('/')!==point.join('/'))fetchPointProfile(homeLocationPoint(location),currentGridFrame(homeLocationPoint(location)))});
 return pointProfileTask;
}
// A comparison is an exact common validity time. A newer run without
// this lead must not hide an older matching one or lend it its timestamp.
function comparisonFrame(model,point,target,now){
 for(const d of locationRuns(model,point)){
  const run=Date.parse(d.run),hour=(target-run)/3600000;
  if(!Number.isFinite(run)||run>now||!d.hours.includes(hour))continue;
  const frame={d,point,hour,time:target};
  if(['temp2','wind','rainrate'].some(id=>Number.isFinite(frameVal(frame,id))))return frame;
 }
 return null;
}
function modelComparison(point,now){
 const target=Math.ceil((now+24*3600000)/(6*3600000))*6*3600000;
 return '<section class="panel model-comparison"><h2>Modellvergleich</h2><p class="small muted">'+localTime(target,{weekday:'short',hour:'2-digit',minute:'2-digit'})+' · gleiche Gültigkeitszeit, + ca. 24–30 h</p><div class="compare-row compare-heading"><div>Modell</div><span>°C</span><span>km/h</span><span>mm/h</span></div>'+forecastPriority.map(model=>{
  const exact=comparisonFrame(model,point,target,now),cached=locationRuns(model,point)[0],shown=exact?.d??cached;
  const shownAt=Date.parse(shown?.run),stale=Number.isFinite(shownAt)&&now-shownAt>modelAgeLimit(model)*3600000;
  const detail=shown&&Number.isFinite(shownAt)?(exact?' · Lauf ':' · letzter geladener Lauf ')+localTime(shownAt,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+(exact?' · '+(shown.pointNative?'Ortskachel':'Modellraster')+' · +'+exact.hour+' h':'')+(stale?' · Archiv':''):'';
  const label='<div><b>'+model+'</b><small>'+modelProvider(model)+detail+'</small></div>';
  return '<div class="compare-row">'+label+(exact?'<span>'+temperatureText(frameVal(exact,'temp2'))+'</span><span>'+localFormat(frameVal(exact,'wind'))+'</span><span>'+precipitationRateText(frameVal(exact,'rainrate'))+'</span>':'<span class="compare-action">'+(realModelRequests.has(model)?'Lädt …':!cached?'<button class="btn" data-load-model="'+model+'">Modell laden</button>':'Kein passender Zeitpunkt')+'</span>')+'</div>';
 }).join('')+'<p class="small muted">Niederschlagsrate: Mittel über das jeweilige Modellintervall. ENS Control ist der Kontrolllauf, kein Ensemblemittel.</p><details class="hourly-info" id="icon-eps-panel"><summary>ICON-D2-EPS: Luftfrost und Temperaturbereiche</summary><button type="button" class="btn">Anteile der 20 Mitglieder anzeigen</button><div class="small" aria-live="polite" data-eps-result></div></details></section>';
}
function isNightAt(time,point){
 if(!Array.isArray(point)||!Number.isFinite(time)||!Number.isFinite(point[0])||!Number.isFinite(point[1])||Math.abs(point[0])>180||Math.abs(point[1])>90)return false;
 return solarAltitudeSin(time,point)<solarHorizon;
}
function frameHumidity(f){const rh=frameVal(f,'rh2');if(Number.isFinite(rh)&&rh>=0&&rh<=100)return rh;const t=frameVal(f,'temp2'),td=frameVal(f,'dew');return Number.isFinite(t)&&Number.isFinite(td)?Math.min(100,Math.max(0,100*Math.exp(17.625*td/(243.04+td)-17.625*t/(243.04+t)))):NaN}
function fogCondition(f){const v=frameVal(f,'visibility'),t=frameVal(f,'temp2'),td=frameVal(f,'dew'),rh=frameHumidity(f),low=frameVal(f,'lowcloud'),cloud=frameVal(f,'cloud'),wind=frameVal(f,'wind');
 if(Number.isFinite(v)&&v>=0&&v<1)return {icon:v<.2?'44_dichter_nebel':t<=0?'66_gefrierender_nebel':'43_nebel',condition:v<.2?'Dichter Nebel':t<=0?'Gefrierender Nebel':'Nebel',rank:2,source:'Ortsraster · Modellsichtweite; Prognose, keine Beobachtung'};
 if(Number.isFinite(v)&&v>=1&&v<5&&rh>=88)return {icon:'41_dunst',condition:'Dunst',rank:1,source:'Ortsraster · Feuchte und Sichtweite'};
 if(rh>=94&&Number.isFinite(t)&&Number.isFinite(td)&&t-td<=1.2&&t-td>=-.3){
  if(low>=70)return {icon:'47_hochnebel',condition:'Hochnebel',rank:1,source:'Modellgestützte Bestschätzung: bodennahe Feuchte und tiefe Modellbewölkung; keine Beobachtung'};
  // Humidity alone indicates fog potential, not a meteorological fog class.
  // Independent fog-risk logic stays unchanged; show the actual sky.

 }return null;
}
function cloudWeather(cloud,night=false){
 if(!Number.isFinite(cloud))return {icon:null,condition:'Bewölkung nicht verfügbar',rank:0};
 const i=cloud<10?0:cloud<30?1:cloud<60?2:cloud<85?3:cloud<98?4:5;
 return {cloudGrade:i,icon:(night?['07_klare_nacht','08_nachts_leicht_bewoelkt','09_nachts_wolkig','09_nachts_wolkig','10_nachts_bedeckt','10_nachts_bedeckt']:['01_sonnig','02_heiter','03_leicht_bewoelkt','04_wolkig','05_stark_bewoelkt','06_bedeckt'])[i],condition:[night?'Klar':'Sonnig','Heiter','Leicht bewölkt','Wolkig','Stark bewölkt','Bedeckt'][i],rank:0};
}
// The symbol recipes in weather-icons.js are the contract. In particular
// 11/20 are single drops/flakes, 12/21 light, 13/22 moderate,
// 14/23 strong and 15/24 abundant. Rate alone never changes the phase.
function diagnoseLiquidPhase(t,ground,get=null){
 if(t<=-.3&&get&&radarProfilePhase(get,1)===5)return 'freezing';
 if(t<=-2||t<=-.3&&ground<=0)return 'unknown';
 return 'rain';
}
function precipitationTier(rate,fallback=1){
 return Number.isFinite(rate)&&rate>=0?(rate>=15?5:rate>=8?4:rate>=3?3:rate>=1?2:1):fallback;
}
function precipitationWeather(kind,rate,{tier=precipitationTier(rate),night=false,showers=false,drizzleIntensity=false}={}){
 const index=Math.max(1,Math.min(5,tier))-1,weak=Number.isFinite(rate)&&rate<.1;
 const names=['Leichter','Mäßiger','Kräftiger','Starker','Ergiebiger'];
 const rainIcons=[weak?'11_regen_1':night?'65_regen_nacht':'12_regen_2','13_regen_3','14_regen_4','14_regen_4','15_regen_5'];
 const snowIcons=[weak?'20_schnee_1':night?'64_schneefall_nacht':'21_schnee_2','22_schnee_3','23_schnee_4','23_schnee_4','24_schnee_5'];
 const mixedIcon=index===0?'28_schneeregen_1':index===1?'29_schneeregen_2':'30_schneeregen_3';
 const make=(icon,condition)=>({icon,condition,phase:kind,intensity:tier,showers});
 if(kind==='rain')return make(showers?(index===0?(night?'19_schauer_nacht':'16_schauer_1'):index===1?'17_schauer_2':'18_schauer_3'):rainIcons[index],showers?['Leichte','Mäßige','Kräftige','Starke','Starke'][index]+' Regenschauer':names[index]+' Regen');
 if(kind==='snow')return make(showers?(index===0?(night?'27_schneeschauer_nacht':'25_schneeschauer_1'):'26_schneeschauer_2'):snowIcons[index],showers?['Leichte','Mäßige','Kräftige','Starke','Starke'][index]+' Schneeschauer':['Leichter','Mäßiger','Kräftiger','Starker','Sehr starker'][index]+' Schneefall');
 if(kind==='mixed_interval')return make(mixedIcon,'Regen und Schnee');
 if(kind==='mixed')return make(showers?(night?'59_schneeregenschauer_nacht':'58_schneeregenschauer_tag'):mixedIcon,showers?['Leichte','Mäßige','Kräftige','Starke','Starke'][index]+' Schneeregenschauer':['Leichter','Mäßiger','Kräftiger','Starker','Starker'][index]+' Schneeregen');
 if(kind==='drizzle')return make(['11_regen_1','12_regen_2','13_regen_3','13_regen_3','13_regen_3'][index],drizzleIntensity?['Leichter','Mäßiger','Starker','Starker','Starker'][index]+' Nieselregen':'Nieselregen');
 if(kind==='freezing'||kind==='freezing_drizzle')return make('33_gefrierender_regen',kind==='freezing_drizzle'?'Gefrierender Nieselregen':'Gefrierender Regen');
 if(kind==='hail')return make('32_hagel','Hagel');
 if(kind==='graupel')return make('31_graupel','Graupelschauer');
 if(kind==='pellets')return make('31_graupel','Eiskörner');
 return {icon:'69_niederschlag_unbestimmt',condition:'Niederschlag · Art nicht sicher bestimmbar',phase:'unknown',phaseUnavailable:true};
}
function measuredPrecipWeather(code,rate,night=false,strong=false){
 const kind=({2:'drizzle',3:'rain',4:'freezing_drizzle',5:'freezing',6:'mixed',7:'snow',8:'graupel',9:'hail',10:'hail',11:'pellets'})[code];
 if(!kind)return null;
 const w=precipitationWeather(kind,rate,{night,tier:strong?Math.max(3,precipitationTier(rate)):precipitationTier(rate),drizzleIntensity:Number.isFinite(rate)});
 if(code===10)w.condition='Großer Hagel';
 if(code===7&&!Number.isFinite(rate)&&!strong)w.condition='Schneefall';
 if(code===3&&!Number.isFinite(rate))w.condition='Regen';
 return w;
}
// Some hourly ICON packets have snowfall accumulations but no WW field.
// Compare water equivalents from one model run and the same native interval;
// snow-cover depth is never evidence of new snowfall.
// The difference between rounded cumulative totals has the combined
// quantization error of each source field; keep phase and snowfall consistent.
function precipitationWaterTolerance(f,components=false){
 const scale=id=>{const s=f?.d?.scales?.[id];return Number.isFinite(s)&&s>0?s:.1;};
 return scale('rainTotal')+(components?scale('snowGspTotal')+scale('snowConTotal'):scale('snowWaterTotal'))+1e-8;
}
function modelSnowFraction(f,resolveAnchors=false){
 if(!f?.d||f.interpolated)return NaN;
 const previous=f.d.hours?.filter(h=>h<f.hour).at(-1);
 if(!Number.isFinite(previous))return NaN;
 const before={...f,hour:previous,time:Date.parse(f.d.run)+previous*3600000};
 const mass=typeof nativeMassForFrame==='function'?nativeMassForFrame(f,before):null;if(mass)return mass[0]>0?Math.min(1,mass[1]/mass[0]):NaN;
 const delta=id=>{const a=frameVal(before,id),b=frameVal(f,id);return a>=0&&b>=0&&b-a>=-.05?Math.max(0,b-a):NaN;};
 const total=delta('rainTotal'),snow=delta('snowWaterTotal'),components=delta('snowGspTotal')+delta('snowConTotal');
 let water=Number.isFinite(snow)?snow:components;
 // The same validated same-run anchor partition used for new-snow amounts
 // is also phase evidence. No second snowfall calculation or accumulation.
 if(resolveAnchors&&!Number.isFinite(water)&&total>0&&f.hour-previous===1&&['ICON-D2','ICON-EU'].includes(f.d.model)&&typeof newSnowInterval==='function')
  water=newSnowInterval({frame:f,before,hours:1,amount:total},true,true);
 return total>0&&Number.isFinite(water)&&water<=total+precipitationWaterTolerance(f,!Number.isFinite(snow))?Math.min(1,water/total):NaN;
}
// AIFS point tiles carry static model terrain at lead zero only. The
// point decoder has already bound every frame to the same run and grid
// cell. Never borrow terrain from another dataset or replace a missing
// value explicitly encoded in the current frame.
function phaseTerrainValue(f){
 const current=frameVal(f,'orog');if(Number.isFinite(current))return current;
 const d=f?.d;
 if(f?.interpolated||!d?.pointNative||!['AIFS','AIFS-ENS Control'].includes(d.model)||d.grid?.nx!==1||d.grid?.ny!==1||d.scales?.orog!==1||!(f.hour>0)||!d.hours?.includes(f.hour)||!d.hours.includes(0)||!d.frames?.[f.hour]||Object.hasOwn(d.frames[f.hour],'orog')||typeof d.frames?.[0]?.orog!=='string'||d.frames[0].orog.length!==4||!f.point||!d.pointLocation||f.point[0]!==d.pointLocation[0]||f.point[1]!==d.pointLocation[1])return NaN;
 const terrain=frameVal({...f,hour:0,time:Date.parse(d.run)},'orog');
 return Number.isFinite(terrain)&&terrain>=-500&&terrain<=9000?terrain:NaN;
}
// Thermodynamic evidence supplements missing model phase codes; never substitute for explicit codes or warning input.
function forecastPhaseThermodynamics(f,snowFraction){
 const ground=frameVal(f,'orog');
 const wetBulb=frame=>{const t=frameVal(frame,'temp2'),rh=frameHumidity(frame);return Number.isFinite(t)&&t>=-20&&t<=50&&rh>=5&&rh<=100?t*Math.atan(.151977*Math.sqrt(Math.min(rh,99)+8.313659))+Math.atan(t+rh)-Math.atan(rh-1.676331)+.00391838*rh**1.5*Math.atan(.023101*rh)-4.686035:NaN;};
 const tw=wetBulb(f);
 const levels=Number.isFinite(ground)?[975,950,925,900,850].map(p=>({z:10*frameVal(f,'z'+p)-ground,t:frameVal(f,'t'+p)})).filter(v=>v.z>2&&v.z<=2200&&Number.isFinite(v.t)).sort((a,b)=>a.z-b.z):[];
 let z=2;const contiguous=[];for(const l of levels){if(l.z-z>900)break;contiguous.push(l);z=l.z;}
 const warmProfile=contiguous.length>=2&&z>=500&&contiguous.every(l=>l.t>0);
 const coldProfile=contiguous.length>=2&&z>=800&&contiguous.every(l=>l.t<=0);
 if(tw>=1.5&&snowFraction===0)return {kind:'rain',reason:'Flüssigwasseranteil und Feuchttemperatur'};
 if(tw>=1.5&&warmProfile)return {kind:'rain',reason:'Feuchttemperatur und durchgehend positive untere Luftschicht'};
 // GFS publishes the geometric height of the zero-degree isotherm (HGT at
 // 0C_isotherm) and the model terrain in metres. Its categorical ptype=0
 // describes a dry output endpoint, not all preceding accumulated water.
 // A deep warm lower layer, warm wetbulb and positive ground at BOTH native
 // interval boundaries allow a conservative liquid best estimate. Do not
 // use this for missing ptype, positive snow mass, or any frozen phase code.
 if(f?.d?.model==='GFS'&&!f.interpolated&&frameVal(f,'ptype')===0&&(!Number.isFinite(snowFraction)||snowFraction===0)){
  const previous=f.d.hours?.filter(h=>h<f.hour).at(-1);
  if(Number.isFinite(previous)&&f.hour-previous<=6){
   const before={...f,hour:previous,time:Date.parse(f.d.run)+previous*3600000};
   const warmBoundary=frame=>{const surface=frameVal(frame,'orog'),zero=frameVal(frame,'freezing'),type=frameVal(frame,'ptype');return (type===0||type===1)&&wetBulb(frame)>=2&&frameVal(frame,'tground')>=1&&Number.isFinite(surface)&&Number.isFinite(zero)&&zero-surface>=500;};
   if(warmBoundary(before)&&warmBoundary(f))return {kind:'rain',reason:'Feuchttemperatur, positive Bodentemperatur und modellierte Nullgradgrenze an beiden Intervallgrenzen'};
  }
 }

 // A dry endpoint code is not an interval precipitation phase. When solid
 // mass/profile is absent, use temporally adjacent explicit liquid evidence
 // only with warm wetbulb and positive ground; contrary phases abstain.
 if(!Number.isFinite(snowFraction)&&tw>=1.5&&frameVal(f,'tground')>=1&&!f?.interpolated){
  const hours=f.d?.hours||[],i=hours.indexOf(f.hour),near=[hours[i-1],hours[i+1]].filter(h=>Number.isFinite(h)&&Math.abs(h-f.hour)<=6);
  const codes=near.map(h=>{const n={...f,hour:h},ww=frameVal(n,'ww'),pt=frameVal(n,'ptype');return {liquid:[50,51,52,53,54,55,58,59,60,61,62,63,64,65,80,81,82].includes(ww)||pt===1,contrary:[56,57,66,67,68,69,70,71,72,73,74,75,77,83,84,85,86,87,88,89,90,95,96,99].includes(ww)||[3,5,6,7,8,12].includes(pt)};});
  if(codes.some(c=>c.liquid)&&!codes.some(c=>c.contrary))return {kind:'rain',reason:'Explizite zeitlich benachbarte Flüssigphase im selben Modelllauf, Feuchttemperatur und positive Bodentemperatur'};
 }
 if(tw<=-.3&&coldProfile&&snowFraction!==0)return {kind:'snow',reason:'Feuchttemperatur und durchgehend kalte untere Luftschicht'};
 if(tw<=-.3&&snowFraction===0){
  if(radarProfilePhase(id=>frameVal(f,id),1)===5)return {kind:'freezing',reason:'Flüssigwasseranteil und modellierte Warmluftschicht über Frost'};
  // Static terrain enables a previously unavailable profile. At six-hour
  // resolution require consistent melting layers and frozen surface at
  // both native endpoints, not just a warm-nose snapshot at a dry endpoint.
  // Never promote a broken or missing cumulative water budget.
  const terrain=phaseTerrainValue(f),previous=f.d?.hours?.filter(h=>h<f.hour).at(-1);
  if(!Number.isFinite(ground)&&Number.isFinite(terrain)&&Number.isFinite(previous)&&f.hour-previous<=6){
   const before={...f,hour:previous,time:Date.parse(f.d.run)+previous*3600000};
   const freezingProfile=frame=>{const g=phaseTerrainValue(frame);return Number.isFinite(g)&&wetBulb(frame)<=-.3&&frameVal(frame,'tground')<=0&&radarProfilePhase(id=>id==='orog'?g:frameVal(frame,id),1)===5;};
   if(freezingProfile(before)&&freezingProfile(f))return {kind:'freezing',reason:'Flüssigwasseranteil und modellierte Warmluftschicht über Frost an beiden Intervallgrenzen'};
  }
 }
 return null;
}
function frameWeather(f,daytime=false,estimatePhase=true){
 const rain=frameVal(f,'rainrate'),cloud=frameVal(f,'cloud'),ww=frameVal(f,'ww'),type=frameVal(f,'ptype'),vis=frameVal(f,'visibility');
 const night=!daytime&&f&&isNightAt(f.time,f.point);
 const make=(icon,condition,rank=0,source='Modellparameter')=>({icon,condition,rank,source});
 const classify=(w,rank,source,options={})=>({...w,rank,source,...options});
 const fromPhase=(kind,fallback=1,showers=false,source='Modellparameter',rank=2)=>{
  const w=classify(precipitationWeather(kind,rain,{tier:precipitationTier(rain,fallback),showers,night,drizzleIntensity:true}),rank,source);
  if(kind==='mixed_interval'){const fraction=modelSnowFraction(f,estimatePhase);if(Number.isFinite(fraction)&&fraction>=0&&fraction<=1){w.representativePhase=fraction>.5?'snow':'rain';w.representativeIntensity=w.intensity;w.solidWaterFraction=fraction;}}
  return w;
 };
 const guardedLiquid=(kind,fallback,showers,source,rank)=>{
  const t=frameVal(f,'temp2'),ground=frameVal(f,'tground');
  // Explicit liquid precipitation under substantial frost requires a check of
  // the vertical melting/refreezing layers, not a temperature-only snow rule.
  const diagnosed=diagnoseLiquidPhase(t,ground,id=>frameVal(f,id));
  if(diagnosed==='freezing')return {...fromPhase(kind==='drizzle'?'freezing_drizzle':'freezing',fallback,false,source+' · Warmluftschicht über bodennahem Frost',6),estimatedPhase:true};
  if(diagnosed==='unknown')return {...make('69_niederschlag_unbestimmt','Niederschlag · Art nicht sicher bestimmbar',rank,source+' · Flüssigsignal bei Frost, Schmelzschicht nicht ausreichend belegt'),phaseUnavailable:true};
  return fromPhase(kind,fallback,showers,source,rank);
 };
 // DWD WW is the model's own weather interpretation (preceding hour).
 // Explicit phase evidence takes priority; exceptionally liquid signals at frost require a physical consistency check for display.
 const codes={
  0:[night?'07_klare_nacht':'01_sonnig',night?'Klar':'Sonnig',0],1:[night?'08_nachts_leicht_bewoelkt':'02_heiter','Heiter',0],2:[night?'09_nachts_wolkig':'04_wolkig','Wolkig',0],3:[night?'10_nachts_bedeckt':'06_bedeckt','Bedeckt',0],
  45:['43_nebel','Nebel',2],48:['66_gefrierender_nebel','Nebel mit Reifbildung',3],
  51:['11_regen_1','Leichter Sprühregen',2],53:['12_regen_2','Mäßiger Sprühregen',3],55:['13_regen_3','Starker Sprühregen',4],56:['33_gefrierender_regen','Leichter gefrierender Sprühregen',5],57:['33_gefrierender_regen','Gefrierender Sprühregen',6],
  61:[night?'65_regen_nacht':'11_regen_1','Leichter Regen',2],63:[night?'65_regen_nacht':'12_regen_2','Mäßiger Regen',3],65:['14_regen_4','Starker Regen',4],66:['33_gefrierender_regen','Leichter gefrierender Regen',5],67:['33_gefrierender_regen','Gefrierender Regen',6],
  71:[night?'64_schneefall_nacht':'20_schnee_1','Leichter Schneefall',3],73:[night?'64_schneefall_nacht':'21_schnee_2','Mäßiger Schneefall',4],75:['23_schnee_4','Starker Schneefall',5],77:['20_schnee_1','Schneegriesel',3],
  80:[night?'19_schauer_nacht':'16_schauer_1','Leichte Regenschauer',2],81:[night?'19_schauer_nacht':'17_schauer_2','Regenschauer',3],82:['18_schauer_3','Sehr starke Regenschauer',5],85:[night?'27_schneeschauer_nacht':'25_schneeschauer_1','Leichte Schneeschauer',3],86:[night?'27_schneeschauer_nacht':'26_schneeschauer_2','Schneeschauer',4],
  95:[night?'56_gewitter_nacht':'35_gewitterregen','Gewitter',6],96:['36_starkes_gewitter','Starkes Gewitter oder Gewitter mit Graupel/Hagel',7],99:['36_starkes_gewitter','Starkes Gewitter mit Graupel/Hagel',8]
 };
 Object.assign(codes,{50:codes[51],52:codes[53],54:codes[55],58:['11_regen_1','Leichter Regen mit Nieselregen',2],59:['12_regen_2','Regen mit Nieselregen',3],60:codes[61],62:codes[63],64:codes[65],68:['28_schneeregen_1','Leichter Schneeregen',3],69:[rain>=4?'30_schneeregen_3':'29_schneeregen_2','Schneeregen',4],70:codes[71],72:codes[73],74:codes[75],83:['29_schneeregen_2','Schneeregenschauer',3],84:['30_schneeregen_3','Kräftige Schneeregenschauer',4],87:['31_graupel','Graupelschauer',4],88:['31_graupel','Starke Graupelschauer',5],89:['32_hagel','Hagelschauer',5],90:['32_hagel','Starke Hagelschauer',6]});
 if(estimatePhase&&rain>0&&[50,51,52,53,54,55,58,59,60,61,62,63,64,65,80,81,82].includes(ww)&&!f?.interpolated){
  const prior=f.d?.hours?.filter(h=>h<f.hour).at(-1),before={...f,hour:prior},delta=id=>{const a=frameVal(before,id),b=frameVal(f,id);return Number.isFinite(prior)&&a>=0&&b>=a?b-a:NaN;},whole=delta('snowWaterTotal'),components=delta('snowGspTotal')+delta('snowConTotal'),exactMass=typeof nativeMassForFrame==='function'?nativeMassForFrame(f,{...before,time:f.time-3600000}):null,solid=exactMass?exactMass[1]:Number.isFinite(whole)?whole:components,scale=id=>f.d?.scales?.[id]??.1,tol=Number.isFinite(whole)?scale('snowWaterTotal'):scale('snowGspTotal')+scale('snowConTotal');
  if(Number.isFinite(solid)&&solid>tol+1e-8&&modelSnowFraction(f)>0)return fromPhase('mixed_interval',2,false,'DWD-Wettercode WW: Regen · Schnee-Wasseräquivalent im selben Intervall',3);
 }
 if(Number.isInteger(ww)&&ww>=45&&codes[ww]){
  if(estimatePhase){
   const source='DWD-Wettercode WW';
   if([3,12].includes(type)&&[50,51,52,53,54,55,58,59,60,61,62,63,64,65,80,81,82].includes(ww))
    return fromPhase(type===12?'freezing_drizzle':'freezing',1,false,source+' · explizite gefrierende Modellphase',6);
   if([56,57].includes(ww))return fromPhase('freezing_drizzle',1,false,source+' · WW '+ww,ww===56?5:6);
   if([66,67].includes(ww))return fromPhase('freezing',1,false,source+' · WW '+ww,ww===66?5:6);
   if([50,51,52,53,54,55].includes(ww))return guardedLiquid('drizzle',ww>=54?4:ww>=52?2:1,false,source,2);
   if([58,59,60,61,62,63,64,65,80,81,82].includes(ww))return guardedLiquid('rain',ww===65||ww===82?4:ww===63||ww===81||ww===59?2:1,ww>=80,source,2);
   if([70,71,72,73,74,75,85,86].includes(ww))return fromPhase('snow',ww===75?4:ww===73||ww===86?2:1,ww>=85,source,4);
   if([68,69,83,84].includes(ww))return fromPhase('mixed',ww===69||ww===84?2:1,ww>=83,source,3);
   if([95,96,99].includes(ww)){
    const solid=modelSnowFraction(f),snow=[5,6].includes(type)||solid>=.95,mixed=type===7,
     phase=diagnoseLiquidPhase(frameVal(f,'temp2'),frameVal(f,'tground'),id=>frameVal(f,id));
    const precipKind=snow?'snow':mixed?'sleet':rain>0&&type!==3&&type!==12&&(type===1||solid===0)&&!(solid>0)&&phase==='rain'?'rain':null;
    const chosen=ww===95&&snow?make(rain>=3?'51_schneegewitter_kraeftig':night?'52_schneegewitter_nacht':'50_schneegewitter',rain>=3?'Kräftiges Schneegewitter':'Schneegewitter',6,source+' · feste Niederschlagsphase'):ww===95&&mixed?make('57_gewitter_schneeregen','Gewitter mit Schneeregen',6,source+' · gemischte Niederschlagsphase'):ww===95?make(rain>0?'35_gewitterregen':night?'56_gewitter_nacht':'34_nur_gewitter','Gewitter',6,source):make(...codes[ww],source);
    // WW96/99 confirm a convective signal, not the quantitative high level
    // or an ordinary-liquid phase. Keep the existing qualitative label.
    return {...chosen,phase:'storm',...(precipKind&&Number.isFinite(rain)&&rain>0?{precipKind,precipTier:precipitationTier(rain)}:{})};
   }
  }
  return make(...codes[ww],'DWD-Wettercode WW');
 }
 // IFS provides precipitation type, not the ICON weather code. The phase
 // refers to the model time; the rate is the preceding model interval.
 const phaseSource=(f?.d?.model||'Modell')+'-Niederschlagsart';
 // ECMWF ptype describes the endpoint, not all precipitation since the
 // previous output step. Do not ignore a separately resolved snowfall
 // accumulation from that same interval, or label it wholly as rain.
 if(type===1&&f?.d?.model==='IFS'&&!f.interpolated&&rain>0){
  const previous=f.d.hours?.filter(h=>h<f.hour).at(-1),span=f.hour-previous,
   before={...f,hour:previous},a=frameVal(before,'snowWaterTotal'),b=frameVal(f,'snowWaterTotal'),
   scale=f.d.scales?.snowWaterTotal,fraction=modelSnowFraction(f);
  if(span>0&&Number.isFinite(scale)&&scale>0&&a>=0&&b-a>scale+1e-8&&Number.isFinite(fraction)&&fraction>0)
   return estimatePhase?fromPhase('mixed_interval',2,false,phaseSource+' am Intervallende: Regen · Schnee-Wasseräquivalent im selben Intervall',3):make('29_schneeregen_2','Regen und Schnee im Modellintervall',3,phaseSource+' am Intervallende: Regen · Schnee-Wasseräquivalent im selben Intervall');
 }
 if(estimatePhase&&type===1)return guardedLiquid('rain',1,false,phaseSource,2);
 if(estimatePhase&&[5,6].includes(type))return fromPhase('snow',1,false,phaseSource,4);
 if(estimatePhase&&type===7)return fromPhase('mixed',1,false,phaseSource,4);
 if(type===1)return make(rain>=8?'14_regen_4':rain>=3?'13_regen_3':rain>=1?'12_regen_2':'11_regen_1',Number.isFinite(rain)?rain>=8?'Starker Regen':rain>=3?'Kräftiger Regen':rain>=1?'Mäßiger Regen':'Leichter Regen':'Regen',rain>=4?4:2,phaseSource);
 if(type===3||type===12)return {...make('33_gefrierender_regen',type===12?'Gefrierender Nieselregen':'Gefrierender Regen',6,phaseSource+' · ptype '+type+' am Modellzeitpunkt'),phase:type===12?'freezing_drizzle':'freezing',intensity:precipitationTier(rain)};
 if(type===5||type===6)return make(rain>=8?'23_schnee_4':rain>=3?'22_schnee_3':rain>=1?'21_schnee_2':'20_schnee_1',type===6?'Nassschnee':Number.isFinite(rain)?rain>=8?'Starker Schneefall':rain>=3?'Kräftiger Schneefall':rain>=1?'Mäßiger Schneefall':'Leichter Schneefall':'Schneefall',4,phaseSource);
 if(type===7)return make(rain>=4?'30_schneeregen_3':rain>0&&rain<1?'28_schneeregen_1':'29_schneeregen_2','Schneeregen',4,phaseSource);
 if(type===8)return make('31_graupel','Eiskörner',5,phaseSource);
 
 const snowFraction=modelSnowFraction(f,estimatePhase);
 if(!estimatePhase&&snowFraction===0&&rain>0)return make('69_niederschlag_unbestimmt','Überwiegend flüssiger Niederschlag',2,(f.d.model||'Modell')+' · kein aufgelöster Schnee-Wasseranteil; genaue Niederschlagsphase nicht bestimmbar');
 if(snowFraction>0&&rain>0){
  const source=(f.d.model||'Modell')+' · Schnee-Wasseräquivalent im Modellintervall';
  if(estimatePhase)return fromPhase(snowFraction>=.95?'snow':'mixed_interval',1,false,source,snowFraction>=.95?4:3);
   if(snowFraction>=.95)return make(rain>=2?'22_schnee_3':night?'64_schneefall_nacht':rain>=.5?'21_schnee_2':'20_schnee_1','Schneefall',4,source);
  return make('29_schneeregen_2',estimatePhase?'Regen und Schnee':'Regen und Schnee im Modellintervall',3,source);
 }
 if(Number.isFinite(rain)&&rain>0){
  if(estimatePhase){const estimate=forecastPhaseThermodynamics(f,snowFraction);if(estimate){const w=precipitationWeather(estimate.kind,rain,{night});return {...classify(w,estimate.kind==='freezing'?6:estimate.kind==='snow'?3:2,(f.d.model||'Modell')+' · '+estimate.reason),estimatedPhase:true};}
   return {...make('69_niederschlag_unbestimmt','Niederschlag · Art nicht sicher bestimmbar',rain>=4?4:2,'Modell-Niederschlagssumme · Keine belastbare Phasenzuordnung'),phaseUnavailable:true};
  }
  if(rain>=.1)return make('69_niederschlag_unbestimmt','Niederschlag im Modellintervall (Art nicht bestimmt)',rain>=4?4:2,'Modell-Niederschlagssumme');
 }
 const fog=fogCondition(f);if(fog)return fog;
 // For dry conditions use the actual numerical cloud fraction, not the
 // coarser weather-code category (which refers to the preceding hour).
 if(Number.isFinite(cloud))return {...cloudWeather(cloud,night),source:'Modell-Bewölkung'};
 if(Number.isInteger(ww)&&codes[ww])return make(...codes[ww],'DWD-Wettercode WW');
 return make(null,'Wetterzustand nicht verfügbar');
}
function dailyWeatherFrame(rows){
 const noonDistance=f=>Math.abs(+localTime(f.time,{hour:'2-digit',hourCycle:'h23'}).slice(0,2)-12);
 return rows.map(f=>({f,rank:frameWeather(f,true).rank,distance:noonDistance(f)})).sort((a,b)=>b.rank-a.rank||a.distance-b.distance)[0]?.f;
}
// A display tier describes intensity, never a six-/24-hour accumulation.
// A category seen in one model interval is not confirmed by a separate
// total. Keep unavailable phases neutral and explicitly distinguish showers.
const iconRainThresholds={1:[.1,1,3,8]};
function summaryPhase(w){
 const icon=w?.icon||'',name=w?.condition||'';
 // A specific model hint is not an independently confirmed phase.
 if(w?.phaseUnavailable)return 'unknown';
 if(w?.phase)return w.phase==='freezing_drizzle'?'freezing':w.phase;
 if(/überwiegend flüssiger niederschlag/i.test(name))return 'liquid_interval';
 if(/unbestimmt|nicht bestimmt|nicht bestätigt|unbekannt/i.test(icon+' '+name)&&/niederschlag/i.test(icon+' '+name))return 'unknown';
 if(/gefrierender_regen/.test(icon))return 'freezing';
 if(/gewitter/.test(icon))return 'storm';
 if(/hagel/.test(icon))return 'hail';
 if(/eiskörner/i.test(name))return 'pellets';
 if(/graupel/.test(icon))return 'graupel';
 if(/^regen und schnee(?:$| im (modellintervall|zeitraum|tagesverlauf))/i.test(name))return 'mixed_interval';
 if(/schneeregen/.test(icon))return 'mixed';
 if(/schnee/.test(icon))return 'snow';
 if(/regen mit (?:nieselregen|sprühregen)/i.test(name))return 'rain';
 if(/sprühregen|nieselregen/i.test(name))return 'drizzle';
 if(/regen|schauer/.test(icon))return 'rain';
 return 'unknown';
}
function displayPrecipPhase(kind,tier,showers=false,night=false,rate=NaN){
 return precipitationWeather(kind,rate,{tier,showers,night,drizzleIntensity:true});
}
// The source-bound native D2 hourly snowfall ledger contains additional
// solid water information even when the point WW code describes ordinary
// rain. Use the same exact interval evidence that determines Neuschnee;
// never claim simultaneous sleet or temporal ordering from its water mass.
function forecastIntervalWeather(r){
 const w=frameWeather(r.frame,true);
 if(r.estimated||r.hours!==1||!['rain','drizzle'].includes(summaryPhase(w))||typeof forecastD2SnowProofWater!=='function')return w;
 const f=r.frame,b=r.before;
 if(!Number.isFinite(r.start)||!Number.isFinite(r.end)||b?.time!==r.start||f?.time!==r.end||r.end-r.start!==3600000||!Number.isFinite(r.amount)||r.amount<=0)return w;
 const solid=forecastD2SnowProofWater(r),scale=id=>f.d?.scales?.[id]??.1,solidTol=scale('snowGspTotal')+scale('snowConTotal'),liquidTol=precipitationWaterTolerance(f,true);
 if(!Number.isFinite(solid)||solid<=solidTol+1e-8||r.amount-solid<=liquidTol)return w;
 const fraction=solid/r.amount,phase=precipitationWeather('mixed_interval',r.amount,{tier:precipitationTier(r.amount),showers:false,night:false,drizzleIntensity:true});
 return {...w,...phase,rank:Math.max(w.rank||0,3),source:[w.source,'Stündlicher, quellgebundener Schnee-Wasseranteil aus ICON-D2 · Reihenfolge innerhalb der Stunde nicht aufgelöst'].filter(Boolean).join(' · '),solidWaterFraction:fraction,representativePhase:fraction>.5?'snow':'rain',representativeIntensity:phase.intensity};
}
function forecastIcon(rows,total,hours,cloud=NaN,night=false){
 const entries=rows.map(r=>({...r,w:forecastIntervalWeather(r)})),valid=entries.filter(r=>r.w.icon),wet=entries.filter(r=>r.amount>0&&Number.isFinite(r.hours)&&r.hours>0),special=valid.filter(r=>/gewitter|gefrierender_regen/.test(r.w.icon)&&r.amount>0&&!r.w.estimatedPhase);
 const make=(icon,condition)=>({icon,condition,source:'Ortsprognose · '+hours+' h'});
 if(special.length){
  const chosen=special.sort((a,b)=>b.w.rank-a.w.rank)[0],w=chosen.w,
   availableFamilies=new Set(entries.filter(r=>Number.isFinite(r.amount)&&r.hours>0).map(r=>r.family).filter(Boolean)),
   agree=new Set(special.filter(r=>summaryPhase(r.w)===summaryPhase(w)).map(r=>r.family).filter(Boolean));
  // Retain a possible high-impact phase, but distinguish the explicit
  // model endpoint and its validity from the representative period. Dry
  // independent families are part of uncertainty, not phase confirmation.
  const frame=chosen.frame,origin=frame?.d,endpoint=Number.isFinite(frame?.time)?new Date(frame.time).toISOString():null;
  const source=['Ortsprognose · '+hours+' h',w.source,origin?.model&&origin.run?origin.model+' · Lauf '+origin.run:null,endpoint?'Modellzeit '+endpoint:null,chosen.estimated?'Zeitliche Zuordnung im Modellintervall geschätzt':null,availableFamilies.size>1&&agree.size<=availableFamilies.size/2?(agree.size===1?'Einzelnes Modellsignal, nicht familienübergreifend bestätigt':agree.size+' von '+availableFamilies.size+' Modellfamilien; nicht mehrheitlich bestätigt'):null].filter(Boolean).join(' · ');
  return {...w,...make(w.icon,w.condition),source};
 }
 const amount=Number.isFinite(total)?total:NaN;
 if(Number.isFinite(amount)&&amount>0){
  const hasRain=wet.some(r=>summaryPhase(r.w)==='rain');
  const votePhase=w=>{const k=summaryPhase(w);return hasRain&&k==='drizzle'?'rain':k;};
  const known=r=>!['unknown','liquid_interval'].includes(votePhase(r.w));
  const strength=r=>r.w.estimatedPhase?0.5:1;
  const familyKey=r=>r.family||'primary';
  const rankedPhases=rows=>{
   const families=new Map(),ranked=new Map();
   for(const r of rows){
    const key=familyKey(r),g=families.get(key)||{amount:0,phases:new Map()};families.set(key,g);
    g.amount+=r.amount;
    if(!known(r))continue;
    const k=votePhase(r.w);g.phases.set(k,(g.phases.get(k)||0)+r.amount*strength(r));
    const a=ranked.get(k)||{kind:k,list:[],amount:0,score:0};a.list.push(r);a.amount+=r.amount;ranked.set(k,a);
   }
   for(const family of families.values())for(const [k,v] of family.phases)ranked.get(k).score+=v/family.amount;
   return [...ranked.values()].sort((a,b)=>b.score-a.score||b.amount-a.amount||a.kind.localeCompare(b.kind));
  };
  const ranked=rankedPhases(wet),top=ranked[0],ties=ranked.filter(r=>top&&Math.abs(top.score-r.score)<1e-8&&Math.abs(top.amount-r.amount)<1e-8);
  const primary=ties.filter(r=>r.list.some(v=>v.primaryPhase===true)),selected=ties.length>1&&primary.length===1?primary[0]:top,kind=ties.length>1&&primary.length!==1?'unknown':selected?.kind||'unknown';
  const families=new Set(wet.map(familyKey)),familyEvidence=families.size>1;
  const temporal=wet.filter(r=>Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.end>r.start);
  const edges=[...new Set(temporal.flatMap(r=>[r.start,r.end]))].sort((a,b)=>a-b);
  let rainMass=0,snowMass=0,mixedMass=0,mixedRain=0,mixedSnow=0,mixedUnknown=0;
  for(let i=1;i<edges.length;i++){
   const start=edges[i-1],end=edges[i],active=temporal.filter(r=>r.start<=start&&r.end>=end).map(r=>({...r,amount:r.amount*(end-start)/(r.end-r.start)}));
   const phases=rankedPhases(active),winner=phases[0];
   if(!winner||phases[1]&&winner.score<=phases[1].score+1e-8)continue;
   if(['rain','drizzle'].includes(winner.kind))rainMass+=winner.amount;
   if(winner.kind==='snow')snowMass+=winner.amount;
   if(winner.kind==='mixed_interval'){mixedMass+=winner.amount;for(const r of winner.list){const fraction=r.w.solidWaterFraction;if(Number.isFinite(fraction)&&fraction>=0&&fraction<=1){mixedRain+=r.amount*(1-fraction);mixedSnow+=r.amount*fraction;}else mixedUnknown+=r.amount;}}
  }
  const significant=mass=>mass>=.1&&mass>=amount*.05;
  if((significant(rainMass)&&significant(snowMass))||significant(mixedMass)&&significant(rainMass+mixedMass)&&significant(snowMass+mixedMass))
   {const rates=wet.filter(r=>['rain','drizzle','snow','mixed_interval'].includes(votePhase(r.w))).map(r=>({rate:(r.originalAmount??r.amount)/r.hours,duration:r.hours*(r.weight??1)})).sort((a,b)=>a.rate-b.rate);let elapsed=0,rate=NaN;const mid=rates.reduce((n,r)=>n+r.duration,0)/2;for(const r of rates){elapsed+=r.duration;rate=r.rate;if(elapsed>=mid)break;}const w=precipitationWeather('mixed_interval',rate);
   const liquid=rainMass+mixedRain,solid=snowMass+mixedSnow;const unresolved=familyEvidence?mixedUnknown:Math.max(mixedUnknown,amount-liquid-solid),temporalPhaseChange=significant(rainMass)&&significant(snowMass),phaseSources=[...new Set(wet.filter(r=>votePhase(r.w)==='mixed_interval').map(r=>r.w.source).filter(Boolean))];return {...w,...(Math.max(liquid,solid)>unresolved?{representativePhase:liquid>=solid?'rain':'snow',representativeIntensity:w.intensity}:{}),phaseWater:{rain:liquid,snow:solid,unknown:unresolved},temporalPhaseChange,source:['Ortsprognose · '+hours+' h',temporalPhaseChange?'Zeitlich aufgelöste Regen- und Schneesignale; Phasenbestschätzung':'Regen- und Schneesignale im selben Modellzeitraum; Reihenfolge nicht aufgelöst',...phaseSources].join(' · ')};}
  const list=kind==='unknown'?wet:selected.list,rateRows=list.map(r=>({rate:(Number.isFinite(r.originalAmount)?r.originalAmount:r.amount)/r.hours,hours:r.hours*(r.weight??1)})).sort((a,b)=>a.rate-b.rate),duration=rateRows.reduce((n,r)=>n+r.hours,0);
  let covered=0,typical=0;for(const r of rateRows){covered+=r.hours;typical=r.rate;if(covered>=duration/2)break;}
  const tier=precipitationTier(typical);
  const showers=list.filter(r=>/schauer/.test(r.w.icon||'')).reduce((n,r)=>n+r.hours*(r.weight??1),0)>duration*.5;
  const result=displayPrecipPhase(kind,tier,showers,night,typical),peak=Math.max(0,...rateRows.map(r=>r.rate));
  const higher=peak>=8&&peak>=typical*3&&rateRows.length>1;
  const phaseSources=[...new Set(list.map(r=>r.w.source).filter(Boolean))];
  const phaseDetail=kind==='unknown'?' · Keine belastbare Phasengrundlage':(familyEvidence?' · Phasenbestschätzung: '+selected.score.toFixed(2)+' von '+families.size+' gewichteten nassen Familienbeiträgen':'')+(list.some(r=>r.w.estimatedPhase)?' · Thermodynamische Abschätzung':'')+(ranked.length>1?' · Abweichende Phasensignale vorhanden':'')+(ties.length>1&&primary.length===1?' · Gleichstand: maßgebliches Ortsmodell':'');
  const representation=kind==='mixed_interval'?list.reduce((q,r)=>Number.isFinite(r.w.solidWaterFraction)?{...q,rain:q.rain+r.amount*(1-r.w.solidWaterFraction),snow:q.snow+r.amount*r.w.solidWaterFraction}:{...q,unknown:q.unknown+r.amount},{rain:0,snow:0,unknown:0}):null;
  const representativePhase=representation&&Math.max(representation.rain,representation.snow)>representation.unknown?(representation.rain>=representation.snow?'rain':'snow'):null;
  return {...make(result.icon,result.condition),phase:result.phase,intensity:result.intensity,showers:result.showers,...(representativePhase?{representativePhase,representativeIntensity:result.intensity,phaseWater:representation}:{}),source:'Ortsprognose · '+hours+' h'+(phaseSources.length?' · '+phaseSources.join(' / '):'')+phaseDetail+(higher?' · zeitweise intensiver':'') ,...(result.phaseUnavailable?{phaseUnavailable:true}:{})};
 }
 if(!Number.isFinite(amount)){const w=valid.sort((a,b)=>b.hours-a.hours||b.w.rank-a.w.rank)[0]?.w;return w?{...w,source:[w.source,'Niederschlagsmenge nicht verfügbar'].filter(Boolean).join(' · ')}:make(null,'Wetterzustand nicht verfügbar');}
 const fog=valid.filter(r=>/nebel|dunst/.test(r.w.icon));if(fog.reduce((s,r)=>s+r.hours*(r.weight??1),0)>=hours/2)return make(fog.sort((a,b)=>b.w.rank-a.w.rank)[0].w.icon,fog[0].w.condition);
 if(!Number.isFinite(cloud))return make(null,'Wetterzustand nicht verfügbar');
 const sky=cloudWeather(cloud,night);return make(sky.icon,sky.condition);
}
const HOUR_MS=3600000,DAY_MS=24*HOUR_MS;
const utcDayStart=t=>Math.floor(t/DAY_MS)*DAY_MS;
const utcTime=(t,opts={})=>new Date(t).toLocaleString('de-DE',{...opts,timeZone:'UTC'});
const utcHour=t=>String(new Date(t).getUTCHours()).padStart(2,'0');
const intervalLabel=(a,b)=>utcHour(a)+'–'+utcHour(b);
const localIntervalLabel=(a,b)=>localTime(a,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})+'–'+localTime(b,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
// Civil intervals are converted to UTC only at their boundaries. A local
// day may be 23, 24 or 25 hours (and other lengths elsewhere).
const zoneOffsets=new Map(),civilBoundaryCache=new Map();
function offsetAt(actual,zone){
 let format=zoneOffsets.get(zone);
 if(!format){format=new Intl.DateTimeFormat('en-GB',{timeZone:zone,timeZoneName:'longOffset'});zoneOffsets.set(zone,format)}
 const value=format.formatToParts(actual).find(p=>p.type==='timeZoneName')?.value,match=/GMT([+-])(\d\d):(\d\d)(?::(\d\d))?/.exec(value);
 return match?(match[1]==='-'?-1:1)*(+match[2]*3600000 + +match[3]*60000 + +(match[4]||0)*1000):0;
}
function civilBoundary(nominal,zone){
 const key=zone+'/'+nominal;if(civilBoundaryCache.has(key))return civilBoundaryCache.get(key);
 // Consider both sides of any DST jump. Choose the earlier repeated
 // instant; for a missing wall time use the compatible post-gap instant.
 const offsets=[...new Set([-36,-12,0,12,36].map(h=>offsetAt(nominal+h*HOUR_MS,zone)))];
 const candidates=offsets.map(offset=>nominal-offset).sort((a,b)=>a-b);
 const exact=candidates.find(t=>t+offsetAt(t,zone)===nominal);
 const boundary=exact??candidates.find(t=>t+offsetAt(t,zone)>nominal)??candidates.at(-1);
 if(civilBoundaryCache.size>=512)civilBoundaryCache.delete(civilBoundaryCache.keys().next().value);
 civilBoundaryCache.set(key,boundary);return boundary;
}
function localBoundary(t,offset=0,hour=0,zone=selectedTimeZone()){
 const [y,m,d]=localDay(t,zone).split('-').map(Number);
 return civilBoundary(Date.UTC(y,m-1,d+offset,hour),zone);
}
function dailyBoundaries(now,offset,zone=selectedTimeZone()){
 const [y,m,d]=localDay(now,zone).split('-').map(Number);
 return [0,6,12,18,24].map(h=>civilBoundary(Date.UTC(y,m-1,d+offset,h),zone));
}
const frameAt=(d,point,time)=>{
 const run=Date.parse(d.run),step=d.hours[1],h=(time-run)/HOUR_MS,lo=Math.floor(h/step)*step,hi=Math.ceil(h/step)*step;
 if(!d.hours.includes(lo)||!d.hours.includes(hi))return null;
 const native=hour=>({d,point,hour,time:run+hour*HOUR_MS});
 if(lo===hi)return native(lo);
 return {d,point,time,interpolated:true,before:native(lo),after:native(hi),fraction:(h-lo)/(hi-lo)};
};
function forecastCandidates(start,end,now,point=null){
 return (start-now>=120*HOUR_MS?longForecastPriority:forecastPriority).flatMap(model=>{
  if(model==='ICON-D2'&&end>now+48*HOUR_MS)return [];
  const available=locationRuns(model,point).filter(d=>Date.parse(d.run)<=Math.min(now,start)&&now-Date.parse(d.run)<=modelAgeLimit(model)*HOUR_MS&&Date.parse(d.run)+d.hours.at(-1)*HOUR_MS>=end);
  // Prefer the most recent eligible run; hourly resolution breaks same-run ties.
  return available.sort((a,b)=>Date.parse(b.run)-Date.parse(a.run)||a.hours[1]-b.hours[1]);
 });
}
// Fresh snowfall is an interval accumulation, never a change in snow cover.
// Snow water (mm) is converted to fresh snow (cm) with a deliberately rough
// temperature-dependent ratio; settling, melting and crystal type are uncertain.
// Read the already validated, bounded regional D2 source proof only from
// the existing cache. The proof encodes hourly model snow depth with the
// warning ratio at the ending temperature. Recover *integer* solid-water
// mass before applying the existing forecast ratio. No fetch, no mixing of
// runs/cells, no extrapolated hourly solid mass, no warning decision changes.
function forecastD2SnowProofWater(r){
 const f=r?.frame,b=r?.before,d=f?.d;
 if(!d?.pointNative||d.model!=='ICON-D2'||!d.grid||!d.sourceGrid||d.grid.nx!==1||d.grid.ny!==1||r.hours!==1||b?.d!==d||f.hour!==b.hour+1||!Number.isInteger(f.hour)||f.hour<1||f.hour>48||!f.point||!d.pointLocation||pointKey(f.point)!==pointKey(d.pointLocation)||typeof snowLedgers==='undefined')return null;
 const endpoint=frameVal(f,'temp2'),packed=Math.round(endpoint*10),scale=d.scales?.temp2;
 if(!Number.isFinite(endpoint)||scale!==.1||Math.abs(endpoint-packed/10)>1e-8)return null;
 const rainA=frameVal(b,'rainTotal'),rainB=frameVal(f,'rainTotal'),rain=rainB-rainA;
 if(![rainA,rainB,rain].every(Number.isFinite)||rainA<0||rainB<rainA||!Number.isFinite(r.amount)||Math.abs(rain-r.amount)>1e-7)return null;
 let water=null;
 for(const proof of snowLedgers.values()){
  const g=proof.grid,s=proof.sourceGrid,gen=Date.parse(proof.generated),run=Date.parse(d.run);
  if(proof.quantitySourceProduct!=='icon-d2-native-hourly-snow-proof'||!proof.snowLedgerOnly||!d2ProofIdentity(proof.snowLedgerSource)||proof.pointKey!==pointKey(f.point)||Date.parse(proof.run)!==run||!Number.isFinite(gen)||gen<run||gen>Date.now()||!g||!s||g.step!==d.grid.step||!['type','mapping','uuid','maxDistanceKm'].every(k=>s[k]===d.sourceGrid[k])||!Array.isArray(proof.gridPoint)||proof.gridPoint.length!==2||Math.abs(proof.gridPoint[0]-d.grid.west)>1e-8||Math.abs(proof.gridPoint[1]-d.grid.south)>1e-8||!Array.isArray(proof.hourlySnowCM)||proof.hourlySnowCM.length!==48)continue;
  const cm=proof.hourlySnowCM[f.hour-1];if(!Number.isFinite(cm)||cm<0)continue;
  const factor=Math.max(100,Math.min(400,175-3*packed)),units=cm/.0004/factor,integer=Math.round(units),solid=integer*.1;
  if(Math.abs(units-integer)>1e-7||solid<0||solid>rain+precipitationWaterTolerance(f,true))continue;
  if(water!==null&&Math.abs(water-solid)>1e-7)return null;
  water=solid;
 }
 // Equal packed rain-total endpoints can conceal <0.1mm water under the
 // validated np.rint encoding; a positive packed solid delta is not a
 // usable exact increment. Distinguish it from missing source proof.
 return rain===0&&water>0?NaN:water;
}
function boundedD2SnowPacking(r){
 // The native ICON packer rounds values to the nearest 0.1 mm. Equal
 // cumulative endpoints permit at most 0.1 mm true water in the interval.
 // The established 16:1 upper snow ratio gives at most 0.16 cm, not zero.
 return r?.frame?.d?.grid?.scale===.1&&r?.frame?.d?.scales?.rainTotal===.1&&Number.isNaN(forecastD2SnowProofWater(r))?0.16:NaN;
}
function newSnowInterval(r,waterOnly=false,useForecastProof=false){
 // Hourly ICON point packets publish cumulative SWE every three hours, even
 // when hourly precipitation and WW are available. Recover the same-run
 // solid-water mass from those anchors; the hourly partition is estimated,
 // never an additional accumulation or an extrapolation from endpoint WW.
 // null means no suitable anchor, NaN means a contradictory/missing ledger.
 function iconHourlySnowWater(r){
  const f=r.frame,b=r.before,ds=f?.d;
  if(!b||b.d!==ds||!['ICON-D2','ICON-EU'].includes(ds?.model)||ds.hours?.[1]!==1||r.hours!==1||f.hour!==b.hour+1)return null;
  const at=h=>({...f,hour:h,time:Date.parse(ds.run)+h*3600000});
  const value=(h,id)=>frameVal(at(h),id);
  const solid=h=>{const x=value(h,'snowWaterTotal'),g=value(h,'snowGspTotal'),c=value(h,'snowConTotal');return Number.isFinite(x)&&x>=0?x:Number.isFinite(g)&&g>=0&&Number.isFinite(c)&&c>=0?g+c:NaN;};
  const has=h=>Number.isFinite(solid(h));
  const lo=ds.hours.filter(h=>h<=b.hour&&has(h)).at(-1),hi=ds.hours.find(h=>h>=f.hour&&has(h));
  if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi-lo>3||hi<=lo)return null;
  // Both anchor values must come from the same field representation.
  const totals=[value(lo,'snowWaterTotal'),value(hi,'snowWaterTotal')],g=[value(lo,'snowGspTotal'),value(hi,'snowGspTotal')],c=[value(lo,'snowConTotal'),value(hi,'snowConTotal')];
  const valid=a=>a.every(v=>Number.isFinite(v)&&v>=0);
  const totalField=valid(totals),water=totalField?totals[1]-totals[0]:valid(g)&&valid(c)?g[1]+c[1]-g[0]-c[0]:NaN;
  if(!Number.isFinite(water)||water<-.05)return NaN;
  const intervals=[];let all=0,eligible=0;
  for(let h=lo+1;h<=hi;h++){
   const a=value(h-1,'rainTotal'),z=value(h,'rainTotal'),ww=value(h,'ww');
   if(!Number.isFinite(a)||!Number.isFinite(z)||a<0||z<0||z-a<-.05)return NaN;
   const amount=Math.max(0,z-a),liquid=ww>=50&&ww<=67||[80,81,82].includes(ww);
   intervals.push({h,amount,liquid});all+=amount;if(!liquid)eligible+=amount;
  }
  if(water>all+precipitationWaterTolerance(f,!totalField)||water>eligible+precipitationWaterTolerance(f,!totalField)||water>0&&eligible===0)return NaN;
  const interval=intervals.find(x=>x.h===f.hour);if(!interval)return NaN;
  return interval.liquid||water<=0?0:Math.min(water,eligible)*interval.amount/eligible;
 }

 const f=r.frame,b=r.before||{...f,hour:f?.hour-r.hours,time:r.start};
 if(!f?.d||b.d!==f.d||!(r.hours>0))return NaN;
 const delta=id=>{const a=frameVal(b,id),z=frameVal(f,id);return a>=0&&z>=0&&z-a>=-.05?Math.max(0,z-a):NaN};
 const total=delta('snowWaterTotal'),components=delta('snowGspTotal')+delta('snowConTotal');
 const nativeMass=r.hours===1&&r.start===b.time&&r.end===f.time&&typeof nativeMassForFrame==='function'?nativeMassForFrame(f,b):null;
 if(nativeMass&&(!Number.isFinite(r.amount)||Math.abs(r.amount-nativeMass[0])>=1e-8))return NaN;
 let water=nativeMass?nativeMass[1]:Number.isFinite(total)?total:components;
 if(useForecastProof&&!Number.isFinite(water)){
  const proven=forecastD2SnowProofWater(r);
  if(Number.isNaN(proven))return NaN;
  if(proven!==null)water=proven;
 }
 if(!Number.isFinite(water)){
  const anchored=iconHourlySnowWater(r);
  if(anchored!==null){if(!Number.isFinite(anchored))return NaN;water=anchored;}
 }
 if(!Number.isFinite(water)){
  if(r.amount===0)return 0;
  if(!Number.isFinite(r.amount)||r.amount<0)return NaN;
  const ww=frameVal(f,'ww'),type=frameVal(f,'ptype');
  if([68,69,83,84].includes(ww)||type===7)return NaN;
  if([70,71,72,73,74,75,77,85,86].includes(ww))water=r.amount;
  else if(ww>=50&&ww<=67||[80,81,82].includes(ww))return 0;
  else if(type===5||type===6)water=r.amount;
  else if([1,3,8,12].includes(type))return 0;
  else return NaN; // mixed/unknown phase: no invented snow fraction
 }
 // A solid-water increment cannot exceed the total water increment from the
 // same model interval. Reject inconsistent fields instead of creating snow.
 const allWater=nativeMass&&Math.abs(r.amount-nativeMass[0])<1e-8?nativeMass[0]:delta('rainTotal');
 if(Number.isFinite(allWater)&&Number.isFinite(water)){
  if(allWater===0&&water>0)return NaN; // sub-resolution contradictory totals; unknown, not zero
  const tolerance=precipitationWaterTolerance(f,!Number.isFinite(total)&&Number.isFinite(components));
  if(water>allWater+tolerance)return NaN;
  water=Math.min(water,allWater);
 }
 if(waterOnly||water===0)return water;
 const temps=[frameVal(b,'temp2'),frameVal(f,'temp2')].filter(Number.isFinite);
 if(!temps.length)return NaN;
 const t=temps.reduce((s,v)=>s+v,0)/temps.length;
 const ratio=Math.max(4,Math.min(16,7-t*1.2)); // e.g. wet 7:1 at 0°C
 return water*ratio/10;
}
// A source-bound, model-only estimate is distinct from the fused radar water.
// Use only complete future native hourly endpoints, never prorate an elapsed
// interval, substitute a snowpack field, or infer solid mass from a WW code.
function nativeSnowModelEstimate(p,start,end,now,allowCurrent=false){
 if(!((start>=now||allowCurrent&&start<=now&&end>now)&&end-start===HOUR_MS&&p?.step===1&&p.start===start&&p.end===end&&p.nativeIntervals?.length===1))return null;
 const r=p.nativeIntervals[0],f=r.frame,b=r.before,d=f?.d,run=Date.parse(d?.run),generated=Date.parse(d?.generated);
 if(!d||p.data!==d||b?.d!==d||f.interpolated||b.interpolated||!Array.isArray(f.point)||f.point.length!==2||!f.point.every(Number.isFinite)||!Array.isArray(b.point)||b.point.length!==2||!b.point.every((v,i)=>v===f.point[i])||r.start!==start||r.end!==end||r.hours!==1||f.hour!==b.hour+1||f.time!==end||b.time!==start||!Number.isFinite(run)||run>Math.min(now,start)||!Number.isFinite(generated)||generated<run||generated>(allowCurrent&&start<now&&now<end?now:Math.min(now,start))||!Number.isFinite(p.rain)||p.rain<0||now-run>modelAgeLimit(d.model)*HOUR_MS)return null;
 const scale=id=>{const s=d.scales?.[id];return Number.isFinite(s)&&s>0?s:NaN;};
 const delta=id=>{const a=frameVal(b,id),z=frameVal(f,id);return Number.isFinite(a)&&Number.isFinite(z)&&a>=0&&z>=a?z-a:NaN;};
 const sourceMass=typeof nativeMassForFrame==='function'?nativeMassForFrame(f,b):null,total=sourceMass?sourceMass[0]:delta('rainTotal'),rainScale=scale('rainTotal');if(!Number.isFinite(total)||!Number.isFinite(rainScale)||!Number.isFinite(r.amount)||Math.abs(total-p.rain)>1e-7||Math.abs(total-r.amount)>1e-7)return null;
 const snow=delta('snowWaterTotal'),g=delta('snowGspTotal'),c=delta('snowConTotal'),components=g+c,componentScale=scale('snowGspTotal')+scale('snowConTotal'),totalScale=scale('snowWaterTotal');
 if(Number.isFinite(snow)&&Number.isFinite(components)&&(!Number.isFinite(totalScale+componentScale)||Math.abs(snow-components)>totalScale+componentScale+1e-8))return null;
 let water=sourceMass?sourceMass[1]:Number.isFinite(snow)?snow:components,error=sourceMass?componentScale:Number.isFinite(snow)?totalScale:componentScale,method=sourceMass?'originaler stündlicher ICON-D2-Wasseranteil':Number.isFinite(snow)?'explizites Schnee-Wasseräquivalent':'explizite feste Modellniederschlagsanteile';
 if(!Number.isFinite(water)){const proof=forecastD2SnowProofWater(r);if(!Number.isFinite(proof))return null;water=proof;error=.2;method='lauf- und rastergebundener D2-Schneenachweis';}
 if(!Number.isFinite(error)||water<0||water>total+rainScale+error+1e-8||total===0&&water>0)return null;
 const t0=frameVal(b,'temp2'),t1=frameVal(f,'temp2'),ground=[frameVal(b,'tground'),frameVal(f,'tground')].filter(Number.isFinite);
 if(![t0,t1].every(Number.isFinite))return null;
 const ratio=t=>Math.max(4,Math.min(16,7-t*1.2)); // existing temperature-dependent fresh-snow estimator
 const tPrecision=scale('temp2');if(!Number.isFinite(tPrecision))return null;
 const lo=Math.max(0,water-error)*ratio(Math.max(t0,t1)+tPrecision/2)/10,hi=Math.min(total+rainScale,water+error)*ratio(Math.min(t0,t1)-tPrecision/2)/10;
 if(![lo,hi].every(Number.isFinite)||hi<lo)return null;
 const sourceKey=JSON.stringify([d.model,d.run,d.generated,d.grid?.west,d.grid?.south,d.grid?.step,d.grid?.nx,d.grid?.ny,d.sourceGrid?.uuid,d.sourceGrid?.mapping,f.point]);
 const density=[ratio(Math.max(t0,t1)+tPrecision/2)/10,ratio(Math.min(t0,t1)-tPrecision/2)/10],fraction=total>0?[Math.max(0,water-error)/(total+rainScale),Math.min(1,(water+error)/Math.max(total-rainScale,1e-8))]:null;
 return {start,end,model:d.model,run:d.run,generated,sourceKey,range:[lo,hi],snowWater:water,modelWater:total,density,fraction,solidFraction:total>0?Math.min(1,water/total):null,temperature:[t0,t1],ground:ground.length?Math.max(...ground):null,method,estimateOnly:true,lateCurrent:generated>start};
}
function sumFreshSnow(values){return values.length&&values.every(Number.isFinite)?values.reduce((s,v)=>s+v,0):NaN}
function hourlyNewSnowWindow(hours,start,end){
 let cursor=start,sum=0;
 for(const h of hours){const a=Math.max(start,h.start),b=Math.min(end,h.end);if(b<=a)continue;
  if(a!==cursor||!Number.isFinite(h.newSnow))return NaN;
  sum+=h.newSnow*(b-a)/(h.end-h.start);cursor=b;
 }
 return cursor===end&&end>start?sum:NaN;
}
function periodNewSnow(p){
 if(!p||p.elapsedSection||p.historical||p.snowAmountUnknown)return NaN;
 if(p.periods?.length)return sumFreshSnow(p.periods.map(periodNewSnow));
 if(p.members?.length){const vals=p.members.map(periodNewSnow).filter(Number.isFinite);return sumFreshSnow(vals)/vals.length;}
 if(p.localHours?.length===(p.end-p.start)/HOUR_MS){const total=sumFreshSnow(p.localHours.map(h=>h.newSnow));if(Number.isFinite(total))return total;if(p.radarUsed||p.hasHistory)return NaN;}
 const intervals=p.nativeIntervals||[],start=p.start,end=p.end;
 let cursor=start,sum=0;
 for(const r of intervals){const a=Math.max(start,r.start),b=Math.min(end,r.end);if(b<=a)continue;
  if(a!==cursor)return NaN;const v=newSnowInterval(r,false,true);if(!Number.isFinite(v))return NaN;
  sum+=v*(b-a)/(r.end-r.start);cursor=b;
 }
 return cursor===end&&end>start?sum:NaN;
}
// Display buckets are rounded amount classes, not statistical confidence intervals.
const precipBands=[0,1,2,5,10,20,50,100,150,200,300,500,1000];
function quantityRange(lo,hi=lo,unit='mm'){
 if(!Number.isFinite(lo)||!Number.isFinite(hi)||lo<0||hi<lo)return 'Menge unklar';
 if(hi===0)return '0 '+unit;
 const lower=v=>v>=1000?Math.floor(v/100)*100:precipBands.filter(x=>x<=v).at(-1);
 const upper=(v,point)=>v>=1000?(point?Math.floor(v/100)+1:Math.ceil(v/100))*100:precipBands.find(x=>point?x>v:x>=v);
 return localFormat(lower(lo))+'–'+localFormat(upper(hi,lo===hi))+' '+unit;
}
// Display only: classify the unrounded forecast amount, never add display bands.
const forecastAmountBands=[0,.5,1,2,5,10,20,50,100,200,500];
function forecastAmountBand(value){
 if(!Number.isFinite(value)||value<0)return null;
 // Only remove binary floating-point noise at a display-class boundary.
 // All interval and day sums remain untouched; e.g. 0.9999999999999994
 // from native decimal fields represents the mathematically exact 1 mm.
 const boundary=forecastAmountBands.find(v=>v>0&&Math.abs(v-value)<=8*Number.EPSILON*Math.max(1,v,value));
 if(boundary!==undefined)value=boundary;
 const last=forecastAmountBands.at(-1);
 if(value>last)return '>'+localFormat(last);
 const upper=forecastAmountBands.findIndex(v=>v>value);
 const i=upper<0?forecastAmountBands.length-1:upper;
 return localFormat(forecastAmountBands[i-1],1)+'–'+localFormat(forecastAmountBands[i],1);
}
function forecastAmountText(value,unit='mm'){
 if(value===0)return '0 '+unit;
 const band=forecastAmountBand(value);
 return band===null?'Menge unklar':band.replace('>','&gt;')+' '+unit;
}
function forecastSnowAmountText(bounds){
 if(!bounds?.every(v=>Number.isFinite(v)&&v>=0)||bounds.length!==2||bounds[1]<bounds[0])return 'Menge unklar';
 const [lo,hi]=bounds;
 if(lo===hi)return forecastAmountText(lo,'cm');
 return forecastAmountBand(lo)===forecastAmountBand(hi)?forecastAmountText(hi,'cm')+' · unsicher':'Menge unsicher';
}
function addSnowBounds(values){return values.length&&values.every(v=>v&&v.every(Number.isFinite))?[values.reduce((s,v)=>s+v[0],0),values.reduce((s,v)=>s+v[1],0)]:null;}
function hourlySnowBoundsWindow(hours,start,end){
 let cursor=start,lo=0,hi=0;
 for(const h of hours){const a=Math.max(start,h.start),b=Math.min(end,h.end);if(b<=a)continue;const v=periodNewSnowBounds(h);
  if(a!==cursor||!v)return null;const fraction=(b-a)/(h.end-h.start);lo+=v[0]*fraction;hi+=v[1]*fraction;cursor=b;
 }
 return cursor===end&&end>start?[lo,hi]:null;
}
// Zero analysed water proves zero analysed new-snow contribution only
// for a complete, validated observation ledger. Neither an unobserved hour
// nor a rounded display band is evidence of no snowfall.
function completeDryObservedWater(p){
 if(p?.rain!==0)return false;
 if(p.elapsedSection&&p.closedRadarWaterComplete===true)return true;
 if(!p.historical||!Array.isArray(p.segments)||!p.segments.length||!(p.end>p.start))return false;
 let cursor=p.start;
 for(const row of p.segments){
  if(row.start!==cursor||!Number.isFinite(row.end)||row.end<=cursor||row.end>p.end||row.amount!==0||!['DWD RADOLAN RW','DWD RADOLAN RY'].includes(row.source))return false;
  cursor=row.end;
 }
 return cursor===p.end;
}
function validatedSnowTemperatureSpan(v){return Array.isArray(v)&&v.length&&v.every(t=>Number.isFinite(t)&&t>=-100&&t<=60)?[Math.min(...v),Math.max(...v)]:null;}
function historicalSnowAnalysis(h,allowPartial=false){
 if(!h?.historical||!(h.end>h.start)||h.end-h.start!==HOUR_MS||!(h.rain>0)||!h.segments?.length)return null;
 const rec=h.weather?.phaseRecord,a=rec?.archive,e=a?.evidence;if(!e||!a||!Number.isInteger(e.total)||e.total<=0||e.total>=65535||!(e.wet>0&&e.wet<=12)||a.wetFraction!==e.wet/12||!Array.isArray(rec.reports)||rec.reports.some(c=>![2,3,6,7].includes(c)))return null;
 // A complete co-timed RY classification can describe fractions of the
 // separate gauge-adjusted RW hour without adding or replacing either.
 let cursor=h.start,sum=0;for(const r of h.segments){if(r.start!==cursor||r.end<=cursor||r.end>h.end||!Number.isFinite(r.amount)||r.amount<0||!['DWD RADOLAN RW','DWD RADOLAN RY'].includes(r.source))return null;sum+=r.amount;cursor=r.end;}
 if(cursor!==h.end||Math.abs(sum-h.rain)>1e-8)return null;
 const snow=a.phase===7?e.total:a.winter?.snow??0,mixed=a.phase===6?e.total:a.winter?.mixed??0;
 if(![snow,mixed,e.rain,e.drizzle].every(v=>Number.isInteger(v)&&v>=0)||snow+mixed+e.rain+e.drizzle>e.total)return null;
 const unresolved=e.total-snow-mixed-e.rain-e.drizzle;
 // A small residual of demonstrably measured water does not erase the
 // observed snowfall. If at least 80% of the measured RY mass is explicitly
 // partitioned into snow/mixed/rain/drizzle and a winter signal exists,
 // bound the unclassified mass. Confirmed liquid is resolved, not missing.
 // A larger unresolved mass remains open except for the documented
 // sub-display-resolution bound on directly measured RY below.
 const unresolvedWater=h.rain*unresolved/e.total,onePackingIncrement=unresolved===1&&unresolvedWater<=.01+1e-10;
 const temp=validatedSnowTemperatureSpan(h.snowTemperatureSpan);
 const ratio=t=>Math.max(4,Math.min(16,7-t*1.2))/10;
 // When measured water is complete, the unresolved phase can alter a
 // temperature-dependent snow estimate only by its maximum solid-water
 // contribution. A sub-display-resolution bound is a defensible estimate
 // interval, not a phase guess or a confirmed measured snow depth.
 const exactWater=h.segments.length===12&&h.segments.every(r=>r.source==='DWD RADOLAN RY'&&r.end-r.start===300000)&&Math.abs(h.rain-e.total/100)<1e-8;
 const smallResidualBound=unresolved>0&&snow+mixed>0&&temp&&exactWater&&unresolvedWater*1.6<.25;
 const partial=unresolved>0&&snow+mixed+e.rain+e.drizzle<.8*e.total&&!onePackingIncrement&&!smallResidualBound;
 // A predominantly measured liquid hour does not prove zero snowfall when
 // a tiny part of the measured water has unclassified phase. Bound that
 // residual only, without diagnosing snow; carry the range to aggregation.
 // The .25 cm bound is half the smallest display increment, not a warning
 // criterion, and is evaluated before rounding using conservative density.
 const boundedLiquidResidual=unresolved>0&&snow+mixed===0&&temp&&e.rain+e.drizzle>=.8*e.total&&unresolvedWater*1.6<.25;
 if(e.incompatible&&!(snow+mixed>0)&&!boundedLiquidResidual)return null;
 if(unresolved>0&&(!(snow+mixed>0)&&!boundedLiquidResidual||partial&&!allowPartial))return null;
 if(rec.reports.some(c=>![...(e.rain+e.drizzle>0?[2,3]:[]),...(mixed>0?[6]:[]),...(snow>0?[7]:[])].includes(c)))return null;
 if(!(snow+mixed>0)&&!unresolved)return {range:[0,0],source:'Zeitgleiche RY/HymecNG-Flüssigphase',observedWater:h.rain};
 if(!temp)return null;
 return {range:[h.rain*snow/e.total*ratio(Math.max(...temp)),h.rain*(snow+mixed+(partial?0:unresolved))/e.total*ratio(Math.min(...temp))],source:'RADOLAN-Wasseräquivalent und RY/HymecNG-Phasenanteile · temperaturabhängige Neuschneeschätzung'+(partial?' · quantifizierter Winteranteil, Restphase offen':unresolved?' · phasenoffener Rest nur als Mengenobergrenze':''),observedWater:h.rain,unresolvedWater,partial};
}
function displaySnowBounds(p){
 if(!p)return null;if(!(p.end>p.start))return periodNewSnowBounds(p);
 if(p.historical)return completeDryObservedWater(p)?[0,0]:historicalSnowAnalysis(p)?.range||null;
 const children=p.periods?.length?p.periods:p.localHours?.length?p.localHours:null;
 if(children&&children.some(containsFusedSnow)){
  let cursor=p.start;const bounds=[];for(const h of children){if(h.start!==cursor||h.end<=cursor||h.end>p.end)return null;bounds.push(displaySnowBounds(h));cursor=h.end;}return cursor===p.end?addSnowBounds(bounds):null;
 }
 if(p.fusedSnowEstimate?.partial)return null;
 return p.fusedSnowEstimate?.range||(!p.radarUsed&&!p.hasHistory&&p.modelSnowEstimate?.start===p.start&&p.modelSnowEstimate?.end===p.end?p.modelSnowEstimate.range:null)||periodNewSnowBounds(p);
}
function displaySnowRange(bounds,wholeCm=false){
 if(!bounds?.every(Number.isFinite)||bounds.length!==2||bounds[0]<0||bounds[1]<bounds[0])return 'Menge unklar';
 const [lo,hi]=bounds;if(hi===0)return '0 cm';const step=wholeCm&&hi>=1.5&&hi<=20?1:hi<=5?.5:hi<=20?1:5,lower=Math.round(lo/step)*step,upper=Math.round(hi/step)*step;if(upper===0)return 'unter '+localFormat(step,1)+' cm';return lower===upper?localFormat(upper,1)+' cm':localFormat(lower,1)+'–'+localFormat(upper,1)+' cm';
}
function displaySnowWindow(hours,start,end){
 let cursor=start,lo=0,hi=0;for(const h of hours){const a=Math.max(start,h.start),b=Math.min(end,h.end);if(b<=a)continue;if(a!==cursor)return null;
  if(h.fusedSnowEstimate?.rows?.length){let t=a;for(const r of h.fusedSnowEstimate.rows){const x=Math.max(a,r.start),z=Math.min(b,r.end);if(z<=x)continue;if(x!==t||!r.range?.every(Number.isFinite))return null;const k=(z-x)/(r.end-r.start);lo+=r.range[0]*k;hi+=r.range[1]*k;t=z;}if(t!==b)return null;}
  else{const v=displaySnowBounds(h);if(!v)return null;const k=(b-a)/(h.end-h.start);lo+=v[0]*k;hi+=v[1]*k;}cursor=b;
 }return cursor===end&&end>start?[lo,hi]:null;
}
function periodNewSnowBounds(p){
 if(!p)return null;
 if(p.elapsedSection||p.historical)return completeDryObservedWater(p)?[0,0]:null;
 if(p.snowAmountUnknown)return null;
 if(p.hasHistory){const total=addSnowBounds((p.localHours||[]).map(periodNewSnowBounds));return total;}
 if(p.newSnowBounds)return p.newSnowBounds;
 if(Number.isFinite(p.newSnow))return [p.newSnow,p.newSnow];
 if(p.periods?.length){const total=addSnowBounds(p.periods.map(periodNewSnowBounds));if(total||p.periods.some(s=>s.elapsedSection||s.hasHistory||s.radarUsed||s.snowAmountUnknown))return total;}
 if(p.members?.length){const members=p.members.map(periodNewSnowBounds).filter(Boolean);if(members.length){const total=addSnowBounds(members);return total.map(v=>v/members.length);}}
 if(p.localHours?.length===(p.end-p.start)/HOUR_MS){const total=addSnowBounds(p.localHours.map(periodNewSnowBounds));if(total)return total;if(p.radarUsed||p.hasHistory)return null;}
 let cursor=p.start,lo=0,hi=0;
 for(const r of p.nativeIntervals||[]){const a=Math.max(p.start,r.start),b=Math.min(p.end,r.end);if(b<=a)continue;
  if(a!==cursor)break;
  const v=newSnowInterval(r,false,true),fraction=(b-a)/(r.end-r.start);
  if(Number.isFinite(v)){lo+=v*fraction;hi+=v*fraction;}
  else if(Number.isFinite(boundedD2SnowPacking(r))){hi+=boundedD2SnowPacking(r);}
  else if(Number.isFinite(r.amount)&&r.amount>=0){hi+=r.amount*1.6*fraction;}
  else break;
  cursor=b;
 }
 if(cursor===p.end&&p.end>p.start)return [lo,hi];
 // If only the total precipitation is known, show a conservative possible
 // amount class rather than treating unknown snow phase as zero snowfall.
 return Number.isFinite(p.rain)&&p.rain>=0?[0,p.rain*1.6]:null;
}
function snowfallText(cm){const bounds=Array.isArray(cm)?cm:[cm,cm];return quantityRange(bounds[0],bounds[1],'cm');}
// A possible maximum inferred from a fixed snow/water ratio is not an
// event amount. Preserve the model-estimated contribution of resolved
// intervals and identify the unresolved windows without inventing a total.
function validDisplaySnowEstimate(e,start,end){
 return !!e&&e.estimateOnly===true&&e.start===start&&e.end===end&&typeof e.sourceKey==='string'&&e.sourceKey.length>0&&Array.isArray(e.range)&&e.range.length===2&&e.range.every(Number.isFinite)&&e.range[0]>=0&&e.range[1]>=e.range[0];
}
function forecastSnowCoverage(p){
 if(!p||!(p.end>p.start))return null;
 const unknown=(start,end)=>({start,end,amount:NaN});
 const rows=[];
 // A history/nowcast flag on a parent is not a gap for every child.
 // Keep disjoint, independently resolved hours, even if a different hour
 // lacks snowfall depth. Never fall back to the full model for wet radar.
 if(p.elapsedSection||p.historical){const a=historicalSnowAnalysis(p,true);if(completeDryObservedWater(p))rows.push({start:p.start,end:p.end,amount:0,observedDry:true});else if(a)rows.push({start:p.start,end:p.end,amount:a.range[0],range:a.range,fused:true,observedAnalysis:true,partialPhase:a.partial===true,unresolvedWater:a.unresolvedWater});else if(p.elapsedSection&&p.closedRadarWaterComplete&&p.localHours?.length){for(const h of p.localHours){const part=forecastSnowCoverage(h);rows.push(...(part?.rows||[unknown(h.start,h.end)]));}}else rows.push(unknown(p.start,p.end));}
 else if(p.periods?.length){
  for(const q of p.periods){const part=forecastSnowCoverage(q);rows.push(...(part?.rows||[unknown(q.start,q.end)]));}
 }else if(p.localHours?.length){
  for(const h of p.localHours){const part=forecastSnowCoverage(h);rows.push(...(part?.rows||[unknown(h.start,h.end)]));}
 }else if(p.hasHistory||p.members?.length){rows.push(unknown(p.start,p.end));}
 // The legacy model-only calculation can be unknown even when the
 // separate exact-interval fused estimate exists. Keep proved quantities
 // before testing that legacy flag; do not make a resolved hour disappear
 // just because some other hour is genuinely incomplete.
 else if(validDisplaySnowEstimate(p.fusedSnowEstimate,p.start,p.end)){const e=p.fusedSnowEstimate;if(e.partial){for(const r of e.rows)rows.push(r.range?.every(Number.isFinite)?{start:r.start,end:r.end,amount:r.range[0],range:r.range,fused:true}:unknown(r.start,r.end));}else rows.push({start:p.start,end:p.end,amount:e.range[0],range:e.range,fused:true});}
 else if(!p.radarUsed&&!p.hasHistory&&validDisplaySnowEstimate(p.modelSnowEstimate,p.start,p.end)){const range=p.modelSnowEstimate.range;rows.push({start:p.start,end:p.end,amount:range[0],range,fused:true});}
 else if(Number.isFinite(p.snowPackingBound)&&p.snowPackingBound>0){rows.push({...unknown(p.start,p.end),packingBound:p.snowPackingBound});}
 else if(p.snowAmountUnknown){rows.push(unknown(p.start,p.end));}
 else if(Number.isFinite(p.newSnow)&&p.newSnow>=0){rows.push({start:p.start,end:p.end,amount:p.newSnow});}
 else if(p.radarUsed){rows.push(unknown(p.start,p.end));}
 else if(p.nativeIntervals?.length){
  for(const r of p.nativeIntervals){const start=Math.max(p.start,r.start),end=Math.min(p.end,r.end);if(end<=start)continue;
   const n=newSnowInterval(r,false,true),packingBound=Number.isFinite(n)?NaN:boundedD2SnowPacking(r);rows.push({start,end,amount:start===r.start&&end===r.end&&Number.isFinite(n)&&n>=0?n:NaN,...(Number.isFinite(packingBound)?{packingBound}:{})});}
 }else{rows.push(unknown(p.start,p.end));}
 let cursor=p.start,known=0,lower=0,upper=0,covered=0,hasPartial=false;const ledger=[],gaps=[];
 const gap=(start,end)=>{if(end<=start)return;const last=gaps.at(-1);if(last&&last.end===start)last.end=end;else gaps.push({start,end});};
 for(const row of rows){if(!Number.isFinite(row.start)||!Number.isFinite(row.end)||row.start<cursor||row.end>p.end||row.end<=row.start)return null;
  if(row.start>cursor){gap(cursor,row.start);ledger.push(unknown(cursor,row.start));}
  if(Number.isFinite(row.amount)&&row.amount>=0){known+=row.amount;lower+=row.range?.[0]??row.amount;upper+=row.range?.[1]??row.amount;if(row.partialPhase){hasPartial=true;gap(row.start,row.end);}else covered+=row.end-row.start;}else gap(row.start,row.end);
  ledger.push(row);cursor=row.end;}
 if(cursor<p.end){gap(cursor,p.end);ledger.push(unknown(cursor,p.end));}
 return {known,knownRange:[lower,upper],covered,hasPartial,gaps,rows:ledger};
}
function snowModelEstimateWindow(p,now=Date.now()){
 if(!p||!(p.end>p.start)||!Number.isFinite(now))return null;
 const start=Math.max(p.start,Math.ceil(now/HOUR_MS)*HOUR_MS),end=p.end;if(!(end>start))return null;
 const leaves=q=>q.periods?.length?q.periods.flatMap(leaves):q.localHours?.length?q.localHours.flatMap(leaves):[q];
 const future=leaves(p).filter(h=>h.end>start&&h.start<end);let cursor=start,lo=0,hi=0,snowWater=0,source=null,ground=null;
 for(const h of future){const e=h.modelSnowEstimate;if(h.start!==cursor||h.end>end||h.end-h.start!==HOUR_MS||!e?.estimateOnly||e.start!==h.start||e.end!==h.end||!Number.isFinite(e.snowWater)||e.snowWater<0||!e.sourceKey||!e.range?.every(Number.isFinite)||e.range[0]<0||e.range[1]<e.range[0]||e.range.length!==2)return null;
  if(source&&e.sourceKey!==source.sourceKey)return null;source=e;lo+=e.range[0];hi+=e.range[1];snowWater+=e.snowWater;if(Number.isFinite(e.ground))ground=ground===null?e.ground:Math.max(ground,e.ground);cursor=h.end;
 }
 return cursor===end&&source?{start,end,model:source.model,run:source.run,range:[lo,hi],snowWater,ground,estimateOnly:true}:null;
}
function snowModelEstimateCaption(e){
 if(!e||!(e.snowWater>0&&e.range?.[1]>0))return '';
 const fmt=t=>localTime(t,{hour:'2-digit',minute:'2-digit'});return 'Nur Modell '+fmt(e.start)+'–'+fmt(e.end)+': '+quantityRange(e.range[0],e.range[1],'cm');
}
function fusedSnowEstimateDetail(p){
 const leaves=q=>q.periods?.length?q.periods.flatMap(leaves):q.localHours?.length?q.localHours.flatMap(leaves):[q],rows=leaves(p).filter(h=>h.fusedSnowEstimate||historicalSnowAnalysis(h,true));if(!rows.length)return [];
 const message='Berechnete Neuschneehöhe aus zeitlich getrenntem RADOLAN/RV-Wasseräquivalent, beobachteter oder modellierter Niederschlagsphase und temperaturabhängiger Schneedichte. Keine Schneehöhenmessung oder kalibrierte Wahrscheinlichkeitsbandbreite. Bereits gefallener Niederschlag und Restprognose nicht doppelt gezählt. Zeitnahe RV-Ersatzschätzungen bleiben bis zur Nachlieferung getrennt von Messungen; Abschmelzung beeinflusst die liegende Schneehöhe.';
 return [['Neuschnee · Berechnungsgrundlage',message+(rows.some(h=>h.fusedSnowEstimate?.lateCurrent)?' Ein während der Stunde bereitgestelltes Modell stützt nur die Restprognose; bereits gefallene Mengen werden aus zeitgleichen Beobachtungsphasen und der temperaturabhängigen Umrechnung bestimmt.':'')+(rows.some(h=>h.fusedSnowEstimate?.lateCurrent&&h.fusedSnowEstimate?.unresolvedObservedWater>0&&!h.fusedSnowEstimate?.partial)?' Ein einzelner gemessener 0,01-mm-Radarschritt ohne eindeutige Phase geht ausschließlich als Spanne von null bis vollständig fest ein.':'')]];
}
function snowModelEstimateDetail(p){
 if(containsFusedSnow(p)){const q=p.modelSnowEstimate;if(!q||p.fusedSnowEstimate||p.radarUsed||p.hasHistory||!(q.snowWater>0))return [];return [['Neuschnee · Berechnungsgrundlage',liveEscape(q.model)+' · Lauf '+localTime(Date.parse(q.run),{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' · feste Modellwasseranteile und temperaturabhängige Dichte; keine Neuschneehöhenmessung.']];}
 const e=p.modelSnowEstimate||snowModelEstimateWindow(p);if(!e||!(e.snowWater>0&&e.range?.[1]>0))return [];
 const msg=snowModelEstimateCaption(e)+' · '+liveEscape(e.model)+' · Lauf '+localTime(Date.parse(e.run),{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' · Schätzung aus festen Modell-Wasseranteilen und Temperaturspanne; keine kalibrierte Wahrscheinlichkeit, keine Messung. Getrennt von Radar-Wasser, nicht zur Teilmenge addieren.';
 return [['Neuschnee · reine Modellprognose',msg+(e.ground>0?' Boden im Modell über 0 °C: teilweise Abschmelzung möglich; nicht die prognostizierte Schneehöhe.':' Neuschneehöhe, nicht vorhandene Schneedecke.')]];
}
function containsFusedSnow(p){return !!p&&(!!p.fusedSnowEstimate||!p.radarUsed&&!p.hasHistory&&!!p.modelSnowEstimate||!!historicalSnowAnalysis(p,true)||p.periods?.some(containsFusedSnow)||p.localHours?.some(containsFusedSnow));}
function dailySnowSummary(p){return Number.isFinite(p?.start)&&Number.isFinite(p?.end)&&p.end-p.start>=20*HOUR_MS;}
function snowfallRangeText(p){
 const bounds=displaySnowBounds(p),display=bounds&&containsFusedSnow(p)?displaySnowRange(bounds,dailySnowSummary(p)):forecastSnowAmountText(bounds);
 if(!['Menge unsicher','Menge unklar'].includes(display))return display;
 // A model-only amount is an alternate forecast, never a fused quantity.
 if(p.modelSnowEstimate?.estimateOnly&&p.modelSnowEstimate.snowWater>0&&p.modelSnowEstimate.range?.[1]>0)return quantityRange(...p.modelSnowEstimate.range,'cm')+' · Modellschätzung';
 const coverage=forecastSnowCoverage(p);
 if(!coverage||!coverage.covered&&!coverage.hasPartial||!coverage.gaps.length||coverage.known===0&&coverage.rows.every(r=>!Number.isFinite(r.amount)||r.observedDry))return display;
 return (containsFusedSnow(p)?displaySnowRange(coverage.knownRange,dailySnowSummary(p)):forecastAmountText(coverage.known,'cm'))+' · Teilmenge';
}
function historicalWinterDetails(p){
 const leaves=q=>q.periods?.length?q.periods.flatMap(leaves):q.localHours?.length?q.localHours.flatMap(leaves):[q];
 const rows=leaves(p).filter(h=>h.historical&&h.weather?.phaseRecord?.archive?.winter).flatMap(h=>{const a=h.weather.phaseRecord.archive,w=a.winter,e=a.evidence;if(!e||a.wetFraction!==e.wet/12||!(w.snow+w.mixed>0)||w.snow+w.mixed>e.total)return [];return [localTime(h.start,{hour:'2-digit',minute:'2-digit'})+'–'+localTime(h.end,{hour:'2-digit',minute:'2-digit'})+': '+(w.snow>0?localFormat(w.snow/100,2)+' mm als Schnee klassifiziert':'')+(w.snow>0&&w.mixed>0?', ':'')+(w.mixed>0?localFormat(w.mixed/100,2)+' mm als Schneeregen klassifiziert':'')+(e.total>e.rain+e.drizzle+w.snow+w.mixed?' · '+localFormat((e.total-e.rain-e.drizzle-w.snow-w.mixed)/100,2)+' mm übrige Phase nicht bestimmt':'')];});
 return rows.length?[['RY/HymecNG · beobachtetes Wasseräquivalent',rows.join('; ')+' · Schneeregenanteil nicht in fest/flüssig aufgelöst. Keine Neuschneehöhenmessung; nicht zur RW-Menge addieren.']]:[];
}
function snowfallCoverageDetail(p){
 const coverage=forecastSnowCoverage(p);
 if(!coverage||!coverage.covered&&!coverage.hasPartial)return [];
 if(!coverage.gaps.length){
  if(coverage.rows.some(r=>r.observedAnalysis||r.fused))return []; // separate integrated provenance is provided by fusedSnowEstimateDetail
  // Positive model water with zero resolved solid-water increment: the
  // packed fields have finite precision, not proof of exactly zero snow.
  return p.rain>0&&coverage.known===0?[['Neuschnee · Datenauflösung','0 cm berechneter Modellwert; geringfügiger Neuschnee unterhalb der Feldauflösung nicht ausgeschlossen.']]:[];
 }
 const format=t=>localTime(t,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 const gaps=coverage.gaps.map(g=>format(g.start)+'–'+format(g.end)).join(', ');
 const bounded=coverage.rows.filter(r=>Number.isFinite(r.packingBound)),allBounded=coverage.rows.every(r=>Number.isFinite(r.amount)||Number.isFinite(r.packingBound)),upper=bounded.reduce((n,r)=>n+r.packingBound,0);
 if(allBounded&&upper>0)return [['Neuschnee · Modellauflösung','Berechneter Modellbereich '+localFormat(coverage.known,2)+'–'+localFormat(coverage.known+upper,2)+' cm, davon bis '+localFormat(upper,2)+' cm bei gleicher gerundeter Niederschlagsumme nicht exakt auflösbar: '+gaps]];
 const dry=coverage.rows.some(r=>r.observedDry);
 return [['Neuschnee · Datenabdeckung',(containsFusedSnow(p)?'Berechnete Teilmenge: '+displaySnowRange(coverage.knownRange,dailySnowSummary(p)):'Modell-Teilmenge: '+forecastAmountText(coverage.known,'cm'))+(dry?' · vollständig trockene analysierte Zeiträume ohne Neuschnee':'')+' · offen: '+gaps]];
}
function forecastPrecipText(p,hours='',compact=false){
 if(/gefrierender_regen/.test(p.weather?.icon||''))return forecastAmountText(p.rain)+hours;
 const bounds=displaySnowBounds(p),snowIcon=/schnee/.test(p.weather?.icon||'')&&!/nebel/.test(p.weather?.icon||''),mixed=['mixed','mixed_interval'].includes(p.weather?.phase)||/schneeregen/.test(p.weather?.icon||'')||/^Regen und Schnee/.test(p.weather?.condition||'');
 if(p.fusedSnowEstimate&&bounds&&displaySolidSignal(p)&&bounds[1]>0||!bounds&&p.modelSnowEstimate?.estimateOnly&&p.modelSnowEstimate.snowWater>0&&p.modelSnowEstimate.range?.[1]>0){const snow=snowfallRangeText(p);return forecastAmountText(p.rain)+(compact?'<small class="snow-label">Neuschnee: '+snow+'</small>':' · Neuschnee: '+snow)+hours;}
 // The water-equivalent total includes the solid portion. When both phases
 // are present, never replace the total by a depth in centimetres.
 if(mixed||bounds?.[0]>0&&!snowIcon||!bounds&&displaySolidSignal(p)){const rain=forecastAmountText(p.rain),snow=bounds?.[0]>0||!bounds&&displaySolidSignal(p)?'Neuschnee: '+snowfallRangeText(p):'';return rain+(snow?(compact?'<small class="snow-label">'+snow+'</small>':' · '+snow):'')+hours;}
 return bounds?.[0]>0||snowIcon?snowfallRangeText(p)+(compact?'<small class="snow-label">Neuschnee</small>':' Neuschnee')+hours:forecastAmountText(p.rain)+hours;
}
// Keep each day/section directly comparable: the total is always water
// equivalent, including snow. Neuschnee is a separate depth, never an addend.
function displaySolidSignal(p){return !!p&&(p.fusedSnowEstimate?.hasSolidSignal===true||p.modelSnowEstimate?.snowWater>0||historicalSnowAnalysis(p,true)?.range?.[1]>0||p.periods?.some(displaySolidSignal)||p.localHours?.some(displaySolidSignal));}
function forecastSnowCardAmount(p){
 // Water-equivalent gaps and snowfall gaps are independent. Retain the
 // resolved snowfall contribution even if the rain total is incomplete.
 const bounds=displaySnowBounds(p),coverage=!bounds?forecastSnowCoverage(p):null,show=/schnee/.test(p.weather?.icon||'')&&!/nebel/.test(p.weather?.icon||'')||bounds?.[0]>0||displaySolidSignal(p)&&bounds?.[1]>0||coverage?.knownRange?.[1]>0;
 const now=Date.now(),leaves=q=>q.periods?.length?q.periods.flatMap(leaves):q.localHours?.length?q.localHours.flatMap(leaves):[q],hours=leaves(p),rest=!bounds&&containsFusedSnow(p)&&p.start<now&&now<p.end?displaySnowWindow(hours,now,p.end):null;
 // A complete future remainder is not the whole day's known contribution.
 // If the observed past contains a quantified snow amount, expose the same
 // explicitly partial range in the card and expanded total. Never show it
 // beside a competing remainder; coverage details retain exact gaps.
 const observedSnow=hours.some(h=>historicalSnowAnalysis(h,true)?.range?.[1]>0||h.fusedSnowEstimate?.observedWater>0&&h.fusedSnowEstimate.range?.[1]>0);
 const result=!observedSnow&&rest&&rest[1]>0?'<span class="forecast-fresh-snow">Noch erwartet: '+displaySnowRange(rest,dailySnowSummary(p))+' Neuschnee</span>':show?'<span class="forecast-fresh-snow">Neuschnee: '+snowfallRangeText(p)+'</span>':'';
 return result;
}
function forecastPrecipAmounts(p,{withSnow=false}={}){
 const rain=Number.isFinite(p.rain)||(!p.localHours?.length&&!p.intervals?.length)?'<span class="forecast-water-equivalent">'+(p.elapsedSection?'Gefallen (Radaranalyse): ':'Gesamt: ')+forecastAmountText(p.rain)+'</span>':dayCardRain({rain:NaN,balance:true,periods:[p]},{withSnow:false});
 return rain+(withSnow?forecastSnowCardAmount(p):'');
}
function forecastPeriod(point,start,now,end=start+6*HOUR_MS,preferred=null,exactHourly=false){
 const candidates=(preferred?[preferred]:forecastCandidates(start,end,now,point)).filter(d=>!exactHourly||d.hours[1]===1),duration=(end-start)/HOUR_MS;
 const nativeCoverage=d=>{const run=Date.parse(d.run),step=d.hours[1],lo=Math.floor((start-run)/HOUR_MS/step)*step,hi=Math.ceil((end-run)/HOUR_MS/step)*step;return (end<=now||now-run<=modelAgeLimit(d.model)*HOUR_MS)&&d.hours.filter(h=>h>=lo&&h<=hi).every(h=>Number.isFinite(nativeTemperatureValue(d,point,h,'temp2'))&&nativeTemperatureValue(d,point,h,'temp2')!==null);};
 // Keep the local model hierarchy ahead of global resolution. Only fresh
 // forecast cycles may outrank an archive; D2/EU are preferred for 0–48 h.
 candidates.sort((a,b)=>{const fresh=d=>end<=now||now-Date.parse(d.run)<=(d.model==='ICON-D2'?6:d.model==='ICON-EU'?12:modelAgeLimit(d.model))*HOUR_MS;return Number(localPrimaryD2(b,end,now))-Number(localPrimaryD2(a,end,now))||Number(fresh(b))-Number(fresh(a))||forecastLeadPriority(a.model,start,now)-forecastLeadPriority(b.model,start,now)||Number(nativeCoverage(b))-Number(nativeCoverage(a))||Date.parse(b.run)-Date.parse(a.run)||a.hours[1]-b.hours[1]});
 let fallback=null;
 for(const d of candidates){
  if(fallback&&localPrimaryD2(fallback.data,end,now)&&d.model!=='ICON-D2')return fallback;
  const run=Date.parse(d.run),a=(start-run)/HOUR_MS,b=(end-run)/HOUR_MS,step=d.hours[1];
  const first=frameAt(d,point,start),last=frameAt(d,point,end);
  if(!first||!last)continue;
  const native=d.hours.filter(h=>h>=Math.floor(a/step)*step&&h<=Math.ceil(b/step)*step).map(hour=>({d,hour,time:run+hour*HOUR_MS,point}));
  const rows=[first,...native.filter(f=>f.time>start&&f.time<end),last];
  if(!rows.every(f=>Number.isFinite(frameVal(f,'temp2'))))continue;
  const nativeIntervals=native.slice(1).map((frame,i)=>{const mass=typeof nativeMassForFrame==='function'?nativeMassForFrame(frame,native[i]):null,delta=frameVal(frame,'rainTotal')-frameVal(native[i],'rainTotal');return {frame,before:native[i],start:native[i].time,end:frame.time,hours:step,amount:mass?mass[0]:delta>=-.5?Math.max(0,delta):NaN}});
  const intervals=nativeIntervals.map(r=>{const s=Math.max(start,r.start),e=Math.min(end,r.end),hours=(e-s)/HOUR_MS;return {...r,start:s,end:e,hours,amount:r.amount*hours/r.hours,estimated:hours!==r.hours}}).filter(r=>r.hours>0);
  const rain=intervals.map(r=>r.amount);
  const mean=id=>{const vals=rows.map(f=>frameVal(f,id));return vals.every(Number.isFinite)?vals.slice(1).reduce((sum,v,i)=>sum+(v+vals[i])/2*(rows[i+1].time-rows[i].time),0)/(end-start):NaN};
  const extreme=(id,op)=>{const vals=(id==='gust'?nativeIntervals.map(r=>r.frame):rows).map(f=>frameVal(f,id));return vals.length&&vals.every(Number.isFinite)?op(...vals):NaN};
  // DWD extrema accumulate within six-hour forecast windows, then reset.
  // Only use a whole covered interval or a new record within the window;
  // an older low from outside the local period must not leak into this one.
  const records=(id,cmp,strict=false)=>d.extremaWindowHours===6?nativeIntervals.map((r,i)=>{
   if(r.start<start||r.end>end)return NaN;
   const f=r.frame,prev=native[i],windowStart=Math.floor((f.hour-1)/6)*6;
   if(prev.hour<windowStart)return NaN;
   const read=(f,key)=>strict?nativeTemperatureValue(f.d,point,f.hour,key):frameVal(f,key);
   const before=read(prev,prev.hour===windowStart?'temp2':id),after=read(f,id);
   return Number.isFinite(before)&&Number.isFinite(after)&&(prev.hour===windowStart||cmp(after,before))?after:NaN;
  }):[];
  const recordLows=records('tmin',(a,b)=>a<b-.05),recordHighs=records('tmax',(a,b)=>a>b+.05);
  const minimum=[extreme('temp2',Math.min),...recordLows].filter(Number.isFinite),maximum=[extreme('temp2',Math.max),...recordHighs].filter(Number.isFinite);
  const actual=native.filter(f=>f.time>=start&&f.time<end),actualValues=actual.map(f=>nativeTemperatureValue(f.d,point,f.hour,'temp2')),nativeComplete=(end<=now||now-run<=modelAgeLimit(d.model)*HOUR_MS)&&actual.length>0&&actualValues.every(v=>v!==null&&Number.isFinite(v));
  const originalLo=nativeComplete?Math.min(...actualValues,...records('tmin',(a,b)=>a<b-.05,true).filter(Number.isFinite)):NaN,originalHi=nativeComplete?Math.max(...actualValues,...records('tmax',(a,b)=>a>b+.05,true).filter(Number.isFinite)):NaN,originalMean=nativeComplete?actualValues.reduce((s,v)=>s+v,0)/actualValues.length:NaN;
  const extremaComplete=recordLows.length>0&&recordLows.every(Number.isFinite)&&recordHighs.every(Number.isFinite);
  const result={start,end,duration,rows,intervals,nativeIntervals,step,model:d.model,data:d,raster:temperatureRaster(d,point),temperatureNative:nativeComplete,originalLo,originalHi,originalMean,rainEstimated:intervals.some(r=>r.estimated),temperatureEstimated:step>1,extremaComplete,rain:intervals.length&&Math.abs(intervals.reduce((s,r)=>s+r.hours,0)-duration)<1e-6&&rain.every(Number.isFinite)?rain.reduce((a,b)=>a+b,0):NaN,mean:mean('temp2'),lo:Math.min(...minimum),hi:Math.max(...maximum),wind:mean('wind'),gust:extreme('gust',Math.max),slp:mean('slp'),cloud:mean('cloud'),snow:extreme('snowdepth',Math.max),representative:dailyWeatherFrame(native.slice(1))};
  result.weather=forecastIcon(intervals,result.rain,duration,result.cloud,isNightAt((start+end)/2,point));
  if(Number.isFinite(result.rain))return result;
  // Try a second D2 run for missing rain, but do not replace valid D2
  // temperature/phase with another family merely because that field is absent.
  fallback??=result;
 }
 if(fallback&&localPrimaryD2(fallback.data,end,now))return fallback;
 // When a period crosses a model initialization, sum nonoverlapping amounts
 // from complete hourly intervals, never subtract totals from different runs.
 if(!preferred&&!exactHourly&&duration>1&&Number.isInteger(duration)){
  const parts=Array.from({length:duration},(_,i)=>forecastPeriod(point,start+i*HOUR_MS,now,start+(i+1)*HOUR_MS,null,true));
  if(parts.every(p=>Number.isFinite(p.rain))){const all=(id,fn)=>{const a=parts.map(p=>p[id]);return a.every(Number.isFinite)?fn(a):NaN},sum=a=>a.reduce((s,v)=>s+v,0),mean=a=>sum(a)/a.length,intervals=parts.flatMap(p=>p.intervals),rows=[parts[0].rows[0],...parts.map(p=>p.rows.at(-1))],rain=sum(parts.map(p=>p.rain)),cloud=all('cloud',mean);return {...fallback,start,end,duration,rows,intervals,nativeIntervals:parts.flatMap(p=>p.nativeIntervals),step:1,data:null,model:[...new Set(parts.map(p=>p.model))].join(' / '),raster:'Stundenintervalle · Modellläufe',temperatureNative:parts.every(p=>p.temperatureNative),temperatureMapped:parts.some(p=>p.data?.sourceGrid?.mapping==='nearest-cell-center'||p.temperatureMapped===true),originalLo:all('originalLo',a=>Math.min(...a)),originalHi:all('originalHi',a=>Math.max(...a)),originalMean:all('originalMean',mean),rainEstimated:false,rain,mean:all('mean',mean),lo:all('lo',a=>Math.min(...a)),hi:all('hi',a=>Math.max(...a)),wind:all('wind',mean),gust:all('gust',a=>Math.max(...a)),slp:all('slp',mean),cloud,snow:all('snow',a=>Math.max(...a)),weather:forecastIcon(intervals,rain,duration,cloud,isNightAt((start+end)/2,point)),representative:dailyWeatherFrame(rows)};}
 }
 return fallback||{start,end,duration,rows:[],rain:NaN,mean:NaN};
}
const periodDisplay=(p,id)=>{if(p?.temperatureHours&&['lo','hi','mean'].includes(id))return p[id]??NaN;const orig=p?.['original'+id[0].toUpperCase()+id.slice(1)];return Number.isFinite(orig)?orig:p?.[id]??NaN};
function consensusPeriod(point,start,now,end){
 const primary=forecastPeriod(point,start,now,end);if(start<now+48*HOUR_MS||start-now>=120*HOUR_MS)return primary;
 const candidates=forecastCandidates(start,end,now,point).filter(d=>now-Date.parse(d.run)<=modelAgeLimit(d.model)*HOUR_MS),members=[],families=new Set();
 for(const d of candidates){const family=modelProvider(d.model);if(families.has(family))continue;const p=forecastPeriod(point,start,now,end,d);if(!Number.isFinite(p.rain)||!Number.isFinite(periodDisplay(p,'mean')))continue;families.add(family);members.push(p)}
 if(members.length<2)return primary;
 const mean=id=>{const vals=members.map(p=>['lo','hi','mean'].includes(id)?periodDisplay(p,id):p[id]).filter(Number.isFinite);return vals.length?vals.reduce((s,v)=>s+v,0)/vals.length:NaN};
 const rain=mean('rain'),cloud=mean('cloud');
 // Parallel independent model contributions, not sequential precipitation.
 // Weight each amount exactly once so the classification uses the same mass
 // as the displayed total. originalAmount preserves native intensity.
 const weight=1/members.length,intervals=members.flatMap(member=>member.intervals.map(r=>({...r,weight,family:modelProvider(member.model),primaryPhase:member.data===primary.data,originalAmount:r.amount,amount:r.amount*weight})));
 return {...primary,blended:true,model:members.map(p=>p.model).join(' + '),raster:'Ortsbezogenes Modellmittel',temperatureNative:false,originalLo:NaN,originalHi:NaN,originalMean:NaN,lo:mean('lo'),hi:mean('hi'),mean:mean('mean'),rain,cloud,wind:mean('wind'),gust:mean('gust'),slp:mean('slp'),snow:mean('snow'),rainEstimated:members.some(p=>p.rainEstimated),temperatureEstimated:true,weather:forecastIcon(intervals,rain,primary.duration,cloud,isNightAt((start+end)/2,point)),intervals,members};
}
// One hourly precipitation timeline for all home-page summaries. RV replaces
// only its valid future minutes; the remainder retains its model amount.
function temperatureForecastAt(point,target,now){
 if(!point||!Number.isFinite(target)||!Number.isFinite(now))return {value:NaN,frame:null,source:'Keine Temperaturprognose'};
 const lead=target-now,candidates=forecastCandidates(target,target,now,point),members=[],families=new Set();
 const fresh=d=>now-Date.parse(d.run)<=(d.model==='ICON-D2'?6:d.model==='ICON-EU'?12:modelAgeLimit(d.model))*HOUR_MS;
 candidates.sort((a,b)=>Number(localPrimaryD2(b,target,now))-Number(localPrimaryD2(a,target,now))||Number(fresh(b))-Number(fresh(a))||forecastLeadPriority(a.model,target,now)-forecastLeadPriority(b.model,target,now)||Date.parse(b.run)-Date.parse(a.run)||Number(!!b.pointNative)-Number(!!a.pointNative)||a.hours[1]-b.hours[1]);
 // A regional run that is still within its accepted age limit is preferable
 // to a coarse fallback when fresh regional input exists. Never average
 // different runs of the same model family as independent evidence.
 for(const d of candidates){
  const family=modelProvider(d.model);if(families.has(family))continue;
  const f=frameAt(d,point,target),value=frameVal(f,'temp2');if(!Number.isFinite(value))continue;
  families.add(family);members.push({value,frame:f,source:d.model});
  if(lead<=48*HOUR_MS||lead>=120*HOUR_MS)break;
 }
 if(!members.length)return {value:NaN,frame:null,source:'Keine Temperaturprognose'};
 if(members.length===1)return {...members[0],frames:[members[0].frame]};
 return {value:members.reduce((sum,m)=>sum+m.value,0)/members.length,frame:members[0].frame,frames:members.map(m=>m.frame),source:members.map(m=>m.source).join(' + '),blended:true};
}
// Use only already-loaded historical frames. No per-location requests for
// whole-day raster sequences or model-derived phase.
// The archive publishes precomputed, observed hourly phase summaries. Home
// requests only elapsed wet hours, never the full five-minute raster sequence.
const historicalPhasePackets=new Map(),historicalPhaseAttempts=new Map(),historicalPhaseQueue=[];let historicalPhaseActive=0,historicalPhaseBytes=0;
const HISTORICAL_PHASE_CACHE_BUDGET=24*1024*1024;
function pumpHistoricalPhase(){
 while(historicalPhaseActive<3&&historicalPhaseQueue.length){const {end,tx,ty,key}=historicalPhaseQueue.shift();historicalPhaseActive++;
  (async()=>{try{const url='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/mobile-satellite-archive/hourly-phase/'+end/1000+'/'+tx+'-'+ty+'.json.gz',res=await fetch(url,{signal:AbortSignal.timeout(18000)});if(!res.ok)return;
   const a=await res.arrayBuffer();if(a.byteLength>512*1024)return;
   const b=new Uint8Array(a);let bytes=b;
   if(b[0]===31&&b[1]===139){const reader=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),chunks=[];let total=0;try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>512*1024)return;chunks.push(value)}bytes=new Uint8Array(await new Blob(chunks).arrayBuffer())}finally{await reader.cancel().catch(()=>{})}}
   const d=JSON.parse(new TextDecoder().decode(bytes)),g=d.grid,n=Math.min(200,1601-tx*200)*Math.min(200,1201-ty*200);
   if(d.schema!==1||d.product!=='historical-radar-phase'||d.start!==(end-3600000)/1000||d.end!==end/1000||Math.abs(g?.west-(2+tx*2))>1e-8||Math.abs(g.south-(45+ty*2))>1e-8||g.nx!==Math.min(200,1601-tx*200)||g.ny!==Math.min(200,1201-ty*200)||g.step!==.01||typeof d.phase!=='string'||d.phase.length!==4*Math.ceil(n/3)||typeof d.wet!=='string'||d.wet.length!==4*Math.ceil(n/3)||typeof d.peak!=='string'||d.peak.length!==4*Math.ceil(n*2/3)||typeof d.mean!=='string'||d.mean.length!==4*Math.ceil(n*2/3))return;
   // Old archive packets remain readable while the existing bounded
   // archive job rebuilds the optional evidence fields.
   let evidenceData=null,evidenceCurrent=false;
   if(d.phaseEvidenceVersion===2){
    if(d.phaseEvidenceOmitted===true&&d.phaseEvidence===undefined)evidenceCurrent=true;
    else if(typeof d.phaseEvidence==='string')try{
     const packed=Uint8Array.from(atob(d.phaseEvidence),c=>c.charCodeAt(0)),expected=n*7,out=new Uint8Array(expected);
     const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();let off=0;
     try{for(;;){const {done,value}=await reader.read();if(done)break;if(off+value.byteLength>expected)throw Error('Historical phase evidence exceeds tile size');out.set(value,off);off+=value.byteLength;}}finally{await reader.cancel().catch(()=>{});}
     if(off===expected){evidenceData=out;evidenceCurrent=true;}
    }catch{}
   }
   let winterData=null,winterCurrent=d.winterEvidenceVersion===1&&d.winterEvidenceV1===undefined;
   if(evidenceData&&d.winterEvidenceVersion===1&&typeof d.winterEvidenceV1==='string')try{
    const packed=Uint8Array.from(atob(d.winterEvidenceV1),c=>c.charCodeAt(0)),expected=n*4,out=new Uint8Array(expected);
    const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();let off=0;
    try{for(;;){const {done,value}=await reader.read();if(done)break;if(off+value.byteLength>expected)throw Error('Historical winter evidence exceeds tile size');out.set(value,off);off+=value.byteLength;}}finally{await reader.cancel().catch(()=>{})}
    if(off===expected){winterData=out;winterCurrent=true;}
   }catch{}
   const previous=historicalPhasePackets.get(key);
   if(previous){historicalPhaseBytes-=previous.packedBytes;historicalPhasePackets.delete(key);}
   const packedBytes=bytes.byteLength+(evidenceData?.byteLength||0)+(winterData?.byteLength||0);
   // Do not retain both encoded and decoded optional evidence.
   delete d.phaseEvidence;delete d.winterEvidenceV1;
   historicalPhasePackets.set(key,{...d,phaseEvidenceVersion:evidenceCurrent?2:0,evidenceData,winterData,winterEvidenceVersion:winterCurrent?1:0,packedBytes});historicalPhaseBytes+=packedBytes;
   while(historicalPhasePackets.size>64||historicalPhaseBytes>HISTORICAL_PHASE_CACHE_BUDGET){const oldest=historicalPhasePackets.keys().next().value;historicalPhaseBytes-=historicalPhasePackets.get(oldest).packedBytes;historicalPhasePackets.delete(oldest);}
   if(evidenceCurrent&&winterCurrent)historicalPhaseAttempts.delete(key);else historicalPhaseAttempts.set(key,Date.now());
   if(typeof refreshPointUI==='function')refreshPointUI();
  }catch{}finally{historicalPhaseActive--;pumpHistoricalPhase();}})();
 }
}
function historicalPhaseAt(point,start,end){
 if(!Array.isArray(point)||!point.every(Number.isFinite)||end-start!==3600000||end%3600000!==0||end>Date.now()||Date.now()-start>26*3600000)return null;
 const gx=Math.round((point[0]-2)/.01),gy=Math.round((point[1]-45)/.01);if(gx<0||gx>=1601||gy<0||gy>=1201)return null;
 const tx=Math.floor(gx/200),ty=Math.floor(gy/200),key=end+'/'+tx+'-'+ty,packet=historicalPhasePackets.get(key);
 const index=packet?(gy-ty*200)*packet.grid.nx+gx-tx*200:-1,packetPhase=packet&&index>=0?atob(packet.phase.slice(Math.floor(index/3)*4,Math.floor(index/3)*4+4)).charCodeAt(index%3):null;
 const eData=packet?.evidenceData,nativeSize=packet?packet.grid.nx*packet.grid.ny:0;
 // Only unresolved wet non-liquid hours need the new optional subtype
 // evidence. Exact phases and ordinary liquid hours do not re-fetch.
 const winterUpgrade=packet?.phaseEvidenceVersion===2&&packet.winterEvidenceVersion!==1&&packetPhase===255&&eData&&eData[6*nativeSize+index]===1;
 if(!packet||packet.phaseEvidenceVersion!==2||winterUpgrade){const now=Date.now();for(const [k,t] of historicalPhaseAttempts)if(now-t>26*3600000)historicalPhaseAttempts.delete(k);if(!historicalPhaseAttempts.has(key)||now-historicalPhaseAttempts.get(key)>=5*60000){if(historicalPhaseQueue.length<24){historicalPhaseAttempts.set(key,now);historicalPhaseQueue.push({end,tx,ty,key});pumpHistoricalPhase();}}if(!packet)return null;}
 // Keep cached legacy evidence visible while an upgraded packet is fetched.
 historicalPhasePackets.delete(key);historicalPhasePackets.set(key,packet);
 const n=(gy-ty*200)*packet.grid.nx+gx-tx*200,byte=(s)=>atob(s.slice(Math.floor(n/3)*4,Math.floor(n/3)*4+4)).charCodeAt(n%3),phase=byte(packet.phase),wet=byte(packet.wet),peak=packedCell(packet.peak,n)*.12,rate=packedCell(packet.mean,n)*.12;
 let evidence=null;
 // These are exact unsigned hundredths of a millimetre from RY only.
 // Never mix them into the separately analysed RW water accumulation.
 if(packet.phaseEvidenceVersion===2&&packet.evidenceData&&wet>=1&&wet<=12){
  const b=packet.evidenceData,size=packet.grid.nx*packet.grid.ny,u16=i=>b[i]+256*b[i+1];
  const total=u16(n*2),r=u16(2*size+n*2),d=u16(4*size+n*2),flags=b[6*size+n];
  if([total,r,d].every(v=>Number.isInteger(v)&&v>=0&&v<65535)&&total>0&&[0,1].includes(flags)&&r+d<=total){
   if(phase===2||phase===3)evidence={total,rain:phase===3?total:0,drizzle:phase===2?total:0,wet,incompatible:false};
   else if(phase===255||phase>=4&&phase<=11)evidence={total,rain:r,drizzle:d,wet,incompatible:flags===1||phase!==255};
  }
 }
 // Strict uniform phase proves all twelve RY pixels were valid. For an
 // unknown/mixed phase the v2 evidence separately proves rate completeness;
 // do not infer dry time from missing pixels or an unknown legacy phase.
 const validWet=Number.isInteger(wet)&&wet>=1&&wet<=12&&peak>0&&rate>0&&rate<=peak;
 const uniform=phase>=2&&phase<=11&&validWet;
 const completeRate=uniform||phase===255&&validWet&&evidence&&evidence.total>=wet&&evidence.total<=wet*(peak/.12)+1e-6;
 const wetFraction=completeRate?wet/12:null;
 let winter=null;
 if(completeRate&&evidence&&evidence.total>0){
  if(phase===6||phase===7)winter={snow:phase===7?evidence.total:0,mixed:phase===6?evidence.total:0};
  else if(phase===255&&packet.winterData){const b=packet.winterData,size=packet.grid.nx*packet.grid.ny,u16=i=>b[i]+256*b[i+1];const snow=u16(n*2),mixed=u16(2*size+n*2);
   if([snow,mixed].every(v=>Number.isInteger(v)&&v>=0&&v<65535)&&snow+mixed+evidence.rain+evidence.drizzle<=evidence.total)winter={snow,mixed};}
 }
 return uniform?{phase,wet,peak,rate,evidence,wetFraction,winter}:{phase:null,evidence,wetFraction,winter};
}
function cachedHistoricalWeatherEvidence(point,start,end){
 let phase=null,opaque=false;try{
  const scans=satelliteFrames.cachedWithin('radar',start,end),phases=satelliteFrames.cachedWithin('phase',start-5*60000,end+5*60000),codes=[];
  for(const s of scans){const f=s.value;if(f.forecast||f.advection)continue;const match=phases.filter(p=>Math.abs(p.time-s.time)<=5*60000&&ownRadarMatch(f.grid,p.value.grid)).sort((a,b)=>Math.abs(a.time-s.time)-Math.abs(b.time-s.time))[0];if(!match)continue;
   const pixel=ownRadarPixel({...f,observationOnly:true,classes:match.value.classes,phaseTime:match.time,models:[],transport:null},point);if(pixel&&pixel.rate>0&&!pixel.estimated&&pixel.code>=2&&pixel.code<=11)codes.push(pixel.code);
  }
  if(codes.length&&codes.every(c=>c===codes[0]))phase=codes[0];
  for(const {value:f} of satelliteFrames.cachedWithin('cth',start,end)){const g=f.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);if(x<1||y<1||x>=g.nx-1||y>=g.ny-1)continue;let all=true;for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)if(!(f.values[j*g.nx+i]>=90))all=false;if(all){opaque=true;break;}}
 }catch{}return {phase,opaque};
}
// A representative liquid phase is distinct from an exact all-wet-scan
// classification. Require all valid RY rates, at least 80% of measured RY
// mass explicitly classified as ordinary rain/drizzle, and no competing
// observed non-liquid phase. The missing share stays unknown.
function representativeHistoricalLiquid(e){
 if(!e||e.incompatible||!(e.total>0)||!(e.wet>0)||e.rain+e.drizzle<.8*e.total)return null;
 const pct=Math.floor((e.rain+e.drizzle)*100/e.total),rate=e.total*.12/e.wet;
 const source='Historische RY/HymecNG-Analyse · '+pct+' % der RY-Menge als Regen/Sprühregen klassifiziert'+(pct<100?' · Restphase offen':'')+' · mittlere Radarrate der nassen Scans '+rate.toLocaleString('de-DE',{maximumFractionDigits:2})+' mm/h';
 return {...precipitationWeather(e.drizzle>e.rain?'drizzle':'rain',rate),source,phaseEvidence:e};
}
function historicalSectionLiquid(hours){
 // Only completed observed wet hours; no future/model water reallocation.
 if(!hours.length||hours.some(h=>!h.historical||!Number.isFinite(h.rain)||h.rain<0))return null;
 const wet=hours.filter(h=>h.rain>0);if(!wet.length||wet.some(h=>!h.weather?.phaseEvidence))return null;
 const evidence=wet.reduce((a,h)=>{const e=h.weather.phaseEvidence;return {total:a.total+e.total,rain:a.rain+e.rain,drizzle:a.drizzle+e.drizzle,wet:a.wet+e.wet,incompatible:a.incompatible||e.incompatible};},{total:0,rain:0,drizzle:0,wet:0,incompatible:false});
 return representativeHistoricalLiquid(evidence);
}
function representativeHistoricalWinter(a,reports,night){
 const e=a?.evidence,w=a?.winter;if(!e||!w||!(e.total>0)||!(e.wet>0)||a.wetFraction!==e.wet/12||![w.snow,w.mixed,e.rain,e.drizzle].every(v=>Number.isInteger(v)&&v>=0)||e.rain+e.drizzle+w.snow+w.mixed>e.total)return null;
 const unresolved=e.total-e.rain-e.drizzle-w.snow-w.mixed,code=w.snow>=.8*e.total?7:w.mixed>=.8*e.total?6:null;
 if(!code||reports.some(c=>c!==code))return null;
 const amount=code===7?w.snow:w.mixed,rate=e.total*.12/e.wet;
 return {...measuredPrecipWeather(code,rate,night),source:'Historische RY/HymecNG-Analyse · '+Math.floor(amount*100/e.total)+' % der RY-Menge als '+(code===7?'Schnee':'Schneeregen')+' klassifiziert'+(unresolved?' · Restphase nicht vollständig bestimmt':'')+'; mittlere Rate der nassen Scans '+rate.toLocaleString('de-DE',{maximumFractionDigits:2})+' mm/h'};
}
// Complete, already loaded, exact-time RY/Hymec scans provide the same
// phase mass evidence as the asynchronous hourly archive. Never use a
// matching +/-5-minute scan, RW water as raw RY, or an RV forecast.
function completedRYPhaseEvidence(segments,point,start,end,now,allowSmallResidual=false){
 if(!Array.isArray(segments)||segments.length!==12||end-start!==HOUR_MS||end>now||!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))return null;
 const amounts={2:0,3:0,6:0,7:0,255:0},codes=new Set();let cursor=start,total=0,wet=0,peak=0;
 for(const row of segments){
  if(row.source!=='DWD RADOLAN RY'||row.start!==cursor||row.end-row.start!==300000||row.end>end||!Number.isFinite(row.amount)||row.amount<0)return null;
  cursor=row.end;const packed=Math.round(row.amount*100);if(Math.abs(row.amount*100-packed)>1e-7||packed>=65535)return null;
  if(!packed)continue;
  const rawCode=exactObservedSnowPhase(point,row,now,true);
  // The RY amount is observed even if co-timed phase is not yet available.
  // Record this water as unresolved, never as liquid or snow. Explicit
  // other phase classes (e.g. freezing rain/hail) are not handled here.
  const code=allowSmallResidual&&(rawCode===null||rawCode===0||rawCode===1)?255:rawCode;if(![2,3,6,7,255].includes(code))return null;
  codes.add(code);amounts[code]+=packed;total+=packed;wet++;peak=Math.max(peak,packed);
 }
 if(cursor!==end||!wet||total>=65535||allowSmallResidual&&(!(amounts[6]+amounts[7]>0)||amounts[255]/100*1.6>=.25))return null;
 return {phase:codes.size===1&&!codes.has(255)?[...codes][0]:null,wet,peak:peak*.12,rate:total*.12/wet,wetFraction:wet/12,evidence:{total,rain:amounts[3],drizzle:amounts[2],wet,incompatible:amounts[6]+amounts[7]+amounts[255]>0},winter:{snow:amounts[7],mixed:amounts[6]},exactRYScans:true};
}
function historicalHourWeather(rows,rain,point,start,end,retained=null,segments=null,now=Date.now()){ 
 const local=rows.filter(r=>r.time>=start&&r.time<end),clouds=local.map(r=>r.values.cloud).filter(Number.isFinite),cloud=clouds.length?clouds.reduce((a,b)=>a+b)/clouds.length:NaN;
 const cached=cachedHistoricalWeatherEvidence(point,start,end);
 if(Number.isFinite(rain)&&rain>0){const freshArchive=typeof historicalPhaseAt==='function'?historicalPhaseAt(point,start,end):null,archived=freshArchive??retained?.archive??completedRYPhaseEvidence(segments,point,start,end,now)??completedRYPhaseEvidence(segments,point,start,end,now,true);
  const freshReports=[...new Set(local.map(r=>r.values.phase).filter(v=>Number.isInteger(v)&&v>=2&&v<=11))],reportedCodes=freshReports.length?freshReports:(retained?.reports||[]),reported=reportedCodes.length===1?reportedCodes[0]:null;
  const observed=archived?archived.phase:cached.phase,phase=reportedCodes.length>1||reported&&observed&&reported!==observed?null:(observed??reported);
  // Persist the raw exact-hour archive evidence (including diagnosed uncertainty),
  // never a rendered symbol or a phase inferred from RW accumulation.
  const phaseRecord=archived||reportedCodes.length?{archive:archived||null,reports:reportedCodes}:null;
  const evidence=archived?.evidence?{...archived.evidence,incompatible:archived.evidence.incompatible||reportedCodes.some(c=>c!==2&&c!==3)}:null;
  const support=Number.isFinite(archived?.wetFraction)?{wetSupportFraction:archived.wetFraction}:{};
  if(!phase)return {phaseRecord,...(representativeHistoricalWinter(archived,reportedCodes,isNightAt((start+end)/2,point))||representativeHistoricalLiquid(evidence)||{icon:'69_niederschlag_unbestimmt',condition:'Niederschlag · Art nicht sicher bestimmbar',phaseUnavailable:true,source:'Radaranalyse; keine durchgehende historische Phasenbeobachtung',phaseEvidence:evidence}),...support};
  const rate=archived?.phase===phase?archived.rate:NaN;
  const intensity=measuredPrecipWeather(phase,rate,isNightAt((start+end)/2,point));
  return {phaseRecord,...intensity,phaseEvidence:evidence,...support,source:reported&&reported===phase?'Lokale Beobachtung + Radaranalyse':archived?'Historische HymecNG-Klassifikation · 12 zeitgleiche RY-Messungen':'Historischer HymecNG-Ausschnitt · zeitgleich mit RY'};
 }
 if(rain===0){const fog=local.find(r=>r.values.fog===1&&(!Number.isFinite(r.values.visibility)||r.values.visibility<=1000));if(fog)return {icon:fog.values.fogRime===1?'66_gefrierender_nebel':'43_nebel',condition:fog.values.fogRime===1?'Gefrierender Nebel':'Nebel',source:'Örtliche Nebelmeldung'};if(cached.opaque&&cloud<30)return {icon:null,condition:'Bewölkung im Satellitenbild · örtlicher Bedeckungsgrad unklar',source:'Historischer Meteosat-CTH-Ausschnitt'};return {...cloudWeather(cloud,isNightAt((start+end)/2,point)),source:'Historische Bewölkungsanalyse'};}
 return {icon:null,condition:'Wetter nicht vollständig erfasst',source:'Historische Analyse unvollständig'};
}
// Match model-based snowfall to the portion of the hour still supplied by
// that same model. Radar-supplied water has no automatically known snowfall
// depth. Leave it explicitly unknown, never re-use removed model water or
// imply a numerical maximum from a fixed water-to-snow ratio.
function modelSnowForSegments(p,segments,start,end){
 const span=end-start;
 const unknown={newSnow:NaN,newSnowBounds:null,snowAmountUnknown:true};
 if(!(span>0)||!segments.length||segments.some(r=>!Number.isFinite(r.amount)||r.amount<0))return unknown;
 const n=periodNewSnow(p),bounds=periodNewSnowBounds(p);let lo=0,hi=0,cursor=start,exact=true,boundedZeroUsed=false;
 for(const r of segments){
  if(r.start!==cursor||r.end<=r.start||r.end>end)return unknown;cursor=r.end;
  if(r.amount===0){
   if(!boundedZeroUsed&&r.source==='Modell'&&bounds?.[0]===0&&bounds[1]>0){hi+=bounds[1];exact=false;boundedZeroUsed=true;}
   continue;
  }
  if(r.source==='Modell'){
   const fraction=(r.end-r.start)/span;
   if(bounds){lo+=bounds[0]*fraction;hi+=bounds[1]*fraction;exact&&=Number.isFinite(n);}
   else return unknown;
  }else return unknown;
 }
 if(cursor!==end)return unknown;
 return {newSnow:exact&&Math.abs(hi-lo)<1e-8?lo:NaN,newSnowBounds:[lo,hi],...(boundedZeroUsed?{snowPackingBound:hi-lo}:{})};
}
// A current hour can contain twelve wet scan times while the shared map
// raster cache only retains eight entries. Keep exact point codes, not
// additional rasters; a phase completion refreshes the normal point UI.
const exactSnowPhasePoints=new Map(),pendingSnowPhasePoints=new Map();
const snowPhasePointKey=(point,t)=>point[0]+','+point[1]+'/'+t;
function rememberExactSnowPhase(key,v,t,now){
 if(v?.time!==t||!Number.isInteger(v.code)||!(v.code>=0&&v.code<=10||v.code===255))return false;
 exactSnowPhasePoints.set(key,{code:v.code,time:t});pendingSnowPhasePoints.delete(key);
 for(const [k,q] of exactSnowPhasePoints){if(now-q.time>2*HOUR_MS||exactSnowPhasePoints.size>96)exactSnowPhasePoints.delete(k);}
 return true;
}
function flushPendingSnowPhases(){
 if(!pendingSnowPhasePoints.size||typeof satelliteFrames?.cachedWithin!=='function')return;
 const now=Date.now();let resolved=false;
 for(const [key,q] of pendingSnowPhasePoints){
  if(now-q.time>2*HOUR_MS){pendingSnowPhasePoints.delete(key);continue;}
  const a=satelliteFrames.cachedWithin('phase',q.time,q.time+1).find(r=>r.time===q.time)||satelliteFrames.atOrBefore('phase',q.time,0);
  if(a?.time===q.time&&rememberExactSnowPhase(key,radarPhaseAt(a.value,q.point,q.time,true),q.time,now))resolved=true;
 }
 if(resolved)refreshPointUI();
}
function exactObservedSnowPhase(point,segment,now,allowMissing=false){
 if(segment.source!=='DWD RADOLAN RY'||segment.end-segment.start!==300000||!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||segment.end>now)return null;
 const t=segment.end,key=snowPhasePointKey(point,t);let v=exactSnowPhasePoints.get(key);
 if(typeof radarPhaseData!=='undefined'&&Date.parse(radarPhaseData?.time)===t)v=radarPhaseAt(radarPhaseData,point,now,true)||v;
 if(typeof satelliteFrames!=='undefined'){const cached=satelliteFrames.cachedWithin?.('phase',t,t+1)?.find(a=>a.time===t);if(cached)v=radarPhaseAt(cached.value,point,t,true)||v;
  if(!v){const a=satelliteFrames.atOrBefore('phase',t,0);if(a&&a.time===t)v=radarPhaseAt(a.value,point,t,true);}}

 if(v&&!rememberExactSnowPhase(key,v,t,now))v=null;
 if(!v&&now-t<=2*HOUR_MS){pendingSnowPhasePoints.set(key,{point:[...point],time:t});while(pendingSnowPhasePoints.size>48)pendingSnowPhasePoints.delete(pendingSnowPhasePoints.keys().next().value);}
 return v?.time===t&&(v.code>=2&&v.code<=7||allowMissing&&Number.isInteger(v.code))?v.code:null;
}
function fusedSnowForSegments(e,segments,start,end,point,now){
 const unknown=null;
 if(!e?.estimateOnly||e.start!==start||e.end!==end||!(e.modelWater>0)||!e.density?.every(Number.isFinite)||e.density[0]<=0||e.density[1]<e.density[0]||!e.fraction?.every(Number.isFinite)||e.fraction[0]<0||e.fraction[1]>1||e.fraction[1]<e.fraction[0]||!Number.isFinite(e.solidFraction)||!Number.isFinite(e.generated)||e.generated>now||e.generated>start&&!(e.lateCurrent===true&&start<now&&now<end)||!segments?.length)return unknown;
 // A model's solid fraction and temperature-dependent density are applied
 // to the actual forecast water, never the independent full model amount.
 // Exact observed phase at the five-minute scan takes priority over that
 // fraction, and a past model fallback is explicitly an analysis estimate.
 let cursor=start,lo=0,hi=0,estimate=0,centralUnknown=false,observed=0,forecast=0,estimatedPhase=0,knownObservedWinter=0;
 const late=e.generated>start,unresolved=[];
 const rows=[];
 for(const r of segments){if(r.start!==cursor||r.end<=r.start||r.end>end||!Number.isFinite(r.amount)||r.amount<0)return unknown;cursor=r.end;
  if(!['DWD RADOLAN RY','DWD RV','DWD RV · zeitnahe Ersatzschätzung','Modell'].includes(r.source))return unknown;
  const past=r.source==='DWD RADOLAN RY';if(past&&r.end>now)return unknown;
  const code=past&&r.amount>0?exactObservedSnowPhase(point,r,now):null;
  let fraction=e.fraction,best=e.solidFraction;
  if(code===7){fraction=[1,1];best=1;}
  else if([2,3,4,5].includes(code)){fraction=[0,0];best=0;}
  else if(code===6){
   // Co-timed observed mixed precipitation establishes possible solid mass,
   // even when a native model predicts only rain or snow. Its fraction
   // is not measured; keep a physical 0..all-water bound and no invented
   // central estimate when model and observation disagree.
   if(!(best>0&&best<1)){best=null;centralUnknown=true;}fraction=[0,1];
  }
  else if(late&&r.amount>0&&(past||r.end<=now)){
   // Publication during this hour may inform its rest forecast, never the
   // already elapsed phase. Retain the proven disjoint rows; await exact
   // HYMEC for unknown positive measured water or an elapsed RV substitute.
   if(past)observed+=r.amount;else forecast+=r.amount;
   const row={start:r.start,end:r.end,source:r.source,amount:r.amount,code:null,range:null,estimate:null};rows.push(row);unresolved.push(row);continue;
  }
  else if(past&&r.amount>0){estimatedPhase+=r.amount;}
  if(past&&(code===6||code===7))knownObservedWinter+=r.amount;
  // No positive radar rate may be assigned a model-derived snow amount
  // if the supporting model water / solid fraction is absent.
  const low=r.amount*fraction[0]*e.density[0],high=r.amount*fraction[1]*e.density[1],central=Number.isFinite(best)?r.amount*best*(e.density[0]+e.density[1])/2:null;
  lo+=low;hi+=high;if(central!==null)estimate+=central;if(past)observed+=r.amount;else forecast+=r.amount;
  rows.push({start:r.start,end:r.end,source:r.source,amount:r.amount,code,range:[low,high],estimate:central});
 }
 // A measured RY ledger can have a single 0.01 mm unresolved wet scan
 // while exact co-timed winter phases cover the other measurable water.
 // Bound that measured amount from zero to entirely solid, not a phase
 // attribution or a late model reconstruction. Other gaps remain partial.
 const bounded=late&&unresolved.length===1&&unresolved[0].source==='DWD RADOLAN RY'&&unresolved[0].amount<=.01+1e-10&&knownObservedWinter>0&&knownObservedWinter>=.8*observed;
 if(bounded){const row=unresolved[0];row.range=[0,row.amount*e.density[1]];hi+=row.range[1];}
 return cursor===end?{start,end,range:[lo,hi],estimate:centralUnknown?null:estimate,observedWater:observed,forecastWater:forecast,estimatedPhase,hasSolidSignal:e.snowWater>0||rows.some(r=>r.code===6||r.code===7),model:e.model,run:e.run,sourceKey:e.sourceKey,rows,ground:e.ground,estimateOnly:true,lateCurrent:late,partial:unresolved.length>0&&!bounded,unresolvedObservedWater:unresolved.filter(r=>r.source==='DWD RADOLAN RY').reduce((n,r)=>n+r.amount,0)}:null;
}
// The displayed live RY and the rolling RADOLAN history are independent
// downloads of the same observational product. Use a valid, exact 5-minute
// live scan to close a ledger gap before the hourly packet catches up.
// Never replace valid RW/RY observations, and never use an RV forecast.
function localObservedPrecipitationIntervals(point,start,end,now){
 const rows=globalThis.WeatherObservation?.observedIntervals?.(point,start,end)||[];
 const live=typeof radarPointData!=='undefined'?radarPointData:null,t=Date.parse(live?.time),from=t-300000;
 const g=live?.grid;if(live?.schema!==1||live.product!=='RY'||live.intervalMinutes!==5||!g||!Number.isInteger(g.nx)||!Number.isInteger(g.ny)||g.nx<2||g.ny<2||g.nx*g.ny>3000000||g.scale!==.01||g.missing!==-32768||!Number.isFinite(g.west)||!Number.isFinite(g.south)||!Number.isFinite(g.step)||g.step<=0||typeof live.amount!=='string'||live.amount.length!==4*Math.ceil(g.nx*g.ny*2/3)||!Number.isFinite(t)||t%300000!==0||from<start||t>end||t>now||now-t>20*60000||!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))return rows;
 const sample=radarGridAt(live,point,now);
 if(!Number.isFinite(sample?.amount)||sample.amount<0||sample.time!==t)return rows;
 const overlap=rows.filter(r=>r.start<t&&r.end>from);
 // A valid aggregate RW interval cannot be split. A missing entire RW
 // interval likewise cannot turn into a complete hour from one RY scan.
 // Replace only an exactly coincident missing RY pixel or uncovered slot.
 if(overlap.some(r=>r.start!==from||r.end!==t||r.source!=='DWD RADOLAN RY'||Number.isFinite(r.amount)))return rows;
 return [...rows.filter(r=>!overlap.includes(r)),{start:from,end:t,amount:sample.amount,source:'DWD RADOLAN RY'}].sort((a,b)=>a.start-b.start);
}
function localObservedPrecipitationAccumulation(point,start,end,now){
 const rows=localObservedPrecipitationIntervals(point,start,end,now);let cursor=start,sum=0,covered=0,gaps=0;
 for(const r of rows){if(r.start!==cursor)gaps++;cursor=r.end;if(Number.isFinite(r.amount)&&r.amount>=0){sum+=r.amount;covered+=r.end-r.start;}else gaps++;}
 return {sum:covered?sum:NaN,covered,through:cursor,complete:covered===end-start&&!gaps&&cursor===end,rows};
}
// A gust maximum belongs to its reporting interval, not merely its
// ending timestamp. Legacy reports without a proven period are only
// an explicitly uncertain fallback; never compare them to contained maxima.
function historicalGustForHour(history,start,end){
 const known=[],legacy=[];
 for(const r of history){
  const value=r?.values?.gust,t=r?.time,n=r?.gustInterval;
  if(!Number.isFinite(value)||value<0||!Number.isFinite(t)||t<=start||t>end)continue;
  if(n===null||n===undefined){legacy.push({value,time:t,intervalMinutes:null,unverified:true});continue;}
  if(!Number.isFinite(n)||n<=0||t-n*60000<start)continue;
  known.push({value,time:t,intervalMinutes:n,unverified:false});
 }
 const candidates=known.length?known:legacy;if(!candidates.length)return null;
 // A ten-minute report is a valid partial maximum, but not a proof of
 // the maximum over sixty minutes unless the known intervals cover it.
 let cursor=start;
 for(const r of known.slice().sort((a,b)=>a.time-a.intervalMinutes*60000-b.time+b.intervalMinutes*60000)){
  const from=r.time-r.intervalMinutes*60000;if(from>cursor)break;cursor=Math.max(cursor,r.time);
 }
 return {...candidates.reduce((a,b)=>a.value>=b.value?a:b),complete:cursor===end};
}
function localPrecipitationHour(point,start,now,block=null,current=null){
 const end=start+HOUR_MS,exact=point?forecastPeriod(point,start,now,end,null,true):null;
 const regional=point&&end<=now+48*HOUR_MS&&exact?.model!=='ICON-D2'?forecastPeriod(point,start,now,end):null;
 const p=regional?.model==='ICON-D2'?regional:exact?.model==='ICON-D2'||Number.isFinite(exact?.rain)?exact:regional||(point?forecastPeriod(point,start,now,end):block);
 const f=p?.data?frameAt(p.data,point,end):p?.rows?.at(-1)||null,modelRain=p?.step===1&&Number.isFinite(p.rain)?p.rain:NaN;
 const coarse=p?.nativeIntervals?.find(r=>start>=r.start&&end<=r.end),model=Number.isFinite(modelRain)?modelRain:NaN;
 const rv=radarForecastRows(radarNowcastData,point,now),recentRV=start<now&&end>now?radarForecastRows(radarNowcastData,point,now,true):[],segments=[];let cursor=start;
 const ledger=typeof WeatherObservation!=='undefined'&&point;
 // A five-minute RY measurement cannot resolve its still-open interval.
 // For the current hour, forecast from the last completed time boundary.
 // Any earlier, genuinely missing observation remains a gap.
 const projectionStart=ledger&&start<now&&now<end?Math.max(start,Math.floor(now/300000)*300000):now;
 const addModel=(s,e)=>{if(e>s)segments.push({start:s,end:e,amount:model*(e-s)/HOUR_MS,source:'Modell'});};
 // Completed elapsed intervals are never filled by a forecast. Preserve
 // genuine gaps; only the currently open five-minute radar interval enters
 // the explicitly labelled provisional rest forecast.
 if(ledger&&start<now){const pastEnd=Math.min(end,projectionStart),obs=localObservedPrecipitationIntervals(point,start,pastEnd,now);
  for(const r of obs){if(r.start>cursor)segments.push({start:cursor,end:r.start,amount:NaN,source:'Beobachtung fehlt'});segments.push(r);cursor=r.end;}
  if(cursor<pastEnd)segments.push({start:cursor,end:pastEnd,amount:NaN,source:'Beobachtung fehlt'});cursor=pastEnd;
  if(start<now&&end>now&&recentRV.length){
   const revised=[];for(const row of segments){if(row.source!=='Beobachtung fehlt'||row.start<now-15*60000||row.end>pastEnd||row.start%300000||row.end%300000){revised.push(row);continue;}
    let at=row.start;for(const r of recentRV){if(r.start!==at||r.end>row.end||r.issued>r.start)continue;revised.push({...r,source:'DWD RV · zeitnahe Ersatzschätzung'});at=r.end;}
    if(at<row.end)revised.push({start:at,end:row.end,amount:NaN,source:'Beobachtung fehlt'});
   }segments.splice(0,segments.length,...revised);
  }
 }
 for(const r of rv){const s=Math.max(start,projectionStart,r.start),e=Math.min(end,r.end);if(e<=s)continue;addModel(cursor,s);segments.push({start:s,end:e,amount:r.amount*(e-s)/(r.end-r.start),source:r.source});cursor=e;}
 addModel(cursor,end);const rain=segments.every(r=>Number.isFinite(r.amount))?segments.reduce((sum,r)=>sum+r.amount,0):NaN,radarUsed=segments.some(r=>r.source==='DWD RV');
 // A small positive RV accumulation is still forecast precipitation. The
 // former 0.1 mm gate discarded even explicit, wet, same-interval model
 // phase evidence. Retain that evidence only when the model interval itself
 // is wet and provides a concrete code; a dry/unknown model cannot classify
 // an isolated radar echo. Amounts and warning logic are unchanged.
 const explicitWeakPhase=radarUsed&&rain>0&&rain<.1&&f&&!f.interpolated&&frameVal(f,'rainrate')>0&&
  ([50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,77,80,81,82,83,84,85,86,87,88,89,90,95,96,99].includes(frameVal(f,'ww'))||
   [1,3,5,6,7,8,12].includes(frameVal(f,'ptype')));
 // Only a completely model-supplied future hour may use its source-bound
 // native interval for phase. Preserve the existing radar/observation path
 // and never use a snowfall proof to classify radar-replaced water.
 const phaseInterval=start>=now&&!radarUsed&&segments.length&&segments.every(s=>s.source==='Modell')?p?.nativeIntervals?.find(r=>r.start===start&&r.end===end&&r.hours===1&&r.frame?.d===f?.d&&r.frame?.hour===f?.hour&&Number.isFinite(r.amount)&&Math.abs(r.amount-rain)<1e-8):null;
 let weather=Number.isFinite(rain)?forecastIcon(f&&(!radarUsed||rain>=.1||rain>0&&explicitWeakPhase)?[phaseInterval||{frame:f,amount:rain,hours:1}]:[],rain,1,frameVal(f,'cloud'),isNightAt((start+end)/2,point)):frameWeather(f);
 if(!Number.isFinite(rain)&&p?.step>1&&coarse){weather=forecastIcon([coarse],coarse.amount,coarse.hours,frameVal(f,'cloud'),isNightAt((start+end)/2,point));weather={...weather,source:'Modellintervall '+coarse.hours+' h · keine stündlich aufgelöste Niederschlagszeit'};}
 const rainSource=ledger&&start<now?'RADOLAN · Beobachtung + Restprognose ab letztem abgeschlossenen 5-Minuten-Intervall'+(segments.some(r=>r.source==='DWD RV · zeitnahe Ersatzschätzung')?' · letzte fehlende 5-Minuten-Beobachtung als RV-Ersatzschätzung':''):radarUsed?(segments.every(r=>r.source==='DWD RV')?'DWD RV · Radarprognose':'DWD RV + Modell'):'Modell';
 if(radarUsed&&Number.isFinite(rain))weather={...weather,source:rainSource+(rain>0?' · Niederschlagsart aus Modell, nicht vom Radar bestätigt':'')};
 const elapsed=end<=now;
 const sample=elapsed&&ledger?WeatherObservation.localTemperatureSeries?.(point,observationHeight(point),Math.max(start,end-20*60000),end)?.at(-1):null;
 const temperatureModel=elapsed?null:temperatureForecastAt(point,end,now),modelTemperature=temperatureModel?.value;
 const temperature=elapsed?sample?.temperature??NaN:modelTemperature;
 if(elapsed&&ledger){
  const history=WeatherObservation.localHistoricalSurface?.(point,observationHeight(point),start,end)||[],values={};
  const historicalGust=historicalGustForHour(history,start,end);if(historicalGust)values.gust=historicalGust.value;
  for(const id of ['cloud','wind','winddir','dew','rh2','slp','visibility','snowDepth']){const valid=history.filter(r=>Number.isFinite(r.values[id]));if(valid.length)values[id]=valid.at(-1).values[id];}
  const measuredTemps=history.map(r=>r.values.temp2).filter(Number.isFinite),native=p?.nativeIntervals?.length===1?p.nativeIntervals[0]:null,nativeGenerated=Date.parse(native?.frame?.d?.generated);
  let modelTemps=native&&native.start===start&&native.end===end&&native.hours===1&&native.before?.d===native.frame?.d&&!native.before?.interpolated&&!native.frame?.interpolated&&native.before?.time===start&&native.frame?.time===end&&Number.isFinite(nativeGenerated)&&nativeGenerated<=start?[frameVal(native.before,'temp2'),frameVal(native.frame,'temp2')].filter(Number.isFinite):[];
  // A run issued after this observed hour began cannot supply historical
  // thermal evidence. Select an earlier existing native run instead, with
  // both exact endpoints and publication before the hour; never use hindsight.
  if(modelTemps.length!==2&&!measuredTemps.length&&!Number.isFinite(temperature)&&typeof forecastCandidates==='function'){
   for(const d of forecastCandidates(start,end,now,point)){
    const generated=Date.parse(d.generated);if(!Number.isFinite(generated)||generated<Date.parse(d.run)||generated>start||d.hours[1]!==1)continue;
    const a=frameAt(d,point,start),b=frameAt(d,point,end);if(!a||!b||a.interpolated||b.interpolated||a.time!==start||b.time!==end)continue;
    const v=[frameVal(a,'temp2'),frameVal(b,'temp2')];if(validatedSnowTemperatureSpan(v)){modelTemps=v;break;}
   }
  }
  const snowTemperatureSpan=validatedSnowTemperatureSpan([...measuredTemps,...(Number.isFinite(temperature)?[temperature]:[]),...modelTemps]);
  return {start,end,point,frame:null,snowTemperatureSpan,temperature,modelTemperature:NaN,cloud:values.cloud,observed:sample?.kind==='direct',temperatureEstimated:sample?.kind==='estimate',historical:true,historicalValues:values,historicalGust,rain,weather:historicalHourWeather(history,rain,point,start,end,null,segments,now),rainSource:'RADOLAN · Beobachtung',segments};
 }
 const nativeSnow=nativeSnowModelEstimate(p,start,end,now,true);
 let fusionBasis=nativeSnow;
 // RV can forecast precipitation in an interval where the preferred model
 // is dry. Its zero total cannot define a solid fraction. Use an earlier
 // eligible wet native run of the same model only when independently
 // validated snow/total fields exist and NO positive model remainder would
 // be reweighted. The RV amount itself is not changed or double-counted.
 if(!(fusionBasis?.modelWater>0)&&p?.data&&model===0&&segments.some(r=>r.source==='DWD RV'&&r.amount>0)&&segments.every(r=>r.source!=='Modell'||r.amount===0)&&typeof forecastCandidates==='function'){
  for(const d of forecastCandidates(start,end,now,point)){
   if(d===p.data||d.model!==p.data.model||Date.parse(d.run)>=Date.parse(p.data.run)||Date.parse(d.generated)>Math.min(start,now)||d.hours[1]!==1)continue;
   const candidate=nativeSnowModelEstimate(forecastPeriod(point,start,now,end,d,true),start,end,now,true);
   if(candidate?.modelWater>0){fusionBasis=candidate;break;}
  }
 }
 const fused=fusionBasis&&segments.some(r=>r.source.startsWith('DWD RV')||r.source==='DWD RADOLAN RY'&&r.amount>0)?fusedSnowForSegments(fusionBasis,segments,start,end,point,now):null;
 return applyCurrentHour({start,end,frame:f,temperatureFrame:temperatureModel?.frame,temperatureFrames:temperatureModel?.frames,temperatureSource:elapsed?(sample?.source||'Keine örtliche Temperaturbeobachtung'):(temperatureModel?.source||'Prognose fehlt'),point,temperature,modelTemperature,cloud:frameVal(f,'cloud'),observed:sample?.kind==='direct',temperatureEstimated:sample?.kind==='estimate',rain,...modelSnowForSegments(p,segments,start,end),fusedSnowEstimate:fused,modelSnowEstimate:fused?null:nativeSnowModelEstimate(p,start,end,now),weather,model:p?.model,step:p?.step,raster:p?.raster,rainSource,radarUsed,segments},current);
}
// Observation-anchored short-range forecast. Use the same run's model
// value at the observation time as the reference, preserving its evolution.
// Full fresh bias for the first two hours, gradual fade to zero at four hours.
// These are heuristic forecast adjustments, not observations or a new NWP run.
const localNowcastFields=['temp2','cloud','wind','gust','winddir','dew','rh2','slp'];
function shortRangeWeight(sample,now,target){
 if(!['observation','analysis','estimate'].includes(sample?.kind)||!Number.isFinite(sample.value)||!Number.isFinite(sample.time)||sample.time>now||now-sample.time>90*60000||target<=now||target-now>=4*HOUR_MS)return 0;
 const lead=(target-now)/HOUR_MS,age=(now-sample.time)/60000;
 return Math.min(1,Math.max(0,(4-lead)/2))*Math.min(1,Math.max(0,(90-age)/60));
}
// A raw station value remains visible in the current hour, but its
// residual may be transported to a forecast only when it represents the
// actual site, measurement height and a sufficiently fresh observation.
// Interpolated and station-nearby values are not validated residuals.
function compatibleSurfaceResidual(sample,id,now){
 if(!['temp2','wind','winddir'].includes(id))return true;
 if(!sample)return false;
 const stationBased=['station','station-nearby','spatial'].includes(sample.provenance);
 if(stationBased){
  if(sample.provenance!=='station'||sample.sameSite!==true||sample.kind!=='observation'||!Number.isFinite(sample.time)||now-sample.time>60*60000)return false;
  return id==='temp2'?sample.sensorHeightM===2:sample.nominal10m===true&&Number.isFinite(sample.sensorHeightM)&&sample.sensorHeightM>=9.5&&sample.sensorHeightM<=10.5;
 }
 // Native model analyses already use screen temperature / 10-m wind.
 // Unverified observation/estimate provenance is not a comparable wind.
 return id==='temp2'||sample.kind==='analysis';
}
function adjustedShortRangeValue(raw,baseline,sample,now,target,id){
 const weight=compatibleSurfaceResidual(sample,id,now)?shortRangeWeight(sample,now,target):0;
 if(!weight||!Number.isFinite(raw)||!Number.isFinite(baseline))return raw;
 const circular=id==='winddir',anomaly=circular?((sample.value-baseline+540)%360)-180:sample.value-baseline;
 const value=raw+weight*anomaly;
 if(circular)return (value%360+360)%360;
 if(id==='cloud'||id==='rh2')return Math.max(0,Math.min(100,value));
 if(id==='wind'||id==='gust')return Math.max(0,value);
 return value;
}
function shortRangeFrameValue(f,id){
 if(id==='winddir'&&f?.interpolated){const a=shortRangeFrameValue(f.before,id),b=shortRangeFrameValue(f.after,id);return Number.isFinite(a)&&Number.isFinite(b)?(a+(((b-a+540)%360)-180)*f.fraction+360)%360:NaN;}
 return id==='rh2'?frameHumidity(f):frameVal(f,id);
}
function shortRangeFogForecast(h,current,values,weather){
 const fog=current.weather,lead=(h.end-current.now)/HOUR_MS;
 if((!fog?.fogObserved&&!fog?.fogRisk)||!Number.isFinite(fog.fogTime)||current.now-fog.fogTime>30*60000||fog.fogTime>current.now||lead<=0||lead>2)return weather;
 const sky=/^(0[1-9]|10)_/.test(weather?.icon||'');
 if(!sky||Number.isFinite(h.rain)&&h.rain>=.1)return weather;
 // This row describes an interval, not just its end. Preserve fresh,
 // observed fog at the next hour boundary unless local observations show
 // improving visibility. Unrelated model humidity cannot clear it.
 const boundaryLead=(h.start-current.now)/HOUR_MS;
 if(fog.fogObserved&&boundaryLead>0&&boundaryLead<=1&&fog.fogLiftTrend===false)
  return {icon:'43_nebel',condition:'Nebel',source:'Kurzfristprognose · örtlich beobachteter Nebel fortgeschrieben',fogPersistence:true};
 if(!Number.isFinite(h.rain))return weather;
 const t=values.temp2,td=values.dew,rh=values.rh2;
 if(![t,td,rh].every(Number.isFinite)||t-td<-.2||t-td>1.2||rh<93||rh>100)return weather;
 if(fog.fogRisk)return {icon:'43_nebel',condition:'Nebel weiter möglich',source:'Kurzfristprognose · lokales Nebelpotenzial + fortbestehende bodennahe Sättigung; keine Bestätigung'};
 return {icon:t<=0?'66_gefrierender_nebel':'43_nebel',condition:t<=0?'Gefrierender Nebel möglich':'Nebel wahrscheinlich',source:'Kurzfristprognose · beobachteter Nebel + fortbestehende bodennahe Sättigung; keine prognostizierte Messsichtweite'};
}
function applyCurrentHour(h,current){
 if(!current)return h;
 const sample=current.temperature,valid=['observation','analysis','estimate'].includes(sample?.kind)&&Number.isFinite(sample.value);
 if(h.start===current.start)return {...h,temperature:valid?sample.value:h.temperature,cloud:Number.isFinite(current.live?.cloud?.value)?current.live.cloud.value:h.cloud,temperatureSample:valid?sample:null,currentHour:true,currentSamples:current.live||null,currentWindForecast:current.windForecast||{},temperatureDisplay:current.temperatureDisplay||sample,weather:current.weather,observedRate:current.rate};
 if(h.start<current.start||!Number.isFinite(current.now)||h.end-current.now>=4*HOUR_MS)return h;
 const baseline=(id,v)=>{const frame=id==='temp2'?(h.temperatureFrame||h.frame):h.frame;return frame?.d&&Number.isFinite(v?.time)?shortRangeFrameValue(frameAt(frame.d,h.point,v.time),id):NaN};
 const forecastValues={},adjustedFields=[];
 for(const id of localNowcastFields){
  const raw=id==='temp2'?h.temperature:id==='cloud'?h.cloud:shortRangeFrameValue(h.frame,id),v=id==='temp2'?sample:current.live?.[id];
  // Gust maxima describe an interval, not an instantaneous wind measurement.
  // Do not subtract a diagnosed/observed interval from a mismatched model interval.
  const value=id==='gust'?raw:adjustedShortRangeValue(raw,baseline(id,v),v,current.now,h.end,id);
  forecastValues[id]=value;if(Number.isFinite(value)&&Math.abs(value-raw)>.01)adjustedFields.push(id);
 }
 // Mean wind and gust maxima require separate validated corrections.
 // Leave the original model gust interval unchanged, even if an admissible
 // directly measured mean-wind anomaly adjusts the wind forecast.
 const temperature=forecastValues.temp2,cloud=forecastValues.cloud;
 if(Number.isFinite(temperature)&&Number.isFinite(forecastValues.dew)&&adjustedFields.some(id=>id==='temp2'||id==='dew')){
  forecastValues.dew=Math.min(temperature,forecastValues.dew);
  if(temperature>-60&&temperature<60&&forecastValues.dew>-60){
   forecastValues.rh2=Math.min(100,Math.max(0,100*Math.exp(17.62*forecastValues.dew/(243.12+forecastValues.dew)-17.62*temperature/(243.12+temperature))));
   if(!adjustedFields.includes('rh2'))adjustedFields.push('rh2');
  }
 }
 const sky=/^(0[1-9]|10)_/.test(h.weather?.icon||'');
 const weather=shortRangeFogForecast(h,current,forecastValues,adjustedFields.includes('cloud')&&sky?{...cloudWeather(cloud,isNightAt(h.end,h.point)),source:'Kurzfristprognose · örtliche Analyse + Modelltrend'}:h.weather);
 return {...h,cloud,temperature,weather,forecastValues,nowcastAdjusted:adjustedFields.length>0,adjustedFields};
}
function hourlyField(h,id){
 if(h.historical)return id==='temp2'?h.temperature:h.historicalValues?.[id];
 if(h.currentHour&&Number.isFinite(h.currentSamples?.[id]?.value))return h.currentSamples[id].value;
 if(id==='temp2')return h.temperature;if(id==='cloud')return h.cloud;
 return h.forecastValues?.[id]??shortRangeFrameValue(h.frame,id);
}
function periodHourTemperature(p,point,start,now){
 const end=start+HOUR_MS;
 if(Number.isFinite(now))return temperatureForecastAt(point,end,now).value;
 if(p.members?.length){
  const values=p.members.map(m=>periodHourTemperature(m,point,start));
  return values.every(Number.isFinite)?values.reduce((a,b)=>a+b,0)/values.length:NaN;
 }
 const frame=p.data?frameAt(p.data,point,end):p.rows?.find(f=>f.time===end);
 return frameVal(frame,'temp2');
}
function summarizeTemperatureHours(hours){
 const values=hours.map(h=>h.temperature);
 if(!values.length||!values.every(Number.isFinite))return {lo:NaN,hi:NaN,mean:NaN,minHour:null,maxHour:null};
 const lo=Math.min(...values),hi=Math.max(...values);
 return {lo,hi,mean:values.reduce((a,b)=>a+b,0)/values.length,minHour:hours.find(h=>h.temperature===lo),maxHour:hours.find(h=>h.temperature===hi)};
}
function dominantSectionWeather(hours){
 const tally=new Map(),verifiedTally=new Map();let total=0;for(const h of hours){const w=h.weather;if(!w||(!w.icon&&w.condition==='Wetter nicht vollständig erfasst'))continue;const key=w.icon||w.condition;const a=tally.get(key)||{w,duration:0,rain:0};a.duration+=h.end-h.start;if(Number.isFinite(h.rain)){a.rain+=h.rain;total+=h.rain;
  if(h.historical&&h.rain>0&&w.phase&&!w.phaseUnavailable&&w.phase!=='unknown'&&Number.isFinite(w.wetSupportFraction)&&w.wetSupportFraction>0&&w.wetSupportFraction<=1){const key=[w.phase,w.icon,w.intensity].join('/'),v=verifiedTally.get(key)||{w,rain:0,duration:0};v.rain+=h.rain;v.duration+=(h.end-h.start)*w.wetSupportFraction;verifiedTally.set(key,v);}
 }tally.set(key,a);}
 const ranked=[...tally.values()].sort((a,b)=>b.duration-a.duration),hazard=ranked.find(r=>/gefrierender_regen|gewitter|hagel/.test(r.w.icon||''));
 const wet=total>=2?ranked.find(r=>r.rain>0&&/regen|schnee|niederschlag|graupel|hagel|eiskörner|schauer/.test((r.w.icon||'')+' '+(r.w.condition||'').toLowerCase())):null;
 // A verified intermittent wet event must not vanish behind the most
 // common sky code. Its graphic uses the measured wet-scan fraction, not
 // a full-period cloud/event. Only use this when the assessed wet hours
 // explain the known water and the former representative is merely sky.
 const verified=[...verifiedTally.values()].sort((a,b)=>b.rain-a.rain||b.duration-a.duration),verifiedTotal=verified.reduce((n,r)=>n+r.rain,0),allWater=hours.every(h=>Number.isFinite(h.rain)&&h.rain>=0)?hours.reduce((n,h)=>n+h.rain,0):NaN;
 const shortWet=!hazard&&!wet&&/^0[1-9]_|^10_/.test(ranked[0]?.w?.icon||'')&&allWater>0&&verifiedTotal>=allWater*.8?verified[0]?.w:null;
 const selected=(hazard||wet)?.w||shortWet||ranked[0]?.w;
 if(!hazard&&total>=.1){
  const phases=hours.filter(h=>h.rain>0&&h.end>h.start&&h.weather?.phase).sort((a,b)=>a.start-b.start);
  const disjoint=phases.every((h,i)=>!i||h.start>=phases[i-1].end);
  const rain=phases.filter(h=>['rain','drizzle'].includes(h.weather.phase)).reduce((n,h)=>n+h.rain,0);
  const snow=phases.filter(h=>h.weather.phase==='snow').reduce((n,h)=>n+h.rain,0);
  if(disjoint&&rain>=.1&&snow>=.1&&Math.min(rain,snow)>=total*.05){const representativePhase=rain>=snow?'rain':'snow',tier=Math.max(...phases.filter(h=>representativePhase==='rain'?['rain','drizzle'].includes(h.weather.phase):h.weather.phase==='snow').map(h=>h.weather.intensity||1));return {...precipitationWeather('mixed_interval',NaN,{tier}),representativePhase,representativeIntensity:tier,phaseWater:{rain,snow},temporalPhaseChange:true,source:'Zeitlich getrennte bewertete Regen- und Schneestunden'};}
 }
 // Do not change the existing dry-period or hazardous-phase selection.
 // For a completed wet section, use the actual observed RY phase mass
 // (including the unknown share) instead of counting unknown hours.
 const wetEvidence=hours.filter(h=>h.rain>0).map(h=>h.weather?.phaseEvidence).filter(Boolean);
 const partialOrVaried=wetEvidence.some(e=>e.rain+e.drizzle<e.total)||(wetEvidence.some(e=>e.rain>0)&&wetEvidence.some(e=>e.drizzle>0));
 const liquid=!hazard&&partialOrVaried&&(total>=2||/regen|niederschlag/.test(selected?.icon||''))?historicalSectionLiquid(hours):null;
 return liquid||selected||{icon:null,condition:'Wetter nicht vollständig erfasst'};
}
function harmonizeLocalPeriod(p,point,now,current=null){
 const first=Math.floor(now/HOUR_MS)*HOUR_MS,ledger=typeof WeatherObservation!=='undefined'&&point&&p.start>=dailyBoundaries(now,0)[0];if((p.end<=first&&!ledger)||p.start>=first+24*HOUR_MS||!Number.isInteger(p.duration))return p;
 const localHours=Array.from({length:p.duration},(_,i)=>localPrecipitationHour(point,p.start+i*HOUR_MS,now,p,current));
 const aggregate=(id,max=false)=>{const v=localHours.map(h=>hourlyField(h,id));return v.length&&v.every(Number.isFinite)?(max?Math.max(...v):v.reduce((s,x)=>s+x,0)/v.length):NaN};
 const hasHistory=localHours.some(h=>h.historical),use=(id,fallback,max=false)=>{const v=aggregate(id,max);return Number.isFinite(v)?v:hasHistory?NaN:fallback};
 const cloud=use('cloud',p.cloud),wind=use('wind',p.wind),hourlyGust=aggregate('gust',true),gust=hasHistory?hourlyGust:Number.isFinite(p.gust)?Math.max(p.gust,Number.isFinite(hourlyGust)?hourlyGust:p.gust):hourlyGust,slp=use('slp',p.slp),dew=aggregate('dew'),rh2=aggregate('rh2');
 const historicalWeather=hasHistory?dominantSectionWeather(localHours):null;
 const localFields={cloud,wind,gust,slp,dew,rh2,hasHistory,gustWindowUnverified:localHours.some(h=>h.historicalGust?.unverified),...(hasHistory?{weather:historicalWeather}:{}),nowcastAdjusted:localHours.some(h=>h.nowcastAdjusted)};
 if(!localHours.every(h=>Number.isFinite(h.rain))){const radarUsed=localHours.some(h=>h.radarUsed);return {...p,localHours,...localFields,radarUsed,...(radarUsed||ledger&&p.start<now?{rain:NaN}: {})};}
 const rain=localHours.reduce((sum,h)=>sum+h.rain,0),intervals=localHours.map(h=>({frame:h.frame,start:h.start,end:h.end,hours:1,amount:h.rain})),radarUsed=localHours.some(h=>h.radarUsed);
 return {...p,localHours,rain,...localFields,intervals,radarUsed,rainEstimated:false,weather:hasHistory?historicalWeather:forecastIcon(intervals,rain,p.duration,cloud,isNightAt((p.start+p.end)/2,point))};
}
function harmonizePeriodTemperature(p,point,now){
 const temperatureHours=p.localHours||Array.from({length:p.duration},(_,i)=>{const start=p.start+i*HOUR_MS,end=start+HOUR_MS,sample=temperatureForecastAt(point,end,now);return {start,end,temperature:sample.value,temperatureFrames:sample.frames};});
 return {...p,temperatureHours,...summarizeTemperatureHours(temperatureHours)};
}
function hourlyRainWindow(hours,start,end){
 let cursor=start,sum=0;for(const h of hours)for(const r of h.segments||[]){const a=Math.max(start,r.start),b=Math.min(end,r.end);if(b<=a)continue;if(a!==cursor||!Number.isFinite(r.amount)||r.amount<0)return NaN;sum+=r.amount*(b-a)/(r.end-r.start);cursor=b;}return cursor===end?sum:NaN;
}
// A current hour can lack an earlier observation while its remaining
// forecast is fully covered. Clip the *same* disjoint interval ledger at
// the actual time, including the already-open five-minute interval.
function currentHourRainDetail(hour,now){
 if(Number.isFinite(hour.rain)&&hour.rain>=0)return {amount:hour.rain,restOnly:false};
 if(!hour.currentHour||!Number.isFinite(now)||now<hour.start||now>=hour.end)return {amount:NaN,restOnly:false};
 const amount=hourlyRainWindow([hour],now,hour.end);
 return {amount,restOnly:Number.isFinite(amount)};
}
// Persist only complete, elapsed RADOLAN sections, never a forecast.
// Location selection can change the UTC instant of local midnight. Keep
// each cached place's own still-active civil day, not the selected place's
// day suffix. Legacy records without an end remain bounded by 26 hours and
// can only be used on their exact original place/start key.
function cachedCivilDayWindow(key,knownEnd,now){
 const suffix=typeof key==='string'?key.slice(key.lastIndexOf('/')+1):'';
 if(!/^-?\d+$/.test(suffix))return null;
 const start=Number(suffix),validEnd=Number.isFinite(knownEnd)&&knownEnd-start>=22*3600000&&knownEnd-start<=26*3600000;
 const end=validEnd?knownEnd:start+26*3600000;
 return Number.isFinite(start)&&start<=now&&now<end?{start,end,knownEnd:validEnd?end:null}:null;
}
function closedRadarCoverage(rows,start,end){
 const coverage=[];let cursor=start,sum=0;
 for(const r of rows||[]){
  const rank=r.source==='DWD RADOLAN RW'?2:r.source==='DWD RADOLAN RY'?1:0;
  if(!rank||r.start!==cursor||!Number.isFinite(r.end)||r.end> end||r.end<=cursor||!Number.isFinite(r.amount)||r.amount<0)return null;
  sum+=r.amount;cursor=r.end;
  if(coverage.at(-1)?.[2]===rank)coverage.at(-1)[1]=cursor;
  else coverage.push([r.start,cursor,rank]);
 }
 return cursor===end&&end>start&&Number.isFinite(sum)?{sum,coverage}:null;
}
function validClosedRadarCoverage(coverage,start,end){
 if(!Array.isArray(coverage))return false;
 let cursor=start;
 for(const band of coverage){
  if(!Array.isArray(band)||band[0]!==cursor||!Number.isFinite(band[1])||band[1]<=cursor||band[1]>end||![1,2].includes(band[2]))return false;
  cursor=band[1];
 }
 return end>start&&cursor===end;
}
function retainsRadarQuality(next,previous){
 let i=0,j=0;
 while(i<next.length&&j<previous.length){
  const n=next[i],p=previous[j];
  if(n[2]<p[2])return false;
  if(n[1]<=p[1])i++;
  if(p[1]<=n[1])j++;
 }
 return i===next.length&&j===previous.length;
}
// Persist the exact complete observed hourly ledger, not inferred splits
// of the section total. Preserve only validated archive/observed phase data.
function validHistoricalPhaseRecord(record){
 if(!record||!Array.isArray(record.reports)||record.reports.length>10||!record.reports.every(v=>Number.isInteger(v)&&v>=2&&v<=11))return null;
 const a=record.archive;if(a===null)return record.reports.length?{archive:null,reports:record.reports}:null;
 if(!a||!(a.phase===null||Number.isInteger(a.phase)&&a.phase>=2&&a.phase<=11))return null;
 const e=a.evidence;if(e!=null&&(![e.total,e.rain,e.drizzle,e.wet].every(Number.isInteger)||e.total<=0||e.total>=65535||e.rain<0||e.drizzle<0||e.rain+e.drizzle>e.total||e.wet<1||e.wet>12||typeof e.incompatible!=='boolean'))return null;
 const w=a.winter;if(w!=null&&(!e||![w.snow,w.mixed].every(v=>Number.isInteger(v)&&v>=0&&v<65535)||w.snow+w.mixed+e.rain+e.drizzle>e.total))return null;
 const f=a.wetFraction;if(f!=null&&(!Number.isFinite(f)||f<=0||f>1))return null;
 if(a.phase!==null&&(!Number.isInteger(a.wet)||a.wet<1||a.wet>12||!(a.rate>0)||!(a.peak>=a.rate)||!Number.isFinite(a.peak)))return null;
 return {archive:a,reports:record.reports};
}
function closedObservedHourRecord(h){
 if(!h?.historical||h.end-h.start!==HOUR_MS||!Number.isFinite(h.rain)||h.rain<0)return null;
 const complete=closedRadarCoverage(h.segments,h.start,h.end);
 if(!complete||Math.abs(complete.sum-h.rain)>1e-8)return null;
 const snowTemperatureSpan=h.rain>0&&h.snowTemperatureSpan?validatedSnowTemperatureSpan(h.snowTemperatureSpan):null;
 return {start:h.start,end:h.end,rain:h.rain,segments:h.segments.map(r=>({start:r.start,end:r.end,amount:r.amount,source:r.source})),phase:h.rain>0?validHistoricalPhaseRecord(h.weather?.phaseRecord):null,...(snowTemperatureSpan?{snowTemperatureSpan}:{})};
}
function recoverClosedObservedHours(p,previous,point,acceptedFresh){
 if(!Array.isArray(p.localHours)||!p.localHours.length)return [];
 const old=new Map((Array.isArray(previous)?previous:[]).filter(r=>r&&r.end-r.start===HOUR_MS&&r.start>=p.start&&r.end<=p.end).map(r=>[r.start,r]));
 const records=[];
 for(const h of p.localHours){
  if(!h.historical)continue;
  const prior=old.get(h.start),valid=prior&&Array.isArray(prior.segments)&&closedRadarCoverage(prior.segments,h.start,h.end);
  const fresh=closedObservedHourRecord(h);
  const previousValid=valid&&Number.isFinite(prior.rain)&&prior.rain>=0&&Math.abs(valid.sum-prior.rain)<1e-8;
  // Respect the same conservative RW-over-RY ordering used by closed sections.
  if(previousValid&&!acceptedFresh){
   h.rain=prior.rain;h.segments=prior.segments;
  }
  if(previousValid&&prior.snowTemperatureSpan&&!validatedSnowTemperatureSpan(h.snowTemperatureSpan)){const temp=validatedSnowTemperatureSpan(prior.snowTemperatureSpan);if(temp)h.snowTemperatureSpan=temp;}
  if(Number.isFinite(h.rain)&&h.rain>=0){
   const phase=previousValid?validHistoricalPhaseRecord(prior.phase):null;
   if(h.rain>0&&(!h.weather?.phaseRecord||phase)){
    const rows=globalThis.WeatherObservation?.localHistoricalSurface?.(point,typeof observationHeight==='function'?observationHeight(point):NaN,h.start,h.end)||[];
    h.weather=historicalHourWeather(rows,h.rain,point,h.start,h.end,phase,h.segments);
   }
   if(h.rain===0&&previousValid&&!fresh&&(!h.weather?.icon||h.weather.phase))h.weather=historicalHourWeather([],0,point,h.start,h.end);
  }
  const record=closedObservedHourRecord(h);if(record)records.push(record);
 }
 p.weather=dominantSectionWeather(p.localHours);
 return records;
}
function retainClosedRadarAmounts(day,point,now){
 const storage='weather-daily-radar-sections-v2',key=pointKey(point)+'/'+day.start,dayEnd=day.end??day.periods.at(-1)?.end;
 let saved={};try{saved=JSON.parse(localStorage.getItem(storage)||'{}')||{};}catch{}
 const previousKeys=Object.keys(saved).length;
 saved=Object.fromEntries(Object.entries(saved).filter(([k,v])=>Array.isArray(v)&&cachedCivilDayWindow(k,k===key?dayEnd:v.find(r=>Number.isFinite(r?.dayEnd))?.dayEnd,now)).slice(-15));
 const records=saved[key]||[];let changed=Object.keys(saved).length!==previousKeys;
 const revision=globalThis.WeatherObservation?.radar?.generated;
 for(const [index,p] of day.periods.entries()){
  if(p.end>now)continue;
  p.elapsedSection=true;p.closedRadarWaterComplete=false;
  const previous=records[index],valid=previous?.start===p.start&&previous.end===p.end&&Number.isFinite(previous.rain)&&previous.rain>=0&&Number.isFinite(previous.revision)&&previous.revision*1000<=now&&validClosedRadarCoverage(previous.coverage,p.start,p.end);
  const fresh=typeof localObservedPrecipitationAccumulation==='function'?localObservedPrecipitationAccumulation(point,p.start,p.end,now):globalThis.WeatherObservation?.accumulation(point,p.start,p.end);
  const candidate=fresh?.complete?closedRadarCoverage(fresh.rows,p.start,p.end):null;
  const acceptedFresh=Number.isFinite(revision)&&revision*1000<=now&&candidate&&(!valid||revision>=previous.revision&&retainsRadarQuality(candidate.coverage,previous.coverage));
  if(acceptedFresh){
   p.rain=candidate.sum;p.closedRadarWaterComplete=true;
   records[index]={start:p.start,end:p.end,dayEnd,rain:candidate.sum,revision,coverage:candidate.coverage};
  }else if(valid){p.rain=previous.rain;p.closedRadarWaterComplete=true;records[index]={...previous,dayEnd};}
  else p.rain=NaN;
  if(p.closedRadarWaterComplete){
   const hours=recoverClosedObservedHours(p,valid?previous.hours:null,point,acceptedFresh);
   if(hours.length&&hours[0].start===p.start&&hours.at(-1).end===p.end&&hours.every((h,i)=>!i||h.start===hours[i-1].end)&&Math.abs(hours.reduce((n,h)=>n+h.rain,0)-p.rain)<1e-8)records[index].hours=hours;
   else delete records[index].hours;
   if(JSON.stringify(records[index])!==JSON.stringify(previous))changed=true;
  }
 }
 if(changed)try{localStorage.setItem(storage,JSON.stringify(records.length?{...saved,[key]:records}:saved));}catch{}
 day.rain=day.periods.every(p=>Number.isFinite(p.rain))?day.periods.reduce((sum,p)=>sum+p.rain,0):NaN;
}
// Use the same accepted closed source records for the daily balance as the
// four dayparts. When a transient fetch has gaps, previously verified closed
// RW/RY sections must not vanish from the 'Bisher gefallen' total.
function observedDayBalance(day,point,now){
 const end=Math.min(day.end,Math.floor(now/300000)*300000);
 let amount=0,covered=0,through=day.start,complete=true,cursor=day.start;
 for(const p of day.periods){
  const stop=Math.min(end,p.end);if(stop<=p.start)break;
  if(p.start!==cursor)complete=false;
  if(stop===p.end&&p.elapsedSection&&p.closedRadarWaterComplete&&Number.isFinite(p.rain)&&p.rain>=0){
   amount+=p.rain;covered+=stop-p.start;through=stop;
  }else{
   const a=localObservedPrecipitationAccumulation(point,p.start,stop,now);
   if(Number.isFinite(a.sum)&&a.sum>=0)amount+=a.sum;
   covered+=a.covered;through=Math.max(through,a.through);complete&&=a.complete;
  }
  cursor=stop;
 }
 return {sum:covered?amount:NaN,covered,through,complete:complete&&covered===end-day.start&&cursor===end};
}
// Only for the daily card. Leave phase, hour and warning calculations intact.
function dailySummaryWeather(day,now,graphic=null){
 const tally=new Map(),phaseMass=new Map(),phaseIntervals=[];let knownWater=0;
 function mass(w,amount,start,end){if(!Number.isFinite(amount)||amount<=0)return;knownWater+=amount;const phase=summaryPhase(w),g=phaseMass.get(phase)||{amount:0,icons:new Map()};phaseIntervals.push({phase,amount,start,end,phaseWater:w?.phaseWater});g.amount+=amount;const key=w?.icon||'69_niederschlag_unbestimmt',r=g.icons.get(key)||{w,amount:0};r.amount+=amount;g.icons.set(key,r);phaseMass.set(phase,g);}
 const toDay=w=>{if(!w?.icon)return w;const dayIcons={'07_klare_nacht':'01_sonnig','08_nachts_leicht_bewoelkt':'02_heiter','09_nachts_wolkig':'04_wolkig','10_nachts_bedeckt':'06_bedeckt','19_schauer_nacht':'17_schauer_2','27_schneeschauer_nacht':'25_schneeschauer_1','46_mond_nebel':'43_nebel','52_schneegewitter_nacht':'50_schneegewitter','55_gewitterregenschauer_nacht':'54_gewitterregenschauer_tag','56_gewitter_nacht':'34_nur_gewitter','59_schneeregenschauer_nacht':'58_schneeregenschauer_tag','63_nebel_schnee_nacht':'49_nebel_schnee','64_schneefall_nacht':'21_schnee_2','65_regen_nacht':'12_regen_2'};const skyLabels={'Klar':['01_sonnig','Sonnig'],'Heiter':['02_heiter','Heiter'],'Leicht bewölkt':['03_leicht_bewoelkt','Leicht bewölkt'],'Wolkig':['04_wolkig','Wolkig'],'Stark bewölkt':['05_stark_bewoelkt','Stark bewölkt'],'Bedeckt':['06_bedeckt','Bedeckt']};const sky=/^0[789]_|^10_/.test(w.icon)?skyLabels[w.condition]:null;return { ...w,icon:sky?.[0]||dayIcons[w.icon]||w.icon,condition:sky?.[1]||w.condition};};
 function add(w,duration){
  if(!w?.icon||duration<=0)return;w=toDay(w);
  const sky=/^0[1-6]_/.test(w.icon),group=sky?'sky':/schneeschauer/.test(w.icon)?'snow_shower':/schneeregenschauer/.test(w.icon)?'mixed_shower':/schauer/.test(w.icon)?'shower':w.icon.replace(/_\d+$/,'');
  const g=tally.get(group)||{duration:0,icons:new Map()};
  g.duration+=duration;
  const icon=g.icons.get(w.icon)||{w,duration:0};
  icon.duration+=duration;g.icons.set(w.icon,icon);tally.set(group,g);
 }
 for(const p of day.periods){
  if(p.localHours?.length){
   for(const h of p.localHours){
    if(h.end<=now&&!h.historical)continue;
    add(h.currentHour?currentWeatherDisplay(h.weather):h.weather,h.historical?h.end-h.start:h.end-Math.max(h.start,now));
    const amount=Number.isFinite(h.rain)?h.rain:(h.segments||[]).reduce((sum,r)=>sum+(Number.isFinite(r.amount)&&r.amount>=0?r.amount:0),0);
    mass(!h.currentHour&&Number.isFinite(h.rain)?h.weather:null,amount,h.start,h.end);
   }
  }else if(p.start>=now){
   // The period summary already resolves independent-family evidence. Use
   // its nonoverlapping physical amount once, not the underlying competing
   // model intervals (which may overlap or have incompatible phases).
   add(p.weather,p.end-p.start);mass(p.weather,p.rain,p.start,p.end);
  }
 }
 const entries=[...tally.entries()].sort((a,b)=>b[1].duration-a[1].duration);
 if(!entries.length)return day.start>=now?toDay(day.weather):null;
 // Exceptional hazards stay visible. A daily phase uses the same mass as
 // the hourly/native-interval rainfall total, not the longest wet condition.
 const hazard=entries.find(([,g])=>[...g.icons.values()].some(r=>/gefrierender_regen|gewitter|hagel/.test(r.w.icon)));
 const snowBounds=typeof periodNewSnowBounds==='function'?periodNewSnowBounds(day):null;
 const wetDuration=phaseIntervals.filter(r=>!['unknown','liquid_interval'].includes(r.phase)&&r.end>r.start).reduce((n,r)=>n+r.end-r.start,0),dayDuration=day.periods.reduce((n,p)=>n+(p.end>p.start?p.end-p.start:0),0);
 const substantial=day.rain>=5||knownWater>=5||snowBounds?.[0]>=1||dayDuration>0&&wetDuration>=dayDuration/2;
 let w;
 if(hazard)w=[...hazard[1].icons.values()].sort((a,b)=>b.duration-a.duration)[0].w;
 else if(substantial){
  const total=Number.isFinite(day.rain)?Math.max(day.rain,knownWater):knownWater;
  const amount=kind=>phaseMass.get(kind)?.amount||0;
  // Known phase switches in disjoint assessed periods are not model-family
  // disagreement. Keep simultaneous sleet distinct from a temporal switch.
  const sorted=phaseIntervals.slice().sort((a,b)=>a.start-b.start);
  const disjoint=sorted.every((r,i)=>Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.end>r.start&&(!i||r.start>=sorted[i-1].end));
  const rain=amount('rain')+amount('drizzle'),snow=amount('snow'),mixed=amount('mixed_interval');
  const resolved=[...phaseMass].filter(([kind])=>!['unknown','liquid_interval'].includes(kind)).reduce((n,[,g])=>n+g.amount,0);
  if(disjoint&&rain>=.1&&snow>=.1&&Math.min(rain,snow)>=resolved*.05)
   w={...precipitationWeather('mixed_interval',NaN,{tier:Math.max(1,...['rain','drizzle','snow','mixed_interval'].flatMap(k=>[...(phaseMass.get(k)?.icons||[])].map(([,v])=>v.w?.intensity||2)))}),temporalPhaseChange:true};
  else if(disjoint&&mixed>=.1&&mixed>=resolved*.05)
   w=precipitationWeather('mixed_interval',NaN,{tier:Math.max(1,...['rain','drizzle','snow','mixed_interval'].flatMap(k=>[...(phaseMass.get(k)?.icons||[])].map(([,v])=>v.w?.intensity||2)))});
  else {
   // Nieselregen and rain are both assessed liquid precipitation, not
   // opposing phase votes. Keep the representative real code, not a rate-
   // derived drizzle or an intensity deduced from the daily accumulation.
   const ranked=[...phaseMass].filter(([kind])=>!['rain','drizzle','unknown','liquid_interval'].includes(kind));
   if(rain>0)ranked.push(['rain_or_drizzle',{amount:rain,icons:new Map([...(phaseMass.get('drizzle')?.icons||[]),...(phaseMass.get('rain')?.icons||[])])}]);
   ranked.sort((a,b)=>b[1].amount-a[1].amount);
   const chosen=ranked[0];
   if(chosen&&chosen[1].amount>0){
    const icons=chosen[0]==='rain_or_drizzle'?(amount('rain')>=amount('drizzle')?phaseMass.get('rain')?.icons:phaseMass.get('drizzle')?.icons):chosen[1].icons;
    w=toDay([...(icons||chosen[1].icons).values()].sort((a,b)=>b.amount-a.amount)[0]?.w);
   }else if(day.start>=now&&day.weather?.icon&&!/^0[1-6]_/.test(day.weather.icon)&&summaryPhase(day.weather)!=='unknown'&&resolved<=total/2)
    w=toDay(day.weather);
  }
  if(!w?.icon)return {icon:'69_niederschlag_unbestimmt',condition:'Niederschlag · Art nicht sicher bestimmbar',phaseUnavailable:true,source:'Tagesmengen und Phasenabdeckung erlauben keine belastbare Hauptphase'};
  // The snow amount can make an already assessed phase worth displaying,
  // but cannot establish a temporal phase change or override intensity.
  if(['rain','drizzle'].includes(summaryPhase(w))&&snowBounds?.[0]>=1&&disjoint){
   if(mixed>=.1||rain>=.1&&snow>=.1)
    w=precipitationWeather('mixed_interval',NaN,{tier:Math.max(1,...['rain','drizzle','snow','mixed_interval'].flatMap(k=>[...(phaseMass.get(k)?.icons||[])].map(([,v])=>v.w?.intensity||2)))});
   else if(amount('mixed')>=.1)
    w=toDay([...phaseMass.get('mixed').icons.values()].sort((a,b)=>b.amount-a.amount)[0].w);
  }
  w={...w,source:[w.source,'Phasengrundlage '+(total>0?Math.round(100*resolved/total):0)+'% der Tagesmenge'].filter(Boolean).join(' · ')};
 }else {
  w=[...entries[0][1].icons.values()].sort((a,b)=>b.duration-a.duration)[0].w;
  if(graphic?.sky==='day'&&graphic.clearFraction>0){
   const known=[...phaseMass].filter(([kind])=>!['unknown','liquid_interval'].includes(kind)).sort((a,b)=>b[1].amount-a[1].amount)[0];
   const fog=entries.find(([,g])=>[...g.icons.values()].some(r=>/nebel|dunst/.test(r.w.icon)&&!r.w.fogRisk));
   // Actual intermittent precipitation/fog remains in the daily product;
   // its graphic can be subordinate to sunshine instead of masquerading as
   // a whole-day rainy/foggy event. No future hazard is promoted here.
   if(known&&known[1].amount>0)w=toDay([...known[1].icons.values()].sort((a,b)=>b.amount-a.amount)[0]?.w)||w;
   else if(fog&&graphic.fogFraction>0)w=[...fog[1].icons.values()].sort((a,b)=>b.duration-a.duration)[0].w;
  }
  if(w?.icon==='69_niederschlag_unbestimmt'){
   const assessed=[...phaseMass].filter(([kind])=>!['unknown','liquid_interval'].includes(kind)).sort((a,b)=>b[1].amount-a[1].amount)[0];
   if(assessed)w=toDay([...assessed[1].icons.values()].sort((a,b)=>b.amount-a.amount)[0]?.w);
   else if(day.start>=now&&day.weather?.icon&&!/^0[1-6]_/.test(day.weather.icon)&&summaryPhase(day.weather)!=='unknown')w=toDay(day.weather);
  }
 }
 if(w?.phase==='mixed_interval'){
  const chronological=phaseIntervals.slice().sort((x,y)=>x.start-y.start);
  const disjoint=chronological.every((r,i)=>Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.end>r.start&&(!i||r.start>=chronological[i-1].end));
  let liquid=disjoint?(phaseMass.get('rain')?.amount||0)+(phaseMass.get('drizzle')?.amount||0):0,solid=disjoint?(phaseMass.get('snow')?.amount||0):0;
  if(disjoint)for(const entry of phaseIntervals.filter(r=>r.phase==='mixed_interval')){const e=entry.phaseWater,u=e?.unknown??0;if(e&&[e.rain,e.snow,u].every(v=>Number.isFinite(v)&&v>=0)&&Math.abs(e.rain+e.snow+u-entry.amount)<1e-6){liquid+=e.rain;solid+=e.snow;}}
  // Every disjoint mixed period may carry some bounded phase-water
  // evidence. Keep the known amounts even if another native interval is
  // unclassified, but never allocate the remaining water to either phase.
  let partialPhaseBudget=false;
  if(!w.representativePhase&&disjoint){
   let knownRain=(phaseMass.get('rain')?.amount||0)+(phaseMass.get('drizzle')?.amount||0),knownSnow=phaseMass.get('snow')?.amount||0,unresolved=0,hasPartial=false;
   for(const entry of phaseIntervals.filter(r=>r.phase==='mixed_interval')){
    const e=entry.phaseWater,u=e?.unknown??0;
    if(e&&[e.rain,e.snow,u].every(v=>Number.isFinite(v)&&v>=0)&&e.rain+e.snow+u<=entry.amount+1e-6){
     knownRain+=e.rain;knownSnow+=e.snow;unresolved+=Math.max(0,entry.amount-e.rain-e.snow);
     hasPartial||=entry.amount-e.rain-e.snow-u>1e-6;
    }else unresolved+=entry.amount;
   }
   // Only let additional partial evidence decide the representative phase
   // if no assignment of the mixed periods' remaining water reverses it.
   // Entirely unclassified periods remain separate and unclassified.
   if(hasPartial&&Math.abs(knownRain-knownSnow)>unresolved+1e-8){
    liquid=knownRain;solid=knownSnow;partialPhaseBudget=true;
   }
   // The old exact-budget path may also carry an explicit unknown share.
   // Always disclose that share, including separate unclassified periods.
   if(liquid+solid>0&&knownWater>liquid+solid+1e-6){
    partialPhaseBudget=true;
    w={...w,source:[w.source?.replace(/Phasengrundlage \d+% der Tagesmenge/,'Zeitabschnitte mit Phasensignal'),'Quantifizierte Regen-/Schneeanteile '+Math.round(100*(liquid+solid)/knownWater)+'% der Tagesmenge; übrige Phase nicht bestimmt'].filter(Boolean).join(' · ')};
   }
  }
  if(liquid>0||solid>0){const representativePhase=liquid>=solid?'rain':'snow',r=phaseMass.get(representativePhase)||phaseMass.get('drizzle'),dominant=[...(r?.icons||[])].sort((a,b)=>b[1].amount-a[1].amount)[0]?.[1]?.w;
   w={...w,representativePhase,representativeIntensity:dominant?.intensity??w.intensity,phaseWater:{rain:liquid,snow:solid,...(partialPhaseBudget?{unknown:Math.max(0,knownWater-liquid-solid)}:{})}};
   // A clearly dominant actual water-equivalent phase may represent the
   // daily weather (phase switch remains explicit in provenance/details).
   if(liquid!==solid&&dominant?.condition&&graphic)w={...w,condition:dominant.condition,source:[w.source,'Zeitlicher Wechsel Regen/Schnee; repräsentative Phase nach Wasseräquivalent'].filter(Boolean).join(' · ')};
  }
 }
 if(graphic&&Number.isFinite(graphic.daylightCloud)&&/^0[1-6]_/.test(w?.icon||''))w={...w,...cloudWeather(graphic.daylightCloud,false),source:[w.source,'Bewölkung während astronomischen Tageslichts'].filter(Boolean).join(' · ')};
 return {...w,source:(day.start<now?'Tagesüberblick aus laufender Analyse und Restprognose':'Vorherrschendes Wetter der Tagesprognose')+(w.source?' · '+w.source:'')};
}
function dayCardRain(day,{withSnow=true}={}){
 if(Number.isFinite(day.rain))return forecastPrecipAmounts(day,{withSnow});
 const {amount,covered,forecast}=partialPeriodRain(day.periods);
 const rain=covered?'<span class="forecast-water-equivalent" title="Nicht alle Zeiträume sind abgedeckt">'+(forecast?'Teilmenge: ':'Bisher erfasst: ')+forecastAmountText(amount)+'</span>':'<span class="forecast-water-equivalent">— mm</span>';
 return rain+(withSnow?forecastSnowCardAmount(day):'');
}
function partialPeriodRain(periods){
 let amount=0,covered=0,forecast=false,dayCursor=-Infinity;
 for(const p of periods||[]){
  if(!(p.end>p.start)||p.start<dayCursor)continue;dayCursor=p.end;
  if(Number.isFinite(p.rain)&&p.rain>=0){
   amount+=p.rain;covered+=p.end-p.start;forecast||=!p.elapsedSection;continue;
  }
  // Missing values are gaps, not zeros. Future-only native intervals can
  // be shown as partial values as well, but never use a fallen-model amount
  // as an elapsed observation or overlapping consensus member intervals.
  const rows=p.localHours?.length?p.localHours.flatMap(h=>h.segments||[]):!p.elapsedSection&&!p.hasHistory&&!p.blended?(p.intervals||[]).map(r=>({...r,source:'Modell'})):[];
  let cursor=p.start;
  for(const r of rows){
   if(!Number.isFinite(r.amount)||r.amount<0||r.start<cursor||r.end<=r.start||r.end>p.end)continue;
   cursor=r.end;amount+=r.amount;covered+=r.end-r.start;
   forecast||=!['DWD RADOLAN RW','DWD RADOLAN RY'].includes(r.source);
  }
 }
 return {amount,covered,forecast};
}
function forecastDay(point,start,now,boundaries=[0,6,12,18,24].map(h=>start+h*HOUR_MS),current=null){
 const periods=Array.from({length:4},(_,i)=>harmonizePeriodTemperature(harmonizeLocalPeriod(consensusPeriod(point,boundaries[i],now,boundaries[i+1]),point,now,current),point,now)),end=boundaries[4],duration=(end-start)/HOUR_MS;
 const all=(id,fn)=>{const a=periods.map(p=>p[id]);return a.every(Number.isFinite)?fn(a):NaN};
 const sum=a=>a.reduce((x,y)=>x+y,0),mean=a=>sum(a.map((v,i)=>v*periods[i].duration))/duration;
 const rows=periods.flatMap(p=>p.rows.slice(1));
 const intervals=periods.flatMap(p=>p.intervals||[]),rain=all('rain',sum),cloud=all('cloud',mean);
 const temperatureHours=periods.flatMap(p=>p.temperatureHours);
 return {start,end,duration,periods,rows,intervals,rain,temperatureHours,...summarizeTemperatureHours(temperatureHours),blended:periods.some(p=>p.blended),rainEstimated:periods.some(p=>p.rainEstimated),temperatureEstimated:periods.some(p=>p.temperatureEstimated),temperatureNative:periods.every(p=>p.temperatureNative),temperatureMapped:periods.some(p=>p.data?.sourceGrid?.mapping==='nearest-cell-center'||p.temperatureMapped===true),originalLo:all('originalLo',a=>Math.min(...a)),originalHi:all('originalHi',a=>Math.max(...a)),wind:all('wind',mean),gust:all('gust',a=>Math.max(...a)),gustWindowUnverified:periods.some(p=>p.gustWindowUnverified),slp:all('slp',mean),cloud,snow:all('snow',a=>Math.max(...a)),weather:forecastIcon(intervals,rain,duration,cloud),representative:dailyWeatherFrame(rows)};
}
// Calendar-day extrema use only elapsed observation/analysis and still-future
// forecast points. Never persist a forecast or promote it to historical data.
const dailyTemperatureLedger=new Map();
const temperatureHistoryKinds=new Set(['direct','observation','analysis','estimate']);
const validTemperatureHistory=(row,start,end,now)=>temperatureHistoryKinds.has(row?.kind)&&Number.isFinite(row.temperature)&&Number.isFinite(row.time)&&row.time>=start&&row.time<end&&row.time<=now;
function dailyTemperatureRecord(point,day,now,sample=null){
 const daySuffix='/'+day.start,key=pointKey(point)+daySuffix,storageKey='weather-daily-temperature-v3';
 for(const [k,v] of dailyTemperatureLedger)if(!cachedCivilDayWindow(k,k===key?day.end:v.end,now))dailyTemperatureLedger.delete(k);
 if(!dailyTemperatureLedger.has(key)){
  let stored={};try{stored=JSON.parse(localStorage.getItem(storageKey)||'{}')||{};}catch{}
  for(const [k,v] of Object.entries(stored)){
   const window=cachedCivilDayWindow(k,k===key?day.end:v?.end,now);
   if(window&&Array.isArray(v?.samples)&&!dailyTemperatureLedger.has(k))dailyTemperatureLedger.set(k,{end:window.knownEnd,samples:v.samples.filter(x=>validTemperatureHistory(x,window.start,window.end,now)).slice(-600)});
  }
  if(!dailyTemperatureLedger.has(key))dailyTemperatureLedger.set(key,{end:day.end,samples:[]});
 }
 const row=dailyTemperatureLedger.get(key);
 row.end=day.end;row.samples=row.samples.filter(x=>validTemperatureHistory(x,day.start,day.end,now));
 // Keep frequently revisited locations within the existing bounded cache.
 dailyTemperatureLedger.delete(key);dailyTemperatureLedger.set(key,row);
 const entry={time:sample?.time,temperature:sample?.value,kind:sample?.kind==='observation'?(sample.provenance==='station'?'direct':'estimate'):sample?.kind,source:sample?.source,provenance:sample?.provenance};
 if(validTemperatureHistory(entry,day.start,day.end,now))mergeDayTemperatureSamples(row,[entry]);
 while(dailyTemperatureLedger.size>16)dailyTemperatureLedger.delete(dailyTemperatureLedger.keys().next().value);
 return row;
}
function mergeDayTemperatureSamples(row,entries){
 // The live headline already uses supported nearby/spatial SYNOP estimates.
 // Keep that same observation-based estimate at its original source time,
 // ahead of a co-timed model analysis but never ahead of a direct measurement.
 const rank=r=>r.kind==='estimate'&&['spatial','station-nearby'].includes(r.provenance)?2:({estimate:0,analysis:1,observation:3,direct:3}[r.kind]??-1),byTime=new Map(row.samples.map(r=>[r.time,r]));
 for(const r of entries){const old=byTime.get(r.time);if(!old||rank(r)>=rank(old))byTime.set(r.time,r);}
 // A local day with a 5-minute analysis cadence can have 300 timestamps
 // on the autumn DST transition; allow headroom for off-grid observations.
 row.samples=[...byTime.values()].sort((a,b)=>a.time-b.time).slice(-600);
}
function saveDailyTemperatureRecord(){try{localStorage.setItem('weather-daily-temperature-v3',JSON.stringify(Object.fromEntries(dailyTemperatureLedger)))}catch{}}
function calendarTemperatureExtrema(start,end,hours,history,now){
 const ownHistory=history.filter(r=>validTemperatureHistory(r,start,end,now));
 const elapsedHours=hours.filter(h=>h.start>=start&&h.end<=Math.min(now,end));
 const pendingHours=hours.filter(h=>h.end>=start&&h.end<end&&h.end>now);
 const remaining=pendingHours.map(h=>h.currentHour?{...h,temperature:h.modelTemperature,currentHour:false,temperatureSample:null}:h).filter(h=>Number.isFinite(h.temperature));
 const samples=[...ownHistory.map(r=>({...r,start:r.time,end:r.time,observed:r.kind==='direct'||r.kind==='observation',estimated:r.kind==='analysis'||r.kind==='estimate'})),...remaining.map(h=>({...h,observed:false,forecast:true}))].sort((a,b)=>a.end-b.end);
 const hasElapsed=now>start;
 const incomplete=(hasElapsed&&!ownHistory.length)||elapsedHours.some(h=>!ownHistory.some(r=>r.time>=h.start&&r.time<h.end))||pendingHours.length!==remaining.length;
 return {...summarizeTemperatureHours(samples),observedCount:ownHistory.length,futureCount:remaining.length,history:ownHistory,incomplete,estimated:ownHistory.some(r=>r.kind==='analysis'||r.kind==='estimate'),temperatureHours:samples};
}
function todayDaytimeExtremes(day,point,height,now,current=null){
 const observations=globalThis.WeatherObservation?.localTemperatureSeries?.(point,height,day.start,Math.min(now,day.end))||[];
 const historyApi=globalThis.WeatherObservation;historyApi?.refreshPointHistory?.(point,()=>typeof refreshPointUI==='function'&&refreshPointUI(),day.start,Math.min(now,day.end));
 const historicalAnalyses=(historyApi?.pointHistory?.(point,day.start,Math.min(now,day.end))||[]).map(r=>({time:r.time,temperature:r.values.temp2,kind:'analysis',source:r.source}));
 const record=dailyTemperatureRecord(point,day,now,current?.temperature);
 // Save the valid time of the co-located +0 analysis too, even when the
 // headline chooses a newer station observation with an off-hour timestamp.
 const api=globalThis.WeatherObservation,field=api?.mapField?.('temp2',now),analysis=field?.kind==='analysis'&&!field.stale?{time:field.time,temperature:api.sampleField(field,point),kind:'analysis',source:field.source}:null;
 mergeDayTemperatureSamples(record,[...historicalAnalyses,...observations,analysis].filter(r=>validTemperatureHistory(r,day.start,day.end,now)));
 saveDailyTemperatureRecord();
 return calendarTemperatureExtrema(day.start,day.end,day.temperatureHours,record.samples,now);
}
const LOCATION_FORECAST_DAYS=14;
function forecastDayUncertainty(index){
 if(index<2)return 'Kurzfristprognose';
 if(index<6)return 'Erste Unsicherheiten';
 return 'Große Unsicherheiten · nur grober Wettertrend';
}
function forecastDayCoverage(day){
 const temperatures=day.temperatureHours.filter(h=>Number.isFinite(h.temperature)).length;
 const coveredRain=Number.isFinite(day.rain)||day.periods.some(p=>Number.isFinite(p.rain)||(p.intervals||[]).some(r=>Number.isFinite(r.amount)));
 if(!temperatures&&!coveredRain)return "Keine verfügbaren Prognosedaten";
 return temperatures===day.temperatureHours.length&&Number.isFinite(day.rain)?"":"Nur Teilwerte verfügbar";
}
// Temperatures describe the hour's end instant, not an interval minimum.
function forecastCalendarExtrema(day,previous){
 const boundary=previous?.temperatureHours.at(-1),first={end:day.start,temperature:boundary?.end===day.start?(boundary.currentHour?boundary.modelTemperature:boundary.temperature):NaN};
 const samples=[first,...day.temperatureHours.filter(h=>h.end>day.start&&h.end<day.end)];
 const available=samples.filter(h=>Number.isFinite(h.temperature));
 const {lo,hi,minHour,maxHour}=summarizeTemperatureHours(available);
 const incomplete=available.length!==day.duration;
 return {lo,hi,minHour:minHour?{...minHour,forecastInstant:true}:null,maxHour:maxHour?{...maxHour,forecastInstant:true}:null,lowIncomplete:incomplete,highIncomplete:incomplete};
}
function forecastCalendarDays(point,now,current=null,count=7){
 const days=Array.from({length:Math.max(2,Math.min(LOCATION_FORECAST_DAYS,count))},(_,i)=>{const b=dailyBoundaries(now,i);return forecastDay(point,b[0],now,b,current)});
 for(let i=0;i<days.length;i++){
  const d=days[i],nightHours=d.periods[0].temperatureHours;
  const available=nightHours.filter(h=>Number.isFinite(h.temperature)),night={start:d.periods[0].start,end:d.periods[0].end,complete:available.length===nightHours.length,...summarizeTemperatureHours(available),source:'forecast'};
  const daytime=summarizeTemperatureHours(d.periods.slice(1,3).flatMap(p=>p.temperatureHours));
  d.night=night;d.lo=night.lo;d.minHour=night.minHour;d.hi=daytime.hi;d.maxHour=daytime.maxHour;
  if(i>0)Object.assign(d,forecastCalendarExtrema(d,days[i-1]));
 }
 if(point){
  const d=days[0],height=typeof observationHeight==='function'?observationHeight(point):NaN,extrema=todayDaytimeExtremes(d,point,height,now,current);
  const history=extrema.history;
  d.hi=extrema.hi;d.maxHour=extrema.maxHour;d.lo=extrema.lo;d.minHour=extrema.minHour;
  d.observationCount=extrema.observedCount;d.futureDaytimeCount=extrema.futureCount;d.highIncomplete=extrema.incomplete;d.highEstimated=extrema.estimated;
  for(const p of d.periods){
   const observed=calendarTemperatureExtrema(p.start,p.end,d.temperatureHours,history,now);
   Object.assign(p,observed,{temperatureStatus:observed});
  }
  const p=d.periods[0];
  if(p.temperatureStatus)d.night={...d.night,lo:p.lo,minHour:p.minHour,complete:!p.incomplete,source:p.futureCount?(p.observedCount?'mixed':'forecast'):'local-observations'};
  const end=Math.floor(now/(5*60000))*5*60000;
  const future=hourlyRainWindow(d.periods.flatMap(p=>p.localHours||[]),end,d.end);
  retainClosedRadarAmounts(d,point,now);
  const observed=observedDayBalance(d,point,now);
  d.balance={observed:observed.sum,covered:observed.covered,through:observed.through,complete:observed.complete,remaining:future,temperature:extrema,actualHi:history.reduce((a,b)=>!a||b.temperature>a.temperature?b:a,null),actualLo:history.reduce((a,b)=>!a||b.temperature<a.temperature?b:a,null)};
 }
 return days;
}
function upcomingNight(days,now){
 return (now<days[0].night.end?days[0]:days[1]).night;
}
function temperatureExtremeTime(h){
 if(h?.forecastInstant&&Number.isFinite(h.end))return ' · '+localTime(h.end,{hour:'2-digit',minute:'2-digit'})+' Uhr · Modell';
 if(h?.forecast&&Number.isFinite(h.end))return ' · '+localTime(h.end,{hour:'2-digit',minute:'2-digit'})+' Uhr · Restprognose';
 if(h?.estimated&&Number.isFinite(h.end))return ' · '+localTime(h.end,{hour:'2-digit',minute:'2-digit'})+' Uhr · Schätzwert';
 if(h?.observed&&Number.isFinite(h.start))return ' · '+localTime(h.start,{hour:'2-digit',minute:'2-digit'})+' Uhr · beobachteter Stichprobenwert';
 if(Number.isFinite(h?.time))return ' · '+localTime(h.time,{hour:'2-digit',minute:'2-digit'})+' Uhr · Beobachtungs-/Analysezeit';
 if(Number.isFinite(h?.start)&&Number.isFinite(h?.end))return ' · '+localIntervalLabel(h.start,h.end)+' Uhr';
 return '';
}
function displayedSectionTemperature(p,at){
 const exact=p.temperatureHours?.find(h=>h.end===at&&Number.isFinite(h.temperature));if(exact)return exact;
 // Do not resurrect a forecast after its valid instant. An off-cycle
 // observed analysis within 5 minutes is a labeled proxy, never an exact
 // reading. Earlier samples win ties; don't sample outside this section.
 const nearby=(p.temperatureHours||[]).filter(h=>(h.observed||h.estimated)&&Number.isFinite(h.temperature)&&h.end>=p.start&&h.end<p.end&&Math.abs(h.end-at)<=5*60000)
  .sort((a,b)=>Math.abs(a.end-at)-Math.abs(b.end-at)||a.end-b.end)[0];
 if(nearby)return {...nearby,nearby:true};
 const rows=(p.temperatureHours||[]).filter(h=>(h.observed||h.estimated)&&Number.isFinite(h.temperature)&&h.end>=p.start&&h.end<p.end);
 const before=rows.filter(h=>h.end<at&&at-h.end<=30*60000).sort((a,b)=>b.end-a.end)[0];
 const after=rows.filter(h=>h.end>at&&h.end-at<=30*60000).sort((a,b)=>a.end-b.end)[0];
 // Only two real, local history samples can supply the missing clock instant.
 return before&&after?{end:at,estimated:true,interpolated:true,temperature:before.temperature+(after.temperature-before.temperature)*(at-before.end)/(after.end-before.end)}:null;
}
const sectionTemperatureLabels=['Nachttief','09:00 Uhr','Nachmittagshoch','21:00 Uhr'];
function representativeSectionTemperature(p,index,now){
 const rows=(p.temperatureHours||[]).filter(h=>Number.isFinite(h.temperature)&&h.end>=p.start&&h.end<p.end);
 const historical=h=>h.end<=now&&(h.observed||h.estimated);
 const future=h=>h.end>now&&!h.observed&&!h.estimated;
 const observations=rows.filter(historical),forecasts=rows.filter(future);
 const source=h=>h.observed?'Beobachtung':h.estimated?'Ortsanalyse':'Prognose';
 if(index===0||index===2){
  const extrema=[...observations,...forecasts].reduce((best,h)=>!best||(index===0?h.temperature<best.temperature:h.temperature>best.temperature)?h:best,null);
  if(!extrema)return null;
  let provenance=source(extrema);
  if(observations.length&&forecasts.length)provenance+=' · mit Restprognose';
  if(p.temperatureStatus?.incomplete)provenance+=' · unvollständige Abdeckung';
  return {value:extrema.temperature,source:provenance};
 }
 const hour=index===1?9:21,at=localBoundary(p.start,0,hour);
 if(at<p.start||at>=p.end)return null;
 const exact=(at<=now?observations:forecasts).find(h=>h.end===at);
 if(exact)return {value:exact.temperature,source:source(exact)};
 if(at>now)return null;
 // Two nearby historical inputs can estimate the exact clock instant. A
 // model or an isolated off-clock sample must never stand in for 09/21.
 const window=30*60000;
 const before=observations.filter(h=>h.end<at&&at-h.end<=window).sort((a,b)=>b.end-a.end)[0];
 const after=observations.filter(h=>h.end>at&&h.end-at<=window).sort((a,b)=>a.end-b.end)[0];
 if(!before||!after)return null;
 return {value:before.temperature+(after.temperature-before.temperature)*(at-before.end)/(after.end-before.end),source:'Ortsanalyse · zeitlich interpoliert'};
}
function sectionTemperatureHTML(p,index,now){
 const sample=representativeSectionTemperature(p,index,now);
 return '<strong class="period-temperature">'+(sample?temperatureText(sample.value)+' °C':'—')+'</strong>';
}
function periodTemperature(p,index,day){
 if(index===0)return day.night.lo;
 if(index===2)return p.hi;
 if(index===3){
  if(p.temperatureStatus)return p.lo;
  // A forecast hour's temperature is valid at its end instant. Use 18:00
  // through just before midnight; midnight belongs to the next local day.
  const values=(day.temperatureHours||p.temperatureHours||[]).filter(h=>h.end>=p.start&&h.end<p.end&&Number.isFinite(h.temperature)).map(h=>h.temperature);
  return values.length?Math.min(...values):NaN;
 }
 const at=localBoundary(p.start,0,9);
 return displayedSectionTemperature(p,at)?.temperature??NaN;
}
function periodTemperatureLabel(index,p=null){
 const label=['Nachtminimum','09:00 Uhr','Nachmittagsmaximum','Abendminimum'][index];
 const v=p?.temperatureStatus;if(!v)return label+(index===1||index===3?' · Modell':'');
 const display=index===1?displayedSectionTemperature(p,localBoundary(p.start,0,9)):null;
 return (display?.nearby?label+' · Näherung '+localTime(display.end,{hour:'2-digit',minute:'2-digit'}):display?.interpolated?label+' · interpoliert':label)+(v.incomplete?' · Teilwerte':'')+(v.estimated?' · Analyse/Schätzung':'')+(v.futureCount?' · mit Restprognose':'');
}
function hourlyForecast(days,now,locationPoint=null,current=null){
 const periods=days.flatMap(d=>d.periods);
 return Array.from({length:24},(_,i)=>{const start=Math.floor(now/HOUR_MS)*HOUR_MS+i*HOUR_MS,end=start+HOUR_MS,block=periods.find(p=>start>=p.start&&end<=p.end),point=locationPoint||block?.rows?.[0]?.point||periods.find(p=>p.rows?.length)?.rows[0]?.point;
  return block?.localHours?.find(h=>h.start===start)||localPrecipitationHour(point,start,now,block,current);
 });
}
// Colin's warning system, September 2026: meteorological BASE levels only.
// Do not infer ice accretion, new snow, hail size, floods or impact modifiers
// from unrelated model fields. Exact rolling sums require contiguous intervals.
const warningNames=['','Leicht','Markant','Unwetter','Extrem','Außergewöhnlich'];
const shortRainLimits={1:[15,25,40,60,90],3:[20,35,55,80,120],6:[25,40,65,95,140]};
const longRainLimits={12:[20,30,45,65,90],24:[25,40,60,90,130],48:[35,50,80,120,180],72:[45,65,100,150,220]};
function warningLevel(value,limits){if(!Number.isFinite(value))return 0;return limits.reduce((level,t,i)=>value>t||i<4&&value===t?i+1:level,0)}
function convectionModels(point,start,end,now){
 if(!point)return [];const signals=new Map();
 for(const model of forecastPriority){const family=modelProvider(model);if(signals.has(family))continue;
  const d=locationRuns(model,point).find(d=>Date.parse(d.run)<=start&&now-Date.parse(d.run)<=modelAgeLimit(model)*HOUR_MS&&Date.parse(d.run)+d.hours.at(-1)*HOUR_MS>=end);if(!d)continue;
  const run=Date.parse(d.run),step=d.hours[1];
  if(d.hours.some(h=>{const time=run+h*HOUR_MS;if(time<=start||time>end)return false;const f={d,hour:h,time,point},ww=frameVal(f,'ww'),cape=Math.max(frameVal(f,'mlcape')||0,frameVal(f,'mucape')||0,frameVal(f,'cape')||0),cin=frameVal(f,'mlcin'),prec=frameVal(f,'rainTotal')-frameVal({...f,hour:h-step,time:time-step*HOUR_MS},'rainTotal');return [95,96,99].includes(ww)||(cape>=500&&Number.isFinite(cin)&&Math.abs(cin)<=125&&prec>=.1)}))signals.set(family,model);
 }return [...signals.values()];
}
function frostModelSignals(point,start,end,now){
 const families=new Map();
 for(const model of forecastPriority){const family=modelProvider(model);if(families.has(family))continue;
  const d=locationRuns(model,point).find(d=>Date.parse(d.run)<=start&&now-Date.parse(d.run)<=modelAgeLimit(model)*HOUR_MS&&Date.parse(d.run)+d.hours.at(-1)*HOUR_MS>=end);if(!d)continue;
  const run=Date.parse(d.run),values=d.hours.filter(h=>run+h*HOUR_MS>start&&run+h*HOUR_MS<=end).map(h=>frameVal({d,hour:h,time:run+h*HOUR_MS,point},'temp2')).filter(Number.isFinite);
  if(values.length)families.set(family,{model,value:Math.min(...values)});
 }return [...families.values()];
}
function snowReferenceLevel(amount,hours,elevation){
 if(!Number.isFinite(amount)||!(hours>0))return 0;
 const keys=[3,6,12,24,48],matrix=elevation>=800?[[2,5,12,20,35],[3,8,20,35,55],[5,12,30,50,75],[8,18,40,65,95],[12,25,55,85,120]]:[[1,3,8,15,25],[2,5,15,25,40],[3,8,20,35,55],[5,10,25,45,70],[8,15,35,60,90]];
 let j=keys.findIndex(h=>h>=hours);if(j<0)j=keys.length-1;const i=Math.max(0,j-1),w=j===i?0:Math.max(0,Math.min(1,(hours-keys[i])/(keys[j]-keys[i])));
 return warningLevel(amount,matrix[i].map((x,k)=>x+(matrix[j][k]-x)*w));
}
function frostLevel(t){return !Number.isFinite(t)||t>=0?0:t< -20?3:t<=-10?2:1}
// Prefer the shared observation helper; exact local matrix fallback also works if an older observation asset is cached.
function localFogWarningLevel(v){return globalThis.WeatherObservation?.fogWarningLevel?.(v)??(!Number.isFinite(v)||v<0||v>500?0:v<50?3:v<150?2:1);}
// A quantified snow phase belongs to its own model-derived time window.
// Keep the original bounds separate even when a different model basis,
// an overlap, or an incomplete phase invalidates the entire event sum.
function snowWarningWindow(e){
 if(typeof e?.snowBasis!=='string'||!e.snowBasis||!Number.isFinite(e.start)||!Number.isFinite(e.end)||e.end<=e.start||
    !Array.isArray(e.range)||e.range.length!==2||!e.range.every(Number.isFinite)||e.range[0]<0||e.range[1]<e.range[0]||e.range[1]<=0)return null;
 return {start:e.start,end:e.end,range:[...e.range],basis:e.snowBasis};
}
function snowWarningPartialWindows(w){
 if(w?.type!=='Schneefall'||w.state!=='risk'||w.range||!Array.isArray(w.snowWindows))return [];
 const seen=new Set(),out=[];
 for(const raw of w.snowWindows){
  const v=snowWarningWindow({...raw,snowBasis:raw?.basis});
  if(!v||v.start<w.start||v.end>w.end)continue;
  const key=JSON.stringify(v);if(seen.has(key))continue;seen.add(key);out.push(v);
 }
 return out.sort((a,b)=>a.start-b.start||a.end-b.end);
}
// Canonical place-local event ledger over already admitted hazard windows.
// This does not re-run warning thresholds, alter notification eligibility, or
// infer quantitative amounts from overlapping windows. Original inputs remain
// the authoritative independent source evidence. UTC milliseconds throughout.
// The six-hour forecast section is an aggregate, not a meteorological event.
// Risk timing must not include proven snow-free hours just because a section
// contains one snowy hour. Preserve unknown phases, and only refine complete
// same-run native hourly ledgers; no resampling or new warning decisions.
function localSnowRiskTiming(p,now,level){
 const start=Math.max(now,p.start),end=p.end,rs=p.nativeIntervals;
 if(p.radarUsed||p.hasHistory||p.members?.length>1||!Array.isArray(rs)||!rs.length||!(end>start))return null;
 const rows=rs.filter(r=>r.end>start&&r.start<end).sort((a,b)=>a.start-b.start);
 let cursor=start,source=null,knownWet=false,knownDry=false,out=[];
 for(const r of rows){
  const a=Math.max(start,r.start),b=Math.min(end,r.end),d=r.frame?.d;
  if(!d||r.before?.d!==d||r.estimated||r.hours!==1||r.end-r.start!==HOUR_MS||a!==cursor||b<=a||source&&d!==source)return null;
  source=d;cursor=b;
  const w=newSnowInterval(r,true,true); // prefer the verified same-run hourly D2 proof before a coarse anchor
  // A finite zero is established by cumulative solid water, a known-dry
  // interval, or a consistent native liquid phase. Unknown is never dry.
  if(w===0){knownDry=true;continue;}
  if(Number.isFinite(w)&&w>0)knownWet=true;
  const last=out.at(-1),state=Number.isFinite(w)&&w>0?'snow-signal':'phase-uncertain';
  if(last&&last.end===a&&last.evidence===state)last.end=b;else out.push({start:a,end:b,level,evidence:state,basisStart:start,basisEnd:end});
 }
 if(cursor!==end||!knownDry||!knownWet)return null;
 return out;
}
const localWarningKinds=Object.freeze({Schneefall:'snow',Luftfrost:'frost','Sturm / Orkan':'wind','Wind / Sturm':'wind',Hitze:'heat',Nebel:'fog',Nebelpotenzial:'fogpotential',Starkregen:'rain',Dauerregen:'durationrain',Glättegefahr:'ice',Glättepotenzial:'icepotential',Gewitter:'storm',Gewitterhinweis:'stormhint',Gewitterpotenzial:'stormpotential','Gefrierender Nebel':'freezingfog','Gefrierender Regen':'freezing','Gewitterböen-Potenzial':'stormwind','Konvektiver Starkregen':'stormrain',Hagelpotenzial:'hail','Rotationspotenzial (STP)':'rotation'});
function localWarningKind(w){return typeof w?.kind==='string'&&w.kind?w.kind:localWarningKinds[w?.type]||null;}
function validWarningPhase(p){return Number.isFinite(p?.start)&&Number.isFinite(p?.end)&&p.end>p.start&&Number.isInteger(p.level)&&p.level>=1&&p.level<=5;}
function localWarningSource(w){
 if(w.eventSource==='regional-model')return w.eventSource;
 if(w.kind&&w.models?.includes('Regionale Warnanalyse'))return 'regional-model';
 if(w.state==='observed'||w.state==='analysis')return 'local-'+w.state;
 return 'local-model';
}
function localWarningSourcePhases(w){
 const state=w.state,kind=localWarningKind(w);
 if(!kind||!['forecast','risk','observed','analysis'].includes(state)||!validWarningPhase(w))return [];
 const source=localWarningSource(w),localSnowTiming=state==='risk'&&kind==='snow'&&source==='local-model'&&w.localSnowTiming===true; const provided=state==='risk'&&(w.regionalEpisode===true||localSnowTiming)&&Array.isArray(w.riskIntervals)?w.riskIntervals:Array.isArray(w.severityPhases)?w.severityPhases:null;
 if(provided){
  // Preserve all source phases. An invalid phase array must not expand the
  // peak level to the enclosing window. Publication remains unavailable for
  // event reconciliation; the caller retains original admitted warnings.
  if(!provided.length||!provided.every(p=>validWarningPhase(p)&&p.start>=w.start&&p.end<=w.end)||provided.some((p,i)=>i>0&&p.start<provided[i-1].end))return null;
  if(!(state==='risk'&&(w.regionalEpisode===true||localSnowTiming))&&(provided[0].start!==w.start||provided.at(-1).end!==w.end||provided.some((p,i)=>i>0&&p.start!==provided[i-1].end)))return null;
  return provided.map(p=>({start:p.start,end:p.end,state,level:p.level,kind,source,...(localSnowTiming?{riskBasis:{start:p.basisStart??p.start,end:p.basisEnd??p.end,level:p.level}}:{})}));
 }
 return [{start:w.start,end:w.end,state,level:w.level,kind,source}];
}
function warningPhaseOverlap(a,b){return a.start<b.end&&b.start<a.end;}
function warningPhaseConnected(a,b){return warningPhaseOverlap(a,b)||(a.source===b.source&&(a.end===b.start||b.end===a.start));}
function warningPhaseRank(state){return ({observed:3,analysis:2,forecast:1,risk:0})[state]??-1;}
function buildLocalWarningEventLedger(windows,now,point){
 // The old sorted windows stay unchanged and remain responsible for badge,
 // symbol, push and all warning eligibility decisions. This ledger solely
 // establishes shared event structure for all card/overview consumers.
 if(!Array.isArray(windows)||!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||!Number.isFinite(now))return null;
 // A hard bounded guard prevents accidental quadratic work on invalid data.
 // Do not truncate safety-related source warnings; return legacy list instead.
 if(windows.length>2048)return null;
 const byKind=new Map(),unlinked=[];
 for(const w of windows){
  const kind=localWarningKind(w),p=localWarningSourcePhases(w);
  if(!kind||p===null||!p.length){unlinked.push(w);continue;}
  for(const phase of p){if(!byKind.has(kind))byKind.set(kind,[]);byKind.get(kind).push({...phase,window:w});}
 }
 const events=[];
 for(const [kind,all] of byKind){
  all.sort((a,b)=>a.start-b.start||a.end-b.end||a.source.localeCompare(b.source)||b.level-a.level);
  if(all.length>4096)return null;
  // Connected components use exact time overlap at the same requested place;
  // adjacent records only link if both belong to the same admitted source
  // path. Cross-feed adjacency alone is not meteorological continuity.
  // Regional admitted phases separated by a true gap stay separate even if
  // a broader local risk window overlaps both; the bridge is ambiguous.
  const components=[];
  for(const phase of all){
   const hits=components.filter(c=>c.some(p=>warningPhaseConnected(p,phase)));
   if(!hits.length){components.push([phase]);continue;}
   for(const c of hits)components.splice(components.indexOf(c),1);
   components.push(hits.flat().concat(phase));
  }
  for(const original of components){
   const regional=original.filter(p=>p.source==='regional-model'&&(p.state!=='risk'||p.window.regionalEventContext===true&&p.window.eventSource==='regional-model'&&/^[a-f0-9]{40}$/.test(p.window.sourceSnapshot||''))).sort((a,b)=>a.start-b.start||a.end-b.end),regions=[];
   for(const p of regional){const last=regions.at(-1);if(last&&p.start<=last.end)last.end=Math.max(last.end,p.end);else regions.push({start:p.start,end:p.end});}
   // A local risk is not proof two disconnected concrete regional events are
   // one weather episode; retain original records separately in this case.
   const ambiguous=regions.length>1;
   let groups=[original];
   if(regions.length&&(ambiguous||original.some(p=>p.state==='risk'&&p.source==='local-model'))){
    const unassignedRisk=[];groups=regions.map(()=>[]);
    for(const p of original){
     const hits=regions.map((r,i)=>warningPhaseOverlap(p,r)?i:-1).filter(i=>i>=0);
     if(p.state==='risk'){
      // Exact pinned regional risk context stays with its own regional snow
      // event. A broader local risk may not bridge independent regional events.
      if(p.window.regionalEventContext===true&&p.source==='regional-model'&&p.window.eventSource==='regional-model'&&/^[a-f0-9]{40}$/.test(p.window.sourceSnapshot||'')&&hits.length===1)groups[hits[0]].push(p);
      else if(p.source==='local-model'&&hits.length){
       // A broad local risk may overlap multiple independent regional events.
       // Attach only its exact overlaps as risk context; keep every remaining
       // risk fragment, without joining concrete events across unproven gaps.
       // The original source window remains intact; no partial quantity inferred.
       const riskBasis=p.riskBasis||{start:p.window.peakStart??p.window.start,end:p.window.peakEnd??p.window.end,level:p.level,value:Number.isFinite(p.window.value)?p.window.value:null,unit:p.window.unit||''};
       let cursor=p.start;
       for(const i of hits){const a=Math.max(p.start,regions[i].start),b=Math.min(p.end,regions[i].end);
        if(cursor<a)unassignedRisk.push({...p,start:cursor,end:a,riskBasis});
        if(b>a)groups[i].push({...p,start:a,end:b,riskBasis});
        cursor=Math.max(cursor,b);
       }
       if(cursor<p.end)unassignedRisk.push({...p,start:cursor,end:p.end,riskBasis});
      }else unassignedRisk.push(p);
     }else if(hits.length===1)groups[hits[0]].push(p);else groups.push([p]);
    }
    if(unassignedRisk.length)groups.push(unassignedRisk);groups=groups.filter(g=>g.length);
   }
   for(const group of groups){
    const cuts=[...new Set(group.flatMap(p=>[p.start,p.end]))].sort((a,b)=>a-b),parts=[];
    for(let i=1;i<cuts.length;i++){
     const start=cuts[i-1],end=cuts[i],covers=group.filter(p=>p.start<=start&&p.end>=end);
     if(!covers.length)continue;
     // Max level is only for this exact subwindow. Risk must not increase the
     // level of concrete phases. All competing source states are retained.
     const concrete=covers.filter(p=>p.state!=='risk'),eligible=concrete.length?concrete:covers;
     const level=Math.max(...eligible.map(p=>p.level)),choice=eligible.filter(p=>p.level===level).sort((a,b)=>warningPhaseRank(b.state)-warningPhaseRank(a.state))[0];
     const riskLevel=Math.max(0,...covers.filter(p=>p.state==='risk').map(p=>p.level));
     const sources=[...new Set(covers.map(p=>p.source))].sort(),states=[...new Set(covers.map(p=>p.state))].sort();
     const localRiskBases=covers.filter(p=>p.riskBasis).map(p=>p.riskBasis); const p={start,end,state:choice.state,level,riskLevel,sources,states,...(localRiskBases.length?{localSnowRiskContext:localRiskBases}:{})};
     // No merging of phase records when a source set, level or state changes.
     const last=parts.at(-1);
     if(last&&last.end===start&&last.state===p.state&&last.level===p.level&&last.riskLevel===p.riskLevel&&JSON.stringify(last.sources)===JSON.stringify(p.sources)&&JSON.stringify(last.states)===JSON.stringify(p.states)&&JSON.stringify(last.localSnowRiskContext)===JSON.stringify(p.localSnowRiskContext))last.end=end;
     else parts.push(p);
    }
    // Uncovered gaps remain separate even if an ambiguous group contained
    // disjoint risk records. No interpolation or filling of missing time.
    let run=[];const runs=[];for(const p of parts){if(run.length&&run.at(-1).end!==p.start){runs.push(run);run=[];}run.push(p);}if(run.length)runs.push(run);
    for(const phases of runs){
     const start=phases[0].start,end=phases.at(-1).end;if(end<=now)continue;
     const sourceWindows=[...new Set(group.filter(p=>p.start<end&&p.end>start).map(p=>p.window))];
     const warningPhases=phases.filter(p=>p.state!=='risk'),riskPhases=phases.filter(p=>p.state==='risk');
     const peak=(warningPhases.length?warningPhases:riskPhases).reduce((a,b)=>a.level>=b.level?a:b);
     const representative=sourceWindows.find(w=>localWarningSourcePhases(w)?.some(p=>p.level===peak.level&&p.state===peak.state&&warningPhaseOverlap(p,peak)))||sourceWindows[0];
     const state=warningPhases.length&&riskPhases.length?'mixed':new Set(phases.map(p=>p.state)).size>1?'mixed':peak.state;
     events.push({eventLedgerVersion:1,identity:null,identityStatus:'publication-lineage-not-verified',kind,type:representative.type,start,end,state,level:peak.level,peakStart:peak.start,peakEnd:peak.end,phases,warningPhases,riskPhases,sourceWindows,ambiguousRiskBridge:ambiguous,snowTotalRange:null,nonOfficial:true});
    }
   }
  }
 }
 return {schema:1,point:[...point],events:events.concat(unlinked).sort((a,b)=>b.level-a.level||a.start-b.start||String(a.kind||a.type).localeCompare(String(b.kind||b.type))),sourceWindows:windows};
}
function localWarningEvents(ws){return Array.isArray(ws?.events)?ws.events:ws;}
// The dedicated minimal snow-ledger product is not an ordinary forecast run:
// never put it in pointModelCache, locationRuns(), model votes, maps or weather
// symbols. It feeds only source-coherent event quantities.
const snowLedgerSources=new Set(['ifs-de','ifs-short-de','ifs-fallback-de','ifs-short-fallback-de']);
const snowLedgerFields=['rainTotal','snowWaterTotal','temp2'];
const snowLedgers=new Map(),snowLedgerRequests=new Map(),snowLedgerChecks=new Map();
const snowLedgerRun=v=>typeof v==='number'&&Number.isFinite(v)?(v<1e12?v*1000:v):Date.parse(v);
function validateRegionalSnowLedger(map,m,file,source,now){
 const l=map?.snowEventLedger,g=map?.grid,q=m?.grid;
 if(!snowLedgerSources.has(file)||source?.model!=='IFS'||source.sourceProduct!==file||!Number.isFinite(source.step)||map?.schema!==2||map.model!=='IFS'||Date.parse(map.run)!==snowLedgerRun(source.run)||Date.parse(map.run)>now||Date.parse(map.generated)>now||Date.parse(map.generated)<Date.parse(map.run)||!Number.isFinite(Date.parse(map.generated))||!Number.isFinite(source.issuedBefore)||Date.parse(map.generated)>source.issuedBefore||!g||Math.abs(g.step-source.step)>1e-8||![g.west,g.south,g.step].every(Number.isFinite)||g.step<=0||![g.nx,g.ny].every(Number.isInteger)||g.nx<2||g.ny<2||g.nx*g.ny>2000000||g.missing!==-32768||g.scale!==.1)return false;
 if(l?.schema!==1||l.product!=='regional-ifs-snow-ledger-v1'||l.path!=='snow-event/point-index.json'||l.sourceProduct!==file||l.sourceMapGenerated!==map.generated||l.sourceResolutionDegrees!==g.step||!Number.isInteger(l.compressedBytes)||l.compressedBytes<=0||l.compressedBytes>8*1024*1024)return false;
 if(m?.schema!==3||m.product!==l.product||m.model!==map.model||m.run!==map.run||m.generated!==map.generated||m.sourceMapGenerated!==map.generated||m.sourceMapSchema!==2||m.sourceProduct!==file||m.sourceResolutionDegrees!==g.step||m.packing!=='int16-nearest'||!q||!['west','south','step','nx','ny','missing','scale'].every(k=>g[k]===q[k])||m.tileSize!==l.tileSize||!Number.isInteger(m.tileSize)||m.tileSize<8||m.tileSize>32)return false;
 const h=m.hours;if(!Array.isArray(h)||h.length<2||h.length>49||h.some((v,i)=>v!==i*3)||!Array.isArray(l.hours)||h.join(',')!==l.hours.join(',')||!Array.isArray(map.hours)||!h.every(v=>map.hours.includes(v)))return false;
 if(!snowLedgerFields.every(k=>Number.isFinite(m.scales?.[k])&&m.scales[k]>0&&m.scales[k]===map.scales?.[k]))return false;
 if(!h.every(v=>Array.isArray(m.frames?.[v])&&m.frames[v].length===snowLedgerFields.length&&snowLedgerFields.every(k=>m.frames[v].includes(k)&&map.frames?.[v]?.includes(k))))return false;
 return true;
}
function decodeRegionalSnowLedger(map,m,t,file,source,point,now){
 if(!validateRegionalSnowLedger(map,m,file,source,now))return null;
 const cell=pointCell(m,point);if(!cell)return null;
 // Existing native point decoder checks run, generation, tile key, and
 // per-lead packed field shapes. The restricted schema is validated above.
 try{return {...pointDataset(m,t,point,cell),snowLedgerOnly:true};}catch{return null;}
}
// The D2 point importer and regional map importer independently sample the
// same DWD native GRIB grid (same UUID and nearest-cell-center mapping).
// A matching publication is evidence for an independent model estimate,
// not a claim that the two published byte streams are identical.
const d2SnowPointRoot='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App/generated-points-icon-d2/';
function validateRegionalD2SnowPoint(map,m,source,point,now){
 try{
  if(source?.model!=='ICON-D2'||source.sourceProduct!=='icon-d2-de'||!Number.isFinite(source.step)||!Number.isFinite(source.issuedBefore)||map?.schema!==2||m?.schema!==3||map.model!=='ICON-D2'||m.model!==map.model||m.quick||m.product||m.sourceProduct||Date.parse(map.run)!==snowLedgerRun(source.run)||Date.parse(m.run)!==Date.parse(map.run))return null;
  const run=Date.parse(m.run),mg=Date.parse(map.generated),pg=Date.parse(m.generated);
  if(![run,mg,pg].every(Number.isFinite)||run>now||mg<run||pg<run||mg>now||pg>now||mg>source.issuedBefore||pg>source.issuedBefore)return null;
  const g=map.grid,q=m.grid,a=map.sourceGrid,b=m.sourceGrid;
  if(!g||!q||!['west','south','step','nx','ny','missing','scale'].every(k=>g[k]===q[k])||Math.abs(g.step-source.step)>1e-8||g.step<=0||g.missing!==-32768||g.scale!==.1||!a||!b||a.type!=='unstructured_grid'||a.mapping!=='nearest-cell-center'||!/^([a-f0-9]{32})$/.test(a.uuid)||!Number.isFinite(a.maxDistanceKm)||a.maxDistanceKm<=0||!['type','mapping','uuid','maxDistanceKm'].every(k=>a[k]===b[k]))return null;
  const checked=validatePointManifest(m,'ICON-D2'),cell=pointCell(checked,point);
  if(!cell||!Array.isArray(map.hours)||!Array.isArray(checked.hours)||!checked.hours.every(h=>map.hours.includes(h)))return null;
  return {checked,cell};
 }catch{return null;}
}
function decodeRegionalD2SnowPoint(map,m,t,source,point,now){
 try{
  const validated=validateRegionalD2SnowPoint(map,m,source,point,now);if(!validated)return null;
  const {checked,cell}=validated,d=pointDataset(checked,t,point,cell),fields=['rainTotal','temp2','snowWaterTotal','snowGspTotal','snowConTotal'];
  // Quantities may only use fields which exist under the same name and
  // packing scale in BOTH matched manifests. Missing solid anchors remain
  // missing; never backfill them from weather codes or neighboring runs.
  for(const h of checked.hours){
   for(const k of Object.keys(d.frames[h])){
    if(!fields.includes(k)||!map.frames?.[h]?.includes(k)||!Number.isFinite(map.scales?.[k])||map.scales[k]!==checked.scales[k])delete d.frames[h][k];
   }
  }
  return {...d,snowLedgerOnly:true,quantitySourceProduct:'icon-d2-hourly-point',matchedRegionalSourceProduct:'icon-d2-de',matchedRegionalMapGenerated:map.generated};
 }catch{return null;}
}
// Only the explicitly bound optional D2 source may supply the hourly amount.
// Fetch byte-verified metadata and one tile, never the full national raster.
const d2ProofProduct='native-d2-hourly-snow-proof-v1';
const d2ProofIdentity=p=>p&&/^[a-f0-9]{64}$/.test(p.sourceMapManifestSha256||'');
const sameD2Proof=(a,b)=>d2ProofIdentity(a)&&d2ProofIdentity(b)&&a.sourceMapManifestSha256===b.sourceMapManifestSha256;
function d2WarningCell(w){
 const g=w?.sourceGrid,n=w?.sourceCell;
 if(!g||![g.west,g.south,g.step].every(Number.isFinite)||g.step<=0||![g.nx,g.ny,n].every(Number.isInteger)||g.nx<1||g.ny<1||n<0||n>=g.nx*g.ny)return null;
 return [g.west+(n%g.nx)*g.step,g.south+Math.floor(n/g.nx)*g.step];
}
function regionalSnowLedgerSources(event){
 const w=Array.isArray(event?.sourceWindows)?event.sourceWindows.filter(x=>x.eventSource==='regional-model'||Array.isArray(x.snowSourceModels)):[];
 if(!w.length)return [];
 const inventories=w.map(x=>x.snowSourceModels||x.sourceModels||[]),issues=w.map(x=>snowLedgerRun(x.sourceGeneration));if(!issues.every(Number.isFinite))return [];const issuedBefore=Math.min(...issues);
 const out=[];
 for(const source of inventories[0]){
  const s={...source,issuedBefore};
  if(!((s.model==='IFS'&&snowLedgerSources.has(s.sourceProduct))||(s.model==='ICON-D2'&&s.sourceProduct==='icon-d2-de'))||!Number.isFinite(s.step)||!Number.isFinite(snowLedgerRun(s.run)))continue;
  const found=inventories.map(a=>a.find(q=>q.model===s.model&&q.sourceProduct===s.sourceProduct&&snowLedgerRun(q.run)===snowLedgerRun(s.run)&&Math.abs(q.step-s.step)<1e-8));
  if(found.some(q=>!q))continue;
  if(s.model==='ICON-D2'&&found.some(q=>q.snowLedgerSource)){
   if(!found.every(q=>sameD2Proof(q.snowLedgerSource,s.snowLedgerSource)))continue;
   const cells=w.map(d2WarningCell),cell=cells[0];if(!cell||!cells.every(p=>p&&p.every((v,i)=>Math.abs(v-cell[i])<1e-8)))continue;
   s.warningCell=cell;
  }
  out.push(s);
 }
 return out;
}
const snowLedgerKey=(p,s)=>JSON.stringify([pointKey(p),s.sourceProduct,snowLedgerRun(s.run),s.step,...(d2ProofIdentity(s.snowLedgerSource)?[s.snowLedgerSource.sourceMapManifestSha256,s.warningCell]:[])]);
const d2ProofReads=new Map();
async function d2ProofRead(url,expected,max){
 if(!/^[a-f0-9]{64}$/.test(expected||'')||!globalThis.crypto?.subtle||!Number.isInteger(max)||max<=0)return null;
 const key=url+'#'+expected;if(d2ProofReads.has(key))return d2ProofReads.get(key);
 const task=(async()=>{try{
  const r=await fetch(url,{credentials:'omit',cache:'default',priority:'low',signal:AbortSignal.timeout(15000)});if(!r.ok||!r.body)return null;
  const length=Number(r.headers.get('content-length'));if(Number.isFinite(length)&&length>max)return null;
  const reader=r.body.getReader(),chunks=[];let total=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max)return null;chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
  const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer()),sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');return sha===expected?bytes:null;
 }catch{return null}})().finally(()=>d2ProofReads.delete(key));d2ProofReads.set(key,task);return task;
}
function validateD2NativeSnowProof(map,m,source,now){
 try{
  const p=source.snowLedgerSource,l=map.snowEventLedger,g=map.grid,q=m.grid,a=map.sourceGrid,b=m.sourceGrid,gen=Date.parse(map.generated),run=Date.parse(map.run);
  if(!d2ProofIdentity(p)||source.model!=='ICON-D2'||source.sourceProduct!=='icon-d2-de'||!Array.isArray(source.warningCell)||!source.warningCell.every(Number.isFinite)||map.schema!==2||map.model!=='ICON-D2'||run!==snowLedgerRun(source.run)||![gen,run,now,source.issuedBefore].every(Number.isFinite)||gen<run||gen>now||gen>source.issuedBefore||Math.abs(g.step-source.step)>1e-8||g.missing!==-32768||g.scale!==.1||![g.west,g.south,g.step].every(Number.isFinite)||![g.nx,g.ny].every(Number.isInteger)||g.nx<2||g.ny<2||g.nx*g.ny>2000000)return null;
  if(l.schema!==1||l.product!==d2ProofProduct||l.path!=='snow-event/point-index.json'||l.sourceProduct!==source.sourceProduct||l.sourceMapGenerated!==map.generated||!(/^[a-f0-9]{64}$/.test(l.indexSha256||''))||l.tileSize!==64||!Number.isInteger(l.compressedBytes)||l.compressedBytes<=0||l.compressedBytes>8*1024*1024||Math.abs(l.sourceResolutionDegrees-g.step)>1e-8)return null;
  if(m.schema!==1||m.product!==l.product||m.sourceProduct!==l.sourceProduct||m.model!==map.model||m.run!==map.run||m.sourceGenerated!==map.generated||m.unit!=='cm'||m.scale!==.0004||m.kind!=='model-estimate-not-observation'||m.missing!=='max unsigned integer'||m.tileSize!==64||!['west','south','step','nx','ny','scale','missing'].every(k=>g[k]===q[k])||!a||!b||a.type!=='unstructured_grid'||a.mapping!=='nearest-cell-center'||!/^[a-f0-9]{32}$/.test(a.uuid||'')||!Number.isFinite(a.maxDistanceKm)||a.maxDistanceKm<=0||!['type','mapping','uuid','maxDistanceKm'].every(k=>a[k]===b[k]))return null;
  if(!Array.isArray(map.hours)||map.hours.length!==49||!map.hours.every((h,i)=>h===i)||!Array.isArray(m.hours)||m.hours.length!==48||!m.hours.every((h,i)=>h===i+1)||!Array.isArray(l.hours)||l.hours.join(',')!==m.hours.join(','))return null;
  const cell=pointCell(m,source.warningCell);if(!cell)return null;
  const centre=[g.west+cell.x*g.step,g.south+cell.y*g.step];if(!centre.every((v,i)=>Math.abs(v-source.warningCell[i])<1e-8))return null;
  const key=cell.key,entry=m.tiles?.[key];if(!Array.isArray(entry)||entry.length!==2||!Number.isInteger(entry[0])||entry[0]<=0||entry[0]>256*1024||!(/^[a-f0-9]{64}$/.test(entry[1]||'')))return null;
  return {cell,entry};
 }catch{return null;}
}
function decodeD2NativeSnowProof(map,m,t,source,point,now){
 try{
  const v=validateD2NativeSnowProof(map,m,source,now);if(!v)return null;const c=v.cell;
  if(t.schema!==1||t.run!==map.run||t.generated!==map.generated||t.key!==c.key||!Array.isArray(t.shape)||t.shape.join(',')!==[48,c.ny,c.nx].join(',')||!['<u2','<u4'].includes(t.encoding)||typeof t.values!=='string')return null;
  const width=t.encoding==='<u2'?2:4,n=c.nx*c.ny*48;if(t.values.length!==4*Math.ceil(n*width/3))return null;
  const bytes=Uint8Array.from(atob(t.values),v=>v.charCodeAt(0));if(bytes.length!==n*width)return null;
  const dv=new DataView(bytes.buffer),sentinel=width===2?65535:4294967295,amounts=[];
  for(let i=0;i<48;i++){const pos=(i*c.nx*c.ny+c.n)*width,u=width===2?dv.getUint16(pos,true):dv.getUint32(pos,true);amounts.push(u===sentinel?null:u*.0004);}
  return {model:'ICON-D2',run:map.run,generated:map.generated,grid:map.grid,sourceProduct:source.sourceProduct,quantitySourceProduct:'icon-d2-native-hourly-snow-proof',snowLedgerOnly:true,snowLedgerSource:source.snowLedgerSource,pointKey:pointKey(point),gridPoint:[...source.warningCell],sourceGrid:{...map.sourceGrid},hours:Array.from({length:49},(_,i)=>i),hourlySnowCM:amounts};
 }catch{return null;}
}
async function fetchD2NativeSnowProof(source,point){
 try{
  const p=source.snowLedgerSource,root=nativeMapRoot(source.sourceProduct),query='?v='+encodeURIComponent(p.sourceMapManifestSha256),parse=b=>JSON.parse(new TextDecoder().decode(b));
  const mapBytes=await d2ProofRead(root+'index.json'+query,p.sourceMapManifestSha256,512*1024);if(!mapBytes)return null;const map=parse(mapBytes);
  const indexBytes=await d2ProofRead(root+'snow-event/point-index.json'+query,map?.snowEventLedger?.indexSha256,128*1024);if(!indexBytes)return null;const m=parse(indexBytes),v=validateD2NativeSnowProof(map,m,source,Date.now());if(!v)return null;
  const bytes=await d2ProofRead(root+'snow-event/point-'+v.cell.key+'.json.gz'+query,v.entry[1],v.entry[0]);if(!bytes||bytes.byteLength!==v.entry[0])return null;
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),chunks=[];let total=0;try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>2*1024*1024)return null;chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
  const t=parse(new Uint8Array(await new Blob(chunks).arrayBuffer()));return decodeD2NativeSnowProof(map,m,t,source,point,Date.now());
 }catch{return null;}
}
function regionalSnowLedgerRuns(event,point,now,model='IFS'){
 return regionalSnowLedgerSources(event).filter(s=>s.model===model).map(s=>snowLedgers.get(snowLedgerKey(point,s))).filter(d=>d&&Date.parse(d.run)<=now&&now-Date.parse(d.run)<=modelAgeLimit(model)*3600000);
}
// Obtain at most the existing deduplicated source proof when a forecast
// actually needs it, even if the existing regional packet has no warning.
// Never invent a warning or fetch an unbound latest native source.
function requestForecastSnowProof(provenance,days,point,now){
 if(!provenance||!Array.isArray(provenance.sourceModels)||!point||!Array.isArray(days)||typeof requestRegionalSnowLedger!=='function')return;
 const sources=provenance.sourceModels.filter(s=>s.model==='ICON-D2'&&s.sourceProduct==='icon-d2-de'&&d2ProofIdentity(s.snowLedgerSource));
 const required=new Set();
 const solid=f=>{const t=frameVal(f,'snowWaterTotal'),a=frameVal(f,'snowGspTotal'),b=frameVal(f,'snowConTotal');return Number.isFinite(t)&&t>=0||Number.isFinite(a)&&a>=0&&Number.isFinite(b)&&b>=0;};
 const inspect=p=>{for(const r of p?.nativeIntervals||[]){const f=r.frame,b=r.before,d=f?.d;if(r.end<=now||r.amount<=0||!Number.isFinite(r.amount)||r.hours!==1||!d?.pointNative||d.model!=='ICON-D2'||b?.d!==d||f.hour!==b.hour+1||!d.pointLocation||pointKey(d.pointLocation)!==pointKey(point)||solid(f)&&solid(b))continue;required.add(Date.parse(d.run));}for(const m of p?.members||[])inspect(m);for(const h of p?.localHours||[])inspect(h);};
 for(const day of days.slice(0,3))for(const p of day?.periods||[])inspect(p);
 const matching=sources.filter(s=>required.has(snowLedgerRun(s.run)));if(!matching.length)return;
 requestRegionalSnowLedger({start:now,end:now+HOUR_MS,sourceWindows:[{...provenance,sourceModels:matching}]},point,now);
}
function requestRegionalSnowLedger(event,point,now=Date.now()){
 if(!point||!point.every(Number.isFinite)||event.start<now||event.end<=event.start||typeof nativeMapRead!=='function'||typeof pointRead!=='function')return;
 for(const source of regionalSnowLedgerSources(event).sort((a,b)=>Number(b.model==='IFS')-Number(a.model==='IFS'))){
  if(snowLedgerRequests.size>=3)break;
  const key=snowLedgerKey(point,source),file=source.sourceProduct,run=snowLedgerRun(source.run);
  if(run>now||now-run>modelAgeLimit(source.model)*3600000||snowLedgers.has(key)||snowLedgerRequests.has(key)||now-(snowLedgerChecks.get(key)||0)<300000)continue;
  snowLedgerChecks.set(key,now);while(snowLedgerChecks.size>40)snowLedgerChecks.delete(snowLedgerChecks.keys().next().value);
  const pending=(async()=>{try{
   let d;
   if(source.model==='ICON-D2'&&d2ProofIdentity(source.snowLedgerSource)){d=await fetchD2NativeSnowProof(source,point);}
   else{const map=await nativeMapRead(file,'index.json');if(!map||Date.parse(map.run)!==run)return;
   if(source.model==='ICON-D2'){
    const m=await pointRead(d2SnowPointRoot,'point-index.json'),validated=validateRegionalD2SnowPoint(map,m,source,point,Date.now());if(!validated)return;
    const {cell}=validated;
    const t=await pointRead(d2SnowPointRoot,'point-'+cell.key+'.json.gz',true,m.generated);
    d=decodeRegionalD2SnowPoint(map,m,t,source,point,Date.now());
   }else{
    const l=map.snowEventLedger;if(l?.path!=='snow-event/point-index.json'||l.sourceProduct!==file||l.sourceMapGenerated!==map.generated)return;
    const root=nativeMapRoot(file)+'snow-event/',m=await pointRead(root,'point-index.json',false,map.generated);
    if(!validateRegionalSnowLedger(map,m,file,source,Date.now()))return;
    const cell=pointCell(m,point);if(!cell)return;
    const t=await pointRead(root,'point-'+cell.key+'.json.gz',true,m.generated);d=decodeRegionalSnowLedger(map,m,t,file,source,point,Date.now());
   }
   }
   if(!d)return;
   snowLedgers.set(key,d);while(snowLedgers.size>12)snowLedgers.delete(snowLedgers.keys().next().value);
   if(typeof homeLocationPoint==='function'&&pointKey(homeLocationPoint(location))===pointKey(point))refreshPointUI();
   globalThis.WeatherWarningSystem?.liveChanged?.();
  }catch{}finally{snowLedgerRequests.delete(key)}})();snowLedgerRequests.set(key,pending);
 }
}

// Additive event quantity from one independently complete native model run.
// This helper cannot create, elevate, cancel, or merge warning phases.
// The only interpolation is the established water-to-fresh-snow factor;
// no precipitation interpolation, copied daily values, or mixed run sums.
// Only the bounded forecast reader may use a native enclosing interval that
// began before now; it must overlap the future event and contributes only a
// zero-to-full model bound, never a measured or exact past increment.
function exactEventSnowSource(d,point,start,end,now,forecastSubsetStart=null){
 const H=3600000,run=Date.parse(d?.run),generated=Date.parse(d?.generated),hours=d?.hours;
 if(!Number.isFinite(run)||!Number.isFinite(generated)||generated<run||generated>now||run>now||now-run>modelAgeLimit(d.model)*H||(start<now&&!(Number.isFinite(forecastSubsetStart)&&forecastSubsetStart>=now&&forecastSubsetStart>start&&forecastSubsetStart<end))||end<=start||!Array.isArray(hours)||hours.length<2||!hours.every((v,i)=>Number.isInteger(v)&&(!i||v>hours[i-1]&&v-hours[i-1]<=6)))return null;
 const lo=(start-run)/H,hi=(end-run)/H;
 if(!hours.includes(lo)||!hours.includes(hi))return null;
 if(d.quantitySourceProduct==='icon-d2-native-hourly-snow-proof'){
  if(!d.snowLedgerOnly||d.pointKey!==pointKey(point)||!d2ProofIdentity(d.snowLedgerSource)||!Array.isArray(d.hourlySnowCM)||d.hourlySnowCM.length!==48||!Number.isInteger(lo)||!Number.isInteger(hi)||lo<0||hi>48)return null;
  const intervals=[];let cm=0;for(let h=lo+1;h<=hi;h++){const v=d.hourlySnowCM[h-1];if(!Number.isFinite(v)||v<0)return null;cm+=v;intervals.push({start:run+(h-1)*H,end:run+h*H,freshSnowCM:v});}
  if(!intervals.length||(start<now&&!(intervals[0].start<forecastSubsetStart&&intervals[0].end>forecastSubsetStart)))return null;
  return {start,end,model:d.model,run:d.run,generated:d.generated,sourceProduct:d.sourceProduct,quantitySourceProduct:d.quantitySourceProduct,snowLedgerSource:d.snowLedgerSource,resolution:d.grid.step,gridPoint:d.gridPoint,amountCM:cm,solidWaterMM:null,intervals,estimated:true,method:'Stündlicher Neuschnee aus exakt gebundener nativer Warnmodellquelle, vorhandene temperaturabhängige Umrechnung; keine Schneehöhenmessung'};
 }
 const frame=h=>({d,hour:h,time:run+h*H,point});
 const nonnegative=(f,k)=>{const v=realPoint(f.d,point,k,f.hour);return Number.isFinite(v)&&v>=0?v:NaN;};
 const pair=(a,b,k)=>{const v=nonnegative(a,k),w=nonnegative(b,k);return Number.isFinite(v)&&Number.isFinite(w)&&w>=v-1e-8?Math.max(0,w-v):NaN;};
 const solid=(a,b)=>{const q=pair(a,b,'snowWaterTotal');if(Number.isFinite(q))return {value:q,fields:'snowWaterTotal'};const g=pair(a,b,'snowGspTotal'),c=pair(a,b,'snowConTotal');return Number.isFinite(g)&&Number.isFinite(c)?{value:g+c,fields:'snowGspTotal+snowConTotal'}:null;};
 const intervals=[];let cursor=lo,cm=0,water=0;
 while(cursor<hi){const a=frame(cursor),tail=hours.filter(h=>h>cursor&&h<=hi);let witness=null;
  // Prefer direct adjacent native solid-water endpoints. A whole ICON
  // 3h anchor interval is also valid mass evidence, but no partial anchor
  // can be split by WW codes or proportions to invent an exact quantity.
  for(const z of tail){const span=z-cursor,b=frame(z),nativeNext=z===tail[0];
   if(!nativeNext&&(!['ICON-D2','ICON-EU'].includes(d.model)||span>3))break;
   const s=solid(a,b);if(!s)continue;
   const total=pair(a,b,'rainTotal');if(!Number.isFinite(total)||s.value>total+1e-8)break;
   // Preserve the existing forecast conversion using endpoint temperatures.
   const ts=[realPoint(a.d,point,'temp2',a.hour),realPoint(b.d,point,'temp2',b.hour)];if(!ts.every(Number.isFinite))break;
   const temp=(ts[0]+ts[1])/2,ratio=Math.max(4,Math.min(16,7-temp*1.2));
   witness={start:a.time,end:b.time,waterMM:total,solidWaterMM:s.value,freshSnowCM:s.value*ratio/10,solidFields:s.fields};break;
  }
  if(!witness)return null;
  intervals.push(witness);cm+=witness.freshSnowCM;water+=witness.solidWaterMM;cursor=(witness.end-run)/H;
 }
 if(!intervals.length||cursor!==hi||(start<now&&!(intervals[0].start<forecastSubsetStart&&intervals[0].end>forecastSubsetStart)))return null;
 const g=d.grid;if(!g||![g.west,g.south,g.step,g.nx,g.ny].every(Number.isFinite)||!(g.step>0))return null;
 const x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);
 if(x<0||y<0||x>=g.nx||y>=g.ny)return null;
 return {start,end,model:d.model,run:d.run,generated:d.generated||null,sourceProduct:d.sourceProduct||null,...(d.snowLedgerOnly&&d.quantitySourceProduct==='icon-d2-hourly-point'?{quantitySourceProduct:d.quantitySourceProduct,matchedRegionalSourceProduct:d.matchedRegionalSourceProduct,matchedRegionalMapGenerated:d.matchedRegionalMapGenerated}:{}),resolution:g.step,gridPoint:[g.west+x*g.step,g.south+y*g.step],amountCM:cm,solidWaterMM:water,intervals,estimated:true,method:'Native, lückenlose Schnee-Wasseräquivalent-Intervalle desselben Modelllaufs; temperaturabhängige Umrechnung in Neuschnee, keine Schneehöhenmessung'};
}
function qualifySnowEventQuantity(event,point,now){
 if(!event||!['snow','Schneefall'].includes(event.kind||event.type)||!point||point.length!==2||!point.every(Number.isFinite)||!Number.isFinite(event.start)||!Number.isFinite(event.end)||event.end<=event.start)return event;
 // A previously calculated day/phase range is not evidence for the entire
 // event. All starts/ends are full native intervals of exactly this card.
 const families=new Set(),witnesses=[],boundedFamilies=new Set(),bounds=[];
 const sourceWindows=Array.isArray(event.sourceWindows)?event.sourceWindows:[];
 const runsFor=name=>[...(['IFS','ICON-D2'].includes(name)&&typeof regionalSnowLedgerRuns==='function'?regionalSnowLedgerRuns(event,point,now,name):[]),...locationRuns(name,point)];
 const regional=sourceWindows.filter(w=>w.eventSource==='regional-model'||Array.isArray(w.snowSourceModels));
 const sourceRun=v=>typeof v==='number'&&Number.isFinite(v)?(v<1e12?v*1000:v):Date.parse(v);
 // The short and global products of IFS must not be silently conflated.
 // Exact model run and native raster spacing must appear in every regional
 // snapshot inventory used by the event. When point product provenance
 // lacks its sourceProduct, mark that limitation (no byte-identity claim).
 const supported=w=>regional.every(r=>{
  const sources=r.snowSourceModels||r.sourceModels||[];
  const issue=sourceRun(r.sourceGeneration);
  return Number.isFinite(issue)&&Date.parse(w.generated)<=issue&&sources.some(s=>(w.quantitySourceProduct!=='icon-d2-native-hourly-snow-proof'||sameD2Proof(s.snowLedgerSource,w.snowLedgerSource))&&s.model===w.model&&sourceRun(s.run)===sourceRun(w.run)&&Number.isFinite(s.step)&&Math.abs(s.step-w.resolution)<1e-8&&(typeof s.sourceProduct==='string'&&(s.sourceProduct===w.sourceProduct||w.model==='ICON-D2'&&w.quantitySourceProduct==='icon-d2-hourly-point'&&s.sourceProduct==='icon-d2-de'&&w.matchedRegionalSourceProduct===s.sourceProduct&&Date.parse(w.matchedRegionalMapGenerated)<=issue)));
 });
 for(const name of forecastPriority){const family=modelProvider(name);if(families.has(family))continue;
  let w=null;for(const d of runsFor(name)){w=exactEventSnowSource(d,point,event.start,event.end,now);if(w&&supported(w))break;w=null;}
  if(w){families.add(family);witnesses.push({...w,family,sourceScope:w.quantitySourceProduct==='icon-d2-native-hourly-snow-proof'?'Stündliche Original-Warnmodellwerte aus exakt gebundener Quellgeneration; modellierter Neuschnee':w.quantitySourceProduct==='icon-d2-hourly-point'?'Eigenständige ICON-D2-Ortsprognose: Modelllauf, Gitterherkunft, Raster und Feldskalen mit regionaler Warnquelle abgeglichen; keine Bytegleichheit zugesichert':regional.length?'Modelllauf und Rasterauflösung in regionalen Warnquellen belegt; eigenständige Ortsprognose, keine Bytegleichheit des Warnprodukts zugesichert':'Eigenständige Ortsprognose für den vollständigen Ereigniszeitraum'});}
  else if(!boundedFamilies.has(family)){
   let b=null;for(const d of runsFor(name)){b=boundedEventSnowSource(d,point,event.start,event.end,now)||packedEventSnowBound(d,point,event.start,event.end,now);if(b&&supported(b))break;b=null;}
   if(b){boundedFamilies.add(family);bounds.push({...b,family,sourceScope:b.quantitySourceProduct==='icon-d2-native-hourly-snow-proof'?'Stündliche Original-Warnmodellwerte aus exakt gebundener Quellgeneration; Randintervalle begrenzt':b.quantitySourceProduct==='icon-d2-hourly-point'?'Eigenständige ICON-D2-Ortsprognose mit abgeglichener Gitter- und Laufherkunft; zeitliche Randintervalle nicht auflösbar':regional.length?'Modelllauf und Rasterauflösung in regionalen Warnquellen belegt; zeitliche Randintervalle nicht auflösbar':'Eigenständige Ortsprognose, Randintervalle nur begrenzt'});}
  }
 }
 const amounts=witnesses.map(w=>w.amountCM);
 // No quantity if only zero witnesses oppose a positive, unquantified signal.
 // Do not turn actual snowfall into 0 cm by omitting other sources.
 const snowTotalRange=amounts.length&&Math.max(...amounts)>0?[Math.min(...amounts),Math.max(...amounts)]:null;
 const validBounds=bounds.filter(b=>!families.has(b.family)),snowTemporalBoundRange=validBounds.length&&Math.max(...validBounds.map(b=>b.range[1]))>0?[Math.min(...validBounds.map(b=>b.range[0])),Math.max(...validBounds.map(b=>b.range[1]))]:null;
 if(regional.length&&typeof requestRegionalSnowLedger==='function'&&(!snowTotalRange||regionalSnowLedgerSources(event).some(s=>d2ProofIdentity(s.snowLedgerSource))))requestRegionalSnowLedger(event,point,now);
 return {...event,snowTotalRange,snowTemporalBoundRange,snowTemporalBoundEvidence:validBounds.length?{start:event.start,end:event.end,meaning:validBounds.some(b=>b.packingAware)?'Mathematisch begrenzte zeitliche Zuordnung und Rundungsauflösung des Modells; keine vollständig exakt aufgelöste Ereignissumme':'Mathematisch begrenzte zeitliche Zuordnung der Modellintervalle; keine vollständige exakt aufgelöste Ereignissumme',witnesses:validBounds}:null,snowTotalEvidence:{start:event.start,end:event.end,complete:snowTotalRange!==null,coverageComplete:witnesses.length>0,regionalSourceInventoryMatched:regional.length>0&&witnesses.length>0,meaning:!witnesses.length?'Keine lückenlose Quelle für den gesamten Zeitraum':!snowTotalRange?'Vollständige Quellen ohne positive Schneemenge; warnrelevanter Widerspruch':witnesses.length>1?'Spanne unabhängiger vollständiger Modellläufe, keine statistische Wahrscheinlichkeit':'Ein vollständiger Modelllauf; keine statistische Unsicherheitsspanne',witnesses,heightBand:null}};
}
// A separate temporal-allocation range, NEVER an exact accumulation. Each
// boundary source bucket can contribute anywhere between zero and its full
// nonnegative model amount. All covered inner buckets contribute once. This
// only applies if the model's enclosing native buckets themselves form a
// complete coherent ledger. It cannot change the alert or its trigger basis.
function boundedEventSnowSource(d,point,start,end,now){
 const H=3600000,run=Date.parse(d?.run),hours=d?.hours;
 if(!Number.isFinite(run)||!Number.isFinite(start)||!Number.isFinite(end)||start<now||end<=start||!Array.isArray(hours)||hours.length<2)return null;
 const lo=(start-run)/H,hi=(end-run)/H;
 // The verified D2 point source publishes hourly weather but cumulative
 // solid-water fields on three-hour anchors. Bound only with complete
 // native anchors from this same matched source, never with interpolated
 // hourly snowfall or anchors more than three hours outside the event.
 let enclosingHours=hours;
 const d2Anchors=d.snowLedgerOnly&&d.quantitySourceProduct==='icon-d2-hourly-point'&&d.matchedRegionalSourceProduct==='icon-d2-de'&&d.model==='ICON-D2';
 if(d2Anchors)enclosingHours=hours.filter(h=>{
  const v=k=>realPoint(d,point,k,h),nonnegative=k=>Number.isFinite(v(k))&&v(k)>=0;
  return Number.isFinite(v('temp2'))&&nonnegative('rainTotal')&&(nonnegative('snowWaterTotal')||nonnegative('snowGspTotal')&&nonnegative('snowConTotal'));
 });
 const enclosingLo=enclosingHours.filter(h=>h<=lo).at(-1),enclosingHi=enclosingHours.find(h=>h>=hi);
 if(!Number.isFinite(enclosingLo)||!Number.isFinite(enclosingHi)||d2Anchors&&(lo-enclosingLo>=3||enclosingHi-hi>=3))return null;
 const bounded=exactEventSnowSource(d,point,run+enclosingLo*H,run+enclosingHi*H,now,start);if(!bounded)return null;
 let lower=0,upper=0,exact=0,partial=0;
 const intervals=[];for(const row of bounded.intervals){const left=Math.max(start,row.start),right=Math.min(end,row.end);if(right<=left)continue;
  const complete=left===row.start&&right===row.end;if(complete){lower+=row.freshSnowCM;exact++;}else partial++;
  upper+=row.freshSnowCM;intervals.push({...row,overlapStart:left,overlapEnd:right,complete,contributionRangeCM:complete?[row.freshSnowCM,row.freshSnowCM]:[0,row.freshSnowCM]});
 }
 if(!intervals.length||intervals[0].overlapStart!==start||intervals.at(-1).overlapEnd!==end||intervals.some((r,i)=>i>0&&r.overlapStart!==intervals[i-1].overlapEnd)||partial===0)return null;
 return {...bounded,start,end,enclosingStart:bounded.start,enclosingEnd:bounded.end,intervals,range:[lower,upper],amountCM:null,solidWaterMM:null,exactIntervals:exact,partialIntervals:partial,method:'Mathematisch begrenzte zeitliche Zuordnung: vollständige Modellintervalle gezählt, Randintervalle mit Beitrag 0 bis vollständiger Menge; keine stündliche Verteilung unterstellt.'};
}
// A separately labelled packing-aware bound for explicitly nearest-rounded
// cumulative source fields. For each endpoint a packed value v represents
// [v-scale/2,v+scale/2]. Nonnegative cumulative solid and liquid water must
// both be monotone (solid<=total); no cap or made-up hourly amount is used.
// Local intervals are conservatively bounded independently after joint
// trajectory feasibility, so the final range need not be tight.
function packedEventSnowBound(d,point,start,end,now){
 const H=3600000,eps=1e-8,run=Date.parse(d?.run),generated=Date.parse(d?.generated),hours=d?.hours,g=d?.grid;
 if(!Number.isFinite(run)||!Number.isFinite(generated)||generated<run||generated>now||run>now||now-run>modelAgeLimit(d.model)*H||start<now||end<=start||!Array.isArray(hours)||hours.length<2||!hours.every((v,i)=>Number.isInteger(v)&&(!i||v>hours[i-1]&&v-hours[i-1]<=6)))return null;
 // Initial rollout only uses the explicitly decoded direct IFS total SWE
 // fields and actual declared nearest-rounding scales. No generic fallback
 // assumption about unquantified phase or undocumented compression formats.
 if(d.model!=='IFS'||!g||![g.west,g.south,g.step,g.nx,g.ny].every(Number.isFinite)||g.step<=0)return null;
 const scaleR=d.scales?.rainTotal,scaleS=d.scales?.snowWaterTotal,scaleT=d.scales?.temp2;
 if(![scaleR,scaleS,scaleT].every(v=>Number.isFinite(v)&&v>0))return null;
 const lo=(start-run)/H,hi=(end-run)/H,first=hours.filter(h=>h<=lo).at(-1),last=hours.find(h=>h>=hi);if(!Number.isFinite(first)||!Number.isFinite(last))return null;
 const selected=hours.filter(h=>h>=first&&h<=last),points=[],rows=[];
 for(const h of selected){const f={d,hour:h,time:run+h*H,point},rain=realPoint(f.d,point,'rainTotal',h),solid=realPoint(f.d,point,'snowWaterTotal',h),temp=realPoint(f.d,point,'temp2',h);if(![rain,solid,temp].every(Number.isFinite)||rain<0||solid<0)return null;points.push({time:f.time,rain,solid,temp,rlo:Math.max(0,rain-scaleR/2),rhi:rain+scaleR/2,slo:Math.max(0,solid-scaleS/2),shi:solid+scaleS/2});}
 // The upward closure of the previous feasible (solid, liquid) region has
 // three lower constraints: solid>=s, liquid>=l, total>=r. Intersect with
 // the next endpoint boxes, retaining feasibility without deriving amounts.
 // This rejects contradictory sequences, not only individual increments.
 let prevS=0,prevL=0,prevR=0;
 for(const q of points){const sMin=Math.max(prevS,q.slo),sMax=Math.min(q.shi,q.rhi-prevL),rMin=Math.max(prevR,q.rlo,sMin+prevL);if(sMin>sMax+eps||rMin>q.rhi+eps)return null;const lMin=Math.max(prevL,rMin-sMax);prevS=sMin;prevL=lMin;prevR=rMin;}
 const ratio=t=>Math.max(4,Math.min(16,7-1.2*t));let lower=0,upper=0;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],left=Math.max(a.time,start),right=Math.min(b.time,end);if(right<=left)continue;
  const rLo=Math.max(0,b.rlo-a.rhi),rHi=b.rhi-a.rlo,sLo=Math.max(0,b.slo-a.shi),sHi=Math.min(b.shi-a.slo,rHi);if(rHi<rLo-eps||sHi<sLo-eps)return null;
  const mean=(a.temp+b.temp)/2,cmLo=sLo*ratio(mean+scaleT/2)/10,cmHi=Math.max(sLo,sHi)*ratio(mean-scaleT/2)/10;
  const complete=left===a.time&&right===b.time,partLo=complete?cmLo:0;lower+=partLo;upper+=cmHi;
  rows.push({start:a.time,end:b.time,overlapStart:left,overlapEnd:right,complete,packedRainIncrementMM:b.rain-a.rain,packedSolidIncrementMM:b.solid-a.solid,totalWaterBoundsMM:[rLo,rHi],solidWaterBoundsMM:[sLo,Math.max(sLo,sHi)],freshSnowBoundsCM:[cmLo,cmHi],contributionRangeCM:[partLo,cmHi]});
 }
 if(!rows.length||rows[0].overlapStart!==start||rows.at(-1).overlapEnd!==end||rows.some((r,i)=>i>0&&r.overlapStart!==rows[i-1].overlapEnd))return null;
 const x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);if(x<0||y<0||x>=g.nx||y>=g.ny)return null;
 return {start,end,enclosingStart:run+first*H,enclosingEnd:run+last*H,model:d.model,run:d.run,generated:d.generated,sourceProduct:d.sourceProduct||null,resolution:g.step,gridPoint:[g.west+x*g.step,g.south+y*g.step],range:[lower,upper],amountCM:null,solidWaterMM:null,estimated:true,scales:{rainTotal:scaleR,snowWaterTotal:scaleS,temp2:scaleT},packingAware:true,intervals:rows,exactIntervals:rows.filter(r=>r.complete).length,partialIntervals:rows.filter(r=>!r.complete).length,method:'Konservative Spanne aus tatsächlicher Modellquantisierung und zeitlicher Zuordnung; kumulative Endpunkte ± halbe deklarierte Auflösung, Schnee- und Flüssigwasser monoton, Schneewasser ≤ Gesamtwasser. Randintervalle 0 bis vollständiger Menge; keine stündliche Verteilung unterstellt. Neuschnee temperaturabhängig modelliert, keine gemessene Schneehöhe.'};
}

// The warning's meteorological admission remains bound to its own model
// source. At the selected location, a complete, exact same-interval
// prognosis can additionally be the one user-facing local amount, with
// the original model warning trigger retained in details. Do not recover
// unknown hours from a coarse daily total or prorate native hours.
function localSnowDisplayEvent(event,days,point,now){
 if(event?.kind!=='snow'||!Number.isFinite(now)||!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||!Array.isArray(days)||!Number.isFinite(event.start)||!Number.isFinite(event.end)||!(event.end>event.start)||event.end<=now||event.start%HOUR_MS||event.end%HOUR_MS||event.end-event.start>48*HOUR_MS)return null;
 const hours=days.flatMap(d=>(d.periods||[]).flatMap(p=>p.localHours||[])).filter(h=>h.start<event.end&&h.end>event.start).sort((a,b)=>a.start-b.start),rows=[];let cursor=event.start,lo=0,hi=0;
 for(const h of hours){
  if(h.start!==cursor||h.end-h.start!==HOUR_MS||h.end>event.end||!Array.isArray(h.point)||pointKey(h.point)!==pointKey(point))return null;
  let range,source;
  if(h.historical){if(h.end>now)return null;const e=historicalSnowAnalysis(h);range=completeDryObservedWater(h)?[0,0]:e?.range;source='Analyse';}
  else if(!h.fusedSnowEstimate?.partial&&validDisplaySnowEstimate(h.fusedSnowEstimate,h.start,h.end)){range=h.fusedSnowEstimate.range;source='Analyse/Nowcast/Modell';}
  else if(h.start>=now&&!h.radarUsed&&!h.hasHistory&&validDisplaySnowEstimate(h.modelSnowEstimate,h.start,h.end)&&h.segments?.length&&h.segments.every(r=>r.source==='Modell')){range=h.modelSnowEstimate.range;source='Modell';}
  if(!Array.isArray(range)||range.length!==2||!range.every(Number.isFinite)||range[0]<0||range[1]<range[0])return null;
  const shown=displaySnowBounds(h);if(!shown||Math.abs(shown[0]-range[0])>1e-8||Math.abs(shown[1]-range[1])>1e-8)return null;
  rows.push({start:h.start,end:h.end,range:[...range],source});lo+=range[0];hi+=range[1];cursor=h.end;
 }
 return cursor===event.end&&hi>0?{start:event.start,end:event.end,pointKey:pointKey(point),range:[lo,hi],rows,asOf:now,estimateOnly:true}:null;
}
function localSnowDisplayQuantity(w){
 const d=w.localSnowDisplay;if(!d?.estimateOnly||d.start!==w.start||d.end!==w.end||!Number.isFinite(d.asOf)||!Array.isArray(d.range)||d.range.length!==2||!d.range.every(Number.isFinite)||d.range[0]<0||d.range[1]<d.range[0]||!(d.range[1]>0)||!Array.isArray(d.rows)||!d.rows.length)return null;
 let cursor=w.start,lo=0,hi=0;for(const r of d.rows){if(r.start!==cursor||r.end-r.start!==HOUR_MS||r.end>w.end||!r.range?.every(Number.isFinite)||r.range[0]<0||r.range[1]<r.range[0]||!['Analyse','Analyse/Nowcast/Modell','Modell'].includes(r.source))return null;cursor=r.end;lo+=r.range[0];hi+=r.range[1];}
 if(cursor!==w.end||Math.abs(lo-d.range[0])>1e-8||Math.abs(hi-d.range[1])>1e-8)return null;
 const basis=eventQuantityLine(w),line=(w.state==='risk'?'Im Risikofenster am Ort: ':'Im gesamten Ereigniszeitraum am Ort: ')+displaySnowRange(d.range)+' Neuschnee'+(d.start<d.asOf?' (Analyse und Prognose).':' erwartet.');
 return {line,detail:'Ortsmenge aus denselben vollständigen Zeitintervallen wie die Wetterprognose, keine gemessene Schneehöhe. Warnmodellgrundlage: '+(basis||'siehe Originalphasen und Bezugszeiträume.')};
}
// The map may reuse the selected-place display amount only for exactly
// the same point, event window and pinned regional source. A map cell at
// another location never inherits this estimate. No new source family or warning decision. If the selected place has no complete local ledger, keep its original model witness.
let localSnowEventDisplayCache=null,localSnowMapDays=null;
function snowDisplayCacheKey(w){
 const regional=w?.sourceWindows?.filter(q=>q.eventSource==='regional-model');if(!regional?.length||regional.some(q=>!(/^[a-f0-9]{40}$/.test(q.sourceSnapshot||''))||!Number.isFinite(q.sourceGeneration)||!Number.isInteger(q.sourceCell)||q.sourceCell<0))return null;
 const keys=[...new Set(regional.map(q=>[q.sourceSnapshot,q.sourceGeneration,q.sourceCell].join('/')))];
 return keys.length===1?[w.start,w.end,keys[0]].join('|'):null;
}
function snowDisplaySourceStamp(point){return JSON.stringify([globalThis.WeatherObservation?.radar?.generated??null,globalThis.WeatherObservation?.surface?.generated??null,typeof radarNowcastData==='undefined'?null:radarNowcastData?.time,typeof radarPhaseData==='undefined'?null:radarPhaseData?.time,typeof pointModelCache==='undefined'?null:(pointModelCache.get(pointKey(point))||[]).map(d=>[d.model,d.run,d.generated,d.grid?.step]),typeof historicalPhasePackets==='undefined'?null:[...historicalPhasePackets.keys()].sort(),typeof exactSnowPhasePoints==='undefined'?null:[...exactSnowPhasePoints].filter(([k])=>k.startsWith(point[0]+','+point[1]+'/')).map(([k,v])=>[k,v.code]).sort()]);}
function rememberLocalSnowDisplays(events,point,now){
 if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))return;
 const entries=new Map();for(const e of events||[]){const key=snowDisplayCacheKey(e);if(key&&e.localSnowDisplay)entries.set(key,e.localSnowDisplay);}
 localSnowEventDisplayCache=entries.size?{pointKey:pointKey(point),now,stamp:snowDisplaySourceStamp(point),entries}:null;
}
function cachedLocalSnowDisplay(event,point,now){
 const c=localSnowEventDisplayCache, key=snowDisplayCacheKey(event);
 if(!key||!c||c.pointKey!==pointKey(point)||now<c.now||now-c.now>120000||Math.floor(now/300000)!==Math.floor(c.now/300000)||c.stamp!==snowDisplaySourceStamp(point))return null;
 return c.entries.get(key)||null;
}
function mapSnowEventQuantity(event,point,now){
 if(event?.kind!=='snow'||!Array.isArray(event.sourceWindows)||!event.sourceWindows.length||!event.sourceWindows.every(w=>w.eventSource==='regional-model'&&Number.isFinite(w.sourceGeneration)&&typeof w.sourceSnapshot==='string'&&/^[a-f0-9]{40}$/.test(w.sourceSnapshot)))return null;
 let q=qualifySnowEventQuantity(event,point,now);
 // Reuse the exact same selected-place ledger when it still has the same
 // valid-time and source stamps. If the warning map was opened first, derive
 // one complete local amount from existing forecast inputs at the home point.
 let localSnowDisplay=cachedLocalSnowDisplay(q,point,now);
 if(!localSnowDisplay&&typeof homeLocationPoint==='function'&&typeof location!=='undefined'&&pointKey(homeLocationPoint(location))===pointKey(point)&&typeof forecastCalendarDays==='function'&&q.end<=now+48*HOUR_MS){
  const key=snowDisplayCacheKey(q),stamp=snowDisplaySourceStamp(point);
  if(key){
   if(!localSnowMapDays||localSnowMapDays.pointKey!==pointKey(point)||localSnowMapDays.now!==now||localSnowMapDays.stamp!==stamp)localSnowMapDays={pointKey:pointKey(point),now,stamp,days:forecastCalendarDays(point,now,null,3)};
   localSnowDisplay=localSnowDisplayEvent(q,localSnowMapDays.days,point,now);
  }
 }
 if(localSnowDisplay){const display=localSnowDisplayQuantity({...q,localSnowDisplay});if(display)return {line:eventQuantityLine(q)||display.line,display,start:q.start,end:q.end,exact:false,localDisplay:true};}
 if(!q.snowTotalRange&&!q.snowTemporalBoundRange){
  // The regional card can describe the same future remainder as Home, but
  // never turn a partly elapsed event into an estimated observed total.
  if(!regionalSnowLedgerSources(event).some(s=>d2ProofIdentity(s.snowLedgerSource)))return null;
  q=qualifyRemainingSnowEventQuantity(q,point,now);
  if(!q.snowRemainingRange)return null;
  return {line:eventQuantityLine(q),start:q.start,end:q.end,exact:false,remaining:true};
 }
 return {line:eventQuantityLine(q),display:compactSnowEventQuantity(q),start:q.start,end:q.end,exact:!!q.snowTotalRange};
}
// Current analysis and forecast may share a card, but a model run cannot
// reconstruct elapsed snowfall. Keep the remaining model interval separate;
// only a continuous pinned regional forecast/risk inventory may cover it.
function qualifyRemainingSnowEventQuantity(event,point,now){
 if(event?.kind!=='snow'||!(event.start<now&&now<event.end)||!Array.isArray(event.sourceWindows))return event;
 const regional=event.sourceWindows.filter(w=>w.eventSource==='regional-model'&&['risk','forecast'].includes(w.state)&&w.end>now).sort((a,b)=>a.start-b.start||a.end-b.end);
 if(!regional.length||!regional.every(w=>Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.end>w.start&&Number.isFinite(w.sourceGeneration)&&/^[a-f0-9]{40}$/.test(w.sourceSnapshot||'')))return event;
 let cursor=now;for(const w of regional){if(w.start>cursor)return event;cursor=Math.max(cursor,w.end);}
 if(cursor<event.end)return event;
 const projected={kind:'snow',type:'Schneefall',start:now,end:event.end,sourceWindows:regional};
 const q=qualifySnowEventQuantity(projected,point,now);
 if(!q.snowTotalRange&&!q.snowTemporalBoundRange)return event;
 const witnesses=q.snowTotalRange?q.snowTotalEvidence.witnesses:q.snowTemporalBoundEvidence.witnesses;
 const conflicts=regional.flatMap(w=>{
  const b=w.snowSourceBasis,bs=b?.start*1000,be=b?.end*1000;
  if(!Number.isFinite(b?.amount)||!Number.isFinite(bs)||!Number.isFinite(be)||be<=bs||bs<now||be>event.end)return [];
  const proof=witnesses.find(v=>v.model===b.source?.model&&Date.parse(v.run)===snowLedgerRun(b.source.run)&&Math.abs(v.resolution-b.source.step)<1e-8&&(v.sourceProduct===b.source.sourceProduct||v.matchedRegionalSourceProduct===b.source.sourceProduct));
  const upper=proof?.range?.[1]??proof?.amountCM;
  // A rounded positive basis fully inside the forecast interval must never
  // be advertised beside a lower upper bound from the same model as a
  // complete event range. Preserve the authoritative basis in its window.
  return Number.isFinite(upper)&&b.amount-.05>upper+1e-8?[{model:b.source.model,start:bs,end:be,amountCM:b.amount,pointUpperCM:upper}]:[];
 });
 return {...event,snowRemainingRange:q.snowTotalRange||q.snowTemporalBoundRange,snowRemainingEvidence:{start:now,end:event.end,estimate:q.snowTotalRange?'vollständige Modellintervalle':'zeitlich begrenzte Modellintervalle',witnesses,conflicts}};
}
function attachLocalWarningEventLedger(ws,now,point,riskContext=[],days=[]){
 const extra=Array.isArray(riskContext)?riskContext.filter(w=>w.regionalEventContext===true&&w.state==='risk'&&w.eventSource==='regional-model'&&/^[a-f0-9]{40}$/.test(w.sourceSnapshot||'')&&ws.some(q=>q.kind===w.kind&&q.state==='forecast'&&q.sourceSnapshot===w.sourceSnapshot&&q.sourceCell===w.sourceCell)) : [];
 const ledger=buildLocalWarningEventLedger(extra.length?[...ws,...extra]:ws,now,point);if(ledger){ledger.events=ledger.events.map(e=>{if(e.eventLedgerVersion===1&&e.kind==='snow'){const q=qualifyRemainingSnowEventQuantity(qualifySnowEventQuantity(e,point,now),point,now);const localSnowDisplay=localSnowDisplayEvent(q,days,point,now);return localSnowDisplay?{...q,localSnowDisplay}:q;}return e;});rememberLocalSnowDisplays(ledger.events,point,now);Object.defineProperty(ws,'events',{value:ledger.events,enumerable:false});Object.defineProperty(ws,'eventLedger',{value:ledger,enumerable:false});}return ws;
}

// Radar measures liquid water equivalent over its own acquisition interval.
// A qualitative phase-based warning is not evidence of its whole-event snow
// accumulation or of meeting a quantitative snow threshold.
function localPhaseRadarEvidence(radar,phase,now){
 if(!radar||!phase||![4,5,7].includes(phase.code)||!Number.isFinite(now)||!Number.isFinite(phase.time)||phase.time>now||
    !Number.isFinite(radar.time)||radar.time>now||now-radar.time>20*60000||radar.priority!==0||radar.instantaneous!==false||
    !Number.isFinite(radar.amount)||radar.amount<=0||!Number.isFinite(radar.rate)||Math.abs(radar.rate-radar.amount*12)>1e-8||
    typeof radarPointData==='undefined'||radarPointData?.product!=='RY'||radarPointData.intervalMinutes!==5||Date.parse(radarPointData.time)!==radar.time)return null;
 const ground=phase.kind==='ground';
 if(Math.abs(radar.time-phase.time)>(ground?30:5)*60000)return null;
 return {product:'DWD RADOLAN RY',phaseProduct:ground?'Bodenbeobachtung':'DWD HymecNG',phaseCode:phase.code,phaseTime:phase.time,start:radar.time-5*60000,end:radar.time,waterEquivalentMm:radar.amount};
}
function localPhaseRadarLine(w){
 const q=w?.radarPhaseEvidence;
 if(q?.product!=='DWD RADOLAN RY'||!['DWD HymecNG','Bodenbeobachtung'].includes(q.phaseProduct)||
    !Number.isFinite(q.start)||!Number.isFinite(q.end)||q.end-q.start!==5*60000||
    !Number.isFinite(q.phaseTime)||Math.abs(q.end-q.phaseTime)>(q.phaseProduct==='Bodenbeobachtung'?30:5)*60000||
    !Number.isFinite(q.waterEquivalentMm)||q.waterEquivalentMm<=0||![4,5,7].includes(q.phaseCode))return '';
 const n=q.waterEquivalentMm.toLocaleString('de-DE',{minimumFractionDigits:0,maximumFractionDigits:3});
 return 'Radaranalyse: '+n+' l/m² Wasseräquivalent in 5 Minuten ('+warningTime(q.start,q.end)+'). '+(q.phaseCode===7?'Aus der Radarmenge allein keine Neuschneehöhe ableitbar.':'Kein belastbarer Eisansatz für das Ereignis.');
}
function phaseRadarAnalysisLabel(w){
 return w?.state==='analysis'&&Array.isArray(w.models)&&w.models.includes('DWD HymecNG')?'Aktuelle radarbasierte Niederschlagsanalyse':null;
}
// Observed snowfall is a weather condition, not by itself a quantitative
// warning. Use only disjoint already-observed snow mass from the existing
// analysis ledger; never scale a radar rate or forecast to the warning window.
function localObservedSnowWarningBasis(days,point,now,elevation,phase){
 if(!Array.isArray(point)||!Number.isFinite(now)||!Number.isFinite(phase?.time)||phase.time>now||now-phase.time>30*60000)return null;
 const end=Math.floor(now/300000)*300000,hours=days.flatMap(d=>(d.periods||[]).flatMap(p=>p.localHours||[]));
 const rows=new Map();let invalid=false;
 // A source-confirmed repeated isolated echo is not independent snowfall
 // evidence. Keep its scan out of the known lower bound unless a co-timed
 // surface report supports solid/mixed precipitation. Absence of optional
 // quality metadata never rejects a measured scan or a regional warning.
 const usableScan=r=>{
  if(!(r.amount>0))return true;
  const q=globalThis.WeatherObservation?.radarQualityAt?.(point,r.end,r.amount*12,now);
  if(q?.quality!=='repeated-isolated-crosscheck'||q.time!==r.end||!Number.isFinite(q.rate)||Math.abs(q.rate-r.amount*12)>1e-6)return true;
  const g=globalThis.WeatherObservation?.phaseAt?.(point,elevation,r.end);
  return g?.kind==='ground'&&[6,7].includes(g.code)&&Number.isFinite(g.time)&&g.time<=r.end&&r.end-g.time<=15*60000;
 };
 const admit=(start,finish,range)=>{if(!Number.isFinite(start)||!Number.isFinite(finish)||finish<=start||finish>end||!Array.isArray(range)||range.length!==2||!range.every(Number.isFinite)||range[0]<0||range[1]<range[0])return;
  const k=start+'/'+finish,previous=rows.get(k);if(previous&&(previous.range[0]!==range[0]||previous.range[1]!==range[1]))invalid=true;else rows.set(k,{start,end:finish,range});};
 for(const h of hours){
  if(!h?.point||pointKey(h.point)!==pointKey(point))continue;
  if(h.historical&&h.end<=end){const b=completeDryObservedWater(h)?[0,0]:historicalSnowAnalysis(h)?.range;if(b)admit(h.start,h.end,b);continue;}
  const fused=h.fusedSnowEstimate,validFused=validDisplaySnowEstimate(fused,h.start,h.end)&&Array.isArray(fused.rows);
  for(const r of validFused?fused.rows:[]){
   if(r.source!=='DWD RADOLAN RY'||r.end-r.start!==300000||r.start<h.start||r.end>h.end||r.end>end||!Number.isFinite(r.amount)||r.amount<0||!usableScan(r))continue;
   if(r.amount===0)admit(r.start,r.end,[0,0]);else if(r.code===7||r.code===6)admit(r.start,r.end,r.range);else if([2,3,4,5].includes(r.code))admit(r.start,r.end,[0,0]);
  }
  // In a genuinely unexpected event the model may have predicted zero
  // precipitation. Actual co-timed RY+HYMEC and thermal evidence must still
  // be usable; add only previously unrepresented complete measured scans.
  for(const r of h.segments||[]){
   if(r.source!=='DWD RADOLAN RY'||r.end-r.start!==300000||r.start<h.start||r.end>h.end||r.end>end||!Number.isFinite(r.amount)||r.amount<0||rows.has(r.start+'/'+r.end)||!usableScan(r))continue;
   if(r.amount===0){admit(r.start,r.end,[0,0]);continue;}
   const code=exactObservedSnowPhase(point,r,now);if([2,3,4,5].includes(code)){admit(r.start,r.end,[0,0]);continue;}if(code!==7&&code!==6)continue;
   const e=h.modelSnowEstimate,d=e?.density,model=validDisplaySnowEstimate(e,h.start,h.end)&&Number.isFinite(e.generated)&&e.generated<=now&&Array.isArray(d)&&d.length===2&&d.every(Number.isFinite)&&d[0]>=.4&&d[1]<=1.6&&d[1]>=d[0]?d:null;
   const samples=globalThis.WeatherObservation?.localTemperatureSeries?.(point,elevation,r.start-30*60000,r.end)||[];
   const temp=validatedSnowTemperatureSpan(samples.filter(q=>['direct','estimate'].includes(q.kind)&&Number.isFinite(q.time)&&q.time<=r.end&&q.time>=r.start-30*60000).map(q=>q.temperature));
   const ratio=t=>Math.max(4,Math.min(16,7-t*1.2))/10,thermal=temp?[ratio(temp[1]),ratio(temp[0])]:null;
   const density=model&&thermal?[Math.min(model[0],thermal[0]),Math.max(model[1],thermal[1])]:model||thermal;if(!density)continue;
   admit(r.start,r.end,[code===7?r.amount*density[0]:0,r.amount*density[1]]);
  }
 }
 const sorted=[...rows.values()].sort((a,b)=>a.start-b.start||a.end-b.end);if(invalid||sorted.some((r,i)=>i>0&&r.start<sorted[i-1].end))return null;
 // A known minimum may meet an existing threshold even when some previous
 // observations are absent; label only that supported minimum, not a whole
 // event total. The matrix and its reference durations remain unchanged.
 let best=null;for(const hours of [3,6,12,24,48]){const start=end-hours*HOUR_MS,valid=sorted.filter(r=>r.start>=start&&r.end<=end);let cursor=start,complete=valid.length>0,lo=0,hi=0;
  for(const r of valid){if(r.start!==cursor)complete=false;cursor=r.end;lo+=r.range[0];hi+=r.range[1];}
  complete=complete&&cursor===end;const level=snowReferenceLevel(lo,hours,elevation);
  if(level>0&&(!best||level>best.level||level===best.level&&complete&&!best.complete))best={start,end,hours,level,range:[lo,hi],complete,observations:valid.map(r=>({start:r.start,end:r.end,range:r.range}))};
 }return best;
}
function localWarnings(days,now,elevation=NaN,point=null){
 const raw=days.flatMap(d=>d.periods?d.periods.flatMap(p=>p.nativeIntervals||[]):d.intervals||[]).filter(r=>r.end>now&&!r.estimated&&r.frame?.d&&now-Date.parse(r.frame.d.run)<=modelAgeLimit(r.frame.d.model)*HOUR_MS).sort((a,b)=>a.start-b.start||a.hours-b.hours||Date.parse(b.frame.d.run)-Date.parse(a.frame.d.run));
 const intervals=[],events=[];for(const r of raw)if(!intervals.length||r.start>=intervals.at(-1).end)intervals.push(r);
 const add=(type,level,start,end,value,unit,period,models,note='',state='forecast',range=null)=>{if(level)events.push({type,level:Math.min(level,5),exceptionalCandidate:false,start,end,value,unit,period,models,note,state,range})};
 if(point&&typeof liveLocalWeather==='function'){
  const live=liveLocalWeather(null,point,now),s=live.temp2;
  if(['observation','analysis','estimate'].includes(s.kind)&&Number.isFinite(s.value)&&s.value<0)
   add('Luftfrost',frostLevel(s.value),s.time,now+30*60000,s.value,'°C',0,[s.kind==='observation'||s.provenance==='station-nearby'?'DWD SYNOP':'Ortsanalyse'],s.source,s.kind==='observation'?'observed':'analysis');
  const fog=typeof WeatherObservation!=='undefined'?WeatherObservation.fogAt(point,elevation,now):null;
  if(fog){
    const observed=fog.state==='observed',v=fog.visibility;
    const level=observed?localFogWarningLevel(v):1;
    add(observed?(fog.rime?'Gefrierender Nebel':'Nebel'):'Nebelpotenzial',level,fog.time,now+30*60000,v,'m',0,[fog.source.startsWith('DWD SYNOP')?'DWD SYNOP':'ICON-D2-RUC'],fog.source+(Number.isFinite(v)?' · Sichtweite an der Messstation':' · lokal keine gesicherte Sichtweite; besonders Muldenlagen'),fog.state);
   }
  if(typeof pointRadarAt==='function'&&typeof resolveLivePhase==='function'){
   const radar=pointRadarAt(point,now),phase=resolveLivePhase(point,radar,now);
   if(phase&&[4,5,7].includes(phase.code)&&(phase.kind==='ground'||radar?.rate>0)){
    const source=phase.kind==='ground'?'DWD SYNOP':'DWD HymecNG',state=phase.kind==='ground'?'observed':'analysis';
    const i=events.length;
    if(phase.code===7){const basis=localObservedSnowWarningBasis(days,point,now,elevation,phase);if(basis){add('Schneefall',basis.level,phase.time,now+5*60000,NaN,'',basis.hours,[source],'Quantitative Neuschneeschätzung aus bereits analysierten Niederschlagsintervallen.',state);events[i].observedSnowBasis=basis;}}
    else add('Glättegefahr',2,phase.time,now+5*60000,NaN,'',0,[source],'Ursache: Eisregen / gefrierender Sprühregen. Lokale Straßenvereisung nicht direkt gemessen.','analysis');
    const evidence=localPhaseRadarEvidence(radar,phase,now);
    if(evidence&&events[i])events[i].radarPhaseEvidence=evidence;
   }
  }
 }
 const single=(r,type,level,value,unit)=>add(type,level,r.start,r.end,value,unit,r.hours,[r.frame.d.model]);
 for(const r of intervals){const f=r.frame,g=frameVal(f,'gust'),t=frameVal(f,'temp2'),v=frameVal(f,'visibility'),ww=frameVal(f,'ww');
  // With uncertain height, use the stricter (lower) base threshold and label as provisional.
  single(r,'Sturm / Orkan',warningLevel(g,elevation>=800?[60,80,105,125,155]:[50,70,100,120,150]),g,'km/h');
  if(t<0)single(r,'Luftfrost',frostLevel(t),t,'°C');
  single(r,'Hitze',Number.isFinite(t)?t>41?5:t>=39?4:t>=37?3:0:0,t,'°C');
  const fogLevel=localFogWarningLevel(v*1000);
  if(fogLevel)add('Nebel',fogLevel,r.start,r.end,v*1000,'m',r.hours,[f.d.model],'Modellierte Sichtweite, keine bestätigte Messung. Besonders in Muldenlagen lokale Abweichungen möglich.');
  if(!fogLevel&&typeof WeatherObservation!=='undefined'&&WeatherObservation.fogPotential(t,frameVal(f,'dew'),frameHumidity(f),frameVal(f,'wind')))add('Nebelpotenzial',1,r.start,r.end,NaN,'',r.hours,[f.d.model],'Taupunkt nahe der 2-m-Temperatur und schwacher Wind; besonders in Muldenlagen. Keine bestätigte Sichtweite.','risk');
  if([95,96,99].includes(ww))single(r,'Gewitterhinweis',1,NaN,'');
  if([56,57,66,67].includes(ww)||[3,12].includes(frameVal(f,'ptype')))add('Glättegefahr',1,r.start,r.end,NaN,'',r.hours,[f.d.model],'Ursache: Eisregen / gefrierender Sprühregen möglich.','risk');
  const ground=frameVal(f,'tground'),recent=intervals.filter(q=>q.end<=r.end&&q.end>=r.start-3*HOUR_MS&&q.amount>=.1);
  const liquid=recent.some(q=>[51,53,55,61,63,65,80,81,82].includes(frameVal(q.frame,'ww'))||frameVal(q.frame,'ptype')===1);
  const snowWet=recent.some(q=>[70,71,72,73,74,75,77,85,86].includes(frameVal(q.frame,'ww'))||[5,6].includes(frameVal(q.frame,'ptype')));
  const rh=frameHumidity(f);
  if(Number.isFinite(ground)&&ground<=0&&(recent.length||rh>=95)){
   const mixed=[68,69,83,84].includes(ww)||[7,8].includes(frameVal(f,'ptype'));const cause=mixed?'Schneematsch möglich':liquid?'Überfrierende Nässe möglich':snowWet?'Schneeglätte möglich':rh>=95?'Reifglätte möglich':'Glätte möglich';
   add('Glättepotenzial',1,r.start,r.end,ground,'°C',r.hours,[f.d.model],cause+' · modellierte Bodentemperatur '+temperatureText(ground)+' °C; Straßentemperatur und tatsächliche Nässe nicht gemessen.','risk');
  }
 }
 // Evaluate coherent snowfall evidence throughout the already-loaded forecast.
 // Beyond the short range, an icon, uncertain upper bound, or missing phase
 // alone cannot create a snowfall risk.
 const snowBasis=p=>{
  const members=p.members?.length?p.members:[p],runs=[];
  for(const entry of members){
   const data=entry.data;
   const run=Date.parse(data?.run);
   if(!data?.model||!Number.isFinite(run)||run>now||now-run>modelAgeLimit(data.model)*HOUR_MS)return null;
   runs.push(data.model+'@'+data.run);
  }
  return [...new Set(runs)].sort().join('|');
 };
 for(const d of days.slice(0,7))for(const p of d.periods||[]){
  if(p.end<=now)continue;
  const iconSnow=/schnee/.test(p.weather?.icon||'')&&!/nebel/.test(p.weather?.icon||'');
  const verifiedSnow=p.localHours?.some(h=>Number.isFinite(h.newSnow)&&h.newSnow>.1)||p.nativeIntervals?.some(r=>newSnowInterval(r)>.1);
  const signal=iconSnow||verifiedSnow;
  const full=periodNewSnowBounds(p);
  const remainder=p.start>=now?full:p.localHours?.length?hourlySnowBoundsWindow(p.localHours,now,p.end):null;
  const span=remainder&&remainder.every(Number.isFinite)&&remainder[0]>=0&&remainder[1]>=remainder[0]?remainder:null;
  if(!signal)continue; // An uncertain rain-only upper bound is not evidence of snow.
  const evidence=verifiedSnow&&span?.[0]>.1,lead=Math.max(now,p.start)-now,basis=snowBasis(p);
  if(lead>48*HOUR_MS&&(!evidence||!basis))continue;
  const eventIndex=events.length,models=p.members?.map(x=>x.model)||[p.model||'Modell'];
  if(span?.[1]>.1){
   const level=Math.max(1,snowReferenceLevel(span[0],(p.end-Math.max(now,p.start))/HOUR_MS,elevation));
   add('Schneefall',level,Math.max(now,p.start),p.end,NaN,'cm',p.duration,models,
    '','risk',span);
  }else{
   add('Schneefall',1,Math.max(now,p.start),p.end,NaN,'cm',p.duration,models,
    'Schneefall möglich; Modell liefert keinen belastbar quantifizierbaren Neuschnee. Ein mit 0 cm gerundetes Signal bedeutet nicht zwangsläufig schneefrei.','risk');
  }
  if(events[eventIndex]){const e=events[eventIndex];Object.assign(e,{snowEvidence:!!(evidence&&basis),snowBasis:basis});
   const window=snowWarningWindow(e);if(window)e.snowWindows=[window];
   const timing=localSnowRiskTiming(p,now,e.level);if(timing){e.localSnowTiming=true;e.riskIntervals=timing;}
  }
 }
 if(point)for(let start=Math.floor(now/(3*HOUR_MS))*3*HOUR_MS;start<now+48*HOUR_MS;start+=3*HOUR_MS){const end=start+3*HOUR_MS,all=frostModelSignals(point,Math.max(start,now),end,now),wet=all.filter(m=>m.value<0);if(wet.length>=2&&wet.length>all.length/2){const v=wet.find(m=>m.model==='ICON-D2')?.value??wet.map(m=>m.value).sort((a,b)=>a-b)[Math.floor(wet.length/2)];add('Luftfrost',frostLevel(v),Math.max(start,now),end,v,'°C',3,wet.map(m=>m.model),wet.length+' von '+all.length+' verfügbaren unabhängigen Modellfamilien zeigen Luftfrost.');}}
 if(point)for(const day of days)for(const p of day.periods||[]){if(p.end<=now)continue;const models=convectionModels(point,p.start,p.end,now);if(models.length)add('Gewitterpotenzial',1,Math.max(now,p.start),p.end,NaN,'',p.duration,models,models.length>1?'Mehrere unabhängige Modellfamilien zeigen konvektive Signale.':'Leicht erhöhtes Potenzial: Signal einer Modellfamilie.');}
 const rainAmount=r=>{if(!Number.isFinite(r.amount))return NaN;if(r.amount===0)return 0;const f=r.frame,w=frameWeather(f,true,false),t=frameVal(f,'temp2'),ww=frameVal(f,'ww'),ptype=frameVal(f,'ptype');if(/schnee|gefrierender_regen/.test(w.icon||'')||[5,6,7,8,3,12].includes(ptype))return NaN;return [51,53,55,61,63,65,80,81,82,95,96,99].includes(ww)||ptype===1||t>2?r.amount:NaN};
 const rainfall=intervals.map(rainAmount);
 for(const [type,matrix] of [['Starkregen',shortRainLimits],['Dauerregen',longRainLimits]])for(const [h,limits] of Object.entries(matrix))for(let i=0;i<intervals.length;i++){
  const start=intervals[i].start,target=start+Number(h)*HOUR_MS;let end=start,sum=0;const models=new Set();
  for(let j=i;j<intervals.length&&end<target;j++){const r=intervals[j],a=rainfall[j];if(r.start!==end||r.end>target||!Number.isFinite(a))break;sum+=a;end=r.end;models.add(r.frame.d.model)}
  if(end===target)add(type,warningLevel(sum,limits),start,end,sum,'mm',Number(h),[...models]);
 }
 // Merge overlapping windows of the same hazard, keeping the peak basis level
 // and the exact triggering metric/interval. Never propagate a point warning regionally.
 const merged=[];for(const e of events.sort((a,b)=>a.type.localeCompare(b.type)||a.state.localeCompare(b.state)||a.start-b.start||b.level-a.level)){
  const p=merged.at(-1);if(p&&p.type===e.type&&p.state===e.state&&(e.type!=='Luftfrost'||p.level===e.level)&&e.start<=p.end){const oldEnd=p.end,contiguous=p.end===e.start;p.end=Math.max(p.end,e.end);if(e.type==='Schneefall'){if(p.localSnowTiming||e.localSnowTiming){const prior=p.riskIntervals||[{start:p.start,end:oldEnd,level:p.level,basisStart:p.peakStart??p.start,basisEnd:p.peakEnd??oldEnd}],next=e.riskIntervals||[{start:e.start,end:e.end,level:e.level,basisStart:e.start,basisEnd:e.end}];if(prior.at(-1).end<=next[0].start){p.riskIntervals=[...prior,...next];p.localSnowTiming=true;}else{delete p.riskIntervals;delete p.localSnowTiming;}}if(contiguous&&p.snowBasis&&p.snowBasis===e.snowBasis&&p.range&&e.range)p.range=[p.range[0]+e.range[0],p.range[1]+e.range[1]];else p.range=null;if(e.snowWindows?.length)p.snowWindows=[...(p.snowWindows||[]),...e.snowWindows];p.snowEvidence||=e.snowEvidence;}if(e.level>p.level||(e.level===p.level&&Number.isFinite(e.value)&&(!Number.isFinite(p.value)||(['Luftfrost','Nebel','Glättepotenzial'].includes(e.type)?e.value<p.value:e.value>p.value)))||(e.type==='Gewitterpotenzial'&&e.models.length>p.models.length)){Object.assign(p,{level:e.level,value:e.value,unit:e.unit,period:e.period,models:e.models,note:e.note,exceptionalCandidate:e.exceptionalCandidate,peakStart:e.start,peakEnd:e.end})}}
  else merged.push({...e,peakStart:e.start,peakEnd:e.end});
 }for(const e of merged)if(e.type==='Schneefall'&&e.state==='risk'){
  // The peak window preserves severity, not the accumulated event amount.
  // Never reuse a pre-merge phase's quantity text as the event description.
  e.note=e.range?'Neuschnee für das gesamte angegebene Zeitfenster · Modellspanne, keine statistische Wahrscheinlichkeit.':snowWarningPartialWindows(e).length?'Nur einzelne Zeitfenster quantifizierbar. Die Modellspannen sind keine statistische Wahrscheinlichkeit und keine belastbare Gesamtsumme des Ereignisses.':'Schneefall möglich; Modell liefert keinen belastbar quantifizierbaren Neuschnee für das gesamte Zeitfenster.';
  if(e.range&&e.end-e.start<=48*HOUR_MS)e.level=Math.max(e.level,snowReferenceLevel(e.range[0],(e.end-e.start)/HOUR_MS,elevation));
 }
 const national=point?globalThis.WeatherWarningSystem?.pointWarnings?.(point,now,elevation):null;
 if(national?.forecastSnowProvenance)requestForecastSnowProof(national.forecastSnowProvenance,days,point,now);
 for(const e of merged)if(e.state==='forecast')e.state='risk';
 if(national){
  // Deduplicate only a wholly covered local risk, not an overlapping
  // longer forecast. Splitting its qualifying rolling accumulation would
  // falsely attribute the amount/level to an unsupported shorter interval.
  const regionalRain=national.filter(e=>e.kind==='durationrain'&&e.regionalEpisode===true&&e.state==='risk'&&e.minimumDurationProven);
  for(let i=merged.length-1;i>=0;i--){const e=merged[i];if(e.type!=='Dauerregen'||e.state!=='risk')continue;
   if(regionalRain.some(r=>r.start<=e.start&&r.end>=e.end&&r.level>=e.level)){merged.splice(i,1);continue;}
   if(regionalRain.some(r=>r.end>e.start&&r.start<e.end))e.note=[e.note,'Zusätzliche örtliche Prognose mit überlappendem Zeitraum; Mengen und Stufen nicht addieren.'].filter(Boolean).join(' · ');
  }
  merged.push(...national);
 }
 // Concrete national forecast windows have already passed the packet's
 // evidence and coverage rules. Only cap the generic local potential.
 const eligible=merged.filter(e=>e.end>now&&(e.state!=='risk'||e.start<=now+48*HOUR_MS||
  e.type==='Schneefall'&&e.snowEvidence===true)).sort((a,b)=>b.level-a.level||Number(b.state!=='forecast')-Number(a.state!=='forecast')||a.start-b.start);
 return attachLocalWarningEventLedger(eligible,now,point,national?.eventRiskPhases,days);
}
async function fetchHourlyModel(model){
 if(hourlyModelRequests.has(model))return hourlyModelRequests.get(model);
 const file=realModelFiles[model]+'-hourly.json.gz',task=(async()=>{
  const meta=await snapshotMetadata(realModelFiles[model]+'-hourly'),old=hourlyModelCache.get(model)?.[0];if(meta&&old&&!newerSnapshot(meta,old))return;
  for(const url of [dataRoot+file,'data/'+file])try{
   const c=new AbortController(),timer=setTimeout(()=>c.abort(),60000);let payload;
   try{const res=await fetch(url+(meta&&url.startsWith(dataRoot)?'?v='+encodeURIComponent(meta.generated):''),{signal:c.signal,cache:'no-store',credentials:'omit'});if(!res.ok)continue;const raw=await res.arrayBuffer(),b=new Uint8Array(raw);payload=b[0]===31&&b[1]===139?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(raw))}finally{clearTimeout(timer)}
   if(payload.schema!==1||!Array.isArray(payload.runs)||!payload.runs.length)continue;
   const runs=payload.runs.map(d=>validateRealData(d,model)).filter(d=>d.hours[1]===1).sort((a,b)=>Date.parse(b.run)-Date.parse(a.run));if(!runs.length)continue;
   if(meta&&url.startsWith(dataRoot)&&newerSnapshot(meta,runs[0]))continue;
   if(newerSnapshot(runs[0],old)){hourlyModelCache.set(model,runs);if(weatherRealEnabled&&['weather','warnings'].includes(activePage))refreshPointUI()}return;
  }catch{}
 })();hourlyModelRequests.set(model,task);try{await task}finally{hourlyModelRequests.delete(model)}
}
async function fetchD2LegacyTemperature(point){
 if(!point)return;
 const root='icon-d2-temperature/';
 if(Date.now()-nativeTemperatureCheck>5*60000){
  if(!nativeTemperatureRequest){nativeTemperatureCheck=Date.now();nativeTemperatureRequests.clear();nativeTemperatureRequest=(async()=>{for(const prefix of [dataRoot,'data/'])try{
   const r=await fetch(prefix+root+'index.json?t='+Math.floor(Date.now()/60000),{signal:AbortSignal.timeout(8000),cache:'no-store'});if(!r.ok)continue;
   const m=await r.json(),g=m.grid;if(m.schema!==1||m.model!=='ICON-D2'||!Number.isFinite(Date.parse(m.run))||!Number.isFinite(Date.parse(m.generated))||!g||![g.west,g.south,g.dx,g.dy].every(Number.isFinite)||g.dx<=0||g.dy<=0||![g.nx,g.ny,m.tileSize].every(n=>Number.isInteger(n)&&n>0)||g.nx*g.ny>1000000||m.tileSize>200||!Array.isArray(m.hours)||!m.hours.every((h,i)=>h===i))continue;
   if(newerSnapshot(m,nativeTemperatureMeta)){nativeTemperatureMeta=validateIconSourceGrid(m,m.model);nativeTemperatureTiles.clear();nativeTemperatureRequests.clear()}return;
  }catch{}})().finally(()=>{nativeTemperatureRequest=null});}
 }
 if(nativeTemperatureRequest)await nativeTemperatureRequest;
 const meta=nativeTemperatureMeta,cell=nativeTemperatureCell(point,meta);if(!cell||nativeTemperatureTiles.has(cell.key)||nativeTemperatureRequests.has(cell.key))return;
 const task=(async()=>{for(const prefix of [dataRoot,'data/'])try{
  const r=await fetch(prefix+root+cell.key+'.json.gz?v='+encodeURIComponent(meta.generated),{signal:AbortSignal.timeout(30000),cache:'no-store'});if(!r.ok)continue;
  const raw=await r.arrayBuffer(),b=new Uint8Array(raw),tile=b[0]===31&&b[1]===139?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(raw));
  const len=4*Math.ceil(cell.nx*cell.ny*2/3);if(tile.schema!==1||tile.run!==meta.run||tile.generated!==meta.generated||tile.key!==cell.key||!meta.hours.every(h=>typeof tile.frames?.[h]?.temp2==='string'&&Object.values(tile.frames[h]).every(v=>typeof v==='string'&&v.length===len)))continue;
  if(nativeTemperatureMeta!==meta)return;
  nativeTemperatureTiles.set(cell.key,tile);nativeTemperatureRequests.delete(cell.key);if(nativeTemperatureTiles.size>6)nativeTemperatureTiles.delete(nativeTemperatureTiles.keys().next().value);
  if(weatherRealEnabled&&['weather','warnings'].includes(activePage))refreshPointUI();return;
 }catch{}})();nativeTemperatureRequests.set(cell.key,task);
 // Throttle failures until the next metadata refresh, avoiding render loops.
 await task;
}
function validNativeTemperatureMeta(m){
 const g=m?.grid;return m?.schema===1&&forecastPriority.includes(m.model)&&Number.isFinite(Date.parse(m.run))&&Number.isFinite(Date.parse(m.generated))&&g&&[g.west,g.south,g.dx,g.dy].every(Number.isFinite)&&g.dx>0&&g.dy>0&&[g.nx,g.ny,m.tileSize].every(n=>Number.isInteger(n)&&n>0)&&g.nx*g.ny<=2000000&&m.tileSize<=200&&Array.isArray(m.hours)&&m.hours.length>0&&m.hours.every((h,i)=>Number.isInteger(h)&&h>=0&&(!i||h>m.hours[i-1]));
}
async function nativeJSON(path,zip=false,version=''){
 for(const prefix of [dataRoot,'data/'])try{
  const r=await fetch(prefix+path+'?v='+encodeURIComponent(version||Math.floor(Date.now()/60000)),{cache:'no-store',signal:AbortSignal.timeout(zip?35000:8000)});
  if(!r.ok)continue;if(!zip)return await r.json();
  const raw=await r.arrayBuffer(),b=new Uint8Array(raw);return b[0]===31&&b[1]===139?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(raw));
 }catch{}return null;
}
async function nativeMeta(root){
 const key=root+'/index';if(nativeExtraRequests.has(key))return nativeExtraRequests.get(key);
 if(Date.now()-(nativeExtraChecks.get(key)||0)<5*60000)return nativeExtraMeta.get(root);
 nativeExtraChecks.set(key,Date.now());
 const task=(async()=>{const m=await nativeJSON(root+'/index.json');if(validNativeTemperatureMeta(m)&&newerSnapshot(m,nativeExtraMeta.get(root))){
  try{nativeExtraMeta.set(root,validateIconSourceGrid(m,m.model))}catch{return nativeExtraMeta.get(root)};for(const k of nativeExtraTiles.keys())if(k.startsWith(root+'/'))nativeExtraTiles.delete(k);
 }return nativeExtraMeta.get(root)})().finally(()=>nativeExtraRequests.delete(key));nativeExtraRequests.set(key,task);return task;
}
async function fetchNativeTemperature(point){
 if(!point)return;
 await Promise.all(nativeTemperatureRoots.map(async root=>{
  const meta=await nativeMeta(root),cell=nativeTemperatureCell(point,meta);if(!cell)return;
  const key=root+'/'+cell.key;if(nativeExtraTiles.has(key)||nativeExtraRequests.has(key))return;
  if(Date.now()-(nativeExtraChecks.get(key)||0)<60000)return;nativeExtraChecks.set(key,Date.now());
  const task=(async()=>{const tile=await nativeJSON(root+'/'+cell.key+'.json.gz',true,meta.generated),len=4*Math.ceil(cell.nx*cell.ny*2/3);
   if(!tile||tile.schema!==1||tile.run!==meta.run||tile.generated!==meta.generated||tile.key!==cell.key||!meta.hours.every(h=>typeof tile.frames?.[h]?.temp2==='string'&&Object.values(tile.frames[h]).every(v=>typeof v==='string'&&v.length===len)))return;
   if(nativeExtraMeta.get(root)!==meta)return;
   nativeExtraTiles.set(key,tile);while(nativeExtraTiles.size>24)nativeExtraTiles.delete(nativeExtraTiles.keys().next().value);
   if(weatherRealEnabled&&['weather','warnings'].includes(activePage))refreshPointUI();
  })().finally(()=>nativeExtraRequests.delete(key));nativeExtraRequests.set(key,task);return task;
 }));
}
let nativeMapTemperature=null,nativeMapRequest=null,nativeMapRequestedKey='',nativeMapRetry=0;
function matchingNativeMap(){
 const d=realData(),f=nativeMapTemperature;
 return d&&f&&d.model===f.meta.model&&Date.parse(d.run)===Date.parse(f.meta.run)&&mapHour===f.hour?f:null;
}
async function fetchNativeMapTemperature(){
 const d=realData();if(!d||d.nativeMap||mapSource!=='model'||mapLayer!=='temp2'||modelDataMode!=='real')return;
 if(matchingNativeMap())return;
 const key=d.model+'/'+d.run+'/'+mapHour;if(nativeMapRequestedKey===key&&(nativeMapRequest||Date.now()-nativeMapRetry<60000))return;
 nativeMapRequestedKey=key;nativeMapRetry=Date.now();const h=mapHour;
 const roots=nativeTemperatureRoots.filter(r=>r.startsWith(realModelFiles[d.model]+'-')||(d.model==='IFS'&&r==='ifs-short-temperature'));
 const task=(async()=>{const metas=await Promise.all(roots.map(nativeMeta));
  for(let i=0;i<metas.length;i++){const meta=metas[i];if(!meta||meta.model!==d.model||Date.parse(meta.run)!==Date.parse(d.run)||!meta.mapHours?.includes(h))continue;
   const p=await nativeJSON(roots[i]+'/map-'+h+'.json.gz',true,meta.generated),g=meta.grid;
   if(!p||p.run!==meta.run||p.generated!==meta.generated||p.hour!==h||typeof p.temp2!=='string')continue;
   const raw=atob(p.temp2);if(raw.length!==g.nx*g.ny*2)continue;
   const values=new Int16Array(raw.length/2);for(let n=0;n<values.length;n++)values[n]=(raw.charCodeAt(n*2)|(raw.charCodeAt(n*2+1)<<8))<<16>>16;
   if(nativeMapRequestedKey!==key)return;nativeMapTemperature={meta,hour:h,values};realModelRevision++;
   if(activePage==='map')renderMap();return;
  }
 })().finally(()=>{if(nativeMapRequestedKey===key)nativeMapRequest=null});nativeMapRequest=task;
}
function nativeMapTemperatureValue(f,lon,lat){
 if(!f)return NaN;const g=f.meta.grid,x=Math.round((lon-g.west)/g.dx),y=Math.round((lat-g.south)/g.dy);
 if(x<0||x>=g.nx||y<0||y>=g.ny)return NaN;const v=f.values[y*g.nx+x];return v===g.missing?NaN:v*g.scale;
}
const realWeatherIcon=(f,daytime=false)=>{const w=frameWeather(f,daytime);return w.icon?weather(w.icon,w.condition,w.condition+' · '+w.source,undefined,0,w):''};
// Use only concrete warning-system phases, not local risk estimates or gust thresholds.
// A merged event's peak may occur in a different hour/day tile.
function warningSymbolLevels(warnings,start,end){
 const levels={wind:0,storm:0};
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return levels;
 for(const w of warnings||[]){
  if(!['wind','storm'].includes(w.kind)||!['forecast','observed','analysis'].includes(w.state))continue;
  for(const phase of w.severityPhases||[w])if(phase.start<end&&phase.end>start&&Number.isInteger(phase.level)&&phase.level>=1&&phase.level<=5)
   levels[w.kind]=Math.max(levels[w.kind],phase.level);
 }
 return levels;
}
// Presentation-only storm severity. This is a conservative subset of the
// existing warning producer criteria: exact 1h/3h liquid rain and gust in
// directly supported convective intervals, same UTC window and independent
// families. No CAPE-only inference, no coarse 6h to short-duration scaling,
// no hail size from an index. Does not publish warnings or change thresholds.
function stormSymbolWindowModel(d,point,start,end){
 const run=Date.parse(d?.run),hours=d?.hours;if(!Number.isFinite(run)||!Array.isArray(hours)||!(end>start))return null;
 const a=(start-run)/HOUR_MS,b=(end-run)/HOUR_MS,i=hours.indexOf(a),j=hours.indexOf(b);
 if(i<0||j<=i)return null;
 const portions=[];
 for(let k=i+1;k<=j;k++){
  const h=hours[k],prior=hours[k-1],span=h-prior;if(span!==1&&span!==3)return null;
  const f={d,hour:h,time:run+h*HOUR_MS,point},before={...f,hour:prior,time:run+prior*HOUR_MS};
  const ww=frameVal(f,'ww'),cap=[frameVal(f,'mlcape'),frameVal(f,'mucape')].filter(Number.isFinite),cape=cap.length?Math.max(...cap):NaN,cin=frameVal(f,'mlcin'),convBefore=frameVal(before,'convTotal'),convAfter=frameVal(f,'convTotal');
  const conv=Number.isFinite(convBefore)&&Number.isFinite(convAfter)&&convBefore>=0&&convAfter>=convBefore?convAfter-convBefore:NaN;
  const occurrence=[95,96,99].includes(ww)||(conv>=.5&&cape>=500&&Number.isFinite(cin)&&Math.abs(cin)<=125);
  const known=Number.isFinite(ww)||[conv,cape,cin].every(Number.isFinite);
  if(!known&&!occurrence)return null;
  const t=frameVal(f,'temp2'),ground=frameVal(f,'tground'),rawBefore=frameVal(before,'rainTotal'),rawAfter=frameVal(f,'rainTotal'),exactMass=typeof nativeMassForFrame==='function'?nativeMassForFrame(f,before):null,raw=exactMass?exactMass[0]:Number.isFinite(rawBefore)&&Number.isFinite(rawAfter)&&rawBefore>=0&&rawAfter>=rawBefore?rawAfter-rawBefore:NaN;
  const phase=frameVal(f,'ptype'),solid=modelSnowFraction(f);const explicitLiquid=phase===1||[51,53,55,61,63,65,80,81,82].includes(ww)||solid===0&&[95,96,99].includes(ww);
  // If a known solid/freezing/mixed signal or ambiguous normal-liquid mass
  // exists, refuse rain severity rather than treating total LWE as rain.
  const contrary=Number.isFinite(phase)&&phase!==1||[56,57,66,67,68,69,70,71,72,73,74,75,77,83,84,85,86].includes(ww)||Number.isFinite(solid)&&solid>0;
  const clear=raw===0||Number.isFinite(raw)&&explicitLiquid&&!contrary&&diagnoseLiquidPhase(t,ground,id=>frameVal(f,id))==='rain';
  const gust=occurrence?frameVal(f,'gust'):NaN,rain=clear?raw:NaN;
  portions.push({occurrence,span,gust,rain});
 }
 if(!portions.some(p=>p.occurrence))return {level:0};
 // The producer uses the existing 1h and 3h thresholds and convective gust
 // matrix; never stretch coarse data into a one-hour extreme.
 let severity=1;
 for(const p of portions)if(p.occurrence){severity=Math.max(severity,warningLevel(p.gust,[50,70,100,120,150]));if(p.span===1)severity=Math.max(severity,warningLevel(p.rain,shortRainLimits[1]));}
 // Every contribution to a qualifying 3h sum must itself be normal liquid
 // and directly associated with the storm; a stratiform tail cannot inflate it.
 if(end-start===3*HOUR_MS&&portions.every(p=>Number.isFinite(p.rain)&&(p.occurrence||p.rain===0)))severity=Math.max(severity,warningLevel(portions.reduce((n,p)=>n+p.rain,0),shortRainLimits[3]));
 return {level:severity};
}
function stormSymbolCommonSeverity(families){
 const valid=[...families.values()].filter(x=>Number.isInteger(x?.level)&&x.level>=0&&x.level<=5),positive=valid.filter(x=>x.level>0).sort((a,b)=>b.level-a.level);
 return positive.length>=2&&positive.length>valid.length/2?{level:positive[1].level,families:positive.length,valid:valid.length}:null;
}
function forecastStormSymbolEvidence(product,point,now){
 if(!point||!product||product.end<=now)return null;
 // A separate severity estimate is only attempted for an existing explicit
 // weather-product storm signal, never used to generate broad storm outlooks.
 if(product.periods?.length){const parts=product.periods.map(p=>forecastStormSymbolEvidence(p,point,now)).filter(Boolean);if(!parts.length)return null;return parts.sort((a,b)=>b.level-a.level||a.start-b.start)[0];}
 const parts=product.localHours?.length&&product.duration>1?product.localHours.map(p=>forecastStormSymbolEvidence(p,point,now)).filter(Boolean):[];
 if(!/gewitter/.test(product.weather?.icon||'')||product.weather?.estimatedPhase)return parts.sort((a,b)=>b.level-a.level||a.start-b.start)[0]||null;
 const start=Math.max(product.start,now),end=product.end;if(!Number.isFinite(start)||!Number.isFinite(end))return null;
 const windows=[];for(let a=Math.ceil(start/(3*HOUR_MS))*3*HOUR_MS;a+3*HOUR_MS<=end;a+=3*HOUR_MS)windows.push([a,a+3*HOUR_MS]);
 for(let a=Math.ceil(start/HOUR_MS)*HOUR_MS;a+HOUR_MS<=end;a+=HOUR_MS)windows.push([a,a+HOUR_MS]);
 const matches=[...parts];
 for(const [a,b] of windows){const byFamily=new Map(),seen=new Set();for(const d of forecastCandidates(a,b,now,point)){const family=modelProvider(d.model);if(seen.has(family))continue;const result=stormSymbolWindowModel(d,point,a,b);if(!result)continue;seen.add(family);byFamily.set(family,result);}
  const common=stormSymbolCommonSeverity(byFamily);if(common)matches.push({...common,start:a,end:b});}
 return matches.sort((a,b)=>b.level-a.level||a.start-b.start)[0]||null;
}
function warningSymbolEventFraction(warnings,start,end,kind){
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return NaN;
 const ranges=[];for(const w of warnings||[]){if(w.kind!==kind||!['forecast','observed','analysis'].includes(w.state))continue;for(const phase of w.severityPhases||[w]){const a=Math.max(start,phase.start),b=Math.min(end,phase.end);if(b>a&&Number.isInteger(phase.level)&&phase.level>=1&&phase.level<=5)ranges.push([a,b]);}}
 ranges.sort((a,b)=>a[0]-b[0]);let total=0,cursor=start;for(const [a,b] of ranges){if(b<=cursor)continue;total+=b-Math.max(cursor,a);cursor=b;}return ranges.length?total/(end-start):NaN;
}
function warningDetailItems(levels){
 return [...(levels.wind?[['Windwarnung','Level '+levels.wind]]:[]),...(levels.storm?[['Gewitterwarnung','Level '+levels.storm]]:[])];
}
// Graphic evidence derived from existing validated interval products, not a
// second weather classifier. Known wet-interval support is not exact event duration.
function astronomicalSymbolDaylight(start,end,point){
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||!Array.isArray(point)||!point.every(Number.isFinite))return NaN;
 const cuts=[start,end];
 for(let t=start;t<end;){const solar=localSolarTimes(point,t),boundary=localBoundary(t,1,0);if(!solar||!Number.isFinite(boundary)||boundary<=t)return NaN;for(const x of [solar.rise,solar.set])if(x&&+x>start&&+x<end)cuts.push(+x);if(boundary>start&&boundary<end)cuts.push(boundary);t=boundary;}
 cuts.sort((a,b)=>a-b);return cuts.slice(1).reduce((s,t,i)=>s+(isNightAt((t+cuts[i])/2,point)?0:t-cuts[i]),0);
}
// A DUETT hour is observational evidence only for its actual source span.
// A rolling one-hour product is not an hourly forecast or daily total.
function observedSunshineForProduct(start,end,point,now){
 if(typeof solarData==='undefined'||typeof validSolarPacket!=='function'||typeof solarValue!=='function')return null;
 const packet=solarData?.sunshine;if(!validSolarPacket(packet,'sunshine',now))return null;
 const a=Date.parse(packet.start),b=Date.parse(packet.time);if(a<start||b>end||b>now)return null;
 const value=solarValue(packet,point);if(!Number.isFinite(value)||value<0||value>60)return null;
 const daylight=astronomicalSymbolDaylight(a,b,point);if(!Number.isFinite(daylight)||value*60000>daylight+60000)return null;
 return {start:a,end:b,minutes:value,source:'DUETT · DWD / Meteosat'};
}
function weatherSymbolEvidence(product,point,now){
 const start=product?.start,end=product?.end,duration=end-start;
 if(!Number.isFinite(duration)||duration<=0)return {};
 // A day is the disjoint set of its four real civil periods. Use hourly
 // radar/model segments if present; never double-count overlapping families.
 const rows=[];
 const collect=p=>{
  if(p.periods?.length){p.periods.forEach(collect);return;}
  if(p.localHours?.length){p.localHours.forEach(collect);return;}
  const cloud=Number.isFinite(p.cloud)?p.cloud:NaN,fog=p.weather?.icon&&!p.weather.fogRisk?/nebel|dunst/.test(p.weather.icon):null;
  if(p.segments?.length){for(const r of p.segments){
   // RW supplies the water total, not the within-hour wet duration. A complete
   // co-located hourly summary of 12 RY scans may refine only the graphic time
   // support; it must never change the RW amount or precipitation phase.
   const fraction=p.historical&&r.source==='DWD RADOLAN RW'&&r.start===p.start&&r.end===p.end&&r.amount>0?p.weather?.wetSupportFraction:NaN;
   rows.push({start:r.start,end:r.end,amount:r.amount,cloud:Number.isFinite(r.cloud)?r.cloud:cloud,fog,weight:1,wetFraction:Number.isFinite(fraction)&&fraction>0&&fraction<=1?fraction:NaN});
  }return;}
  if(p.intervals?.length){for(const r of p.intervals)rows.push({start:r.start,end:r.end,amount:r.amount,cloud:Number.isFinite(frameVal(r.frame,'cloud'))?frameVal(r.frame,'cloud'):cloud,fog,weight:finiteGraphicWeight(r.weight)});return;}
  rows.push({start:p.start,end:p.end,amount:p.rain,cloud,fog,weight:1});
 };
 collect(product);
 const valid=rows.filter(r=>Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.end>r.start&&r.start<end&&r.end>start);
 const edges=[...new Set([start,end,...valid.flatMap(r=>[Math.max(start,r.start),Math.min(end,r.end)])])].sort((a,b)=>a-b);
 let cover=0,wet=0,cloudCover=0,cloudSum=0,clear=0,clearDay=0,clearNight=0,fogCover=0,fogTime=0,dayCloudSum=0,dayCloudCover=0;
 for(let i=1;i<edges.length;i++){
  const a=edges[i-1],b=edges[i],len=b-a,active=valid.filter(r=>r.start<=a&&r.end>=b);if(!active.length)continue;
  const cw=active.filter(r=>Number.isFinite(r.cloud)&&r.cloud>=0&&r.cloud<=100),rw=active.filter(r=>Number.isFinite(r.amount)&&r.amount>=0);
  const sum=arr=>arr.reduce((s,r)=>s+r.weight,0),allWeight=sum(active),rainWeight=sum(rw),cloudWeight=sum(cw),fw=active.filter(r=>typeof r.fog==='boolean');
  if(fw.length&&Math.abs(sum(fw)-allWeight)<1e-8){fogCover+=len;fogTime+=len*sum(fw.filter(r=>r.fog))/allWeight;}
  if(rainWeight>0&&Math.abs(rainWeight-allWeight)<1e-8){cover+=len;wet+=len*rw.reduce((n,r)=>n+(r.amount>0?r.weight*(Number.isFinite(r.wetFraction)?r.wetFraction:1):0),0)/rainWeight;}
  if(cloudWeight>0&&Math.abs(cloudWeight-allWeight)<1e-8){const c=cw.reduce((s,r)=>s+r.cloud*r.weight,0)/cloudWeight;cloudCover+=len;cloudSum+=c*len;
   // This is a cloud-cover proxy, not an observed sunshine-duration value.
   // Only existing below-85% cloud category supplies meaningful openings.
   const fraction=c<85?1-c/100:0;clear+=len*fraction;
   const localDaylight=astronomicalSymbolDaylight(a,b,point);if(Number.isFinite(localDaylight)){dayCloudSum+=c*localDaylight;dayCloudCover+=localDaylight;clearDay+=localDaylight*fraction;clearNight+=(len-localDaylight)*fraction;}
  }
 }
 const day=astronomicalSymbolDaylight(start,end,point),fullCloud=cloudCover===duration;
 // Ordinary 24h summaries never inherit a night-only symbol simply because
 // the longest clear interval was at night. Polar night is a real exception.
 const dayProduct=Array.isArray(product.periods),sky=dayProduct&&day>0?(clearDay>0?'day':'none'):clearDay>0||clearNight>0?(clearDay>=clearNight?'day':'night'):'none',sunshine=observedSunshineForProduct(start,end,point,now);
 // The measured duration is a bounded lower limit for this whole product,
 // not additive to a cloud-cover proxy for the same hour. It is allowed to
 // refine the visual dominance only if existing cloud evidence opens the sky.
 const clearFraction=fullCloud?Math.max(clear/duration,sky==='day'&&sunshine?sunshine.minutes*60000/duration:0):NaN;
 return {hours:duration/3600000,amount:Number.isFinite(product.rain)?product.rain:NaN,eventFraction:cover===duration?wet/duration:NaN,cloud:fullCloud?cloudSum/duration:NaN,clearFraction,sky,...(sunshine?{sunshineObservedMin:sunshine.minutes,sunshineStart:sunshine.start,sunshineEnd:sunshine.end,sunshineSource:sunshine.source}:{}),daylightCloud:day>0&&Math.abs(dayCloudCover-day)<1000?dayCloudSum/day:NaN,fogFraction:fogCover===duration?fogTime/duration:NaN,astronomicalBody:day>0&&dayProduct?'day':Number.isFinite(day)?(day>=duration/2?'day':'night'):'none',wetCoverage:cover/duration,cloudCoverage:cloudCover/duration,durationBasis:'wet-interval-support'};
}
function finiteGraphicWeight(value){return Number.isFinite(value)&&value>0?value:1;}
function currentWeatherSymbolEvidence(live,radar,point,now,state=null){
 // The icon's sky geometry must use the chosen classification evidence,
 // not a conflicting nearby-station estimate. A CTH cloud mask is an
 // opaque/clear status, not a local percentage of visible sky.
 const cloud=state?.opaqueSky?NaN:state?.classificationCloud??live?.cloud?.value,valid=Number.isFinite(cloud)&&cloud>=0&&cloud<=100;
 if(state?.opaqueSky)return {cloud:NaN,clearFraction:0,sky:'none',astronomicalBody:point?.every(Number.isFinite)&&Number.isFinite(now)?(isNightAt(now,point)?'night':'day'):'none',eventFraction:Number.isFinite(radar?.rate)?Number(radar.rate>0):NaN};
 return {cloud:valid?cloud:NaN,clearFraction:valid?(cloud<85?1-cloud/100:0):NaN,sky:valid&&cloud<85?(isNightAt(now,point)?'night':'day'):'none',astronomicalBody:point?.every(Number.isFinite)&&Number.isFinite(now)?(isNightAt(now,point)?'night':'day'):'none',eventFraction:Number.isFinite(radar?.rate)?Number(radar.rate>0):NaN};
}

// Projection of the already assessed representative phase, not a second
// meteorological decision. Preserve the actual temporal phase ledger and
// provenance while using its representative concrete code and label in UI.
function representativeWeatherDisplay(w){
 if(w?.phase!=='mixed_interval')return w;
 const phase=w.representativePhase,tier=w.representativeIntensity??w.intensity;
 if(!['rain','snow','drizzle'].includes(phase)||!Number.isInteger(tier))return {...w,icon:'69_niederschlag_unbestimmt',condition:'Niederschlag · Art nicht sicher bestimmbar',phaseUnavailable:true};
 const display=precipitationWeather(phase,NaN,{tier,showers:false,drizzleIntensity:true});
 return {...w,icon:display.icon,condition:w.temporalPhaseChange?'Regen und Schnee im Wechsel':w.phaseWater?.rain>0&&w.phaseWater?.snow>0?'Regen und Schnee':display.condition,source:[w.source,'Repräsentative Phase nach Wasseräquivalent; Regen- und Schneesignale im Zeitraum',Number.isFinite(w.phaseWater?.unknown)&&w.phaseWater.unknown>0?'Niederschlagsphase für '+w.phaseWater.unknown.toLocaleString('de-DE',{maximumFractionDigits:2})+' mm Wasseräquivalent nicht ausreichend bestimmt':null].filter(Boolean).join(' · ')};
}
function summaryWeatherIcon(w,gust=NaN,levels={},graphic={}){
 w=representativeWeatherDisplay(w);
 const wind=levels.wind||0,storm=levels.storm||0,forecast=graphic.forecastStorm,forecastLevel=Number.isInteger(forecast?.level)&&forecast.level>=1&&forecast.level<=5?forecast.level:0;
 const knownStorm=/gewitter/.test(w?.icon||''),level=Math.max(storm,forecastLevel);
 // A confirmed warning during a forecast period may have a short convective
 // portion in an otherwise sunny day. Keep one cloud, never invent drops.
 const forecastEvent=storm>0&&Number.isFinite(graphic.stormFraction)&&graphic.stormFraction>0;
 const periodPhase=w?.phase==='mixed_interval'?w.representativePhase:w?.phase,periodKind=({rain:'rain',drizzle:'drizzle',snow:'snow',mixed:'sleet'})[periodPhase],periodTier=w?.representativeIntensity??w?.intensity;
 const symbol=knownStorm?w:forecastEvent?{...w,icon:'34_nur_gewitter',phase:'storm',condition:w?.condition||'Gewitter',...(periodKind&&Number.isInteger(periodTier)&&graphic.amount>0?{precipKind:periodKind,precipTier:periodTier}:{})}:w;
 if(!symbol?.icon&&!wind&&storm<3)return '';
 const label=[symbol?.condition||'Wetterzustand nicht verfügbar',...(wind?['Windwarnung L'+wind]:[]),...(wind&&Number.isFinite(gust)?['Böen '+Math.round(gust)+' km/h']:[]),...(storm>=3?['Gewitterwarnung L'+storm]:[]),...(forecastLevel>storm&&knownStorm?['Gewitterintensität L'+forecastLevel+' · Modellprognose, keine neue Warnung']:[])].join(' · ');
 const visual={...graphic};if(forecastLevel&&knownStorm&&Number.isFinite(forecast.start)&&Number.isFinite(forecast.end)&&Number.isFinite(graphic.hours)&&graphic.hours>0){const f=(forecast.end-forecast.start)/(graphic.hours*3600000);visual.stormFraction=Math.max(Number.isFinite(graphic.stormFraction)?graphic.stormFraction:0,Math.min(1,f));}
 return weather(symbol?.icon||(storm>=3?'34_nur_gewitter':'37_sturm_symbol'),label,label+(symbol?.source?' · '+symbol.source:''),wind,storm,{...symbol,stormLevel:level,graphic:visual});
}
async function fetchStationData(){
 if(stationRequest)return stationRequest;
 stationRequest=(async()=>{for(const url of [dataRoot+'stations.json','data/stations.json'])try{
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);let d;
  try{const res=await fetch(url,{signal:c.signal,cache:'no-cache',credentials:'omit'});if(!res.ok)continue;d=await res.json()}finally{clearTimeout(timer)}
  if(d.schema!==1||!Array.isArray(d.stations)||!d.stations.every(s=>Number.isFinite(s.lon)&&Number.isFinite(s.lat)&&typeof s.time==='string'))continue;
  if(d.radarImage?.time!==stationData?.radarImage?.time)for(const [key,entry] of radarImages)if(entry.state==='error'||entry.snapshot)radarImages.delete(key);
  stationData=d;return;
 }catch{}})();
 try{await stationRequest}finally{stationRequest=null;if(weatherRealEnabled&&activePage==='weather'){refreshLiveHero();if(homeMapsVisible())renderHomeMaps()}if(weatherRealEnabled&&activePage==='map')scheduleMap()}
}
async function fetchRealWeatherCodes(){
 for(const url of [dataRoot+'icon-weather.json','data/icon-weather.json'])try{
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);let payload;
  try{const res=await fetch(url,{signal:c.signal,cache:'no-cache',credentials:'omit'});if(!res.ok)continue;payload=await res.json()}finally{clearTimeout(timer)}
  if(payload.schema!==1||!payload.models)continue;
  let changed=false;
  for(const model of ['ICON-D2','ICON-EU']){
   const extra=payload.models[model],g=extra?.grid;if(!g||!Number.isFinite(Date.parse(extra.run))||!Number.isInteger(g.nx)||!Number.isInteger(g.ny)||g.nx<2||g.ny<2||g.nx*g.ny>500000||!extra.frames)continue;
   if(!Object.values(extra.frames).every(s=>typeof s==='string'&&s.length===4*Math.ceil(g.nx*g.ny*2/3)))continue;
   const previous=weatherCodesCache.get(model);if(previous&&Date.parse(previous.run)>Date.parse(extra.run))continue;
   weatherCodesCache.set(model,extra);changed=true;
  }
  if(changed){for(const key of realDecoded.keys())if(key.endsWith('/ww'))realDecoded.delete(key);if(weatherRealEnabled&&['weather','warnings'].includes(activePage))refreshPointUI()}
  if(changed)return;
 }catch{}
}
function realMetric(icon,label,value,unit){return metric(icon,label,displayValue(value,unit),unit)}
function warningElevation(point){if(!point)return NaN;const g=offlineTerrain();if(point[0]<g.west||point[0]>g.west+(g.width-1)*g.step||point[1]>g.north||point[1]<g.north-(g.height-1)*g.step)return NaN;return offlineHeight(...point)}
const warningColor=level=>['','#edc844','#f18b26','#e13c49','#912b8f','#450568'][level];
function periodWarningBadge(ws,compact=false){const w=ws.find(x=>x.state!=='risk'&&x.level>=2);if(!w)return '';return '<span class="'+(compact?'day-alert':'period-risk')+'" style="color:'+warningColor(w.level)+'" title="'+w.type+' · L'+w.level+'">'+(w.level>=2?ui('alert',compact?14:13):'')+(compact?'':' L'+w.level)+'</span>'}
const warningTime=(a,b)=>localTime(a,{weekday:'short',hour:'2-digit',minute:'2-digit'})+' – '+localTime(b,{weekday:'short',hour:'2-digit',minute:'2-digit'});
function warningDisplayName(w){if(w.kind==='durationrain'&&w.regionalEpisode===true&&w.minimumDurationProven===false)return 'Dauerregen-Signal';return globalThis.WeatherWarningSystem?.localHazardTitle?.(w.type,w.level,w.kind)??w.type;}
function localRiskContextOnly(w){return w.state==='risk'&&Array.isArray(w.phases)&&w.phases.length>0&&w.phases.every(p=>p.state==='risk'&&p.sources?.every(x=>x==='local-model')&&p.localSnowRiskContext?.length);}
function warningEventCards(ws,start=-Infinity,end=Infinity){
 const list=(Array.isArray(ws?.events)?ws.events:ws).filter(w=>w.start<end&&w.end>start);
 const context=list.filter(localRiskContextOnly),ordinary=list.filter(w=>!localRiskContextOnly(w));
 for(const kind of [...new Set(context.map(w=>w.kind))]){const rows=context.filter(w=>w.kind===kind);ordinary.push({kind,type:rows[0].type,state:'risk',localRiskContextWindows:rows.flatMap(w=>w.phases.filter(p=>p.start<end&&p.end>start)).sort((a,b)=>a.start-b.start)});}
 return ordinary;
}
function eventPhaseText(p,now){
 const label=p.state==='risk'?'Risiko':p.state==='observed'?'Beobachtet':p.state==='analysis'?'Analyse':p.start>=now+86400000?'Warnprognose außerhalb der 24-Stunden-Ansicht':p.start>now?'Bevorstehende Warnprognose':'Aktive Modellwarnprognose';
 return warningTime(p.start,p.end)+' · '+label+(p.state==='risk'&&p.localSnowRiskContext?.length&&p.sources?.every(x=>x==='local-model')?' (Stufe nur zum ursprünglichen Bezugszeitraum, siehe Details)':' L'+p.level);
}
function durationRainWitnessLine(w){
 if(w.kind!=='durationrain'||!Array.isArray(w.sourceWindows))return null;
 const sourceWindows=w.sourceWindows.filter(p=>p.eventSource==='regional-model');if(!sourceWindows.length)return null;
 const witnesses=sourceWindows.map(p=>p.rainSourceEvent);if(witnesses.some((q,i)=>!q||q.sourceSnapshot!==sourceWindows[i].sourceSnapshot||q.sourceGeneration!==sourceWindows[i].sourceGeneration))return null;
 const first=witnesses[0],key=q=>JSON.stringify([q.start,q.end,q.amount,q.upperBound,q.source.model,q.source.run,q.source.step,q.source.sourceProduct,q.sourceSnapshot,q.sourceGeneration]);
 if(witnesses.some(q=>key(q)!==key(first))||first.start>w.start||first.end<w.end||first.end-first.start<43200000)return null;
 const modelAmount=first.amount.toLocaleString('de-DE',{maximumFractionDigits:1}),whole=first.start===w.start&&first.end===w.end;
 // A source event can be wider than the actual qualified warning intervals.
 // State it explicitly as model precipitation, not an extension of warning.
 return 'Modelliertes Regenereignis '+warningTime(first.start,first.end)+': '+(first.upperBound?'mögliche Obergrenze des Flüssiganteils ':'etwa ')+modelAmount+' l/m².'+(whole?'':' Warn-/Risikophase gilt nur im oben angegebenen Zeitraum.');
}

function eventQuantityLine(w){
 const duration=durationRainWitnessLine(w);if(duration)return duration;
 if(w.kind==='wind'&&Array.isArray(w.sourceWindows)){
  const regional=w.sourceWindows.filter(x=>x.eventSource==='regional-model'),first=regional[0];
  if(first&&/^[a-f0-9]{40}$/.test(first.sourceSnapshot||'')&&regional.every(x=>x.sourceSnapshot===first.sourceSnapshot&&x.sourceCell===first.sourceCell)){
   const rows=regional.map(x=>{const q=(x.quantities||[]).find(q=>q.complete===true&&q.unit==='km/h'&&q.start===x.start&&q.end===x.end&&Array.isArray(q.range)&&q.range.every(Number.isFinite));return {start:x.start,end:x.end,state:x.state,maximum:q?Math.max(...q.range):NaN};});
   const line=globalThis.WeatherWarningSystem?.regionalWindEventSummary?.(rows,w.start,w.end);if(line)return line;
  }
 }
 const validRange=r=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)&&r[1]>=r[0],snowRange=r=>validRange(r)&&r[0]>=0;
 const format=(n,unit)=>n.toLocaleString('de-DE',{maximumFractionDigits:unit==='km/h'||unit==='m'||unit==='°C'?0:2});
 const range=(r,unit)=>format(r[0],unit)===format(r[1],unit)?format(r[0],unit):format(r[0],unit)+' bis '+format(r[1],unit);
 const evidence=w.snowTotalEvidence;
 if(w.type==='Schneefall'||w.kind==='snow'){
  // Require exact complete source-backed duration. A peak-basis rolling
  // threshold or a single day card cannot yield the full-event amount.
  const complete=snowRange(w.snowTotalRange)&&evidence?.start===w.start&&evidence?.end===w.end&&evidence.complete===true;
  if(complete){const r=w.snowTotalRange,f=n=>n.toLocaleString('de-DE',{maximumFractionDigits:1}),sources=[...new Set((Array.isArray(evidence.witnesses)?evidence.witnesses:[]).map(q=>q?.model).filter(q=>['IFS','ICON-D2','ICON-EU','GFS','AIFS'].includes(q)))],scope=sources.length===1?' ('+sources[0]+'; nur ein vollständiger Modelllauf)':sources.length>1?' (vollständige Modellläufe: '+sources.join(', ')+')':'';return 'Modellbasierte Neuschneeabschätzung für den gesamten Ereigniszeitraum'+scope+': '+(r[0]===r[1]?'etwa '+f(r[0]):f(r[0])+' bis '+f(r[1]))+' cm.';}
  const bound=w.snowTemporalBoundRange,proof=w.snowTemporalBoundEvidence;
  if(snowRange(bound)&&proof?.start===w.start&&proof?.end===w.end&&Array.isArray(proof.witnesses)&&proof.witnesses.length&&proof.witnesses.every(x=>x.start===w.start&&x.end===w.end&&x.estimated===true&&snowRange(x.range))){const sources=[...new Set(proof.witnesses.map(q=>q?.model).filter(q=>['IFS','ICON-D2','ICON-EU','GFS','AIFS'].includes(q)))],scope=sources.length===1?' ('+sources[0]+'; kein vollständiger Stundenverlauf)':sources.length>1?' (begrenzte Modellläufe: '+sources.join(', ')+')':'';return 'Modellbasierte Mengenabschätzung für den gesamten Zeitraum'+scope+': '+(bound[1]>0&&bound[1]<.1?'unter 0,1':range([Math.floor(bound[0]),Math.ceil(bound[1])]))+' cm Neuschnee. Randzeitfenster und Modellrundung begrenzen die Genauigkeit.';}
  const remaining=w.snowRemainingRange,re=w.snowRemainingEvidence;
  if(Array.isArray(re?.conflicts)&&re.conflicts.length&&re.conflicts.every(c=>Number.isFinite(c.amountCM)&&c.start>=re.start&&c.end<=re.end&&c.end>c.start&&Number.isFinite(c.pointUpperCM)&&c.amountCM-.05>c.pointUpperCM)){
   const f=n=>n.toLocaleString('de-DE',{maximumFractionDigits:1});
   return 'Warnbasis: '+re.conflicts.map(c=>c.model+' '+f(c.amountCM)+' cm Neuschnee ('+warningTime(c.start,c.end)+')').join('; ')+'. Der stundengenaue Warnwert ist höher als die gröber aufgelöste Ortsabschätzung. Keine belastbare Gesamtereignismenge; die Werte werden nicht addiert.';
  }
  if(snowRange(remaining)&&re?.start>w.start&&re.end===w.end&&Array.isArray(re.witnesses)&&re.witnesses.length&&re.witnesses.every(x=>x.start===re.start&&x.end===re.end&&x.estimated===true)){
   const f=n=>n.toLocaleString('de-DE',{maximumFractionDigits:1}),bounded=re.estimate==='zeitlich begrenzte Modellintervalle',lo=bounded?Math.floor(remaining[0]*10)/10:remaining[0],hi=bounded?Math.ceil(remaining[1]*10)/10:remaining[1],v=lo===hi?'etwa '+f(lo):f(lo)+' bis '+f(hi),sources=[...new Set(re.witnesses.map(x=>x.model))];
   return 'Neuschnee für den verbleibenden Prognosezeitraum '+warningTime(re.start,re.end)+': '+v+' cm (Ortsmodellabschätzung: '+sources.join(', ')+'). Warnbasis und weitere Modellwerte beziehen sich auf eigene Teilzeitfenster (siehe Details). Bereits vergangener Neuschnee nicht zuverlässig in cm analysiert; keine Gesamtereignismenge.';
  }
  // A single stored model witness is usable for its *exact* concrete
  // warning phase. It is not a sum of rounded dayparts and never extends
  // the measured quantity to adjoining risk-only time.
  const phaseWitnesses=[];
  for(const window of Array.isArray(w.sourceWindows)?w.sourceWindows:[]){
   const b=window.snowSourceBasis,bs=b?.start*1000,be=b?.end*1000,src=b?.source;
   if(window.eventSource!=='regional-model'||window.state!=='forecast'||!src||!Number.isFinite(b?.amount)||b.amount<0||!Number.isFinite(b.hours)||b.hours<=0||be-bs!==b.hours*3600000||b.eventStart!==b.start||b.eventEnd!==b.end||window.start!==bs||window.end!==be||!Array.isArray(window.sourceModels)||!window.sourceModels.some(m=>m.model===src.model&&m.sourceProduct===src.sourceProduct&&m.run===src.run&&Math.abs(m.step-src.step)<1e-8))continue;
   const phases=(w.warningPhases||[]).filter(p=>p.start<be&&p.end>bs);let cursor=bs;
   if(!phases.length||!phases.every(p=>{const a=Math.max(bs,p.start),z=Math.min(be,p.end);if(a!==cursor||z<=a||p.level!==b.level)return false;cursor=z;return true;})||cursor!==be)continue;
   if(!phaseWitnesses.some(v=>v.start===bs&&v.end===be&&v.amount===b.amount))phaseWitnesses.push({start:bs,end:be,amount:b.amount});
  }
  if(phaseWitnesses.length===1){const q=phaseWitnesses[0],value=q.amount.toLocaleString('de-DE',{maximumFractionDigits:1});return 'Etwa '+value+' cm Neuschnee für die konkrete Warnphase '+warningTime(q.start,q.end)+'.'+(q.start===w.start&&q.end===w.end?'':' Weitere Zeitfenster sind noch unsicher.');}
  const observed=w.sourceWindows?.some(p=>p.observedSnowBasis)?observedSnowBasisLine(w):'';if(observed)return observed;
  return 'Neuschneemenge für den gesamten Zeitraum noch nicht belastbar. Belegte Teilmengen und Warnbasis stehen in den Details.';
 }
 // Structured quantitative evidence must specify scope and measure. In the
 // absence of the new source ledger preserve individual original quantities,
 // with their original phase. Never silently add overlapping source values.
 const q=[...(Array.isArray(w.quantities)?w.quantities:[]),...w.sourceWindows.flatMap(p=>Array.isArray(p.quantities)?p.quantities:[])];
 if(Array.isArray(q)){
  const seen=new Set(),items=q.filter(v=>v?.complete===true&&Number.isFinite(v.start)&&Number.isFinite(v.end)&&v.start>=w.start&&v.end<=w.end&&v.end>v.start&&typeof v.label==='string'&&typeof v.unit==='string'&&validRange(v.range)).filter(v=>{const key=JSON.stringify([v.label,v.unit,v.start,v.end,v.range,v.source?.model,v.source?.run]);if(seen.has(key))return false;seen.add(key);return true;});
  if(items.length)return items.map(v=>v.label+': '+range(v.range,v.unit)+' '+v.unit+(v.start===w.start&&v.end===w.end?' im gesamten Ereigniszeitraum':' ('+warningTime(v.start,v.end)+')')+(v.state==='risk'?' (Risiko)':'')).join('; ')+'.';
 }
 return null;
}
// A rolling observed threshold is not the snowfall amount of a five-minute
// active warning phase or the complete event. Render it with its own time.
function observedSnowBasisLine(w){
 const windows=Array.isArray(w?.sourceWindows)?w.sourceWindows:[w];
 const observed=windows.map(x=>x?.observedSnowBasis).filter(b=>b&&Array.isArray(b.range)&&b.range.length===2&&b.range.every(Number.isFinite)&&b.range[0]>0&&b.range[1]>=b.range[0]&&Number.isFinite(b.start)&&Number.isFinite(b.end)&&b.end>b.start&&b.end-b.start===b.hours*HOUR_MS&&Array.isArray(b.observations)&&b.observations.length);
 if(!observed.length)return '';
 const b=observed.sort((a,b)=>b.level-a.level||b.end-a.end)[0],f=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2}),lo=Math.floor(b.range[0]*100)/100,hi=Math.ceil(b.range[1]*100)/100;
 return 'Warnbasis: '+(b.complete?(lo===hi?f(lo):f(lo)+' bis '+f(hi)):'mindestens '+f(lo))+' cm Neuschnee abgeschätzt ('+warningTime(b.start,b.end)+'). '+(b.complete?'Beobachtungsanalyse für diesen Bezugszeitraum, keine vollständige Ereignismenge.':'Belegte Beobachtungsabschnitte; keine vollständige Ereignismenge.');
}
// Preserve the exact source estimates and independently bounded complete
// event estimates as different evidence classes. A well-supported range must
// not discard a second family just because its native time step is coarser.
// This affects presentation only, never the warning level or interval.
function compactSnowEventQuantity(w){
 if(w?.kind!=='snow'||!(w.end>w.start))return null;
 const finiteRange=r=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)&&r[0]>=0&&r[1]>=r[0];
 const full=x=>x?.start===w.start&&x?.end===w.end&&x.estimated===true&&typeof x.family==='string'&&x.family.length>0&&typeof x.model==='string';
 const close=(a,b)=>Math.abs(a-b)<1e-8;
 const validExact=w.snowTotalEvidence?.complete===true&&w.snowTotalEvidence.start===w.start&&w.snowTotalEvidence.end===w.end&&finiteRange(w.snowTotalRange);
 const exact=validExact?w.snowTotalEvidence.witnesses:[];
 if(!Array.isArray(exact)||!exact.every(x=>full(x)&&Number.isFinite(x.amountCM)&&x.amountCM>=0)||validExact&&(!exact.length||!close(Math.min(...exact.map(x=>x.amountCM)),w.snowTotalRange[0])||!close(Math.max(...exact.map(x=>x.amountCM)),w.snowTotalRange[1])))return null;
 const b=w.snowTemporalBoundEvidence,validBound=b?.start===w.start&&b?.end===w.end&&finiteRange(w.snowTemporalBoundRange);
 const bounds=validBound?b.witnesses:[];
 if(!Array.isArray(bounds)||!bounds.every(x=>full(x)&&finiteRange(x.range))||validBound&&(!bounds.length||!close(Math.min(...bounds.map(x=>x.range[0])),w.snowTemporalBoundRange[0])||!close(Math.max(...bounds.map(x=>x.range[1])),w.snowTemporalBoundRange[1])))return null;
 // A related model or an invalid/incomplete alternate cannot widen the range.
 const families=[...exact,...bounds].map(x=>x.family);if(!families.length||new Set(families).size!==families.length)return null;
 const values=[...exact.flatMap(x=>[x.amountCM,x.amountCM]),...bounds.flatMap(x=>x.range)],lo=Math.min(...values),hi=Math.max(...values);if(!(hi>0))return null;
 const n=x=>x.toLocaleString('de-DE',{maximumFractionDigits:1}),number=(a,z)=>a===z?'etwa '+n(z):Math.floor(a)===Math.ceil(z)?'etwa '+n(z):Math.floor(a)+' bis '+Math.ceil(z);
 const amount=hi<.1?'unter 0,1':number(lo,hi),single=exact.length===1&&!bounds.length;
 const line=(w.state==='risk'?'Im gesamten Ereigniszeitraum sind '+amount+' cm Neuschnee möglich.':'Für das gesamte Ereignis werden '+amount+' cm Neuschnee prognostiziert.')+(single?' Nur ein vollständiger Modelllauf.':bounds.length?' Modellspanne mit zeitlich gröberer Abschätzung.':' Spanne vollständiger Modellläufe.');
 const detail=eventQuantityLine(w)+(exact.length&&bounds.length?' Ergänzende unabhängige Modellabschätzungen: '+bounds.map(x=>x.model+' '+x.range.map(v=>v.toLocaleString('de-DE',{maximumFractionDigits:2})).join(' bis ')+' cm').join('; ')+'. Die Spanne umfasst die zeitlichen Randintervalle, keine kalibrierte Wahrscheinlichkeit.':'');
 return {line,detail};
}
function warningLine(w){
 if(Array.isArray(w?.localRiskContextWindows)){
  const rows=w.localRiskContextWindows,windows=[...new Map(rows.flatMap(p=>p.localSnowRiskContext||[]).map(b=>[JSON.stringify(b),b])).values()];
  return '<div class="warning-window-row"><b>'+liveEscape('Weitere unsichere Zeitfenster: '+w.type)+'</b><p>Örtliche Modellhinweise, keine zusätzlichen konkreten Warnungen und keine durchgehende Ereignisdauer.</p><ul class="warning-phases">'+rows.map(p=>'<li>'+liveEscape(warningTime(p.start,p.end))+'</li>').join('')+'</ul><p class="small muted">Nicht amtliche Wetterwarnung von WetterNah</p><details class="hourly-info"><summary>Quellen und Details</summary>'+windows.map(b=>'<p>'+liveEscape('Ursprünglicher Modell-Bezugszeitraum '+warningTime(b.start,b.end)+' · Risiko L'+b.level+(Number.isFinite(b.value)?' · '+Math.round(b.value)+' '+b.unit:'')+'; keine eigene Stufenzuordnung des gekürzten Zeitfensters.')+'</p>').join('')+'</details></div>';
 }

 if(!Array.isArray(w?.phases)||!w.phases.length||!Array.isArray(w.sourceWindows))return legacyWarningLine(w);
 const now=Date.now(),phases=w.phases.filter(p=>Number.isFinite(p.start)&&Number.isFinite(p.end)&&p.end>p.start&&p.start>=w.start&&p.end<=w.end&&Number.isInteger(p.level)&&p.level>=1&&p.level<=5&&['risk','analysis','forecast','observed'].includes(p.state));
 if(phases.length!==w.phases.length)return legacyWarningLine(w);
 const warned=phases.filter(p=>p.state!=='risk'),risk=phases.filter(p=>p.state==='risk'),maxWarn=Math.max(0,...warned.map(p=>p.level)),maxRisk=Math.max(0,...risk.map(p=>p.level)),level=maxWarn||maxRisk,variable=phases.length>1&&(new Set(phases.map(p=>p.state+'/'+p.level))).size>1;
 const incompleteRain=w.kind==='durationrain'&&w.sourceWindows.every(p=>p.regionalEpisode===true&&p.minimumDurationProven===false);
 const baseName=incompleteRain?'Dauerregen-Signal':warningDisplayName({...w,level});const title=incompleteRain?baseName:variable?w.type:baseName;
 const hasForecast=warned.some(p=>p.state==='forecast'),hasObserved=warned.some(p=>p.state==='observed'&&p.start<=now&&now<p.end);
 const stationFrost=w.kind==='frost'&&w.sourceWindows.every(p=>p.state==='analysis'&&p.models?.includes('DWD SYNOP')&&/^DWD SYNOP · Stationsnahe Schätzung/.test(p.note||''));
 const stationFog=['fog','fogpotential','freezingfog'].includes(w.kind)&&w.sourceWindows.every(p=>p.state==='risk'&&p.models?.includes('DWD SYNOP')&&p.start<=now);
 const radarPhaseOnly=w.sourceWindows.every(p=>phaseRadarAnalysisLabel(p));
 const currentForecast=warned.some(p=>p.state==='forecast'&&p.start<=now&&now<p.end),nearForecast=warned.some(p=>p.state==='forecast'&&p.start>now&&p.start<now+86400000);
 const baseState=hasForecast?(currentForecast?'Aktive Modellwarnprognose':nearForecast?'Bevorstehende Warnprognose':'Warnprognose außerhalb der 24-Stunden-Ansicht'):hasObserved?'Aktuell beobachtet':warned.length?(radarPhaseOnly?'Aktuelle radarbasierte Niederschlagsanalyse':stationFrost?'Aktuelle stationsnahe Schätzung':'Aktuelle Modellanalyse'):stationFog?'Beobachtungsbasierter Risikohinweis':'Prognostiziertes Risiko';
 const state=warned.length&&risk.length?baseState+' und Risikophase':baseState;
 const header=title+' · '+(variable?'bis L'+level:'L'+level+' '+warningNames[level]);
 const compactSnow=(w.localSnowDisplay?localSnowDisplayQuantity(w):null)||compactSnowEventQuantity(w),quantity=compactSnow?.line||eventQuantityLine(w);
 const radarEvidence=[...new Set(w.sourceWindows.map(localPhaseRadarLine).filter(Boolean))].map(line=>'<p class="warning-quantitative">'+liveEscape(line)+'</p>').join('');
 const observedBasis=w.sourceWindows.some(p=>p.observedSnowBasis)?observedSnowBasisLine(w):'';
 const main=(quantity?'<p class="warning-quantitative">'+liveEscape(quantity)+'</p>':'')+(observedBasis&&observedBasis!==quantity?'<p class="warning-quantitative">'+liveEscape(observedBasis)+'</p>':'')+radarEvidence;
 // A mixed episode never implies its peak level is valid for the whole span.
 const phaseSummary=variable||warned.length&&risk.length?'<ul class="warning-phases">'+phases.map(p=>'<li>'+liveEscape(eventPhaseText(p,now))+'</li>').join('')+'</ul>':'';
 // All source text stays tied to the exact original validity, even if a
 // rolling qualifying threshold occurred outside the displayed subphase.
 const details=(compactSnow?.detail?'<p>'+liveEscape(compactSnow.detail)+'</p>':'')+w.sourceWindows.map(p=>{
  const pRange=Array.isArray(p.range)&&p.range.length===2&&p.range.every(Number.isFinite)?' · Neuschnee '+snowfallText(p.range):'';
  const v=Number.isFinite(p.value)?' · '+displayValue(p.value,p.unit)+' '+p.unit:'';
  const regional=p.models?.includes('Regionale Warnanalyse'),basis=p.snowSourceBasis;
  const peak=regional?(Number.isFinite(basis?.start)&&Number.isFinite(basis?.end)&&basis.end>basis.start?' · Nachgewiesener Schwellenbezugszeitraum '+warningTime(basis.start*1000,basis.end*1000):''):Number.isFinite(p.peakStart)&&Number.isFinite(p.peakEnd)&&p.peakEnd>p.peakStart&&['Starkregen','Dauerregen'].includes(p.type)?' · Schwellenbezugszeitraum '+warningTime(p.peakStart,p.peakEnd):'';
  return '<p>'+liveEscape(warningTime(p.start,p.end)+' · L'+p.level+' · '+(p.state==='risk'?'Risiko':'Warn-/Analysephase')+pRange+v+peak+(p.note?' · '+p.note:'')+(p.models?.length?' · '+p.models.join(' / '):''))+'</p>';
 }).join('')+w.sourceWindows.flatMap(p=>Array.isArray(p.stormComponents)?p.stormComponents:[]).filter(c=>c?.note).map(c=>'<p>'+liveEscape(c.label+': '+(Number.isFinite(c.value)?displayValue(c.value,c.unit)+' '+c.unit+' · ':'')+c.note)+'</p>').join('');
 // For an already justified hazard whose structured event metric is not
 // yet available, do not hide its original quantitative warning description.
 // Label the individual time windows explicitly rather than calling it a total.
 const fallbackMain=!quantity?w.sourceWindows.filter(p=>p.note&&p.models?.includes('Regionale Warnanalyse')||Number.isFinite(p.value)).map(p=>{
  const value=Number.isFinite(p.value)?displayValue(p.value,p.unit)+' '+p.unit:'';
  const source=p.models?.includes('Regionale Warnanalyse')||['fog','fogpotential','freezingfog'].includes(w.kind)&&p.models?.includes('DWD SYNOP')?p.note:'';
  return '<p class="warning-quantitative">'+liveEscape(warningTime(p.start,p.end)+' · '+(p.state==='risk'?'Risiko':'Warn-/Analysephase')+': '+[value,source].filter(Boolean).join(' · '))+'</p>';
 }).join(''):'';
 return '<div class="warning-window-row"><b style="color:'+warningColor(level)+'">'+(level>=2?ui('alert',16):'')+' '+liveEscape(header)+'</b><p>'+liveEscape(warningTime(w.start,w.end)+' · '+state)+'</p>'+phaseSummary+main+fallbackMain+'<p class="small muted">Nicht amtliche Wetterwarnung von WetterNah</p>'+(details?'<details class="hourly-info"><summary>Quellen und Details</summary>'+details+'</details>':'')+'</div>';
}
function legacyWarningLine(w){
 const observed=w.state==='observed',fog=['Nebel','Gefrierender Nebel','Nebelpotenzial'].includes(w.type),stationFog=fog&&w.models.includes('DWD SYNOP');
 const future=Number.isFinite(w.start)&&w.start>Date.now();
 const state=observed?'Aktuell beobachtet':w.state==='analysis'?(phaseRadarAnalysisLabel(w)||(w.type==='Luftfrost'&&w.models.includes('DWD SYNOP')&&/^DWD SYNOP · Stationsnahe Schätzung/.test(w.note||'')?'Aktuelle stationsnahe Schätzung':'Aktuelle Modellanalyse')):w.state==='risk'?(future?'Prognostiziertes Risiko':stationFog?'Beobachtungsbasierter Risikohinweis':'Modelliertes Risiko'):(w.start>=Date.now()+86400000?'Warnprognose außerhalb der 24-Stunden-Ansicht':future?'Bevorstehende Warnprognose':'Aktive Warnprognose');
 const regional=Object.hasOwn(w,'kind')&&w.models.includes('Regionale Warnanalyse')&&Boolean(w.note);
 const windows=snowWarningPartialWindows(w);
 const snowWindow=windows.reduce((best,e)=>!best||e.range[0]>best.range[0]||e.range[0]===best.range[0]&&e.range[1]>best.range[1]?e:best,null);
 const snowWindowText=e=>'Möglicher Neuschnee: '+snowfallText(e.range)+' ('+warningTime(e.start,e.end)+')';
 const value=regional?'':fog?(Number.isFinite(w.value)?(stationFog?'Sicht an Messstation: ':'Modell-Sichtweite: ')+displayValue(w.value,w.unit)+' '+w.unit:'Keine gesicherte Sichtweite'):
  w.type==='Schneefall'&&w.range?'Möglicher Neuschnee: '+snowfallText(w.range):
  w.type==='Schneefall'&&snowWindow?snowWindowText(snowWindow)+' · Gesamtsumme unklar':
  w.type==='Schneefall'?(w.observedSnowBasis&&observedSnowBasisLine(w)||'Neuschneemenge unklar'):
  Number.isFinite(w.value)?displayValue(w.value,w.unit)+' '+w.unit+(['Starkregen','Dauerregen'].includes(w.type)?' / '+w.period+' h · '+warningTime(w.peakStart,w.peakEnd):''):
  observed?'Beobachtung':w.note?'':'Begleiterscheinungen nicht vollständig bewertbar';
 const cause=!regional&&!fog&&w.note&&['Glättepotenzial','Glättegefahr'].includes(w.type)?w.note.split(/ · |;|\. /)[0]:'';
 const radarEvidence=localPhaseRadarLine(w);
 const detail=[w.models.join(' / '),regional?'':w.note,...windows.map(e=>snowWindowText(e)+' · Modellbasis '+e.basis.split('|').join(' / '))].filter(Boolean).map(x=>'<p>'+liveEscape(x)+'</p>').join('');
 return '<div class="warning-window-row"><b style="color:'+warningColor(w.level)+'">'+(w.level>=2?ui('alert',16):'')+' '+warningDisplayName(w)+' · L'+w.level+' '+warningNames[w.level]+'</b><p>'+warningTime(w.start,w.end)+' · '+state+'</p>'+(regional?'<p class="warning-quantitative">'+liveEscape(w.note)+'</p>':'')+(value?'<p>'+value+'</p>':'')+(cause?'<p>'+liveEscape(cause)+'</p>':'')+(radarEvidence?'<p class="warning-quantitative">'+liveEscape(radarEvidence)+'</p>':'')+(w.exceptionalCandidate?'<p>Level 5 erst nach zusätzlicher Bestätigung.</p>':'')+(detail?'<details class="hourly-info"><summary>Quellen und Details</summary>'+detail+'</details>':'')+'</div>';
}
function homeWarnings(ws){
 ws=warningEventCards(ws).filter(w=>w.state!=='risk');if(!ws.length)return '';
 const now=Date.now(),w=ws[0],phases=Array.isArray(w.warningPhases)?w.warningPhases:[],current=phases.find(p=>p.start<=now&&now<p.end),active=ws.filter(x=>x.state==='observed'&&x.start<=now&&now<x.end||x.warningPhases?.some(p=>p.state==='observed'&&p.start<=now&&now<p.end)).map(x=>x.type);
 const variable=phases.length>1&&new Set(phases.map(p=>p.level)).size>1,peak=w.level,level=current?.level??peak;
 const risks=[...new Set(ws.filter(x=>x.start<=now+6*HOUR_MS&&x.end>=now).map(x=>x.type))].slice(0,4);
 const overview=risks.length?' · '+risks.join(' · '):'',levelText=current&&level!==peak?(current.state==='observed'?'Aktuell beobachtet L':current.state==='analysis'?'Aktuelle Analyse L':'Aktuelle Warnprognose L')+level+' · Ereignis bis L'+peak:variable?'bis L'+peak:'L'+peak+' '+warningNames[peak];
 return '<button class="warning" id="go-local-warning" type="button">'+(level>=2?ui('alert',25):'')+'<div><b>'+liveEscape(variable?w.type:warningDisplayName({...w,level}))+' · '+levelText+'</b><div class="warning-window">'+warningTime(w.start,w.end)+(w.riskPhases?.length?' · Warn-/Risikophasen siehe Details':'')+'</div><p>'+(active.length?'Aktuell beobachtet: '+[...new Set(active)].join(' · ')+' · ':'')+'Nicht amtliche Wetterwarnung von WetterNah · '+ws.length+' Ereignisse'+overview+'</p></div>'+ui('chevron',18)+'</button>';
}
// Group the overview by meteorological hazard, not by event object identity.
// This is an overview only: independent events remain separate in the ledger
// and their exact, sometimes disjoint, warning/risk phases remain inspectable.
function homeRiskDayGroups(ws,start,end,riskEnd){
 const groups=new Map(),rank={observed:0,forecast:1,analysis:2,risk:3};
 const valid=p=>validWarningPhase(p)&&Object.hasOwn(rank,p.state);
 const riskEligible=(w,p)=>p.state!=='risk'||p.start<riskEnd&&start<riskEnd||localWarningKind(w)==='snow'&&(w.snowEvidence===true||w.sourceWindows?.some(x=>x.snowEvidence===true&&x.start<p.end&&x.end>p.start));
 for(const w of localWarningEvents(ws)||[]){
  if(typeof w?.type!=='string')continue;
  const ledger=Array.isArray(w.phases),phases=ledger?w.phases:Array.isArray(w.riskIntervals)&&w.state==='risk'?w.riskIntervals.map(p=>({...p,state:'risk'})):[w];
  const eligible=phases.filter(p=>valid(p)&&p.end>start&&p.start<end&&riskEligible(w,p));
  if(!eligible.length)continue;
  const kind=localWarningKind(w)||w.type,contextOnly=localRiskContextOnly(w),key=kind;
  if(!groups.has(key))groups.set(key,{kind,type:w.type,events:[],level:0,riskLevel:0,state:'risk',contextOnly:true,hasRisk:false,hasWarning:false,warningStates:new Set()});
  const g=groups.get(key),levels=eligible.filter(p=>p.state!=='risk'),risks=eligible.filter(p=>p.state==='risk');
  g.events.push({event:w,phases,eligible,contextOnly,ledger});
  g.contextOnly&&=contextOnly;g.hasRisk||=risks.length>0;g.hasWarning||=levels.length>0;for(const p of levels)g.warningStates.add(p.state);
  if(levels.length){const peak=levels.reduce((a,b)=>a.level>b.level||a.level===b.level&&rank[a.state]<=rank[b.state]?a:b);if(peak.level>g.level||peak.level===g.level&&rank[peak.state]<rank[g.state]){g.level=peak.level;g.state=peak.state;g.type=w.type;g.representative=w;}}
  if(!contextOnly&&risks.length){const max=Math.max(...risks.map(p=>p.level));if(max>g.riskLevel){g.riskLevel=max;if(!g.hasWarning){g.type=w.type;g.representative=w;}}}
 }
 for(const g of groups.values()){
  if(!g.hasWarning)g.level=g.riskLevel;
  g.events.sort((a,b)=>Math.min(...a.eligible.map(p=>p.start))-Math.min(...b.eligible.map(p=>p.start)));
 }
 return [...groups.values()].sort((a,b)=>rank[a.state]-rank[b.state]||b.level-a.level||a.type.localeCompare(b.type));
}
function homeRiskGroupHTML(g,now){
 const labels={observed:'Beobachtet',analysis:'Analyse',forecast:'Warnprognose',risk:'Potenzial'};
 const heading=g.contextOnly?g.type:warningDisplayName({...g.representative,...g}),level=g.contextOnly?'':' <span class="home-risk-level" style="color:'+warningColor(g.level)+'">'+(g.events.length>1?'bis ':'')+'L'+g.level+'</span>';
 const warningStates=['observed','analysis','forecast'].filter(s=>g.warningStates.has(s)).map(s=>labels[s]).join(' / ');
 const state=g.contextOnly?'Weitere unsichere Zeitfenster':g.hasWarning?warningStates+(g.hasRisk?' und Risiko'+(g.riskLevel&&g.riskLevel!==g.level?' bis L'+g.riskLevel:''):''):labels[g.state];
 const groups=g.events.map(({event,phases,contextOnly,ledger})=>{
  // In the legacy fallback, do not claim a continuous interval for disjoint
  // riskIntervals. Every original interval is listed, including real gaps.
  const full=ledger&&phases.length>1&&Number.isFinite(event.start)&&Number.isFinite(event.end)&&event.end>event.start?'<b>'+liveEscape(warningTime(event.start,event.end))+'</b>':'';
  const valid=phases.filter(p=>validWarningPhase(p)&&Object.hasOwn(labels,p.state));
  const rows=valid.map(p=>'<li>'+liveEscape(contextOnly?warningTime(p.start,p.end)+' · Unsicheres Zeitfenster':eventPhaseText(p,now))+'</li>').join('');
  return '<li>'+full+(rows?'<ul class="warning-phases">'+rows+'</ul>':'')+'</li>';
 }).join('');
 return '<li><details class="hourly-info"><summary>'+liveEscape(heading)+level+' <small>'+liveEscape(state)+(g.events.length>1?' · '+g.events.length+' Zeitfenster':'')+'</small></summary><ul class="warning-phases">'+groups+'</ul><small>Gesamte Ereigniszeiträume; Zwischenzeiten ohne Hinweis sind nicht als Warnung eingestuft. Mengen siehe Warnungsdetails.</small></details></li>';
}
function renderHomeRiskOutlook(days,ws,now){
 const node=el('home-risk-outlook');if(!node)return;
 const riskEnd=now+48*HOUR_MS;
 const rows=days.slice(0,3).map((d,i)=>{
  const start=Math.max(now,d.start),end=d.end,events=homeRiskDayGroups(ws,start,end,riskEnd);
  return '<li class="home-risk-day"><b>'+liveEscape(i===0?'Heute':localTime(d.start,{weekday:'short',day:'2-digit',month:'2-digit'}))+'</b>'+
   (events.length?'<ul class="home-risk-events">'+events.map(w=>homeRiskGroupHTML(w,now)).join('')+'</ul>':
    '<span class="small muted">'+(start>=riskEnd?'Noch keine Risikobewertung':'Keine Hinweise aus verfügbaren Daten')+'</span>')+
   (end>riskEnd&&start<riskEnd?'<small class="muted">Nur teilweise abgedeckt</small>':'')+'</li>';
 });
 node.innerHTML='<div class="section-head"><div><h2 id="home-risk-title">Wetterrisiken am Ort</h2><p>Heute und die nächsten zwei Tage</p></div></div>'+
  (rows.length?'<ul class="home-risk-days">'+rows.join('')+'</ul>':'<p class="small muted">Noch keine Risikodaten verfügbar.</p>')+
  '<p class="small muted">Stufe = Stärke, nicht Wahrscheinlichkeit. Keine Entwarnung bei Datenlücken.</p><button class="btn" type="button" data-home-risk-open>Alle Warnhinweise ›</button>';
 node.querySelector('[data-home-risk-open]').onclick=()=>setPage('warnings');
}
function renderLocalWarnings(days=null,ws=null){refreshObservations();const point=homeLocationPoint(location),now=Date.now(),elevation=warningElevation(point);days??=forecastCalendarDays(point,now);ws??=localWarnings(days,now,elevation,point);const node=el('local-warning-list');node.innerHTML='<h2>Ortsbezogene Warnhinweise</h2><p></p><div class="window-list">'+(warningEventCards(ws).length?warningEventCards(ws).map(warningLine).join(''):'<p>Keine Gefahr erkannt. Keine Entwarnung.</p>')+'</div><details class="hourly-info"><summary>Datengrundlage und Hinweise</summary><p class="small muted">'+(Number.isFinite(elevation)?'Grobe Geländehöhe: '+Math.round(elevation)+' m · Höhenstufe vorläufig.':'Geländehöhe unbekannt · niedrigere Windschwellen vorläufig.')+'</p><p class="small muted">Basisstufen: Frost, Hitze, Wind, Nebel, Stark-/Dauerregen, Gewitter- und Glättepotenzial sowie gefrierende Niederschläge. Veraltete Modellläufe werden nicht als aktive Warnung gewertet. Neuschnee, Eisansatz, Hagelgröße, Tornado, Verwehungen, Tauwetter, Hochwasser und Impact-Modifikatoren werden ohne validierte Eingangsdaten nicht automatisch eingestuft. Fehlende Werte bedeuten nicht Gefahrfreiheit.</p></details>';node.querySelector('p').textContent=location.name+' · Nicht amtliche Wetterwarnungen von WetterNah';}
// Present precipitation detection and phase separately. Reflectivity/rate
// alone cannot identify precipitation type at the ground.
// Fog is a near-ground visibility phenomenon: a clear cloud field does not
// disprove it. Direct visibility observations and model risk are distinct.
// RUC visibility, cloud base and near-saturation are co-dependent evidence
// from one model, not several independent confirmations. No wind-speed veto.
function rucFogEligible(fog,sample,now,point){
 if(fog?.state!=='risk'||!Number.isFinite(fog.time)||fog.time>now||now-fog.time>60*60000||
    !Number.isFinite(sample?.run)||sample.run>now||now-sample.run>60*60000||
    Math.abs(fog.time-sample.run)>30*60000||
    (Number.isFinite(fog.visibility)&&fog.visibility>=1000))return false;
 const {temp2,dew,rh2}=sample.values||{};
 if(![temp2,dew,rh2].every(Number.isFinite)||temp2-dew<-.5||temp2-dew>1||rh2<94||rh2>100)return false;
 const measured=globalThis.WeatherObservation?.current?.(point,observationHeight(point),now)?.visibility;
 // A same-site/nearby, height-compatible visibility observation disagrees.
 // This blocks only our annotation, never the existing fog potential.
 return !(measured?.provenance==='station'&&Number.isFinite(measured.time)&&measured.time<=now&&
  now-measured.time<=60*60000&&Math.abs(measured.time-sample.run)<=30*60000&&measured.value>=1000);
}
function rucFogSupport(fog,sample,values,now,point){
 if(!rucFogEligible(fog,sample,now,point))return false;
 const vis=values?.visibility,base=liveCeilingAboveModelGround(values?.ceiling,sample.modelElevation);
 return Number.isFinite(vis)&&vis>=0&&vis<150&&base!==null&&base<=50;
}
function currentFogWeather(point,now){
 const fog=point&&typeof WeatherObservation!=='undefined'?WeatherObservation.fogAt(point,observationHeight(point),now):null;
 if(!fog||!Number.isFinite(fog.time)||fog.time>now||now-fog.time>60*60000)return null;
 if(fog.state==='observed'){
  const dense=Number.isFinite(fog.visibility)&&fog.visibility<200;
  return {icon:fog.rime?'66_gefrierender_nebel':dense?'44_dichter_nebel':'43_nebel',condition:fog.rime?'Gefrierender Nebel':dense?'Dichter Nebel':'Nebel',fogObserved:true,fogTime:fog.time,fogLiftTrend:fog.liftTrend,source:fog.source+(Number.isFinite(fog.visibility)?' · Sicht '+Math.round(fog.visibility)+' m':'')+' · bodennah beobachtet'};
 }
 if(fog.state==='risk'){
  const sample=typeof activeLiveContextSample==='function'&&activeLiveContextSample(point,now),
   values=sample&&liveContextValues.get(sample);
  const contextual=rucFogSupport(fog,sample,values,now,point);
  return {icon:'43_nebel',condition:'Nebel möglich · nicht bestätigt',fogRisk:true,fogTime:fog.time,source:fog.source+
   (Number.isFinite(fog.visibility)?' · gemessene Sicht '+Math.round(fog.visibility)+' m':' · Sichtweite nicht gemessen')+
   (contextual?' · ICON-D2-RUC (+0 h): geringe Modellsicht und bodennahe Wolken stützen das Potenzial; kein Nachweis':'')};
 }
 return null;
}
// Cloud evidence denotes a measured, spatially interpolated or modeled
// LOCAL value. An opaque CTH neighborhood confirms a cloud field aloft,
// not exact hemispheric cloud cover, cloud base or ground-level fog.
function validCurrentCloud(sample,now){
 return ['observation','analysis','estimate'].includes(sample?.kind)&&Number.isFinite(sample.value)&&sample.value>=0&&sample.value<=100.000001&&Number.isFinite(sample.time)&&sample.time<=now&&now-sample.time<=(sample.kind==='observation'?75:90)*60000;
}
// Use the very same selected cloud sample in the hero, detail rows and
// current-hour calculation. The CTH signal constrains an estimate but never
// supplies a numeric ground cloud fraction itself.
function resolveCurrentCloud(f,point,now,sample,initial){
 const valid=validCurrentCloud(sample,now),direct=valid&&sample.kind==='observation'&&sample.provenance==='station';
 const cth=globalThis.WeatherObservation?.opaqueSatelliteCloudAt?.(point,now);
 const satellite=Number.isFinite(cth?.time)&&cth.time<=now&&now-cth.time<=45*60000?cth:null;
 const matches=(a,b)=>a&&b&&Math.abs(a.time-b.time)<=30*60000;
 if(direct||valid&&!(sample.value<30&&matches(sample,satellite)))return {sample,satellite,direct};
 const model=typeof liveSample==='function'?liveSample('cloud',f,point,now,initial):null;
 const modelValid=validCurrentCloud(model,now)&&['analysis','estimate'].includes(model.kind);
 // If the latest +0 analysis is not co-timed, use a verified forecast
 // frame valid near the observation time only as a cloud estimate. A
 // still-fresh older analysis can corroborate an opaque satellite field,
 // but must retain its age and must never be promoted to a measurement.
 const forecast=satellite&&!matches(model,satellite)?f:null;
 const run=Date.parse(forecast?.d?.run),fv=forecast&&typeof frameVal==='function'?frameVal(forecast,'cloud'):NaN;
 const forecastValid=forecast&&Number.isFinite(run)&&run<=now&&forecast.time===run+forecast.hour*3600000&&forecast.time<=now&&now-forecast.time<=45*60000&&Math.abs(forecast.time-satellite.time)<=30*60000&&typeof modelAgeLimit==='function'&&now-run<=modelAgeLimit(forecast.d.model)*3600000&&forecast.point?.every((v,i)=>v===point[i])&&Number.isFinite(fv)&&fv>=30&&fv<=100;
 const supported=modelValid&&(!satellite||model.value>=30)?model:null;
 const selected=supported&&(!satellite||matches(supported,satellite))?supported:forecastValid?{value:fv,kind:'estimate',time:forecast.time,cell:point,analysisId:'cloud-forecast/'+forecast.d.model+'/'+run,source:forecast.d.model+' · '+localTime(forecast.time,{hour:'2-digit',minute:'2-digit'})+' Uhr · Modellprognose zur Beobachtungszeit'}:supported;
 if(selected){
  const older=!!satellite&&!matches(selected,satellite);
  const other=[valid?'Abweichend: '+sample.source+' ('+Math.round(sample.value)+' %)':null,satellite?satellite.source:null,older?'Ältere, noch gültige Modellanalyse; Satellitenbild stützt Bewölkung, nicht den exakten Bedeckungsgrad':null].filter(Boolean).join(' · ');
  return {sample:{...selected,kind:older?'estimate':selected.kind,source:[selected.source,other].filter(Boolean).join(' · '),cloudEvidence:'Ortsbewölkung modellgestützt geschätzt'+(older?' · älterer Modellstand, durch Satellit gestützt':'')},satellite,direct:false};
 }
 return {sample, satellite,direct:false, unresolved:!!satellite};
}
function currentCloudWeather(f,point,now,live=null){
 const fog=currentFogWeather(point,now);
 if(fog?.fogObserved)return fog;
 const selected=resolveCurrentCloud(f,point,now,live?.cloud),sample=selected.sample,night=isNightAt(now,point),valid=validCurrentCloud(sample,now);
 const {satellite,direct}=selected;
 const matches=(a,b)=>a&&b&&Math.abs(a.time-b.time)<=30*60000;
 const fromSample=(a,evidence='',other='')=>({...cloudWeather(Math.min(a.value,100),night),classificationCloud:Math.min(a.value,100),...(evidence?{evidence}:{}),source:[a.source||'Bewölkungsanalyse',other].filter(Boolean).join(' · ')});
 if(fog?.fogRisk){
  // Fog potential is an independent note, not a veto on corroborated sky cover.
  // CTH sees clouds aloft; it can neither confirm nor rule out ground fog.
  const cth=satellite;
  const cthCurrent=Number.isFinite(cth?.time)&&cth.time<=now&&now-cth.time<=45*60000&&Math.abs(cth.time-fog.fogTime)<=30*60000;
  const observedCloud=sample?.kind==='observation'&&Number.isFinite(sample.time)&&sample.time<=now&&now-sample.time<=60*60000&&
   valid&&sample.value>=85;
  if(observedCloud||cthCurrent){
   const sky=observedCloud?fromSample(sample):{icon:night?'10_nachts_bedeckt':'05_stark_bewoelkt',rank:0,opaqueSky:true};
   const condition=observedCloud?sky.condition:'Dichte Bewölkung';
   const source=[observedCloud?(sample.source||'Beobachtungsanalyse'):null,cthCurrent?cth.source:null,fog.source].filter(Boolean).join(' · ');
   return {...fog,...sky,condition,baseCondition:condition,evidence:fog.condition,skyWithFogRisk:true,source};
  }
  return fog;
 }
 // A sufficiently local, height-compatible direct cloud observation
 // remains authoritative, even if a broader satellite footprint disagrees.
 if(direct)return fromSample(sample,'',sample.value<30&&matches(sample,satellite)?'Abweichung: '+satellite.source:'');
 if(selected.unresolved)return {icon:null,condition:'Wolken im Satellitenbild · örtliche Bewölkung unklar',evidence:'Wolken im Satellitenbild · örtliche Bewölkung unklar',uncertainSky:true,source:[valid?sample.source:undefined,satellite.source].filter(Boolean).join(' · ')};
 if(!valid)return {icon:null,condition:'Bewölkung nicht verfügbar',source:'Keine aktuelle Beobachtungs- oder Modellanalyse'};
 // Reports without a local direct observation remain explicit estimates,
 // but a usable quantitative cloud class does not become missing.
 return fromSample(sample,sample.cloudEvidence||'Ortsbewölkung geschätzt · nicht direkt gemessen');
}
function livePhaseWeather(f,radar,phase,point,now,live=null){
 const wet=radar&&radar.rate>0,night=isNightAt(now,point),rate=radar?.rate;
 const make=(icon,condition,source)=>({icon,condition,source});
 // A phase product may classify an existing echo, never overrule a measured dry cell.
 if(phase&&radar&&(Math.abs(radar.time-phase.time)>(phase.kind==='ground'?45:5)*60000||(phase.code===0&&wet)||(phase.code>=2&&!wet&&phase.kind!=='ground')))phase=null;
 if(phase){
  const source=phase.source||'DWD HymecNG · '+localTime(phase.time,{hour:'2-digit',minute:'2-digit'});
  if(phase.code===0&&!wet){const sky=currentCloudWeather(f,point,now,live);return {...sky,source:sky.source+' · '+source+' · kein Niederschlag'};}
   const w=measuredPrecipWeather(phase.code,rate,night,phase.intensity==='strong');
   if(w)return {...w,source};
 }
 if(radar&&!wet){const sky=currentCloudWeather(f,point,now,live);return {...sky,source:sky.source+' · '+(radar.source||'DWD RY')+' · kein Niederschlag im Radar'};}
 if(!wet){
  const skyWithFog=currentCloudWeather(f,point,now,live);
  if(skyWithFog.fogObserved||skyWithFog.fogRisk) {
   if(!skyWithFog.skyWithFogRisk)return skyWithFog;
   return {...skyWithFog,evidence:skyWithFog.evidence+' · Niederschlag nicht bestätigt'};
  }
  if(skyWithFog.icon||skyWithFog.uncertainSky){
   const sky=skyWithFog;
   return {...sky,condition:sky.condition+' · Niederschlag nicht bestätigt',baseCondition:sky.condition,evidence:[sky.evidence,'Niederschlag nicht bestätigt'].filter(Boolean).join(' · '),source:sky.source+' · keine aktuelle Radar- oder Bodenbestätigung für Niederschlag'};
  }
  return make(null,'Wetterzustand nicht aktuell bestätigt','Keine aktuelle Radar- oder Bodenbestätigung');
 }
 // An observed echo with unknown phase remains unknown. Never paint a
 // forecast-derived rain/sleet/snow phase as a current observation.
 return {...make('69_niederschlag_unbestimmt','Niederschlag · Art nicht sicher bestimmbar',(radar.source||'Radar')+' · Niederschlagsintensität gemessen, keine belastbare Phasenschätzung'),baseCondition:'Niederschlag · Art nicht sicher bestimmbar',evidence:'Niederschlag im Radar gemessen'};
}
// Keep the meteorological state and its evidence distinct. An uncertainty
// note is not a class, and removing it from the headline cannot clear fog.
function currentWeatherDisplay(state){
 if(state?.fogRisk&&!state.skyWithFogRisk)return {...state,icon:null,condition:'Nebel möglich',evidence:'Nicht bestätigt'};
 if(state?.uncertainSky)return {...state,icon:null,condition:'Wetterzustand nicht bestätigt'};
 if(state?.skyWithFogRisk&&state.evidence)return {...state,condition:state.baseCondition??state.condition,evidence:state.evidence.replace('Nebel möglich · nicht bestätigt','Nebel möglich')};
 return state?.baseCondition?{...state,condition:state.baseCondition}:state;
}
function liveEscape(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function liveKind(s){return s.provenance==='station-nearby'?'Stationsnahe Schätzung':s.kind==='observation'?'Beobachtungsanalyse':s.kind==='analysis'?'Modellgestützte Analyse':s.kind==='estimate'?'Modellschätzung':s.kind==='interval'?'Intervallmodell':s.kind==='model'?'Letzter Modellwert':'Keine Daten'}
function liveHeroTag(s,last){return s.kind==='observation'?'BEOBACHTUNGSANALYSE':s.kind==='analysis'?'MODELLGESTÜTZTE ANALYSE':s.kind==='estimate'?'ORTSSCHÄTZUNG':last?'LETZTE ANALYSE':'ANALYSE FEHLT'}
const liveCompatible=(a,b)=>a.kind===b.kind&&['analysis','observation'].includes(a.kind)&&a.time===b.time&&a.analysisId===b.analysisId&&a.cell?.[0]===b.cell?.[0]&&a.cell?.[1]===b.cell?.[1];
function liveSourceShort(s){
 if(s.provenance==='station-nearby')return 'DWD SYNOP · stationsnahe Schätzung';
 const source=s.source||'';
 if(/Bodenbeobachtung/.test(source))return source.split(' · ')[0];
 if(/^ICON-D2-RUC/.test(source))return 'ICON-D2-RUC';
 if(/SYNOP/.test(source))return 'DWD SYNOP';
 if(/ICON-D2-RUC/.test(source))return 'ICON-D2-RUC';
 return s.kind==='observation'?'Beobachtung':s.kind==='analysis'?'Modellanalyse':s.kind==='estimate'?'Schätzung':'Keine aktuellen Daten';
}
// Keep detailed cloud evidence in Quellen; other weather caveats remain visible.
function compactHeroEvidence(evidence){return /^Ortsbewölkung (?:geschätzt|modellgestützt geschätzt)(?: · |$)/.test(evidence||'')?'Bewölkung geschätzt':evidence;}
function liveSourceDetails(live,point,now,weather,radar,windForecast={}){
 const fields=[['Temperatur','temp2'],['Wind','wind'],['Böen','gust'],['Windrichtung','winddir'],['Feuchte','rh2'],['Bewölkung','cloud']];
 return fields.map(([label,id])=>{const v=live[id]||{kind:'missing',value:NaN,source:'Keine aktuellen Daten'},old=v.kind==='missing'?lastLocalAnalysis(point,now,id):null,fallback=windForecast[id];const previous=old?'Letzter Wert · '+localTime(old.time,{hour:'2-digit',minute:'2-digit'})+' Uhr · nicht aktuell':'';return '<div><b>'+label+'</b><span>'+liveEscape(fallback?fallback.source+(old?' · '+previous+' ('+displayValue(old.value,id==='winddir'?'°':'km/h')+' '+(id==='winddir'?'°':'km/h')+')':''):old?previous:(v.source||'Keine aktuellen Daten')+(Number.isFinite(v.time)?' · '+localTime(v.time,{hour:'2-digit',minute:'2-digit'})+' Uhr':'')+(['wind','gust'].includes(id)&&v.kind==='observation'&&v.provenance==='station'&&!/Messhöhe|Messhöhen/i.test(v.source||'')?(Number.isFinite(v.sensorHeightM)?' · Messhöhe '+v.sensorHeightM.toLocaleString('de-DE',{maximumFractionDigits:2})+' m':' · Messhöhe offen'):''))+'</span></div>'}).join('')+'<div><b>Wetterzustand</b><span>'+liveEscape(weather.source||'Keine Bestätigung')+'</span></div>'+(weather.evidence?'<div><b>Wetterhinweis</b><span>'+liveEscape(weather.evidence)+'</span></div>':'')+(radar?'<div><b>Radar</b><span>'+liveEscape((radar.source||'DWD')+' · '+localTime(radar.time,{hour:'2-digit',minute:'2-digit'})+' Uhr'+(Number.isFinite(radar.rate)?' · '+precipitationRateText(radar.rate)+' mm/h Radar':'') )+'</span></div>':'');
}
function liveMetricHTML(icon,label,s,unit,point,now,id,heroKind){
 // Retain actual older analysis values when the live importer is delayed;
 // never relabel them as current observations or use them for hazard decisions.
 const old=s.kind==='missing'?lastLocalAnalysis(point,now,id):null,value=old?old.value:s.value;
 const kind=old?'Letzter Wert · nicht aktuell':liveKind(s);
 const source=old?'Stand '+localTime(old.time,{hour:'2-digit',minute:'2-digit'})+' Uhr · vor '+Math.floor((now-old.time)/60000)+' min · neue Analyse ausstehend':s.source;
 const status=old?'Veraltet':s.kind==='forecast'?(id==='gust'?'Prognose · Stunde':'Prognose · Stundenbeginn'):s.kind==='missing'?'Keine Daten':s.kind==='estimate'?(s.provenance==='station-nearby'?'Stationsnah geschätzt':'Geschätzt'):s.kind==='analysis'?'Modell':s.kind==='interval'?'Letzte Std. · Modell':s.kind==='observation'?(['wind','gust'].includes(id)&&s.provenance==='station'?(Number.isFinite(s.sensorHeightM)?'Messung':'Messhöhe offen'):heroKind==='observation'?'':'Beobachtung'):'';
 return '<div class="metric"><div class="metric-label">'+ui(icon,13)+label+'</div><strong>'+displayValue(value,unit)+' <span>'+unit+'</span></strong>'+(status?'<div class="live-metric-source">'+liveEscape(status)+'</div>':'')+'</div>';
}
// Display-only fallback for missing current wind components. It must not be
// returned from liveLocalWeather or used for observations, residuals, comfort,
// warning decisions or historical intervals. Only exact, native positive-lead
// regional point frames qualify. VMAX at the next exact hourly step describes
// the complete running model interval, never measurements already made.
function currentWindForecastSamples(live,point,now){
 if(!point||!Number.isFinite(now))return {};
 const ids=['wind','winddir','gust'],missing=id=>!validLiveValue(id,live?.[id]?.value);
 if(!ids.some(missing))return {};
 const start=Math.floor(now/HOUR_MS)*HOUR_MS,end=start+HOUR_MS,candidates=[];
 for(const model of ['ICON-D2','ICON-EU']){
  const runs=[...locationRuns(model,point),...quickRuns(model,point)].filter(d=>{
   const run=Date.parse(d?.run),generated=Date.parse(d?.generated);
   return d?.model===model&&d.pointNative&&pointKey(d.pointLocation)===pointKey(point)&&d.hours?.[1]===1&&Number.isFinite(run)&&run<=start&&now-run<=modelAgeLimit(model)*HOUR_MS&&Number.isFinite(generated)&&generated>=run&&generated<=now;
  }).sort((a,b)=>Date.parse(b.run)-Date.parse(a.run)||Date.parse(b.generated)-Date.parse(a.generated));
  for(const d of runs){
   const run=Date.parse(d.run),h=(start-run)/HOUR_MS;
   if(!Number.isInteger(h)||h<0||!d.hours.includes(h))continue;
   const at={d,hour:h,time:start,point},finish=d.hours.includes(h+1)?{d,hour:h+1,time:end,point}:null;
   const wind=h>0?frameVal(at,'wind'):NaN,dir=h>0?frameVal(at,'winddir'):NaN,gust=finish?frameVal(finish,'gust'):NaN;
   const endWind=finish?frameVal(finish,'wind'):NaN,startWind=frameVal(at,'wind');
   // A zero placeholder or maximum below a known endpoint wind is not
   // suitable interval evidence. Do not repair it from the mean wind.
   const endpointMax=Math.max(Number.isFinite(startWind)?startWind:0,Number.isFinite(endWind)?endWind:0);
   candidates.push({d,run,h,wind,dir,gust:validLiveValue('gust',gust)&&gust+.1>=endpointMax?gust:NaN});
  }
 }
 const out={},source=c=>c.d.model+' · Lauf '+localTime(c.run,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' Uhr · '+(iconMappedGrid(c.d)?iconMappedLabel:'Ortsraster');
 // Keep speed and direction on the same model frame where both are needed.
 const wd=candidates.find(c=>(!missing('wind')||validLiveValue('wind',c.wind))&&(!missing('winddir')||validLiveValue('winddir',c.dir)))||candidates.find(c=>missing('wind')&&validLiveValue('wind',c.wind)||missing('winddir')&&validLiveValue('winddir',c.dir));
 if(wd)for(const id of ['wind','winddir'])if(missing(id)&&validLiveValue(id,wd[id==='wind'?'wind':'dir']))out[id]={value:wd[id==='wind'?'wind':'dir'],kind:'forecast',time:start,run:wd.run,source:source(wd)+' · Vorhersage zum Stundenbeginn '+localTime(start,{hour:'2-digit',minute:'2-digit'})+' Uhr (keine Messung)'};
 const g=missing('gust')?candidates.find(c=>validLiveValue('gust',c.gust)):null;
 if(g)out.gust={value:g.gust,kind:'forecast',time:end,run:g.run,intervalStart:start,intervalEnd:end,source:source(g)+' · Böenmaximum Modellprognose '+localIntervalLabel(start,end)+' Uhr (keine gemessene Stundenböe)'};
 return out;
}
function liveMetricsHTML(live,point,now,windForecast={}){const kind=live.temp2?.kind;return liveMetricHTML('wind','Wind',windForecast.wind||live.wind,'km/h',point,now,'wind',kind)+liveMetricHTML('wind','Böen',windForecast.gust||live.gust,'km/h',point,now,'gust',kind)+liveMetricHTML('drop','Feuchte',live.rh2,'%',point,now,'rh2',kind)}
function currentHourState(f,radar,point,now,live){
 const recent=f&&f.time<=now&&now-f.time<=liveAge?f:null,phase=resolveLivePhase(point,radar,now);
 fetchObservedPhase(point,radar,now);
 return {start:Math.floor(now/HOUR_MS)*HOUR_MS,now,temperature:live.temp2,temperatureDisplay:currentTemperatureDisplay(live.temp2,point,now),weather:livePhaseWeather(recent,radar,phase,point,now,live),rate:radar?.rate,live,windForecast:currentWindForecastSamples(live,point,now)};
}
function currentTemperatureDisplay(sample,point,now){
 const last=sample.kind==='missing'?lastLocalAnalysis(point,now):null;
 if(last)return {...last,kind:'stale',source:'Letzte Ortsanalyse · '+localTime(last.time,{hour:'2-digit',minute:'2-digit'})+' Uhr · nicht aktuell'};
 return sample;
}
const currentHourSignature=s=>JSON.stringify([s.start,s.temperature.value,s.temperature.kind,s.temperature.time,s.temperature.source,s.temperatureDisplay?.value,s.temperatureDisplay?.kind,s.temperatureDisplay?.time,s.weather.icon,s.weather.condition,s.weather.source,s.weather.evidence,s.rate,...Object.entries(s.live||{}).map(([id,v])=>[id,v.value,v.kind,v.time,v.source]),...Object.entries(s.windForecast||{}).map(([id,v])=>[id,v.value,v.kind,v.time,v.source])]);
let renderedHourSignature=null;
function liveHeroWeatherHTML(f,radar,point,now,live=liveLocalWeather(f,point,now)){
 const phase=radarPhaseAt(radarPhaseData,point,now),current=currentHourState(f,radar,point,now,live),observed=currentWeatherDisplay(current.weather),temp=live.temp2.value;
 const comfort=modelComfort(temp,liveCompatible(live.wind,live.temp2)?live.wind.value:NaN,liveCompatible(live.rh2,live.temp2)?live.rh2.value:NaN);
 const condition=observed.condition==='Wetterzustand nicht verfügbar'&&!f&&!radar&&!phase?(typeof navigator!=='undefined'&&navigator.onLine===false?'Offline · keine aktuellen Ortsdaten':locationRefreshTime&&now-locationRefreshTime>20000?'Ortsprognose nicht verfügbar':'Ortsprognose wird geladen …'):observed.condition;
 const rate=radar&&radar.rate>0?' · '+precipitationRateText(radar.rate)+' mm/h (Radar '+localTime(radar.time,{hour:'2-digit',minute:'2-digit'})+')': '';
 const clouds=live.cloud.value,oldCloud=!Number.isFinite(clouds)?lastLocalAnalysis(point,now,'cloud'):null;
 const cloudText=Number.isFinite(clouds)?' · Bewölkung '+localFormat(clouds,0)+' % ('+liveKind(live.cloud)+')':oldCloud?' · Letzte Bewölkungsanalyse '+localFormat(oldCloud.value,0)+' % ('+localTime(oldCloud.time,{hour:'2-digit',minute:'2-digit'})+' Uhr · veraltet)':'';
 const age=['observation','analysis','estimate'].includes(live.temp2.kind)?' · vor '+Math.max(0,Math.floor((now-live.temp2.time)/60000))+' min':'',last=current.temperatureDisplay.kind==='stale'?current.temperatureDisplay:null;
 return '<div><div class="temp">'+temperatureText(current.temperatureDisplay.value)+'<span>°C</span></div><div class="condition">'+liveEscape(condition)+'</div>'+(observed.evidence?'<div class="feels weather-evidence">'+liveEscape(compactHeroEvidence(observed.evidence))+'</div>':'')+(Number.isFinite(comfort.value)?'<div class="feels">Gefühlt '+temperatureText(comfort.value)+' °C</div>':'')+'<div class="feels live-temp-source">'+liveEscape(last?'Veraltet · vor '+Math.floor((now-last.time)/60000)+' min':liveSourceShort(live.temp2)+age)+'</div>'+'</div>'+summaryWeatherIcon(observed,live.gust?.value,warningSymbolLevels(globalThis.WeatherWarningSystem?.pointWarnings?.(point,now),now,now+1),currentWeatherSymbolEvidence(live,radar,point,now,observed));
}
const liveDetailFields={'Temperatur':['temp2','°C'],'Taupunkt':['dew','°C'],'Relative Feuchtigkeit':['rh2','%'],'Windgeschwindigkeit':['wind','km/h'],'Windböen':['gust','km/h'],'Windrichtung':['winddir','°'],'Luftdruck (NN)':['slp','hPa'],'Gesamtbewölkung':['cloud','%']};
function liveDetailValue(label,live,windForecast={}){const [id,unit]=liveDetailFields[label],s=windForecast[id]||live[id];return [label,displayValue(s.value,unit),unit,liveEscape((id==='cloud'?'Lokaler Wert · ':'')+s.source)]}
function liveDerivedDetail(label,live){
 if(label==='Windstärke')return [label,localFormat(windBeaufort(live.wind.value),0),'Bft',liveEscape(live.wind.source)+' · umgerechnet'];
 if(label==='Taupunktdifferenz')return [label,localFormat(liveCompatible(live.temp2,live.dew)&&Number.isFinite(live.temp2.value)&&Number.isFinite(live.dew.value)?Math.max(0,live.temp2.value-live.dew.value):NaN),'K','Berechnet · nur zusammenpassende Daten'];
 if(label==='Gefühlte Temperatur (Näherung)'){const c=modelComfort(live.temp2.value,liveCompatible(live.temp2,live.wind)?live.wind.value:NaN,liveCompatible(live.temp2,live.rh2)?live.rh2.value:NaN);return [label,temperatureText(c.value),'°C','Näherung aus Live-Werten'];}
 return null;
}
const cloudDetailFields=[['Gesamtbewölkung · Modell','cloud'],['Tiefe Bewölkung · Modell','lowcloud'],['Mittelhohe Bewölkung · Modell','midcloud'],['Hohe Bewölkung · Modell','highcloud']];
function coherentModelCloudDetails(point,now,preferred){
 // Compare only values on one model frame/grid cell. Layer fractions can
 // overlap, so their sum is NOT a valid test against the total.
 const candidates=[()=>preferred,...forecastPriority.map(model=>()=>currentGridFrame(point,now,[model]))];
 let inconsistent=false;
 const checked=new Map();
 for(const candidate of candidates){
  const f=candidate(),run=f&&Date.parse(f.d.run);
  if(!f||f.interpolated||!Number.isFinite(f.time)||f.time>now||now-f.time>6*HOUR_MS||!Number.isFinite(run)||run>f.time||now-run>modelAgeLimit(f.d.model)*HOUR_MS||checked.get(f.d)?.has(f.hour))continue;
  if(!checked.has(f.d))checked.set(f.d,new Set());
  checked.get(f.d).add(f.hour);
  const values=cloudDetailFields.map(([,id])=>frameVal(f,id));
  if(!values.every(v=>Number.isFinite(v)&&v>=0&&v<=100))continue;
  // Do not repair contradictions by rounding, clamping or mixing frames.
  if(values.slice(1).some(v=>v>values[0]+1e-8)){inconsistent=true;continue;}
  const source=liveEscape(currentSource(f)+' · Lauf '+localTime(run,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' Uhr · gleiche Modellzelle');
  return cloudDetailFields.map(([label],i)=>[label,displayValue(values[i],'%'),'%',source]);
 }
 const source=inconsistent?'Kein konsistenter vollständiger Modellsatz · einzelne Schichten über Modell-Gesamtbewölkung':'Keine vollständigen Wolkenschichten aus derselben Modellzelle';
 return cloudDetailFields.map(([label])=>[label,'—','%',source]);
}
function liveDetailGroups(groups,live,windForecast={}){return groups.map(([title,icon,items])=>[title,icon,items.map(item=>liveDetailFields[item[0]]?liveDetailValue(item[0],live,windForecast):liveDerivedDetail(item[0],live)||item)])}
function refreshLiveHero(){
 if(activePage!=='weather')return;
 const node=document.querySelector('#weather-left .hero-weather');if(!node)return;
 const p=homeLocationPoint(location),now=Date.now(),f=currentGridFrame(p,now),radar=pointRadarAt(p,now);
 const live=liveLocalWeather(f,p,now),current=currentHourState(f,radar,p,now,live);prefetchLiveFogContext(p,now,radar);
 // Refresh the whole forecast atomically when the shared current value changes.
 if(currentHourSignature(current)!==renderedHourSignature){refreshPointUI();return;}
 node.innerHTML=liveHeroWeatherHTML(f,radar,p,now,live);
 const metrics=document.querySelector('#weather-left .hero .metrics');if(metrics)metrics.innerHTML=liveMetricsHTML(live,p,now,current.windForecast);
 const sourcePanel=document.querySelector('#weather-left .hero .live-source-list');if(sourcePanel)sourcePanel.innerHTML=liveSourceDetails(live,p,now,current.weather,radar,current.windForecast);
 const last=live.temp2.kind==='missing'?lastLocalAnalysis(p,now):null,badge=document.querySelector('#weather-left .hero-head .small');if(badge)badge.textContent=last?'Letzter bekannter Wert · nicht aktuell':liveKind(live.temp2)+' · Werte mit eigener Datenzeit';
 const tag=document.querySelector('#weather-left .hero-head .tag');if(tag)tag.textContent=liveHeroTag(live.temp2,last);
 const contextResult=el('ruc-context-result');
 if(contextResult?.dataset.loaded==='yes'){
  const sample=activeLiveContextSample(p,now);
  if(!sample||!liveContextValues.has(sample)){
   contextResult.textContent='Kein aktueller Modellkontext geladen.';
   delete contextResult.dataset.loaded;
  }else contextResult.textContent=liveContextDescription(p,now);
 }
 for(const n of document.querySelectorAll('#weather-right .parameter-value')){const label=n.querySelector('.p-label')?.textContent,row=liveDetailFields[label]?liveDetailValue(label,live,current.windForecast):liveDerivedDetail(label,live);if(row)n.outerHTML=parameterValue(row);}
}
// Day-part details use the same forecast runs and intervals as the tile.
const forecastPeriodNames=['Nacht','Vormittag','Nachmittag','Abend'];
// Meteorological direction is where the wind comes FROM, not its destination.
function plainWindDirection(angle,speed,showDegrees=false){
 if(Number.isFinite(speed)&&speed<1)return 'Windstill';
 if(!Number.isFinite(angle)||angle<0||angle>360)return '—';
 const names=['Nord','Nordost','Ost','Südost','Süd','Südwest','West','Nordwest'];
 return 'aus '+names[Math.round(angle/45)%8]+(showDegrees?' ('+Math.round(angle)%360+'°)':'');
}
function readHourWeatherField(h,id){
 if(!h.currentHour)return hourlyField(h,id);
 const actual=h.currentSamples?.[id]?.value;
 return Number.isFinite(actual)?actual:h.currentWindForecast?.[id]?.value??actual;
}
function hourWindForecastLabel(h,id){return h.currentHour&&h.currentWindForecast?.[id]?' · Prognose':'';}
// Only use an explicit value on an exact, upcoming native hourly frame.
// A deterministic rain amount or radar echo is not a probability.
function hourPrecipProbability(h,now){
 const f=h.frame;
 if(h.currentHour||!(h.start>=now)||h.end-h.start!==HOUR_MS||h.step!==1||!f||f.interpolated||f.time!==h.end)return NaN;
 const run=Date.parse(f.d?.run);
 if(!Number.isFinite(run)||run>now||now-run>modelAgeLimit(f.d.model)*HOUR_MS)return NaN;
 const value=frameVal(f,'pop');
 return Number.isFinite(value)&&value>=0&&value<=100?value:NaN;
}
function hourOverviewHTML(h,now){
 const read=id=>readHourWeatherField(h,id);
 const probability=hourPrecipProbability(h,now);
 const wind=read('wind'),gust=read('gust'),direction=plainWindDirection(read('winddir'),wind);
 return '<span class="hour-probability"'+(Number.isFinite(probability)?'':' hidden')+'><span class="hour-mini-label" aria-label="Niederschlagswahrscheinlichkeit">Niederschlags­chance</span><b>'+localFormat(probability,0)+(Number.isFinite(probability)?' %':'')+'</b></span>'+
  '<span class="hour-wind"><span class="hour-mini-label">Wind'+hourWindForecastLabel(h,'wind')+'</span><b>'+localFormat(wind,0)+(Number.isFinite(wind)?' km/h':'')+'</b><span>'+direction+hourWindForecastLabel(h,'winddir')+'</span><span class="hour-gust">Böen '+localFormat(gust,0)+(Number.isFinite(gust)?' km/h':'')+hourWindForecastLabel(h,'gust')+'</span></span>';
}
function periodDetailMean(p,read){
 if(p.hasHistory)return NaN;
 if(p.members?.length){
  const values=p.members.map(m=>periodDetailMean(m,read));
  const valid=values.filter(Number.isFinite);return valid.length?valid.reduce((s,v)=>s+v,0)/valid.length:NaN;
 }
 const rows=p.rows||[],values=rows.map(read);
 if(rows.length<2||rows[0].time!==p.start||rows.at(-1).time!==p.end||!values.every(Number.isFinite)||!(p.end>p.start))return NaN;
 return values.slice(1).reduce((s,v,i)=>s+(v+values[i])/2*(rows[i+1].time-rows[i].time),0)/(p.end-p.start);
}
function periodWindComponent(f,axis){
 if(f?.interpolated){const a=periodWindComponent(f.before,axis),b=periodWindComponent(f.after,axis);return a+(b-a)*f.fraction}
 const angle=frameVal(f,'winddir')*Math.PI/180,speed=frameVal(f,'wind');
 return speed===0?0:speed*(axis==='x'?Math.sin(angle):Math.cos(angle));
}
function periodWindDirection(p){
 const hours=p.localHours||[],vectors=hours.map(h=>{const speed=hourlyField(h,'wind'),angle=hourlyField(h,'winddir')*Math.PI/180;return [speed*Math.sin(angle),speed*Math.cos(angle)]});
 const valid=vectors.length&&vectors.every(v=>v.every(Number.isFinite));
 const x=valid?vectors.reduce((s,v)=>s+v[0],0)/vectors.length:periodDetailMean(p,f=>periodWindComponent(f,'x')),y=valid?vectors.reduce((s,v)=>s+v[1],0)/vectors.length:periodDetailMean(p,f=>periodWindComponent(f,'y'));
 if(!Number.isFinite(x)||!Number.isFinite(y))return Number.isFinite(p.wind)&&p.wind<2?'Sehr schwacher Wind':'Nicht verfügbar';
 if(Math.hypot(x,y)<.5)return Number.isFinite(p.wind)&&p.wind<2?'Sehr schwacher Wind':'Wechselnd';
 const deg=(Math.atan2(x,y)*180/Math.PI+360)%360;
 return plainWindDirection(deg,p.wind,true);
}
// The water amount is independent of the duration support. A wet RW hour
// cannot establish 60 wet minutes; use the complete RY scan count, if it
// exists. For RY/RV and model segments the threshold is a rate, not a sum.
function localHourWetHours(h){
 if(!Number.isFinite(h?.rain)||h.rain<0||!Number.isFinite(h.start)||!Number.isFinite(h.end)||h.end<=h.start||!h.segments?.length)return NaN;
 let cursor=h.start,wet=0;
 for(const r of h.segments){
  if(r.start!==cursor||!Number.isFinite(r.end)||r.end<=r.start||r.end>h.end||!Number.isFinite(r.amount)||r.amount<0)return NaN;
  const hours=(r.end-r.start)/HOUR_MS;cursor=r.end;
  if(r.amount===0)continue;
  if(r.source==='DWD RADOLAN RW'){
   const fraction=h.historical&&r.start===h.start&&r.end===h.end?h.weather?.wetSupportFraction:NaN;
   if(!Number.isFinite(fraction)||fraction<=0||fraction>1)return NaN;
   wet+=hours*fraction;
  }else if(['DWD RADOLAN RY','DWD RV','Modell'].includes(r.source)){
   if(r.amount/hours>=.1)wet+=hours;
  }else return NaN;
 }
 return cursor===h.end?wet:NaN;
}
function periodWetHours(p){
 if(!Number.isFinite(p.rain)||p.rain<0)return NaN;
 if(p.rain===0&&p.elapsedSection&&p.closedRadarWaterComplete)return 0;
 if(p.localHours?.length){
  let cursor=p.start,wet=0;
  for(const h of p.localHours){if(h.start!==cursor||h.end>p.end)return NaN;const hours=localHourWetHours(h);if(!Number.isFinite(hours))return NaN;wet+=hours;cursor=h.end;}
  return cursor===p.end?wet:NaN;
 }
 if(p.hasHistory||p.elapsedSection)return NaN;
 if(p.members?.length){
  const vals=p.members.map(periodWetHours);
  if(!vals.every(Number.isFinite))return NaN;
  return vals.reduce((s,v)=>s+v,0)/vals.length;
 }
 if(!Number.isFinite(p.rain))return NaN;
 if(p.rain===0)return 0;
 const intervals=p.intervals||[];
 if(Math.abs(intervals.reduce((s,r)=>s+r.hours,0)-p.duration)>1e-6||
    !intervals.every(r=>Number.isFinite(r.amount)&&r.hours===1&&!r.estimated))return NaN;
 return intervals.filter(r=>r.amount>=.1).length;
}
function wetDurationText(hours){const minutes=Math.round(hours*60),h=Math.floor(minutes/60),m=minutes%60;return [h?h+' h':'',m?m+' Min.':''].filter(Boolean).join(' ')||'0 Min.';}
function periodPrecipChance(p,point,now){
 const unavailable=(short,note)=>({short,label:'Niederschlagswahrscheinlichkeit',value:'—',note});
 // A forecast for a completed or already started interval is not evidence of
 // what actually fell. Do not present model agreement as retrospective data.
 if(p.end<=now)return unavailable('','Vergangener Abschnitt: kein Prognosesignal.');
 if(p.start<now)return unavailable('','Laufender Abschnitt: keine Wahrscheinlichkeit für den gesamten Zeitraum.');
 // Max of explicit interval probabilities is NOT a probability for the whole period.
 const intervals=p.intervals||[],pops=intervals.map(r=>frameVal(r.frame,'pop'));
 if(!p.blended&&pops.length&&Math.abs(intervals.reduce((s,r)=>s+r.hours,0)-p.duration)<1e-6&&pops.every(v=>Number.isFinite(v)&&v>=0&&v<=100))
  return {short:localFormat(Math.max(...pops),0)+' %',label:'Niederschlagswahrsch. (max. Modellintervall)',value:localFormat(Math.max(...pops),0)+' %'};
 // Deterministic model families provide a transparent agreement indicator,
 // not a statistically calibrated precipitation probability.
 const families=new Map();
 for(const d of forecastCandidates(p.start,p.end,now,point)){
  const family=modelProvider(d.model);
  const age=now-Date.parse(d.run);
  if(families.has(family)||!Number.isFinite(age)||age<0||age>modelAgeLimit(d.model)*HOUR_MS)continue;
  const member=forecastPeriod(point,p.start,now,p.end,d);
  if(Number.isFinite(member.rain))families.set(family,member.rain>=.1);
 }
 const n=families.size,wet=[...families.values()].filter(Boolean).length;
 return n>=2?{short:'≥ 0,1 mm: '+wet+' von '+n+' Modellfamilien',label:'Modellfamilien mit ≥ 0,1 mm Niederschlag',value:wet+' von '+n,note:'Gezählt werden Modellfamilien mit ausreichend aktuellen Daten und einer Niederschlagsmenge für den gesamten Abschnitt. Das bestätigt nur, ob mindestens 0,1 mm Niederschlag prognostiziert werden, nicht Art, Intensität, Menge, Neuschnee oder Warnstufe. Es ist keine kalibrierte Niederschlagswahrscheinlichkeit.'}:unavailable('Wahrsch. —','Keine belastbare Wahrscheinlichkeitsinformation verfügbar.');
}
function periodCardChance(p,chance){
 const r=p.intervals?.length===1?p.intervals[0]:null;
 return r&&!r.estimated&&r.start===p.start&&r.end===p.end&&r.hours===p.duration&&/^\d+ %$/.test(chance?.value||'')?chance.value:'';
}
function periodSnowfallWater(p){
 // A raw model total does not describe an observed or RV-replaced interval.
 if(p.hasHistory||p.elapsedSection||p.radarUsed)return NaN;
 if(p.members?.length){const vals=p.members.map(periodSnowfallWater);return vals.every(Number.isFinite)?vals.reduce((s,v)=>s+v,0)/vals.length:NaN}
 const rows=p.rows||[],first=rows[0],last=rows.at(-1);
 if(!first||!last||first.interpolated||last.interpolated||first.d!==last.d||!rows.every(f=>f.d===first.d))return NaN;
 const intervals=p.nativeIntervals||[];
 if(first.d?.pointNative&&first.d.model==='ICON-D2'&&typeof nativeMassForFrame==='function'&&intervals.some(r=>nativeMassForFrame(r.frame,r.before))){
  let cursor=p.start,sum=0;for(const r of intervals){const a=Math.max(p.start,r.start),b=Math.min(p.end,r.end);if(b<=a)continue;if(a!==cursor||a!==r.start||b!==r.end)return NaN;const mass=nativeMassForFrame(r.frame,r.before);
   const diff=id=>frameVal(r.frame,id)-frameVal(r.before,id),swe=diff('snowWaterTotal'),components=diff('snowGspTotal')+diff('snowConTotal'),value=mass?mass[1]:Number.isFinite(swe)?swe:components;
   if(!Number.isFinite(value)||value<0||value>r.amount+precipitationWaterTolerance(r.frame,true))return NaN;sum+=value;cursor=b;
  }return cursor===p.end?sum:NaN;
 }
 const diff=id=>frameVal(last,id)-frameVal(first,id);
 const total=diff('snowWaterTotal'),components=diff('snowGspTotal')+diff('snowConTotal'),value=Number.isFinite(total)?total:components;
 return Number.isFinite(value)&&value>=-.05?Math.max(0,value):NaN;
}
// Sources for temperature can differ from the model used for other values.
function forecastRunLabels(frames){
 const runs=new Map();
 for(const f of frames){const model=f?.d?.model,run=Date.parse(f?.d?.run);
  if(!model||!Number.isFinite(run))continue;
  const key=model+'/'+run;if(!runs.has(key))runs.set(key,model+' · Lauf '+localTime(run,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' Uhr');
 }
 return [...runs.values()].join(' / ');
}
function temperatureHourOrigin(h){
 if(!Number.isFinite(h?.temperature))return 'Keine Temperaturprognose';
 if(h.temperatureSample?.source)return h.temperatureSample.source;
 if(h.observed)return 'DWD · örtliche Beobachtungsanalyse';
 return forecastRunLabels(h.temperatureFrames||[])||h.temperatureSource||'Modell';
}
function periodTemperatureOrigin(p){
 const hours=(p.temperatureHours||[]).filter(h=>Number.isFinite(h.temperature)),note=[];
 if(hours.some(h=>h.observed))note.push('Stationsmessung');
 if(hours.some(h=>h.temperatureSample))note.push('Aktuelle Ortsanalyse');
 if(hours.some(h=>h.estimated))note.push('Modellgestützte Analyse oder räumliche Schätzung');
 const label=forecastRunLabels(hours.filter(h=>!h.temperatureSample&&!h.observed).flatMap(h=>h.temperatureFrames||[]));
 if(label)note.push(label);
 return note.join(' / ')||'Kein belegter Temperaturlauf';
}
function sectionTimeCopy(p,now){
 return p.end<=now?'Vergangener Abschnitt · Analyse':p.start<=now?'Laufender Abschnitt · Analyse + Restprognose':'';
}
// Display what is actually supported, without promoting a partial maximum
// to the complete section value used by the existing forecast/warning logic.
function availableGustSummary(p){
 const maximum=rows=>{
  const valid=rows.filter(r=>Number.isFinite(r?.value)&&r.value>=0);
  return {value:valid.length?Math.max(...valid.map(r=>r.value)):NaN,partial:!rows.length||valid.length!==rows.length||valid.some(r=>r.partial),sources:[...new Set(valid.flatMap(r=>r.sources||[]))],unverified:valid.some(r=>r.unverified)};
 };
 if(p.periods?.length)return maximum(p.periods.map(availableGustSummary));
 if(p.localHours?.length&&(p.hasHistory||p.localHours.some(h=>h.historical||h.currentHour))){
  return maximum(p.localHours.map(h=>{
   if(h.historical){const g=h.historicalGust;return {value:g?.value,partial:g?.complete!==true,sources:['Analyse / Beobachtung'],unverified:g?.unverified===true};}
   if(h.currentHour){
    const f=h.frame;
    // A forecast maximum belongs to its whole native interval, not the
    // latest observation's differently timed gust report. Mark that
    // running hour explicitly as an estimate rather than measured.
    const v=h.step===1&&f&&!f.interpolated&&f.time===h.end?frameVal(f,'gust'):NaN;
    return {value:v,partial:true,sources:['Modell']};
   }
   return {value:hourlyField(h,'gust'),partial:false,sources:['Prognose']};
  }));
 }
 return {value:p.gust,partial:!Number.isFinite(p.gust),sources:['Prognose'],unverified:p.gustWindowUnverified===true};
}
function gustSummaryText(p,digits=0){
 const g=availableGustSummary(p);
 return Number.isFinite(g.value)?localFormat(g.value,digits)+' km/h'+(g.partial?' · verfügbare Teilwerte'+(g.sources.length?' ('+g.sources.join(' / ')+')':''):'')+(g.unverified?' · Meldeintervall teils nicht belegt':''):'—';
}
function periodRainDetailAmount(p,includeCalculation=true){
 const exact=v=>v<.01?'unter 0,01 mm':localFormat(v,2)+' mm';
 if(Number.isFinite(p.rain))return forecastAmountText(p.rain)+(includeCalculation&&p.rain>0?' · Rechenwert ca. '+exact(p.rain):'');
 if(p.balance||p.periods?.length||p.localHours?.length||p.intervals?.length){
  const periods=p.periods||[p],partial=partialPeriodRain(periods);
  return dayCardRain({rain:NaN,periods},{withSnow:false})+(includeCalculation&&partial.amount>0?' · Rechenwert ca. '+exact(partial.amount):'');
 }
 return forecastAmountText(p.rain);
}
function periodRainSourceItems(p){
 const detail=periodRainDetailAmount(p),compact=periodRainDetailAmount(p,false);
 return detail===compact?[]:[['Niederschlag · Rechenwert',detail]];
}
function periodDetailHTML(p,j,chance,details,levels={},now=Date.now()){
 const humidity=Number.isFinite(p.rh2)?p.rh2:periodDetailMean(p,frameHumidity),dew=Number.isFinite(p.dew)?p.dew:periodDetailMean(p,f=>frameVal(f,'dew'));
 const comfort=modelComfort(periodDisplay(p,'mean'),p.wind,humidity),wet=periodWetHours(p),snowWater=periodSnowfallWater(p);
 const wetText=Number.isFinite(wet)?(wet>0?'≈ ':'')+(wet>0?wetDurationText(wet):'0 h')+' von '+p.duration+' h':Number.isFinite(p.rain)?'Zeitlicher Verlauf nicht ausreichend aufgelöst':'—';
 const temperature=representativeSectionTemperature(p,j,now);
 const tempStatus=temperature?.source?.includes('unvollständige')?' · Teilwerte':/Schätzung|geschätzt|interpoliert/i.test(temperature?.source||'')?' · geschätzt':'';
 const items=[['Temperatur · '+sectionTemperatureLabels[j],temperature?temperatureText(temperature.value)+' °C'+tempStatus:'—'],['Niederschlagsart',p.rain===0?'Kein Niederschlag':representativeWeatherDisplay(p.weather)?.condition||'—'],['Neuschnee ('+p.duration+' h)',snowfallRangeText(p)],['Niederschlagsmenge (Wasseräquivalent)',periodRainDetailAmount(p,false)],['Wind (Mittel)',localFormat(p.wind,0)+' km/h'],['Windrichtung (Mittel)',periodWindDirection(p)],['Böen (max.)',gustSummaryText(p)],...warningDetailItems(levels)];
 const technical=[['Temperaturquelle',liveEscape(temperature?.source||'Keine passenden Daten')],['Phasengrundlage',liveEscape(p.weather?.source||'Keine belastbare Phasengrundlage')],...periodRainSourceItems(p),...snowfallCoverageDetail(p),...historicalWinterDetails(p),...fusedSnowEstimateDetail(p),...snowModelEstimateDetail(p),[chance.label,chance.value],['Niederschlagsdauer (≥ 0,1 mm/h)',wetText],['Gefühlt (Näherung)',Number.isFinite(comfort.value)?temperatureText(comfort.value)+' °C':'Kein gültiger Index'],['Relative Feuchte (Mittel)',localFormat(humidity,0)+' %'],['Taupunkt (Mittel)',temperatureText(dew)+' °C'],['Luftdruck NN (Mittel)',localFormat(p.slp,0)+' hPa'],['Bewölkung (Mittel)',localFormat(p.cloud,0)+' %']];
 if(snowWater>0)technical.push(['Schneefall (Wasseräquivalent)',forecastAmountText(snowWater)]);
 if(availableGustSummary(p).unverified)technical.push(['Böen · Datenqualität','Meldeintervall teils nicht belegt']);
 return '<section class="period-detail-panel" id="period-details"><div class="period-detail-heading"><h3>'+forecastPeriodNames[j]+' – '+(representativeWeatherDisplay(p.weather)?.condition||'Wetterdetails')+'</h3><button type="button" data-close-period aria-label="Zeitabschnitt schließen">×</button></div><p class="small muted period-detail-time">'+localIntervalLabel(p.start,p.end)+' Uhr</p>'+(sectionTimeCopy(p,now)?'<p class="small muted">'+sectionTimeCopy(p,now)+'</p>':'')+'<div class="hour-detail period-detail-grid">'+details(items)+'</div><details class="hourly-info period-source-details"><summary>ⓘ Quellen und Details</summary><div class="hour-detail period-detail-grid">'+details(technical)+'</div><p>'+liveEscape(chance.note||'Maximale Intervallwahrscheinlichkeit, nicht die Wahrscheinlichkeit für den gesamten Zeitabschnitt.')+' Niederschlagsdauer aus Radar- und Modellintervallen, kein minutengenauer Ereignisbeginn. Mengenklassen beruhen auf ungerundeten Werten. Wenn die mögliche Neuschneemenge mehrere Klassen umfasst, wird sie als unsicher gekennzeichnet. — = keine passenden Daten. Fehlende Parameter bleiben offen.</p><p>'+liveEscape('Allgemeine Zeitabschnittsdaten: '+(p.model||'Kein Modell verfügbar')+(p.radarUsed?' · RV-Niederschlag':''))+'</p><p class="forecast-origin">'+liveEscape('Temperaturdaten: '+periodTemperatureOrigin(p))+'</p></details></section>';

}
function actualAmount(v){return !Number.isFinite(v)||v<0?'—':v>0&&v<.01?'Unter 0,01 l/m²':localFormat(v,2)+' l/m²'}
function balanceTemperatureValue(sample){
 if(!Number.isFinite(sample?.temperature))return 'Keine Daten';
 const origin={direct:'Stationsmessung',observation:'Beobachtungsanalyse',estimate:'Lokale Schätzung',analysis:'Modellgestützte Analyse'}[sample.kind]||'Quelle nicht ausgewiesen';
 return temperatureText(sample.temperature)+' °C · '+origin;
}
function balancePanel(b){if(!b)return '';return '<section class="panel"><div class="section-head"><div><h2>Heutige Wetterbilanz</h2></div></div><div class="hour-detail"><div class="detail-item">Bisher gefallen<b>'+actualAmount(b.observed)+(b.complete?'':' · Teilmenge')+'</b></div><div class="detail-item">Noch erwartet<b>'+forecastAmountText(b.remaining,'l/m²')+'</b></div><div class="detail-item">Höchster verfügbarer Ortswert<b>'+balanceTemperatureValue(b.actualHi)+'</b></div><div class="detail-item">Tiefster verfügbarer Ortswert<b>'+balanceTemperatureValue(b.actualLo)+'</b></div></div><details class="hourly-info"><summary>ⓘ Datenstand</summary><p>DWD RADOLAN RW / RY · '+(b.covered?'Datenstand '+localTime(b.through,{hour:'2-digit',minute:'2-digit'})+' Uhr · '+(b.complete?'vollständig bis zum letzten Intervall':'Teilmenge · Datenlücken'):'Noch keine Messsumme verfügbar')+' · Laufendes 5-Minuten-Intervall ist in der Restprognose enthalten. Temperaturwerte gelten nur für die verfügbaren Zeitpunkte; der tatsächliche Höchst- oder Tiefstwert kann abweichen.</p></details></section>'}
function observedSnowDepthDetail(point,now){
 const label='Schneehöhe · letzte Stationsmessung';
 const measurement=globalThis.WeatherObservation?.snowDepthAt?.(point,observationHeight(point),now);
 if(!measurement)return [label,'—','cm','Keine passende Stationsmessung verfügbar (max. 26 Stunden alt)'];
 const time=localTime(measurement.time,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 return [label,localFormat(measurement.value,1),'cm',liveEscape('DWD SYNOP · '+measurement.station+' · '+time+' Uhr · '+measurement.distance+' m Entfernung')];
}
function observedVisibilityDetail(point,now){
 const label='Sichtweite · Stationsmessung';
 const s=globalThis.WeatherObservation?.current?.(point,observationHeight(point),now)?.visibility;
 if(s?.provenance!=='station'||!Number.isFinite(s.value)||s.value<0||!Number.isFinite(s.time)||s.time>now||now-s.time>60*60000)
  return [label,'—','m','Keine zeitnahe Sichtweitenmessung einer passenden Station'];
 return [label,localFormat(s.value,0),'m',liveEscape(s.source+' · '+localTime(s.time,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' Uhr · Wert an der Messstation')];
}
function liveContextDescription(point,now){
 const sample=activeLiveContextSample(point,now),values=sample&&liveContextValues.get(sample);
 if(!values)return 'Modellwerte laden, sofern für den Ort und aktuellen Analysezeitpunkt verfügbar.';
 const measurement=v=>Number.isFinite(v)?localFormat(v)+' m':'nicht verfügbar';
 return 'DWD ICON-D2-RUC · Modellanalyse (+0 h) · '+localTime(sample.run,{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+
  ' Uhr. Modell-Sichtweite: '+measurement(values.visibility)+'. Hauptwolkenuntergrenze: '+measurement(values.ceiling)+
  (Number.isFinite(values.ceiling)?' über dem Meeresspiegel.':'.')+
  (liveCeilingAboveModelGround(values.ceiling,sample.modelElevation)===null?' Abstand zum Modellgelände nicht belastbar.':
   ' Abstand zum Modellgelände derselben Zelle: '+measurement(liveCeilingAboveModelGround(values.ceiling,sample.modelElevation))+'.')+
  ' Keine Messung und kein Nachweis für Nebel.';
}
function liveContextHTML(point,now,wasOpen){
 const optedIn=liveContextOpenKey===pointKey(point),sample=optedIn&&activeLiveContextSample(point,now),hasData=sample&&liveContextValues.has(sample);
 const loading=pointKey(point)===liveContextClickLoadingKey;
 const note=loading?'Aktuellen Modellkontext laden …':optedIn?liveContextDescription(point,now):'Nur bei Bedarf laden. Keine Messung und keine Warnung.';
 return '<details class="hourly-info" id="ruc-context-panel" '+(loading||optedIn&&wasOpen?'open':'')+'><summary>Modellkontext zu Sicht und Wolken</summary><p id="ruc-context-result" role="status"'+(hasData?' data-loaded="yes"':'')+'>'+liveEscape(note)+
  '</p><button id="ruc-context-fetch" class="btn" type="button" aria-controls="ruc-context-result">ICON-D2-RUC-Modellwerte laden</button></details>';
}
function weatherDetailItemsHTML(items){return items.map(([label,value])=>{const rain=label.startsWith('Niederschlagsmenge');return '<div class="detail-item'+(rain?' detail-item--rain-amount':'')+'">'+(rain?'<span class="weather-detail-label">'+label+'</span>':label)+'<b>'+value+'</b></div>';}).join('');}
function renderRealWeather(){
 refreshObservations();
 const oldScroll=document.querySelector('#weather-left .hour-scroll')?.scrollLeft||0;
 const openGroups=[...document.querySelectorAll('#weather-right details.parameter-group')].map(d=>d.open),contextWasOpen=el('ruc-context-panel')?.open;
 const point=homeLocationPoint(location);restorePointWeather(point);restoreQuickWeather(point);
 const now=Date.now(),f=currentGridFrame(point,now),radar=pointRadarAt(point,now),phaseDetail=localRadarPhaseDetail(f,radar,point,now);
 const live=liveLocalWeather(f,point,now),current=currentHourState(f,radar,point,now,live);prefetchLiveFogContext(point,now,radar);
 renderedHourSignature=currentHourSignature(current);
 const days=forecastCalendarDays(point,now,current,LOCATION_FORECAST_DAYS);
 // Preserve the existing warning horizon; distant forecast rows are trends.
 const elevation=warningElevation(point),warnings=localWarnings(days.slice(0,7),now,elevation,point);
 const levelsFor=p=>warningSymbolLevels(warnings,Math.max(now,p.start),p.end);
 const graphicFor=p=>{const evidence=weatherSymbolEvidence(p,point,now),stormFraction=warningSymbolEventFraction(warnings,p.start,p.end,'storm'),forecastStorm=forecastStormSymbolEvidence(p,point,now);return {...evidence,stormFraction,forecastStorm};};
 const withoutSymbolWarnings=ws=>ws.filter(w=>w.kind!=='wind'&&w.kind!=='storm');
 globalThis.WeatherWarningSystem?.refreshPoint?.(point);
 const last=live.temp2.kind==='missing'?lastLocalAnalysis(point,now):null,source=last?'Letzter bekannter Wert · nicht aktuell':liveKind(live.temp2)+' · Werte mit eigener Datenzeit';fetchLiveAnalysis(point);
 const temp=frameVal(f,'temp2'),wind=frameVal(f,'wind'),dew=frameVal(f,'dew');
 const humidity=frameHumidity(f);
 const comfort=modelComfort(temp,wind,humidity);
 const solar=localSolarTimes(point,now);
 const next=hourlyForecast(days,now,point,current);selectedHour=Math.min(selectedHour,next.length-1);
 const upcoming1=hourlyRainWindow(next,now,now+HOUR_MS),upcoming2=hourlyRainWindow(next,now,now+2*HOUR_MS),upcoming6=hourlyRainWindow(next,now,now+6*HOUR_MS),upcoming24=hourlyRainWindow(next.at(-1)?.end<now+24*HOUR_MS?[...next,localPrecipitationHour(point,next.at(-1).end,now)]:next,now,now+24*HOUR_MS),hasRV=next.slice(0,3).some(h=>h.radarUsed);
 const upcomingSnow1=displaySnowWindow(next,now,now+HOUR_MS),upcomingSnow2=displaySnowWindow(next,now,now+2*HOUR_MS);
 const freshSnowHint=(cm,end)=>cm?.[1]>0&&(cm[0]>0||next.some(h=>h.start<end&&h.end>now&&/schnee/.test(h.weather?.icon||'')))?'<span class="small">'+displaySnowRange(cm)+' Neuschnee</span>':'';
 const hero='<section class="panel hero"><div class="hero-head"><span class="tag">'+liveHeroTag(live.temp2,last)+'</span></div><div class="hero-weather">'+liveHeroWeatherHTML(f,radar,point,now,live)+'</div><div class="metrics">'+liveMetricsHTML(live,point,now,current.windForecast)+'</div><div class="hour-detail hero-precip"><div class="detail-item">Nächste 60 Min.<b>'+forecastAmountText(upcoming1)+'</b>'+freshSnowHint(upcomingSnow1,now+HOUR_MS)+'</div><div class="detail-item">Nächste 120 Min.<b>'+forecastAmountText(upcoming2)+'</b>'+freshSnowHint(upcomingSnow2,now+2*HOUR_MS)+'</div></div>'+(hasRV?'':'<div class="hero-precip-source">Nur Modellprognose</div>')+'<details class="hero-sources"><summary>ⓘ Datenstand & Quellen</summary><div class="live-source-list">'+liveSourceDetails(live,point,now,current.weather,radar,current.windForecast)+'</div><p>Niederschlagsprognose: '+(hasRV?'DWD RV + Modell · '+localTime(Date.parse(radarNowcastData.time),{hour:'2-digit',minute:'2-digit'}):'Modell · kein aktueller RV-Nowcast')+'</p></details></section>';
 const night=upcomingNight(days,now),nightHint=Number.isFinite(night.lo)?'<p class="small muted night-summary"><b>Nachtminimum: '+temperatureText(night.lo)+' °C</b> · '+localTime(night.start,{day:'2-digit',month:'2-digit'})+' · '+localIntervalLabel(night.start,night.end)+' Uhr</p>':'';
 const details=weatherDetailItemsHTML;
 const detail=a=>{const h=a.frame,shown=a.currentHour?currentWeatherDisplay(a.weather):a.weather,read=id=>readHourWeatherField(a,id),model=a.model&&h?liveEscape(a.model+' · '+localTime(Date.parse(h.d.run),{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+(now-Date.parse(h.d.run)>6*HOUR_MS&&a.model==='ICON-D2'?' · älterer Lauf':'')):'—';
 const detailRain=currentHourRainDetail(a,now);
 const rain=Number.isFinite(detailRain.amount)?forecastAmountText(detailRain.amount)+(detailRain.restOnly?' · Rest':''):'—',probability=hourPrecipProbability(a,now),probabilityItem=['<span aria-label="Niederschlagswahrscheinlichkeit">Niederschlags­chance</span>',Number.isFinite(probability)?localFormat(probability,0)+' %':'—'];
 const values=details([['Temperatur',temperatureText(a.currentHour?a.temperatureDisplay?.value:a.temperature)+' °C'],['Wetter',liveEscape(shown?.condition||'—')],['Niederschlagsmenge',rain],...(Number.isFinite(probability)?[probabilityItem]:[]),['Neuschnee',snowfallRangeText(a)],[a.currentHour?'Schneehöhe · letzte Messung':'Schneehöhe · Modell (Stundenende)',localFormat(a.currentHour?globalThis.WeatherObservation?.snowDepthAt?.(point,elevation,now)?.value:read('snowdepth'),0)+' cm'],['Wind',localFormat(read('wind'))+' km/h'+hourWindForecastLabel(a,'wind')],['Böen',localFormat(read('gust'))+' km/h'+hourWindForecastLabel(a,'gust')+(a.historicalGust?.unverified?' · Zeitbezug unklar':'')],...warningDetailItems(levelsFor(a)),['Windrichtung',plainWindDirection(read('winddir'),read('wind'),true)+hourWindForecastLabel(a,'winddir')]]);
 const moreValues=details([...(Number.isFinite(probability)?[]:[probabilityItem]),['Taupunkt',temperatureText(read('dew'))+' °C'],['Feuchte',localFormat(read('rh2'))+' %'],['Bewölkung',localFormat(read('cloud'))+' %'],['Luftdruck',localFormat(read('slp'))+' hPa'],...(a.historicalGust?.unverified?[['Böen · Datenqualität','Meldeintervall nicht belegt']]:[])]);
 const sources=[...snowfallCoverageDetail(a),...historicalWinterDetails(a),...fusedSnowEstimateDetail(a),...snowModelEstimateDetail(a),['Modell',model],['Temperatur',liveEscape(a.currentHour?a.temperatureDisplay?.source||'Keine aktuelle Ortsanalyse':temperatureHourOrigin(a))],['Wetter',liveEscape(a.weather?.source||'Modell')],...(a.currentHour?Object.entries(a.currentWindForecast||{}).map(([id,v])=>[({wind:'Wind',winddir:'Windrichtung',gust:'Böen'})[id],liveEscape(v.source)]):[]),...(a.nowcastAdjusted?[['Kurzfristkorrektur','Örtliche Analyse + Modelltrend (abklingend bis 4 h, Schätzung)']]:[]),['Niederschlag',liveEscape(a.rainSource||'—')],...(a.currentHour?[['Radar',Number.isFinite(a.observedRate)?precipitationRateText(a.observedRate)+' mm/h':'—']]:[])];
 return '<div class="hour-detail-heading">'+localIntervalLabel(a.start,a.end)+' Uhr'+(a.currentHour?' · Jetzt':'')+'</div>'+values+'<details class="hourly-info hour-source-details"><summary>ⓘ Quellen und Details</summary><div class="hour-detail">'+moreValues+'</div>'+sources.map(([key,value])=>'<p><b>'+key+':</b> '+value+'</p>').join('')+'</details>';};
 const hourly='<section class="panel hourly"><div class="section-head"><div><h2>Stundenverlauf</h2></div><span class="badge">24 h</span></div>'+nightHint+'<div class="hour-scroll">'+next.map((a,i)=>'<button class="hour '+(selectedHour===i?'active':'')+'" data-hour="'+i+'" aria-pressed="'+(selectedHour===i)+'"><span class="hour-time">'+localIntervalLabel(a.start,a.end).replace(/:00/g,'')+' Uhr</span>'+ (summaryWeatherIcon(a.currentHour?currentWeatherDisplay(a.weather):a.weather,a.currentHour?a.currentSamples?.gust?.value:readHourWeatherField(a,'gust'),levelsFor(a),a.currentHour?currentWeatherSymbolEvidence(live,radar,point,now,a.weather):graphicFor(a))||'<span class="hour-empty">—</span>')+'<strong>'+temperatureText(a.currentHour?a.temperatureDisplay?.value:a.temperature)+'°</strong><span class="rain">'+(a.currentHour?'<small class="snow-label">'+(a.temperatureSample?'Jetzt':a.temperatureDisplay?.kind==='stale'?'Letzte Ortsanalyse · nicht aktuell':'Keine aktuelle Temperatur')+'</small>'+liveEscape(currentWeatherDisplay(a.weather).condition):forecastPrecipText(a,'',true))+'</span>'+hourOverviewHTML(a,now)+'</button>').join('')+'</div><details class="hourly-info"><summary>ⓘ Prognoseinformationen</summary><p>— bedeutet: kein verlässlicher Wert vorhanden. Niederschlagsrisiko wird nur bei einer ausdrücklich verfügbaren stündlichen Modellwahrscheinlichkeit gezeigt. Für die laufende Stunde wird kein Prozentwert aus Messungen abgeleitet.</p><p>Die laufende Stunde übernimmt Temperatur und Wetterzustand aus der aktuellen Ortsanalyse bzw. dem Radar. Die nächsten zwei Stunden verwenden bei frischer Ortsanalyse die volle Abweichung zum Modell. Bis vier Stunden klingt die Korrektur ab; echte Modelltrends bleiben erhalten. Niederschlags-Stundensummen bleiben Prognosen (Radar-Nowcast + Modell), keine Messsummen.</p>'+(!next.every(a=>Number.isFinite(a.rain))?'<p>Stundenmengen aus DWD-Radarprognose und stündlichen Modellwerten, soweit vollständig verfügbar. Temperatur zwischen gröberen Modellzeitpunkten zeitlich interpoliert; keine erfundenen Stundenmengen.</p>':'')+'</details><div class="hour-detail" id="hour-detail">'+detail(next[selectedHour])+'</div></section>';
 document.querySelector('#page-weather .main-grid')?.classList.add('weather-overview');
 el('weather-left').innerHTML=hero+hourly+homeMapCards('radar');
 const dayExtremes=days.flatMap(d=>[periodDisplay(d,'lo'),periodDisplay(d,'hi')]).filter(Number.isFinite),rangeMin=dayExtremes.length?Math.min(...dayExtremes):NaN,rangeSpan=dayExtremes.length?Math.max(...dayExtremes)-rangeMin:NaN;
 const selectedDayChances=days[openDay]?.periods.map(p=>periodPrecipChance(p,point,now))||[];
 const dayItems=days.map((d,i)=>{const coverage=i===0?(d.highIncomplete?'Temperaturdaten unvollständig':d.highEstimated?'Temperatur aus Ortsanalyse/Schätzung':d.futureDaytimeCount?'Mit Temperaturprognose':''):i===LOCATION_FORECAST_DAYS-1?forecastDayCoverage(d):d.lowIncomplete&&Number.isFinite(d.lo)?'Temperaturdaten unvollständig':'';const uncertainty=[i===2||i===6?forecastDayUncertainty(i):'',i===0?'':coverage].filter(Boolean).join(' · ');const dayGraphic=graphicFor(d),representative=dailySummaryWeather(d,now,dayGraphic),dayLevels=levelsFor(d),icon=coverage&&i===LOCATION_FORECAST_DAYS-1?null:summaryWeatherIcon(representative,d.gust,dayLevels,dayGraphic),dayWarnings=warnings.filter(w=>w.start<d.end&&w.end>d.start),models=[...new Set(d.periods.map(p=>p.model).filter(Boolean))];
  const chances=openDay===i?selectedDayChances:[];
  const blocks=openDay===i?d.periods.map((p,j)=>'<button type="button" class="period period-toggle '+(openPeriod===j?'period-active':'')+'" data-period="'+j+'" aria-expanded="'+(openPeriod===j)+'"'+(openPeriod===j?' aria-controls="period-details"':'')+'><b>'+forecastPeriodNames[j]+'</b><span class="small muted">'+localIntervalLabel(p.start,p.end)+' Uhr</span>'+ (summaryWeatherIcon(p.weather,p.gust,levelsFor(p),graphicFor(p))||'<span class="hour-empty">—</span>')+'<span class="period-condition">'+liveEscape(representativeWeatherDisplay(p.weather)?.condition||'Wetter nicht verfügbar')+'</span>'+sectionTemperatureHTML(p,j,now)+'<span class="rain">'+forecastPrecipAmounts(p,{withSnow:true})+'</span>'+(periodCardChance(p,chances[j])?'<span class="small muted period-chance">'+periodCardChance(p,chances[j])+'</span>':'')+periodWarningBadge(withoutSymbolWarnings(dayWarnings.filter(w=>w.start<p.end&&w.end>p.start)))+ui('chevron',16,'period-chevron')+'</button>').join(''):'';
  const periodPanel=openDay===i&&openPeriod>=0?periodDetailHTML(d.periods[openPeriod],openPeriod,chances[openPeriod],details,levelsFor(d.periods[openPeriod]),now):'';
  const dailyDetails=details([['Neuschnee ('+d.duration+' h)',snowfallRangeText(d)],['Niederschlag ('+d.duration+' h · Wasseräquivalent)',periodRainDetailAmount(d,false)],['Wind (Mittel)',localFormat(d.wind)+' km/h'],['Böen (Maximum)',gustSummaryText(d)]]);
  const dailySources=details([['Phasengrundlage',liveEscape(representative?.source||'Keine belastbare Phasengrundlage')],...periodRainSourceItems(d),...snowfallCoverageDetail(d),...historicalWinterDetails(d),...fusedSnowEstimateDetail(d),...snowModelEstimateDetail(d),['Niederschlagsquelle',d.balance?'DWD RW / RY + RV / Modell':d.periods.some(p=>p.radarUsed)?'DWD RV + Modell':'Modell'],['Modelle',liveEscape(models.join(' / ')||'Keine Daten')+(d.blended?' · Modellmittel':d.temperatureMapped?' · Rasterabbildung':d.temperatureNative?' · Originalraster':' · Modellraster')],['Tagestiefstwert (00–24 Uhr)',temperatureText(periodDisplay(d,'lo'))+' °C'+temperatureExtremeTime(d.minHour)+((d.balance?d.highIncomplete:d.lowIncomplete)&&Number.isFinite(d.lo)?' · Teilwerte':'')],['Tageshöchstwert (00–24 Uhr)',temperatureText(periodDisplay(d,'hi'))+' °C'+temperatureExtremeTime(d.maxHour)+(d.highIncomplete?' · Teilwerte':'')+(d.balance?(d.highEstimated?' · örtliche Analyse/Schätzung':'')+(d.futureDaytimeCount?' · mit Restprognose':''):'')],['Luftdruck (Mittel)',localFormat(d.slp)+' hPa'],['Bewölkung (Mittel)',localFormat(d.cloud)+' %'],...(availableGustSummary(d).unverified?[['Böen · Datenqualität','Meldeintervall teils nicht belegt']]:[])]);

  const lo=periodDisplay(d,'lo'),hi=periodDisplay(d,'hi'),range=dayTemperatureRange(lo,hi,rangeMin,rangeSpan);
  return '<button class="day real-day" data-day="'+i+'" aria-expanded="'+(openDay===i)+'" aria-description="'+liveEscape(forecastDayUncertainty(i))+'"><div><div class="dayname">'+(i===0?'Heute':localTime(d.start,{weekday:'long'}))+periodWarningBadge(icon?dayWarnings.filter(w=>!(w.kind==='wind'&&dayLevels.wind)&&!(w.kind==='storm'&&(dayLevels.storm>=3||/gewitter/.test(representative?.icon||'')))):dayWarnings,true)+'</div><div class="daydate">'+localTime(d.start,{day:'2-digit',month:'2-digit'})+dayCardRain(d)+'</div>'+(uncertainty?'<div class="small muted">'+uncertainty+'</div>':'')+'<span class="day-model" hidden>'+(models.join(' / ')||'Keine Daten')+(d.blended?' · Modellmittel':d.temperatureMapped?' · Rasterabbildung':d.temperatureNative?' · Originalraster':' · Modellraster')+'</span></div><span class="day-icon">'+(icon||'—')+'</span><div class="tempgroup">'+forecastTemperature(lo,'low',i===0?(d.highIncomplete||d.highEstimated):d.lowIncomplete,'Tagestiefstwert')+range+forecastTemperature(hi,'high',i===0&&(d.highIncomplete||d.highEstimated),'Tageshöchstwert')+'</div>'+ui('chevron',18,'chev')+'</button>'+(openDay===i?'<div class="day-open">'+warningEventCards(warnings,d.start,d.end).map(warningLine).join('')+'<div class="period-grid">'+blocks+'</div>'+periodPanel+'<div class="hour-detail">'+dailyDetails+'</div><details class="hourly-info"><summary>ⓘ Prognoseinformationen</summary><div class="hour-detail">'+dailySources+'</div><p class="day-summary">Zeitabschnitt antippen für Details. Heute beziehen sich Tiefst- und Höchstwert auf den lokalen Kalendertag: verfügbare Ortsbeobachtungen oder gekennzeichnete Analysen bis jetzt und nur noch zukünftige Restprognosen. Vergangene Prognosen ergänzen keine Beobachtungslücken. Die vier Werte zeigen das Nachttief, 09 Uhr, das Nachmittagshoch und 21 Uhr. Die Tageskarte nennt bei Datenlücken nur die belegte Teilmenge. Das Tagessymbol zeigt das überwiegende Wetter, bei lückenhaften historischen Wetterzuständen vor allem die Restprognose. Für Folgetage: Tagestiefst- und Tageshöchstwert über den lokalen Kalendertag. Das Nachtminimum ist separat. — = Eingangsdaten fehlen. Extremwerte zwischen den verfügbaren Zeitpunkten können abweichen. Die Millimeterangabe enthält das Wasseräquivalent aller Niederschlagsarten. Neuschnee in Zentimetern ist eine separate Höhenangabe und wird nicht addiert. Die Mengenklassen werden für Tag und Abschnitte separat aus den ungerundeten Summen bestimmt; die angezeigten Klassengrenzen sind daher nicht addierbar.</p></details>'+(!Number.isFinite(d.rain)?'<p class="small muted">Tagesmenge erst bei vollständiger Datenabdeckung.</p>':'')+'</div>':'');});
 const m=(label,id,unit,desc='Modell')=>{const sample=currentParameterAt(id,point,now,f,fields[id]?.interval||0);return [label,displayValue(sample.value,unit),unit,sample.frame?currentSource(sample.frame)+' · '+(sample.derived?'Berechnet / Näherung':desc):'Nicht verfügbar']}, groups=[['Temperatur & Feuchtigkeit','sun',[['Temperatur',temperatureText(temp),'°C','Ortsraster'],['Gefühlte Temperatur (Näherung)',temperatureText(comfort.value),'°C',comfort.label],['Taupunkt',temperatureText(dew),'°C','Ortsraster'],['Taupunktdifferenz',localFormat(Number.isFinite(temp)&&Number.isFinite(dew)?Math.max(0,temp-dew):NaN),'K','T minus Taupunkt · berechnet'],['Relative Feuchtigkeit',localFormat(humidity),'%','Berechnet'],m('Oberflächentemperatur','tground','°C'),m('Temperatur (850 hPa)','t850','°C'),m('Lufttemperatur (5 cm)','ground','°C')]],['Niederschlag & Schnee','drop',[['Nächste 6 Stunden',forecastAmountText(upcoming6),'','Radar-Nowcast + Modell · rollierender Zeitraum'],['Nächste 24 Stunden',forecastAmountText(upcoming24),'','Stundensummen · nur bei vollständiger Abdeckung'],['Niederschlagsart',phaseDetail.name,'',phaseDetail.source],['Niederschlag (Radar · 5 min)',localFormat(radar?.amount,2),'mm',radar?(radar.instantaneous?'Keine gemessene 5-min-Summe · ':'')+(radar.source||'DWD RY')+' · '+localTime(radar.time,{hour:'2-digit',minute:'2-digit'}):'Nicht verfügbar'],['Niederschlagsintensität (Radar)',precipitationRateText(radar?.rate),'mm/h',radar?(radar.source||'DWD RY')+' · '+(radar.instantaneous?'Momentanrate':'5-min-Mittel'):'Nicht verfügbar'],m('Niederschlagsrate (Modell)','rainrate','mm/h','Mittel über Modellintervall'),m('Schneefallgrenze','snowline','m'),m('Nullgradgrenze','freezing','m'),observedSnowDepthDetail(point,now),m('Schneehöhe · Modell','snowdepth','cm'),['Neuschnee heute',snowfallRangeText(days[0]),'',containsFusedSnow(days[0])?'Berechnet · RADOLAN / RV / Modell, getrennte Datenzeiten':'Modell · Tagesmenge'],m('Schneetemperatur','tsnow','°C'),m('Schneewasseräquivalent (SWE)','snowWater','mm','Wasseräquivalent der Schneedecke'),m('Schneedichte','snowDensity','kg/m³','Modellfeld, soweit vorhanden'),m('Niederschlagswahrscheinlichkeit','pop','%'),m('Konvektiver Niederschlag · 24 h','conv','mm'),m('Stratiformer Niederschlag · 24 h','strat','mm')]],['Wind & Luftdruck','wind',[['Windgeschwindigkeit',localFormat(wind),'km/h'],['Windstärke',localFormat(windBeaufort(wind),0),'Bft','Aus 10-m-Modellwind umgerechnet'],m('Windböen','gust','km/h'),m('Wind · 100 m','wind100','km/h'),['Windrichtung',localFormat(frameVal(f,'winddir')),'°','Ortsraster'],['Luftdruck (NN)',localFormat(frameVal(f,'slp')),'hPa','Ortsraster']]],['Wolken, Nebel & Sicht','eye',[liveDetailValue('Gesamtbewölkung',live),observedVisibilityDetail(point,now),m('Sichtweite · Modell','visibility','km'),m('Konvektive Wolkenbasis','cloudbase','m'),m('Konvektive Wolkenobergrenze','cloudtop','m'),m('Niederschlagbares Wasser','pwat','mm')]],['Sonne & Strahlung','sun',[['Sonnenaufgang',solar?.rise?localTime(solar.rise,{hour:'2-digit',minute:'2-digit'}):'—','Uhr','Für den ausgewählten Ort astronomisch berechnet'],['Sonnenuntergang',solar?.set?localTime(solar.set,{hour:'2-digit',minute:'2-digit'}):'—','Uhr','Für den ausgewählten Ort astronomisch berechnet'],['Tageslänge',solar?Math.floor(Math.round(solar.hours*60)/60)+' h '+Math.round(solar.hours*60)%60+' min':'—','','Astronomisch berechnet'],solarDetail('sunshine',point),solarDetail('solar',point),m('Sonnenstunden (Prognose)','sunhours','h'),m('UV-Index','uv',''),m('Globalstrahlung (Prognose)','radiation','W/m²','Intervallmittel')]],['Wolkenschichten · Modell','eye',coherentModelCloudDetails(point,now,f)]]; /* Full expert catalogue remains available in the Experten tab. */
 el('weather-right').innerHTML='<section class="panel forecast"><div class="section-head"><div><h2>14-Tage-Prognose</h2></div></div>'+dayItems.join('')+'</section><section class="panel home-risk" id="home-risk-outlook" aria-labelledby="home-risk-title"></section>'+homeWarnings(warnings)+balancePanel(days[0].balance)+'<section class="panel parameter-panel"><h2>Wetter im Detail</h2><details class="hourly-info"><summary>ⓘ Dateninformationen</summary><p>Beobachtungsanalyse aus mehreren DWD-Messorten; modellgestützte Analyse ist separat markiert. Böen und Datenzeit je Quelle. — = kein zeitnaher Wert.</p></details>'+liveDetailGroups(groups,live,current.windForecast).map(parameterGroup).join('')+liveContextHTML(point,now,contextWasOpen)+'<button type="button" class="expert-shortcut" id="go-home-expert">Expertenanalyse öffnen <span>Alle vertikalen Profile, Scherungswerte und Gewitterparameter ›</span></button></section>'+homeMapCards('other')+'<details class="hourly-info"><summary>ⓘ Datenquellen</summary><p class="demo-note">Quellen: DWD Open Data (SYNOP, RADOLAN RW / RY, HYMEC-NG; ICON-D2-RUC als modellgestützte Analyse; Radar-Rückfallquelle: Bright Sky / DWD RV), ECMWF IFS / AIFS Open Data (CC BY 4.0, © ECMWF), NOAA GFS; Daten gerastert und aufbereitet. Warnhinweise: automatische Basisstufen aus den Ortsprognosen, keine amtlichen Warnungen.</p></details>';

 renderHomeRiskOutlook(days,warnings,now);
 deferHomeMaps();fetchLocationForecast(point);cachePointWeather(point);
 const goWarn=el('go-local-warning');if(goWarn)goWarn.onclick=()=>setPage('warnings');
 const expertShortcut=el('go-home-expert');if(expertShortcut)expertShortcut.onclick=()=>setPage('expert');
 const modelContextButton=el('ruc-context-fetch');
 if(modelContextButton)modelContextButton.onclick=async()=>{
  const key=pointKey(point);if(liveContextClickLoadingKey===key)return;liveContextOpenKey=key;liveContextClickLoadingKey=key;modelContextButton.disabled=true;
  const result=el('ruc-context-result');delete result.dataset.loaded;result.textContent='Aktuellen Modellkontext laden …';
  const values=await requestLiveContext(point);
  if(liveContextClickLoadingKey===key)liveContextClickLoadingKey='';
  if(activePage!=='weather'||pointKey(homeLocationPoint(location))!==key)return;
  // A normal weather refresh may have rebuilt the panel in the meantime.
  const current=el('ruc-context-result'),button=el('ruc-context-fetch');
  if(current){
   current.textContent=values?liveContextDescription(point,Date.now()):'Kein aktueller Modellkontext für diesen Ort verfügbar.';
   if(values)current.dataset.loaded='yes';
   current.parentElement.open=true;
  }
  if(button)button.disabled=false;
 };

 const hourScroll=document.querySelector('#weather-left .hour-scroll');if(hourScroll)hourScroll.scrollLeft=oldScroll;
 document.querySelectorAll('#weather-right details.parameter-group').forEach((d,i)=>{if(i<openGroups.length)d.open=openGroups[i]});
 document.querySelectorAll('#weather-right details.parameter-group summary').forEach(s=>s.addEventListener('click',()=>{if(!s.parentElement.open)fetchPointProfile(point,f)}));if(openGroups.some(Boolean))setTimeout(()=>{if(activePage==='weather'&&pointKey(homeLocationPoint(location))===pointKey(point))fetchPointProfile(point,f)},800);
 document.querySelectorAll('#weather-left [data-hour]').forEach(b=>b.onclick=()=>{
  const i=+b.dataset.hour;if(!next[i])return;selectedHour=i;
  document.querySelectorAll('#weather-left [data-hour]').forEach(n=>{const active=+n.dataset.hour===i;n.classList.toggle('active',active);n.setAttribute('aria-pressed',String(active));});
  el('hour-detail').innerHTML=detail(next[i]);
 });
 document.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{openDay=openDay===+b.dataset.day?-1:+b.dataset.day;openPeriod=-1;renderWeather()});
 // Tapping a time block only updates its panel; no forecast recomputation,
 // background downloads, map rebuild, or loss of scroll position.
 function selectPeriod(j){
  const grid=document.querySelector('.day-open .period-grid'),p=days[openDay]?.periods[j];
  if(!grid||!p)return;
  openPeriod=openPeriod===j?-1:j;
  document.querySelector('#period-details')?.remove();
  grid.querySelectorAll('[data-period]').forEach(b=>{
   const active=+b.dataset.period===openPeriod;
   b.classList.toggle('period-active',active);b.setAttribute('aria-expanded',String(active));
   if(active)b.setAttribute('aria-controls','period-details');else b.removeAttribute('aria-controls');
  });
  if(openPeriod>=0)grid.insertAdjacentHTML('afterend',periodDetailHTML(p,j,selectedDayChances[j],details,levelsFor(p),now));
  bindPeriodClose();grid.querySelector('[data-period="'+j+'"]')?.focus({preventScroll:true});
 }
 function bindPeriodClose(){const close=document.querySelector('[data-close-period]');if(close)close.onclick=()=>selectPeriod(openPeriod)}
 document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>selectPeriod(+b.dataset.period));bindPeriodClose();
}
function initWeatherData(){
 weatherRealEnabled=true;renderWeather();
 const update=()=>{const p=homeLocationPoint(location);refreshRadarClock();fetchLiveAnalysis(p,true);fetchLocationForecast(p);if(activePage==='map'){fetchLiveImagery();if(solarLayers.has(liveLayer))fetchSolar();if(liveLayer==='doppler')fetchDoppler();}else if(activePage==='weather'&&!navigator.connection?.saveData)setTimeout(()=>{if(!document.hidden&&activePage==='weather')fetchSolar()},7500);setTimeout(fetchStationData,3500);setTimeout(fetchRadarNowcast,4500);const now=Date.now();if(p){const bounds=dailyBoundaries(now,0),live=liveLocalWeather(currentGridFrame(p,now),p,now);dailyTemperatureRecord(p,{start:bounds[0],end:bounds[4]},now,live.temp2);saveDailyTemperatureRecord()}if(activePage==='warnings')renderLocalWarnings()};update();
 setInterval(()=>{if(!document.hidden){update();if(activePage==='weather')renderWeather()}},5*60000);
 setInterval(()=>{if(!document.hidden&&['weather','map','warnings'].includes(activePage)){refreshRadarClock();if(activePage==='weather'){const p=homeLocationPoint(location);fetchLiveAnalysis(p);if(!currentGridFrame(p))fetchLocationForecast(p,true);if(!ownRadarFresh(radarPointData,12)&&!ownRadarFresh(operaRadarData,20))fetchBrightRadar();refreshLiveHero()}}},30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){update();if(activePage==='weather'){fetchLiveAnalysis(homeLocationPoint(location),true);renderWeather()}else if(activePage==='warnings')renderLocalWarnings();else if(activePage==='expert')renderRealExpert()}});window.addEventListener('online',()=>{update();if(activePage==='weather')fetchLiveAnalysis(homeLocationPoint(location),true)});
}
let mapCatalogTask=null;
function warmModelCatalog(){if(mapCatalogTask||activePage!=='map'||document.hidden||navigator.connection?.saveData)return;mapCatalogTask=(async()=>{for(const model of ['ICON-D2','ICON-EU','IFS','GFS','AIFS','AIFS-ENS Control','ICON-D2-RUC']){if(document.hidden||activePage!=='map')break;await fetchNativeMapModel(model,false,true);if(model==='ICON-D2'||model==='ICON-EU'){const d=mapModelRuns(model,true).find(d=>d.nativeMap&&Date.now()-Date.parse(d.run)<=modelAgeLimit(model)*HOUR_MS);if(d){const h=futureMapHours(d,fields.temp2)[0];if(h!==undefined)for(const id of ['temp2','wind','rainrate'])if(!nativeFieldsReady(d,fields[id],h))fetchNativeMapFields(d,fields[id],h,false)}}}})().finally(()=>{mapCatalogTask=null})}
function renderRealExpert(){
 const point=homeLocationPoint(location),now=Date.now(),f=currentGridFrame(point,now),opened=[...el('expert-data').querySelectorAll('details')].map(d=>d.open);fetchPointProfile(point,f);fetchLocationTile(point,'ICON-D2-RUC',nativeMapRoot('icon-d2-ruc'));
 el('expert-data').innerHTML='<p class="map-profile-note">Ortsbezogene Modellprofile · Rasterherkunft steht an jedem Modellwert. Zeitpunkt und Modell stehen an jedem Wert. — = Eingangsdaten fehlen.</p>'+realExpertGroups(point,now,f).map(expertParameterGroup).join('')+modelComparison(point,now);
 el('expert-data').querySelectorAll('details').forEach((d,i)=>{if(i<opened.length)d.open=opened[i]});
 document.querySelectorAll('[data-map-layer]').forEach(b=>b.onclick=()=>{const id=b.dataset.mapLayer,sample=currentParameterAt(id,point,now,f,fields[id]?.interval||0);openMapLayer(id,sample.frame?.d.model||f?.d.model,sample.frame)});
 const epsPanel=el('icon-eps-panel');if(epsPanel){const mountEps=()=>{if(epsPanel.isConnected)globalThis.wetterNahEps?.bind(epsPanel,point,()=>activePage==='expert'?homeLocationPoint(location):null)};if(globalThis.wetterNahEps)mountEps();else document.addEventListener('DOMContentLoaded',mountEps,{once:true});}
 document.querySelectorAll('[data-load-model]').forEach(b=>b.onclick=async()=>{b.disabled=true;b.textContent='Lädt …';await fetchLocationTile(point,b.dataset.loadModel,'https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App/generated-native-'+realModelFiles[b.dataset.loadModel]+'/');if(b.isConnected){b.disabled=false;b.textContent=locationRuns(b.dataset.loadModel,point).length?'Geladen':'Noch nicht verfügbar'}});
 updateExpertModelAvailability();checkExpertModels();
}
let expertAvailabilityCheck=0;
function updateExpertModelAvailability(){
 for(const node of document.querySelectorAll('[data-expert-availability]')){
  const model=node.dataset.expertAvailability,now=Date.now(),d=mapModelRuns(model,true).find(x=>x.nativeMap&&Date.parse(x.run)<=now&&mapLeadTime(x,x.hours.at(-1))>now);
  const loading=mapFiles(model).some(f=>nativeMapLoading.has(f)||nativeMapLoading.has(f+'-de'));
  node.textContent=d?'Lauf '+timeText(new Date(d.run))+' · '+(now-Date.parse(d.run)>modelAgeLimit(model)*HOUR_MS?'älterer Lauf':(model==='ICON-D2-RUC'?'Hagelprodukt verfügbar':iconMappedGrid(d)?'Rasterabbildung verfügbar':'Originalraster verfügbar')):loading?'Verfügbarkeit wird geprüft …':expertAvailabilityCheck?'Kein Kartenlauf verfügbar':'Noch nicht geprüft';
 }
}
function checkExpertModels(){
 if(Date.now()-expertAvailabilityCheck<120000)return;expertAvailabilityCheck=Date.now();
 for(const model of [...forecastPriority,'ICON-D2-RUC'])fetchNativeMapModel(model,false,true);
 updateExpertModelAvailability();
}
function realExpertGroups(point,now,f){return expertGroups.map(([title,icon,items])=>[title,icon,items.map(([name,_value,unit,desc])=>{const id=expertMapLinks[name],sample=id?currentParameterAt(id,point,now,f,fields[id]?.interval||0):{value:NaN};const method=sample.derived?(id==='nearGroundContrast'?'Modellprofil · vertikal interpoliert · keine Messung':id==='lcl'?'LCL aus T/Td und Profil · Näherung':['thetae','lapse','lapse7'].includes(id)?'Berechnet aus Druckflächen':['srh01','srh03','stormrel','ehi03'].includes(id)?'Bunkers-Rechtsläufer · 0–6-km-Profil · Näherung': ['lfc','el','cape','cin','li'].includes(id)?'Bodenluftpaket · Druckflächenprofil · Näherung':'Druckflächenprofil · vertikale Näherung'+(Number.isFinite(frameVal(sample.frame,'orog'))?' · Modellgelände':' · Geländehöhe')):(profileFieldNote(sample.frame?.d,sample.frame?.hour,id)?(expertDerivedDescriptions[id]||'Druckflächenprofil')+' · Näherung':expertDerivedDescriptions[id]);return [name,sample.absent?'Keiner':(id==='nearGroundContrast'?localFormat(sample.value,1):['scp','stp','ship','ehi03'].includes(id)?localFormat(sample.value,2):displayValue(sample.value,unit)),sample.absent||id==='nearGroundContrast'&&!Number.isFinite(sample.value)?'':unit,sample.frame?currentSource(sample.frame)+(method?' · '+method:''):expertDerivedDescriptions[id]||desc||'Eingangsdaten fehlen',!sample.derived&&!!fields[id]];})]);}

// Real observation products and model forecasts, with independent clocks.
let realLiveEnabled=false,radarRevision=0,directRadarTime=NaN,radarClockRequest=null;
const radarImages=new Map();
// The radar uses numeric fields only; no WMS image fallback.
let liveImagery=null,liveImageryRequest=null,liveImageryCheck=0;
const liveImageCache=new Map();
let solarData=null,solarRequest=null,solarCheck=0;
function validSolarPacket(p,id,now=Date.now()){const g=p?.grid,t=Date.parse(p?.time),start=Date.parse(p?.start);return g?.nx===481&&g?.ny===411&&g.step===.02&&g.west===5.5&&g.south===47&&g.missing===-32768&&g.scale===(id==='sunshine'?.1:1)&&p.unit===(id==='sunshine'?'min':'W/m²')&&Number.isFinite(t)&&t<=now&&now-t<=3*3600000&&t-start===3600000&&Array.isArray(p.bounds)&&p.bounds.length===4&&p.bounds.every(Number.isFinite)&&typeof p.png==='string'&&p.png.length<4000000&&typeof p.values==='string'&&p.values.length===4*Math.ceil(g.nx*g.ny*2/3)}
function solarValue(p,point){if(!p||!point)return NaN;const g=p.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);if(x<0||y<0||x>=g.nx||y>=g.ny)return NaN;const v=packedCell(p.values,y*g.nx+x);return v===g.missing?NaN:v*g.scale}
function solarDetail(id,point){const p=currentLiveImage(id),v=solarValue(p,point);return Number.isFinite(v)?[id==='sunshine'?'Sonnenschein letzte Stunde':'Globalstrahlung letzte Stunde',localFormat(v),p.unit,'DUETT · Rasteranalyse · '+localTime(Date.parse(p.start),{hour:'2-digit',minute:'2-digit'})+'–'+localTime(Date.parse(p.time),{hour:'2-digit',minute:'2-digit'})]:[id==='sunshine'?'Sonnenschein letzte Stunde':'Globalstrahlung letzte Stunde','—',id==='sunshine'?'min':'W/m²','Keine aktuelle Rasteranalyse']}
function fetchSolar(){if(solarRequest)return solarRequest;if(Date.now()-solarCheck<(currentLiveImage('sunshine')&&currentLiveImage('solar')?600000:120000))return;solarCheck=Date.now();solarRequest=(async()=>{try{const url='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/mobile-solar-data/solar.json.gz?t='+Math.floor(Date.now()/600000),r=await fetch(url,{cache:'default',signal:AbortSignal.timeout(10000)});if(!r.ok)return;const a=await r.arrayBuffer(),b=new Uint8Array(a),d=b[0]===31&&b[1]===139?await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(a));if(d.schema!==1)return;const products={...solarData};let changed=false;for(const id of solarLayers){const p=d.products?.[id],old=products[id];if(validSolarPacket(p,id)&&(!old||Date.parse(p.time)>Date.parse(old.time)||p.time===old.time&&p.values!==old.values)){products[id]=p;changed=true;if(activePage==='map'&&solarLayers.has(liveLayer))prepareLiveImage(id,p)}}if(changed){solarData=products;radarRevision++;refreshPointUI();scheduleMap()}}catch{}})().finally(()=>{solarRequest=null;if(activePage==='map'&&solarLayers.has(liveLayer))scheduleMap()});return solarRequest}
const dopplerRoot='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/doppler-data/';
let dopplerSites=[],dopplerChoice='auto',dopplerRequest=null,dopplerCheck=0;const dopplerPackets=new Map(),dopplerAttempts=new Map();
// Independent additive volume sweep product. The established PCP remains the
// default; a selected elevation is never silently replaced with a PCP image.
const dopplerVolumeRoot='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/';
let dopplerElevationChoice='pcp',dopplerVolumeIndex=null,dopplerVolumeCheck=0,dopplerVolumeRequest=null;
const dopplerVolumeCache=new Map(),dopplerVolumeAttempts=new Map();
function validDopplerVolumeTime(time,now=Date.now()){const t=Date.parse(time);return Number.isFinite(t)&&t<=now&&now-t<=15*60000}
function volumeSweepForSite(index,site,elevation,now=Date.now()){
 if(!site||elevation==='pcp'||!index||!Array.isArray(index.sites))return null;
 const s=index.sites.find(r=>r.site===site);
 if(!s||!Array.isArray(s.sweeps)||s.sweeps.length!==10||new Set(s.sweeps.map(f=>f.index)).size!==10)return null;
 const c=Date.parse(s.cycle),prefix=s.site+'-'+s.cycle.replace(/[-:]/g,'');
 if(!Number.isFinite(c)||c%300000!==0)return null;
 const f=s.sweeps.find(r=>Math.round(r.elevation*10)===Math.round(Number(elevation)*10));
 if(!f||!Number.isInteger(f.index)||f.index<0||f.index>9||f.file!==prefix+'-'+String(f.index).padStart(2,'0')+'.json.gz'||!validDopplerVolumeTime(f.end,now)||Date.parse(f.start)<c||Date.parse(f.end)>c+300000||!(Date.parse(f.start)<Date.parse(f.end))||!Number.isInteger(f.bytes)||f.bytes<1||f.bytes>10000000||!(/^[a-f0-9]{64}$/).test(f.sha256))return null;
 return {...f,site:s.site,cycle:s.cycle,snapshot:index.snapshot};
}
function syncDopplerSiteOptions(){
 const select=el('doppler-site'),previous=dopplerChoice;
 if(dopplerElevationChoice!=='pcp'&&!dopplerVolumeIndex)return;
 const rows=dopplerElevationChoice==='pcp'?dopplerSites:(dopplerVolumeIndex?.sites||[]).filter(s=>volumeSweepForSite(dopplerVolumeIndex,s.site,dopplerElevationChoice));
 const options=rows.map(s=>new Option(s.site.toUpperCase(),s.site));
 if(previous!=='auto'&&!rows.some(s=>s.site===previous))options.push(new Option(previous.toUpperCase()+' · nicht verfügbar',previous));
 select.replaceChildren(new Option('Automatisch · nahe Kartenmitte','auto'),...options);select.value=previous;
 // An explicitly selected missing site stays missing. Only auto mode picks
 // another station; otherwise changing elevation could silently change origin.
}
function selectedVolumeSweep(){
 const [lon,lat]=mapCenter||homeLocationPoint(location)||[10,51];
 const rows=(dopplerVolumeIndex?.sites||[]).filter(s=>(dopplerChoice==='auto'||dopplerChoice===s.site)&&Number.isFinite(s.lon)&&Number.isFinite(s.lat)&&volumeSweepForSite(dopplerVolumeIndex,s.site,dopplerElevationChoice)).sort((a,b)=>Math.hypot((a.lon-lon)*Math.cos(lat*Math.PI/180),a.lat-lat)-Math.hypot((b.lon-lon)*Math.cos(lat*Math.PI/180),b.lat-lat));
 return volumeSweepForSite(dopplerVolumeIndex,rows[0]?.site,dopplerElevationChoice);
}
function volumeCacheKey(f){return f?.snapshot+'/'+f?.file}
function currentDopplerVolume(){const f=selectedVolumeSweep(),p=f&&dopplerVolumeCache.get(volumeCacheKey(f));return p&&validDopplerVolumeTime(p.end)?p:null}
function validVolumePacket(p,f,now=Date.now()){
 return p?.schema===1&&p.product==='DWD-VRADH-volume-sweep'&&p.site===f.site&&p.cycle===f.cycle&&p.index===f.index&&p.start===f.start&&p.end===f.end&&Math.abs(p.elevation-f.elevation)<.00001&&validDopplerVolumeTime(p.end,now)&&p.quantity==='VRADH'&&p.unit==='m/s'&&p.positiveDirection==='away_from_radar'&&p.surfaceWind===false&&p.velocityUnfolding==='not_performed_by_wetternah'&&p.beamGeometry==='standard-refraction-4/3-earth'&&Array.isArray(p.bounds)&&p.bounds.length===4&&p.bounds.every(Number.isFinite)&&p.bounds[0]<p.bounds[2]&&p.bounds[1]<p.bounds[3]&&typeof p.png==='string'&&p.png.length<6_000_000;
}
async function fetchDopplerVolume(){
 if(dopplerElevationChoice==='pcp'||dopplerVolumeRequest)return;
 const existing=selectedVolumeSweep(),key=volumeCacheKey(existing);
 if(Date.now()-dopplerVolumeCheck<60000&&(!existing||dopplerVolumeCache.has(key)||Date.now()-(dopplerVolumeAttempts.get(key)||0)<15000))return;
 dopplerVolumeRequest=(async()=>{try{
  if(Date.now()-dopplerVolumeCheck>=60000){
   dopplerVolumeCheck=Date.now();
   const q=await fetch(dopplerVolumeRoot+'doppler-volume-data/publication.json?t='+Math.floor(Date.now()/60000),{signal:AbortSignal.timeout(8000)});
   if(q.ok){const ref=await q.json();
    if(ref.schema===1&&ref.product==='DWD-VRADH-volume'&&/^[a-f0-9]{40}$/.test(ref.snapshot)&&ref.snapshot!==dopplerVolumeIndex?.snapshot){
     const r=await fetch(dopplerVolumeRoot+ref.snapshot+'/index.json',{signal:AbortSignal.timeout(8000)});
     if(r.ok){const i=await r.json();if(i.schema===1&&i.product==='DWD-VRADH-volume'&&Array.isArray(i.sites)&&i.sites.length<=17){
      dopplerVolumeIndex={...i,snapshot:ref.snapshot};syncDopplerSiteOptions();
     }}
    }
   }
  }
  const f=selectedVolumeSweep(),id=volumeCacheKey(f);if(!f||dopplerVolumeCache.has(id)||Date.now()-(dopplerVolumeAttempts.get(id)||0)<15000)return;
  dopplerVolumeAttempts.set(id,Date.now());while(dopplerVolumeAttempts.size>20)dopplerVolumeAttempts.delete(dopplerVolumeAttempts.keys().next().value);
  const r=await fetch(dopplerVolumeRoot+f.snapshot+'/'+f.file,{signal:AbortSignal.timeout(12000)});if(!r.ok)return;
  const raw=await r.arrayBuffer();if(raw.byteLength!==f.bytes||raw.byteLength>10000000)return;
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');if(hash!==f.sha256)return;
  const p=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  if(!validVolumePacket(p,f))return;
  p.time=p.end;p.source='DWD VRADH · '+p.site.toUpperCase()+' · Volumen';
  dopplerVolumeCache.set(id,p);while(dopplerVolumeCache.size>2)dopplerVolumeCache.delete(dopplerVolumeCache.keys().next().value);
  if(volumeCacheKey(selectedVolumeSweep())===id){prepareLiveImage('doppler',p);radarRevision++;scheduleMap()}
 }catch{}})().finally(()=>{dopplerVolumeRequest=null;if(activePage==='map'&&liveLayer==='doppler')scheduleMap()});return dopplerVolumeRequest;
}

function validDopplerTime(time){const t=Date.parse(time);return Number.isFinite(t)&&t<=Date.now()&&Date.now()-t<=30*60000}
function selectedDopplerSite(){const [lon,lat]=mapCenter||homeLocationPoint(location)||[10,51];return dopplerSites.filter(s=>validDopplerTime(s.time)&&(dopplerChoice==='auto'||dopplerChoice===s.site)).sort((a,b)=>Math.hypot((a.lon-lon)*Math.cos(lat*Math.PI/180),a.lat-lat)-Math.hypot((b.lon-lon)*Math.cos(lat*Math.PI/180),b.lat-lat))[0]}
function currentLiveImage(id=liveLayer){if(solarLayers.has(id)){const p=solarData?.[id];return validSolarPacket(p,id)?p:null}if(id==='doppler'){if(dopplerElevationChoice!=='pcp')return currentDopplerVolume();const s=selectedDopplerSite(),p=s&&dopplerPackets.get(s.site);return p&&validDopplerTime(p.time)?p:null}const p=liveImagery?.products?.[id],t=Date.parse(p?.time);return p&&Number.isFinite(t)&&t<=Date.now()&&Date.now()-t<(id==='satellite'?45:60)*60000?p:null}
async function fetchDoppler(){
 if(dopplerElevationChoice!=='pcp')return fetchDopplerVolume();
 if(dopplerRequest)return dopplerRequest;
 const before=selectedDopplerSite();if(Date.now()-dopplerCheck<=60000&&(!before||dopplerPackets.get(before.site)?.time===before.time||Date.now()-(dopplerAttempts.get(before.file)||0)<15000))return;
 dopplerRequest=(async()=>{try{
  if(Date.now()-dopplerCheck>60000){dopplerCheck=Date.now();const r=await fetch(dopplerRoot+'index.json?t='+Math.floor(Date.now()/60000),{signal:AbortSignal.timeout(8000)});if(r.ok){const d=await r.json();if(d.schema===1&&Array.isArray(d.sites)){dopplerSites=d.sites.filter(s=>/^[a-z]{3}$/.test(s.site)&&validDopplerTime(s.time)&&Number.isFinite(s.lon)&&Number.isFinite(s.lat)&&new RegExp('^'+s.site+'-[0-9TZ]+\\.json$').test(s.file));syncDopplerSiteOptions()}}}
  const s=selectedDopplerSite();if(!s||dopplerPackets.get(s.site)?.time===s.time)return;dopplerAttempts.set(s.file,Date.now());while(dopplerAttempts.size>32)dopplerAttempts.delete(dopplerAttempts.keys().next().value);
  const r=await fetch(dopplerRoot+s.file,{signal:AbortSignal.timeout(8000)});if(!r.ok)return;const p=await r.json();
  if(p.schema!==1||p.site!==s.site||p.time!==s.time||!validDopplerTime(p.time)||!Array.isArray(p.bounds)||p.bounds.length!==4||!p.bounds.every(Number.isFinite)||typeof p.png!=='string'||p.png.length>6_000_000)return;
  dopplerPackets.set(s.site,p);while(dopplerPackets.size>4)dopplerPackets.delete(dopplerPackets.keys().next().value);if(dopplerElevationChoice==='pcp')prepareLiveImage('doppler',p);radarRevision++;scheduleMap();
 }catch{}})().finally(()=>{dopplerRequest=null;if(activePage==='map'&&liveLayer==='doppler')scheduleMap()});return dopplerRequest;
}
async function fetchLiveImagery(){
 if(liveImageryRequest)return liveImageryRequest;
 if(Date.now()-liveImageryCheck<(currentLiveImage()?120000:15000))return;
 liveImageryCheck=Date.now();
 liveImageryRequest=(async()=>{for(const url of [dataRoot+'live-imagery.json','data/live-imagery.json'])try{
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);let d;try{const r=await fetch(url,{cache:'no-cache',credentials:'omit',signal:c.signal});if(!r.ok)continue;d=await r.json()}finally{clearTimeout(timer)}
  if(d.schema!==1||!d.products)continue;
  const products={...liveImagery?.products};for(const id of ['reflectivity','satellite']){const p=d.products[id];if(!p||!Number.isFinite(Date.parse(p.time))||!Array.isArray(p.bounds)||p.bounds.length!==4||!p.bounds.every(Number.isFinite)||typeof p.png!=='string'||p.png.length>6_000_000)continue;if(!products[id]||Date.parse(p.time)>=Date.parse(products[id].time))products[id]=p}
  liveImagery={products};for(const id of ['reflectivity','satellite']){const p=currentLiveImage(id);if(p)prepareLiveImage(id,p)}radarRevision++;if(activePage==='map')scheduleMap();return;
 }catch{}})();try{await liveImageryRequest}finally{liveImageryRequest=null;if(activePage==='map')scheduleMap()}
}
function prepareLiveImage(id,p){
 const key=p.time+'/'+(p.site||'')+'/'+(p.product||'')+'/'+(p.index??'');let entry=liveImageCache.get(id);if(!entry||entry.key!==key){const img=new Image();entry={key,time:p.time,img,state:'loading'};liveImageCache.set(id,entry);img.onload=()=>{entry.state='ready';radarRevision++;scheduleMap();if(id==='satellite')scheduleHomeMaps()};img.onerror=()=>{entry.state='error';scheduleMap()};img.src='data:image/png;base64,'+p.png}return entry;
}
function drawLiveImage(ctx,b,id){
 if(id==='doppler')fetchDoppler();else if(solarLayers.has(id))fetchSolar();const p=currentLiveImage(id);if(!p)return;
 const entry=prepareLiveImage(id,p);
 if(entry.state==='ready'){const [west,south,east,north]=p.bounds,[x,y]=xy(west,north,b),[r,bot]=xy(east,south,b);ctx.drawImage(entry.img,x,y,r-x,bot-y)}
}
function realStationOverlay(){return false} // The current raster is shown without neighbouring station substitutions.
function validStationRows(layer=liveLayer){const now=Date.now();return (stationData?.stations||[]).filter(s=>Number.isFinite(layer==='wind'?s.wind:s.temp)&&Number.isFinite(Date.parse(s.time))&&Date.parse(s.time)<=now+60000&&now-Date.parse(s.time)<=90*60000)}
function drawRealStations(ctx,b){if(!realStationOverlay())return;const used=new Set(),rows=validStationRows().sort((a,z)=>Date.parse(z.time)-Date.parse(a.time));
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 11px Arial,sans-serif';
 for(const s of rows){if(s.lon<b.west||s.lon>b.east||s.lat<b.south||s.lat>b.north)continue;const [x,y]=xy(s.lon,s.lat,b),key=Math.floor(x/42)+':'+Math.floor(y/32);if(used.has(key))continue;used.add(key);
  const v=liveLayer==='wind'?s.wind:s.temp,color=liveColor(liveLayer,liveLayer==='wind'?{wind:v}:{temp:v});ctx.beginPath();ctx.arc(x,y,11,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.lineWidth=1.8;ctx.strokeStyle='#fff';ctx.stroke();ctx.lineWidth=2.5;ctx.strokeStyle='#15233c';const text=liveLayer==='temperature'?temperatureText(v):String(Math.round(v));ctx.strokeText(text,x,y);ctx.fillStyle='#fff';ctx.fillText(text,x,y);
 }ctx.restore();
}
function radarBaseTime(){
 const obs=ownRadarObservation();if(obs)return obs.time;
 const now=Date.now(),times=[Date.parse(radarNowcastData?.time)].filter(t=>Number.isFinite(t)&&t<=now&&now-t<20*60000);
 // The requested scan clock can progress even when a directory fetch is blocked.
 // A requested time is not displayed as an actual scan until its image loads.
 return times.length?Math.max(...times):Math.floor((now-10*60000)/300000)*300000;
}
function refreshRadarClock(){return Promise.allSettled([fetchOperaRadar(),fetchSwissRadar(),fetchRadarPoints(),fetchRadarPhase(),refreshObservations()])}
let operaRadarData=null,operaRadarRequest=null,operaRadarCheck=0;
let swissRadarData=null,swissRadarRequest=null,swissRadarCheck=0;
function decodeOperaRadar(d){
 const g=d?.grid;if(d?.schema!==1||d.product!=='OPERA-RATE'||!Number.isFinite(Date.parse(d.time))||!g||g.nx!==1601||g.ny!==1201||g.west!==2||g.south!==45||g.step!==.01||g.scale!==.01||g.missing!==-32768||typeof d.amount!=='string'||d.amount.length!==4*Math.ceil(g.nx*g.ny*2/3))throw Error('Invalid OPERA rate');
 return d;
}
function acceptOperaRadar(d){if(!ownRadarFresh(d,35)||operaRadarData&&Date.parse(d.time)<=Date.parse(operaRadarData.time))return false;operaRadarData=d;if(activePage==='weather'){refreshLiveHero();refreshPointUI()}refreshOwnRadarViews();return true}
function fetchOperaRadar(){
 if(operaRadarRequest)return operaRadarRequest;
 if(Date.now()-operaRadarCheck<60000)return;
 operaRadarCheck=Date.now();if(!operaRadarData)readRadarCache('opera',decodeOperaRadar,acceptOperaRadar);
 operaRadarRequest=fetchRadarSnapshots('opera','opera-radar-data','opera-radar.json.gz',decodeOperaRadar,acceptOperaRadar,'opera').finally(()=>operaRadarRequest=null);return operaRadarRequest;
}
const operaWideRoot='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/mobile-radar-opera-wide/';
let operaWide=null,operaWideRequest=null,operaWideChecked=0;
function decodeOperaWide(d){
 const g=d?.grid;
 if(d?.schema!==1||d.product!=='OPERA-RATE-WIDE'||d.nativeSpacingM!==2000||
 !Number.isFinite(Date.parse(d.time))||!g||g.west!==-3||g.south!==43||g.step!==.02||g.nx!==1451||g.ny!==751||g.scale!==.01||g.missing!==-32768||
 typeof d.amount!=='string'||d.amount.length!==4*Math.ceil(g.nx*g.ny*2/3))throw Error('Invalid wide OPERA rate');
 return d;
}
function fetchOperaWide(){
 if(operaWideRequest||Date.now()-operaWideChecked<120000)return;
 operaWideChecked=Date.now();
 operaWideRequest=pointRead(operaWideRoot,'opera-wide.json.gz',true).then(raw=>{
  const d=decodeOperaWide(raw);
  // Keep the last actually published observation for an exact historical
  // selection even when the 20-minute live display window has expired.
  // displayedOperaWide still enforces the original 20-minute live age
  // and five-minute co-time limit; no archive or new fetch is implied.
  if(!ownRadarFresh(d,24*60)||Date.parse(d.time)<(operaWide?.time??-Infinity))return;
  const time=Date.parse(d.time);
  operaWide={grid:d.grid,time,amount:d.amount,rateFactor:1,source:'EUMETNET OPERA NIMBUS · CC BY 4.0',observationOnly:true,supplemental:true,key:'opera-wide/'+time};
  if(activePage==='map')scheduleMap();
 }).catch(()=>{}).finally(()=>{operaWideRequest=null;});
}
function displayedOperaWide(base,wide=operaWide,now=Date.now()){
 if(!base||base.forecast||!wide||!Number.isFinite(wide.time)||wide.time>now||now-wide.time>20*60000||Math.abs(wide.time-base.time)>5*60000)return null;
 return wide;
}
function outsideRadarGrid(g,point){
 const i=Math.round((point[0]-g.west)/g.step),j=Math.round((point[1]-g.south)/g.step);
 return i<0||j<0||i>=g.nx||j>=g.ny;
}
function wideRadarMapActive(){
 return activePage==='map'&&mapSource==='live'&&mapRegion==='Europa'&&liveMinute===0;
}
function observedMapRadarPixel(frame,point){
 if(!frame)return null;
 if(wideRadarMapActive()&&outsideRadarGrid(frame.grid,point)){
  const wide=displayedOperaWide(frame);
  // Same source selection as painting; no phase diagnosed from RATE.
  if(wide)return ownRadarPixel(wide,point);
 }
 return ownRadarPixel(frame,point);
}
function drawOperaWide(ctx,b,base){
 if(!wideRadarMapActive()||!base||base.forecast)return;
 fetchOperaWide();
 const frame=displayedOperaWide(base);
 if(!frame)return;
 const image=ownRadarRaster(frame);
 if(image)drawOperaWideRaster(ctx,b,frame,image,base);
}
function drawOperaWideRaster(ctx,b,frame,image,base=null){
 const g=frame.grid,core=base?.grid,bounds=[g.west-g.step/2,g.south-g.step/2,g.west+(g.nx-.5)*g.step,g.south+(g.ny-.5)*g.step];
 if(!core){drawSmoothRadarRaster(ctx,b,image,bounds);return;}
 const [x,y]=xy(core.west-core.step/2,core.south+(core.ny-.5)*core.step,b);
 const [right,bottom]=xy(core.west+(core.nx-.5)*core.step,core.south-core.step/2,b);
 ctx.save();ctx.beginPath();ctx.rect(0,0,b.w,b.h);ctx.rect(x,y,right-x,bottom-y);ctx.clip('evenodd');
 drawSmoothRadarRaster(ctx,b,image,bounds);
 ctx.restore();
}
function decodeSwissRadar(d){
 if(d?.product!=='SWISS-RATE')throw Error('Invalid MeteoSwiss PRECIP');
 decodeOperaRadar({...d,product:'OPERA-RATE'});return d;
}
function acceptSwissRadar(d){
 if(!ownRadarFresh(d)||swissRadarData&&Date.parse(d.time)<=Date.parse(swissRadarData.time))return false;
 swissRadarData=d;if(activePage==='weather'){refreshLiveHero();refreshPointUI()}refreshOwnRadarViews();return true;
}
function fetchSwissRadar(){
 if(swissRadarRequest)return swissRadarRequest;
 if(Date.now()-swissRadarCheck<60000)return;
 swissRadarCheck=Date.now();if(!swissRadarData)readRadarCache('swiss',decodeSwissRadar,acceptSwissRadar);
 swissRadarRequest=fetchRadarSnapshots('swiss','swiss-radar-data','swiss-radar.json.gz',decodeSwissRadar,acceptSwissRadar,'swiss').finally(()=>swissRadarRequest=null);return swissRadarRequest;
}
function realLiveBaseDate(){const t=radarBaseTime();return new Date(Number.isFinite(t)?t:Date.now())}
function realLiveTime(){
 if(liveLayer==='satellite'&&liveMinute!==0)return new Date(satelliteTime());
 if(imageLayers.has(liveLayer))return new Date(currentLiveImage()?.time||NaN);
 if(liveHourlyMode()){const d=new Date();d.setUTCHours(liveTempHour,0,0,0);d.setUTCDate(d.getUTCDate()+liveTempDay);return d}
 return new Date(liveLayer==='snowcover'?Date.now():nowcastLayers.has(liveLayer)?typedRadarTime():radarBaseTime()+liveMinute*60000);
}
const satelliteFrames=createSatelliteArchive(()=>{scheduleMap();scheduleHomeMaps();flushPendingSnowPhases()},decodeRadarPoints);
let lastSatelliteSelection, selectionStarted = 0;
let satelliteTimelineAnchor=null,satelliteControlAnchor=null;
function satelliteRvEndpoint(anchor,run=satelliteRvRun,now=Date.now()){
 if(!Number.isFinite(anchor)||anchor%300000!==0||!Number.isFinite(run)||run%300000!==0||run>now||now-run>25*60000)return null;
 const end=run+120*60000,offset=(end-anchor)/60000;
 // Bound the offset between radar clocks; don't extend a frozen old timeline.
 return offset>0&&offset<=145&&offset%5===0?{run,end,offset}:null;
}
// The typed radar time axis is relative to the selected observed scan,
// whereas the official RV forecast has its own run and valid times. Freeze
// the observed anchor while scrubbing; refresh only when returning to zero.
let typedRadarAnchor=null;
function typedRadarBase(){
 if(liveMinute===0){typedRadarAnchor=null;return radarBaseTime();}
 if(!Number.isFinite(typedRadarAnchor))typedRadarAnchor=radarBaseTime();
 return typedRadarAnchor;
}
function typedRadarTime(){return typedRadarBase()+liveMinute*60000;}
function typedRadarRvEndpoint(){return satelliteRvEndpoint(typedRadarBase());}
function typedRadarTimelineMax(){return Math.max(120,typedRadarRvEndpoint()?.offset??0,liveMinute);}
function setLiveTimelineMinute(value){
 if(liveMinute===0||value===0){
  satelliteTimelineAnchor=null;
  typedRadarAnchor=value!==0&&realLiveEnabled&&nowcastLayers.has(liveLayer)&&!liveHourlyMode()?radarBaseTime():null;
 }
 liveMinute=value;
}
function typedRadarSelectedLeadLabel(frame,now=Date.now()){
 const raw=(liveMinute>0?'+':'')+liveMinute+' Min.';
 const rv=satelliteRvFrameReference(frame,now);
 return rv?localTime(frame.time,{hour:'2-digit',minute:'2-digit'})+' · '+raw+' · RV +'+rv.lead+' Min.':raw;
}
function selectTypedRadarRvEnd(){
 const end=typedRadarRvEndpoint();if(!end)return false;
 stopPlay();liveRadarDaily=false;typedRadarAnchor=end.end-end.offset*60000;liveMinute=end.offset;scheduleMap();return true;
}
function satelliteRvTimelineMax(){
 const end=satelliteRvEndpoint(satelliteTimelineAnchor??satelliteControlAnchor);
 // Retain independent observation-based advection through +120; allow an
 // extension only to an actual published RV end, with its own provenance.
 return Math.max(120,end?.offset??0,liveMinute);
}
function selectSatelliteRvEnd(){
 const anchor=satelliteTime()-liveMinute*60000,end=satelliteRvEndpoint(anchor);
 if(!end)return;
 stopPlay();satelliteTimelineAnchor=anchor;liveMinute=end.offset;cancelUnusedSatelliteHistory();scheduleMap();
}
function satelliteTime(){
 if(liveMinute===0){satelliteTimelineAnchor=null;satelliteRadarAnchorFrame=null;const observed=satelliteRadarLive();return satelliteControlAnchor=Math.floor((observed?.time??radarBaseTime())/300000)*300000;}
 if(!Number.isFinite(satelliteTimelineAnchor)){
  const observed=satelliteRadarLive();
  satelliteTimelineAnchor=Math.floor((observed?.time??radarBaseTime())/300000)*300000;satelliteRadarAnchorFrame=observed?.time===satelliteTimelineAnchor?observed:null;
 }
 return satelliteTimelineAnchor+liveMinute*60000;
}
function cthBounds(g){return [g.west-g.step/2,g.south-g.step/2,g.west+(g.nx-.5)*g.step,g.south+(g.ny-.5)*g.step];}
function cancelUnusedSatelliteHistory(){
 if(activePage==='map'&&realLiveEnabled&&mapSource==='live'&&liveLayer==='satellite'&&terrainMode!=='topo'){
  satelliteFrames.cancelObsolete(liveMinute<0?satelliteTime():null);
 }
}
const cthRecent=new Map();
function rememberCth(field){
 if(!field||field.kind!=='satellite')return;
 cthRecent.set(field.time,field);while(cthRecent.size>4)cthRecent.delete(cthRecent.keys().next().value);
}
function priorCth(time,maxAge){
 const local=[...cthRecent.values()].filter(f=>f.time<=time&&time-f.time<=maxAge).sort((a,b)=>b.time-a.time)[0];
 const archive=satelliteFrames.atOrBefore('cth',time,maxAge);
 return local&&local.time>=(archive?.time??0)?{value:local,time:local.time}:archive;
}
function cthInput(field,bounds,w,h){
 const g=field.grid,[W,S,E,N]=bounds,a=new Float32Array(w*h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=Math.round((W+(i+.5)/w*(E-W)-g.west)/g.step),y=Math.round((N-(j+.5)/h*(N-S)-g.south)/g.step);
  a[j*w+i]=x>=0&&x<g.nx&&y>=0&&y<g.ny?field.values[y*g.nx+x]:NaN;
 }
 return a;
}

// Cloud-motion nowcast. GeoColour brightness is a visual proxy, not a
// measured cloud fraction. Motion is estimated from three actual scans.
function cloudMotionVectors(a,b,c,w,h,dt1,dt2){
 const nx=6,ny=5,flow=new Float32Array(nx*ny*2),valid=new Uint8Array(nx*ny);
 function match(old,latest,cx,cy,dt){
  let best=Infinity,zero=Infinity,dx=0,dy=0,texture=0,sum=0,sum2=0,n=0;
  for(let y=cy-7;y<=cy+7;y+=2)for(let x=cx-7;x<=cx+7;x+=2){const v=latest[y*w+x];if(Number.isFinite(v)){sum+=v;sum2+=v*v;n++;}}
  if(n<40)return null;texture=sum2/n-(sum/n)**2;if(texture<25)return null;
  const radius=Math.min(12,Math.max(3,Math.ceil(dt*0.8)));
  for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
   let err=0,count=0;
   for(let y=cy-7;y<=cy+7;y+=2)for(let x=cx-7;x<=cx+7;x+=2){
    const X=x-i,Y=y-j;if(X<0||X>=w||Y<0||Y>=h)continue;
    const p=latest[y*w+x],q=old[Y*w+X];if(!Number.isFinite(p)||!Number.isFinite(q))continue;
    err+=(p-q)**2;count++;
   }
   if(count<n*.8)continue;
   const score=err/count+.12*(i*i+j*j);
   if(!i&&!j)zero=score;
   if(score<best){best=score;dx=i;dy=j;}
  }
  if(!Number.isFinite(best)||best>texture*1.2)return null;
  if(best>=zero*.95){if(zero<=texture*.25)return [0,0];return null;}
  if(Math.abs(dx)===radius||Math.abs(dy)===radius)return null;
  return [dx/dt,dy/dt];
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const cx=Math.round((i+.5)*w/nx),cy=Math.round((j+.5)*h/ny),k=j*nx+i;
  const p=match(b,c,cx,cy,dt2),q=match(a,b,cx,cy,dt1);
  if(!p||!q||Math.hypot(p[0]-q[0],p[1]-q[1])>.55)continue;
  flow[2*k]=.7*p[0]+.3*q[0];flow[2*k+1]=.7*p[1]+.3*q[1];valid[k]=1;
 }
 if(valid.reduce((a,b)=>a+b,0)<3)return null;
 const out=new Float32Array(flow.length);
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  let u=0,v=0,total=0;
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
   const k=y*nx+x;if(!valid[k])continue;
   const weight=1/(.6+(x-i)**2+(y-j)**2)**1.6;
   u+=flow[2*k]*weight;v+=flow[2*k+1]*weight;total+=weight;
  }
  const k=j*nx+i;out[2*k]=u/total;out[2*k+1]=v/total;
 }
 return {nx,ny,flow:out};
}
function cloudMotionAt(m,x,y){
 const X=Math.max(0,Math.min(m.nx-1,x*m.nx-.5)),Y=Math.max(0,Math.min(m.ny-1,y*m.ny-.5));
 const i=Math.floor(X),j=Math.floor(Y),r=Math.min(i+1,m.nx-1),b=Math.min(j+1,m.ny-1),u=X-i,v=Y-j;
 const get=k=>(1-v)*((1-u)*m.flow[2*(j*m.nx+i)+k]+u*m.flow[2*(j*m.nx+r)+k])+v*((1-u)*m.flow[2*(b*m.nx+i)+k]+u*m.flow[2*(b*m.nx+r)+k]);
 return [get(0),get(1)];
}
// Cache the horizontal interpolation only within one prediction render. The
// operation order remains identical to cloudMotionAt, with Float64 storage
// (rather than rounded Float32) and no spatial/temporal resampling changes.
function cloudMotionHorizontal(m,w){
 const rows=new Float64Array(m.ny*w*2);
 for(let x=0;x<w;x++){
  const X=Math.max(0,Math.min(m.nx-1,(x+.5)/w*m.nx-.5)),i=Math.floor(X),r=Math.min(m.nx-1,i+1),u=X-i;
  for(let j=0;j<m.ny;j++){
   const n=2*(j*w+x),a=2*(j*m.nx+i),b=2*(j*m.nx+r);
   rows[n]=(1-u)*m.flow[a]+u*m.flow[b];rows[n+1]=(1-u)*m.flow[a+1]+u*m.flow[b+1];
  }
 }
 return rows;
}
function satelliteMotionInput(img,bounds,target,w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});
 const [W,S,E,N]=target,[a,b,d,e]=bounds;
 ctx.drawImage(img,(a-W)/(E-W)*w,(N-e)/(N-S)*h,(d-a)/(E-W)*w,(e-b)/(N-S)*h);
 const rgba=ctx.getImageData(0,0,w,h).data,out=new Float32Array(w*h);
 for(let i=0;i<out.length;i++){const k=i*4;out[i]=rgba[k+3]>250?.2126*rgba[k]+.7152*rgba[k+1]+.0722*rgba[k+2]:NaN;}
 c.width=1;c.height=1;return out;
}
const cloudNowcastWidth=180,cloudNowcastHeight=140;
const cloudMotionStates=new Map();
let cloudMotionWorker=null,cloudMotionTimer=null,cloudPredictionCache=null;
function clearCloudNowcast(){
 if(cloudMotionTimer!==null)clearTimeout(cloudMotionTimer);
 cloudMotionTimer=null;cloudMotionWorker?.terminate();cloudMotionWorker=null;cloudMotionStates.clear();
 if(cloudPredictionCache?.canvas){cloudPredictionCache.canvas.width=1;cloudPredictionCache.canvas.height=1;}cloudPredictionCache=null;
}
function cloudMotionFor(base,older,oldest){
 const key=[base.mask?'cth':'geocolour',base.time,older.time,oldest.time,base.bounds.join(',')].join('/');
 if(cloudMotionStates.has(key))return {key,motion:cloudMotionStates.get(key)};
 if(cloudMotionWorker)return null;
 const w=cloudNowcastWidth,h=cloudNowcastHeight;
 const dt1=(older.time-oldest.time)/60000,dt2=(base.time-older.time)/60000;
 if(dt1<5||dt1>25||dt2<5||dt2>25)return null;
 let a,b,c;try{if(base.mask){a=cthInput(oldest.value,base.bounds,w,h);b=cthInput(older.value,base.bounds,w,h);c=cthInput(base.mask,base.bounds,w,h);}else{a=satelliteMotionInput(oldest.value,satelliteFrames.bounds,base.bounds,w,h);b=satelliteMotionInput(older.value,satelliteFrames.bounds,base.bounds,w,h);c=satelliteMotionInput(base.img,base.bounds,base.bounds,w,h);}}catch{return null;}
 cloudMotionStates.set(key,null);while(cloudMotionStates.size>4)cloudMotionStates.delete(cloudMotionStates.keys().next().value);
 if(typeof Worker==='undefined')return null;
 let url;
 try{
  url=URL.createObjectURL(new Blob([cloudMotionVectors.toString(),';onmessage=e=>{try{const m=cloudMotionVectors(...e.data);postMessage(m,m?[m.flow.buffer]:[])}catch{postMessage(null)}}'],{type:'text/javascript'}));
  const worker=cloudMotionWorker=new Worker(url);
  const finish=motion=>{if(cloudMotionWorker!==worker)return;clearTimeout(cloudMotionTimer);cloudMotionTimer=null;worker.terminate();cloudMotionWorker=null;if(cloudMotionStates.has(key))cloudMotionStates.set(key,motion);scheduleMap();};
  worker.onmessage=e=>finish(e.data);worker.onerror=()=>finish(null);cloudMotionTimer=setTimeout(()=>finish(null),5000);
  worker.postMessage([a,b,c,w,h,dt1,dt2],[a.buffer,b.buffer,c.buffer]);
 }catch{cloudMotionWorker?.terminate();cloudMotionWorker=null;}finally{if(url)URL.revokeObjectURL(url);}
 return null;
}
function sampleCloudOpacity(field,lon,lat){
 if(!field)return NaN;const g=field.grid,x=Math.round((lon-g.west)/g.step),y=Math.round((lat-g.south)/g.step);
 return x>=0&&x<g.nx&&y>=0&&y<g.ny?field.values[y*g.nx+x]:NaN;
}
function* cloudNowcastBases(time){
 const live=satelliteLayerInfo(),stamp=live.date.getTime(),p=currentLiveImage('satellite');
 const direct=live.useImage&&!live.img&&p?prepareLiveImage('satellite',p):null;
 const img=live.img||(direct?.state==='ready'?direct.img:null),mask=live.mask;
 const valid=t=>Number.isFinite(t)&&time>=t&&time-t<=165*60000;
 if(mask&&valid(stamp)){
  // CTH covers most of Europe. Concentrate the motion grid on the same
  // Central Europe footprint as GeoColour; retain only covered pixels.
  const g=cthBounds(mask.grid),f=satelliteFrames.bounds;
  const bounds=[Math.max(g[0],f[0]),Math.max(g[1],f[1]),Math.min(g[2],f[2]),Math.min(g[3],f[3])];
  if(bounds[0]<bounds[2]&&bounds[1]<bounds[3])yield {img:null,mask,bounds,time:stamp};
 }
 if(img&&valid(stamp)){
  const bounds=live.img?satelliteFrames.bounds:p?.bounds;if(bounds)yield {img,mask:null,bounds,time:stamp};
 }else if(mask){
  const archive=satelliteFrames.latest(Date.now()-45*60000);
  if(archive&&valid(archive.time))yield {img:archive.img,mask:null,bounds:satelliteFrames.bounds,time:archive.time};
 }
}
function cloudPrediction(time,base){
 if(!base)return null;
 const {img,mask,bounds,time:stamp}=base,lead=(time-stamp)/60000;
 // The radar slider and the cloud capture can have different clocks.
 // Keep the last measurement visible, but do not extrapolate it past +120.
 if(!Number.isFinite(lead)||lead<0||lead>120)return null;
 const previous=t=>mask?priorCth(t-5*60000,25*60000):satelliteFrames.atOrBefore('frames',t-5*60000,25*60000);
 const older=previous(stamp),oldest=older?previous(older.time):null;
 if(!older||!oldest)return null;
 const motion=cloudMotionFor(base,older,oldest);if(!motion?.motion)return null;
 const m=motion.motion,key=[motion.key,time].join('/');
 if(cloudPredictionCache?.key===key)return cloudPredictionCache;
 const overlay=mask?null:satelliteCloudOverlay(img);if(!mask&&!overlay)return null;
 try{
  const w=mask?Math.min(600,Math.max(1,Math.round((bounds[2]-bounds[0])/mask.grid.step))):Math.min(600,overlay.width),h=mask?Math.max(1,Math.round(w*(bounds[3]-bounds[1])/(bounds[2]-bounds[0]))):Math.round(w*overlay.height/overlay.width);
  const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d'),im=ctx.createImageData(w,h);
  let pixels=null;
  if(overlay){const src=document.createElement('canvas');src.width=w;src.height=h;const sc=src.getContext('2d',{willReadFrequently:true});sc.drawImage(overlay,0,0,w,h);pixels=sc.getImageData(0,0,w,h).data;src.width=1;src.height=1;}
  const read=(x,y)=>{
   if(x<0||y<0||x>w-1||y>h-1)return NaN;
   if(mask)return sampleCloudOpacity(mask,bounds[0]+(x+.5)/w*(bounds[2]-bounds[0]),bounds[3]-(y+.5)/h*(bounds[3]-bounds[1]));
   const i=Math.floor(x),j=Math.floor(y),r=Math.min(w-1,i+1),b=Math.min(h-1,j+1),u=x-i,v=y-j;
   return (1-v)*((1-u)*pixels[(j*w+i)*4+3]+u*pixels[(j*w+r)*4+3])+v*((1-u)*pixels[(b*w+i)*4+3]+u*pixels[(b*w+r)*4+3]);
  };
  // Advect observations only. No numerical forecast can supply missing
  // pixels, modify their opacity, or replace a satellite observation.
  const data=im.data,flowRows=cloudMotionHorizontal(m,w),opacity=mask?Uint8Array.from({length:101},(_,v)=>Math.round(Math.pow(v/100,1.7)*145)):null;
  for(let y=0;y<h;y++){
   const Y=Math.max(0,Math.min(m.ny-1,(y+.5)/h*m.ny-.5)),j=Math.floor(Y),b=Math.min(m.ny-1,j+1),v=Y-j;
   for(let x=0;x<w;x++){
    const n=(y*w+x)*4,a0=2*(j*w+x),a1=2*(b*w+x),dx=(1-v)*flowRows[a0]+v*flowRows[a1],dy=(1-v)*flowRows[a0+1]+v*flowRows[a1+1];
    const value=read(x-dx*lead*w/cloudNowcastWidth,y-dy*lead*h/cloudNowcastHeight);
    if(!Number.isFinite(value)){data[n]=95;data[n+1]=110;data[n+2]=125;data[n+3]=160;continue;}
    const a=mask?(Number.isInteger(value)&&value>=0&&value<=100?opacity[value]:Math.pow(Math.max(0,Math.min(100,value))/100,1.7)*145):value;
    data[n]=242;data[n+1]=246;data[n+2]=250;data[n+3]=Math.max(0,Math.min(255,Math.round(a)));
   }
  }
  ctx.putImageData(im,0,0);
  if(cloudPredictionCache?.canvas){cloudPredictionCache.canvas.width=1;cloudPredictionCache.canvas.height=1;}
  cloudPredictionCache={key,canvas:c,bounds,time,imageTime:stamp,source:(mask?'Meteosat CTH':'GeoColour')+' · beobachtungsbasierte Wolkenfortschreibung'};return cloudPredictionCache;
 }catch{return null;}
}


// Observation-only radar advection. The exact same rate and phase cells used
// at Now are followed along a continuous motion field, not replaced by RV.
function measuredRadarMotion(a,b,w,h,minutes){
 if(!(minutes>=5&&minutes<=25))return null;
 const nx=8,ny=6,radius=Math.min(8,Math.max(3,Math.ceil(minutes*.45))),valid=[];
 const flow=new Float32Array(nx*ny*2);
 let wetCount=0,known=0;
 for(const v of b)if(Number.isFinite(v)){known++;if(v>.035)wetCount++;}
 if(known<w*h*.2)return null;
 if(!wetCount)return {nx,ny,w,h,flow};
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const cx=Math.floor((i+.5)*w/nx),cy=Math.floor((j+.5)*h/ny);
  const points=[];
  for(let y=Math.max(radius,cy-11);y<=Math.min(h-radius-1,cy+11);y+=2)
   for(let x=Math.max(radius,cx-11);x<=Math.min(w-radius-1,cx+11);x+=2)
    if(Number.isFinite(b[y*w+x]))points.push([x,y,b[y*w+x]]);
  const wet=points.filter(p=>p[2]>.035).length;
  if(wet<5||points.length<24)continue;
  const scores=new Float32Array((radius*2+1)**2).fill(Infinity),side=radius*2+1;
  let best=Infinity,dx=0,dy=0;
  for(let v=-radius;v<=radius;v++)for(let u=-radius;u<=radius;u++){
   let err=0,energy=0,overlap=0,union=0,n=0;
   for(const [x,y,z] of points){
    const q=a[(y-v)*w+x-u];if(!Number.isFinite(q))continue;
    if(z>.035||q>.035){union++;err+=(z-q)**2;energy+=z*z+q*q;}
    if(z>.035&&q>.035)overlap++;n++;
   }
   if(n<points.length*.75||overlap<wet*.55||overlap<union*.48||energy<.04)continue;
   const score=err/energy+.00025*(u*u+v*v);
   scores[(v+radius)*side+u+radius]=score;
   if(score<best){best=score;dx=u;dy=v;}
  }
  if(best>.32||Math.abs(dx)===radius||Math.abs(dy)===radius)continue;
  let second=Infinity;
  for(let v=-radius;v<=radius;v++)for(let u=-radius;u<=radius;u++)
   if(Math.abs(u-dx)>1||Math.abs(v-dy)>1)second=Math.min(second,scores[(v+radius)*side+u+radius]);
  if(second<best+.008)continue;
  const sub=(p,q)=>Number.isFinite(p)&&Number.isFinite(q)&&p+q-2*best>1e-6?Math.max(-.5,Math.min(.5,.5*(p-q)/(p+q-2*best))):0;
  const k=(dy+radius)*side+dx+radius;
  valid.push({i,j,u:(dx+sub(scores[k-1],scores[k+1]))/minutes,v:(dy+sub(scores[k-side],scores[k+side]))/minutes,quality:Math.max(.05,1-best)});
 }
 if(!valid.length)return null;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  let u=0,v=0,total=0;
  for(const p of valid){const weight=p.quality/(.35+(i-p.i)**2+(j-p.j)**2)**1.7;u+=p.u*weight;v+=p.v*weight;total+=weight;}
  const k=2*(j*nx+i);flow[k]=u/total;flow[k+1]=v/total;
 }
 return {nx,ny,w,h,flow};
}
function radarAdvectedIndex(frame,x,y){
 const a=frame.advection,g=frame.grid;
 if(!a)return y*g.nx+x;
 const m=a.motion,X=Math.max(0,Math.min(m.nx-1,(x+.5)*m.nx/g.nx-.5)),Y=Math.max(0,Math.min(m.ny-1,(y+.5)*m.ny/g.ny-.5));
 const i=Math.floor(X),j=Math.floor(Y),r=Math.min(i+1,m.nx-1),b=Math.min(j+1,m.ny-1),u=X-i,v=Y-j;
 const k=2*(j*m.nx+i),l=2*(j*m.nx+r),q=2*(b*m.nx+i),t=2*(b*m.nx+r),f=m.flow;
 const dx=(1-v)*((1-u)*f[k]+u*f[l])+v*((1-u)*f[q]+u*f[t]);
 const dy=(1-v)*((1-u)*f[k+1]+u*f[l+1])+v*((1-u)*f[q+1]+u*f[t+1]);
 const xx=Math.round(x-dx*a.lead*g.nx/m.w),yy=Math.round(y-dy*a.lead*g.ny/m.h);
 return xx>=0&&xx<g.nx&&yy>=0&&yy<g.ny?yy*g.nx+xx:-1;
}
let radarMotionState=null,radarMotionWorker=null,radarMotionTimer=null,satelliteRadarAnchorFrame=null,satelliteRadarRecent=[];
function resetObservedRadarMotion(){
 if(radarMotionTimer!==null)clearTimeout(radarMotionTimer);
 radarMotionTimer=null;radarMotionWorker?.terminate();radarMotionWorker=null;radarMotionState=null;satelliteRadarAnchorFrame=null;satelliteRadarRecent=[];
}
function satelliteRadarLive(){
 const raw=ownRadarObservation()||satelliteFrames.latestRadar(Date.now()-20*60000);
 if(!raw||raw.forecast)return null;
 const frame=observationOnlyRadar(raw);
 if(!satelliteRadarRecent.some(f=>f.time===frame.time))satelliteRadarRecent=[frame,...satelliteRadarRecent].slice(0,2);
 return frame;
}
function satelliteRadarBasis(time){
 if(satelliteRadarAnchorFrame?.time===time){
  satelliteRadarAnchorFrame=observationOnlyRadar(satelliteRadarAnchorFrame);return satelliteRadarAnchorFrame;
 }
 const live=satelliteRadarLive(),previous=satelliteRadarRecent.find(f=>f.time===time);
 const archive=!previous&&live?.time!==time?satelliteFrames.file('radar',time):null;
 const frame=live?.time===time?live:previous||archive;
 if(!frame||frame.forecast||frame.time!==time)return null;
 satelliteRadarAnchorFrame=observationOnlyRadar(frame);return satelliteRadarAnchorFrame;
}
function radarMotionInput(source,g,w,h){
 const sg=source.grid,amount=source.amount,factor=(source.rateFactor??12)*sg.scale;
 return Float32Array.from({length:w*h},(_,i)=>{
  const lon=g.west+((i%w+.5)*g.nx/w-.5)*g.step,lat=g.south+((Math.floor(i/w)+.5)*g.ny/h-.5)*g.step;
  const x=Math.round((lon-sg.west)/sg.step),y=Math.round((lat-sg.south)/sg.step);
  if(x<0||y<0||x>=sg.nx||y>=sg.ny)return NaN;
  const v=packedCell(amount,y*sg.nx+x);return Number.isFinite(v)&&v>=0?Math.log1p(v*factor):NaN;
 });
}
function radarMotionForBasis(base){
 const g=base.grid,source=base.rateSources?.find(v=>v.priority===0)||base.rateSources?.[0]||base;
 const isRY=source.priority===0||/RADOLAN|DWD RY/.test(source.source||'');
 const cached=satelliteRadarRecent.find(f=>f.time<base.time&&base.time-f.time<=25*60000&&f.rateSources?.some(v=>v.source===source.source));
 const priorSource=cached?.rateSources?.find(v=>v.source===source.source);
 const arch=isRY?satelliteFrames.atOrBefore('radar',source.time-10*60000,10*60000):null;
 const old=arch?.value||(priorSource&&priorSource.time<source.time?priorSource:null);
 if(!old)return null;
 const dt=(source.time-old.time)/60000;if(dt<5||dt>25)return null;
 const key=[source.source,source.time,old.time,g.west,g.south,g.nx,g.ny,g.step].join('/');
 if(radarMotionState?.key===key)return radarMotionState.motion;
 if(radarMotionWorker)return null;
 const w=200,h=150,a=radarMotionInput(old,g,w,h),b=radarMotionInput(source,g,w,h);
 radarMotionState={key,motion:null};
 if(typeof Worker!=='function'){radarMotionState.motion=measuredRadarMotion(a,b,w,h,dt);return radarMotionState.motion;}
 let url;
 try{
  url=URL.createObjectURL(new Blob([measuredRadarMotion.toString(),';onmessage=e=>{try{const m=measuredRadarMotion(...e.data);postMessage(m,m?[m.flow.buffer]:[])}catch{postMessage(null)}}'],{type:'text/javascript'}));
  const worker=radarMotionWorker=new Worker(url);
  const finish=m=>{if(radarMotionWorker!==worker)return;clearTimeout(radarMotionTimer);radarMotionTimer=null;worker.terminate();radarMotionWorker=null;if(radarMotionState?.key===key)radarMotionState.motion=m;scheduleMap();};
  worker.onmessage=e=>finish(e.data);worker.onerror=()=>finish(null);radarMotionTimer=setTimeout(()=>finish(null),8000);
  worker.postMessage([a,b,w,h,dt],[a.buffer,b.buffer]);
 }catch{radarMotionWorker?.terminate();radarMotionWorker=null;}finally{if(url)URL.revokeObjectURL(url);}
 return null;
}
const forecastAttempts=new Map();
const OBSERVED_RADAR_PHASE_HORIZON_MS=30*60000;
function withinObservedRadarPhaseHorizon(valid,rateScan,phaseScan){
 return valid>rateScan&&valid>phaseScan&&valid-rateScan<=OBSERVED_RADAR_PHASE_HORIZON_MS&&valid-phaseScan<=OBSERVED_RADAR_PHASE_HORIZON_MS;
}
function destinationRadarFrame(raw){
 if(!raw)return null;
 // RV supplies rates, not phases. First preserve observed HymecNG only where
 // spatial/temporal transport is supported. For a genuine forecast (never an
 // observation or retrospective frame), direct model phase is a labelled
 // fallback, not an observation and not a change to the rate or warning data.
 const transport=raw.advection?null:radarTransportFor({...raw,observationOnly:true});
 // Transported phase is only an estimate. Use the same short horizon
 // whether RV supplied rates or we advected the observed rates ourselves.
 const phase=raw.advection&&raw.classes&&Math.abs(raw.phaseTime-raw.advection.baseTime)<=300000&&
  withinObservedRadarPhaseHorizon(raw.time,raw.advection.baseTime,raw.phaseTime);
 const models=raw.forecast===true?radarPhaseModels(raw.time,true,true):[];
 const support=phase||transport?' · HymecNG-Fortschreibung (geschätzt)':'';
 return {...raw,observationOnly:true,transport,models,forecastModelPhase:raw.forecast===true,classes:phase?raw.classes:null,phaseTime:phase?raw.phaseTime:null,
  key:raw.key+'/observed-nowcast/'+(transport?.key||phase&&raw.phaseTime||'none')+'/phase-model/'+models.map(m=>m.key).join('|'),
  source:raw.source.split(' · Phase: DWD HymecNG')[0]+support+(models.length?' · Modellphase als Ersatz (geschätzt)':support?'':' · Phase nicht verfügbar')};
}
function observedRadarForecast(time){
 const official=nowcastMapFrames.get(time);
 const now=Date.now(),run=Number(official?.key?.split('/')[1]),rvLead=(time-run)/60000;
 if(official?.forecast&&official.time===time&&Number.isFinite(run)&&run<=now&&now-run<=25*60000&&rvLead>=5&&rvLead<=120&&rvLead%5===0)
  return destinationRadarFrame({...official,phaseAnchor:run,source:'DWD RV · Radarprognose'});
 const retry=forecastAttempts.get(time),version=radarFrameInputVersion();
 if(!nowcastFramePending.has(time)&&(!retry||retry.version!==version||Date.now()-retry.time>=60000)){
  forecastAttempts.set(time,{time:Date.now(),version});while(forecastAttempts.size>32)forecastAttempts.delete(forecastAttempts.keys().next().value);
  fetchNowcastMapFrame(new Date(time));
 }
 const anchor=satelliteTimelineAnchor,base=Number.isFinite(anchor)?satelliteRadarBasis(anchor):null;
 if(!base)return null;
 const lead=(time-base.time)/60000;if(!(lead>0&&lead<=120))return null;
 const motion=radarMotionForBasis(base);
 if(!motion)return base; // actual measurement; never label as forecast
 return destinationRadarFrame({...base,forecast:true,time,advection:{motion,lead,baseTime:base.time},
  key:base.key+'/advect/'+radarMotionState.key+'/'+lead,source:'Radar-Nowcast · Ersatz: Messfeldfortschreibung'});
}

function timelineRadar(time){
 if(liveMinute<0){
  satelliteFrames.atOrBefore('phase',time,5*60000);
  const archived=satelliteFrames.file('radar',Math.floor(time/300000)*300000);if(archived)return observationOnlyRadar(archived);
  const exact=ownRadarFrame(new Date(time));if(exact&&!exact.forecast)return observationOnlyRadar(exact);
  fetchBrightRadarFrame(new Date(time),false);const prior=satelliteFrames.atOrBefore('radar',time,10*60000);return prior?observationOnlyRadar(prior.value):null;
 }
 return liveMinute>0?observedRadarForecast(time):satelliteRadarLive();
}
function selectedSatelliteInfo(){
 const time=satelliteTime(),past=liveMinute<0;
 const observedMask=WeatherObservation.cloudField();rememberCth(observedMask);
 const cth=past?priorCth(time,45*60000):null;
 const archive=past&&!cth?satelliteFrames.atOrBefore('frames',time,45*60000):null;
 const current=past&&!cth?currentLiveImage('satellite'):null,ct=Date.parse(current?.time);
 const entry=current&&ct<=time&&time-ct<=45*60000&&ct>(archive?.time??0)?prepareLiveImage('satellite',current):null;
 const direct=entry?.state==='ready',img=direct?entry.img:archive?.value??null,imageTime=direct?ct:archive?.time??NaN,imageBounds=direct?current.bounds:satelliteFrames.bounds;
 let prediction=null,hold=null;
 if(!past)for(const base of cloudNowcastBases(time)){hold??=base;prediction=cloudPrediction(time,base);if(prediction){hold=null;break;}}
 const mask=past?cth?.value??null:null,frame=timelineRadar(time);
 const cloudTarget=past?time:Math.min(time,Date.now());
 const waitingCloud=entry?.state==='loading'||(!past&&cloudMotionWorker!==null)||
  ['cth','frames'].some(k=>satelliteFrames.pendingNear(k,cloudTarget,45*60000));
 const waitingRadar=past?satelliteFrames.pendingNear('radar',time,10*60000)||brightRadarPending.has(time+'/observation'):
  nowcastFramePending.has(time)||brightRadarPending.has(time+'/forecast')||radarMotionWorker!==null;
 return {satellite:true,timeline:true,date:new Date(time),img,imageTime,imageBounds,mask,prediction,hold,frame,waitingCloud,waitingRadar,available:!!(img||mask||prediction||hold),source:past?(mask?.source||(img?'© EUMETSAT / NASA · GeoColour':'Keine Satellitenmessung zum Zeitpunkt')):prediction?.source||(hold?'Letzte Satellitenmessung · Nowcast nicht verfügbar':'Keine Satellitendaten · kein Nowcast')};
}
// Display-only resampling: leave native rate/phase cells, timestamps and
// point samples untouched. No blurred copy, filter, or extra full-size buffer.
function drawSmoothRadarImage(ctx,image,x,y,width,height){
 ctx.save();
 try{
  ctx.imageSmoothingEnabled=true;
  if('imageSmoothingQuality' in ctx)ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,x,y,width,height);
 }finally{ctx.restore()}
}
function drawSmoothRadarRaster(ctx,b,image,bounds){
 const [west,south,east,north]=bounds;
 const [x,y]=xy(west,north,b),[right,bottom]=xy(east,south,b);
 drawSmoothRadarImage(ctx,image,x,y,right-x,bottom-y);
}
function drawTimelineRaster(ctx,b,canvas,bounds){
 const [west,south,east,north]=bounds;
 const [x,y]=xy(west,north,b),[right,bottom]=xy(east,south,b);
 ctx.drawImage(canvas,x,y,right-x,bottom-y);
}
const satelliteOverlayCache=new WeakMap();
function satelliteCloudOverlay(image){
 if(!image)return null;if(satelliteOverlayCache.has(image))return satelliteOverlayCache.get(image);
 try{const c=document.createElement('canvas');c.width=image.naturalWidth||image.width;c.height=image.naturalHeight||image.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(image,0,0);const p=x.getImageData(0,0,c.width,c.height);for(let i=0;i<p.data.length;i+=4){const light=.2126*p.data[i]+.7152*p.data[i+1]+.0722*p.data[i+2];p.data[i]=242;p.data[i+1]=246;p.data[i+2]=250;p.data[i+3]=Math.round(Math.max(0,(light-35)/220)*220);}x.putImageData(p,0,0);satelliteOverlayCache.set(image,c);return c;}catch{return null}
}
function drawSatelliteOverlay(ctx,b,image,bounds){const overlay=satelliteCloudOverlay(image);if(overlay)drawTimelineRaster(ctx,b,overlay,bounds);}
let lastSatelliteRadar=null,lastSatelliteObservation=null;
function displayedSatelliteRadar(info){
 const live=!info.timeline,requested=live?satelliteRadarLive():info.frame?.forecast?info.frame:observationOnlyRadar(info.frame);
 if(requested){const canvas=ownRadarRaster(requested);if(canvas){const ready={frame:requested,canvas};lastSatelliteRadar=ready;if(!requested.forecast)lastSatelliteObservation=ready;return ready;}}
 if(live){const archived=observationOnlyRadar(satelliteFrames.latestRadar(Date.now()-20*60000));if(archived){const canvas=ownRadarRaster(archived);if(canvas){lastSatelliteObservation={frame:archived,canvas};return lastSatelliteObservation}}return lastSatelliteObservation?.frame.observationOnly&&lastSatelliteObservation.canvas.width>1&&lastSatelliteObservation.canvas.height>1&&Date.now()-lastSatelliteObservation.frame.time<=20*60000?lastSatelliteObservation:null;}
 const prior=liveMinute<0&&lastSatelliteRadar?.frame.forecast?lastSatelliteObservation:lastSatelliteRadar;
 return prior&&prior.frame.observationOnly&&prior.canvas.width>1&&prior.canvas.height>1&&prior.frame.time<=info.date.getTime()&&info.date.getTime()-prior.frame.time<=10*60000?prior:null;
}
// A recently retrieved original OPERA observation may be inspected at
// its exact historical timestamp. This is not a forecast and does not
// relax the existing live freshness or cross-source tolerance rules.
function historicalOperaWide(info,wide=operaWide,now=Date.now()){
 const target=info?.date?.getTime();
 if(activePage!=='map'||mapSource!=='live'||mapRegion!=='Europa'||liveLayer!=='satellite'||liveMinute>=0||!info?.timeline||
    !Number.isFinite(target)||target>now||now-target>24*3600000||!wide?.observationOnly||wide.forecast||wide.time!==target)return null;
 return wide;
}
function timelineRadarView(info){
 const base=displayedSatelliteRadar(info),candidate=historicalOperaWide(info);
 const canvas=candidate&&ownRadarRaster(candidate);
 if(!canvas)return {base,wide:null};
 // Never combine a cached earlier national frame or forecast with the
 // exact selected OPERA scan. Keep the primary raster where it matches.
 return {base:base?.frame?.time===candidate.time&&!base.frame.forecast?base:null,wide:{frame:candidate,canvas}};
}
function timelineRadarSample(view,point){
 const base=view?.base?.frame,wide=view?.wide?.frame;
 if(base&&(!wide||!outsideRadarGrid(base.grid,point)))return ownRadarPixel(base,point);
 return wide?ownRadarPixel(wide,point):null;
}
function drawSatelliteTimeline(ctx,b,info){
 if(info.img)drawSatelliteOverlay(ctx,b,info.img,info.imageBounds||satelliteFrames.bounds);
 if(info.prediction)drawTimelineRaster(ctx,b,info.prediction.canvas,info.prediction.bounds);
 if(info.hold?.mask)drawObservedField(ctx,b,'cloud',info.hold.mask);else if(info.hold?.img)drawSatelliteOverlay(ctx,b,info.hold.img,info.hold.bounds);
 if(info.mask)drawObservedField(ctx,b,'cloud',info.mask);
 if(liveMinute<0&&activePage==='map'&&mapSource==='live'&&mapRegion==='Europa')fetchOperaWide();
 const view=timelineRadarView(info),shown=view.base,f=shown?.frame;
 if(view.wide)drawOperaWideRaster(ctx,b,view.wide.frame,view.wide.canvas,f);
 if(!f)return;
 const canvas=shown.canvas;
 if(canvas){
  const g=f.grid;
  drawSmoothRadarRaster(ctx,b,canvas,[g.west-g.step/2,g.south-g.step/2,g.west+(g.nx-.5)*g.step,g.south+(g.ny-.5)*g.step]);
 }
}
function timelineLabels(info){
 const kind=liveMinute<0?'Rückblick':'Vorhersage',time=localTime(info.date.getTime(),{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 el('map-layer-title').textContent='Satellitenwolken + Niederschlagsradar';
 el('map-model-badge').textContent=kind;
 el('map-overlay-model').textContent=info.available?(info.img?'Satellit · '+localTime(info.imageTime,{hour:'2-digit',minute:'2-digit'}):info.source):info.waitingCloud?'Wolkendaten laden …':info.source;
 const view=timelineRadarView(info),wide=view.wide?.frame,shown=view.base?.frame||wide,matching=shown&&(!!wide||shown.key===info.frame?.key);
 const radarSource=wide?(view.base?view.base.frame.source+' + ':'')+wide.source:shown?.source;
 const radarPending=info.waitingRadar||!!(info.frame&&radarRasterJob?.key===info.frame.key);
 const radarMissing=liveMinute<0?'Keine Radarmessung zum Zeitpunkt':'Keine Radarprognose zum Zeitpunkt';
 el('map-overlay-data').textContent=matching&&shown.time===info.date.getTime()?radarSource:
  shown?(shown.forecast?'Letzte Prognose ':'Letzte Messung ')+localTime(shown.time,{hour:'2-digit',minute:'2-digit'})+(radarPending?' · lädt …':' · '+radarMissing):
  radarPending?'Radar lädt …':radarMissing;
 el('map-valid').textContent=kind+' · '+time+(liveMinute<0?' · Satellit: '+(info.img?localTime(info.imageTime,{hour:'2-digit',minute:'2-digit'}):info.mask?localTime(info.mask.time,{hour:'2-digit',minute:'2-digit'}):info.waitingCloud?'lädt':'keine Daten'):'')+(shown&&(!matching||shown.time!==info.date.getTime()||wide)?' · Radar: '+localTime(shown.time,{hour:'2-digit',minute:'2-digit'}): '');
 el('map-data-notice').textContent=kind;
 const rv=liveMinute>0&&matching&&shown.time===info.date.getTime()?satelliteRvFrameReference(shown):null;
 el('map-time-label').textContent=localTime(info.date.getTime(),{hour:'2-digit',minute:'2-digit'})+' · '+(liveMinute>0?'+':'')+liveMinute+' min'+(rv&&rv.lead!==liveMinute?' · RV +'+rv.lead+' min':'');
 el('map-view-description').textContent=info.source+(wide?' · OPERA NIMBUS, CC BY 4.0 · Messzeit '+localTime(wide.time,{hour:'2-digit',minute:'2-digit'}):'');
 el('map-interval').textContent=liveMinute<0?((info.mask?'Wolkenmaske (CTH): letzte verfügbare Messung bis zur gewählten Zeit (max. 45 Minuten alt).':info.img?'GeoColour: letzte verfügbare Aufnahme bis zur gewählten Zeit (max. 45 Minuten alt).':info.waitingCloud?'Satellitenmessung wird geladen.':'Keine Satellitenmessung bis zur gewählten Zeit verfügbar.')+' Radar: Fünf-Minuten-Aufnahmen; ältere Ersatzbilder mit tatsächlicher Messzeit.'): (info.prediction?'Wolkenbewegung aus drei Satellitenaufnahmen · Basis '+timeText(new Date(info.prediction.imageTime))+' · Niederschlag: DWD RV bevorzugt, sonst Messfeldfortschreibung; Niederschlagsart aus passend fortgeschriebenem DWD HymecNG; bei fehlender Phase aus zeitlich passenden direkten Modellphasendaten geschätzt, sonst unbestimmt. Wolkenhelligkeit ist kein gemessener Bedeckungsgrad.':info.hold?'Letzte tatsächliche Satellitenaufnahme: '+timeText(new Date(info.hold.time))+' · keine Wolkenprognose verfügbar.':'Keine belastbare Satellitenfortschreibung verfügbar.');
 if(wide)el('map-interval').textContent+=view.base?' OPERA ergänzt außerhalb des zeitgleichen DWD-Rasters.':' OPERA-Messung am gewählten Zeitpunkt; nationale Radarmessung hierzu nicht verfügbar. Fehlende Messwerte bleiben offen.';
 if(liveMinute>0){
  const valid=info.date.getTime(),endpoint=satelliteRvEndpoint(valid-liveMinute*60000);
  if(matching&&shown?.forecast&&shown.models?.length)el('map-interval').textContent+=' Niederschlagsphasen-Ersatz: '+[...new Set(shown.models.map(m=>m.d.model))].join(' / ')+' · Modellschätzung, keine Phasenmessung.';
  if(rv)el('map-interval').textContent+=' DWD RV · Basis '+timeText(new Date(rv.run))+' · Vorhersage +'+rv.lead+' Min.';
  if(endpoint&&valid>endpoint.end)el('map-interval').textContent+=' Letzter veröffentlichter DWD-RV-Zeitschritt: '+timeText(new Date(endpoint.end))+' (+120 Min. ab '+timeText(new Date(endpoint.run))+', +'+endpoint.offset+' Min. ab Zeitregler-Basis). Gewählter Zeitpunkt liegt danach.';
 }
}
function timelineWaiting(){
 const info=selectedSatelliteInfo(),key=info.date.getTime();
 if(key!==lastSatelliteSelection){selectionStarted=Date.now();lastSatelliteSelection=key}
 const ready=!!(info.frame&&(liveMinute<=0||info.frame.forecast)&&readyRadarFrame(info.frame,'radar',false));
 if(info.available&&ready&&liveMinute<0){const next=Math.floor((info.date.getTime()+600000)/600000)*600000;satelliteFrames.file('frames',next);satelliteFrames.file('radar',next);}
 return Date.now()-selectionStarted<15000 && (!info.available || !ready || !!info.hold);
}

const liveAreaIds={temperature:'temp2',wind:'wind',gust:'gust',radar:'rainrate',types:'rainrate',snowfall:'rainrate',snowcover:'snowdepth'};
function nativeAreaFrame(at,id,point,germany=true){
 const p=fields[id],now=Date.now();if(!p||!Number.isFinite(at))return null;
 const models=germany?coreForecastModels:coreForecastModels.filter(m=>m!=='ICON-D2');
 for(const model of models){
  const runs=[...mapModelRuns(model,germany),...mapModelRuns(model,false)];
  for(const d of runs){if(!d.nativeMap||Date.parse(d.run)>now||now-Date.parse(d.run)>modelAgeLimit(model)*HOUR_MS)continue;
   const g=d.grid;if(point&&(point[0]<g.west-g.step/2||point[0]>g.west+(g.nx-.5)*g.step||point[1]<g.south-g.step/2||point[1]>g.south+(g.ny-.5)*g.step))continue;
   const hour=d.hours.filter(h=>mapLeadTime(d,h)<=at&&mapFieldRequirements(d,p,h).every(([t,k])=>d.frames[t]?.[k])).at(-1),time=mapLeadTime(d,hour);
   if(Number.isFinite(time)&&at-time<=6*HOUR_MS)return {d,hour,time,point};
  }
 }
 return null;
}
function prepareLiveArea(germany=true){
 for(const model of germany?['ICON-D2','ICON-EU']:['ICON-EU','IFS'])fetchNativeMapModel(model,false,germany);
}
function satelliteLayerInfo(){
 const mask=WeatherObservation.cloudField();rememberCth(mask);
 if(mask)return {satellite:true,useImage:false,mask,date:new Date(mask.time),source:mask.source,available:true,kind:'Beobachtung'};
 const image=currentLiveImage('satellite');
 const imageTime=Date.parse(image?.time);
 const ready=image&&prepareLiveImage('satellite',image).state==='ready';
 const archive=satelliteFrames.latest(Math.max(Date.now()-45*60000,ready?imageTime:0));
 if(archive)return {satellite:true,useImage:true,img:archive.img,mask:null,date:new Date(archive.time),
  source:'© EUMETSAT / NASA · GeoColour',available:true,kind:'Beobachtung'};
 const useImage=Boolean(ready);
 return {
  satellite:true, useImage, mask:useImage?null:mask,
  date:new Date(useImage?imageTime:mask?.time??NaN),
  source:useImage?image.source:mask?.source||'DWD / EUMETSAT',
  available:useImage||!!mask, kind:'Beobachtung'
 };
}
// Cloud and radar observations run on independent clocks. A selected radar
// slot gets only a covered capture at/before it within the source interval,
// or an explicitly forecast cloud raster valid at the exact same instant.
function radarCloudAt(time,forecast=false){
 const current=WeatherObservation.cloudField();rememberCth(current);
 if(!Number.isFinite(time))return null;
 if(forecast){for(const base of cloudNowcastBases(time)){if(base.time>=time)continue;const p=cloudPrediction(time,base);if(p?.time===time)return {prediction:p,time,sourceTime:p.imageTime,forecast:true};}return null;}
 const cth=priorCth(time,5*60000);
 if(cth?.value&&cth.time<=time&&time-cth.time<=5*60000)return {mask:cth.value,time:cth.time,forecast:false};
 const live=currentLiveImage('satellite'),stamp=Date.parse(live?.time),archive=satelliteFrames.atOrBefore('frames',time,10*60000);
 if(Number.isFinite(stamp)&&stamp<=time&&time-stamp<=10*60000&&stamp>=(archive?.time??0)){
  const entry=prepareLiveImage('satellite',live);
  if(entry?.state==='ready')return {img:entry.img,imageBounds:live.bounds,useImage:true,time:stamp,forecast:false};
 }
 return archive?.value&&archive.time<=time&&time-archive.time<=10*60000?{img:archive.value,imageBounds:satelliteFrames.bounds,useImage:true,time:archive.time,forecast:false}:null;
}
function drawSatelliteClouds(ctx,b,info){
 if(info.useImage){
  ctx.save();
  if(info.img)drawSatelliteOverlay(ctx,b,info.img,info.imageBounds||satelliteFrames.bounds);
  else {const p=currentLiveImage('satellite'),entry=p&&prepareLiveImage('satellite',p);if(entry?.state==='ready')drawSatelliteOverlay(ctx,b,entry.img,p.bounds);}
  ctx.restore();
 }else if(info.mask){
  drawObservedField(ctx,b,'cloud',info.mask);
 }
}
let temperatureMapHistoryCache=null;
function historicTemperatureStations(surface,at,now=Date.now()){
 if(!surface||!Number.isFinite(at)||at>now||now-surface.generated*1000>3*3600000)return [];
 if(temperatureMapHistoryCache?.surface===surface&&temperatureMapHistoryCache.at===at)return temperatureMapHistoryCache.rows;
 // Never fill a historic slot from a forecast or from a later observation.
 const rows=WeatherObservation.latestRows(surface.rows,at,35*60000,'temp2');
 temperatureMapHistoryCache={surface,at,rows};return rows;
}
function nearestTemperatureStation(rows,point){
 let best=null,dist=6000;for(const r of rows){const d=liveDistanceM(point,[r.lon,r.lat]);if(d<=dist){dist=d;best=r;}}return best;
}
function stationTemperatureTime(r){return r.name+' · '+localTime(r.time*1000,{hour:'2-digit',minute:'2-digit'});}
function drawTemperatureStations(ctx,b,rows){
 ctx.save();ctx.strokeStyle='#182a3a';ctx.lineWidth=1.5;
 for(const r of rows){const [x,y]=xy(r.lon,r.lat,b);if(x<0||x>b.w||y<0||y>b.h)continue;
  ctx.fillStyle=liveColor('temperature',{temp:r.values.temp2});ctx.beginPath();ctx.arc(x,y,4,0,2*Math.PI);ctx.fill();ctx.stroke();
 }ctx.restore();
}
function realLiveInfo(){
 if(liveLayer==='satellite')return liveMinute===0?satelliteLayerInfo():selectedSatelliteInfo();
 if(imageLayers.has(liveLayer)){if(liveLayer==='doppler')fetchDoppler();else if(solarLayers.has(liveLayer))fetchSolar();const p=currentLiveImage();return {date:new Date(p?.time||NaN),image:true,available:!!p,source:p?.source||(solarLayers.has(liveLayer)?'DUETT · Rasteranalyse':liveLayer==='satellite'?'EUMETSAT / NASA':liveLayer==='doppler'?'DWD VRADH · Radialwind':'DWD DMAX'),kind:'Beobachtung'}}
 const date=realLiveTime(),radar=['radar','types','snowfall'].includes(liveLayer)&&!liveHourlyMode();
 if(radar){const t=radarBaseTime();return {date,radar:true,available:Number.isFinite(t)&&Date.now()-t<60*60000,source:'EUMETNET OPERA / MeteoSwiss / DWD',kind:liveMinute>0?'Radarprognose':'Radar-Messung'}}
 const models=mapRegion==='Europa'?forecastPriority.filter(m=>m!=='ICON-D2'):forecastPriority,atCurrent=liveTempDay===0&&liveTempHour===new Date().getUTCHours();
 const id=liveAreaIds[liveLayer],center=mapCenter||[10,51];
 if(['temp2','wind','gust'].includes(id)&&!atCurrent&&date.getTime()<Date.now()){
  const at=date.getTime(),observedGrid=WeatherObservation.historicalMap(id,at);
  if(observedGrid)return {date,observedGrid,historicalAnalysis:true,available:true,source:observedGrid.source,kind:'Archivierte Analyse'};
  WeatherObservation.refreshHistoricalMap(id,at,()=>{if(activePage==='map'&&liveLayer&&liveAreaIds[liveLayer]===id&&realLiveTime().getTime()===at)scheduleMap()});
  if(id==='temp2'){const temperatureHistory=historicTemperatureStations(WeatherObservation.surface,at);
   return {date,temperatureHistory,available:temperatureHistory.length>0,source:'DWD SYNOP',kind:'Historische Stationsmessungen'};}
  return {date,historicalAnalysis:true,available:false,source:'DWD ICON-D2-RUC',kind:'Keine archivierte Analyse zur gewählten Zeit'};
 }
 if(atCurrent&&['temp2','wind','gust'].includes(id)&&typeof WeatherObservation!=='undefined'){
  const observedGrid=WeatherObservation.mapField(id);if(observedGrid||id!=='gust')return {date:new Date(observedGrid?.time??NaN),observedGrid,available:!!observedGrid,source:observedGrid?.source||'Keine aktuelle Analyse',kind:observedGrid?.stale?'Letzte verfügbare Analyse (älter als 90 Min.)':observedGrid?.kind==='analysis'?'Messdatengestützte Analyse (+0 h)':'Beobachtungsanalyse'};
 }
 let model=id?(nativeAreaFrame(date.getTime(),id,center,mapRegion==='Deutschland')||(atCurrent?currentGridFrame([10,51],Date.now(),models):chooseLocationModel(date.getTime(),[10,51],false,models))):null;
 if(model?.d.pointLocation)model=null;
 const stations=realStationOverlay()&&validStationRows().length>0;
 return {date:model?new Date(model.time):date,model,stations,available:stations||!!model&&(liveLayer!=='snowcover'||model.d.frames[model.hour]?.snowdepth!=null),source:model?.d.model|| (stations?'DWD-Stationen':'Keine Daten'),kind:model?'Modellprognose':'Stationsmessungen'};
}
function realLiveSample(lon,lat,at=realLiveTime().getTime(),model=null){
 const f=model?{...model,point:[lon,lat]}:currentGridFrame([lon,lat],at);
 return {temp:frameVal(f,'temp2'),wind:frameVal(f,'wind'),gust:frameVal(f,'gust'),direction:frameVal(f,'winddir'),rate:frameVal(f,'rainrate'),cover:frameVal(f,'snowdepth'),type:'rain',snowfall:NaN};
}
// One geographically fixed radar frame serves the home preview, map,
// fullscreen and pans/zooms; WMS imagery is never requested per viewport.
const radarCoverage=[2,45,18,57];

// Direct, CORS-enabled RV fallback avoids waiting for delayed GitHub jobs.
// Bright Sky uses an ellipsoidal stereographic grid, not lat/lon pixels.
const brightRadarGrid={west:2,south:45,step:.01,nx:1601,ny:1201,scale:.01,missing:-32768};
let brightRadarMapping=null,brightRadarCheck=0,brightRadarRequest=null;
const brightRadarFrames=new Map(),brightForecastFrames=new Map(),brightRadarPending=new Map(),brightRadarChecks=new Map();
function brightRadarIndex(lon,lat){
 const e=Math.sqrt(1-(6356752.3142451802/6378137)**2),r=Math.PI/180;
 const t=p=>Math.tan(Math.PI/4-p/2)/((1-e*Math.sin(p))/(1+e*Math.sin(p)))**(e/2);
 const ref=60*r,m=Math.cos(ref)/Math.sqrt(1-e*e*Math.sin(ref)**2),rho=6378137*m*t(lat*r)/t(ref),a=(lon-10)*r;
 const x=Math.round((543196.83521776402+rho*Math.sin(a))/1000),y=Math.round((rho*Math.cos(a)-3622588.8619310018)/1000);
 return x>=0&&x<1100&&y>=0&&y<1200?y*1100+x:-1;
}
function brightRadarRegrid(raw){
 if(raw.byteLength!==1200*1100*2)throw Error('Unexpected RV size');
 const g=brightRadarGrid,n=g.nx*g.ny,src=new DataView(raw);
 if(!brightRadarMapping){
  const indices=new Int32Array(n),e=Math.sqrt(1-(6356752.3142451802/6378137)**2),r=Math.PI/180,t=p=>Math.tan(Math.PI/4-p/2)/((1-e*Math.sin(p))/(1+e*Math.sin(p)))**(e/2),ref=60*r,k=6378137*Math.cos(ref)/Math.sqrt(1-e*e*Math.sin(ref)**2)/t(ref);
  const sin=Array.from({length:g.nx},(_,i)=>Math.sin((g.west+i*g.step-10)*r)),cos=Array.from({length:g.nx},(_,i)=>Math.cos((g.west+i*g.step-10)*r));
  for(let y=0;y<g.ny;y++){const rho=k*t((g.south+y*g.step)*r);for(let x=0;x<g.nx;x++){const ix=Math.round((543196.83521776402+rho*sin[x])/1000),iy=Math.round((rho*cos[x]-3622588.8619310018)/1000);indices[y*g.nx+x]=ix>=0&&ix<1100&&iy>=0&&iy<1200?iy*1100+ix:-1}}
  brightRadarMapping=indices;
 }
 const out=new Uint8Array(n*2),v=new DataView(out.buffer);
 for(let i=0;i<n;i++){const j=brightRadarMapping[i],a=j<0?-32768:src.getInt16(j*2,true);v.setInt16(i*2,a>=0?a:-32768,true)}
 let str='';for(let i=0;i<out.length;i+=16384)str+=String.fromCharCode(...out.subarray(i,i+16384));return btoa(str);
}
function brightRadarRecord(record,now=Date.now()){
 const time=Date.parse(record?.timestamp),base=Date.parse(record?.source?.split('::').at(-1));
 if(!/^RADAR(?:COMP|OLAN)::RV::/.test(record?.source||'')||!Number.isFinite(time)||!Number.isFinite(base)||base>now||time<base||time-base>120*60000||typeof record.precipitation_5!=='string')return null;
 return {record,time,base,forecast:time>base};
}
async function brightRadarFetch(start,end){
 const url='https://api.brightsky.dev/radar?'+new URLSearchParams({date:new Date(start).toISOString(),last_date:new Date(end).toISOString(),format:'compressed'});
 const r=await fetch(url,{signal:AbortSignal.timeout(15000),credentials:'omit',cache:'default',priority:'high'});if(!r.ok)throw Error('RV API '+r.status);
 const j=await r.json();if(!Array.isArray(j.radar))throw Error('Invalid radar response');return j.radar.map(r=>brightRadarRecord(r)).filter(Boolean);
}
async function brightRadarUnpack(row){
 const b=Uint8Array.from(atob(row.record.precipitation_5),c=>c.charCodeAt(0)),raw=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
 return brightRadarRegrid(raw);
}
function fetchBrightRadar(){
 if(brightRadarRequest)return brightRadarRequest;
 if(Date.now()-brightRadarCheck<60000)return;
 brightRadarCheck=Date.now();brightRadarRequest=(async()=>{try{
  const end=Math.floor(Date.now()/300000)*300000-5*60000;let row;for(const t of [end,end-5*60000,end-10*60000]){row=(await brightRadarFetch(t,t)).find(r=>!r.forecast&&Date.now()-r.time<=20*60000);if(row)break}if(!row)return;
  if(radarPointData&&Date.parse(radarPointData.time)>=row.time)return;
  const amount=await brightRadarUnpack(row);acceptRadarPoints({schema:1,product:'RV-observation',source:'DWD RV / Bright Sky',time:new Date(row.time).toISOString(),grid:brightRadarGrid,intervalMinutes:5,amount});
 }catch{} })().finally(()=>brightRadarRequest=null);return brightRadarRequest;
}
function fetchBrightRadarFrame(date,forecastOnly=date.getTime()>Date.now()){
 const t=date.getTime(),key=t+'/'+(forecastOnly?'forecast':'observation'),cache=forecastOnly?brightForecastFrames:brightRadarFrames,version=radarFrameInputVersion(),last=brightRadarChecks.get(key);
 if(!Number.isFinite(t)||t<Date.now()-120*60000||t>Date.now()+120*60000||cache.has(t)||brightRadarPending.has(key)||brightRadarPending.size>=3||last?.version===version&&Date.now()-last.time<30000)return;
 brightRadarChecks.set(key,{time:Date.now(),version});while(brightRadarChecks.size>60)brightRadarChecks.delete(brightRadarChecks.keys().next().value);
 const task=(async()=>{try{
  const rows=(await brightRadarFetch(t,t)).filter(r=>r.time===t&&r.forecast===forecastOnly&&(!forecastOnly||Date.now()-r.base<=30*60000)).sort((a,b)=>b.base-a.base);
  const row=rows[0];if(!row)return;const amount=await brightRadarUnpack(row);
  cache.set(t,{time:t,grid:brightRadarGrid,amount,source:'RV / Bright Sky'+(row.forecast?' · Prognose':' · Messung'),forecast:row.forecast,key:'bright/'+t+'/'+row.base});
  while(cache.size>4)cache.delete(cache.keys().next().value);refreshOwnRadarViews();
 }catch{}})().finally(()=>{brightRadarPending.delete(key);scheduleMap()});brightRadarPending.set(key,task);
}


// Model-derived phase is explicitly an estimate; never infer hail/ice from echo strength.
function phaseCodeFromModel(ww,type,t,td,rh,wet=true,get=null){
 if(!wet)return 0;
 if([56,57].includes(ww)||type===12)return 4;
 if([66,67].includes(ww)||type===3)return 5;
 if([68,69,83,84].includes(ww)||type===7)return 6;
 if([70,71,72,73,74,75,77,85,86].includes(ww)||[5,6].includes(type))return 7;
 if([87,88].includes(ww))return 8;
 if(type===8)return 11;
 if([89,90,96,99].includes(ww))return 9;
 const drizzle=[50,51,52,53,54,55].includes(ww);
 const liquid=drizzle||[58,59,60,61,62,63,64,65,80,81,82].includes(ww)||type===1;
 if(liquid){
  const phase=diagnoseLiquidPhase(t,get?.('tground'),get);
  return phase==='freezing'?(drizzle?4:5):phase==='unknown'?1:drizzle?2:3;
 }
 if(!(rh>=5&&rh<=100)&&Number.isFinite(t)&&Number.isFinite(td))rh=Math.min(100,Math.max(5,100*Math.exp(17.625*td/(243.04+td)-17.625*t/(243.04+t))));
 // Wet-bulb estimation only within the approximation's range. It does not
 // distinguish freezing rain or hail without an explicit model phase.
 const tw=Number.isFinite(t)&&t>=-20&&t<=50&&rh>=5&&rh<=100?t*Math.atan(.151977*Math.sqrt(Math.min(rh,99)+8.313659))+Math.atan(t+rh)-Math.atan(rh-1.676331)+.00391838*rh**1.5*Math.atan(.023101*rh)-4.686035:NaN;
 if(Number.isFinite(tw)&&tw<=.5)return 7;
 if(Number.isFinite(tw)&&tw<=1.5)return 6;
 if(tw>1.5)return drizzle?2:3;
 // Temperature alone cannot establish the phase when humidity and
 // explicit phase evidence are unavailable. Keep unknown until inputs arrive.
 // A warm-rain code alone cannot reliably resolve the near-freezing
 // transition layer. Without temperature corroboration show unknown.
 return 1;
}
const radarTypeNames={0:'Trocken',1:'Phasendaten fehlen',2:'Sprühregen',3:'Regen',4:'Gefrierender Sprühregen',5:'Gefrierender Regen',6:'Schneeregen',7:'Schnee',8:'Graupel',9:'Hagel',10:'Großer Hagel',11:'Eiskörner'};
// The native model map and point use the same explicit phase and guarded
// frost diagnosis. Observation fusion still requires measured phase evidence.
function modelMapPhaseCode(ww,type,t,td,rh,wet=true,get=null){
 return phaseCodeFromModel(ww,type,t,td,rh,wet,get);
}
function modelPhaseAtPoint(f,wet=true){
 if(!f)return 1;
 return modelMapPhaseCode(frameVal(f,'ww'),frameVal(f,'ptype'),frameVal(f,'temp2'),frameVal(f,'dew'),frameVal(f,'rh2'),wet,id=>frameVal(f,id));
}
function localRadarPhaseDetail(f,radar,point,now){
 const ph=resolveLivePhase(point,radar,now);
 if(ph&&ph.code!==1)return {name:radarTypeNames[ph.code],source:ph.source||'DWD HymecNG · '+localTime(ph.time,{hour:'2-digit',minute:'2-digit'})};
 if(radar&&radar.rate===0)return {name:'Trocken im Radar',source:radar.source||'DWD RY'};
 return {name:radar?.rate>0?'Phasendaten fehlen':'—',source:'Keine passende aktuelle Phase'};
}
// Obtain spatial model inputs only when a typed radar is drawn. Cache the
// classification per model cell, so the native radar grid remains responsive.
const radarModelCellCache=new Map();
function radarPhaseModels(at,forecast=false,directOnly=false){
 if(typeof mapModelRuns!=='function'||typeof prepareLiveArea!=='function')return [];
 prepareLiveArea(true);
 let profileOwner=null;
 const models=['ICON-D2','ICON-EU','IFS','GFS'],out=[],basic=['temp2','dew','rh2','ww','ptype'],profile=['orog','t975','z975','t950','z950','t925','z925','t900','z900','t850','z850'];
 for(const model of models){
  const candidates=[...new Set([...mapModelRuns(model,true),...mapModelRuns(model,false),...modelRuns(model)])];
  const maxAge=(forecast&&['IFS','GFS'].includes(model)?4*60:90)*60000;
  for(const d of candidates.filter(d=>!d.pointLocation&&Date.parse(d.run)<=Date.now()&&Date.now()-Date.parse(d.run)<=modelAgeLimit(model)*3600000&&d.hours.some(h=>mapLeadTime(d,h)<=at&&at-mapLeadTime(d,h)<=maxAge&&d.frames[h]?.temp2))){
  const hour=d.hours.filter(h=>mapLeadTime(d,h)<=at&&d.frames[h]?.temp2).at(-1),time=mapLeadTime(d,hour);
  if(!Number.isFinite(time)||at-time>maxAge)continue;
  // Keep the expensive profile request restricted to one eligible product,
  // even when earlier candidates are still waiting for their basic inputs.
  const canUseProfile=forecast&&out.length===0;
  const wantsProfile=canUseProfile&&d.nativeMap&&!profileOwner&&profile.some(id=>d.frames[hour]?.[id]&&!d.decoded.has(hour+'/'+id));
  if(wantsProfile)profileOwner=d;
  const ids=canUseProfile?[...basic,...(wantsProfile||!d.nativeMap?profile:profile.filter(id=>d.decoded.has(hour+'/'+id)))]:basic;
  if(d.nativeMap&&out.length<2)for(const id of ids)if(d.frames[hour]?.[id]&&!d.decoded.has(hour+'/'+id))fetchNativeMapFields(d,{id,interval:0},hour,basic.includes(id));
  const ready=ids.filter(id=>d.nativeMap?d.decoded.has(hour+'/'+id):typeof d.frames[hour]?.[id]==='string');
  // A bare temperature field cannot diagnose the phase and must not occupy
  // one of the two priority slots, which would prevent ready fallback model
  // inputs from being fetched. A phase code or supported wet-bulb basis is needed.
  if(!ready.includes('ww')&&!ready.includes('ptype')&&(directOnly||!(ready.includes('temp2')&&(ready.includes('rh2')||ready.includes('dew')))))continue;
  const key=[d.model,d.file||'',d.run,d.generated,hour,ready.join(',')].join('/');let cells=radarModelCellCache.get(key);if(!cells){cells=new Uint8Array(d.grid.nx*d.grid.ny);radarModelCellCache.set(key,cells);while(radarModelCellCache.size>8)radarModelCellCache.delete(radarModelCellCache.keys().next().value)}
  out.push({d,hour,time,key,cells,fieldValues:d.nativeMap?Object.fromEntries(ready.map(id=>[id,d.decoded.get(hour+'/'+id)])):null});break;
  }
 }
 if(!out.length){fetchNativeMapModel('IFS',false,true);fetchNativeMapModel('GFS',false,false);}
 return out;
}
// Conservative warm-nose estimate. Pressure-level heights are stored in
// decametres; exclude every level below the model terrain. This is an
// estimate of precipitation phase, never an observation or icing guarantee.
function radarProfilePhase(get,base){
 const surface=get('temp2'),ground=get('orog');
 if(!(surface<=-.3)||!Number.isFinite(ground)||[4,5,6,7,8,9,10,11].includes(base))return base;
 const levels=[975,950,925,900,850].map(p=>({z:10*get('z'+p)-ground,t:get('t'+p)}))
  .filter(v=>Number.isFinite(v.z)&&Number.isFinite(v.t)&&v.z>2&&v.z<=2200).sort((a,b)=>a.z-b.z);
 if(levels.length<2)return base;
 let previous={z:2,t:surface},cross=NaN,peak=-Infinity,warmDepth=0;
 for(const v of levels){
  if(v.z-previous.z>900)break;
  if(!Number.isFinite(cross)&&previous.t<=0&&v.t>0)cross=previous.z+(v.z-previous.z)*(-previous.t)/(v.t-previous.t);
  if(Number.isFinite(cross)&&v.t>0){peak=Math.max(peak,v.t);warmDepth=v.z-cross;}
  if(Number.isFinite(cross)&&v.t<=0)break;
  previous=v;
 }
 return Number.isFinite(cross)&&cross<=400&&peak>=1.5&&warmDepth>=300?5:base;
}
function radarModelPhase(models,lon,lat){
 for(const m of models||[]){const g=m.d.grid,x=Math.round((lon-g.west)/g.step),y=Math.round((lat-g.south)/g.step);
  if(x<0||y<0||x>=g.nx||y>=g.ny)continue;
  const n=y*g.nx+x;
  if(!m.cells[n]){
   // These are five scalar fields at the same cell. Avoid recalculating
   // coordinates and running general derived-parameter logic five times.
   const get=id=>{const d=m.d;if(!d.nativeMap)return realModelValue(d,{id},lon,lat,m.hour);const v=m.fieldValues?.[id]?.[n],scale=id==='ww'?1:d.scales?.[id]??g.scale;return v===undefined||v===g.missing||!(scale>0)?NaN:v*scale};
   const ww=get('ww'),type=get('ptype'),temp=get('temp2');
   let base=phaseCodeFromModel(ww,type,temp,get('dew'),get('rh2'),true,get);
   // Liquid-coded precipitation near/below freezing is not automatically snow.
   // Prefer explicit freezing/snow codes, otherwise require a plausible profile.
   const liquid=[50,51,52,53,54,55,58,59,60,61,62,63,64,65,80,81,82].includes(ww)||type===1;
   const explicitFrozen=[56,57,66,67,68,69,70,71,72,73,74,75,77,83,84,85,86,87,88,89,90,96,99].includes(ww)||[3,5,6,7,8,12].includes(type);
   if(!explicitFrozen){
    const diagnosed=radarProfilePhase(get,1);
    if(diagnosed===5)base=[50,51,52,53,54,55].includes(ww)?4:5;
    else if(liquid&&temp<=0)base=1;
    else if(liquid&&temp>0)base=[50,51,52,53,54,55].includes(ww)?2:3;
   }
   m.cells[n]=base||1
  }
  if(m.cells[n]>1)return m.cells[n];
 }return 1;
}

const radarTransportCache=new Map();
// Coarse local block matching between a measured scan and an RV forecast.
// Rain-rate fields are not modified. Unmatched areas retain model phase.
function radarPhaseMotion(a,b,w,h,lead){
 // Keep one guard cell beyond the one-cell displacement at +5. The
 // edge-rejection below would otherwise reject all non-zero motion there.
 const nx=8,ny=6,flow=new Int8Array(nx*ny*2),valid=new Uint8Array(nx*ny),radius=Math.max(2,Math.min(6,Math.ceil(lead/5)));
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const cx=Math.floor((i+.5)*w/nx),cy=Math.floor((j+.5)*h/ny),k=j*nx+i;
  const x0=Math.max(radius,cx-8),x1=Math.min(w-radius-1,cx+8),y0=Math.max(radius,cy-8),y1=Math.min(h-radius-1,cy+8);
  let wet=0,energy=0;
  for(let y=y0;y<=y1;y+=2)for(let x=x0;x<=x1;x+=2){const v=b[y*w+x];if(v>.1){wet++;energy+=v*v;}}
  if(wet<5||energy<.5)continue;
  let best=Infinity,dx=0,dy=0,zero=Infinity;const scores=[];
  for(let v=-radius;v<=radius;v++)for(let u=-radius;u<=radius;u++){
   let err=0,n=0,overlap=0,union=0;
   for(let y=y0;y<=y1;y+=2)for(let x=x0;x<=x1;x+=2){
    const z=b[y*w+x],q=a[(y-v)*w+x-u];if(!Number.isFinite(z)||!Number.isFinite(q))continue;
    if(z>.1||q>.1)union++;if(z>.1&&q>.1)overlap++;err+=(z-q)**2;n++;
   }
   if(n<24||overlap<wet*.65||overlap<union*.55)continue;
   const score=err/energy+.001*(u*u+v*v);scores.push([score,u,v]);
   if(!u&&!v)zero=score;
   if(score<best){best=score;dx=u;dy=v;}
  }
  if(best>.30)continue;
  const alternative=scores.filter(q=>Math.abs(q[1]-dx)>1||Math.abs(q[2]-dy)>1).reduce((m,q)=>Math.min(m,q[0]),Infinity);
  if(alternative<best+.025)continue;
  if((dx||dy)&&!(best<zero*.85))continue;
  if((dx||dy)&&(Math.abs(dx)===radius||Math.abs(dy)===radius))continue;
  flow[2*k]=dx;flow[2*k+1]=dy;valid[k]=1;
 }
 return {nx,ny,flow,valid,w,h};
}
function radarTransportInput(frame,obs,now=Date.now()){
 // Official RV has a fixed observation reference. A live RY/Hymec update
 // during playback must not relabel an already-issued RV sequence.
 const rv=/^fc\/(\d+)\/(\d+)(?:\/|$)/.exec(frame.key||''),run=rv?Number(rv[1]):NaN,lead=rv?Number(rv[2]):NaN;
 const issued=Number.isFinite(run)&&run%300000===0&&run<=now&&lead>=5&&lead<=120&&lead%5===0&&frame.time===run+lead*60000?run:NaN;
 const anchor=Number.isFinite(frame.phaseAnchor)?frame.phaseAnchor:issued,bound=Number.isFinite(anchor);
 const phaseOk=t=>Number.isFinite(t)&&t<=now&&now-t<=25*60000&&t<frame.time&&(!bound||t<=anchor&&anchor-t<=5*60000);
 const current=typeof radarPhaseData==='undefined'?null:radarPhaseData,currentTime=Date.parse(current?.time);
 const historic=bound&&currentTime!==anchor&&typeof satelliteFrames!=='undefined'?satelliteFrames.atOrBefore('phase',anchor,5*60000):null;
 const historicTime=Date.parse(historic?.value?.time);
 const useArchive=phaseOk(historicTime)&&(!phaseOk(currentTime)||historicTime>currentTime);
 const phase=useArchive?historic.value:phaseOk(currentTime)?current:null;
 if(!phase)return null;
 const phaseTime=useArchive?historicTime:currentTime;
 const match=v=>Number.isFinite(v?.time)&&v.time<frame.time&&Math.abs(v.time-phaseTime)<=5*60000&&(!bound||v.time<=anchor&&anchor-v.time<=5*60000&&v.priority===0);
 let source=(obs?.rateSources||[]).filter(match).sort((a,b)=>a.priority-b.priority||Math.abs(a.time-phaseTime)-Math.abs(b.time-phaseTime)||b.time-a.time)[0];
 // If DWD has advanced its public RY latest file, request the fixed
 // contemporaneous archive scan, not the latest European intensity field.
 if(!source||source.time!==phaseTime){
  const archive=typeof satelliteFrames!=='undefined'?satelliteFrames.file('radar',phaseTime):null;
  if(archive?.time===phaseTime&&!archive.forecast&&archive.amount)source={...archive,rateFactor:archive.rateFactor??12};
 }
 return source?{source,phase,phaseTime}:null;
}
function radarTransportFor(frame){
 if(!frame.forecast||!frame.amount)return null;
 const g=frame.grid,input=radarTransportInput(frame,ownRadarObservation());
 if(!input)return null;
 const {source,phase,phaseTime}=input;
 const lead=(frame.time-source.time)/60000;
 if(!(lead>0&&lead<=120)||frame.observationOnly&&!withinObservedRadarPhaseHorizon(frame.time,source.time,phaseTime))return null;
 const key=frame.key+'/'+source.time+'/'+phaseTime;
 if(radarTransportCache.has(key))return radarTransportCache.get(key);
 const w=120,h=90;
 const down=(amount,factor,grid)=>Float32Array.from({length:w*h},(_,i)=>{
  const lon=g.west+((i%w+.5)*g.nx/w-.5)*g.step,lat=g.south+((Math.floor(i/w)+.5)*g.ny/h-.5)*g.step;
  const x=Math.round((lon-grid.west)/grid.step),y=Math.round((lat-grid.south)/grid.step);
  if(x<0||y<0||x>=grid.nx||y>=grid.ny)return NaN;
  const v=packedCell(amount,y*grid.nx+x);
  return v>=0?Math.log1p(v*factor*grid.scale):NaN;
 });
 const m=radarPhaseMotion(down(source.amount,source.rateFactor,source.grid),down(frame.amount,frame.rateFactor??12,g),w,h,lead);
 // Sparse echoes may contain no comparable coarse block even at the first
 // lead. Permit strictly co-timed, stationary wet-cell phase evidence at
 // +5, and only homogeneous observed wet neighbourhoods at +10/+15.
 // This does not change radar rates or claim a measurement.
 const sg=source.grid,pg=phase.grid,sameGrid=['nx','ny','west','south','step'].every(k=>Math.abs(sg[k]-pg[k])<1e-8);
 const cells=sg.nx*sg.ny,national=source.priority===0||source.product==='RY'||/DWD RY|DWD RADOLAN/.test(source.source||'');
 const rvOrigin=Number.isFinite(frame.phaseAnchor)?frame.phaseAnchor:typeof frame.key==='string'&&frame.key.startsWith('fc/')?Number(frame.key.split('/')[1]):NaN;
 const support=national&&source.time===phaseTime&&sameGrid&&Number.isSafeInteger(cells)&&cells>0&&cells<=3000000&&typeof source.amount==='string'&&source.amount.length===4*Math.ceil(cells*2/3);
 const stationaryAmount=(lead===5||((lead===10||lead===15)&&source.time===rvOrigin&&sg.nx>=9&&sg.ny>=9&&m.valid.some(v=>!v)))&&support?source.amount:null;
 // A coarse displacement may carry a categorically different phase over a
 // concurrently observed wet phase boundary. Only an exact original
 // national RV/RY/Hymec pair can provide evidence of such a conflict.
 const boundaryGuard=support&&source.time===rvOrigin&&lead>=10&&lead<=30&&m.valid.some(Boolean);
 const boundaryAmount=boundaryGuard&&!stationaryAmount?source.amount:null;
 const transport=m.valid.some(Boolean)||stationaryAmount?{...m,classes:phase.classes,phaseGrid:phase.grid,lead,key,stationaryAmount,stationaryKey:stationaryAmount?[source.time,phaseTime,sg.west,sg.south,sg.nx,sg.ny,sg.step].join('/'):null,boundaryGuard,boundaryAmount}:null;
 radarTransportCache.set(key,transport);while(radarTransportCache.size>3)radarTransportCache.delete(radarTransportCache.keys().next().value);return transport;
}
function radarStablePhaseMask(amount,classes,g,key=null,decodedAmount=null){
 const prior=radarStablePhaseMask.cached;if(key&&prior?.key===key&&prior.amount===amount&&prior.classes===classes)return prior.mask;
 const n=g.nx*g.ny,raw=decodedAmount||atob(amount),row=new Uint8Array(n),mask=new Uint8Array(n);
 if(raw.length!==2*n||classes.length!==n)return mask;
 const accepted=c=>c===2||c===3||c===6||c===7;
 for(let y=0;y<g.ny;y++){let prev=0,count=0;
  for(let x=0;x<g.nx;x++){const i=y*g.nx+x,c=classes.charCodeAt(i),q=(raw.charCodeAt(i*2)|raw.charCodeAt(i*2+1)<<8)<<16>>16,v=q>0&&accepted(c)?c:0;count=v&&v===prev?count+1:v?1:0;prev=v;if(count>=9)row[i-4]=v;}
 }
 for(let x=0;x<g.nx;x++){let prev=0,count=0;
  for(let y=0;y<g.ny;y++){const i=y*g.nx+x,v=row[i];count=v&&v===prev?count+1:v?1:0;prev=v;if(count>=9)mask[i-4*g.nx]=v}
 }if(key)radarStablePhaseMask.cached={key,amount,classes,mask};return mask;
}
function transportedRadarPhase(frame,x,y,modelCode,decoded=null,stationaryDecoded=null,stableMask=null){
 const t=frame.transport,g=frame.grid;if(!t)return modelCode;
 const ix=Math.min(t.nx-1,Math.floor(x/g.nx*t.nx)),iy=Math.min(t.ny-1,Math.floor(y/g.ny*t.ny)),k=iy*t.nx+ix;
 if(!t.valid[k]){
  if(modelCode!==1||![5,10,15].includes(t.lead)||!t.stationaryAmount)return modelCode;
  const pg=t.phaseGrid,px=Math.round((g.west+x*g.step-pg.west)/pg.step),py=Math.round((g.south+y*g.step-pg.south)/pg.step);
  if(px<0||py<0||px>=pg.nx||py>=pg.ny)return modelCode;
  if(t.lead>5&&stableMask)return stableMask[py*pg.nx+px]||modelCode;
  const phaseAt=n=>decoded?decoded.charCodeAt(n):atob(t.classes.slice(Math.floor(n/3)*4,Math.floor(n/3)*4+4)).charCodeAt(n%3);
  const wetAt=n=>{const off=2*n;if(stationaryDecoded)return ((stationaryDecoded.charCodeAt(off)|stationaryDecoded.charCodeAt(off+1)<<8)<<16>>16)>0;const shift=off%3,b=atob(t.stationaryAmount.slice(Math.floor(off/3)*4,Math.floor(off/3)*4+(shift===2?8:4)));return ((b.charCodeAt(shift)|b.charCodeAt(shift+1)<<8)<<16>>16)>0;};
  const n=py*pg.nx+px,code=phaseAt(n);
  // Only common precipitating categories; do not extend freezing or hail.
  if(![2,3,6,7].includes(code)||!wetAt(n))return modelCode;
  // +10/+15 require every observed cell of a 9x9 source neighbourhood
  // to be wet and have the same explicit phase. Do not extrapolate a
  // transition boundary, a newly formed echo, or missing observations.
  if(t.lead>5){
   const radius=4;if(px<radius||py<radius||px+radius>=pg.nx||py+radius>=pg.ny)return modelCode;
   for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
    const i=n+dy*pg.nx+dx;if(phaseAt(i)!==code||!wetAt(i))return modelCode;
   }
  }
  return code;
 }
 const X=Math.round(x-t.flow[2*k]*g.nx/t.w),Y=Math.round(y-t.flow[2*k+1]*g.ny/t.h);
 if(X<0||Y<0||X>=g.nx||Y>=g.ny)return modelCode;
 const pg=t.phaseGrid||g,px=Math.round((g.west+X*g.step-pg.west)/pg.step),py=Math.round((g.south+Y*g.step-pg.south)/pg.step);
 if(px<0||py<0||px>=pg.nx||py>=pg.ny)return modelCode;
 const n=py*pg.nx+px,code=decoded?decoded.charCodeAt(n):atob(t.classes.slice(Math.floor(n/3)*4,Math.floor(n/3)*4+4)).charCodeAt(n%3);
 // Do not turn a verified wet phase boundary into a confidently shifted
 // liquid/solid class. This guard only rejects conflicting inferred common
 // phases when no valid model phase is available; it never substitutes
 // the stationary class or changes radar intensity.
 if(t.boundaryGuard&&t.lead>=10&&t.lead<=30&&modelCode===1&&[2,3,6,7].includes(code)){
  const dx=Math.round((g.west+x*g.step-pg.west)/pg.step),dy=Math.round((g.south+y*g.step-pg.south)/pg.step);
  if(dx>=0&&dy>=0&&dx<pg.nx&&dy<pg.ny){
   const d=dy*pg.nx+dx,c=decoded?decoded.charCodeAt(d):atob(t.classes.slice(Math.floor(d/3)*4,Math.floor(d/3)*4+4)).charCodeAt(d%3);
   if([2,3,6,7].includes(c)&&(code>=6)!==(c>=6)){
    const packed=t.stationaryAmount||t.boundaryAmount,off=2*d,shift=off%3,b=stationaryDecoded||null;
    const raw=b||packed&&atob(packed.slice(Math.floor(off/3)*4,Math.floor(off/3)*4+(shift===2?8:4))),i=b?off:shift;
    if(raw&&((raw.charCodeAt(i)|raw.charCodeAt(i+1)<<8)<<16>>16)>0)return modelCode;
   }
  }
 }
 if(frame.observationOnly)return [2,3,4,5,6,7].includes(code)?code:1;
 if(![2,3,6,7].includes(code))return modelCode;
 if([4,5,8,9,10,11].includes(modelCode))return modelCode;
 const family=c=>c===2||c===3?3:c;
 if(family(code)===family(modelCode)||modelCode===1)return code;
 // Conflicting classifications must not persist indefinitely. Respect a
 // model phase boundary along the motion path and stop carrying conflicts
 // after fifteen minutes; the longer forecast remains model diagnosed.
 if(t.lead>15)return modelCode;
 const origin=radarModelPhase(frame.models,g.west+X*g.step,g.south+Y*g.step);
 return origin>1&&family(origin)!==family(modelCode)?modelCode:code;
}

// Only the forecast timeline may use this fallback. A weather code / native
// ptype must actually identify a precipitating phase; a dry model's surface
// temperature alone does not determine the phase of a wet RV pixel. Keep
// conflicting direct phase signals open rather than inventing
// a mixed category. The first compatible, most spatially appropriate model
// provides the estimate. Cache per source grid cell; never change RV rates.
function forecastRadarModelPhase(frame,x,y,witness=null){
 if(!frame.forecast||!frame.observationOnly||!frame.forecastModelPhase)return 1;
 const g=frame.grid,lon=g.west+x*g.step,lat=g.south+y*g.step;
 let chosen=1,owner=null;
 const family=c=>c===2||c===3?3:c===4||c===5?5:c===9||c===10?9:c;
 for(const m of frame.models||[]){
  if(!Number.isFinite(m.time)||m.time>frame.time||frame.time-m.time>90*60000)continue;
  const d=m.d,q=d.grid,ix=Math.round((lon-q.west)/q.step),iy=Math.round((lat-q.south)/q.step);
  if(ix<0||iy<0||ix>=q.nx||iy>=q.ny)continue;
  const n=iy*q.nx+ix;
  if(!m.directPhaseCells)m.directPhaseCells=new Uint8Array(q.nx*q.ny);
  if(!m.directPhaseCells[n]){
   const get=id=>{if(!d.nativeMap)return realModelValue(d,{id},lon,lat,m.hour);const v=m.fieldValues?.[id]?.[n],scale=id==='ww'?1:d.scales?.[id]??q.scale;return v===undefined||v===q.missing||!(scale>0)?NaN:v*scale};
   const ww=get('ww'),type=get('ptype');
   const direct=[50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,77,80,81,82,83,84,85,86,87,88,89,90,96,99].includes(ww)||[1,3,5,6,7,8,12].includes(type);
   // RV intensity alone cannot confirm hail, graupel or ice pellets. A
   // model-only hail code may instead indicate a shower potential. Leave
   // these ambiguous echoes open until observations support them.
   const candidate=direct?radarModelPhase([m],lon,lat):1;
   m.directPhaseCells[n]=candidate>=2&&candidate<=7?candidate:1;
  }
  const code=m.directPhaseCells[n];if(code<=1)continue;
  if(chosen>1&&family(chosen)!==family(code))return 1;
  if(chosen===1){chosen=code;owner=m;}
 }
 if(witness&&owner)witness.model=owner;
 return chosen;
}
function radarWetPhase(frame,x,y,decoded=null,stationaryDecoded=null,stableMask=null,witness=null){
 const g=frame.grid,model=frame.observationOnly?1:radarModelPhase(frame.models,g.west+x*g.step,g.south+y*g.step);
 const phase=transportedRadarPhase(frame,x,y,model,decoded,stationaryDecoded,stableMask);
 return phase>1?phase:forecastRadarModelPhase(frame,x,y,witness);
}

function observationOnlyRadar(frame){
 if(!frame)return null;if(frame.observationOnly&&(frame.forecast||frame.classes))return frame;
 const {models,transport:oldTransport,...raw}=frame;
 raw.key=String(raw.key).split('/model/')[0].split('/observed-only')[0];raw.source=String(raw.source||'Radar').split(' · HymecNG-Fortschreibung')[0];
 // Historical radar contains intensity only. Attach an actual coincident
 // phase scan from the archive; never use a current phase for older scans.
 const ph=!raw.forecast&&!raw.classes?satelliteFrames.atOrBefore('phase',raw.time,5*60000):null;
 const phase=ph&&ownRadarMatch(raw.grid,ph.value.grid)?ph.value:null;
 if(phase){raw.classes=phase.classes;raw.phaseTime=ph.time;}
 const transport=radarTransportFor(raw);
 return {...raw,models:[],transport,observationOnly:true,key:raw.key+'/observed-only'+(phase?'/phase/'+ph.time:'')+(transport?'/'+transport.key:''),source:raw.source+(phase?' · HymecNG':transport?' · HymecNG-Fortschreibung':'')};
}
function ownRadarWithModels(frame){
 if(!frame||(!frame.amount&&!frame.rateSources))return frame;
 if(mapSource==='live'&&liveLayer==='satellite')return observationOnlyRadar(frame);
 if(!frame.forecast&&!frame.classes&&typeof satelliteFrames!=='undefined'){
  const ph=satelliteFrames.atOrBefore('phase',frame.time,5*60000);
  if(ph&&ph.time<=frame.time&&frame.time-ph.time<=5*60000&&ownRadarMatch(frame.grid,ph.value.grid))frame={...frame,classes:ph.value.classes,phaseTime:ph.time,key:frame.key+'/phase/'+ph.time,source:frame.source+' · DWD HymecNG'};
 }
 if(frame.models?.length)return frame;
 const models=radarPhaseModels(frame.time,!!frame.forecast),transport=radarTransportFor(frame);
 if(!models.length&&!transport)return frame;
 return {...frame,models,transport,source:frame.source+(transport?' · HymecNG-Fortschreibung':''),key:frame.key+'/model/'+models.map(m=>m.key).join('|')+(transport?'/transport/'+transport.key:'')};
}


// Own radar renderer. Raw grid data are observations/nowcasts, not RGB images.
// Only combine intensity and phase when their observation times and grids match.
const ownRadarCache=new Map();
const ownRadarColors={
 1:['#94efff','#42d9ff','#00b9ed','#008dbd','#00688e'],
 2:['#a0dbff','#68baff','#3694ee','#215ad4','#4b1594'],
 3:['#319dff','#0879df','#1260dc','#2736b7','#56178e'],
 4:['#ffd790','#ffb34c','#f68727','#e74b1b','#ae2c12'],
 5:['#ffd790','#ffb34c','#f68727','#e74b1b','#ae2c12'],
 6:['#d6c6ff','#ac94f5','#8c63e8','#7441c5','#4f2390'],
 7:['#f9a1d7','#f36aba','#e239a1','#ba247f','#861557'],
 8:['#dfddff','#b1bcff','#8894ed','#656ace','#5149a2'],
 9:['#ff49e9','#ff20e2','#ff00d4','#f000c7','#d800ad'],
 10:['#ff49e9','#ff20e2','#ff00d4','#f000c7','#d800ad'],
 11:['#bfedff','#82ccf3','#49a5d8','#267cb1','#15537e']
};
function ownRadarTier(rate){return rate<.5?0:rate<2?1:rate<5?2:rate<15?3:4}
function ownRadarMatch(a,b){return !!a&&!!b&&['nx','ny','west','south','step'].every(k=>Math.abs(a[k]-b[k])<1e-8)}
function ownRadarFresh(d,minutes=20,now=Date.now()){const t=Date.parse(d?.time);return Number.isFinite(t)&&t<=now&&now-t<=minutes*60000}
// Independent delivery paths: European OPERA and Switzerland provide
// complementary composites. Pick a valid per-cell measurement based on
// priority and recency, retaining an observed zero and marking missing data.
function radarObservationSources(now=Date.now()){
 const rows=[
  [typeof radarPointData==='undefined'?null:radarPointData,12,typeof radarPointData!=='undefined'?(radarPointData?.source||'DWD RY'):'DWD RY',0],
  [typeof operaRadarData==='undefined'?null:operaRadarData,1,'EUMETNET OPERA · CC BY 4.0',1],
  [typeof swissRadarData==='undefined'?null:swissRadarData,1,'MeteoSwiss PRECIP',2]
 ];
 return rows.filter(([d])=>ownRadarFresh(d,20,now)).map(([d,factor,source,priority])=>({time:Date.parse(d.time),grid:d.grid,amount:d.amount,rateFactor:factor,source,priority})).sort((a,b)=>b.time-a.time||a.priority-b.priority);
}
// Use the national five-minute observation as the common history/live basis.
// European and Swiss products fill missing cells, not valid national values.
// Limit time mixing to one scan interval.
const RADAR_SOURCE_TOLERANCE_MS=5*60000;
function useMatchedPhase(primaryTime,pairTime,phaseTime){return Number.isFinite(pairTime)&&Math.abs(primaryTime-phaseTime)>300000&&Math.abs(pairTime-phaseTime)<=300000&&Math.abs(primaryTime-pairTime)<=10*60000;}
function selectRadarSample(rows,phase=null){
 const samples=(rows||[]).filter(Boolean);if(!samples.length)return null;
 const latest=Math.max(...samples.map(s=>s.time));
 const ranked=samples.filter(s=>latest-s.time<=RADAR_SOURCE_TOLERANCE_MS),prefer=(best,s)=>!best||(s.priority??2)<(best.priority??2)||(s.priority??2)===(best.priority??2)&&s.time>best.time?s:best;
 const primary=ranked.reduce(prefer,null),pair=phase?.code>=2&&phase.code<=10?ranked.filter(s=>s.rate>0&&Math.abs(s.time-phase.time)<=300000).reduce(prefer,null):null;
 return primary; // Phase matching must not replace a valid intensity measurement.
}
function radarPacketPhase(d,point,now=Date.now()){
 if(!ownRadarFresh(d,20,now))return null;const g=d.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);if(x<0||x>=g.nx||y<0||y>=g.ny)return null;const i=y*g.nx+x,o=Math.floor(i/3)*4,code=atob(d.classes.slice(o,o+4)).charCodeAt(i%3);return code<=10?{code,time:Date.parse(d.time)}:null
}
function radarSourceCell(source,point){
 const g=source.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);
 if(x<0||y<0||x>=g.nx||y>=g.ny)return null;
 const v=packedCell(source.amount,y*g.nx+x);if(!Number.isFinite(v)||v<0)return null;
 return {rate:v*g.scale*source.rateFactor,amount:source.rateFactor===12?v*g.scale:NaN,time:source.time,source:source.source,priority:source.priority,instantaneous:source.rateFactor===1};
}
function pointRadarAt(point,now=Date.now()){
 if(!point)return null;
 const sources=radarObservationSources(now),latest=Math.max(...sources.map(s=>s.time));
 return selectRadarSample(sources.filter(s=>latest-s.time<=RADAR_SOURCE_TOLERANCE_MS).map(s=>radarSourceCell(s,point)),radarPacketPhase(typeof radarPhaseData==='undefined'?null:radarPhaseData,point,now));
}
function ownRadarObservation(){
 const sources=radarObservationSources(),latest=Math.max(...sources.map(s=>s.time));
 const ph=typeof radarPhaseData!=='undefined'&&ownRadarFresh(radarPhaseData)?radarPhaseData:null;
 const base=sources.filter(s=>latest-s.time<=RADAR_SOURCE_TOLERANCE_MS).sort((a,b)=>a.priority-b.priority||b.time-a.time)[0],pt=Date.parse(ph?.time);
 if(!base)return null; // A phase classification alone is not a measured intensity raster.
 const rateSources=sources.filter(s=>latest-s.time<=RADAR_SOURCE_TOLERANCE_MS&&ownRadarMatch(base.grid,s.grid));
 const phase=ph&&rateSources.some(s=>Math.abs(s.time-pt)<=5*60000)&&ownRadarMatch(base.grid,ph.grid)?ph:null;
 return {time:base.time,grid:base.grid,amount:base.amount,rateFactor:base.rateFactor,rateSources,classes:phase?.classes,phaseTime:phase?pt:null,source:[...rateSources].sort((a,b)=>a.priority-b.priority).map(s=>s.source).join(' + ')+(phase?' · Phase: DWD HymecNG':''),key:'multi-priority/'+rateSources.map(s=>s.source+'/'+s.time).join('|')+'/'+(phase?pt:'model')};
}
function ownRadarFrame(date,latest=false){
 const t=date.getTime(),obs=ownRadarObservation(),rv=typeof radarNowcastData!=='undefined'?radarNowcastData:null;
 const anchor=typeof typedRadarAnchor!=='undefined'&&Number.isFinite(typedRadarAnchor)&&liveLayer!=='satellite'?typedRadarAnchor:radarBaseTime();
 const forecastWanted=!latest&&(liveLayer==='satellite'?liveMinute>0:t>anchor);
 if(obs&&(latest||!forecastWanted&&obs.time===t))return ownRadarWithModels(obs);
 if(!forecastWanted){
  // A forecast that has since expired is never an observed radar raster.
  const archived=typeof satelliteFrames!=='undefined'?satelliteFrames.file('radar',t):null;
  if(archived?.time===t&&!archived.forecast)return ownRadarWithModels(archived);
  if(brightRadarFrames.has(t))return ownRadarWithModels(brightRadarFrames.get(t));
  for(const entry of ownRadarCache.values())if(!entry.frame.forecast&&entry.frame.time===t)return entry.frame;
  return null;
 }
 if(typeof nowcastMapFrames!=='undefined'&&nowcastMapFrames.has(t)){const f=nowcastMapFrames.get(t),base=Number(f.key.split('/')[1]),lead=(t-base)/60000;if(f.forecast&&f.time===t&&base<=Date.now()&&Date.now()-base<=25*60000&&lead>=5&&lead<=120&&lead%5===0)return ownRadarWithModels({...f,phaseAnchor:base})}
 if(!rv?.pointOnly&&ownRadarFresh(rv,25)){
  const base=Date.parse(rv.time),lead=(t-base)/60000,amount=rv.frames?.[lead];
  if(lead>=5&&lead<=120&&lead%5===0&&typeof amount==='string')return ownRadarWithModels({time:t,grid:rv.grid,amount,source:'RV · Prognose',forecast:true,key:'fc/'+base+'/'+lead,phaseAnchor:base});
 }
 if(brightForecastFrames.has(t)){const f=brightForecastFrames.get(t),base=Number(String(f.key).split('/')[2]);if(f.forecast&&f.time===t&&Number.isFinite(base)&&base<=Date.now()&&Date.now()-base<=30*60000&&t>base&&t-base<=120*60000)return ownRadarWithModels({...f,phaseAnchor:base});}
 return null;
}
function ownRadarPixel(frame,point){
 const g=frame.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);if(x<0||x>=g.nx||y<0||y>=g.ny)return null;
 const n=radarAdvectedIndex(frame,x,y);if(n<0)return null;const phaseCode=frame.classes?atob(frame.classes.slice(Math.floor(n/3)*4,Math.floor(n/3)*4+4)).charCodeAt(n%3):255,sample=selectRadarSample(frame.rateSources?.map(s=>radarSourceCell(s,frame.advection?[g.west+n%g.nx*g.step,g.south+Math.floor(n/g.nx)*g.step]:point)),{code:phaseCode,time:frame.phaseTime}),v=!frame.rateSources&&frame.amount?packedCell(frame.amount,n):NaN,rate=sample?sample.rate:v>=0?v*g.scale*(frame.rateFactor??12):NaN;
 const observedTime=sample?.time??frame.advection?.baseTime??frame.time,time=frame.advection?frame.time:observedTime,source=frame.advection?frame.source:sample?.source??frame.source,code=Math.abs(observedTime-frame.phaseTime)<=5*60000?phaseCode:255;
 if(!Number.isFinite(rate))return null;
 if(rate===0)return {code:0,rate,estimated:false,source,time};
 if(rate>0&&code>=2&&code<=11)return {code,rate,estimated:!!frame.advection||!!frame.forecast,source,time};
 if(rate>0){const witness={},modelCode=radarWetPhase(frame,x,y,null,null,null,witness),m=witness.model;
  const phaseSource=m?' · Phase geschätzt: '+m.d.model+' · Modelllauf '+m.d.run+' · gültig '+new Date(m.time).toISOString():'';
  return {code:modelCode,rate,estimated:modelCode>1,source:phaseSource?(source||'Radarprognose')+phaseSource:source,time};}
 if(code===1)return {code:1,rate,estimated:false,source,time};return null;
}
function drawOwnRadarSymbols(ctx,b,frame,mode='radar'){
 if(!frame)return 0;let count=0;ctx.save();
 for(let y=24;y<b.h-12;y+=55)for(let x=24;x<b.w-12;x+=55){
  let p=null,sx=x,sy=y;for(const [dx,dy] of [[0,0],[-12,0],[12,0],[0,-12],[0,12]]){const a=ownRadarPixel(frame,lonlat(x+dx,y+dy,b));if(a&&[4,5,6,7,8,9,10,11].includes(a.code)&&(mode!=='snowfall'||[6,7].includes(a.code))){p=a;sx=x+dx;sy=y+dy;break}}
  if(!p)continue;
  if(p.code===6){liveSymbolPath(ctx,'rain',sx-6,sy,5);liveSymbolPath(ctx,'snow',sx+6,sy,5)}
  else if(p.code===7)liveSymbolPath(ctx,'snow',sx,sy,7);
  else if([4,5].includes(p.code))liveSymbolPath(ctx,'freezing',sx,sy,7);
  else{ctx.beginPath();ctx.arc(sx,sy,4,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#172638';ctx.lineWidth=2;ctx.stroke()}
  count++;
 }ctx.restore();return count;
}
let radarRasterJob=null,radarRasterWorker=null,radarWorkerFailed=false,radarWarmTimer=null;
// Keep the newest eligible intensity and prefer its highest-priority source.
function radarPackedSelection(sources,i,tolerance,defaultTime,out){
 let latest=-Infinity,priority=Infinity,rate=NaN,time=defaultTime;
 const offset=i*2;
 for(const s of sources){const v=(s.data.charCodeAt(offset)|(s.data.charCodeAt(offset+1)<<8))<<16>>16;if(v<0)continue;if(latest===-Infinity)latest=s.time;if(latest-s.time>tolerance)break;
  if(s.priority<priority){rate=v*s.factor;time=s.time;priority=s.priority}
 }
 out[0]=rate;out[1]=time;
}
// The worker receives only the fields needed for this image, not whole model runs.
function radarWorkerPaint(frame,mode,colors,tolerance){
 const g=frame.grid,n=g.nx*g.ny,pixels=new Uint32Array(n),palette={};
 for(const [code,cs] of Object.entries(colors))palette[code]=cs.map(hex=>{const v=parseInt(hex.slice(1),16);return new Uint32Array(new Uint8Array([v>>16,v>>8&255,v&255,224]).buffer)[0]});
 const sources=frame.rateSources?.map(s=>({data:atob(s.amount),factor:s.rateFactor*s.grid.scale,time:s.time,priority:s.priority??2})),amount=!sources&&frame.amount?atob(frame.amount):null,classes=frame.classes?atob(frame.classes):null;
 if((amount&&amount.length!==n*2)||(classes&&classes.length!==n)||sources?.some(s=>s.data.length!==n*2))throw Error('Invalid raster');
 const transported=frame.transport?atob(frame.transport.classes):null,stationaryDecoded=frame.transport?.boundaryGuard||frame.transport?.stationaryAmount&&frame.transport.lead===5?atob(frame.transport.stationaryAmount||frame.transport.boundaryAmount):null,stableMask=frame.transport?.stationaryAmount&&frame.transport.lead>5?radarStablePhaseMask(frame.transport.stationaryAmount,transported,frame.transport.phaseGrid,frame.transport.stationaryKey,stationaryDecoded):null,advect=!!frame.advection,defaultTime=frame.advection?.baseTime??frame.time,selection=sources?[]:null;
 for(const m of frame.models||[])m.cells=new Uint8Array(m.d.grid.nx*m.d.grid.ny);
 for(let y=0;y<g.ny;y++)for(let x=0;x<g.nx;x++){
  const i=advect?radarAdvectedIndex(frame,x,y):y*g.nx+x,out=(g.ny-1-y)*g.nx+x;if(i<0)continue;let rate=NaN,time=defaultTime;
  if(sources){radarPackedSelection(sources,i,tolerance,defaultTime,selection);rate=selection[0];time=selection[1]}
  else if(amount){const v=(amount.charCodeAt(i*2)|amount.charCodeAt(i*2+1)<<8)<<16>>16;if(v>=0)rate=v*g.scale*(frame.rateFactor??12)}
  if(!Number.isFinite(rate))continue;if(!(rate>0))continue;
  let code=classes&&Math.abs(time-frame.phaseTime)<=300000?classes.charCodeAt(i):255;
  if(code===0||code===1||code===255)code=radarWetPhase(frame,x,y,transported,stationaryDecoded,stableMask);
  if(mode==='snowfall'&&code!==6&&code!==7)continue;
  pixels[out]=(palette[code]||palette[1])[mode==='types'?2:ownRadarTier(rate)];
 }return pixels.buffer;
}
function rememberRadarRaster(key,frame,mode,canvas){ownRadarCache.set(key,{canvas,frame,mode});while(ownRadarCache.size>3){const k=ownRadarCache.keys().next().value,old=ownRadarCache.get(k);ownRadarCache.delete(k);if(old?.canvas){old.canvas.width=0;old.canvas.height=0;}}}
function startRadarWorker(frame,mode,key){
 if(radarWorkerFailed||typeof Worker==='undefined'||frame.models?.some(m=>!m.d.nativeMap))return false;
 try{
  if(!radarRasterWorker){const src=[diagnoseLiquidPhase,phaseCodeFromModel,radarProfilePhase,radarModelPhase,forecastRadarModelPhase,radarWetPhase,radarStablePhaseMask,transportedRadarPhase,radarAdvectedIndex,ownRadarTier,useMatchedPhase,radarPackedSelection,radarWorkerPaint].map(f=>f.toString()).join('\n')+'\nonmessage=e=>{try{const p=e.data,b=radarWorkerPaint(p.frame,p.mode,p.colors,p.tolerance);postMessage({key:p.key,b},[b])}catch{postMessage({key:e.data.key,error:true})}}';const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));try{radarRasterWorker=new Worker(url)}finally{URL.revokeObjectURL(url)}}
  const job={key,worker:true};radarRasterJob=job;
  const fail=()=>{if(radarRasterJob!==job)return;clearTimeout(job.timeout);radarRasterWorker?.terminate();radarRasterWorker=null;radarWorkerFailed=true;radarRasterJob=null;refreshOwnRadarViews()};
  job.timeout=setTimeout(fail,15000);radarRasterWorker.onerror=fail;
  radarRasterWorker.onmessage=e=>{if(radarRasterJob!==job||e.data.key!==key)return;if(e.data.error)return fail();try{const c=document.createElement('canvas');c.width=frame.grid.nx;c.height=frame.grid.ny;const ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height);im.data.set(new Uint8ClampedArray(e.data.b));ctx.putImageData(im,0,0);rememberRadarRaster(key,frame,mode,c);clearTimeout(job.timeout);radarRasterJob=null;refreshOwnRadarViews()}catch{fail()}};
  radarRasterWorker.postMessage({key,mode,colors:ownRadarColors,tolerance:RADAR_SOURCE_TOLERANCE_MS,frame:{...frame,models:frame.models?.map(m=>({d:{nativeMap:true,grid:m.d.grid,scales:m.d.scales},time:m.time,fieldValues:m.fieldValues}))}});return true;
 }catch{radarWorkerFailed=true;radarRasterWorker?.terminate();radarRasterWorker=null;radarRasterJob=null;return false}
}
function ownRadarRaster(frame,mode='radar'){
 const cacheKey=mode==='radar'?frame.key:frame.key+'/'+mode;let cached=ownRadarCache.get(cacheKey);if(cached){ownRadarCache.delete(cacheKey);ownRadarCache.set(cacheKey,cached);return cached.canvas}
 if(radarRasterJob?.key===cacheKey)return null;
 // Allow a running worker to finish; never enqueue unbounded full-size frames.
 if(radarRasterJob?.worker)return null;
 radarRasterJob=null;
 const g=frame.grid,n=g.nx*g.ny,c=document.createElement('canvas');c.width=g.nx;c.height=g.ny;
 if(n>65536&&startRadarWorker(frame,mode,cacheKey))return null;
 const ctx=c.getContext('2d');if(!ctx)return null;
 const im=ctx.createImageData(g.nx,g.ny),pixels=new Uint32Array(im.data.buffer);
 // Build the RGBA lookup using typed arrays (native byte order).
 const palette={};for(const [code,colors] of Object.entries(ownRadarColors))palette[code]=colors.map(hex=>{const v=parseInt(hex.slice(1),16),b=new Uint8Array([v>>16,(v>>8)&255,v&255,224]);return new Uint32Array(b.buffer)[0]});
 const sources=frame.rateSources?.map(s=>({data:atob(s.amount),factor:s.rateFactor*s.grid.scale,time:s.time,priority:s.priority??2})),amount=!sources&&frame.amount?atob(frame.amount):null,classes=frame.classes?atob(frame.classes):null;
 if((amount&&amount.length!==n*2)||(classes&&classes.length!==n)||sources?.some(s=>s.data.length!==n*2))return null;
 // Packets are south-to-north; canvas rows are north-to-south.
 const transported=frame.transport?atob(frame.transport.classes):null,stationaryDecoded=frame.transport?.stationaryAmount||frame.transport?.boundaryAmount?atob(frame.transport.stationaryAmount||frame.transport.boundaryAmount):null,advect=!!frame.advection,defaultTime=frame.advection?.baseTime??frame.time,selection=sources?[]:null;
 const paintRows=(start,end)=>{for(let y=start;y<end;y++){let out=(g.ny-1-y)*g.nx;for(let x=0;x<g.nx;x++,out++){
  const i=advect?radarAdvectedIndex(frame,x,y):y*g.nx+x;if(i<0)continue;let rate=NaN,sampleTime=defaultTime;
  if(sources){radarPackedSelection(sources,i,RADAR_SOURCE_TOLERANCE_MS,defaultTime,selection);rate=selection[0];sampleTime=selection[1]}
  else if(amount){const v=(amount.charCodeAt(i*2)|(amount.charCodeAt(i*2+1)<<8))<<16>>16;if(v>=0)rate=v*g.scale*(frame.rateFactor??12)}
  // A measured dry cell or a gap is never turned into precipitation by a
  // different network's phase classification, even at the same timestamp.
  if(!Number.isFinite(rate))continue;
  if(!(rate>0))continue;
  let code=classes&&Math.abs(sampleTime-frame.phaseTime)<=5*60000?classes.charCodeAt(i):255;
  if(code===0||code===1||code===255)code=radarWetPhase(frame,x,y,transported,stationaryDecoded);
  if(mode==='snowfall'&&code!==6&&code!==7)continue;
  const color=palette[code]||palette[1],tier=mode==='types'?2:ownRadarTier(rate);
  pixels[out]=color[tier];
 }}};
 const finish=()=>{ctx.putImageData(im,0,0);
 rememberRadarRaster(cacheKey,frame,mode,c);};
 // Preserve every native grid cell, but yield to scroll, taps and map gestures.
 // Tiny grids remain synchronous for inexpensive previews and unit tests.
 if(n>65536&&typeof setTimeout==='function'&&typeof performance!=='undefined'){
  const job={key:cacheKey,row:0};radarRasterJob=job;
  const step=()=>{if(radarRasterJob!==job)return;
   if(document.hidden||(typeof activePage!=='undefined'&&activePage!=='map'&&(activePage!=='weather'||!homeMapsVisible()))){radarRasterJob=null;return;}
   const start=performance.now();do{paintRows(job.row,++job.row)}while(job.row<g.ny&&performance.now()-start<7);
   if(job.row<g.ny){setTimeout(step,0);return;}
   finish();radarRasterJob=null;refreshOwnRadarViews();
  };setTimeout(step,0);return null;
 }
 paintRows(0,g.ny);finish();
 return c;
}
function refreshOwnRadarViews(){
 globalThis.WeatherWarningSystem?.liveChanged?.();
 radarRevision++;if(activePage==='map')scheduleMap();
 if(activePage==='weather')scheduleHomeMaps();
 if(typeof navigator!=='undefined'&&!navigator.connection?.saveData&&!document.hidden&&(activePage==='map'||activePage==='weather'&&homeMapsVisible())&&!radarWarmTimer){radarWarmTimer=setTimeout(()=>{radarWarmTimer=null;if(radarRasterJob||document.hidden||!(activePage==='map'||activePage==='weather'&&homeMapsVisible()))return;const latest=mapSource==='live'&&liveLayer==='satellite'?satelliteRadarLive():ownRadarFrame(new Date(radarBaseTime()),true);if(latest&&!latest.forecast&&!(activePage==='map'&&liveLayer==='satellite'&&liveMinute!==0))ownRadarRaster(latest)},400)}
}
function readyRadarFrame(frame,mode='radar',allowOlder=false){
 if(frame&&ownRadarCache.has(mode==='radar'?frame.key:frame.key+'/'+mode))return frame;
 if(!allowOlder||frame?.forecast)return null;
 const now=Date.now();return [...ownRadarCache.values()].filter(e=>e.mode===mode&&!e.frame.supplemental&&!e.frame.forecast&&e.frame.time<=now&&now-e.frame.time<=20*60000&&(!frame||e.frame.time<=frame.time)).sort((a,b)=>b.frame.time-a.frame.time)[0]?.frame||null;
}
function ownRadarSource(frame){return frame?'Eigenes Radar · '+frame.source:'Radarquelle wird geladen'}
function ownRadarDescription(frame){if(frame?.forecast&&frame.observationOnly){const basis=frame.advection?'Radar-Nowcast (Ersatz) · Ausgangsmessung '+localTime(frame.advection.baseTime,{hour:'2-digit',minute:'2-digit'})+' · Neubildung/Auflösung unsicher':'DWD RV · Niederschlagsintensität';return basis+(frame.classes||frame.transport?' · HymecNG-Phase aus Messungen fortgeschrieben und unsicher':'')+(frame.models?.length?' · Ersatzphase bei fehlender Fortschreibung: '+[...new Set(frame.models.map(m=>m.d.model))].join(' / ')+' (Modellschätzung)':frame.classes||frame.transport?'':' · Phasendaten fehlen');}const scans=frame?.rateSources?.map(s=>s.source+' '+localTime(s.time,{hour:'2-digit',minute:'2-digit'})).join(' / ');return (scans?'Radar-Verbund · '+scans+' · DWD bevorzugt, Europa/Schweiz ergänzend (max. 5 Min. Versatz) · ':frame?.rateFactor===1?'Momentanrate · ':frame?.forecast?'Radar-Nowcast · ':'')+(frame?.classes?'Beobachtete Niederschlagsart: HymecNG · max. 5 Min. Versatz':'Radarintensität')+(frame?.models?.length?' · fehlende Phase aus '+[...new Set(frame.models.map(m=>m.d.model))].join(' / ')+' geschätzt':frame?.classes?'':' · Phasendaten fehlen')+(frame?.transport?' · HymecNG-Klassen bei übereinstimmender Radarstruktur oder kurzzeitig stabiler Niederschlagsphase fortgeschrieben; geschätzt':'')+(scans?' · Transparente Lücken: keine Radarmessung':'')}

function drawRealRadar(ctx,b,date,onChange=scheduleMap,allowOlder=false,mode='radar',cloud=true){
 const requested=ownRadarFrame(date,allowOlder);
 try{if(requested)ownRadarRaster(requested,mode);const frame=readyRadarFrame(requested,mode,allowOlder),img=frame&&ownRadarRaster(frame,mode);
  if(cloud&&mode==='radar'){
   // The home preview retains independent, timestamped latest observations;
   // only the time-controlled map must request the selected cloud validity.
   if(typeof activePage!=='undefined'&&activePage==='map'&&liveLayer==='radar'){
    const selected=radarCloudAt(frame?.time??date.getTime(),frame?.forecast??(!allowOlder&&liveMinute>0));
    if(selected?.prediction)drawTimelineRaster(ctx,b,selected.prediction.canvas,selected.prediction.bounds);
    else if(selected)drawSatelliteClouds(ctx,b,selected);
   }else drawSatelliteClouds(ctx,b,satelliteLayerInfo());
  }
  if(img){const g=frame.grid,[x,y]=xy(g.west-g.step/2,g.south+(g.ny-.5)*g.step,b),[right,bottom]=xy(g.west+(g.nx-.5)*g.step,g.south-g.step/2,b);drawSmoothRadarImage(ctx,img,x,y,right-x,bottom-y);if(mode==='radar')drawOperaWide(ctx,b,frame);return frame.key===requested?.key?'ready':'cached'}}catch{}
 if(!requested&&typeof fetch==='function'){if(allowOlder){fetchOperaRadar();fetchSwissRadar();if(!ownRadarFresh(radarPointData,12))fetchBrightRadar()}else fetchNowcastMapFrame(date)}
 return 'loading';
}
function prefetchNextRadar(date){
 if(document.hidden||navigator.connection?.saveData||liveMinute>=liveMaxMinute())return;
 const next=new Date(date.getTime()+300000),frame=ownRadarFrame(next);if(frame&&!radarRasterJob)ownRadarRaster(frame,liveLayer);else if(!frame&&!brightRadarPending.size)fetchNowcastMapFrame(next);
}
function smoothGust(d,p,pos,h){const g=d.grid,x=(pos[0]-g.west)/g.step,y=(pos[1]-g.south)/g.step,i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;const a=[[i,j,(1-u)*(1-v)],[i+1,j,u*(1-v)],[i,j+1,(1-u)*v],[i+1,j+1,u*v]];let sum=0;for(const [k,l,w] of a){if(w<1e-8)continue;const z=realModelValue(d,p,g.west+k*g.step,g.south+l*g.step,h);if(!Number.isFinite(z))return realModelValue(d,p,...pos,h);sum+=z*w;}return sum;}
function drawRealLiveField(ctx,b,fast){
 const info=realLiveInfo();if(info.timeline){drawSatelliteTimeline(ctx,b,info);return}
 if(info.temperatureHistory){drawTemperatureStations(ctx,b,info.temperatureHistory);return}
 if(info.historicalAnalysis){if(info.observedGrid)drawObservedField(ctx,b,liveAreaIds[liveLayer],info.observedGrid);return}
 if(info.satellite){drawSatelliteClouds(ctx,b,info);const shown=displayedSatelliteRadar(info);if(shown){const g=shown.frame.grid;drawOperaWide(ctx,b,shown.frame);drawSmoothRadarRaster(ctx,b,shown.canvas,[g.west-g.step/2,g.south-g.step/2,g.west+(g.nx-.5)*g.step,g.south+(g.ny-.5)*g.step]);}return}if(liveAreaIds[liveLayer]&&!info.observedGrid&&!info.radar)prepareLiveArea(mapRegion==='Deutschland');if(!info.available)return;
 if(info.image){drawLiveImage(ctx,b,liveLayer);return}
 if(info.radar){const status=drawRealRadar(ctx,b,info.date,scheduleMap,liveMinute===0,liveLayer);if(!fast)prefetchNextRadar(info.date);return}
 if(info.observedGrid){drawObservedField(ctx,b,liveAreaIds[liveLayer],info.observedGrid);return}
 if(!info.model)return;
 const id=liveAreaIds[liveLayer],d=info.model.d,p=fields[id],hour=info.model.hour;
 if(d.nativeMap&&!nativeFieldsReady(d,p,hour)){fetchNativeMapFields(d,p,hour);return}
 // Color the actual source cells once, not a resampled viewport. Pan/zoom
 // reuses the cell raster and never creates intermediate temperatures/böen.
 if(['temp2','wind','gust'].includes(id)){
  const values=decodeRealField(d,hour,id),scale=d.scales?.[id]??d.grid.scale;
  if(values&&Number.isFinite(scale)&&scale>0)drawObservedField(ctx,b,id,{grid:d.grid,values,scale,time:info.model.time,kind:'model',cacheKey:[d.file,d.model,d.run,d.generated,hour].join('/')});
  return;
 }
 const w=Math.max(2,Math.round(b.w/(fast?5:2))),h=Math.max(2,Math.round(b.h/(fast?5:2))),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),im=x.createImageData(w,h);
 if(['types','snowfall'].includes(liveLayer)&&d.nativeMap)for(const key of ['temp2','dew','rh2','ww','ptype'])if(d.frames[hour]?.[key]&&!d.decoded.has(hour+'/'+key))fetchNativeMapFields(d,{id:key,interval:0},hour);
 const param=id==='rainrate'?{...p,mapIntervalHours:mapInterval(d,id,hour)}:p;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const pos=lonlat((i+.5)/w*b.w,(j+.5)/h*b.h,b),v=realModelValue(d,param,...pos,hour),s=liveLayer==='temperature'?{temp:v}:['wind','gust'].includes(liveLayer)?{wind:v}:liveLayer==='radar'?{rate:v}:{cover:v};if(!Number.isFinite(v))continue;
  let color;if(['types','snowfall'].includes(liveLayer)){if(v<=0)continue;const f={d,hour,time:info.model.time,point:pos},code=modelPhaseAtPoint(f,true);if(liveLayer==='snowfall'&&![6,7].includes(code))continue;color=(ownRadarColors[code]||ownRadarColors[1])[liveLayer==='types'?2:ownRadarTier(v)]}else color=liveColor(liveLayer,s);if(!color)continue;const rgb=rgbForLive(color),n=(j*w+i)*4;im.data[n]=rgb[0];im.data[n+1]=rgb[1];im.data[n+2]=rgb[2];im.data[n+3]=255;
 }x.putImageData(im,0,0);ctx.drawImage(c,0,0,b.w,b.h);
}
const observationImages=new Map();
// Integer CTH opacity is validated on ingestion. Cache the exact RGBA
// transfer curve once; do not evaluate 1M powers or allocate per-cell arrays.
const observedCloudColors=new Uint32Array(102);
{
 const rgba=new Uint8Array(observedCloudColors.buffer);
 for(let v=1;v<=100;v++)rgba.set([242,246,250,Math.round((v/100)**1.7*145)],v*4);
 rgba.set([95,110,125,160],101*4);
}
function paintObservedCloud(values,nx,ny,data){
 const pixels=new Uint32Array(data.buffer,data.byteOffset,nx*ny);
 for(let y=ny-1,i=0;y>=0;y--){
  const start=y*nx;
  for(let j=0;j<nx;j++,i++){
   const v=values[start+j];
   if(v>=0&&v<=100&&v===(v|0)){pixels[i]=observedCloudColors[v];continue;}
   if(!Number.isFinite(v)){pixels[i]=observedCloudColors[101];continue;}
   // Retain the renderer's behavior for any future fractional opacity input.
   data.set([242,246,250,Math.round(Math.pow(Math.min(100,v)/100,1.7)*145)],i*4);
  }
 }
}
// The existing fields use 0.1-unit samples. Precompute RGBA for those
// levels once so painting full native grids doesn't allocate per cell.
const surfaceColorTables=new Map();
function surfaceColorTable(id){
 const layer=id==='temp2'?'temperature':id==='gust'?'gust':'wind',p=liveLayers[layer],min=Math.round(p.stops[0]*10),max=Math.round(p.stops.at(-1)*10);
 if(!surfaceColorTables.has(layer)){
  const values=new Uint32Array(max-min+1),rgba=new Uint8Array(values.buffer);
  for(let n=min;n<=max;n++){const v=n/10,color=liveColor(layer,id==='temp2'?{temp:v}:{wind:v});rgba.set([...rgbForLive(color),255],(n-min)*4);}
  surfaceColorTables.set(layer,{min,max,values});
 }
 return surfaceColorTables.get(layer);
}
function drawObservedField(ctx,b,id,selected=null){
 const field=selected??(typeof WeatherObservation!=='undefined'?(id==='cloud'?WeatherObservation.cloudField():WeatherObservation.mapField(id)):null);
 if(!field)return false;
 const g=field.grid,key=id+'/'+field.kind+'/'+(field.cacheKey??field.time);let c=observationImages.get(key);
 if(!c){c=document.createElement('canvas');c.width=g.nx;c.height=g.ny;const cx=c.getContext('2d'),im=cx.createImageData(g.nx,g.ny);
  if(id==='cloud')paintObservedCloud(field.values,g.nx,g.ny,im.data);
  else {
   const {min,max,values}=surfaceColorTable(id),pixels=new Uint32Array(im.data.buffer,im.data.byteOffset,g.nx*g.ny);
   const missing=new Uint32Array(Uint8Array.from([155,164,166,255]).buffer)[0];
   for(let y=g.ny-1,n=0;y>=0;y--)for(let x=0;x<g.nx;x++,n++){
    const raw=field.values[y*g.nx+x],v=field.scale===undefined?raw:raw===g.missing?NaN:raw*field.scale;
    pixels[n]=Number.isFinite(v)?values[clamp(Math.round(v*10),min,max)-min]:field.kind==='model'?0:missing;
   }
  }
  cx.putImageData(im,0,0);observationImages.set(key,c);
  let pixelBudget=[...observationImages.values()].reduce((sum,image)=>sum+image.width*image.height,0);
  while(observationImages.size>1&&(observationImages.size>6||pixelBudget>3000000)){const first=observationImages.keys().next().value,removed=observationImages.get(first);pixelBudget-=removed.width*removed.height;freeCanvas(removed);observationImages.delete(first);}
 }
 const [x,y]=xy(g.west-g.step/2,g.south+(g.ny-.5)*g.step,b),[right,bottom]=xy(g.west+(g.nx-.5)*g.step,g.south-g.step/2,b);ctx.save();if(field.kind==='observation'){ctx.beginPath();for(const r of basemapData().germany.rings)pathRing(ctx,r.coords,b);ctx.clip('evenodd');}ctx.imageSmoothingEnabled=id==='cloud';ctx.drawImage(c,x,y,right-x,bottom-y);ctx.restore();return true;
}
function realLiveLabels(){
 const info=realLiveInfo(),valid=Number.isFinite(info.date.getTime());
 document.querySelector('.live-map-note').textContent='Echte Beobachtungen und messdatengestützte Analysen; Modellprognosen getrennt gekennzeichnet. Zeitstempel und Datenverfügbarkeit je Produkt.';
 if(info.timeline){timelineLabels(info);return}
 if(info.historicalAnalysis){const field=info.observedGrid,status=field?'DWD · Archivierte +0-Analyse':'Historische Flächenanalyse lädt / nicht verfügbar';el('map-layer-title').textContent=liveLayers[liveLayer].label+' · Rückblick';for(const id of ['map-model-badge','map-overlay-data','map-data-notice'])el(id).textContent=status;el('map-overlay-model').textContent=info.source;el('map-valid').textContent=(field?'Analysezeit: ':'Gewählte Zeit: ')+forecastTimeText(info.date);el('map-view-description').textContent=field?'DWD ICON-D2-RUC · gespeicherte messdatengestützte Analyse, keine Prognose':'Kein bestätigtes Flächenraster für diese Stunde';el('map-interval').textContent=field?'Stündliche archivierte Analyse · Raster 0,02° · keine direkte Messung'+(liveLayer==='gust'&&field.gustInterval===60?' · Maximum der vorangegangenen Stunde':liveLayer==='gust'?' · Analyseböe zum Gültigkeitszeitpunkt':''):'Fehlende Analysedaten werden nicht mit nachträglichen Prognosen ersetzt.';el('map-time-label').textContent=forecastTimeText(info.date);return}
 if(info.temperatureHistory){const status=info.available?'Messpunkte · Rückblick':'Keine Messpunkte zur gewählten Zeit';el('map-layer-title').textContent='Temperatur · Rückblick';for(const id of ['map-model-badge','map-overlay-data','map-data-notice'])el(id).textContent=status;el('map-overlay-model').textContent=info.source;el('map-valid').textContent='Gewählte Zeit: '+forecastTimeText(info.date);el('map-view-description').textContent='DWD SYNOP · Messpunkte, kein Flächenraster';el('map-interval').textContent='Letzte Stationsmessung bis zur gewählten Stunde, maximal 35 Minuten älter. Messzeit beim Antippen.';el('map-time-label').textContent=forecastTimeText(info.date);return}
 if(info.satellite){const frame=displayedSatelliteRadar(info)?.frame,status=info.available?'Beobachtung':'Wolkenbild lädt';el('map-layer-title').textContent='Satellitenwolken + Niederschlagsradar';el('map-model-badge').textContent=status;el('map-overlay-model').textContent=info.source;el('map-overlay-data').textContent=frame?(Date.now()-frame.time>20*60000?'Letzter Radar-Scan · '+localTime(frame.time,{hour:'2-digit',minute:'2-digit'}):'Radar-Messung'):'Radar lädt …';el('map-data-notice').textContent=status;el('map-valid').textContent=(valid?'Satellit: '+forecastTimeText(info.date):'Satellit: keine Daten')+' · '+(frame?'Radar: '+forecastTimeText(new Date(frame.time)):'Radar: lädt …');el('map-view-description').textContent='Unabhängige Satelliten- und Radarbeobachtungen'+(wideRadarMapActive()&&displayedOperaWide(frame)?' · Europa-Ergänzung: OPERA NIMBUS, CC BY 4.0':'');el('map-interval').textContent='Farbige Niederschlagsflächen zeigen die Radarmessung über dem Satellitenbild. Beide Messzeiten stehen oben.';el('map-time-label').textContent='Jetzt';return}
 if(info.observedGrid){const analysis=info.observedGrid.kind==='analysis',stale=info.observedGrid.stale,status=stale?'Letzte Analyse · veraltet':analysis?'DWD · +0 h Analyse':'DWD · Beobachtungsanalyse';el('map-layer-title').textContent=(liveLayer==='wind'&&!analysis&&info.observedGrid.nominal10m!==true?'Mittlerer Wind · Stationsmesshöhen':liveLayers[liveLayer].label)+' · '+(analysis?'Analyse':'Beobachtungsanalyse');el('map-model-badge').textContent=status;el('map-overlay-model').textContent=info.source;el('map-overlay-data').textContent=status;el('map-data-notice').textContent=status;el('map-valid').textContent=info.kind+': '+forecastTimeText(info.date);el('map-view-description').textContent=info.source;el('map-interval').textContent=stale?'Letzte verfügbare 2,2-km-Analyse, nicht der aktuelle Ist-Zustand. Aktualisierung ausstehend; keine Warnableitung aus veralteten Feldern.':analysis?(liveLayer==='gust'&&Number.isFinite(info.observedGrid.gustInterval)?(info.observedGrid.gustInterval===60?'Böenmaximum '+timeText(new Date(info.observedGrid.gustStart))+' – '+timeText(info.date)+' · Modellanalyse, keine direkte Stationsmessung.':'Diagnostizierte Böe zur Analysezeit · keine direkte Stationsmessung.')+' Grau: außerhalb der Datenabdeckung.':'Flächendeckende aktuelle 2,2-km-Analyse mit Messdaten und Modellhintergrund; keine Vorhersage. Grau: außerhalb der Datenabdeckung.'):'Stationsbasierte Ersatzdarstellung; grau: keine ausreichenden Beobachtungen.';el('map-time-label').textContent=stale?'Letzte verfügbare Analyse':'Aktuelle Analyse';return}
 if(solarLayers.has(liveLayer)){const p=currentLiveImage(),state=liveImageCache.get(liveLayer)?.state,status=p&&state==='ready'?'Rasteranalyse':solarRequest?'Rasteranalyse lädt …':'Keine aktuelle Rasteranalyse';el('map-layer-title').textContent=liveLayers[liveLayer].label;el('map-model-badge').textContent=status;el('map-overlay-model').textContent=info.source;el('map-overlay-data').textContent=status;el('map-data-notice').textContent=status;el('map-valid').textContent=p?'Messintervall: '+forecastTimeText(new Date(p.start))+' – '+forecastTimeText(new Date(p.time)):'Keine gültige Datenzeit';el('map-view-description').textContent='DUETT · Satelliten- und Bodenmessungen · 2 km · CC BY 4.0';el('map-interval').textContent=liveLayer==='sunshine'?'Beobachtungsbasierte Sonnenscheindauer in Minuten während der letzten verfügbaren Stunde; keine Vorhersage.':'Beobachtungsbasierte mittlere Globalstrahlung während der letzten verfügbaren Stunde; keine Momentanmessung.';el('map-time-label').textContent='Letzte verfügbare Stunde';return}
 if(info.image){const p=currentLiveImage(),state=liveImageCache.get(liveLayer)?.state,status=!info.available?((liveLayer==='doppler'?dopplerRequest:liveImageryRequest)?'Bild wird geladen …':'Kein aktuelles Bild verfügbar'):state==='ready'?'Beobachtung':state==='error'?'Bild konnte nicht geladen werden':'Bild wird geladen …';el('map-layer-title').textContent=liveLayers[liveLayer].label;el('map-model-badge').textContent=status;el('map-overlay-model').textContent=info.source;el('map-overlay-data').textContent=status;el('map-data-notice').textContent=status;el('map-valid').textContent=valid?'Messzeit: '+forecastTimeText(info.date):'Keine gültige Datenzeit';el('map-view-description').textContent=info.source;el('map-interval').textContent=liveLayer==='doppler'?'Radialwind in m/s · Grün: zum Radar · Rot: vom Radar weg. '+(p?'Elevation '+p.elevation+'° · ':'')+'Nebeneinanderliegende Gegengeschwindigkeiten können Rotation andeuten; kein Tornadonachweis. Faltungs-/Störeffekte möglich.':liveLayer==='satellite'?'GeoColour: Wolkenbild (Tag / Nacht), keine Radarreflektivität.':'DWD DMAX: maximales Radarecho in dBZ in der vertikalen Luftsäule, keine Niederschlagsrate.';el('map-time-label').textContent='Letzte Beobachtung';return}
 const requested=info.radar&&valid?ownRadarFrame(info.date,liveMinute===0):null,own=info.radar?readyRadarFrame(requested,liveLayer,liveMinute===0):null,imageState=own?'ready':undefined;
 const rvEnd=info.radar&&liveMinute>0?typedRadarRvEndpoint():null,rvGap=rvEnd&&!requested&&info.date.getTime()>rvEnd.end;
 const status=!info.available&&!own?(nativeMapLoading.size&&liveAreaIds[liveLayer]?'Modellkarte lädt …':'Keine Daten'):info.radar?(own?(own.key===requested?.key?'Eigenes Radar':'Letzter Scan · Aktualisierung läuft'):rvGap?'Außerhalb DWD-RV-Horizont':'Radar wird geladen …'):info.observedGrid?'DWD · Beobachtungsanalyse':info.stations?'DWD · Messpunkte':(info.model?.d.nativeMap&&!nativeFieldsReady(info.model.d,fields[liveAreaIds[liveLayer]],info.model.hour)?'Originaldaten werden geladen':info.model?modelProvider(info.model.d.model)+' · Modell':'Keine Daten');
 el('map-layer-title').textContent=liveLayer==='temperature'?'Temperatur · '+(info.observedGrid?'Beobachtungsanalyse':info.stations?'Messpunkte':'Prognose'):['wind','gust'].includes(liveLayer)?liveLayers[liveLayer].label+' · '+(info.stations?'Messpunkte':'Modell'):info.radar?(liveLayer==='types'?'Niederschlagsart':liveLayer==='snowfall'?'Schneefallradar':'Niederschlagsradar')+' · '+(own?'eigene Darstellung':'RV'):liveLayer==='radar'?'Niederschlagsrate · Modell':liveLayers[liveLayer].label;
 el('map-model-badge').textContent=status;el('map-overlay-model').textContent=info.radar?ownRadarSource(own):info.source;el('map-overlay-data').textContent=status;
 el('map-data-notice').textContent=status;el('map-valid').textContent=info.radar?(imageState==='ready'?(own.forecast?'Radarprognose':'Radar-Messung')+': '+forecastTimeText(new Date(own.time)):'Radarzeit: '+(valid?forecastTimeText(info.date)+' angefragt':'nicht verfügbar')):valid&&info.available?info.kind+': '+forecastTimeText(info.date):'Keine gültige Datenzeit';
 el('map-view-description').textContent=info.radar?(own?'Quelle: '+own.source+(liveLayer==='radar'&&wideRadarMapActive()&&displayedOperaWide(own)?' · Europa-Ergänzung: OPERA NIMBUS, CC BY 4.0':'')+' · eigene Rasterdarstellung':'Radarquelle noch nicht verfügbar'):info.observedGrid?'SYNOP · räumliche Interpolation, keine Modellvorhersage':info.stations?'Quelle: Deutscher Wetterdienst · Fläche: Modell · Zahlen: aktuelle Stationsmessungen':'Quelle: '+(info.model?modelProvider(info.model.d.model)+' · '+info.model.d.model:'Keine Quelle')+' · Modellwerte, keine Messung';
 el('map-interval').textContent=!info.available?'Keine passende offene Datenquelle oder Zeit verfügbar.':info.radar?(own?ownRadarDescription(own)+(liveLayer==='radar'?(()=>{const c=radarCloudAt(own.time,!!own.forecast);return ' · Wolken: '+(c?.prediction?'Fortschreibung für '+forecastTimeText(new Date(c.time))+' (Basis '+timeText(new Date(c.sourceTime))+')':c?'Messung '+forecastTimeText(new Date(c.time)):'Keine zeitlich passende Wolkenebene')+'. Grün allein ist kein Sonnenscheinnachweis.'})():''):(rvGap?'DWD RV endet '+timeText(new Date(rvEnd.end))+'. Weitere Prognosedaten für die gewählte Zeit fehlen derzeit.':'Warte auf numerische Radardaten mit eigener Phasendarstellung.')):info.stations?'Stationspunkte: Messungen der letzten 90 Min. · Fläche: Modellzeitpunkt':'Modellzeitpunkt · tatsächlich verfügbarer Zeitschritt';
 el('map-time-label').textContent=liveHourlyMode()?localTime(info.date.getTime(),{hour:'2-digit',minute:'2-digit'})+' Uhr':liveMinute===0?'Letzte Radarzeit':info.radar?typedRadarSelectedLeadLabel(own):(liveMinute>0?'+':'')+liveMinute+' Min.';
 el('map-live-scenario').disabled=true;el('map-live-lightning').disabled=true;el('map-live-symbols').disabled=true;
}
function realRadarLegend(){
 el('legend-strip').hidden=true;el('legend-ticks').hidden=true;el('radar-type-legend').hidden=false;el('live-lightning-note').hidden=true;
 const view=liveLayer==='satellite'&&liveMinute<0&&mapRegion==='Europa'?timelineRadarView(selectedSatelliteInfo()):null,wide=view?.wide?.frame;
 const frame=wide?(view.base?.frame||wide):liveLayer==='satellite'&&liveMinute!==0?timelineRadar(satelliteTime()):liveLayer==='satellite'?readyRadarFrame(satelliteRadarLive(),'radar',true):!liveHourlyMode()?readyRadarFrame(ownRadarFrame(realLiveTime(),liveMinute===0),liveLayer,liveMinute===0):null,root=el('radar-type-legend'),typed=liveLayer==='types',snow=liveLayer==='snowfall';
 const key=[liveLayer,!!frame?.amount,!!frame?.classes,!!frame?.transport,!!frame?.models?.length,liveHourlyMode(),wide?.time||''].join('/');if(root.dataset.ownRadar===key&&root.querySelector('[data-own-radar-legend]'))return;root.dataset.ownRadar=key;
 const rows=snow?[[7,'Schnee'],[6,'Schneeregen']]:[[3,'Regen / Niesel'],[7,'Schnee'],[6,'Schneeregen'],[5,'Gefrierender Niederschlag'],[8,'Graupel'],[11,'Eiskörner'],[9,'Hagel'],[1,'Radarintensität · Phasendaten fehlen']];
 root.innerHTML='<div data-own-radar-legend style="display:grid;gap:5px">'+rows.map(([id,label])=>'<div style="display:flex;align-items:center;gap:8px"><span style="display:flex;width:90px;flex-shrink:0;height:9px;border-radius:3px;overflow:hidden">'+(typed?[ownRadarColors[id][2]]:ownRadarColors[id]).map(c=>'<i style="flex:1;background:'+c+'"></i>').join('')+'</span><span class="small">'+label+'</span></div>').join('')+'<div class="small">'+(typed?'Niederschlagsart':(snow?'Wasseräquivalent · ':'')+'Stufen: &lt;0,5 · 0,5–2 · 2–5 · 5–15 · ≥15 mm/h')+' · '+(frame?ownRadarDescription(frame):liveHourlyMode()?'Modellprognose · geschätzt':'Daten werden geladen / nicht verfügbar')+(wide?' · OPERA NIMBUS '+localTime(wide.time,{hour:'2-digit',minute:'2-digit'})+' · Phase nicht gemessen':'')+'</div></div>';
}
function initRealLive(){realLiveEnabled=true;el('map-live-data-mode').value='real';el('doppler-site').addEventListener('change',e=>{dopplerChoice=e.target.value;fetchDoppler();scheduleMap()});el('doppler-elevation').addEventListener('change',e=>{dopplerElevationChoice=e.target.value;syncDopplerSiteOptions();radarRevision++;fetchDoppler();scheduleMap()});el('map-live-data-mode').addEventListener('change',e=>{realLiveEnabled=e.target.value==='real';for(const id of ['map-live-scenario','map-live-lightning','map-live-symbols'])el(id).disabled=realLiveEnabled;stopPlay();resetLiveTime();if(realLiveEnabled&&imageLayers.has(liveLayer)){if(liveLayer==='doppler')fetchDoppler();else if(solarLayers.has(liveLayer))fetchSolar();else fetchLiveImagery()}scheduleMap()});resetLiveTime();scheduleMap();setTimeout(refreshRadarClock,0);setTimeout(warmModelCatalog,7000);setInterval(warmModelCatalog,5*60000);setTimeout(()=>{if(!document.hidden&&activePage==='map'&&!navigator.connection?.saveData){fetchLiveImagery();if(liveLayer==='doppler')fetchDoppler();if(solarLayers.has(liveLayer))fetchSolar();prepareLiveArea(true);for(const id of ['temp2','wind','rainrate']){const a=nativeAreaFrame(Date.now(),id,homeLocationPoint(location),true);if(a)fetchNativeMapFields(a.d,fields[id],a.hour,false)}}},1800);setInterval(()=>{if(!document.hidden){refreshRadarClock();if(activePage==='map'&&imageLayers.has(liveLayer)){if(liveLayer==='doppler')fetchDoppler();else if(solarLayers.has(liveLayer))fetchSolar();else fetchLiveImagery()}}},60000)}
function drawHomeMapOutline(ctx,b,point){const geo=basemapData();drawAdmin(ctx,geo.states,b,'#222a3990',.65);drawAdmin(ctx,[geo.germany],b,'#202838',1.25);const [x,y]=xy(...point,b);ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#142b42';ctx.stroke();}
function renderOwnHomeRadar(point){const id='radar',canvas=el('home-map-'+id);if(!canvas)return;const b=previewBounds(point),ctx=canvas.getContext('2d');ctx.setTransform(canvas.width/b.w,0,0,canvas.height/b.h,0,0);drawLiveBase(ctx,b);
 const cloudStatus=el('home-cloud-time');
 if(cloudStatus){
  const clouds=satelliteLayerInfo();
  if(clouds.available){
   drawSatelliteClouds(ctx,b,clouds);
   cloudStatus.textContent='Satellit '+localTime(clouds.date,{hour:'2-digit',minute:'2-digit'})+' · '+(clouds.mask?'DWD / Meteosat CTH':'GeoColour © EUMETSAT / NASA');
  }else cloudStatus.textContent='Kein aktuelles Satellitenbild';
 }
   const date=new Date(radarBaseTime()),status=Date.now()-date.getTime()<3600000?drawRealRadar(ctx,b,date,()=>{if(activePage==='weather'){const p=homeLocationPoint(location);if(p)renderOwnHomeRadar(p)}},true,'radar',!cloudStatus):'unavailable';
   const own=readyRadarFrame(ownRadarFrame(date,true),'radar',true),raw=own?ownRadarPixel(own,point):null,ground=raw?resolveLivePhase(point,raw,Date.now()):null,r=ground?.kind==='ground'?{...raw,code:ground.code,source:ground.source+' '+localTime(ground.time,{hour:'2-digit',minute:'2-digit'})+' · Rate: '+raw.source,time:raw.time,estimated:false}:raw;el('home-value-'+id).textContent=own?(r?(Number.isFinite(r.rate)?precipitationRateText(r.rate)+' mm/h · ':'')+(r.code>1?radarTypeNames[r.code]+(r.estimated?' (geschätzt)':'')+' · ':'')+(r.source||own.source)+' · '+localTime(r.time??own.time,{hour:'2-digit',minute:'2-digit'})+(status==='cached'?' · letzter Scan':''):'Keine Radarmessung am Ort'):status==='loading'?'Radar lädt …':'Radar nicht verfügbar';

 drawOwnRadarSymbols(ctx,b,own,'radar');drawHomeMapOutline(ctx,b,point);
}
function renderRealHomeMaps(point){
 const b=previewBounds(point);
 for(const [id] of homeMapLayers){const canvas=el('home-map-'+id);if(!canvas||!homeMapsVisible(canvas.closest('.home-maps')))continue;if(id==='radar'){renderOwnHomeRadar(point);continue}const ctx=canvas.getContext('2d');drawLiveBase(ctx,b);
  const field=id==='wind'?'gust':liveAreaIds[id],sample=WeatherObservation.mapField(field),ready=sample&&drawObservedField(ctx,b,field,sample),value=sample?WeatherObservation.sampleField(sample,point):NaN,unit=id==='temperature'?'°C':'km/h';
  const status=el('home-value-'+id);
  if(ready&&Number.isFinite(value))status.textContent=displayValue(value,unit)+' '+unit+' · '+(sample.stale?'Letzte Analyse (veraltet)':sample.kind==='analysis'?(field==='gust'&&Number.isFinite(sample.gustInterval)?(sample.gustInterval===60?'DWD Böenmaximum · Stunde bis':'DWD diagnostizierte Böe'):'DWD +0 h Analyse'):'SYNOP')+' '+localTime(sample.time,{hour:'2-digit',minute:'2-digit'});
  else if(id==='wind'&&!sample){
   // Same current-hour model fallback and gust interpolation as the full map.
   prepareLiveArea(true);
   const now=Date.now(),at=new Date(now);at.setUTCHours(at.getUTCHours(),0,0,0);
   let f=nativeAreaFrame(at.getTime(),'gust',point,true)||currentGridFrame([10,51],now,forecastPriority);
   if(f?.d.pointLocation||!f?.d.frames[f.hour]?.gust)f=null;
   if(!f){status.textContent='Keine aktuelle Böenanalyse am Ort';}
   else if(f.d.nativeMap&&!nativeFieldsReady(f.d,fields.gust,f.hour)){
    status.textContent='Böenmodell lädt …';fetchNativeMapFields(f.d,fields.gust,f.hour);
   }else{
    const w=180,h=80,c=document.createElement('canvas');c.width=w;c.height=h;
    const x=c.getContext('2d'),im=x.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
     const pos=lonlat((i+.5)/w*b.w,(j+.5)/h*b.h,b),v=smoothGust(f.d,fields.gust,pos,f.hour);
     if(!Number.isFinite(v))continue;
     const color=liveColor('gust',{wind:v});if(!color)continue;
     im.data.set([...rgbForLive(color),255],(j*w+i)*4);
    }
    x.putImageData(im,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(c,0,0,b.w,b.h);c.width=0;c.height=0;
    const v=smoothGust(f.d,fields.gust,point,f.hour);
    status.textContent=Number.isFinite(v)?displayValue(v,unit)+' '+unit+' · '+f.d.model+' · Modell '+localTime(f.time,{hour:'2-digit',minute:'2-digit'}):'Keine Böendaten am Ort';
   }
  }else status.textContent='Keine aktuelle Analyse am Ort';
  drawHomeMapOutline(ctx,b,point);
 }
}


// Geographic borders: Natural Earth, 1:110m Admin 0 (public domain).
const mapBoundaries = EXTRA_GEO.countries;
const mapModels = {
 'ICON-D2': {max:48,step:1,bias:0,phase:0,grid:.035},
 'ICON-D2-RUC': {max:27,step:1,bias:0,phase:0,grid:.02},
 'ICON-EU': {max:120,step:3,bias:.35,phase:.8,grid:.09},
 'IFS': {max:168,step:3,bias:-.3,phase:1.5,grid:.12},
 'GFS': {max:240,step:6,bias:.55,phase:2.1,grid:.25},
 'AIFS': {max:360,step:6,bias:.1,phase:2.8,grid:.5},
 'AIFS-ENS Control': {max:360,step:6,bias:.15,phase:3.2,grid:.5}
};
const palettes={
 surfaceTemperature:temperatureMapColors,
 surfaceWind:windMapColors,
 temp:['#5b2495','#424fbc','#409add','#67d5d4','#c2eb81','#f8d56d','#f59248','#d9444e','#9e2268'],
 rain:['#e6edf4','#b9e4ec','#69cddb','#32abbe','#369b71','#d7d94b','#f5b446','#e36341','#9a295e'],
 wind:['#e6f1df','#92d7b9','#53bfaa','#3e99b6','#6654b4','#b74d9d','#f18b60','#f4d76b','#9e3e43'],
 moisture:['#ad704a','#d7b368','#f3e6ab','#cadd94','#89cd9b','#4dab93','#2680aa','#355fa7','#563b9b'],
 index:['#e6edf4','#b2dce5','#75c9db','#50be8c','#a8d560','#e9d35b','#f7a44a','#e76052','#a62d70'],
 negative:['#ab3174','#d46a6b','#efa56a','#efd491','#c4e49e','#7fcdaf','#66b5d0','#9ad2df','#e4eef6'],
 snow:['#e4edf1','#c6e7f5','#9ed8f2','#61c0e0','#499cdd','#4967c0','#6652aa','#a75cba','#de8bd0']
};
const P=(id,group,label,unit,stops,palette,mode,interval=0)=>({id,group,label,unit,stops,palette,mode,interval});
const mapParameters=[
 P('weathercombo','Großwetterlage','Wetterentwicklung · Wolken & Niederschlag','mm/h',[0,.5,2,5,15],'rain','cloud'),
 P('synoptic','Großwetterlage','Großwetterlage · 500 hPa + Bodendruck','dam',[480,500,520,535,550,565,580,595,610],'temp','z500'),
 P('syn850','Großwetterlage','Temperatur · 850 hPa + Bodendruck','°C',[-30,-20,-15,-10,-5,0,10,20,30],'temp','t850'),
 P('syn500','Großwetterlage','Temperatur · 500 hPa + Geopotential','°C',[-55,-45,-40,-35,-30,-25,-20,-15,-5],'temp','t500'),
 P('temp2','Temperatur & Feuchte','Temperatur · 2 m','°C',temperatureMapStops,'surfaceTemperature','temp'),
 P('feels','Temperatur & Feuchte','Gefühlte Temperatur','°C',[-25,-15,-10,-5,0,5,10,15,25],'temp','feels'),
 P('dew','Temperatur & Feuchte','Taupunkt · 2 m','°C',[-15,-10,-5,0,5,10,15,20,25],'temp','dew'),
 P('ground','Temperatur & Feuchte','Lufttemperatur · 5 cm','°C',[-20,-10,-5,0,5,10,15,20,30],'temp','ground'),
 P('tground','Temperatur & Feuchte','Oberflächentemperatur','°C',[-20,-10,-5,0,5,10,15,20,30],'temp','ground'),
 P('t850','Temperatur & Feuchte','Temperatur · 850 hPa','°C',[-20,-15,-10,-5,0,5,10,15,20],'temp','t850'),
 P('t700','Temperatur & Feuchte','Temperatur · 700 hPa','°C',[-30,-25,-20,-15,-10,-5,0,5,10],'temp','t700'),
 P('t500','Temperatur & Feuchte','Temperatur · 500 hPa','°C',[-45,-40,-35,-30,-25,-20,-15,-10,-5],'temp','t500'),
 P('rh','Temperatur & Feuchte','Relative Feuchte · 2 m','%',[0,15,30,45,60,70,80,90,100],'moisture','rh'),
 P('rainrate','Niederschlag & Schnee','Niederschlagsrate','mm/h',[0,.1,.5,1,2,4,8,15,25],'rain','rainrate'),
 P('rain1','Niederschlag & Schnee','Niederschlag · 1 h','mm',[0,.1,.5,1,2,4,8,15,25],'rain','rain1',1),
 P('rain2','Niederschlag & Schnee','Niederschlag · 2 h','mm',[0,.2,.5,1,3,6,12,25,50],'rain','rain2',2),
 P('rain3','Niederschlag & Schnee','Niederschlag · 3 h','mm',[0,.5,1,2,5,10,20,35,60],'rain','rain3',3),
 P('rain6','Niederschlag & Schnee','Niederschlag · 6 h','mm',[0,.5,1,2,5,10,20,35,60],'rain','rain6',6),
 P('rain12','Niederschlag & Schnee','Niederschlag · 12 h','mm',[0,1,2,5,10,20,35,60,100],'rain','rain12',12),
 P('rain24','Niederschlag & Schnee','Niederschlag · 24 h','mm',[0,1,3,5,10,20,35,60,100],'rain','rain24',24),
 P('rain48','Niederschlag & Schnee','Niederschlag · 48 h','mm',[0,2,5,10,20,40,60,100,150],'rain','rain48',48),
 P('rain72','Niederschlag & Schnee','Niederschlag · 72 h','mm',[0,5,10,20,40,60,100,150,250],'rain','rain72',72),
 P('rainTotal','Niederschlag & Schnee','Niederschlag · Summe seit Modellstart','mm',[0,5,10,20,40,60,100,150,250],'rain','rainTotal'),
 P('conv','Niederschlag & Schnee','Konvektive QPF · 24 h','mm',[0,.5,1,2,5,10,20,40,80],'rain','conv',24),
 P('strat','Niederschlag & Schnee','Stratiforme QPF · 24 h','mm',[0,.5,1,2,5,10,20,40,80],'rain','strat',24),
 P('snownew','Niederschlag & Schnee','Neuschnee · 24 h','cm',[0,1,2,5,10,15,25,40,60],'snow','snownew',24),
 P('snowdepth','Niederschlag & Schnee','Schneehöhe','cm',[0,1,5,10,20,30,50,75,100],'snow','snowdepth'),
 P('snowline','Niederschlag & Schnee','Schneefallgrenze','m',[0,200,400,600,1000,1500,2000,2500,3500],'index','snowline'),
 P('freezing','Niederschlag & Schnee','Nullgradgrenze','m',[0,200,400,600,1000,1500,2000,2500,3500],'index','freezing'),
 P('wind','Wind & Druck','Wind · 10 m','km/h',windMapStops,'surfaceWind','wind'),
 P('gust','Wind & Druck','Windböen · 10 m','km/h',windMapStops,'surfaceWind','gust'),
 P('jet','Großwetterlage','Jetstream · 300 hPa','m/s',[0,10,20,30,40,50,60,75,90],'wind','jet'),
 P('slp','Großwetterlage','Bodendruck · Hochs & Tiefs','hPa',[970,980,990,1000,1010,1020,1030,1040,1050],'temp','slp'),
 P('z500','Großwetterlage','Geopotential · 500 hPa · Höhenhochs & -tiefs','dam',[480,500,520,535,550,565,580,595,610],'temp','z500'),
 P('cloud','Wolken & Sicht','Gesamtbewölkung','%',[0,10,25,40,50,60,75,90,100],'moisture','cloud'),
 P('lowcloud','Wolken & Sicht','Tiefe Bewölkung','%',[0,10,25,40,50,60,75,90,100],'moisture','cloud'),
 P('midcloud','Wolken & Sicht','Mittelhohe Bewölkung','%',[0,10,25,40,50,60,75,90,100],'moisture','cloud'),
 P('highcloud','Wolken & Sicht','Hohe Bewölkung','%',[0,10,25,40,50,60,75,90,100],'moisture','cloud'),
 P('visibility','Wolken & Sicht','Sichtweite','km',[0,.05,.1,.2,.5,1,3,10,20],'negative','visibility'),
 P('radiation','Sonne & Strahlung','Globalstrahlung · Modellintervall','W/m²',[0,10,50,100,200,400,600,800,1000],'index','unavailable'),
 P('cape','Konvektion & Gewitter','SBCAPE','J/kg',[0,50,100,250,500,1000,1500,2500,4000],'index','cape'),
 P('mlcape','Konvektion & Gewitter','MLCAPE','J/kg',[0,50,100,250,500,1000,1500,2500,4000],'index','mlcape'),
 P('mucape','Konvektion & Gewitter','MUCAPE','J/kg',[0,50,100,250,500,1000,1500,2500,4000],'index','mucape'),
 P('cin','Konvektion & Gewitter','SBCIN','J/kg',[-250,-150,-100,-75,-50,-25,-10,-5,0],'negative','cin'),
 P('mlcin','Konvektion & Gewitter','MLCIN','J/kg',[-250,-150,-100,-75,-50,-25,-10,-5,0],'negative','mlcin'),
 P('ki','Konvektion & Gewitter','K-Index','°C',[0,5,10,15,20,25,30,35,40],'index','ki'),
 P('li','Konvektion & Gewitter','Lifted Index','K',[-12,-8,-5,-3,0,2,4,6,10],'negative','li'),
 P('tt','Konvektion & Gewitter','Total Totals (TT)','K',[20,25,30,35,40,45,50,55,60],'index','tt'),
 P('dcape','Konvektion & Gewitter','DCAPE','J/kg',[0,100,250,500,750,1000,1250,1500,2000],'index','dcape'),
 P('s01','Scherung & Helizität','Scherung · 0–1 km','m/s',[0,2,4,6,8,10,15,20,25],'index','s01'),
 P('s03','Scherung & Helizität','Scherung · 0–3 km','m/s',[0,4,8,12,16,20,25,30,40],'index','s03'),
 P('s06','Scherung & Helizität','Scherung · 0–6 km','m/s',[0,5,10,15,20,25,30,40,50],'index','s06'),
 P('srh01','Scherung & Helizität','Helizität · 0–1 km','m²/s²',[0,25,50,75,100,150,200,300,400],'index','srh01'),
 P('srh03','Scherung & Helizität','Helizität · 0–3 km','m²/s²',[0,50,100,150,200,250,350,500,700],'index','srh03'),
 P('thetae','Vertikalprofil','Theta-e · 850 hPa (abgeleitet)','K',[270,280,290,300,310,320,330,340,350],'temp','thetae'),
 P('lcl','Vertikalprofil','LCL · über Grund','m',[0,250,500,750,1000,1500,2000,2500,3500],'index','lcl'),
 P('lfc','Vertikalprofil','LFC · über Grund','m',[0,250,500,750,1000,1500,2000,3000,4000],'index','lfc'),
 P('el','Vertikalprofil','EL · über Grund','m',[0,1000,2000,4000,6000,8000,10000,12000,15000],'index','el'),
 P('lapse','Vertikalprofil','Lapse Rate · 850–500 hPa','K/km',[2,3,4,5,6,7,8,9,10],'index','lapse'),
 P('lapse7','Vertikalprofil','Lapse Rate · 700–500 hPa','K/km',[2,3,4,5,6,7,8,9,10],'index','lapse7'),
 P('pwat','Vertikalprofil','Niederschlagbares Wasser','mm',[0,5,10,15,20,25,35,45,60],'moisture','pwat'),
 P('rh850','Vertikalprofil','Relative Feuchte · 850 hPa','%',[0,15,30,45,60,70,80,90,100],'moisture','rh850'),
 P('rh700','Vertikalprofil','Relative Feuchte · 700 hPa','%',[0,15,30,45,60,70,80,90,100],'moisture','rh700'),
 P('rh500','Vertikalprofil','Relative Feuchte · 500 hPa','%',[0,15,30,45,60,70,80,90,100],'moisture','rh500')
];
// The same level catalogue applies to all actual model providers. A field
// remains explicitly unavailable until that model supplied it.
for(const lev of [1000,975,950,925,900,850,800,700,600,500,400,300,250,200,150,100]){
 const label=lev+' hPa';
 if(!mapParameters.some(p=>p.id==='t'+lev))mapParameters.push(P('t'+lev,'Höhenwetter · Temperatur','Temperatur · '+label,'°C',[-70,-55,-40,-25,-15,-5,5,15,25],'temp','t850'));
 if(!mapParameters.some(p=>p.id==='rh'+lev))mapParameters.push(P('rh'+lev,'Höhenwetter · Feuchte','Relative Feuchte · '+label,'%',[0,15,30,45,60,70,80,90,100],'moisture','rh850'));
 if(!mapParameters.some(p=>p.id==='z'+lev))mapParameters.push(P('z'+lev,'Höhenwetter · Geopotential','Geopotential · '+label,'dam',[50,150,250,400,550,750,950,1100,1250],'temp','z500'));
 mapParameters.push(P('windp'+lev,lev===250?'Großwetterlage':'Höhenwetter · Wind',lev===250?'Jetstream · 250 hPa':'Wind · '+label,'m/s',[0,5,10,15,20,30,40,60,80],'wind','jet'),P('u'+lev,'Höhenwetter · Wind','Westwindkomponente U · '+label,'m/s',[-50,-30,-20,-10,0,10,20,30,50],'negative','jet'),P('v'+lev,'Höhenwetter · Wind','Südwindkomponente V · '+label,'m/s',[-50,-30,-20,-10,0,10,20,30,50],'negative','jet'),P('winddirp'+lev,'Höhenwetter · Wind','Windrichtung · '+label,'°',[0,45,90,135,180,225,270,315,360],'index','unavailable'),P('q'+lev,'Höhenwetter · Feuchte','Spezifische Feuchte · '+label,'g/kg',[0,.5,1,2,3,5,8,12,18],'moisture','unavailable'));
}
mapParameters.push(P('s850500','Scherung & Helizität','Vektorscherung · 850–500 hPa','m/s',[0,5,10,15,20,25,30,40,50],'index','unavailable'),P('lclApprox','Vertikalprofil','LCL · Näherung aus T/Td','m AGL',[0,250,500,750,1000,1500,2000,2500,3500],'index','unavailable'),P('ehi03','Gefahrenindizes','EHI · ML-CAPE / SRH 0–3 km','',[0,.25,.5,1,2,3,4,5,8],'index','unavailable'),P('dcapeSpeed','Gefahrenindizes','Ideale Abwindgeschwindigkeit aus DCAPE','km/h',[0,20,40,60,80,100,120,150,200],'wind','unavailable'));
mapParameters.push(P('scp','Gefahrenindizes','Supercell Composite (SCP · effektiv)','',[0,.25,.5,1,2,4,8,12,20],'index','unavailable'),P('stp','Gefahrenindizes','Significant Tornado (STP · effektiv)','',[0,.25,.5,1,2,3,5,8,12],'index','unavailable'),P('ship','Gefahrenindizes','Significant Hail (SHIP)','',[0,.25,.5,1,1.5,2,3,4,6],'index','unavailable'),P('hail','Gefahrenindizes','Potenzielle maximale Hagelgröße · ICON-D2-RUC','cm',[0,.5,1,2,3,4,5,7.5,10],'index','unavailable'),P('downburst','Gefahrenindizes','Wet Microburst Severity Index (WMSI)','',[0,10,25,50,75,100,150,200,300],'index','unavailable'));
mapParameters.push(
 P('snowWater','Niederschlag & Schnee','Schneewasseräquivalent · SWE','mm',[0,1,2,5,10,20,40,80,150],'snow','snowWater'),
 P('snowDensity','Niederschlag & Schnee','Schneedichte','kg/m³',[50,100,150,200,250,350,450,600,900],'index','snowDensity'),
 P('snowWaterTotal','Niederschlag & Schnee','Schneefallwasser · akkumuliert','mm',[0,1,2,5,10,20,40,80,150],'snow','snowWaterTotal')
);
mapParameters.push(P('reflectivity','Niederschlag & Schnee','Simulierte Radarreflektivität (Modell)','dBZ',[0,10,20,30,40,45,50,55,65],'rain','rainrate'),P('wind100','Wind & Druck','Wind · 100 m','km/h',[0,10,20,30,40,60,80,100,120],'wind','wind'),P('cloudbase','Wolken & Sicht','Konvektive Wolkenbasis','m',[0,250,500,1000,2000,3000,5000,8000,12000],'index','lcl'),P('cloudtop','Wolken & Sicht','Konvektive Wolkenobergrenze','m',[0,1000,2000,4000,6000,8000,10000,12000,15000],'index','el'),P('deepcloudtop','Wolken & Sicht','Obergrenze tiefer Konvektion','m',[0,1000,2000,4000,6000,8000,10000,12000,15000],'index','el'),P('mucin','Konvektion & Gewitter','MUCIN','J/kg',[-250,-150,-100,-75,-50,-25,-10,-5,0],'negative','mlcin'),P('tsnow','Niederschlag & Schnee','Schneetemperatur','°C',[-25,-20,-15,-10,-5,0,5,10,15],'temp','ground'),P('tmin','Temperatur & Feuchte','Modellminimum im Ausgabeintervall','°C',[-20,-10,-5,0,5,10,15,20,30],'temp','temp'),P('tmax','Temperatur & Feuchte','Modellmaximum im Ausgabeintervall','°C',[-20,-10,-5,0,5,10,15,20,30],'temp','temp'));
let mapModel='ICON-D2',mapRun=12,mapHour=0,mapZoom=1,mapPoint=null,mapPointName='',mapTimer=null,mapFrame=null,mapView=null,mapCenter=null;
const mapCanvas=el('model-canvas');
const mapBuffer=document.createElement('canvas');
const modelRasterCache=new Map();
function freeCanvas(c){if(c){c.width=1;c.height=1;}}
function clearModelRasters(){for(const r of modelRasterCache.values())freeCanvas(r.canvas);modelRasterCache.clear();}
const mapSnapshot=document.createElement('canvas');
let snapshotBounds=null,snapshotKey='',mapGesture=false,gestureTimer=null;
function releaseMapGraphics(){
 if(mapFrame!==null){cancelAnimationFrame(mapFrame);mapFrame=null}
 if(gestureTimer!==null){clearTimeout(gestureTimer);gestureTimer=null}
 mapGesture=false;snapshotBounds=null;snapshotKey='';mapView=null;
 clearModelRasters();
 for(const c of [mapCanvas,mapSnapshot,mapBuffer,terrainCanvas,liveBuffer])freeCanvas(c);
 terrainRenderKey='';liveRasterKey='';terrainCanvas=null;liveBuffer=null;
 for(const r of ownRadarCache.values())freeCanvas(r.canvas);ownRadarCache.clear();
 satelliteFrames.cancelObsolete();
 if(radarRasterJob?.timeout)clearTimeout(radarRasterJob.timeout);
 radarRasterJob=null;radarRasterWorker?.terminate();radarRasterWorker=null;
 if(radarWarmTimer!==null){clearTimeout(radarWarmTimer);radarWarmTimer=null}
 clearCloudNowcast();resetObservedRadarMotion();cthRecent.clear();radarTransportCache.clear();lastSatelliteRadar=null;lastSatelliteObservation=null;
 radarModelCellCache.clear();nowcastMapFrames.clear();brightRadarFrames.clear();brightForecastFrames.clear();
 for(const c of observationImages.values())freeCanvas(c);observationImages.clear();
 demQueue=[];demVisible=[];demCache.clear();tileQueue=[];tileActive=[];tileViewKey='';tileCache.clear();
 nativeMapEpoch++;for(const q of nativeFieldQueue.splice(0))q.resolve(null);
 for(const d of nativeMapModels.values())d.decoded.clear();
}

const modelSelect=el('map-model'),parameterSelect=el('map-parameter');
const fields=Object.fromEntries(mapParameters.map(p=>[p.id,p]));
const mapOptions=()=>mapLayer==='hail'&&mapSource==='model'?['ICON-D2-RUC']:Object.keys(mapModels).filter(m=>m!=='ICON-D2-RUC'&&(mapRegion==='Deutschland'||m!=='ICON-D2'));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function baseBounds(){
 const b=mapRegion==='Deutschland'?{west:3.8,east:16.7,south:46.3,north:55.8,w:640,h:760}:{west:-25,east:42,south:34,north:71,w:740,h:680};
 if(!mapFullScreen||!mapCanvas.parentElement?.clientWidth||!mapCanvas.parentElement?.clientHeight)return b;
 const box=mapCanvas.parentElement,w=box.clientWidth,h=box.clientHeight,scale=Math.min(2,900/Math.max(w,h)),ratio=(w/h)/(b.w/b.h);
 if(ratio>1){const pad=(b.east-b.west)*(ratio-1)/2;b.west-=pad;b.east+=pad}
 else{const pad=(b.north-b.south)*(1/ratio-1)/2;b.south-=pad;b.north+=pad}
 b.south=clamp(b.south,-80,80);b.north=clamp(b.north,-80,80);
 b.w=Math.max(120,Math.round(w*scale));b.h=Math.max(120,Math.round(h*scale));return b;
}
function bounds(){
 const b=baseBounds(),cx=mapCenter?mapCenter[0]:(b.west+b.east)/2,cy=mapCenter?mapCenter[1]:(b.south+b.north)/2,dx=(b.east-b.west)/2/mapZoom,dy=(b.north-b.south)/2/mapZoom;
 return {...b,west:cx-dx,east:cx+dx,south:cy-dy,north:cy+dy};
}
// A synthetic, additive hourly series. All accumulations end at the selected
// valid time; unlike the rate they represent an amount, not mm/h.
function rainSeries(lon,lat,h,n){
 if(n<=0)return 0;if(h<n)return NaN;
 const m=mapModels[mapModel],x=lon-10,y=lat-51,phase=m.phase+mapRun*.055;
 const band=Math.exp(-Math.pow((x-y*.62+2*Math.sin(phase))*.30,2)),low=Math.exp(-((x+2)**2/32+(y-1)**2/12));
 const base=Math.max(0,(band*.8+low*.4-.32)*3.6),omega=.19,phi=phase+x*.19+y*.08;
 // Sum of sin(phi + omega*k) for k=h-n+1 through h.
 const sineSum=Math.sin(n*omega/2)/Math.sin(omega/2)*Math.sin(phi+omega*(h-(n-1)/2));
 return Math.max(0,base*(.7*n+.3*sineSum));
}
// Synthetic fields, deliberately separate from the real model-data adapter.
// Every location/time/model uses one deterministic spatial function.
function demoValue(mode,lon,lat){
 const m=mapModels[mapModel],t=(mapHour+mapRun)*.035,ph=m.phase+t,x=lon-10,y=lat-51;
 const wave=Math.sin(x*.36+ph)*Math.cos(y*.45-ph*.6);
 const band=Math.exp(-Math.pow((x-y*.72+2.4*Math.sin(ph))*.27,2));
 const low=Math.exp(-((x+2-Math.sin(ph)*3)**2/35+(y-1.2)**2/13));
 const ridge=Math.exp(-((x-3)**2/26+(y+2.5)**2/15));
 const warmth=9-.78*y+4.2*wave+2.3*ridge+m.bias*1.8+Math.sin(t)*2;
 const wet=clamp(band*.68+low*.43+.13*wave-.08,0,1);
 const instability=clamp(.12+.54*ridge+.22*wave+.13*Math.sin(ph),0,1);
 const flow=clamp(.33+.48*low+.18*wave,0,1);
 if(mode==='rainrate'){const h=Math.max(1,mapHour);return rainSeries(lon,lat,h,1)}
 if(mode==='rainTotal')return rainSeries(lon,lat,mapHour,mapHour);
 if(/^rain\d+$/.test(mode))return rainSeries(lon,lat,mapHour,Number(mode.slice(4)));
 if(mode==='conv'||mode==='strat'){const total=rainSeries(lon,lat,mapHour,24),ratio=instability*.45;return total*(mode==='conv'?ratio:1-ratio)}
 const v={
  temp:warmth,feels:warmth-2.5-flow*3,dew:warmth-2.8-(1-wet)*6,ground:warmth-1.8,t850:warmth-10.5,t700:warmth-17,t500:warmth-33,
  rh:clamp(48+wet*48,0,100),
  snownew:Math.max(0,(3-warmth)*wet*5),snowdepth:Math.max(0,(5-warmth)*wet*7),
  wind:8+flow*45,gust:16+flow*78,jet:12+flow*54,slp:1028-low*30+wave*5,z500:550-y*2.2-low*19+wave*8,
  cloud:clamp(15+wet*93,0,100),visibility:clamp(20-(wet**2)*20,0,20),
  cape:instability*instability*1800,mlcape:instability*instability*1450,mucape:instability*instability*2200,cin:-5-(1-instability)*105,mlcin:-10-(1-instability)*130,
  ki:10+instability*24+wet*5,li:6-instability*11,tt:30+instability*22+wave*3,dcape:100+instability*900,
  s01:2+flow*15,s03:4+flow*24,s06:7+flow*33,srh01:15+flow*flow*230,srh03:30+flow*flow*400,
  thetae:282+instability*32+wet*9,lcl:400+(1-wet)*1600,lfc:750+(1-wet)*2200,el:2500+instability*8500,
  lapse:4+instability*3.8,lapse7:4.2+instability*3.8,pwat:6+wet*25,rh850:clamp(36+wet*62,0,100),rh700:clamp(25+wet*70,0,100),rh500:clamp(15+wet*70,0,100)
 };
 return v[mode];
}
const rgb=hex=>[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];
const colors=Object.fromEntries(Object.entries(palettes).map(([name,arr])=>[name,arr.map(rgb)]));
function colorAt(p,v){
 const stops=p.stops,c=colors[p.palette],n=stops.length-1; if(v<=stops[0])return c[0];if(v>=stops[n])return c[n];
 let i=0;while(v>stops[i+1])i++;const f=(v-stops[i])/(stops[i+1]-stops[i]);
 return c[i].map((a,j)=>Math.round(a+(c[i+1][j]-a)*f));
}
function xy(lon,lat,b){return [(lon-b.west)/(b.east-b.west)*b.w,(b.north-lat)/(b.north-b.south)*b.h]}
function lonlat(x,y,b){return [b.west+x/b.w*(b.east-b.west),b.north-y/b.h*(b.north-b.south)]}
const citiesEU=[['London',-.127,51.507],['Paris',2.35,48.86],['Berlin',13.405,52.52],['Madrid',-3.70,40.42],['Rom',12.49,41.89],['Warschau',21.01,52.23],['Oslo',10.75,59.91],['Stockholm',18.07,59.33],['Helsinki',24.94,60.17],['Wien',16.37,48.21],['Lissabon',-9.14,38.72],['Athen',23.73,37.98]];
// Model cells have fixed geographic coordinates, independent of panning
// and zoom. This mock adapter will be replaced by actual native model grids.
let gridKey='',gridCache=new Map();
function gridSample(p,lon,lat){
 if(modelDataMode==='real'){const d=realData(),value=!modelValidDate()?NaN:d?.nativeMap?nativeFieldsReady(d,p,mapHour)?realModelValue(d,p,lon,lat,mapHour):NaN:p.id==='temp2'?nativeMapTemperatureValue(matchingNativeMap(),lon,lat):NaN;return {value,color:Number.isFinite(value)?colorAt(p,value):[95,110,125]}}
 const key=[mapModel,mapRun,mapHour,p.id].join('/');if(gridKey!==key){gridKey=key;gridCache.clear()}
 const step=mapModels[mapModel].grid,ix=Math.round(lon/step),iy=Math.round(lat/step),cell=ix+':'+iy;
 if(!gridCache.has(cell)){const value=demoValue(p.mode,ix*step,iy*step);gridCache.set(cell,{value,color:Number.isFinite(value)?colorAt(p,value):[95,110,125]})}
 return gridCache.get(cell);
}
function mapContentKey(){return [mapRegion,mapSource,mapModel,mapRun,mapHour,mapLayer,modelDataMode,realModelRevision,typeof realLiveEnabled!=='undefined'&&realLiveEnabled,typeof radarRevision!=='undefined'&&radarRevision,liveLayer,liveScenario,liveDisplayMinute(),realLiveEnabled&&liveLayer==='satellite'&&liveMinute!==0?satelliteTime():realLiveEnabled&&nowcastLayers.has(liveLayer)&&!liveHourlyMode()?typedRadarTime():0,liveLightning,liveSymbols,terrainMode,showDistricts,showPlaces,showRoads,showTerrain,showWater,mapPoint?.join(',')].join('/')}
function pressureExtrema(values,g,radius){
 const found=[];for(let y=radius;y<g.ny-radius;y++)for(let x=radius;x<g.nx-radius;x++){
  const center=values[y*g.nx+x];if(!Number.isFinite(center))continue;
  let low=true,high=true,min=center,max=center,valid=true;
  for(let dy=-radius;dy<=radius&&valid&&(low||high);dy++)for(let dx=-radius;dx<=radius;dx++){
   if(!dx&&!dy)continue;const v=values[(y+dy)*g.nx+x+dx];if(!Number.isFinite(v)){valid=false;break}
   min=Math.min(min,v);max=Math.max(max,v);if(v<center)low=false;if(v>center)high=false;
  }
  if(valid&&low&&max-center>=2)found.push({x,y,value:center,label:'T',strength:max-center});
  if(valid&&high&&center-min>=2)found.push({x,y,value:center,label:'H',strength:center-min});
 }
 return found.sort((a,b)=>b.strength-a.strength).filter((p,i,all)=>!all.slice(0,i).some(q=>q.label===p.label&&Math.hypot(q.x-p.x,q.y-p.y)<radius*2));
}
// Synoptic overlays use the same model, grid, run and valid time as the colour field.
function synopticGrid(d,id,b,coarse=false){
 const g=d?.grid,dx=g?.dx??g?.step,dy=g?.dy??g?.step;
 if(!d?.nativeMap||!Number.isFinite(dx)||!Number.isFinite(dy))return null;
 const raw=d.decoded.get(mapHour+'/'+id);if(!raw)return null;
 const scale=d.scales?.[id]??g.scale;
 const stride=Math.max(1,Math.ceil(coarse ? .55/Math.min(dx,dy):Math.max((b.east-b.west)/b.w/dx,(b.north-b.south)/b.h/dy)*3));
 const axis=(start,end,origin,step,n)=>{
  const a=Math.max(0,Math.floor((start-origin)/step)-stride),z=Math.min(n-1,Math.ceil((end-origin)/step)+stride);
  if(z<a)return [];
  const out=[];for(let i=a;i<=z;i+=stride)out.push(i);if(out.at(-1)!==z)out.push(z);return out;
 };
 const xs=axis(b.west,b.east,g.west,dx,g.nx),ys=axis(b.south,b.north,g.south,dy,g.ny);
 if(xs.length<2||ys.length<2)return null;
 const x=xs.map(i=>g.west+i*dx),y=ys.map(i=>g.south+i*dy);
 const values=ys.flatMap(j=>xs.map(i=>{const v=raw[j*g.nx+i];return v===g.missing?NaN:v*scale}));
 return {x,y,values,nx:x.length,ny:y.length};
}
// Marching squares. Interpolation is only used to draw isolines between
// neighbouring original values; the colour raster and readouts stay native.
function synopticContours(g,interval){
 const lines=new Map();if(!g)return lines;
 for(let j=0;j<g.ny-1;j++)for(let i=0;i<g.nx-1;i++){
  const n=j*g.nx+i,v=[g.values[n],g.values[n+1],g.values[n+g.nx+1],g.values[n+g.nx]];
  if(!v.every(Number.isFinite))continue;
  const x0=g.x[i],x1=g.x[i+1],y0=g.y[j],y1=g.y[j+1],p=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],lo=Math.min(...v),hi=Math.max(...v);
  for(let t=Math.ceil(lo/interval)*interval;t<hi;t+=interval){
   const crossings=[];for(let k=0;k<4;k++){const l=(k+1)%4;if((v[k]>t)===(v[l]>t))continue;const f=(t-v[k])/(v[l]-v[k]);crossings.push([p[k][0]+f*(p[l][0]-p[k][0]),p[k][1]+f*(p[l][1]-p[k][1])])}
   if(crossings.length<2)continue;let seg=lines.get(t);if(!seg)lines.set(t,seg=[]);
   if(crossings.length===2)seg.push([crossings[0],crossings[1]]);
   else if(crossings.length===4){const center=v.reduce((a,b)=>a+b,0)/4;if((center>t)===(v[0]>t))seg.push([crossings[0],crossings[1]],[crossings[2],crossings[3]]);else seg.push([crossings[0],crossings[3]],[crossings[1],crossings[2]])}
  }
 }
 return lines;
}
function synopticCenters(g,threshold){
 if(!g)return [];const out=[],r=2;
 for(let j=r;j<g.ny-r;j++)for(let i=r;i<g.nx-r;i++){
  const value=g.values[j*g.nx+i];if(!Number.isFinite(value))continue;
  let min=value,max=value,valid=true,strictLow=false,strictHigh=false;
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const v=g.values[(j+dy)*g.nx+i+dx];if(!Number.isFinite(v))valid=false;else{min=Math.min(min,v);max=Math.max(max,v);if(v>value)strictLow=true;if(v<value)strictHigh=true}}
  if(!valid)continue;
  if(min===value&&strictLow&&max-value>=threshold)out.push({lon:g.x[i],lat:g.y[j],value,label:'T',strength:max-value});
  if(max===value&&strictHigh&&value-min>=threshold)out.push({lon:g.x[i],lat:g.y[j],value,label:'H',strength:value-min});
 }
 return out.sort((a,b)=>b.strength-a.strength);
}
function drawSynopticOverlay(ctx,b,p){
 if(!['synoptic','syn850','syn500','slp','z500','jet','windp250'].includes(p.id)||modelDataMode!=='real'||!modelValidDate())return;
 const d=realData();if(!d?.nativeMap||!nativeFieldsReady(d,p,mapHour))return;
 const occupied=[],free=(x,y,r)=>x>r&&y>r&&x<b.w-r&&y<b.h-r&&!occupied.some(a=>Math.hypot(x-a[0],y-a[1])<r+a[2]);
 const label=(s,x,y,color,size=12)=>{ctx.font='bold '+size+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=3;ctx.strokeStyle='rgba(255,255,255,.94)';ctx.strokeText(s,x,y);ctx.fillStyle=color;ctx.fillText(s,x,y)};
 ctx.save();
 if(['synoptic','syn850','syn500','slp','z500'].includes(p.id)){
  const id=['z500','syn500'].includes(p.id)?'z500':'slp',step=id==='slp'?5:6,grid=synopticGrid(d,id,b),centers=synopticCenters(synopticGrid(d,id,b,true),id==='slp'?1.5:2);
  // Reserve room for pressure centres before placing contour labels.
  const marks=[];for(const c of centers){const [x,y]=xy(c.lon,c.lat,b);if(!free(x,y,42))continue;occupied.push([x,y,42]);marks.push({...c,x,y});if(marks.length>=12)break}
  for(const [v,segments] of synopticContours(grid,step)){
   ctx.beginPath();let candidate=null;
   for(const [a,z] of segments){const [x,y]=xy(...a,b),[X,Y]=xy(...z,b);ctx.moveTo(x,y);ctx.lineTo(X,Y);const xx=(x+X)/2,yy=(y+Y)/2;if(!candidate&&free(xx,yy,30))candidate=[xx,yy]}
   ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=2.5;ctx.stroke();ctx.strokeStyle='#203047';ctx.lineWidth=1.05;ctx.stroke();
   if(candidate){label(String(v),...candidate,'#1b293d');occupied.push([...candidate,30])}
  }
  for(const c of marks){const color=c.label==='H'?'#b42318':'#124caf';label((id==='z500'?'Höhen-':'')+c.label,c.x,c.y-9,color,id==='z500'?15:22);label(Math.round(c.value)+' '+(id==='slp'?'hPa':'dam'),c.x,c.y+12,color,12)}
 }else if(p.id==='jet'||p.id==='windp250'){
  const lev=p.id==='jet'?300:250;
  for(let y=34;y<b.h-20;y+=72)for(let x=32;x<b.w-20;x+=72){
   const [lon,lat]=lonlat(x,y,b),u=realModelValue(d,{id:'u'+lev},lon,lat,mapHour),v=realModelValue(d,{id:'v'+lev},lon,lat,mapHour),speed=Math.hypot(u,v);
   if(!Number.isFinite(speed)||speed<15)continue;
   const vx=u/Math.max(.15,Math.cos(lat*Math.PI/180))*b.w/(b.east-b.west),vy=-v*b.h/(b.north-b.south),a=Math.atan2(vy,vx),len=12+Math.min(22,speed*.23);
   ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.beginPath();ctx.moveTo(-len/2,0);ctx.lineTo(len/2,0);ctx.lineTo(len/2-6,-5);ctx.moveTo(len/2,0);ctx.lineTo(len/2-6,5);ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=3.5;ctx.stroke();ctx.strokeStyle='#17263b';ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
  }
 }
 ctx.restore();
}
// Plot exactly one pixel per published grid cell, scaled with nearest-neighbour.
// Geographic cell edges remain fixed when the map is panned or zoomed.
function combinedWeatherSample(d,lon,lat,h,interval){
 const read=id=>realModelValue(d,{id},lon,lat,h);
 const cloud=read('cloud'),rate=realModelValue(d,{id:'rainrate',mapIntervalHours:interval},lon,lat,h);
 const phase=Number.isFinite(rate)&&rate>0?modelMapPhaseCode(read('ww'),read('ptype'),read('temp2'),read('dew'),read('rh2'),true,read):0;
 return {cloud,rate,phase};
}
function combinedWeatherPixel(sample,phaseColors){
 const {cloud,rate,phase}=sample;
 if(!Number.isFinite(cloud)||!Number.isFinite(rate))return [95,110,125,255];
 if(rate>=.1){const c=(phaseColors[phase]||phaseColors[1])[ownRadarTier(rate)];return [...c,255];}
 return [242,246,250,Math.round(Math.pow(Math.max(0,Math.min(100,cloud))/100,1.7)*220)];
}
function drawModelCells(ctx,b,p){
 const d=realData(),native=!d?.nativeMap&&p.id==='temp2'?matchingNativeMap():null;
 if(!modelValidDate()||(d?.nativeMap?!nativeFieldsReady(d,p,mapHour):!native)){ctx.fillStyle='#5f6e7d';ctx.fillRect(0,0,b.w,b.h);return;}
 if(!d)return;const g=native?native.meta.grid:d.grid,dx=g.dx??g.step,dy=g.dy??g.step;
 const x0=Math.max(0,Math.floor((b.west-g.west)/dx+.5)),x1=Math.min(g.nx-1,Math.ceil((b.east-g.west)/dx+.5));
 const y0=Math.max(0,Math.floor((b.south-g.south)/dy+.5)),y1=Math.min(g.ny-1,Math.ceil((b.north-g.south)/dy+.5));
 if(x1<x0||y1<y0)return;const w=x1-x0+1,h=y1-y0+1;
 const baseKey=[d.model,d.file,d.generated,d.run,p.id,mapHour,native?.meta.generated||''].join('/'),tile=64,start=performance.now();let pending=false,worked=false;
 if(p.id!=='weathercombo'){ctx.fillStyle='#5f6e7d';ctx.fillRect(0,0,b.w,b.h);}
 // One native-resolution canvas, rather than hundreds of separate backing stores.
 let entry=modelRasterCache.get(baseKey);
 if(!entry){
  clearModelRasters();
  if(!Number.isInteger(g.nx)||!Number.isInteger(g.ny)||g.nx*g.ny>2000000)return;
  const canvas=document.createElement('canvas');canvas.width=g.nx;canvas.height=g.ny;
  const buf=canvas.getContext('2d');if(!buf){freeCanvas(canvas);return}
  entry={canvas,buf,done:new Set()};modelRasterCache.set(baseKey,entry);
 }
 const directId=({synoptic:'z500',syn850:'t850',syn500:'t500',rh:'rh2'})[p.id]||p.id,direct=!native&&p.id!=='jet'&&!diagnosticKeys(p.id)&&!/^rain\d+$/.test(p.id)&&!['rainrate','radiation','conv','strat'].includes(p.id)?d.decoded.get(mapHour+'/'+directId):null;
 const combined=p.id==='weathercombo',phaseColors=combined?Object.fromEntries(Object.entries(ownRadarColors).map(([k,v])=>[k,v.map(rgb)])):null,interval=combined?mapInterval(d,'rainrate',mapHour):NaN;
 const scale=d.scales?.[directId]??g.scale,parameter=['rainrate','radiation'].includes(p.id)?{...p,mapIntervalHours:mapInterval(d,p.id,mapHour)}:p;
 for(let ty=Math.floor(y0/tile)*tile;ty<=y1;ty+=tile)for(let tx=Math.floor(x0/tile)*tile;tx<=x1;tx+=tile){
  const key=tx+'/'+ty;if(entry.done.has(key))continue;
  if(worked&&performance.now()-start>7){pending=true;continue}
  const right=Math.min(g.nx-1,tx+tile-1),top=Math.min(g.ny-1,ty+tile-1),w=right-tx+1,h=top-ty+1,img=entry.buf.createImageData(w,h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=tx+i,y=top-j,lon=g.west+x*dx,lat=g.south+y*dy,raw=direct?.[y*g.nx+x],v=native?nativeMapTemperatureValue(native,lon,lat):direct?(raw===g.missing?NaN:raw*scale):realModelValue(d,parameter,lon,lat,mapHour);
   const n=(j*w+i)*4;
   if(combined){img.data.set(combinedWeatherPixel(combinedWeatherSample(d,lon,lat,mapHour,interval),phaseColors),n);continue;}
   const c=Number.isFinite(v)?colorAt(p,v):[95,110,125];
   img.data[n]=c[0];img.data[n+1]=c[1];img.data[n+2]=c[2];img.data[n+3]=255;
  }
  entry.buf.putImageData(img,tx,g.ny-1-top);entry.done.add(key);worked=true;
 }
 const [left,top]=xy(g.west-.5*dx,g.south+(g.ny-.5)*dy,b),[right,bottom]=xy(g.west+(g.nx-.5)*dx,g.south-.5*dy,b);
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(entry.canvas,left,top,right-left,bottom-top);ctx.restore();
 if(pending)scheduleMap();
}
function drawMap(fast=false){
 const p=fields[mapLayer],b=bounds();mapView=b;
 if(mapCanvas.width!==b.w)mapCanvas.width=b.w;if(mapCanvas.height!==b.h)mapCanvas.height=b.h;const ctx=mapCanvas.getContext('2d');
 if(!ctx)return;
 ctx.clearRect(0,0,b.w,b.h);
 if(mapSource==='live'&&terrainMode!=='topo'){
  drawLiveBase(ctx,b);
 }else if(terrainMode!=='topo'&&modelDataMode==='real'){
  if(p.id==='weathercombo')drawLiveBase(ctx,b,true);
  fetchNativeMapModel(mapModel);const d=realData();if(modelValidDate()){if(d?.nativeMap){fetchNativeMapFields(d,p,mapHour);prefetchNextMapField(d,p,mapHour)}else if(mapLayer==='temp2')fetchNativeMapTemperature()}drawModelCells(ctx,b,p);
 }else if(terrainMode!=='topo'){
  const bw=Math.round(b.w/(fast?7:3.5)),bh=Math.round(b.h/(fast?7:3.5));
  mapBuffer.width=bw;mapBuffer.height=bh;const buf=mapBuffer.getContext('2d');const img=buf.createImageData(bw,bh);
  for(let j=0;j<bh;j++){const lat=b.north-j/(bh-1)*(b.north-b.south);for(let i=0;i<bw;i++){const lon=b.west+i/(bw-1)*(b.east-b.west),c=gridSample(p,lon,lat).color,n=(j*bw+i)*4;img.data[n]=c[0];img.data[n+1]=c[1];img.data[n+2]=c[2];img.data[n+3]=255}}
  buf.putImageData(img,0,0);ctx.imageSmoothingEnabled=false;ctx.drawImage(mapBuffer,0,0,b.w,b.h);
 }
 const liveContinuous=mapSource==='live'&&terrainMode!=='topo'&&['temperature','wind','gust'].includes(liveLayer);
 if(liveContinuous)drawLiveField(ctx,b,fast);
 if(!(mapSource==='live'&&terrainMode!=='topo'&&['radar','types','snowfall','satellite','temperature','wind','gust'].includes(liveLayer)))drawTerrain(ctx,b,fast);
 if(mapSource==='live'&&terrainMode!=='topo'){if(!liveContinuous)drawLiveField(ctx,b,fast);drawLiveSymbols(ctx,b);if(['wind','gust'].includes(liveLayer))drawLiveWindArrows(ctx,b)}
 drawGeography(ctx,b);drawOnlineMap(ctx,b,fast);drawBasemap(ctx,b);if(mapSource==='model'&&terrainMode!=='topo'&&!fast)drawSynopticOverlay(ctx,b,p);drawMapPlaces(ctx,b);
 if(mapSource==='live'&&terrainMode!=='topo'&&typeof realLiveEnabled!=='undefined'&&realLiveEnabled)drawRealStations(ctx,b);
 if(mapSource==='live'&&terrainMode!=='topo')drawLiveStrikes(ctx,b);
 if(mapPoint){const [x,y]=xy(...mapPoint,b);if(x>=0&&x<=b.w&&y>=0&&y<=b.h){ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke();ctx.lineWidth=1;ctx.strokeStyle='#192735';ctx.stroke()}}
 if(mapSnapshot.width!==b.w)mapSnapshot.width=b.w;if(mapSnapshot.height!==b.h)mapSnapshot.height=b.h;
 const snap=mapSnapshot.getContext('2d');snap.clearRect(0,0,b.w,b.h);snap.drawImage(mapCanvas,0,0);snapshotBounds=b;snapshotKey=mapContentKey();
}
// During a gesture only reproject the previous image. Newly exposed regions
// are filled after the gesture, instead of rebuilding native grids per touch.
function drawMapGesture(){
 const b=bounds(),s=snapshotBounds,ctx=mapCanvas.getContext('2d');
 if(s&&snapshotKey===mapContentKey()&&b.w===s.w&&b.h===s.h){
  const [x,y]=xy(s.west,s.north,b),[right,bottom]=xy(s.east,s.south,b),w=right-x,h=bottom-y;
  if(w>0&&h>0){
   ctx.fillStyle='#8393a2';ctx.fillRect(0,0,b.w,b.h);if(mapSource==='live'&&terrainMode!=='topo'&&['satellite','radar','types','snowfall'].includes(liveLayer))drawSmoothRadarImage(ctx,mapSnapshot,x,y,w,h);else{ctx.imageSmoothingEnabled=false;ctx.drawImage(mapSnapshot,x,y,w,h)}mapView=b;return;
  }
 }
 drawMap(true);
}
function legend(){
 el('live-lightning-note').hidden=true;
 el('radar-type-legend').hidden=true;el('legend-strip').hidden=false;el('legend-ticks').hidden=false;
 if(terrainMode==='topo'){el('legend-name').textContent='Geländehöhe';el('legend-unit').textContent='m';el('legend-strip').style.background='linear-gradient(90deg,'+topoPalette.join(',')+')';el('legend-ticks').innerHTML=topoStops.map(v=>'<span>'+v.toLocaleString('de-DE')+'</span>').join('');return}
 if(mapSource==='live'){liveLegend();return}
 const p=fields[mapLayer];
 if(p.id==='weathercombo'){el('legend-name').textContent='Bewölkung · hellgrau bis weiß';el('legend-unit').textContent='mm/h';el('legend-strip').hidden=true;el('legend-ticks').hidden=true;const root=el('radar-type-legend');root.hidden=false;root.innerHTML='<div style="display:grid;gap:4px">'+[[3,'Regen'],[7,'Schnee'],[6,'Schneeregen'],[5,'Gefrierender Niederschlag'],[8,'Graupel'],[9,'Hagelhinweis'],[1,'Art unbestimmt']].map(([k,label])=>'<div style="display:flex;align-items:center;gap:8px"><span style="display:flex;width:90px;height:9px">'+ownRadarColors[k].map(c=>'<i style="flex:1;background:'+c+'"></i>').join('')+'</span><span class="small">'+label+'</span></div>').join('')+'<div class="small">Stufen: &lt;0,5 · 0,5–2 · 2–5 · 5–15 · ≥15 mm/h · Modellphase geschätzt</div></div>';return;}
 el('legend-name').textContent=p.id==='synoptic'?'500 hPa · Farbflächen / Isobaren · hPa':p.label;el('legend-unit').textContent=p.unit;
 el('legend-strip').style.background='linear-gradient(90deg,'+palettes[p.palette].join(',')+')';
 el('legend-ticks').innerHTML=p.stops.map(v=>'<span>'+v.toLocaleString('de-DE')+'</span>').join('');
}
// In a current surface map point detail, show station evidence alongside
// (never instead of) the original raster value. Each station must physically
// lie in the selected raster cell; no neighbouring proxy or interpolation.
function appendStationCellDetails(root,point,info,now=Date.now()){
 if(!realLiveEnabled||liveTempDay!==0||liveTempHour!==new Date(now).getUTCHours()||
  !['temperature','wind','gust'].includes(liveLayer)||!info?.available||
  typeof WeatherObservation==='undefined'||typeof WeatherObservation.stationCellMeasurements!=='function')return;
 const grid=info.observedGrid?.grid||(!info.model?.interpolated&&!info.model?.d?.pointLocation?info.model?.d?.grid:null);
 const rows=WeatherObservation.stationCellMeasurements(grid,point,liveAreaIds[liveLayer],now);
 if(!rows.length||!root.firstElementChild)return;
 const unit=liveLayers[liveLayer].unit;
 const line=document.createElement('div');line.className='small station-cell-reading';line.dataset.stationCellReading='true';
 // Keep the map value and valid time explicit, even when the station and
 // the numerical background describe different instants/reporting periods.
 const rasterTime=info.observedGrid?.time??info.model?.time;
 if(Number.isFinite(rasterTime)){
  const stamp=document.createElement('div');stamp.textContent='Rasterzeit: '+timeText(new Date(rasterTime));line.append(stamp);
 }
 for(const r of rows){
  const row=document.createElement('div'),heightCaption=h=>Number.isFinite(h)?'Messhöhe '+h.toLocaleString('de-DE',{maximumFractionDigits:2})+' m über Grund':'Messhöhe nicht bestätigt',
   detail=displayValue(r.value,unit)+' '+unit+(r.intervalMinutes?' (letzte '+r.intervalMinutes+' Min.)':'')+
   (liveLayer!=='temperature'?' · '+heightCaption(r.sensorHeightM):'')+
   (Number.isFinite(r.hourlyKmh)?'; '+displayValue(r.hourlyKmh,unit)+' '+unit+' (letzte 60 Min.) · '+heightCaption(r.hourlyHeightM):'');
  row.textContent='DWD SYNOP · Messstation in Rasterzelle: '+r.name+' · '+detail+' · '+timeText(new Date(r.time));line.append(row);
 }
 root.classList.add('station-cell-selected');root.append(line);
}
function renderSample(){
 el('map-sample').classList.remove('station-cell-selected');const pointInfo=el('map-point-detail');pointInfo.textContent='';pointInfo.hidden=true;
 const p=fields[mapLayer];if(!mapPoint){el('map-sample').innerHTML='<span>Ort antippen für Wetterwerte.</span>';return}
 if(mapSource==='live'&&terrainMode!=='topo'){
  const [lon,lat]=mapPoint,root=el('map-sample'),info=typeof realLiveEnabled!=='undefined'&&realLiveEnabled?realLiveInfo():null;
  const compact=compactLiveMap(),detail=compact?{}:null,value=liveSampleText(lon,lat,detail);
  root.innerHTML='<div>'+el('map-layer-title').textContent+(info?(compact?'':' · '+info.source):liveIsFuture()?' · Prognose (Demo)':' · Demo')+'<br><span>'+lat.toFixed(3)+'° N · '+Math.abs(lon).toFixed(3)+'° '+(lon<0?'W':'O')+'</span></div><b>'+liveEscape(value)+'</b>';
  if(compact&&detail?.text&&detail.text!==value){pointInfo.textContent='Abgefragter Kartenpunkt: '+detail.text;pointInfo.hidden=false;}
  const district=districtAt(lon,lat),name=mapPointName||(district?district.type+' '+district.name:'');
  if(name){const label=document.createElement('span');label.textContent=name+' · ';root.firstElementChild.prepend(label)}
  if(info)appendStationCellDetails(root,mapPoint,info);return;
 }
 if(p.id==='weathercombo'&&terrainMode!=='topo'&&modelDataMode==='real'){const [lon,lat]=mapPoint,d=realData(),sample=d?.nativeMap&&modelValidDate()&&nativeFieldsReady(d,p,mapHour)?combinedWeatherSample(d,lon,lat,mapHour,mapInterval(d,'rainrate',mapHour)):null;el('map-sample').textContent=sample&&Number.isFinite(sample.cloud)&&Number.isFinite(sample.rate)?Math.round(sample.cloud)+' % Bewölkung · '+(sample.rate<.1?'Unter 0,1 mm/h':radarTypeNames[sample.phase]+' · '+localFormat(sample.rate,1)+' mm/h'):'Keine Modellwerte am Ort';return;}
 const [lon,lat]=mapPoint,value=terrainMode==='topo'?terrainHeight(lon,lat):gridSample(p,lon,lat).value;
 const v=p.unit==='°C'?temperatureText(value):value.toLocaleString('de-DE',{maximumFractionDigits:p.id==='visibility'?2:1});
 el('map-sample').innerHTML='<div>'+(terrainMode==='topo'?'Geländehöhe (ca.)':p.label)+'<br><span>'+lat.toFixed(3)+'° N · '+Math.abs(lon).toFixed(3)+'° '+(lon<0?'W':'O')+'</span></div><b>'+(!Number.isFinite(value)?'Keine Daten':terrainMode==='topo'?Math.round(value).toLocaleString('de-DE')+' m':v+' '+p.unit)+'</b>';
 if(['synoptic','syn850','syn500'].includes(p.id)&&terrainMode!=='topo'&&modelDataMode==='real'){const height=p.id==='syn500',secondary=realModelValue(realData(),{id:height?'z500':'slp'},lon,lat,mapHour);if(Number.isFinite(secondary)&&Number.isFinite(value))el('map-sample').lastElementChild.textContent=v+' '+p.unit+' · '+secondary.toLocaleString('de-DE',{maximumFractionDigits:1})+' '+(height?'dam':'hPa');}
 const district=districtAt(lon,lat),name=mapPointName||(district?district.type+' '+district.name:'');
 if(name){const label=document.createElement('span');label.textContent=name+' · ';el('map-sample').firstElementChild.prepend(label)}
}
const timeText=d=>displayDate(d,'de-DE','UTC',{day:'2-digit',month:'2-digit'})+' · '+displayDate(d,'de-DE','UTC',{hour:'2-digit',minute:'2-digit'})+' UTC';
const forecastTimeText=d=>localTime(d.getTime(),{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})+' Uhr';
function minHour(){const step=effectiveModel().step;return modelDataMode==='real'&&mapLayer==='rainrate'?step:Math.ceil(fields[mapLayer].interval/step)*step}
let mapTargetTime=null,mapFutureHours=[];
function realForecastMap(){return mapSource==='model'&&modelDataMode==='real'&&terrainMode!=='topo'}
function syncModelTimeline(now=Date.now()){
 if(!realForecastMap())return false;
 const d=realData(now),hours=bridgedModelWeather()?bridgedWeatherHours(d,now):futureMapHours(d,fields[mapLayer],now),old=mapHour;
 const next=nextMapSelection(d,hours,mapTargetTime,now);mapHour=next.hour;mapTargetTime=next.target;mapFutureHours=hours;
 const slider=el('map-time'),i=hours.indexOf(mapHour);slider.min=0;slider.max=Math.max(0,hours.length-1);slider.step=1;slider.value=Math.max(0,i);slider.disabled=hours.length<2;slider.setAttribute('aria-label','Zukünftige Modellzeit (Ortszeit)');slider.setAttribute('aria-valuetext',i<0?'Keine zukünftigen Daten':forecastTimeText(new Date(mapLeadTime(d,mapHour))));
 el('map-back').disabled=i<=0;el('map-next').disabled=i<0||i===hours.length-1;el('map-play').disabled=hours.length<2;
 if(hours.length<2&&mapTimer!==null)stopPlay();
 return !Object.is(old,mapHour);
}
function selectFutureMapIndex(index){
 syncModelTimeline();const d=realData(),h=mapFutureHours[index];if(!d||h===undefined)return;
 mapTargetTime=index===0?null:mapLeadTime(d,h);syncModelTimeline();
}
function canBridgeWeather(){
 return mapSource==='live'&&terrainMode!=='topo'&&realLiveEnabled&&!liveHourlyMode()&&['satellite','radar','types','snowfall'].includes(liveLayer);
}
function syncWeatherForecastBridge(){
 const root=el('map-weather-transition'),button=el('map-weather-bridge'),linked=bridgedModelWeather();
 root.hidden=!(canBridgeWeather()||linked);
 button.textContent=linked?'← Radar / Satellit · Messung & Nowcast':'Modellvorhersage · bis zu 72 h →';
 button.setAttribute('aria-label',linked?'Zurück zur Radar- und Satellitenansicht, Beobachtung und Nowcast':'Wetterentwicklung aus Modellvorhersagen bis zu drei Tagen öffnen');
}
async function toggleWeatherForecastBridge(){
 if(bridgedModelWeather()){
  // Return to the same map, location and actual observation/nowcast selection.
  setMapSource('live');return;
 }
 if(!canBridgeWeather())return;
 stopPlay();endMapGesture();
 const now=Date.now(),selection=realLiveTime().getTime(),start=liveMinute>0&&Number.isFinite(selection)&&selection>now?selection:now;
 const state={start};weatherForecastBridge=state;
 if(liveLayer==='satellite')satelliteFrames.cancelObsolete();
 mapSource='model';modelDataMode='real';mapModel='ICON-EU';mapLayer='weathercombo';selectedMapRun=null;mapTargetTime=start;
 renderMap();
 // Prefer the existing regional ICON-EU source; if it is unavailable or
 // does not cover even two days, try existing eligible model manifests.
 // Do not switch a manually selected model or a map the user has left.
 const current=()=>weatherForecastBridge===state&&activePage==='map'&&bridgedModelWeather()&&mapModel==='ICON-EU'&&selectedMapRun===null;
 await fetchMapAvailability('ICON-EU');
 if(!current()||bridgeWeatherCoverage('ICON-EU')>=48*3600000)return;
 let best='ICON-EU',coverage=bridgeWeatherCoverage(best);
 for(const fallback of ['IFS','GFS']){
  if(!current())return;
  await fetchNativeMapModel(fallback,false,germanyMapRegion());
  if(!current())return;
  const span=bridgeWeatherCoverage(fallback);
  if(span>coverage){best=fallback;coverage=span;}
  if(span>=48*3600000)break;
 }
 if(current()&&best!=='ICON-EU'){mapModel=best;selectedMapRun=null;renderMap();fetchMapAvailability(best);}
}
function mapLabels(){
 const p=fields[mapLayer],status=modelStatus();el('map-layer-title').textContent=terrainMode==='topo'?'Topografie · Geländehöhe':p.label;el('map-model-badge').textContent=terrainMode==='topo'?'Relief':mapModel;el('map-overlay-model').textContent=terrainMode==='topo'?'TOPO':mapModel;
 el('map-overlay-data').textContent=terrainMode==='topo'?'GELÄNDE':mapSource==='live'||modelDataMode==='demo'?'DEMO':(realData()?.nativeMap?nativeFieldsReady(realData(),p,mapHour):mapLayer==='temp2'&&matchingNativeMap())?((realData()?.nativeMap?iconMappedGrid(realData()):iconMappedGrid(matchingNativeMap()?.meta))?'RASTERABBILDUNG':'ORIGINALRASTER'):(iconMappedGrid(realData())?'MODELLFELDER AUSSTEHEND':'ORIGINALDATEN AUSSTEHEND');
 el('map-weather-controls').hidden=terrainMode==='topo';el('map-time-controls').hidden=terrainMode==='topo';el('map-run-info').hidden=terrainMode==='topo';
 el('map-live-controls').hidden=mapSource!=='live'||terrainMode==='topo';
 el('map-data-notice').textContent=mapSource==='live'?'Demo · keine Messdaten':status.label;
 document.querySelectorAll('[data-map-source]').forEach(b=>{const on=b.dataset.mapSource===mapSource;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});
 const cadence=realForecastMap()?mapCadence(realData(),p):'';
 el('map-view-description').textContent=terrainMode==='topo'?'Echtes Geländemodell · Höhen in Metern':status.detail+(cadence?' · '+cadence:'');
 el('map-gesture-hint').textContent='Ziehen zum Verschieben · Zwei Finger zum Zoomen · Antippen zum Ablesen '+(terrainMode==='topo'?'der Geländehöhe':'eines Modellrasterwerts');
 const date=modelValidDate();
 el('map-time-label').textContent=modelDataMode==='real'?(date?forecastTimeText(date):'Keine Prognose'):'+'+mapHour+' Std.';
 el('map-valid').textContent=date?'Gültig: '+(modelDataMode==='real'?forecastTimeText(date):timeText(date)):'Keine zukünftige Prognose verfügbar';
 const n=p.id==='rainTotal'?mapHour:p.interval,available=realData()&&realModelSupported(p,effectiveModel().step,effectiveModel().max);
 el('map-interval').textContent=modelDataMode==='real'&&!available?'Für diesen Parameter sind keine zukünftigen Realdaten verfügbar.':date&&n>0?'Summenzeitraum: '+(modelDataMode==='real'?forecastTimeText(new Date(date.getTime()-n*3600000))+' – '+forecastTimeText(date):timeText(new Date(date.getTime()-n*3600000))+' – '+timeText(date)):(p.id==='rainTotal'?'Summe seit Modellstart: 0 mm':p.id==='rainrate'?(modelDataMode==='real'?'Mittlere Niederschlagsrate · letzte '+mapInterval(realData(),p.id,mapHour)+' h':'Momentane Rate (mm/h)'):'');
 if(terrainMode==='topo')el('map-interval').textContent='';
 else if(mapSource==='model'&&modelDataMode==='real'&&available){const synopticHint={syn850:'Farbe: Temperatur auf 850 hPa (etwa 1,5 km) · Isobaren alle 5 hPa · Boden-H/T',syn500:'Farbe: Temperatur auf 500 hPa (etwa 5,5 km) · Isohypsen alle 6 dam · Höhen-H/T',synoptic:'Farbe: 500-hPa-Geopotential (dam) · Linien: Bodendruck (5 hPa) · H/T: Bodenhochs und -tiefs',slp:'Isobaren alle 5 hPa · H/T: lokale Druckzentren',z500:'Isohypsen alle 6 dam · Höhen-H/T: lokale Geopotentialzentren',jet:'Pfeile: Strömungsrichtung · Farben: Geschwindigkeit auf 300 hPa',windp250:'Pfeile: Strömungsrichtung · Farben: Geschwindigkeit auf 250 hPa'}[p.id];if(synopticHint)el('map-interval').textContent=synopticHint;if(p.id==='weathercombo')el('map-interval').textContent='Modellprognose: Bewölkung zum Gültigkeitszeitpunkt · Niederschlagsrate im Mittel der vorherigen '+mapInterval(realData(),'rainrate',mapHour)+' h · Niederschlagsart aus WW/Modellphase oder diagnostisch geschätzt';}
 if(mapSource==='live'&&terrainMode!=='topo'){
  el('map-weather-controls').hidden=true;
  for(const id of ['map-live-scenario','map-live-lightning','map-live-symbols'])el(id).closest('label').hidden=typeof realLiveEnabled!=='undefined'&&realLiveEnabled;
  document.querySelector('.live-map-note').textContent='Demo · simulierte Beobachtungen und Prognosen, keine aktuellen Messdaten.';
  const future=liveIsFuture(),minute=liveDisplayMinute(),temp=liveLayer==='temperature',wind=['wind','gust'].includes(liveLayer),hourly=liveHourlyMode(),dailyRadar=hourly&&nowcastLayers.has(liveLayer);
  el('map-layer-title').textContent=temp?(future?'Temperaturprognose · 2 m':'Temperatur · 2 m'):wind?(future?'Windprognose · 10 m':'Wind · 10 m'):dailyRadar?(liveLayer==='radar'?(future?'Niederschlagsprognose':'Niederschlag · Tagesverlauf'):liveLayers[liveLayer].label+(future?' · Prognose':'')):liveLayers[liveLayer].label;
  el('map-model-badge').textContent=future?'PROGNOSE · DEMO':'LIVE · DEMO';el('map-overlay-model').textContent=future?(hourly?'PROGNOSE':'NOWCAST'):'OBS';
  el('map-view-description').textContent=future?'Simulierte Vorschau · keine echten Prognosedaten':'Beobachtungskarte · simulierte Messdaten';
  el('map-data-notice').textContent=future?'Demo-Prognose · keine Messdaten':'Demo · keine Messdaten';
  el('map-valid').textContent=(future?'Prognose: ':'Demo: ')+timeText(liveTime());
  el('map-interval').textContent=hourly?(temp?'Stündliche Temperaturentwicklung':wind?'Stündliche Windentwicklung':'Stündliche Niederschlagsentwicklung · keine Radarfortschreibung')+' · Demo':liveLayer==='lightning'?(liveScenario==='winter'?'Keine Beispielblitze · Sommergewitter auswählen, um Blitze zu testen':'Blitzereignisse der letzten 30 Minuten'):liveLayer==='snowcover'?'Beispiel-Schneedecke (keine Echtzeitmessung)':nowcastLayers.has(liveLayer)?(future?'Radar-Vorschau · simulierte Verlagerung bis +90 Minuten'+(liveLightning?' · Blitze nur bis Jetzt':''):'5-Minuten-Schritte · Vorschau bis +90 Minuten'):'5-Minuten-Zeitschritte · keine Vorhersage';
  el('map-time-label').textContent=hourly?String(liveTempHour).padStart(2,'0')+':00 UTC':minute===0?'Jetzt (Demo)':minute>0?'+'+minute+' Min.':Math.abs(minute)+' Min. zuvor';
  el('map-gesture-hint').textContent='Ziehen zum Verschieben · Zwei Finger zum Zoomen · Antippen zum Ablesen';
  el('map-play').setAttribute('aria-label',mapTimer===null?(hourly?'Stündlichen Wetterverlauf abspielen':'Radar-Zeitverlauf abspielen'):'Wiedergabe pausieren');
 }
 if(mapSource==='live'&&terrainMode!=='topo'&&typeof realLiveEnabled!=='undefined'&&realLiveEnabled)realLiveLabels();
 if(bridgedModelWeather()){
  const d=realData(),interval=d?mapInterval(d,'rainrate',mapHour):NaN,raster=d?d.grid.step.toLocaleString('de-DE',{maximumFractionDigits:5})+'°':'';
  el('map-layer-title').textContent='Modellvorhersage · Wolken & Niederschlag';
  el('map-overlay-model').textContent=d?d.model+(ifsFallback(d)?' · 0,25° Ersatzlauf':''):'Modell';
  el('map-overlay-data').textContent=d&&nativeFieldsReady(d,p,mapHour)?'MODELL · keine Messung':d?'MODELLFELDER AUSSTEHEND':'KEINE MODELLDATEN';
  el('map-valid').textContent=date?'Prognose: '+forecastTimeText(date):'Keine passende Modellprognose';
  el('map-interval').textContent=d&&date&&Number.isFinite(interval)?
   'Modelllauf '+d.model+' · '+timeText(new Date(d.run))+' · '+raster+(iconMappedGrid(d)?' Darstellungsraster (nächste ICON-Modellzelle)':' Originalraster')+' · '+mapCadence(d,p)+'. Bewölkung zur Gültigkeitszeit; Niederschlagsrate im Mittel '+forecastTimeText(new Date(date.getTime()-interval*3600000))+' – '+forecastTimeText(date)+'. Niederschlagsphase aus Modellcode bzw. diagnostischer Ableitung; mit Vorhersagehorizont zunehmende Unsicherheit. Keine Radar- oder Satellitenmessung.':
   'Keine geeigneten zeitlich passenden Modellfelder verfügbar. Keine Radarmessung oder Satellitenbeobachtung in der Zukunft.';
 }
 syncLiveTimeControls();syncWeatherForecastBridge();
 el('map-zoom-minus').disabled=mapZoom<=1;el('map-zoom-plus').disabled=mapZoom>=24;el('map-zoom-level').textContent=mapZoom.toFixed(1)+'×';
 updateFullMapLabels();
}
function refreshMap(){syncModelTimeline();mapLabels();legend();if(activePage==='map'){drawMap();renderSample()}}
function scheduleMap(){if(activePage!=='map'||mapFrame!==null)return;mapFrame=requestAnimationFrame(()=>{mapFrame=null;if(activePage!=='map')return;if(mapGesture){drawMapGesture();el('map-zoom-minus').disabled=mapZoom<=1;el('map-zoom-plus').disabled=mapZoom>=24;el('map-zoom-level').textContent=mapZoom.toFixed(1)+'×'}else refreshMap()})}
function beginMapGesture(){
 mapGesture=true;if(gestureTimer!==null)clearTimeout(gestureTimer);
 gestureTimer=setTimeout(endMapGesture,140);
}
function endMapGesture(){
 if(gestureTimer!==null)clearTimeout(gestureTimer);gestureTimer=null;
 if(mapGesture){mapGesture=false;scheduleMap()}
}
function renderMap(){
 if(mapSource==='model'&&mapLayer==='hail'){if(mapModel!=='ICON-D2-RUC')selectedMapRun=null;mapModel='ICON-D2-RUC';if(mapRegion!=='Deutschland'){mapRegion='Deutschland';mapZoom=1;mapCenter=null;mapPoint=null;mapPointName=''}}
 const list=mapOptions();if(!list.includes(mapModel))mapModel=list[0];const model=effectiveModel();
 if(realForecastMap())syncModelTimeline();
 modelSelect.innerHTML=list.map(s=>'<option value="'+s+'" '+(s===mapModel?'selected':'')+'>'+s+'</option>').join('');
 const data=realData(),available=mapParameters,groups=[...new Set(available.map(p=>p.group))];
 parameterSelect.disabled=modelDataMode==='real'&&!data&&mapModel!=='ICON-D2-RUC';
 parameterSelect.innerHTML=groups.map(g=>'<optgroup label="'+g+'">'+available.filter(p=>p.group===g).map(p=>'<option value="'+p.id+'" '+(p.id===mapLayer?'selected':'')+'>'+p.label+(data&&p.id!=='hail'&&!realModelSupported(p,model.step,model.max,true)?' · nicht verfügbar':'')+'</option>').join('')+'</optgroup>').join('');
 const run=el('map-run'),runs=modelDataMode==='real'?futureMapRuns(mapModel).filter((d,i,a)=>a.findIndex(r=>r.run===d.run)===i):mapModelRuns(mapModel);if(selectedMapRun!==null&&!runs.some(d=>Date.parse(d.run)===selectedMapRun))selectedMapRun=null;run.disabled=modelDataMode==='real'&&runs.length<2;el('map-run-label').textContent=modelDataMode==='real'?'Modelllauf ('+modelProvider(mapModel)+', UTC)':'Modelllauf (Demo)';
 run.innerHTML=modelDataMode==='real'?'<option value="auto">'+(runs.length?'Aktuell · '+timeText(new Date((realData()||runs[0]).run)):'Modell wird geladen …')+'</option>'+runs.map(d=>'<option value="'+Date.parse(d.run)+'" '+(Date.parse(d.run)===selectedMapRun?'selected':'')+'>'+timeText(new Date(d.run))+' (+'+d.hours.at(-1)+' h)</option>').join(''):[0,6,12].map(h=>'<option value="'+h+'" '+(mapRun===h?'selected':'')+'>15.11. · '+String(h).padStart(2,'0')+' UTC</option>').join('');
 el('map-data-mode').value=modelDataMode;el('map-data-refresh').hidden=modelDataMode!=='real';
 const time=el('map-time');if(mapSource==='live'){syncLiveTimeControls()}
 else if(modelDataMode!=='real'){time.max=model.max;time.step=model.step;time.min=Math.min(minHour(),model.max);mapHour=clamp(Math.round((Number.isFinite(mapHour)?mapHour:0)/model.step)*model.step,+time.min,model.max);time.value=mapHour;time.setAttribute('aria-label','Vorhersagezeit');time.removeAttribute('aria-valuetext');for(const id of ['map-time','map-back','map-next','map-play'])el(id).disabled=false}
 document.querySelectorAll('[data-region]').forEach(b=>b.classList.toggle('active',b.dataset.region===mapRegion));
 refreshMap();
}
function stopPlay(){if(mapTimer!==null){clearInterval(mapTimer);mapTimer=null}el('map-play').textContent='▶';el('map-play').setAttribute('aria-label',mapSource==='live'?'Radar-Zeitverlauf abspielen':'Vorhersage abspielen')}
function openMapLayer(id,model,frame=null){weatherForecastBridge=null;stopPlay();mapSource='model';if(terrainMode==='topo'){terrainMode='weather-relief';el('map-terrain-mode').value=terrainMode}if(id&&fields[id])mapLayer=id;else if(model&&model!=='ICON-D2-RUC'&&mapLayer==='hail')mapLayer='temp2';if(model&&mapModels[model]){if(mapModel!==model)selectedMapRun=null;mapModel=model;if(model==='ICON-D2'&&mapRegion!=='Deutschland'){mapRegion='Deutschland';mapZoom=1;mapCenter=null;mapPoint=null;mapPointName=''}}if(frame){if(modelDataMode==='real'){selectedMapRun=null;mapTargetTime=frame.time>Date.now()?frame.time:null}else mapHour=frame.hour;mapPoint=frame.point;mapPointName=location.name;}renderMap();setPage('map')}
modelSelect.addEventListener('change',()=>{stopPlay();selectedMapRun=null;mapModel=modelSelect.value;renderMap();if(modelDataMode==='real')fetchMapAvailability(mapModel)});
parameterSelect.addEventListener('change',()=>{stopPlay();mapLayer=parameterSelect.value;if(mapLayer!=='weathercombo')weatherForecastBridge=null;if(['synoptic','syn850','syn500'].includes(mapLayer)&&mapRegion!=='Europa'){mapRegion='Europa';selectedMapRun=null;mapZoom=1;mapCenter=null;mapPoint=null;mapPointName=''}renderMap();if(modelDataMode==='real')fetchMapAvailability(mapModel)});
el('map-run').addEventListener('change',e=>{if(modelDataMode==='real'){selectedMapRun=e.target.value==='auto'?null:Number(e.target.value);realModelRevision++;renderMap()}else{mapRun=+e.target.value;scheduleMap()}});
document.querySelectorAll('[data-region]').forEach(b=>b.addEventListener('click',()=>{stopPlay();mapRegion=b.dataset.region;selectedMapRun=null;mapZoom=1;mapCenter=null;mapPoint=null;mapPointName='';renderMap();if(mapSource==='model'&&modelDataMode==='real')fetchMapAvailability(mapModel)}));
document.querySelectorAll('[data-map-source]').forEach(b=>b.addEventListener('click',()=>setMapSource(b.dataset.mapSource)));
el('map-live-layer').addEventListener('change',e=>selectLiveLayer(e.target.value));
el('map-live-scenario').addEventListener('change',e=>{stopPlay();liveScenario=e.target.value;resetLiveTime();scheduleMap()});
document.querySelectorAll('[data-temperature-day]').forEach(b=>b.addEventListener('click',()=>selectLiveDay(+b.dataset.temperatureDay)));
el('map-weather-bridge').addEventListener('click',()=>toggleWeatherForecastBridge());
el('map-radar-nowcast').addEventListener('click',()=>selectLiveNowcast());
el('map-nowcast-now').addEventListener('click',()=>selectLiveNowcast());
el('map-nowcast-forward').addEventListener('click',()=>{if(realLiveEnabled&&liveLayer==='satellite')selectSatelliteRvEnd();else if(!(realLiveEnabled&&nowcastLayers.has(liveLayer)&&!liveHourlyMode()&&selectTypedRadarRvEnd()))selectLiveNowcast(liveMaxMinute())});
el('map-live-lightning').addEventListener('change',e=>{liveLightning=e.target.checked;scheduleMap()});
el('map-live-symbols').addEventListener('change',e=>{liveSymbols=e.target.checked;scheduleMap()});
bindFullMap();
function stepMap(direction,wrap=false){if(realForecastMap()){syncModelTimeline();const i=mapFutureHours.indexOf(mapHour),max=mapFutureHours.length-1;if(i<0)return;const next=i+direction;selectFutureMapIndex(wrap&&next>max?0:clamp(next,0,max));scheduleMap();return}const slider=el('map-time'),step=+slider.step||1,min=+slider.min,max=+slider.max;if(mapSource==='live'&&liveHourlyMode()){let hour=liveTempHour+direction;if(hour<0&&liveTempDay>firstLiveDay()){liveTempDay--;hour=23}else if(hour>23&&liveTempDay<2){liveTempDay++;hour=0}else if(wrap&&hour>23){liveTempDay=firstLiveDay();hour=0}liveTempHour=clamp(hour,0,23)}else{const value=(mapSource==='live'?liveMinute:mapHour)+direction*step,next=wrap&&value>max?min:clamp(value,min,max);if(mapSource==='live'){setLiveTimelineMinute(next);}else mapHour=next;slider.value=next}if(!wrap)cancelUnusedSatelliteHistory();scheduleMap()}
el('satellite-now').addEventListener('click',()=>{stopPlay();satelliteTimelineAnchor=null;liveMinute=0;cancelUnusedSatelliteHistory();scheduleMap()});
el('map-back').addEventListener('click',()=>{stopPlay();stepMap(-1)});el('map-next').addEventListener('click',()=>{stopPlay();stepMap(1)});
el('map-time').addEventListener('input',e=>{stopPlay();const value=+e.target.value;if(realForecastMap())selectFutureMapIndex(value);else if(mapSource==='live'){if(liveHourlyMode())liveTempHour=value;else{setLiveTimelineMinute(value)}}else mapHour=value;cancelUnusedSatelliteHistory();scheduleMap()});
el('map-play').addEventListener('click',()=>{if(mapTimer!==null){stopPlay();return}el('map-play').textContent='Ⅱ';el('map-play').setAttribute('aria-label','Wiedergabe pausieren');mapTimer=setInterval(()=>{if(document.hidden){stopPlay();return}if(mapSource==='live'&&realLiveEnabled&&liveLayer==='satellite'&&liveMinute!==0&&timelineWaiting())return;if(mapSource==='live'&&realLiveEnabled&&['radar','types','snowfall'].includes(liveLayer)&&!liveHourlyMode()){const date=realLiveTime(),frame=ownRadarFrame(date,liveMinute===0);if(!frame){fetchNowcastMapFrame(date);prefetchNextRadar(date);stepMap(1,true);return;}if(!readyRadarFrame(frame,liveLayer,false)){ownRadarRaster(frame,liveLayer);return;}}const d=realData();if(mapSource==='model'&&d?.nativeMap&&!nativeFieldsReady(d,fields[mapLayer],mapHour)&&mapFieldRequirements(d,fields[mapLayer],mapHour).some(([h,k])=>nativeFieldLoading.has(d.file+'/'+d.generated+'/'+h+'/'+k)))return;stepMap(1,true)},750)});
// Re-evaluate at the civil hour boundary even if the user leaves the map open.
// Returning from a suspended mobile tab must also immediately discard old times.
let modelClockTimer=null;
function refreshForecastClock(){if(activePage==='map'&&realForecastMap()&&!document.hidden){endMapGesture();renderMap();fetchMapAvailability(mapModel)}}
function scheduleForecastClock(){if(modelClockTimer!==null)clearTimeout(modelClockTimer);const delay=3600000-Date.now()%3600000;modelClockTimer=setTimeout(()=>{refreshForecastClock();scheduleForecastClock()},delay+25)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshForecastClock();scheduleForecastClock()}});
window.addEventListener('focus',()=>{refreshForecastClock();scheduleForecastClock()});
scheduleForecastClock();
setInterval(()=>{if(activePage==='map'&&realForecastMap()&&!document.hidden){fetchMapAvailability(mapModel)}},5*60000);
const mapPointers=new Map();
let pointerMoved=false;
function centerView(lon,lat){
 const b=baseBounds(),dx=(b.east-b.west)/(2*mapZoom),dy=(b.north-b.south)/(2*mapZoom);
 mapCenter=[clamp(lon,b.west+dx,b.east-dx),clamp(lat,b.south+dy,b.north-dy)];
}
function zoomAt(next,u=.5,v=.5){
 const old=bounds(),[lon,lat]=lonlat(u*old.w,v*old.h,old);mapZoom=clamp(next,1,24);
 const b=baseBounds();centerView(lon+(.5-u)*(b.east-b.west)/mapZoom,lat+(v-.5)*(b.north-b.south)/mapZoom);
 beginMapGesture();scheduleMap();
}
function panBy(du,dv){
 const b=bounds();centerView((b.west+b.east)/2-du*(b.east-b.west),(b.south+b.north)/2+dv*(b.north-b.south));
}
function pointerPosition(e){const r=mapCanvas.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]}
function pointerPair(){const [a,b]=[...mapPointers.values()];return a&&b?{u:(a.pos[0]+b.pos[0])/2,v:(a.pos[1]+b.pos[1])/2,d:Math.hypot((a.pos[0]-b.pos[0])*mapCanvas.clientWidth,(a.pos[1]-b.pos[1])*mapCanvas.clientHeight)}:null}
el('map-zoom-plus').addEventListener('click',()=>zoomAt(mapZoom*1.5));
el('map-zoom-minus').addEventListener('click',()=>zoomAt(mapZoom/1.5));
el('map-zoom-reset').addEventListener('click',()=>{endMapGesture();mapZoom=1;mapCenter=null;mapPoint=null;mapPointName='';scheduleMap()});
mapCanvas.addEventListener('wheel',e=>{e.preventDefault();const [u,v]=pointerPosition(e);zoomAt(mapZoom*Math.exp(-e.deltaY*.0025),u,v)},{passive:false});
mapCanvas.addEventListener('pointerdown',e=>{
 if(e.button!==0&&e.pointerType==='mouse')return;
 if(mapPointers.size===0){pointerMoved=false;stopPlay()}
 const pos=pointerPosition(e);mapPointers.set(e.pointerId,{pos,start:pos});if(mapPointers.size>1)pointerMoved=true;
 if(mapCanvas.setPointerCapture)mapCanvas.setPointerCapture(e.pointerId);
});
mapCanvas.addEventListener('pointermove',e=>{
 const pointer=mapPointers.get(e.pointerId);if(!pointer)return;
 const oldPair=pointerPair(),pos=pointerPosition(e),old=pointer.pos;pointer.pos=pos;
 if(Math.hypot(pos[0]-pointer.start[0],pos[1]-pointer.start[1])>.008)pointerMoved=true;
 if(mapPointers.size>=2){const next=pointerPair();if(oldPair&&next&&oldPair.d>2){panBy(next.u-oldPair.u,next.v-oldPair.v);zoomAt(mapZoom*next.d/oldPair.d,next.u,next.v)}}
 else if(pointerMoved){panBy(pos[0]-old[0],pos[1]-old[1]);beginMapGesture();scheduleMap()}
});
function finishPointer(e,cancelled){
 const pointer=mapPointers.get(e.pointerId);if(!pointer)return;
 const single=mapPointers.size===1;mapPointers.delete(e.pointerId);
 if(!cancelled&&single&&!pointerMoved){const b=bounds(),[u,v]=pointerPosition(e);mapPoint=lonlat(u*b.w,v*b.h,b);mapPointName='';scheduleMap()}
 if(mapCanvas.hasPointerCapture&&mapCanvas.hasPointerCapture(e.pointerId))mapCanvas.releasePointerCapture(e.pointerId);
 if(mapPointers.size===0)endMapGesture();
}
mapCanvas.addEventListener('pointerup',e=>finishPointer(e,false));
mapCanvas.addEventListener('pointercancel',e=>finishPointer(e,true));
el('map-show-districts').addEventListener('change',e=>{showDistricts=e.target.checked;scheduleMap()});
el('map-show-places').addEventListener('change',e=>{showPlaces=e.target.checked;scheduleMap()});
el('map-show-roads').addEventListener('change',e=>{showRoads=e.target.checked;scheduleMap()});
el('map-show-terrain').addEventListener('change',e=>{showTerrain=e.target.checked;scheduleMap()});
el('map-show-water').addEventListener('change',e=>{showWater=e.target.checked;scheduleMap()});
el('map-terrain-mode').addEventListener('change',e=>{stopPlay();terrainMode=e.target.value;terrainRenderKey='';scheduleMap()});
function focusMapResult(result){
 stopPlay();mapRegion='Deutschland';const b=baseBounds();
 if(result.lon<b.west||result.lon>b.east||result.lat<b.south||result.lat>b.north)mapRegion='Europa';
 mapZoom=result.zoom;centerView(result.lon,result.lat);mapPoint=[result.lon,result.lat];mapPointName=result.name;el('map-search').value=result.name;el('map-search-results').replaceChildren();renderMap();
}
function renderMapSearch(){
 const results=el('map-search-results');results.replaceChildren();
 for(const result of mapSearch(el('map-search').value)){const button=document.createElement('button');button.type='button';button.textContent=result.name+' · '+result.type;button.addEventListener('click',()=>focusMapResult(result));results.appendChild(button)}
}
el('map-search').addEventListener('input',renderMapSearch);
el('map-search').addEventListener('keydown',e=>{if(e.key==='Enter'){const [result]=mapSearch(el('map-search').value);if(result)focusMapResult(result)}else if(e.key==='Escape')el('map-search-results').replaceChildren()});
document.addEventListener('pointerdown',e=>{if(!el('map-search').contains(e.target)&&!el('map-search-results').contains(e.target))el('map-search-results').replaceChildren()});

el('expert-open-map').addEventListener('click',()=>openMapLayer('ki'));
const expertMapLinks={'SBCAPE':'cape','MLCAPE':'mlcape','MUCAPE':'mucape','SBCIN':'cin','MLCIN':'mlcin','K-Index':'ki','Lifted Index':'li','Total Totals (TT)':'tt','DCAPE':'dcape','Scherung 0–1 km':'s01','Scherung 0–3 km':'s03','Scherung 0–6 km':'s06','SRH 0–1 km':'srh01','SRH 0–3 km':'srh03','Jet (300 hPa)':'jet','T 850 hPa':'t850','T 700 hPa':'t700','T 500 hPa':'t500','Theta-e 850 hPa':'thetae','LCL':'lcl','LFC':'lfc','EL':'el','Lapse Rate 850–500 hPa':'lapse','Lapse Rate 700–500 hPa':'lapse7','Geopotential 500 hPa':'z500','PWAT':'pwat','Rel. Feuchte 850 hPa':'rh850','Rel. Feuchte 700 hPa':'rh700','Rel. Feuchte 500 hPa':'rh500','QPF 24 h':'rain24','Konvektive QPF':'conv','Stratiforme QPF':'strat'};
Object.assign(expertMapLinks,{'Supercell Composite (SCP)':'scp','Significant Tornado (STP)':'stp','Significant Hail (SHIP)':'ship','Potenzielle Hagelgröße':'hail','Downburst / Microburst':'downburst','MUCIN':'mucin','Nullgradgrenze':'freezing','Scherung 850–500 hPa':'s850500','LCL (Näherung)':'lclApprox','Energy Helicity Index (EHI 0–3 km)':'ehi03','Ideale Abwindgeschwindigkeit':'dcapeSpeed','Storm-relative Wind':'stormrel'});
const expertDerivedDescriptions={tt:'Aus Druckflächen berechnet · Näherung',ki:'Aus Druckflächen berechnet · Näherung',thetae:'Aus Temperatur und Feuchte der Druckfläche berechnet · Näherung',scp:'MUCAPE × effektive SRH × effektive Scherung · Rechtsläufer',stp:'MLCAPE, MLCIN, MLLCL, effektive SRH/Scherung',ship:'MU-Luftpaket, Temperaturprofil und 0–6-km-Scherung · NOAA NSHARP',downburst:'WMSI · feuchte Downburst-Umgebung, keine Böengeschwindigkeit',dcape:'Gesättigtes Abwindpaket · Druckflächenprofil',hail:'DWD DEMAX_HAIL_S · modellierter maximaler Durchmesser',s850500:'Vektordifferenz der Druckflächen, nicht 0–6 km AGL',lclApprox:'Näherung 125 × (T − Td), keine exakte Paketberechnung',ehi03:'MLCAPE × SRH 0–3 km / 160000; kein Tornadonachweis',dcapeSpeed:'Ideale Energieumwandlung, keine Böenprognose',rain24:'24 h bis zur Modellgültigkeitszeit (rückblickend)',conv:'Letzte 24 Modellstunden',strat:'Letzte 24 Modellstunden'};
const parameterExplanations={
 cape:'SBCAPE (Surface-Based CAPE) beschreibt die Auftriebsenergie eines vom Boden aufsteigenden Luftpakets. Je höher der Wert, desto kräftiger können sich Schauer und Gewitter entwickeln. Auslösung, Feuchte und Windscherung müssen ebenfalls betrachtet werden.',
 mlcape:'MLCAPE ist die Auftriebsenergie eines über die untere Luftschicht gemittelten Luftpakets. Sie beschreibt das Potenzial für kräftige Aufwinde, auch wenn die bodennahen Bedingungen schwanken. Hohe Werte allein garantieren kein Gewitter.',
 mucape:'MUCAPE ist die größte Auftriebsenergie unter den untersuchten Luftpaketen. Sie kann auch bei Gewittern mit Ursprung oberhalb der bodennahen Luftschicht hoch sein.',
 cin:'SBCIN (Convective Inhibition) bezeichnet die Energiebarriere, die ein bodennahes Luftpaket beim Aufsteigen überwinden muss. Stark negative Werte können Gewitter trotz hoher CAPE unterdrücken; Hebung kann die Sperre überwinden.',
 mlcin:'MLCIN ist die Energiebarriere für ein über die untere Luftschicht gemitteltes Luftpaket. Je größer der negative Betrag, desto stärker ist die Hemmung der Konvektion.',
 mucin:'MUCIN ist die konvektive Hemmung des instabilsten betrachteten Luftpakets. Sie zeigt, wie schwer dieses Paket den freien Aufstieg erreichen kann.',
 li:'Der Lifted Index vergleicht die Temperatur eines gehobenen Luftpakets mit der Umgebung auf 500 hPa. Negative Werte sprechen für Instabilität; positive Werte für stabilere Bedingungen.',
 ki:'Der K-Index kombiniert Temperaturen und Feuchte in mehreren Druckschichten. Höhere Werte können ein feuchtes, gewitterfreundliches Umfeld anzeigen. Er ist kein Maß für die Gewitterstärke.',
 tt:'Total Totals kombiniert den Temperaturunterschied zwischen 850 und 500 hPa mit dem Taupunkt auf 850 hPa. Höhere Werte deuten auf günstigere Bedingungen für Konvektion hin.',
 dcape:'DCAPE beschreibt die verfügbare Energie für absinkende Luft. Hohe Werte können kräftige Abwinde begünstigen, sind aber keine direkte Prognose von Windböen.',
 dcapeSpeed:'Theoretische Geschwindigkeit bei idealer Umwandlung der DCAPE-Energie in einen Abwind. Reale Böen hängen zusätzlich von Verdunstung, Niederschlag und Windfeld ab.',
 s01:'Änderung des Windvektors (Geschwindigkeit und Richtung) vom Boden bis 1 km Höhe. Starke bodennahe Scherung kann die Rotation in Gewittern begünstigen.',
 s03:'Änderung des Windvektors zwischen Boden und 3 km Höhe. Sie hilft, die Organisation und Rotation von Gewittern einzuschätzen.',
 s06:'Änderung des Windvektors zwischen Boden und 6 km Höhe. Starke Scherung kann langlebige, organisierte Gewitter und Superzellen begünstigen.',
 s850500:'Vektordifferenz des Windes auf 850 und 500 hPa. Sie zeigt die Scherung zwischen zwei Druckflächen; diese liegen nicht überall auf derselben Höhe über Grund.',
 srh01:'Storm-relative Helicity von 0 bis 1 km gibt an, wie viel zur Zugrichtung eines angenommenen Gewitters passende Rotation die einströmende Luft mitbringt. Sie ist abhängig von der angenommenen Gewitterbewegung.',
 srh03:'Storm-relative Helicity von 0 bis 3 km beschreibt das Rotationspotenzial der gewitterrelativen Einströmung. Zusammen mit Instabilität und Scherung hilft sie bei der Einschätzung organisierter Gewitter.',
 stormrel:'Wind relativ zur angenommenen Bewegung einer Gewitterzelle. Er beschreibt, wie die Luft aus Sicht der Zelle ein- oder ausströmt.',
 jet:'Windgeschwindigkeit auf 300 hPa, meist in der oberen Troposphäre. Dort verlaufen häufig Jetstreams; sie beeinflussen die Entwicklung und Verlagerung von Wettersystemen.',
 thetae:'Äquivalentpotenzielle Temperatur: Sie verbindet Temperatur, Luftfeuchte und Druck zu einem Maß für den Energiegehalt einer Luftmasse. Hohe Werte kennzeichnen oft warme, feuchte Luft.',
 lcl:'Lifting Condensation Level: Höhe über Grund, in der ein gehobenes Luftpaket gesättigt wird. Sie ist eine Näherung für die Wolkenuntergrenze bei Konvektion.',
 lclApprox:'Grobe Schätzung der Kondensationshöhe aus dem Unterschied zwischen Lufttemperatur und Taupunkt. Ein kleiner Unterschied ergibt typischerweise eine niedrige Wolkenbasis.',
 lfc:'Level of Free Convection: Höhe, ab der das gehobene Luftpaket positiven Auftrieb erhält und selbstständig weiter aufsteigen kann.',
 el:'Equilibrium Level: Gleichgewichtsniveau, an dem das aufsteigende Luftpaket wieder so dicht wie seine Umgebung wird. Es gibt Orientierung zur möglichen Obergrenze des Aufwinds.',
 lapse:'Temperaturabnahme pro Kilometer zwischen 850 und 500 hPa. Eine starke Abnahme begünstigt bei geeigneter Feuchte eine labile Schichtung.',
 lapse7:'Temperaturabnahme pro Kilometer zwischen 700 und 500 hPa. Steile Werte können kräftige Aufwinde in der mittleren Troposphäre begünstigen.',
 freezing:'Höhe, auf der die Lufttemperatur etwa 0 °C erreicht. Sie ist nicht identisch mit der Schneefallgrenze, weil Schmelzen und Verdunstung eine Rolle spielen.',
 snowline:'Geschätzte Höhe, bis zu der Niederschlag als Schnee fallen kann. Sie hängt unter anderem von Temperatur, Feuchte und Niederschlagsintensität ab.',
 pwat:'Gesamter Wasserdampf in der Luftsäule, ausgedrückt als mögliche Wassermenge in Millimetern. Hohe Werte können Starkregen begünstigen, sind aber keine vorhergesagte Regenmenge.',
 conv:'Vom Modell als konvektiv berechneter Niederschlag über die letzten 24 Stunden bis zur Kartenzeit, beispielsweise aus Schauern oder Gewittern.',
 strat:'Vom Modell als nicht-konvektiv berechneter Niederschlag über die letzten 24 Stunden bis zur Kartenzeit, häufig großflächiger Regen. Die Aufteilung ist modellabhängig.',
 ehi03:'Energy Helicity Index kombiniert MLCAPE mit der storm-relativen Helizität von 0 bis 3 km. Höhere positive Werte können rotierende Gewitter begünstigen, sind jedoch kein Tornadonachweis.',
 scp:'Supercell Composite Parameter (SCP), effektive Variante: MUCAPE, effektive storm-relative Helizität und effektive Scherung. Aus der vertikalen Modellschichtung näherungsweise berechnet; kein Gewitternachweis.',
 stp:'Significant Tornado Parameter (STP), effektive Variante mit MLCAPE, MLCIN, MLLCL und effektiver Helizität/Scherung. Ein Index für ein tornadogünstiges Umfeld, keine Tornadowahrscheinlichkeit. Modellprofil-Näherung.',
 ship:'Significant Hail Parameter (SHIP) nach NOAA NSHARP: MUCAPE, Mischungsverhältnis des MU-Pakets, Temperatur auf 500 hPa, Lapse Rate 700–500 hPa und Scherung 0–6 km. Index für großhagelfreundliche Bedingungen, keine Hagelgröße in cm.',
 hail:'Maximaler modellierter Hagelkorndurchmesser am Boden aus DWD ICON-D2-RUC (DEMAX_HAIL_S), in cm. Nächste native Dreieckszelle auf 0,02° Darstellungsraster. Modellwert zur angegebenen Zeit, keine Messung und keine Garantie.',
 downburst:'Wet Microburst Severity Index (WMSI) nach Pryor/Ellrod: SBCAPE mal die positive Theta-e-Differenz zwischen Oberfläche und mittlerer Troposphäre (500–700 hPa) geteilt durch 1000. Zeigt Potenzial feuchter Abwinde; kein Windtempo, keine Wahrscheinlichkeit und kein Nachweis eines Microbursts. DCAPE ergänzt die Analyse.',
 TTAE:'Spezialindex zur thermodynamischen Analyse. Solange keine eindeutige, validierte Berechnung angebunden ist, wird kein Wert ausgegeben.',
 rainrate:'Mittlere Niederschlagsintensität im letzten tatsächlich vom Modell gelieferten Zeitintervall. Ein Millimeter Wasser entspricht einem Liter pro Quadratmeter.',
 rainTotal:'Gesamter Niederschlag seit Initialisierung des Modelllaufs; keine rollierende 24-Stunden-Summe.',
 temp2:'Modellierte Lufttemperatur in 2 m Höhe über dem Boden. Es handelt sich um eine Vorhersage im Modellraster, nicht um eine Stationsmessung.',
 dew:'Taupunkt: Temperatur, auf die Luft abkühlen müsste, um gesättigt zu sein. Je näher er an der Lufttemperatur liegt, desto höher ist die relative Feuchte.',
 rh:'Anteil der vorhandenen Feuchte an der bei dieser Temperatur maximal möglichen Feuchte. 100 % entspricht Sättigung.',
 snownew:'Modellierte Neuschneemenge im angegebenen Zeitraum; nicht die gesamte vorhandene Schneedecke.',
 snowdepth:'Modellierte Höhe der vorhandenen Schneedecke am Gültigkeitszeitpunkt.',
 snowWater:'Schneewasseräquivalent (SWE): Wassermenge, die beim vollständigen Schmelzen der aktuellen Schneedecke pro Quadratmeter entstehen würde.',
 snowDensity:'Masse der Schneedecke pro Volumeneinheit. Alter, Verdichtung und Feuchtigkeit des Schnees beeinflussen die Dichte.',
 snowWaterTotal:'Seit Beginn des Modelllaufs gefallener Schnee, ausgedrückt als Wasseräquivalent. Nicht mit der aktuellen Schneehöhe oder dem Wassergehalt der Schneedecke verwechseln.',
 slp:'Auf Meereshöhe reduzierter Luftdruck. Damit lassen sich Hoch- und Tiefdruckgebiete unabhängig von der Geländehöhe vergleichen.',
 reflectivity:'Vom Modell simulierte Radarreflektivität in dBZ. Hohe Werte kennzeichnen starke Rückstreuung durch Niederschlag; dies ist keine Radarmessung und keine direkte Hagelgrößenangabe.'
};
function parameterExplanation(id,label=''){
 if(id==='nearGroundContrast')return 'Modelltemperatur in 200 m Höhe minus Temperatur in 2 m, jeweils über Modellgelände. Ein positiver Wert zeigt Erwärmung mit der Höhe über diesen Bereich. Flachere Inversionen können unaufgelöst bleiben. Kein Nachweis für eine tatsächliche Inversion am Ort.';
 if(parameterExplanations[id])return parameterExplanations[id];
 if(/^rain\d+$/.test(id))return 'Modellierte Niederschlagsmenge in den letzten '+id.slice(4)+' Stunden bis zur gewählten Gültigkeitszeit. 1 mm entspricht 1 Liter pro Quadratmeter.';
 const level=id.match(/^(t|rh|q|z|windp|winddirp|u|v)(\d+)$/);
 if(level){const [,kind,pressure]=level;return ({t:'Lufttemperatur',rh:'Relative Feuchte (Anteil der Sättigung)',q:'Spezifische Feuchte (Wasserdampfmasse pro Kilogramm feuchter Luft)',z:'Geopotenzielle Höhe der Druckfläche',windp:'Windgeschwindigkeit',winddirp:'Meteorologische Windrichtung, aus der der Wind kommt (0° = Nord, 90° = Ost)',u:'West-Ost-Komponente des Windes (positiv nach Osten)',v:'Süd-Nord-Komponente des Windes (positiv nach Norden)'})[kind]+' auf '+pressure+' hPa. Die Höhe dieser Druckfläche hängt von der Wetterlage ab.';}
 if(/cloud$/.test(id))return id==='cloud'?'Modellierter Gesamtbedeckungsgrad des Himmels in Prozent.':'Modellierter Bedeckungsgrad der '+({lowcloud:'tiefen',midcloud:'mittelhohen',highcloud:'hohen'})[id]+' Wolkenschicht in Prozent.';
 if(id==='wind'||id==='wind100')return 'Modellierte mittlere Windgeschwindigkeit in '+(id==='wind'?'10':'100')+' m Höhe über Grund.';
 if(id==='gust')return 'Modellierter Spitzenwert kurzzeitiger Windböen im angegebenen Modellintervall, nicht der Mittelwind.';
 if(id==='visibility')return 'Modellierte horizontale Sichtweite. Nebel, Niederschlag und andere Trübungen können sie reduzieren.';
 if(id==='radiation')return 'Modellierte mittlere einfallende Sonnenstrahlung im letzten verfügbaren Modellintervall.';
 if(id==='ground'||id==='tground')return 'Temperatur '+(id==='ground'?'in 5 cm Höhe über Grund':'an der Oberfläche')+'. Sie kann besonders nachts von der 2-m-Lufttemperatur abweichen.';
 if(id==='feels')return 'Empfundene Temperatur unter Berücksichtigung der meteorologischen Bedingungen wie Wind und Feuchte.';
 return null;
}
function showParameterHelp(id,label,unit=''){
 const description=parameterExplanation(id,label);if(!description)return;
 el('parameter-help-title').textContent=label;el('parameter-help-description').textContent=description;el('parameter-help-unit').textContent=unit?'Einheit: '+unit:'';
 const dialog=el('parameter-help-dialog');if(!dialog.open)dialog.showModal();
}
el('parameter-help-close').addEventListener('click',()=>el('parameter-help-dialog').close());
el('parameter-help-dialog').addEventListener('click',e=>{if(e.target===el('parameter-help-dialog')){const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close()}});
el('map-parameter-help').addEventListener('click',()=>{
 if(compactLiveMap()){const fold=el('map-source-details');fold.open=!fold.open;if(fold.open)fold.scrollIntoView({block:'nearest'});return;}
 const p=fields[mapLayer];showParameterHelp(p.id,p.label,p.unit);
});
el('map-source-details').addEventListener('toggle',()=>{if(compactLiveMap())el('map-parameter-help').setAttribute('aria-expanded',String(el('map-source-details').open))});
el('expert-data').addEventListener('click',e=>{const button=e.target.closest('[data-expert-help]');if(!button)return;const name=button.dataset.expertHelp,item=expertGroups.flatMap(g=>g[2]).find(i=>i[0]===name);if(item)showParameterHelp(expertMapLinks[name]||name,name,item[2])});
function expertValue(item){
 const id=expertMapLinks[item[0]],html=parameterValue(item),value=id&&item[4]!==false?html.replace('<div class="parameter-value">','<button type="button" class="parameter-value" data-map-layer="'+id+'">').replace(/<\/div>$/,'<span class="param-map-label">'+ui('map',12)+' Karte öffnen</span></button>'):html;
 return parameterExplanation(id||item[0],item[0])?'<div class="parameter-card">'+value+'<button type="button" class="parameter-help" data-expert-help="'+item[0]+'" aria-label="'+item[0]+' erklären">ⓘ</button></div>':value;
}
function expertParameterGroup([title,icon,items],i){return '<details class="parameter-group" '+(i===0?'open':'')+'><summary><span class="group-icon">'+ui(icon,17)+'</span><span class="group-title">'+title+'</span><span class="group-count">'+items.length+' Werte</span>'+ui('chevron',16,'chev')+'</summary><div class="parameter-grid">'+items.map(expertValue).join('')+'</div></details>'}


el('model-list').innerHTML=[['ICON-D2','DWD · Kurzfrist · Deutschland'],['ICON-D2-RUC','DWD · Hageldurchmesser · Kurzfrist'],['ICON-EU','DWD · Mitteleuropa'],['IFS','ECMWF · Physikalisches Modell'],['GFS','NOAA · Global'],['AIFS','ECMWF · KI-Prognose · 15 Tage'],['AIFS-ENS Control','ECMWF · KI-Ensemble · Kontrolllauf']].map(m=>'<button class="model" data-expert-model="'+m[0]+'" style="width:100%;text-align:left"><div><h3>'+m[0]+'</h3><p>'+m[1]+'</p><p data-expert-availability="'+m[0]+'">Noch nicht geprüft</p></div><span class="badge">Karte ›</span></button>').join('');
const expertGroups=[
 ['Instabilität & Konvektion','weather',[
  ['SBCAPE',250,'J/kg','Oberflächenluftpaket'],['MLCAPE',180,'J/kg','Gemittelte Grenzschicht'],['MUCAPE',320,'J/kg','Most unstable'],['SBCIN','−15','J/kg'],['MLCIN','−30','J/kg'],['Lifted Index','−1,4','K'],['Total Totals (TT)',44,'K'],['K-Index',22,'°C'],['DCAPE',180,'J/kg','Abwindpotenzial']
 ]],
 ['Windprofil & Scherung','wind',[
  ['Scherung 0–1 km',6,'m/s'],['Scherung 0–3 km',12,'m/s'],['Scherung 0–6 km',18,'m/s'],['SRH 0–1 km',45,'m²/s²'],['SRH 0–3 km',110,'m²/s²'],['Storm-relative Wind',12,'m/s'],['Wind 850 hPa',12,'m/s'],['Wind 500 hPa',25,'m/s'],['Jet (300 hPa)',42,'m/s']
 ]],
 ['Vertikalprofil & Thermodynamik','sun',[
  ['T 850 hPa','−2','°C'],['T 700 hPa','−10','°C'],['T 500 hPa','−27','°C'],['Theta-e 850 hPa',302,'K'],['LCL',650,'m AGL'],['LFC',950,'m AGL'],['EL',6100,'m AGL'],['Nullgradgrenze',1000,'m'],['Lapse Rate 850–500 hPa','6,0','K/km'],['Lapse Rate 700–500 hPa','6,4','K/km'],['TTAE','—','','Berechnung noch nicht angebunden'],['Geopotential 500 hPa',543,'dam']
 ]],
 ['Feuchteprofil & Niederschlag','drop',[
  ['PWAT','15,2','mm','Niederschlagbares Wasser'],['Rel. Feuchte 850 hPa',78,'%'],['Rel. Feuchte 700 hPa',64,'%'],['Rel. Feuchte 500 hPa',46,'%'],['Spezifische Feuchte 850 hPa','3,8','g/kg'],['QPF 24 h','2,3','mm'],['Konvektive QPF','0,8','mm/24 h'],['Stratiforme QPF','1,5','mm/24 h']
 ]],
 ['Gefahrenindizes & eigene Ableitungen','alert',[
  ['Supercell Composite (SCP)','—','','Effektives Modellprofil erforderlich'],['Significant Tornado (STP)','—','','Effektives Modellprofil erforderlich'],['Energy Helicity Index (EHI 0–3 km)','—','','SRH und MLCAPE erforderlich'],['Significant Hail (SHIP)','—','','MU-Luftpaket und Scherung erforderlich'],['Potenzielle Hagelgröße','—','cm','DWD ICON-D2-RUC · Durchmesserprodukt erforderlich'],['Downburst / Microburst','—','','WMSI · feuchte Abwind-Umgebung'],['Ideale Abwindgeschwindigkeit','—','km/h','Nur bei vorhandenem DCAPE']
 ]]
];
expertGroups[0][2].push(['MUCIN','—','J/kg']);
expertGroups[1][2].push(['Scherung 850–500 hPa','—','m/s']);
expertGroups[2][2].push(['LCL (Näherung)','—','m AGL'],['Temperaturdifferenz 2–200 m über Modellgelände','—','K','Zusammenhängendes bodennahes Modellprofil erforderlich']);
expertMapLinks['Temperaturdifferenz 2–200 m über Modellgelände']='nearGroundContrast';
for(const lev of [925,850,700,500,300,250,200]){
 for(const [name,id,unit,group] of [['Wind '+lev+' hPa','windp'+lev,'m/s',1],['Windrichtung '+lev+' hPa','winddirp'+lev,'°',1],['T '+lev+' hPa','t'+lev,'°C',2],['Geopotential '+lev+' hPa','z'+lev,'dam',2],['Rel. Feuchte '+lev+' hPa','rh'+lev,'%',3],['Spezifische Feuchte '+lev+' hPa','q'+lev,'g/kg',3]]){
  expertMapLinks[name]=id;if(!expertGroups[group][2].some(x=>x[0]===name))expertGroups[group][2].push([name,'—',unit]);
 }
}
const extraPressureLevels=[1000,975,950,900,800,600,400,150,100];
const extraPressureGroup=['Weitere Druckflächen (modellspezifisch)','chart',[]];
expertGroups.push(extraPressureGroup);
for(const lev of extraPressureLevels){
 for(const [label,id,unit] of [
  ['Wind '+lev+' hPa','windp'+lev,'m/s'],
  ['Windrichtung '+lev+' hPa','winddirp'+lev,'°'],
  ['T '+lev+' hPa','t'+lev,'°C'],
  ['Geopotential '+lev+' hPa','z'+lev,'dam'],
  ['Rel. Feuchte '+lev+' hPa','rh'+lev,'%'],
  ['Spezifische Feuchte '+lev+' hPa','q'+lev,'g/kg']
 ]){
  expertMapLinks[label]=id;
  extraPressureGroup[2].push([label,'—',unit,'Nur aus einer Modellspalte mit belegter Höhe über Modellgelände']);
 }
}
expertGroups[3][2].push(['Schneewasseräquivalent (SWE)','—','mm','Wasseräquivalent der Schneedecke'],['Schneedichte','—','kg/m³','Modellfeld']);
expertMapLinks['Schneewasseräquivalent (SWE)']='snowWater';
expertMapLinks['Schneedichte']='snowDensity';
el('expert-data').innerHTML=expertGroups.map(expertParameterGroup).join('');
document.querySelectorAll('[data-map-layer]').forEach(b=>b.addEventListener('click',()=>openMapLayer(b.dataset.mapLayer)));
document.querySelectorAll('[data-expert-model]').forEach(b=>b.addEventListener('click',()=>openMapLayer(b.dataset.expertModel==='ICON-D2-RUC'?'hail':null,b.dataset.expertModel)));
function openDialog(){el('search-input').value='';renderLocations();el('location-dialog').classList.add('open');el('search-input').focus()}
function closeDialog(){cancelPlaceLookup();el('location-dialog').classList.remove('open');el('search-open').focus()}
el('pin-icon').innerHTML=ui('pin',23);el('loc-chevron').innerHTML=ui('chevron',16);el('search-open').innerHTML=ui('search',22);el('close-dialog').innerHTML=ui('close',22);
el('location-open').addEventListener('click',openDialog);el('search-open').addEventListener('click',openDialog);el('close-dialog').addEventListener('click',closeDialog);el('search-input').addEventListener('input',renderLocations);el('place-online-search').addEventListener('click',searchOnlinePlaces);el('search-input').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();searchOnlinePlaces()}});el('location-dialog').addEventListener('click',e=>{if(e.target===el('location-dialog'))closeDialog()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el('location-dialog').classList.contains('open'))closeDialog()});
bindForecastPointerRenderGuard();weatherRealEnabled=true;initPreferences();initModelData();initWeatherData();initRealLive();
})();



