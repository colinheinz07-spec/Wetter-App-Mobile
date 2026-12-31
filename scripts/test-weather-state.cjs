'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('assets/app.js','utf8');const chunk=(a,b,s=src)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const make=(source)=>{const context=vm.createContext({Number,Math,Date,Map,Set,HOUR_MS:3600000,localDay:t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'Europe/Berlin'}),localTime:t=>new Date(t).toISOString().slice(11,13),frameVal:(f,id)=>{if(!f?.d)return NaN;const r=f.d.rows[f.hour]||{};if(id==='rainrate'){const prev=f.d.hours.filter(h=>h<f.hour).at(-1);return prev===undefined?NaN:(r.rainTotal-f.d.rows[prev].rainTotal)/(f.hour-prev)}return r[id]??NaN},currentWeatherDisplay:w=>w,periodNewSnowBounds:p=>p.newSnowBounds??null});vm.runInContext((source.includes('function solarAltitudeSin(')?chunk('const dateFormats=','const realPoint=',source)+chunk('const HOUR_MS=','const frameAt=',source):chunk('function localSolarTimes(','const realPoint=',source))+chunk('function isNightAt(','const HOUR_MS=',source)+chunk('function radarProfilePhase(','function radarModelPhase(',source)+chunk('function dailySummaryWeather(','function dayCardRain(',source),context);return vm.runInContext('({frameWeather,forecastIcon,dailySummaryWeather,summaryPhase,isNightAt,localSolarTimes})',context);};
// en-CA date formatting may produce yyyy-mm-dd depending host ICU. Current app
// uses formatToParts; the test makes the same ISO date independent of locale.
const ap=make(src); const t=Date.parse('2026-12-24T11:00:00Z'),point=[10.27,47.46];
const makeRow=(values,amount,hours=1)=>({frame:{d:{model:'ICON-D2',hours:[0,hours],rows:{0:{rainTotal:0},[hours]:{rainTotal:amount,...values}}},hour:hours,time:t,point},amount,hours});
for(const [v,a,expected] of [[{ww:61},.5,/Regen/],[{ww:51},.5,/Nieselregen/],[{ww:73},2,/Schneefall/],[{ww:88},3,/Graupel/],[{ww:90},7,/Hagel/],[{ww:66},.5,/gefrierender Regen/i],[{ptype:1},2,/Regen/],[{temp2:6},2,/Niederschlag · Art nicht sicher bestimmbar/]])assert.match(ap.forecastIcon([makeRow(v,a)],a,1,100).condition,expected);
const unknown=ap.forecastIcon([makeRow({temp2:6},2)],2,1,90);assert.equal(unknown.icon,'69_niederschlag_unbestimmt');assert.equal(ap.forecastIcon([makeRow({ptype:12},0)],0,1,1).icon,'01_sonnig','a dry interval cannot claim freezing rain from a residual model category');
const slow=ap.forecastIcon(Array.from({length:24},()=>makeRow({ww:61},.6)),14.4,24,100);assert.equal(slow.condition,'Leichter Regen');
const peak=ap.forecastIcon([makeRow({ww:61},.5,5),makeRow({ww:65},15)],15.5,6,100);assert.equal(peak.condition,'Leichter Regen');assert.match(peak.source,/zeitweise intensiver/);
const weighted=[{...makeRow({ww:65},4),weight:.5,originalAmount:4,amount:2},{...makeRow({ww:63},2),weight:.5,originalAmount:2,amount:1}];assert.match(ap.forecastIcon(weighted,3,1,90).condition,/Mäßiger|Kräftiger/);
const disagreement=[{...makeRow({ww:65},20),weight:.5,originalAmount:20,amount:10,family:'DWD'},{...makeRow({ptype:5},2),weight:.5,originalAmount:2,amount:1,family:'ECMWF'}];assert.match(ap.forecastIcon(disagreement,11,1,90).condition,/Regen/);const majority=[...disagreement,{...makeRow({ptype:5},2),weight:.5,originalAmount:2,amount:1,family:'NOAA'}];assert.match(ap.forecastIcon(majority,12,1,90).condition,/Schneefall/);assert.match(ap.forecastIcon(majority,12,1,90).source,/2\.00 von 3 gewichteten/);
const w=(icon,condition)=>({icon,condition});const day=(a,b,rain)=>{const ww=/schnee/.test(b.icon)?73:/gefrier/.test(b.icon)?66:80,intervals=rain?[makeRow({ww},rain,6)]:[];return ap.dailySummaryWeather({start:0,rain,weather:rain?ap.forecastIcon(intervals,rain,24,90):a,periods:[{start:0,end:18*3600000,weather:a,rain:0,intervals:[]},{start:18*3600000,end:24*3600000,weather:b,rain,intervals}]},0);};
assert.equal(day(w('07_klare_nacht','Klar'),w('10_nachts_bedeckt','Bedeckt'),0).icon,'01_sonnig');assert.match(day(w('06_bedeckt','Bedeckt'),w('20_schnee_1','Schneefall'),7).icon,/schnee/);assert.equal(day(w('06_bedeckt','Bedeckt'),w('17_schauer_2','Regenschauer'),.2).icon,'06_bedeckt');assert.equal(day(w('06_bedeckt','Bedeckt'),w('33_gefrierender_regen','Gefrierender Regen'),.2).icon,'33_gefrierender_regen');
const solar=ap.localSolarTimes(point,t);assert.ok(solar);assert.equal(ap.isNightAt(+solar.rise-60000,point),true);assert.equal(ap.isNightAt(+solar.rise+60000,point),false);assert.equal(ap.isNightAt(+solar.set-60000,point),false);assert.equal(ap.isNightAt(+solar.set+60000,point),true);
require('../assets/weather-icons.js');const svg=globalThis.WeatherIcons.render(unknown.icon);assert.match(svg,/wx-precip-neutral/);assert.doesNotMatch(svg,/wx-drop|wx-flake|wx-bolt/);
console.log('PASS actual classification entry points: explicit phase, unknown neutral glyph, weighted raw intensity, 24h light rain, short peak, moon-free daily summaries, hazard priority, astronomical sunrise/sunset');
if(process.argv[2]&&process.argv[3]){
const cap=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),before=make(fs.readFileSync(process.argv[3],'utf8'));let compared=0,known=0,unknownCount=0;const examples=[];for(const [branch,d] of Object.entries(cap.sources)){for(const [site,rows] of Object.entries(d.points)){for(let i=1;i<d.hours.length;i++){const h=d.hours[i],prev=d.hours[i-1],r=rows[h],p=rows[prev];if(!r||!p)continue;const amount=r.rainTotal-p.rainTotal;if(!(amount>=.1))continue;const frame={d:{model:d.model,hours:d.hours,rows,run:d.run},hour:h,time:Date.parse(d.run)+h*3600000,point:cap.points[site]};const list=[{frame,amount,hours:h-prev}],a=before.forecastIcon(list,amount,h-prev,r.cloud),b=ap.forecastIcon(list,amount,h-prev,r.cloud);compared++;if(a.condition!==b.condition){if(/Phasendaten fehlen|Niederschlag · Art nicht sicher bestimmbar/.test(b.condition))unknownCount++;else if(/Regen|Schnee|Hagel|Graupel/.test(b.condition))known++;if(examples.length<12)examples.push({site,branch,sha:d.ref,run:d.run,h,amount,ww:r.ww,ptype:r.ptype,old:a.condition,new:b.condition,oldIcon:a.icon,newIcon:b.icon});}}}}
console.log(JSON.stringify({compared,changedKnown:known,changedUnknown:unknownCount,examples},null,2));}
if(process.argv[2]&&process.argv[3]){
 const cap=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),before=make(fs.readFileSync(process.argv[3],'utf8'));
 for(const [branch,d] of Object.entries(cap.sources))for(const lead of ({'generated-points-icon-d2':[22,30,31,32],'generated-native-ifs-fallback':[24,30,36,48],'generated-native-gfs':[48,96],'generated-native-aifs':[30,48,96]}[branch]||[])){
 const i=d.hours.indexOf(lead),h=d.hours[i-1];if(i<1)continue;const rows=d.points.Fischen,amount=rows[lead].rainTotal-rows[h].rainTotal;
 const frame={d:{model:d.model,hours:d.hours,rows,run:d.run},hour:lead,time:Date.parse(d.run)+lead*3600000,point:cap.points.Fischen},list=[{frame,amount,hours:lead-h}];console.log('Fischen',branch,d.ref.slice(0,8),`+${lead}`,`${amount.toFixed(2)}mm/${lead-h}h`,`ww=${rows[lead].ww??'—'}`,`ptype=${rows[lead].ptype??'—'}`,before.forecastIcon(list,amount,lead-h,rows[lead].cloud).condition,'=>',ap.forecastIcon(list,amount,lead-h,rows[lead].cloud).condition);
 }
}
if(process.argv[2]&&process.argv[3]){
const cap=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),before=make(fs.readFileSync(process.argv[3],'utf8'));const point=cap.points.Fischen,ms=3600000;
for(const key of ['generated-native-ifs-fallback','generated-native-gfs','generated-native-aifs']){const d=cap.sources[key],run=Date.parse(d.run),rows=d.points.Fischen;for(const date of ['2026-12-27','2026-12-31']){
const start=Date.parse(date+'T00:00:00+01:00'),periods=[],periodsNew=[];let total=0;for(let j=0;j<4;j++){const s=start+j*6*ms,e=s+6*ms,list=[];for(let i=1;i<d.hours.length;i++){const h=d.hours[i],prev=d.hours[i-1],left=run+prev*ms,right=run+h*ms,a=Math.max(s,left),b=Math.min(e,right);if(b<=a)continue;const amount=(rows[h].rainTotal-rows[prev].rainTotal)*(b-a)/(right-left);list.push({frame:{d:{model:d.model,hours:d.hours,rows,run:d.run},hour:h,time:right,point},amount,hours:(b-a)/ms});}if(list.reduce((n,r)=>n+r.hours,0)!==6)continue;const rain=list.reduce((n,r)=>n+r.amount,0),cloud=list.reduce((n,r)=>n+(rows[r.frame.hour].cloud||0)*r.hours,0)/6;total+=rain;periods.push({start:s,end:e,weather:before.forecastIcon(list,rain,6,cloud,before.isNightAt((s+e)/2,point))});periodsNew.push({start:s,end:e,weather:ap.forecastIcon(list,rain,6,cloud,ap.isNightAt((s+e)/2,point))});}if(periods.length!==4)continue;const a=before.dailySummaryWeather({start,periods,rain:total},0),b=ap.dailySummaryWeather({start,periods:periodsNew,rain:total},0);console.log('DAILY RAW single-family Fischen',key,date,'rain',total.toFixed(2),a?.condition,a?.icon,'=>',b?.condition,b?.icon);}}
}

// Existing SVG catalogue stays untouched; every defined symbol resolves,
// and the phase-to-intensity decision shared by the forecast and analysis
// uses the corresponding established artwork rather than creating replacements.
{
 const entries=globalThis.WeatherIcons.keys;
 assert.equal(entries.length,69);
 for(const key of entries){
  const svg=globalThis.WeatherIcons.render(key);
  if(key==='69_niederschlag_unbestimmt'){assert.match(svg,/wx-precip-neutral/);assert.doesNotMatch(svg,/wx-drop|wx-flake|wx-bolt/);continue;}
  assert.match(svg,new RegExp('data-weather-icon="'+key+'"'));
  assert.doesNotMatch(svg,/<text[^>]*>\s*\?\s*<\/text>/);
 }
 const definitions=chunk('function diagnoseLiquidPhase(','// Some hourly ICON packets')+chunk('function radarProfilePhase(','function radarModelPhase(')+chunk('function phaseCodeFromModel(','const radarTypeNames');
 const shared=new Function(definitions+';return {precipitationWeather,measuredPrecipWeather,phaseCodeFromModel};')();
 for(const [rate,ri,si,mi] of [[.05,'11_regen_1','20_schnee_1','28_schneeregen_1'],[.6,'12_regen_2','21_schnee_2','28_schneeregen_1'],[1.5,'13_regen_3','22_schnee_3','29_schneeregen_2'],[4,'14_regen_4','23_schnee_4','30_schneeregen_3'],[9,'14_regen_4','23_schnee_4','30_schneeregen_3'],[16,'15_regen_5','24_schnee_5','30_schneeregen_3']]){
  for(const [kind,ptype,code,key] of [['rain',1,3,ri],['snow',5,7,si],['mixed',7,6,mi]]){
   const row=makeRow({ptype,temp2:5},rate),w=ap.frameWeather(row.frame,true),summary=ap.forecastIcon([row],rate,1,100),obs=shared.measuredPrecipWeather(code,rate,false);
   assert.equal(w.icon,key,kind+' '+rate);assert.equal(summary.icon,key);assert.equal(obs.icon,key);
   assert.equal(w.condition,summary.condition);assert.equal(w.condition,obs.condition);
   assert.equal(row.amount,rate);assert.equal(w.phase,kind);
  }
 }
 const profile={temp2:-4,tground:-3,orog:100,t975:2,z975:30,t950:3,z950:70,t925:2,z925:100,dew:-4,rh2:99};
 for(const [values,expected] of [
  [{ptype:1,...profile},'33_gefrierender_regen'],
  [{ww:61,...profile},'33_gefrierender_regen'],
  [{ptype:1,temp2:-4,tground:-3},'69_niederschlag_unbestimmt'],
  [{ptype:3,temp2:-4},'33_gefrierender_regen'],
  [{ptype:5,temp2:3},'21_schnee_2'],
  [{ww:51,temp2:5},'11_regen_1'],
  [{ww:61,temp2:5},'12_regen_2']
 ]){
  const row=makeRow(values,.6),w=ap.frameWeather(row.frame,true),summary=ap.forecastIcon([row],.6,1,100);
  assert.equal(w.icon,expected,JSON.stringify(values));assert.equal(summary.icon,expected);
 }
 const get=id=>profile[id]??NaN;
 assert.equal(shared.phaseCodeFromModel(61,1,-4,-4,99,true,get),5);
 assert.equal(shared.phaseCodeFromModel(61,1,-4,-4,99,true),1);
 assert.equal(shared.phaseCodeFromModel(73,5,4,0,90,true),7);

 // Explicit DWD freezing drizzle is distinct from freezing rain, despite
 // the shared legacy warning ID. No new phase / threshold is introduced.
 for(const ww of [56,57]){
  const row=makeRow({ww,temp2:.2,tground:-.8},.2);const w=ap.forecastIcon([row],.2,1,100);
  assert.equal(w.phase,'freezing_drizzle');assert.equal(w.condition,'Gefrierender Nieselregen');assert.match(w.source,/WW (56|57)/);
  assert.equal(globalThis.WeatherIcons.registeredAsset(w),'freezingdrizzle');
 }
 for(const ww of [66,67]){
  const w=ap.forecastIcon([makeRow({ww,temp2:-1},.2)],.2,1,100);
  assert.equal(w.phase,'freezing');assert.equal(globalThis.WeatherIcons.registeredAsset(w),'freezingrain');
 }
 const trace={...makeRow({ptype:12,temp2:.4,tground:-.6},.02,6),family:'ECMWF',estimated:true};
 const dry=[{...makeRow({ptype:0,temp2:2},0,6),family:'DWD'},{...makeRow({ptype:0,temp2:2},0,6),family:'NOAA'}];
 const traceForecast=ap.forecastIcon([trace,...dry],.02,6,95);
 assert.equal(traceForecast.phase,'freezing_drizzle');assert.match(traceForecast.source,/ptype 12 am Modellzeitpunkt/);assert.match(traceForecast.source,/Zeitliche Zuordnung im Modellintervall geschätzt/);assert.match(traceForecast.source,/Einzelnes Modellsignal, nicht familienübergreifend bestätigt/);
 const rain={...makeRow({ptype:1,temp2:4},.6),family:'ECMWF',primaryPhase:true,start:0,end:3600000};
 const snow={...makeRow({ptype:5,temp2:-4},.6),family:'DWD',start:0,end:3600000};
 const equal=ap.forecastIcon([rain,snow],1.2,1,100);
 assert.equal(equal.phase,'rain');assert.match(equal.source,/maßgebliches Ortsmodell/);
 assert.equal(ap.forecastIcon([{...rain,primaryPhase:false},snow],1.2,1,100).icon,'69_niederschlag_unbestimmt');
 const mixed=ap.forecastIcon([rain,{...snow,start:3600000,end:7200000}],1.2,2,100);
 assert.equal(mixed.phase,'mixed_interval');assert.equal(mixed.condition,'Regen und Schnee');
 const sleet=ap.forecastIcon([makeRow({ptype:7,temp2:-1},4)],4,1,100);
 assert.equal(sleet.phase,'mixed');assert.equal(sleet.condition,'Kräftiger Schneeregen');
 assert.equal(ap.frameWeather(makeRow({ww:95,ptype:5,temp2:-3},4).frame,true).icon,'51_schneegewitter_kraeftig');
 assert.equal(ap.frameWeather(makeRow({ww:95,ptype:7,temp2:-1},4).frame,true).icon,'57_gewitter_schneeregen');
 assert.equal(ap.frameWeather(makeRow({ww:99},4).frame,true).icon,'36_starkes_gewitter');
 assert.equal(ap.frameWeather(makeRow({ww:95},.5).frame,true).icon,'35_gewitterregen');
 assert.match(globalThis.WeatherIcons.render('33_gefrierender_regen'),/wx-ice-warning/);
 assert.match(globalThis.WeatherIcons.render('35_gewitterregen','Gewitter','',0,3),/wx-storm-warning/);
 assert.doesNotMatch(globalThis.WeatherIcons.render('35_gewitterregen','Gewitter','',0,2),/wx-storm-warning/);
 console.log('PASS all 69 existing artwork recipes; 18 rate/phase cross-product cases across frame, summary and observed display; frost/melting layer, actual phase, tie and temporal transition, thunder and warning decoration.');
}

// Live regression 26 Dec (Athens/Reykjavík): the night artwork merges two
// cloud grades but the daily artwork must recover the actual existing class.
{
 for(const [key,condition,expected] of [
  ['07_klare_nacht','Klar','01_sonnig'],['08_nachts_leicht_bewoelkt','Heiter','02_heiter'],
  ['09_nachts_wolkig','Leicht bewölkt','03_leicht_bewoelkt'],['09_nachts_wolkig','Wolkig','04_wolkig'],
  ['10_nachts_bedeckt','Stark bewölkt','05_stark_bewoelkt'],['10_nachts_bedeckt','Bedeckt','06_bedeckt']
 ]){
  const weather={icon:key,condition},day={start:0,rain:0,periods:[{start:0,end:24,weather,rain:0}]};
  const actual=ap.dailySummaryWeather(day,-1);assert.equal(actual.icon,expected);assert.equal(actual.condition,condition==='Klar'?'Sonnig':condition);
 }
 const fog=values=>ap.frameWeather(makeRow({rainTotal:0,...values},0).frame,true);
 assert.equal(fog({temp2:4,dew:3.5,rh2:97,cloud:99,lowcloud:90}).condition,'Hochnebel');
 assert.equal(fog({temp2:4,dew:3.5,rh2:97,cloud:99}).condition,'Bedeckt');
 assert.equal(fog({temp2:4,dew:3.5,rh2:97,cloud:20,visibility:3}).condition,'Dunst');
 assert.equal(fog({temp2:-2,dew:-2.2,rh2:99,cloud:99,visibility:.5}).condition,'Gefrierender Nebel');
 console.log('PASS exact night-to-day cloud category mapping; evidenced fog/dunst, humidity-only fallback to sky');
}

// The daily snow amount may promote a meaningful assessed snow-containing
// phase, but cannot turn simultaneous sleet into a sequential phase switch.
{
 const H=3600000, rain={phase:'rain',icon:'13_regen_3',condition:'Mäßiger Regen',intensity:2};
 const sleet={phase:'mixed',icon:'28_schneeregen_1',condition:'Leichter Schneeregen',intensity:1};
 const snow={phase:'snow',icon:'21_schnee_2',condition:'Leichter Schneefall',intensity:1};
 const build=(phase,water=1.5,bounds=[1,1.3])=>({start:0,rain:30+water,newSnowBounds:bounds,periods:[rain,phase,rain,rain].map((weather,i)=>({weather,start:i*6*H,end:(i+1)*6*H,rain:i===1?water:10}))});
 const actual=ap.dailySummaryWeather(build(sleet),-1);
 assert.equal(actual.phase,'mixed');assert.equal(ap.summaryPhase(actual),'mixed');
 assert.equal(actual.condition,'Leichter Schneeregen');assert.equal(actual.icon,'28_schneeregen_1');assert.equal(actual.intensity,1);
 const drySnow=ap.dailySummaryWeather(build(sleet,1.5,[.9,1.3]),-1);assert.equal(drySnow.phase,'rain');
 const switchWeather=ap.dailySummaryWeather(build(snow),-1);assert.equal(switchWeather.phase,'mixed_interval');assert.equal(switchWeather.condition,'Regen und Schnee');assert.equal(switchWeather.icon,'29_schneeregen_2');
 const unknown=ap.dailySummaryWeather(build({icon:'69_niederschlag_unbestimmt',condition:'Niederschlag · Art nicht sicher bestimmbar',phaseUnavailable:true}),-1);assert.equal(unknown.phase,'rain');
 console.log('PASS daily snow quantity never independently changes phase, text, artwork or intensity; separate sleet/temporal-switch/unknown evidence');
}

// Original IFS-Short Fischen: explicit model endpoint ptype=12 with positive
// 2m temperature but negative surface temperature and 0.2 mm within 6h.
// A clipped interval is not a measured duration. Keep the existing hazard
// symbol, retain the native model time and grade of certainty in details.
{
 const fixture=JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(require('node:path').join(__dirname,'fixtures/weather-symbol-points-20261226.json.gz'))));
 const d=fixture.models['generated-native-ifs-short'],p=d.points.Fischen,run=Date.parse(d.run),h=84;
 assert.equal(d.ref,'5d3f0b0c907c41c8750ecaea7be87e34a4537775');assert.equal(p.sha256,'bb1237800dcf4662c37b5b9808bdc01e84357e9649b74ef3adfca0f4b69a8db2');
 const amount=p.vals[h].rainTotal-p.vals[h-6].rainTotal;assert.ok(Math.abs(amount-.2)<1e-8);assert.equal(p.vals[h].ptype,12);assert.ok(p.vals[h].temp2>0&&p.vals[h].tground<0);
 const frame={d:{model:d.model,run:d.run,hours:d.hours,rows:p.vals,scales:d.scales},hour:h,time:run+h*3600000,point:p.point};
 const x=ap.forecastIcon([{frame,amount:amount*5/6,hours:5,estimated:true,family:'ECMWF'}],amount*5/6,6,75);
 assert.equal(x.phase,'freezing_drizzle');assert.match(x.source,/ptype 12 am Modellzeitpunkt/);assert.match(x.source,/2026-12-29T18:00:00.000Z/);assert.match(x.source,/Zeitliche Zuordnung im Modellintervall geschätzt/);
 assert.equal(globalThis.WeatherIcons.registeredAsset(x),'freezingdrizzle');console.log('PASS actual IFS-Short freezing-drizzle endpoint at Fischen: positive air temperature, subzero skin, no snow water, clipped interval provenance');
}
