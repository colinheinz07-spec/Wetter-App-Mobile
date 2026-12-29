'use strict';
const fs=require('node:fs');
function run(src,css){
 let count=0; const assert=(cond,msg)=>{count++;if(!cond)throw Error(msg)};
 new Function(src);
 const names=['liveEscape','liveKind','compactHeroEvidence','liveSourceDetails','liveMetricHTML','liveMetricsHTML','periodRainDetailAmount','periodRainSourceItems','weatherDetailItemsHTML'];
 const extract=n=>{const start=src.indexOf('function '+n+'(');assert(start>=0,n);const end=src.indexOf('\n}',start),first=src.indexOf('\n',start);return src.slice(start,src[first-1]==='}'?first:end+2)};
 const f=new Function('lastLocalAnalysis','localTime','precipitationRateText','displayValue','ui','localFormat','forecastAmountText','dayCardRain','partialPeriodRain',names.map(extract).join('\n')+'\nreturn {'+names.join(',')+'}');
 let old=null;
 const F=f(()=>old,()=> '04:00',v=>String(v),v=>String(v),()=>'',(v,d=0)=>Number(v).toLocaleString('de-DE',{maximumFractionDigits:d}),v=>v===0?'0 mm':'0–0,5 mm',()=> 'Teilmenge: 0–0,5 mm',()=>({amount:.12}));
 const direct={kind:'observation',provenance:'station',time:4,value:12,sensorHeightM:10.25,source:'DWD SYNOP <Station>'};
 const interpolation={kind:'observation',provenance:'interpolation',time:4,value:85,source:'DWD SYNOP · räumliche Beobachtungsanalyse'};
 const missing={kind:'missing',value:NaN,source:'Keine aktuellen Daten'};
 const live={temp2:{...interpolation,value:6},wind:{...interpolation,value:12},gust:missing,rh2:interpolation,cloud:{...interpolation,value:100}};
 old={time:2,value:32};
 const html=F.liveMetricsHTML(live,[7,50],5);
 assert(!html.includes('>Beobachtung<'),'duplicate generic observations remain');
 assert(html.includes('32')&&html.includes('Veraltet'),'stale gust removed');
 const mixed=F.liveMetricsHTML({...live,temp2:{kind:'analysis',value:6}},[7,50],5);
 assert(mixed.includes('>Beobachtung<'),'mixed provenance lost');
 assert(F.liveMetricHTML('','Böen',direct,'km/h',[],5,'gust','observation').includes('>Messung<'),'direct observation label');
 assert(!F.liveMetricHTML('','Böen',direct,'km/h',[],5,'gust','observation').includes('10,25'),'height still visible');
 assert(F.liveMetricHTML('','Böen',{...direct,sensorHeightM:NaN},'km/h',[],5,'gust','observation').includes('Messhöhe offen'),'unknown height lost');
 assert(F.liveMetricHTML('','Böen',{...direct,kind:'estimate',provenance:'station-nearby'},'km/h',[],5,'gust','observation').includes('Stationsnah geschätzt'),'estimate lost');
 assert(F.liveMetricHTML('','Böen',{...direct,kind:'analysis'},'km/h',[],5,'gust','observation').includes('>Modell<'),'model status lost');
 old=null;
 assert(F.liveMetricHTML('','Böen',missing,'km/h',[],5,'gust','observation').includes('Keine Daten'),'missing status lost');
 const exact='Ortsbewölkung geschätzt · nicht direkt gemessen',modelExact='Ortsbewölkung modellgestützt geschätzt · älterer Modellstand, durch Satellit gestützt';
 for(const e of [exact,modelExact]){
  assert(F.compactHeroEvidence(e)==='Bewölkung geschätzt','compact label absent');
  const source=F.liveSourceDetails({...live,wind:direct},[],5,{source:'DWD SYNOP',evidence:e},null);
  assert(source.includes(e)&&source.includes('Messhöhe 10,25 m')&&source.includes('DWD SYNOP &lt;Station&gt;'),'long source/height/escaping missing');
 }
 for(const e of ['Nebel möglich','Niederschlag im Radar gemessen','Wolken im Satellitenbild · örtliche Bewölkung unklar'])assert(F.compactHeroEvidence(e)===e,'unsupported change to important evidence');
 for(const p of [{rain:.123456},{rain:.0001},{rain:NaN,periods:[{}]}]){
  const main=F.periodRainDetailAmount(p,false),detail=F.periodRainDetailAmount(p);
  assert(!main.includes('Rechenwert')&&detail.startsWith(main+' · Rechenwert ca. '),'compact quantity differs');
  assert(F.periodRainSourceItems(p)[0][1]===detail,'rechenwert absent in Quellen');
 }
 assert(!F.periodRainSourceItems({rain:0}).length,'zero detail invented');
 assert(!F.periodRainSourceItems({rain:NaN}).length,'missing detail invented');
 const detail=F.weatherDetailItemsHTML([['Niederschlagsmenge (Wasseräquivalent)','0–0,5 mm'],['Wind','12 km/h']]);
 assert(/class="detail-item detail-item--rain-amount"><span class="weather-detail-label">Niederschlagsmenge \(Wasseräquivalent\)<\/span><b>0–0,5 mm<\/b>/.test(detail),'rain label markup');
 assert(detail.includes('<div class="detail-item">Wind<b>12 km/h</b></div>'),'other detail changed');
 assert(css.includes('@media(max-width:500px){#hour-detail{grid-template-columns:repeat(2,minmax(0,1fr))}}'),'two column mobile media');
 assert(css.includes('weather-detail-label{display:block;overflow-wrap:normal;word-break:normal;hyphens:auto}')&&css.includes('@media(max-width:360px){#hour-detail .detail-item--rain-amount,.period-detail-grid .detail-item--rain-amount{grid-column:1/-1}}'),'narrow rain label style');
 assert(src.includes("...periodRainSourceItems(p),")&&src.includes("...periodRainSourceItems(d),"),'details not wired');
 assert(src.includes('periodRainDetailAmount(p,false)')&&src.includes('periodRainDetailAmount(d,false)'),'visible area still verbose');
 assert(src.includes('liveEscape(compactHeroEvidence(observed.evidence))'),'hero evidence not wired');
 assert(src.includes("hasRV?'':'<div class=\"hero-precip-source\">Nur Modellprognose</div>'"),'redundant rain source not moved');
 return 'PASS: full candidate JavaScript parse; '+count+' assertions (source evidence, mixed/stale/missing, amount display, collapsed exact calculation, responsive CSS and renderer wiring)';
}
const [app='assets/app.js',css='assets/mobile-design.css']=process.argv.slice(2);
console.log(run(fs.readFileSync(app,'utf8'),fs.readFileSync(css,'utf8')));
