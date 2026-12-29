'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(fs.existsSync('assets/app.js')?'assets/app.js':'index.html','utf8'),chunk=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b));
const now=Date.parse('2026-11-22T10:45:00Z'),point=[7.84,50.55],other=[7.88,50.55];
const pack=(arr,width)=>{const b=Buffer.alloc(arr.length*width);arr.forEach((v,i)=>width===4?b.writeInt32LE(v,i*4):b.writeInt16LE(v,i*2));return b.toString('base64')};
const run='2026-11-22T10:00:00Z',generated='2026-11-22T10:40:00Z',fields=['temp2','dew','wind','winddir','rh2','slp','cloud','gust'];
const manifest={schema:1,product:'ruc-surface-analysis',model:'ICON-D2-RUC',gridMapping:'native-triangular-cells',coordScale:.00001,scale:.1,tileStep:1,missing:-32768,run,generated,tiles:['7_50'],fields,gust:{run,valid:run,intervalMinutes:0}};
const tile={schema:1,key:'7_50',run,generated,count:2,lon:pack([784000,788000],4),lat:pack([5055000,5055000],4),values:Object.fromEntries(fields.map(k=>[k,pack(k==='temp2'?[-12,39]:k==='wind'?[0,100]:k==='gust'?[192,327]:k==='slp'?[10130,10140]:[50,60],2)]))};
const frameVal=(f,id)=>f?.interpolated?frameVal(f.before,id)+(frameVal(f.after,id)-frameVal(f.before,id))*f.fraction:f?.values?.[id]??f?.d?.samples?.[f.hour]?.[id]??NaN;
const ctx=vm.createContext({now,point,other,manifest,tile,Map,Math,Number,Date,atob,console,
 HOUR_MS:3600000,forecastPriority:['ICON-D2'],locationRuns:()=>[],quickRuns:()=>[],modelAgeLimit:()=>12,
 pointKey:p=>p?.join(',')||'',localTime:v=>new Date(v).toISOString().slice(11,16),frameVal,frameHumidity:f=>frameVal(f,'rh2'),
 stationData:{stations:[{temp:99,lon:point[0],lat:point[1]}]},location:{},homeLocationPoint:()=>point,refreshLiveHero:()=>{},pointRead:()=>Promise.resolve(null)});
const ev=s=>vm.runInContext(s,ctx);
ev(source.match(/function packedCell\(packed,n\)\{[^\n]+/)[0]);
ev(chunk('const frameAt=','function forecastCandidates('));
ev(chunk('const liveAnalysisRoot=','let radarPhaseData='));
ev(chunk('function validCurrentCloud(','function currentCloudWeather('));
ev(`const m=validateLiveAnalysis(manifest,now),sample=decodeLiveTile(m,tile,point),sampleOther=decodeLiveTile(m,tile,other);
 liveAnalysisCache.set(pointKey(point),sample);liveAnalysisCache.set(pointKey(other),sampleOther);
 const frame={time:now-45*60000,d:{model:'ICON-D2'},values:{temp2:10,wind:12,gust:48}};`);
assert.ok(ev('m&&sample&&sampleOther'));
assert.ok(Math.abs(ev('liveSample("temp2",frame,point,now).value')+1.2)<1e-8);
assert.ok(Math.abs(ev('liveSample("temp2",frame,other,now).value')-3.9)<1e-8,'two different native source cells');
assert.equal(ev('liveSample("wind",frame,point,now).value'),0,'zero wind is valid');
assert.equal(ev('liveSample("gust",frame,point,now).kind'),'analysis');
assert.match(ev('liveSample("gust",frame,point,now).source'),/diagnostizierte Böe/);
assert.equal(ev('decodeLiveTile(m,tile,[7.4,50.55])'),null,'far cell must not replace the location');
assert.equal(ev('decodeLiveTile(m,{...tile,run:"wrong"},point)'),null,'mixed run forbidden');
assert.equal(ev('decodeLiveTile(m,{...tile,values:{...tile.values,temp2:"bad"}},point)'),null);
assert.equal(ev('validateLiveAnalysis({...manifest,run:new Date(now+60000).toISOString()},now)'),null,'future analysis rejected');
assert.equal(ev('validateLiveAnalysis({...manifest,gust:{run:manifest.run,valid:manifest.run,intervalMinutes:60}},now)'),null,'inconsistent gust interval');
assert.equal(ev('validateLiveAnalysis(manifest,now+46*60000)'),null,'stale analysis rejected');
assert.equal(ev('liveSample("temp2",frame,point,now+46*60000).kind'),'missing','stale fallback rejected as well');
assert.ok(ev('validateLiveAnalysis(manifest,now+46*60000,lastAnalysisAge)'),'historical packet can be shown separately');
assert.ok(ev('lastLocalAnalysis(point,now+46*60000).value') < 0,'last known actual analysis remains separate from current');
assert.equal(ev('lastLocalAnalysis(point,now+7*3600000)'),null);
ev('const slopeRows=Array.from({length:14},(_,i)=>({h:600+i*60,t:4-i*.36,d:1000+i*100})),fit=localTerrainFit(slopeRows)');
assert.ok(Math.abs(ev('fit.slope')+.006)<1e-8);
assert.ok(Math.abs(ev('adjustedLocalTemperature({terrainFit:fit,modelElevation:1100,values:{temp2:1}},800)')-2.8)<1e-8);
assert.ok(Number.isNaN(ev('adjustedLocalTemperature({terrainFit:fit,modelElevation:1100,values:{temp2:1}},200)')),'no extrapolation into unmapped terrain');
ctx.localStorage={getItem:()=>ev('JSON.stringify({key:pointKey(point),sample})')};
ev('liveAnalysisCache.delete(pointKey(point));restoreLocalAnalysis(point,now+46*60000)');
assert.ok(ev('lastLocalAnalysis(point,now+46*60000).value')<0,'last known local analysis survives reopening');
assert.equal(ev('liveSample("temp2",frame,point,now+46*60000).kind'),'missing','restored old data never becomes current');
ev('liveAnalysisCache.set(pointKey(point),sample)');delete ctx.localStorage;
assert.equal(ev('liveSample("temp2",{...frame,time:now+60000},[9,50],now).kind'),'missing','future forecast rejected');
assert.equal(ev('liveSample("temp2",frame,[9,50],now).kind'),'missing','no unrelated cached location, forecast or station');
assert.ok(Number.isNaN(ev('liveSample("temp2",frame,[9,50],now).value')));
assert.match(ev('liveSample("temp2",frame,[9,50],now).source'),/Keine frische Ortsanalyse/);

ctx.WeatherObservation={
 mapField:(id)=>['temp2','dew','rh2','wind','winddir'].includes(id)?{kind:'analysis',time:now-15*60000,stale:false,id}:null,
 sampleField:(field,p)=>p?.[0]===9?field.id==='temp2'?-1.5:field.id==='dew'?-1.7:field.id==='rh2'?97:field.id==='winddir'?140:8:NaN
};
assert.equal(ev('liveSample("temp2",frame,[9,50],now).value'),-1.5,'area analysis fills missing native tile when genuinely fresh');
assert.equal(ev('liveSample("wind",frame,[9,50],now).value'),8,'wind falls back to the matching area analysis');
assert.equal(ev('liveSample("gust",frame,[9,50],now).kind'),'missing','unavailable gust must not be invented');
assert.match(ev('liveSample("temp2",frame,[9,50],now).source'),/Flächenanalyse.*keine Messung/);
ctx.WeatherObservation.mapField=()=>({kind:'analysis',time:now-91*60000,stale:false,id:'temp2'});
assert.equal(ev('liveSample("temp2",frame,[9,50],now).kind'),'missing','91-minute-old area values cannot masquerade as live weather');
ctx.WeatherObservation.mapField=()=>({kind:'observation',time:now-1000,stale:false,id:'temp2'});
assert.equal(ev('liveSample("temp2",frame,[9,50],now).kind'),'missing','station interpolation is not a model +0h analysis');
delete ctx.WeatherObservation;

ev(`const evening=Date.parse('2026-11-22T16:56:00Z'),start=Date.parse('2026-11-22T16:00:00Z'),p=[9,50],
 d={model:'ICON-D2',run:new Date(start).toISOString(),generated:new Date(start+20*60000).toISOString(),hours:[0,1],samples:{0:{temp2:3,wind:5.8,gust:14,rh2:82.5,cloud:100,winddir:350},1:{temp2:2,wind:6.2,gust:11.5,rh2:84,cloud:50,winddir:10}}},
 prior={d,point:p,hour:0,time:start},weatherNow=liveLocalWeather(prior,p,evening);`);
assert.equal(ev('weatherNow.temp2.kind'),'missing','ordinary forecast is not a live temperature');
assert.equal(ev('weatherNow.wind.kind'),'missing','no forecast in live wind');
assert.equal(ev('weatherNow.gust.kind'),'missing','forecast gust is not a live measurement');
assert.equal(ev('liveSample("temp2",prior,p,start).kind'),'missing','an unverified initial raster is not accepted');
ev(`const initial={...d,pointNative:true,pointLocation:p},initialFrame={...prior,d:initial},future={...initialFrame,hour:1,time:start+3600000};`);
assert.equal(ev('liveSample("temp2",initialFrame,p,evening).value'),3);
assert.equal(ev('liveSample("temp2",initialFrame,p,evening).kind'),'analysis');
assert.match(ev('liveSample("temp2",initialFrame,p,evening).source'),/Anfangszustand \(\+0 h\)/);
assert.equal(ev('liveSample("temp2",initialFrame,p,evening).time'),Date.parse('2026-11-22T16:00:00Z'));
assert.equal(ev('liveSample("gust",initialFrame,p,evening).kind'),'missing','unvalidated gust from forecast packet rejected');
assert.equal(ev('liveSample("temp2",future,p,evening).kind'),'missing','positive lead never passes as analysis');
assert.equal(ev('liveSample("temp2",initialFrame,p,evening+3600000).kind'),'missing','stale initialization rejected');
assert.equal(ev('liveSample("temp2",initialFrame,[9.1,50],evening).kind'),'missing','another location cannot be substituted');
assert.equal(ev('liveSample("temp2",{...initialFrame,d:{...initial,generated:new Date(evening+120000).toISOString()}},p,evening).kind'),'missing','future generation rejected');
ctx.locationRuns=(model)=>model==='ICON-D2'?[ev('initial')]:[];
assert.equal(ev('liveLocalWeather(future,p,evening).temp2.value'),3,'explicit +0h value can fill from verified local packet, never +1h value');
assert.equal(ev('liveLocalWeather(future,p,evening).temp2.kind'),'analysis');
ev('sample.gust={run:"2026-11-22T09:00:00Z",valid:m.run,intervalMinutes:60}');
assert.equal(ev('liveSample("gust",frame,point,now).kind'),'interval');
assert.match(ev('liveSample("gust",frame,point,now).source'),/letzte Stunde/);
ev(`const gus=sample.gust,wind=sample.values.wind,beforeGust=sample.values.gust;
 sample.gust=m.gust;sample.values.wind=3.6;sample.values.gust=0;`);
assert.equal(ev('liveLocalWeather(frame,point,now).gust.kind'),'missing','do not show known +0 placeholder beside positive model wind');
assert.equal(ev('liveLocalWeather(frame,point,now).wind.value'),3.6,'valid wind stays unchanged');
assert.equal(ev('lastLocalAnalysis(point,now+46*60000,"gust")'),null,'no stale placeholder fallback');
ev('sample.values.wind=0');
assert.equal(ev('liveLocalWeather(frame,point,now).gust.value'),0,'genuine calm remains representable');
ev('sample.gust=gus;sample.values.wind=wind;sample.values.gust=beforeGust');
const floatPack=arr=>{const b=Buffer.alloc(arr.length*4);arr.forEach((v,i)=>b.writeFloatLE(v,4*i));return b.toString('base64')};
ctx.contextMeta={edition:1,kind:'model-analysis',unit:'m',leadMinutes:0,encoding:'float32-le',missing:-1,
 tilePrefix:'context-',gridUuid:'c6b12daa91ad64045b26c1b6452a2a20',fields:['ceiling','visibility'],verticalReference:{ceiling:'mean-sea-level',visibility:'surface'}};
ctx.contextTile={schema:1,run,generated,key:tile.key,count:tile.count,gridUuid:ctx.contextMeta.gridUuid,
 modelContext:{ceiling:floatPack([828.5,-1]),visibility:floatPack([57,1500.25])}};
ev(`const contextualAnalysis=validateLiveAnalysis({...manifest,modelContext:contextMeta},now);
 const hereWithContext=decodeLiveTile(contextualAnalysis,tile,point);
 const otherWithContext=decodeLiveTile(contextualAnalysis,tile,other);
 const originHere=liveContextOrigins.get(hereWithContext),originOther=liveContextOrigins.get(otherWithContext);`);
assert.equal(ev('decodeLiveContext(originHere,contextTile).visibility'),57);
assert.equal(ev('decodeLiveContext(originHere,contextTile).ceiling'),828.5);
assert.equal(ev('liveCeilingAboveModelGround(decodeLiveContext(originHere,contextTile).ceiling,815)'),13.5);
assert.equal(ev('liveCeilingAboveModelGround(828.5,828.5)'),0,'zero distance is meaningful');
assert.equal(ev('liveCeilingAboveModelGround(828.5,840)'),null,'MSL ceiling below terrain is not silently clamped');
assert.equal(ev('liveCeilingAboveModelGround(828.5,null)'),null,'missing terrain is not sea level');
assert.equal(ev('liveCeilingAboveModelGround(undefined,815)'),null);

assert.equal(ev('decodeLiveContext(originOther,contextTile).visibility'),1500.25,'offset crosses Base64 quantum but remains aligned');
assert.equal(ev('decodeLiveContext(originOther,contextTile).ceiling'),undefined,'-1 is missing, never a zero ceiling');
assert.equal(ev('decodeLiveContext(originHere,{...contextTile,gridUuid:"wrong"})'),null);
assert.equal(ev('decodeLiveContext(originHere,{...contextTile,generated:"different"})'),null);
assert.equal(ev('decodeLiveContext(originHere,{...contextTile,key:"8_50"})'),null);
assert.equal(ev('decodeLiveContext(originHere,{...contextTile,modelContext:{visibility:"e==="}})'),null);
assert.equal(ev('validLiveContextMeta({...contextMeta,leadMinutes:15})'),null,'no forecast context');
assert.equal(ev('validLiveContextMeta({...contextMeta,verticalReference:{ceiling:"above-ground",visibility:"surface"}})'),null);
assert.equal(ev('liveContextOrigins.get(sample)'),undefined,'old manifest keeps its ordinary analysis with no context');
assert.equal(ev('activeLiveContextSample(point,now)'),null,'an unadvertised or restored core sample cannot request context');

console.log('PASS: native point analysis, local +0h analysis fallback, strict exclusion of forecast values, missing/future/stale rejection, no station substitution and independent gust intervals.');

// Read-only production replay: Balderschwang [10.1038,47.4658], from basemap.js.
// Data branch generated-points-icon-d2 ref 49aac8087959a953fec086450cf4d4a34a12cca6,
// tile 13-2 cell 243 (10.10,47.46), manifest sha256 2aa0ad73c2e9e0c7cf644fdcc06a8a9676235872cab79c9324a02a40ae344c8c,
// tile sha256 767da9c81be5222638d7be52be4e123dbadb344977c9bbf2c01975ef34575af5.
// DWD VMAX_10M native +4 GRIB2 section 4 template 4.8: maximum (2), 60 min,
// start 06:00 UTC, end 07:00 UTC; sha256 aa1280aaa08e4ce2d723a3e0081ebfc9fff6acad4fd8f3457b54e1147c6898b1.
const replayPoint=[10.1038,47.4658],replayTime=Date.parse('2026-12-29T06:33:00Z'),replayRun={model:'ICON-D2',run:'2026-12-29T03:00:00+00:00',generated:'2026-12-29T04:44:39.666158+00:00',pointNative:true,pointLocation:replayPoint,hours:[0,1,2,3,4,5],sourceGrid:{type:'unstructured_grid',mapping:'nearest-cell-center'},samples:[{wind:20.2,winddir:259.8,gust:0},{wind:17.7,winddir:261.2,gust:41.5},{wind:15.5,winddir:265,gust:38.4},{wind:12.6,winddir:260.4,gust:34.9},{wind:12.7,winddir:268.1,gust:28.7},{wind:13.2,winddir:268.2,gust:32.3}]};
const missingWind={wind:{kind:'missing',value:NaN},gust:{kind:'missing',value:NaN},winddir:{kind:'missing',value:NaN}};
let replayRuns=[replayRun];
ctx.locationRuns=(model,p)=>replayRuns.filter(d=>d.model===model);ctx.quickRuns=()=>[];
ctx.iconMappedGrid=d=>d.sourceGrid?.mapping==='nearest-cell-center';ctx.iconMappedLabel='Modellgitter';ctx.localIntervalLabel=(a,b)=>new Date(a).toISOString().slice(11,16)+'–'+new Date(b).toISOString().slice(11,16);
Object.assign(ctx,{replayPoint,replayTime,replayRun,missingWind,hourlyField:()=>99});
ev(chunk('function currentWindForecastSamples(','function liveMetricsHTML('));ev(chunk('function readHourWeatherField(','// Only use an explicit value'));
const replay=ev('currentWindForecastSamples(missingWind,replayPoint,replayTime)');
assert.equal(replay.wind.value,12.6);assert.equal(replay.winddir.value,260.4);assert.equal(replay.gust.value,28.7);assert.equal(replay.gust.intervalStart,Date.parse('2026-12-29T06:00Z'));assert.equal(replay.gust.intervalEnd,Date.parse('2026-12-29T07:00Z'));assert.match(replay.wind.source,/Vorhersage.*keine Messung/);assert.match(replay.gust.source,/Böenmaximum Modellprognose.*keine gemessene Stundenböe/);
assert.ok(Number.isNaN(missingWind.wind.value),'display fallback never modifies live analysis');
assert.equal(ev('readHourWeatherField({currentHour:true,currentSamples:missingWind,currentWindForecast:currentWindForecastSamples(missingWind,replayPoint,replayTime)},"gust")'),28.7);
assert.equal(ev('readHourWeatherField({currentHour:false,currentWindForecast:currentWindForecastSamples(missingWind,replayPoint,replayTime)},"gust")'),99,'historical and future paths are unchanged');
assert.equal(ev('Object.keys(currentWindForecastSamples({wind:{kind:"observation",value:0},gust:{kind:"analysis",value:20},winddir:{kind:"observation",value:315}},replayPoint,replayTime)).length'),0,'fresh true zero wind and independent observation/analysis prevail');
assert.equal(ev('Object.keys(currentWindForecastSamples(missingWind,[7.8,50.5],replayTime)).length'),0,'wrong point rejected');
replayRuns=[{...replayRun,generated:'2026-12-29T07:00Z'}];assert.equal(ev('Object.keys(currentWindForecastSamples(missingWind,replayPoint,replayTime)).length'),0,'future publication rejected');
replayRuns=[{...replayRun,hours:[0,1,2,3]}];assert.equal(ev('currentWindForecastSamples(missingWind,replayPoint,replayTime).gust'),undefined,'previous interval is not a forecast of the running interval');
replayRuns=[{...replayRun,samples:replayRun.samples.map((s,i)=>i===4?{...s,gust:0}:s)}];assert.equal(ev('currentWindForecastSamples(missingWind,replayPoint,replayTime).gust'),undefined,'invalid zero placeholder below measured-model wind is not gust evidence');
replayRuns=[{...replayRun,hours:[0,3,6]}];assert.equal(ev('Object.keys(currentWindForecastSamples(missingWind,replayPoint,replayTime)).length'),0,'three-hour data cannot masquerade as an hourly forecast');
console.log('PASS: actual 29 Dec Balderschwang native ICON-D2 point fields, running-hour VMAX period, forecast labeling, fresh observed zero precedence, no historical replacement or fake gust interval.');
// Exercise actual renderers with stale-data control (presentation-only).
const renderCtx=vm.createContext({live:missingWind,forecast:replay,point:replayPoint,now:replayTime,ui:()=>'',liveKind:s=>s.kind,displayValue:(v)=>Number.isFinite(v)?String(Math.round(v)):'—',liveEscape:String,localTime:v=>new Date(v).toISOString().slice(11,16),lastLocalAnalysis:(p,n,id)=>({wind:{value:17,time:Date.parse('2026-12-29T05:00Z')},gust:{value:38,time:Date.parse('2026-12-29T05:00Z')}}[id]||null)});
vm.runInContext(chunk('function liveSourceDetails(','// Display-only fallback'),renderCtx);
assert.match(vm.runInContext('liveMetricHTML("wind","Wind",forecast.wind,"km/h",point,now,"wind","observation")',renderCtx),/13 .*km\/h.*Prognose · Stundenbeginn/);
assert.match(vm.runInContext('liveMetricHTML("wind","Böen",forecast.gust,"km/h",point,now,"gust","observation")',renderCtx),/29 .*km\/h.*Prognose · Stunde/);
assert.match(vm.runInContext('liveMetricHTML("wind","Wind",live.wind,"km/h",point,now,"wind","observation")',renderCtx),/17 .*km\/h.*Veraltet/);
assert.match(vm.runInContext('liveSourceDetails(live,point,now,{source:"Test"},null,forecast)',renderCtx),/Vorhersage.*keine Messung.*Letzter Wert.*05:00.*nicht aktuell.*17 km\/h/);
assert.equal(ev('hourWindForecastLabel({currentHour:true,currentWindForecast:currentWindForecastSamples(missingWind,replayPoint,replayTime)},"gust")'),''); // negative control: 3h source remains unsuitable
console.log('PASS explicit forecast and stale presentation separation.');
