'use strict';
// No external dependencies; changes to the forecast engine must still parse.
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const source=fs.readFileSync('assets/app.js','utf8');
const baseCss=fs.readFileSync('assets/base.css','utf8');
const css=fs.readFileSync('assets/mobile-design.css','utf8');
const files=['index.html','assets/app.js','assets/observations.js','assets/base.css','assets/basemap.js','assets/geography.js','assets/hazards.js','assets/mobile-design.css','assets/weather-icons.js'];
const size=files.reduce((n,f)=>n+fs.statSync(f).size,0);
assert.ok(size<4*1024*1024,'SPCK files grew beyond 4 MiB: '+size);
assert.ok(!fs.existsSync('data'),'Large data/ directory must not be included in mobile project');
for(const f of ['assets/basemap.js','assets/geography.js','assets/hazards.js','assets/observations.js']){
 new vm.Script(fs.readFileSync(f,'utf8'),{filename:f});
}
const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].filter(match=>match[1].trim().length>0);
assert.equal(scripts.length,0,'The weather runtime should be in assets/app.js, not repeated inline');
new vm.Script(source,{filename:'assets/app.js'});
const links=[...html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="(assets\/[^"]+)"/g)].map(x=>x[1].replace(/[?].*$/,''));
for(const asset of links)assert.ok(fs.existsSync(asset),'Missing referenced asset: '+asset);
for(const label of ['page-weather','page-map','page-warnings','page-hazards','page-expert','page-settings','page-info','weather-left','weather-right','expert-data']){
 assert.ok(html.includes('id="'+label+'"'),'Lost UI section '+label);
}
for(const label of ['ICON-D2','ICON-EU','IFS','GFS','AIFS','rainTotal','radarNowcastData','modelComparison','rain6','rain24','s06','srh03','t850','t700','t500','lcl','lfc','el','PWAT']){
 assert.ok(source.includes(label),'Lost model, radar or forecast feature: '+label);
}
for(const label of ['Gefühlte Temperatur (Näherung)','Taupunktdifferenz','Nächste 6 Stunden','Nächste 24 Stunden','Wolkenobergrenze','Windstärke']){
 assert.ok(source.includes(label),'Missing verified supplementary value: '+label);
}
assert.ok(source.includes('dataRoot=')&&source.includes('colinheinz07-spec/Wetter-App/main/data/'),'Weather grids must stay remote');
assert.ok(!source.includes('groups.push(...realExpertGroups(point,now,f))'),'Expensive expert tiles should not be constructed twice on home');
assert.ok(css.includes('prefers-reduced-motion')&&css.includes('data-theme=light'),'Accessibility theme lost');
assert.ok(baseCss.includes('.nav')&&baseCss.includes('.hero'),'Legacy UI baseline lost');
assert.match(html,/data-home-jump="\.forecast">14 Tage<\/button>/,'Forecast shortcut must agree with the 14-day view');
const aboutCopy=source.split("about:['Über die App',")[1]?.split("</p>']")[0]||'';
assert.ok(aboutCopy.includes('14 Kalendertage einschließlich heute')&&aboutCopy.includes('nicht amtlich')&&aboutCopy.includes('keine Entwarnung'),'App info must explain the real forecast horizon and status of warnings');
assert.ok(html.includes('assets/mobile-design.css')&&html.includes('assets/base.css')&&html.includes('assets/app.js'),'CSS/JS resources not loaded');
const begin=source.indexOf('function modelComfort('),end=source.indexOf('const displayValue=',begin);
assert.ok(begin>0 && end>begin,'Expected meteorological comfort index helpers');
const {modelComfort,windBeaufort}=vm.runInNewContext(source.slice(begin,end)+'\n({modelComfort,windBeaufort})');
const chill=modelComfort(0,30,80);
assert.ok(chill.value < -5 && chill.value > -8,chill);
assert.ok(Number.isFinite(modelComfort(20,10,75).value),'Steadman estimate outside windchill/heat-index ranges');
assert.ok(Number.isNaN(modelComfort(20,NaN,75).value),'Missing wind must not be fabricated');
assert.equal(modelComfort(-1,1,99).value,-1,'Calm cold conditions should use air temperature as approximation');
assert.ok(modelComfort(32,10,70).value>32,'Hot humid air heat index expected');
assert.equal(windBeaufort(0),0);
assert.equal(windBeaufort(35),5);
assert.equal(windBeaufort(120),12);
// No accidental entire-model downloads on mobile startup, forecasts or map navigation.
assert.equal(source.split('fetchRealModel(').length-1,1,'Only the optional definition of full-grid loader may remain; never call it automatically');
for(const name of ['snowWater','snowDensity','extraPressureLevels=[1000,975,950,900,800,600,400,150,100]','for(const lev of [1000,975,950,925,900,850,800,700,600,500,400,300,250,200,150,100]']){
 assert.ok(source.includes(name),'Missing optional model field or pressure catalogue: '+name);
}
const solarStart=source.indexOf('function localSolarTimes('),solarEnd=source.indexOf('const realPoint=',solarStart);
assert.ok(solarStart>0&&solarEnd>solarStart,'Solar calculations missing');
const solarTimes=vm.runInNewContext(source.slice(source.indexOf('const dateFormats='),solarEnd)+source.slice(source.indexOf('const HOUR_MS='),source.indexOf('const frameAt='))+'\nlocalSolarTimes',{});
const summer=solarTimes([13.405,52.52],Date.parse('2026-06-21T12:00:00Z'));
assert.ok(summer&&summer.hours>16&&summer.hours<18,'Berlin summer daylight is out of range');
const fmtBerlin=d=>new Date(d).toLocaleTimeString('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'});
assert.ok(/^04:/.test(fmtBerlin(summer.rise)),'Wrong summer sunrise '+fmtBerlin(summer.rise));
assert.ok(/^21:/.test(fmtBerlin(summer.set)),'Wrong summer sunset '+fmtBerlin(summer.set));

// The same shape catalogue is shared across live, hourly and daily weather.
require('../assets/weather-icons.js');
const {render,keys}=globalThis.WeatherIcons;
assert.equal(keys.length,69,'Weather symbol catalogue must retain all variants');
assert.ok(html.indexOf('assets/weather-icons.js')<html.indexOf('assets/app.js'),'Load icon renderer before app');
const occurrences=(svg,cls)=>svg.split('class="'+cls+'"').length-1;
assert.equal(globalThis.WeatherIcons.assetKeys.length,56,'Approved package assets');
for(const key of keys){
 const svg=render(key);
 if(key==='69_niederschlag_unbestimmt'){assert.match(svg,/wx-precip-neutral/);assert.doesNotMatch(svg,/wx-drop|wx-flake|wx-bolt/);continue;}
 assert.ok(svg.startsWith('<svg class="weather-symbol"')&&svg.endsWith('</svg>')&&svg.includes('aria-label='),'Invalid weather glyph '+key);
 assert.match(svg,/viewBox="0 0 160 145"/);
 assert.doesNotMatch(svg,/<text[^>]*>\s*\?\s*<\/text>/);
}
for(let tier=1;tier<=5;tier++){
 const rain=render('14_regen_4','','',0,0,{phase:'rain',intensity:tier}),snow=render('23_schnee_4','','',0,0,{phase:'snow',intensity:tier});
 assert.equal(occurrences(rain,'wx-drop'),tier);assert.equal(occurrences(rain,'wx-flake'),0);
 assert.equal(occurrences(snow,'wx-flake'),tier);assert.equal(occurrences(snow,'wx-drop'),0);
 assert.match(rain,new RegExp('data-asset="rain_'+tier+'"'));assert.match(snow,new RegExp('data-asset="snow_'+tier+'"'));
}
const loneFlake=render('20_schnee_1');assert.equal(occurrences(loneFlake,'wx-flake'),1);for(const angle of [0,60,120])assert.match(loneFlake,new RegExp('rotate\\('+angle+'\\)'),'Six armed crystal retains three mirrored axes');
for(let tier=1;tier<=4;tier++){
 const mixed=render('30_schneeregen_3','','',0,0,{phase:'mixed',intensity:tier});
 assert.equal(occurrences(mixed,'wx-drop'),tier);assert.equal(occurrences(mixed,'wx-flake'),tier);
}
const freezingRain=render('33_gefrierender_regen');
assert.equal(occurrences(freezingRain,'wx-drop'),3);
assert.equal(occurrences(freezingRain,'wx-ice-warning'),1);
assert.equal(occurrences(freezingRain,'wx-ice-line'),0);
assert.match(freezingRain,/polygon points="13,0 26,22.51666 0,22.51666" fill="white" stroke="#d52229"/);
assert.match(freezingRain,/stroke="#151515"/);
assert.match(render('66_gefrierender_nebel'),/wx-ice-warning/);
assert.match(render('33_gefrierender_regen','','',0,0,{phase:'freezing_drizzle'}),/data-asset="freezingdrizzle"/);
for(const key of ['01_sonnig','14_regen_4','28_schneeregen_1','33_gefrierender_regen','36_starkes_gewitter']){
 assert.equal(occurrences(render(key),'wx-windsock'),0,key);
 for(let level=1;level<=5;level++){
  const svg=render(key,'','',level);
  assert.equal(occurrences(svg,'wx-windsock-flag'),1,key);
  assert.match(svg,new RegExp('class="wx-windsock-flag"[^>]+fill="'+(level===1?'#ffffff':'#d51f32')+'"'));
  assert.match(svg,new RegExp('data-wind-level="'+level+'"'));
 }
}
assert.equal(occurrences(render('67_schneegewitter_sturm','','',1),'wx-windsock-flag'),1,'No duplicated windsock');
assert.equal(occurrences(render('67_schneegewitter_sturm','','',0),'wx-windsock-flag'),0,'No windsock without concrete warning');
for(let level=0;level<=5;level++){
 const svg=render('36_starkes_gewitter','','',0,level);
 assert.equal(occurrences(svg,'wx-storm-warning'),level>=3?1:0);
 const ice=render('33_gefrierender_regen','','',2,level);
 assert.equal(occurrences(ice,'wx-ice-warning'),1);
 assert.equal(occurrences(ice,'wx-storm-warning'),0,'No duplicated triangle when ice and storm coincide');
 assert.equal(occurrences(ice,'wx-windsock-flag'),1);
 assert.equal(occurrences(ice,'wx-drop'),3);
}
const iconFn=source.slice(source.indexOf('function warningSymbolLevels('),source.indexOf('async function fetchStationData('));
const {summaryWeatherIcon:summary,warningSymbolLevels:levels,warningDetailItems:warningDetails}=require('node:vm').runInNewContext(iconFn+'\n({summaryWeatherIcon,warningSymbolLevels,warningDetailItems})',{weather:render,Math,Number});
const sky={icon:'01_sonnig',condition:'Sonnig',source:'Test'};
const combined=[{kind:'wind',state:'forecast',level:4,start:0,end:24,severityPhases:[{start:0,end:6,level:1},{start:6,end:12,level:2},{start:12,end:18,level:4},{start:18,end:24,level:1}]},{kind:'storm',state:'forecast',level:3,start:6,end:18,severityPhases:[{start:6,end:12,level:2},{start:12,end:18,level:3}]},{kind:'storm',state:'risk',level:5,start:0,end:24},{kind:'rain',state:'forecast',level:5,start:0,end:24}];
assert.deepEqual([0,6,12,18].map(start=>({...levels(combined,start,start+6)})),[{wind:1,storm:0},{wind:2,storm:2},{wind:4,storm:3},{wind:1,storm:0}]);
assert.deepEqual({...levels(combined,24,30)},{wind:0,storm:0});
assert.deepEqual({...levels(combined,12,12)},{wind:0,storm:0});
assert.equal(occurrences(summary(sky,180,levels([],0,6)),'wx-windsock-flag'),0,'Gust alone must not create warning symbol');
assert.match(summary(sky,NaN,levels(combined,0,6)),/data-wind-level="1"/);
assert.match(summary(sky,80,levels(combined,6,12)),/Böen 80 km\/h/);
assert.doesNotMatch(summary(sky,80,levels(combined,6,12)),/wx-storm-warning/);
assert.match(summary(sky,100,levels(combined,12,18)),/wx-storm-warning/);
assert.match(summary(null,80,{wind:2}),/wx-windsock-flag/);
assert.match(summary(null,NaN,{storm:3}),/wx-storm-warning/);
assert.equal(summary(null,NaN,{}),'');
assert.equal(JSON.stringify(warningDetails({wind:1,storm:3})),JSON.stringify([['Windwarnung','Level 1'],['Gewitterwarnung','Level 3']]));
assert.equal(freezingRain.split('fill="#4eaaf0"').length-1,3,'Freezing rain must retain blue raindrops');
assert.equal(occurrences(render('14_regen_4'),'wx-ice-warning'),0);
assert.ok(render('57_gewitter_schneeregen').includes('wx-bolt'));
assert.ok(render('67_schneegewitter_sturm').includes('wx-windsock'));
assert.ok(render('01_sonnig','<unsafe>').includes('&lt;unsafe&gt;'));
assert.equal(render('unknown'),'');
// Saturated precipitation colours must contrast with light and dark weather cards.
const palettes=[...css.matchAll(/(?::root,\.hero-weather|:root\[data-theme=light\])\{([^}]+)\}/g)].filter(m=>m[1].includes('--wx-cloud-1')).map(m=>Object.fromEntries([...m[1].matchAll(/(--wx-[\w-]+):([^;]+);/g)].map(n=>[n[1],n[2]])));
assert.equal(palettes.length,2);
const luminance=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
for(const [index,palette] of palettes.entries())for(const [name,color] of Object.entries(palette))if(/^--wx-(rain-\d|snow-\d|ice)$/.test(name)){
 for(const background of index?['#ffffff','#b5deef']:['#14283e','#223f59'])assert.ok(contrast(color,background)>=3,'Low symbol contrast '+name+' '+background);
 if(name.startsWith('--wx-snow-'))assert.ok(parseInt(color.slice(5,7),16)>parseInt(color.slice(1,3),16),'Snow crystals should use ice-blue tones');
}
console.log('PASS: full app JS, all 69 weather glyphs, light/dark CSS and contrast, core weather modules, metrics, size '+(size/1e6).toFixed(2)+' MB');
require('./test-forecast-period-details.cjs');
require('./test-unified-hourly.cjs');

const balanceStart=source.indexOf('function actualAmount('),balanceEnd=source.indexOf('\n',source.indexOf('function balancePanel(',balanceStart));
assert.ok(balanceStart>0&&balanceEnd>balanceStart);
const balanceRender=vm.runInNewContext(source.slice(balanceStart,balanceEnd)+'\n(balancePanel)',{
 temperatureText:v=>String(v),forecastAmountText:()=> '—',localTime:()=> '14:00'
});
const balanceWithValues=balanceRender({actualHi:{temperature:2.1,kind:'direct'},actualLo:{temperature:-1.59,kind:'estimate'}});
assert.match(balanceWithValues,/Höchster verfügbarer Ortswert<b>2\.1 °C · Stationsmessung/);
assert.match(balanceWithValues,/Tiefster verfügbarer Ortswert<b>-1\.59 °C · Lokale Schätzung/);
assert.match(balanceRender({}),/Tiefster verfügbarer Ortswert<b>Keine Daten/);
assert.doesNotMatch(html,/Wetterwerte weiterhin Demo/);
for(const model of ['icon-d2','icon-eu']) assert.ok(source.includes('https://opendata.dwd.de/weather/nwp/v1/m/'+model+'/'));
console.log('PASS: daily balance distinguishes measured and estimated extrema, missing data and actual source links');

require('./test-dynamic-weather-symbols.cjs');

require('./test-storm-symbol-evidence.cjs');
require('./test-symbol-sunshine-evidence.cjs');
