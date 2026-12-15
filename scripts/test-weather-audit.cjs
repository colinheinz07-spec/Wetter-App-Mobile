'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/app.js','utf8');
const chunk=(a,b)=>{const start=source.indexOf(a),end=source.indexOf(b,start);assert.ok(start>=0&&end>start,a);return source.slice(start,end);};
const hour=3600000,now=Date.parse('2026-11-24T20:40:00Z');
class Clock extends Date {constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}

// The home wind preview displays maximum gusts; the full-size mean-wind
// map retains its own analysis and never substitutes mean wind for gusts.
{
 const field={time:now-30*60000,kind:'analysis',source:'RUC +0 h',stale:false},gustField={...field,parameter:'gust'};
 const requested=[],labels={},onscreen={visible:true};
 const context=vm.createContext({Date:Clock,Math,Number,Map,Set,HOUR_MS:hour,
  WeatherObservation:{mapField:id=>['wind','temp2'].includes(id)?field:null,mapValue:()=>12,sampleField:f=>f.parameter==='gust'?58:12},gustField,
  currentLiveImage:()=>null,realLiveTime:()=>new Clock(),radarBaseTime:()=>now-5*60000,
  nowcastLayers:new Set(['radar','types','snowfall']),imageLayers:new Set(),solarLayers:new Set(),
  liveHourlyMode:()=>true,realStationOverlay:()=>false,validStationRows:()=>[],
  currentGridFrame:()=>null,chooseLocationModel:()=>null,
  frameVal:(_f,id)=>({temp2:4,wind:12,gust:58,winddir:240})[id]??NaN,
  modelRuns:()=>[],mapModelRuns:()=>[],fetchNativeMapModel:()=>{},
  homeMapLayers:[['radar'],['temperature'],['wind']],previewBounds:()=>({}),
  renderOwnHomeRadar:()=>{},drawLiveBase:()=>{},drawHomeMapOutline:()=>{},
  drawObservedField:(_ctx,_bounds,id)=>{requested.push(id);return true;},
  displayValue:String,localTime:()=> '20:00',
  homeMapsVisible:panel=>panel===onscreen&&panel.visible,onscreen,
  el:id=>labels[id]||(labels[id]={closest:()=>onscreen,getContext:()=>({}),textContent:''})
 });
 vm.runInContext(`let liveLayer='wind',liveTempDay=0,liveTempHour=20,liveMinute=0,mapRegion='Deutschland',mapCenter=null;const forecastPriority=['ICON-D2'],coreForecastModels=forecastPriority;`+
  chunk('const liveAreaIds=','// One geographically fixed radar frame')+
  chunk('function renderRealHomeMaps(','// Geographic borders:'),context);
 const get=s=>vm.runInContext(s,context);
 assert.equal(get('liveAreaIds.wind'),'wind');assert.equal(get('liveAreaIds.gust'),'gust');
 assert.equal(get('realLiveInfo().observedGrid.kind'),'analysis');
 assert.equal(get('realLiveInfo().available'),true);
 assert.equal(get("realLiveSample(8,50,Date.now(),{d:{}}).wind"),12);
 assert.equal(get("realLiveSample(8,50,Date.now(),{d:{}}).gust"),58);
 get("liveLayer='gust';nativeAreaFrame=()=>({d:{model:'ICON-D2',frames:{0:{gust:true}}},hour:0,time:Date.now()});");
 assert.equal(get('realLiveInfo().kind'),'Modellprognose');
 assert.equal(get('realLiveInfo().observedGrid'),undefined);
 get("WeatherObservation.mapField=id=>id==='gust'?gustField:['wind','temp2'].includes(id)?"+"({time:Date.now(),kind:'analysis',source:'RUC +0 h'}):null");
 assert.equal(get('realLiveInfo().observedGrid.parameter'),'gust');
 get('renderRealHomeMaps([8,50])');
 assert.deepEqual(requested,['temp2','gust']);
 assert.match(labels['home-value-wind'].textContent,/58 km\/h/);
 get('onscreen.visible=false;renderRealHomeMaps([8,50])');assert.deepEqual(requested,['temp2','gust']);
 console.log('PASS: home preview uses actual gusts, full-size wind map uses mean wind, and gust forecasts remain separate.');
}

// A failed radar request must not erase a valid cloud analysis. Its symbol
// describes the observed/analysed sky while precipitation remains unconfirmed.
{
 const context=vm.createContext({Number,Math,Date:Clock,liveAge:90*60000,
  WeatherObservation:{fogAt:()=>null},observationHeight:()=>400,
  isNightAt:()=>true,localTime:()=> '20:30',now
 });
 vm.runInContext(chunk('function cloudWeather(','function modelSnowFraction(')+chunk('function currentFogWeather(','function liveEscape('),context);
 context.live={cloud:{value:99,kind:'observation',time:now-20*60000,source:'SYNOP'}};
 const get=s=>vm.runInContext(s,context);
 assert.equal(get('livePhaseWeather(null,null,null,[8,50],now,live).icon'),'10_nachts_bedeckt');
 assert.match(get('livePhaseWeather(null,null,null,[8,50],now,live).condition'),/Niederschlag nicht bestätigt/);
 assert.equal(get('livePhaseWeather(null,null,null,[8,50],now,{cloud:{...live.cloud,kind:"model"}}).icon'),null);
 assert.equal(get('livePhaseWeather(null,null,null,[8,50],now,{cloud:{...live.cloud,time:now-2*3600000}}).icon'),null);
 assert.equal(get('livePhaseWeather(null,null,null,[8,50],now,{cloud:{...live.cloud,time:now+60000}}).icon'),null);
 console.log('PASS: valid cloud symbols survive a radar outage; future, stale and forecast clouds are excluded.');
}

// Current wind/dewpoint/cloud updates must refresh the same hour as the hero,
// even when the temperature itself has not changed.
{
 const line=source.match(/^const currentHourSignature=.*$/m)?.[0];assert.ok(line);
 const signature=vm.runInNewContext(line+'\ncurrentHourSignature');
 const sample={start:now,temperature:{value:2,kind:'analysis',time:now,source:'RUC'},weather:{icon:'06_bedeckt',condition:'Bedeckt',source:'RUC'},rate:0,live:{wind:{value:5,kind:'analysis',time:now,source:'RUC'}}};
 assert.notEqual(signature(sample),signature({...sample,live:{wind:{...sample.live.wind,value:18}}}));
 assert.equal(signature(sample),signature({...sample,live:{wind:{...sample.live.wind}}}));
 console.log('PASS: current-hour refresh tracks wind and other live fields as well as temperature.');
}

// Real hourly ICON point tiles may omit WW while publishing snowfall water
// equivalents. The icon must agree with those amounts without using snow cover
// or a cold 2-m temperature as a substitute for precipitation phase.
{
 const read=(f,id)=>{
  if(!f?.d)return NaN;
  const values=f.d.rows[f.hour]||{};
  if(id==='rainrate'){const previous=f.d.hours.filter(h=>h<f.hour).at(-1);return previous==null?NaN:(values.rainTotal-f.d.rows[previous].rainTotal)/(f.hour-previous);}
  return values[id]??NaN;
 };
 const context=vm.createContext({Number,Math,Date:Clock,frameVal:read,fogCondition:()=>null,isNightAt:()=>false,localTime:()=> '12'});
 vm.runInContext(chunk('function cloudWeather(','const HOUR_MS='),context);
 const get=s=>vm.runInContext(s,context);
 context.model={model:'ICON-D2',run:'2026-11-24T18:00:00Z',hours:[0,1,2],rows:{
  0:{rainTotal:10,snowGspTotal:4,snowConTotal:0},
  1:{rainTotal:11,snowGspTotal:5,snowConTotal:0,temp2:-1,cloud:100},
  2:{rainTotal:12,snowGspTotal:5.2,snowConTotal:0,temp2:1,cloud:100}
 }};
 get('const f={d:model,hour:1,time:Date.now(),point:[10,48]}');
 assert.equal(get('modelSnowFraction(f)'),1);
 assert.equal(get('frameWeather(f).condition'),'Schneefall');
 assert.match(get('forecastIcon([{frame:f,amount:1,hours:1}],1,1,100).icon'),/schnee/);
 assert.match(get('frameWeather({...f,hour:2}).icon'),/schneeregen/);
 get('model.rows[1].ww=61');
 assert.equal(get('frameWeather(f).condition'),'Leichter Regen','explicit model WW retains priority');
 get('delete model.rows[1].ww;model.rows[1].snowGspTotal=NaN;model.rows[1].snowdepth=80;model.rows[1].temp2=-8');
 assert.ok(Number.isNaN(get('modelSnowFraction(f)')));
 assert.match(get('frameWeather(f).condition'),/Art nicht bestimmt/);
 get('model.rows[1].rainTotal=9;model.rows[1].snowGspTotal=5');
 assert.ok(Number.isNaN(get('modelSnowFraction(f)')),'a reset/crossed accumulation is not fresh snow');
 get('model.rows[1].rainTotal=10.05;model.rows[1].snowGspTotal=4.05');
 assert.match(get('forecastIcon(Array.from({length:6},()=>({frame:f,amount:.05,hours:1})),.3,6,100).icon'),/schnee/,'weak hourly snow still contributes to the six-hour icon');
 assert.ok(Number.isNaN(get('modelSnowFraction({...f,interpolated:true})')));
 console.log('PASS: snowfall amounts drive missing-WW icons; explicit phases, missing data and accumulation resets remain distinct.');
}

// Do not round past a missing comparison lead, and label the run actually used.
{
 const comparisonNow=Date.parse('2026-12-03T05:10:00Z'), target=Date.parse('2026-12-04T06:00:00Z');
 const recent={run:'2026-12-03T03:00:00Z',hours:[0,28,30],data:{28:200,30:200}};
 const old={run:'2026-12-01T18:00:00Z',hours:[0,60],data:{60:7},pointNative:true};
 const future={run:'2026-12-03T06:00:00Z',hours:[0,24],data:{24:999}};
 const absent={run:'2026-12-03T00:00:00Z',hours:[0,30],data:{}};
 const runs=[future,recent,absent,old];
 const ctx=vm.createContext({modelProvider:()=>'NOAA',locationRuns:()=>runs,forecastPriority:['GFS'],modelAgeLimit:()=>24,
  localTime:(t,opts)=>new Date(t).toISOString(),temperatureText:v=>Number.isFinite(v)?String(v):'—',localFormat:v=>Number.isFinite(v)?String(v):'—',
  realModelRequests:new Map(),frameVal:(f,id)=>id==='temp2'?f.d.data[f.hour]??NaN:NaN});
 const api=vm.runInContext(chunk('function comparisonFrame(','function isNightAt(')+'\n({comparisonFrame,modelComparison})',ctx);
 assert.equal(api.comparisonFrame('GFS',[8,51],target,comparisonNow)?.d,old);
 assert.equal(api.comparisonFrame('GFS',[8,51],target+2*hour,comparisonNow),null);
 const html=api.modelComparison([8,51],comparisonNow);
 assert.match(html,/Lauf 2026-12-01T18:00:00\.000Z · Ortskachel · \+60 h · Archiv/);
 assert.match(html,/<span>7<\/span><span>—<\/span><span>—<\/span>/);
 assert.doesNotMatch(html,/03T03:00|<span>200<|<span>999</);
 console.log('PASS: model comparison displays the actual run, lead and product; unavailable or future data are excluded.');
}

// Forecast aggregation is driven by actual phase metadata rather than glyph names.
{
 const phaseContext=vm.createContext({frameVal:(f,id)=>f?.values?.[id]??NaN,isNightAt:()=>false,localTime:()=>''});
 const a=source.indexOf('function cloudWeather('),b=source.indexOf('const HOUR_MS=',a);
 const phase=vm.runInContext(source.slice(a,b)+'\n({frameWeather,forecastIcon})',phaseContext);
 const f=values=>({d:{model:'IFS'},time:0,values});
 const summary=(values,amount=1)=>phase.forecastIcon([{frame:f(values),amount,hours:1}],amount,1,100,false);
 assert.equal(summary({ptype:8,rainrate:1}).condition,'Eiskörner');
 assert.equal(summary({ww:79,rainrate:1}).condition,'Eiskörner');
 assert.equal(summary({ww:87,rainrate:1}).condition,'Graupel oder kleiner Hagel');
 assert.equal(summary({ww:89,rainrate:1}).condition,'Hagelschauer');
 assert.equal(summary({ptype:7,rainrate:1}).condition,'Schneeregen');
 assert.equal(summary({ww:73,rainrate:1,temp2:3}).condition,'Schneefall');
 assert.equal(summary({ptype:3,rainrate:1}).condition,'Gefrierender Regen');
 assert.equal(summary({ptype:1,rainrate:1}).phase,'rain');
 assert.equal(summary({rainrate:1,temp2:-10}).condition,'Niederschlag · Art nicht bestimmt');
 assert.equal(summary({ptype:9,rainrate:1}).phase,'unknown','IFS does not diagnose graupel');
 assert.equal(phase.forecastIcon([{frame:f({ptype:1,rainrate:1}),amount:1,hours:1},{frame:f({ptype:5,rainrate:1}),amount:1,hours:1}],2,2,100,false).phase,'unknown','separate hourly types should not be called simultaneous sleet or pure snow');
}
