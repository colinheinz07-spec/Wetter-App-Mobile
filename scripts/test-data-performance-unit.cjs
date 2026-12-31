const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('assets/app.js','utf8'),chunk=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
const now=Date.parse('2026-11-19T18:30:00Z'),run='2026-11-19T12:00:00.000Z';
class TestDate extends Date{static now(){return now}}
{
 const solar=vm.createContext({Date:TestDate,Math,Number,atob});vm.runInContext(html.match(/^function packedCell.*$/m)[0]+'\n'+chunk('function validSolarPacket','function solarDetail'),solar);
 const grid={west:5.5,south:47,step:.02,nx:481,ny:411,missing:-32768,scale:.1},raw=Buffer.alloc(grid.nx*grid.ny*2);raw.writeInt16LE(415,0);raw.writeInt16LE(-32768,2);
 solar.packet={grid,time:new Date(now-60000).toISOString(),start:new Date(now-3660000).toISOString(),unit:'min',bounds:[5.49,46.99,15.11,55.21],png:'sample',values:raw.toString('base64')};
 assert.equal(vm.runInContext("validSolarPacket(packet,'sunshine')",solar),true);assert.equal(vm.runInContext('solarValue(packet,[5.5,47])',solar),41.5);assert.ok(Number.isNaN(vm.runInContext('solarValue(packet,[5.52,47])',solar)));assert.equal(vm.runInContext("validSolarPacket(packet,'sunshine',Date.now()+4*3600000)",solar),false);
 console.log('Sunshine observation: raster cell, missing value and timestamp validation: OK');
}
// The fast cloud path must preserve every byte, including valid clear sky,
 // missing cells, fractional opacity fallback, and vertical axis orientation.
{
 const paint=vm.runInNewContext(chunk('const observedCloudColors=','function drawObservedField')+'\npaintObservedCloud');
 const nx=53,ny=2;
 const values=Float32Array.from([...Array.from({length:101},(_,i)=>i),NaN,29.3,112,-4,Infinity]);
 const actual=new Uint8ClampedArray(nx*ny*4),expected=new Uint8ClampedArray(actual.length);
 paint(values,nx,ny,actual);
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  const v=values[(ny-1-y)*nx+x],n=(y*nx+x)*4;
  if(!Number.isFinite(v))expected.set([95,110,125,160],n);
  else if(v!==0)expected.set([242,246,250,Math.round(Math.pow(Math.min(100,v)/100,1.7)*145)],n);
 }
 assert.deepEqual(actual,expected);
 console.log('CTH observation raster: exact RGBA, orientation, opacity, and missing-cell parity: OK');
}
const ctx=vm.createContext({console,Date:TestDate,Map,Set,Math,Number,Int16Array,atob,URLSearchParams,AbortSignal,setTimeout:()=>0,clearTimeout:()=>{},navigator:{connection:{saveData:false}},document:{hidden:false}});
const ev=s=>vm.runInContext(s,ctx);
vm.runInContext(chunk('const realModelFiles=','async function fetchRealModel')+`
 let mapRegion='Deutschland',mapModel='ICON-D2',mapLayer='mlcape',mapSource='model',mapHour=7,activePage='map';
 let weatherForecastBridge=null; // normal model-map entry, not the live-to-model handoff
 const fields={mlcape:{id:'mlcape',interval:0},temp2:{id:'temp2',interval:0}};
 const el=()=>null;let redraws=0;const scheduleMap=()=>redraws++;
 const grid={west:8,south:48,step:1,nx:2,ny:2,scale:.1,missing:-32768};
 const hours=Array.from({length:49},(_,i)=>i),run='${run}';
 const fixture=(file,cape)=>({nativeMap:true,file,model:'ICON-D2',run,generated:run,hours,grid,scales:{temp2:.1,mlcape:1},frames:Object.fromEntries(hours.map(h=>[h,{temp2:true,...(cape?{mlcape:true}:{})}])),decoded:new Map()});
 const detailed=fixture('icon-d2-de',false),global=fixture('icon-d2',true);
 nativeMapModels.set('icon-d2-de',detailed);nativeMapModels.set('icon-d2',global);
 modelDataMode='real';
 let active=0,peak=0,reads=0;const requests=new Map(),finish=[];
 nativeMapRead=async(file,path,zip,generated)=>{active++;peak=Math.max(active,peak);reads++;requests.set(path,(requests.get(path)||0)+1);
  await new Promise(r=>finish.push(r));active--;const m=path.match(/(\\d+)-(\\w+)\\.json\\.gz/);
  return {schema:2,run,generated,hour:+m[1],field:m[2],values:'ZABkAGQAZAA='};
 };
`,ctx);

// A radar intensity pixel is not a precipitation classification. Verify that
// separately published, fresh HymecNG classes override even a rainy model.
{
 const sampleTime=now-5*60000,frame={d:{model:'ICON-D2'},time:sampleTime,values:{temp2:.1,rh2:99,cloud:99,ww:61}},radar={amount:.05,rate:.6,time:sampleTime};
 const read=(f,id)=>f?.values?.[id]??NaN;
 const live=vm.createContext({atob,frameVal:read,frameHumidity:f=>read(f,'rh2'),isNightAt:()=>false,fogCondition:()=>null,frameWeather:f=>f?{icon:'11_regen_1',condition:'Regen',source:'Modell'}:{icon:null,condition:'Wetterzustand nicht verfügbar',source:'Modell'},localTime:()=> '18:25',pointKey:p=>p.join(','),Date:TestDate,Math,Number,frame,radar,sampleTime,now});
 vm.runInContext(chunk('let radarPhaseData=','async function fetchRadarPhase')+chunk('function cloudWeather(','function frameWeather(')+chunk('function currentFogWeather(','function liveHeroWeatherHTML')+chunk('function phaseCodeFromModel(','function localRadarPhaseDetail'),live);
 const check=(code,name)=>assert.equal(vm.runInContext("livePhaseWeather(frame,radar,{code:"+code+",time:sampleTime},[8,50],now).condition",live),name);
 check(7,'Leichter Schneefall');check(6,'Leichter Schneeregen');check(5,'Gefrierender Regen');check(3,'Leichter Regen');
 assert.equal(vm.runInContext("livePhaseWeather(frame,radar,null,[8,50],now).condition",live),'Niederschlag · Art nicht sicher bestimmbar');
 assert.equal(vm.runInContext("livePhaseWeather(null,radar,null,[8,50],now).condition",live),'Niederschlag · Art nicht sicher bestimmbar');
 assert.equal(vm.runInContext("livePhaseWeather({...frame,time:now-2*3600000},radar,null,[8,50],now).condition",live),'Niederschlag · Art nicht sicher bestimmbar','old model rain cannot be live type');
 assert.equal(vm.runInContext("phaseCodeFromModel(61,1,.1,-.1,99,true)",live),3,'explicit model rain is not automatically converted to snow; measured radar keeps its independent phase');
 assert.equal(vm.runInContext("livePhaseWeather(frame,{amount:0,rate:0,time:sampleTime},{code:0,time:sampleTime},[8,50],now,{cloud:{kind:'observation',time:sampleTime,value:99}}).condition",live),'Bedeckt');
 assert.equal(vm.runInContext("cloudWeather(.4,true).icon",live),'07_klare_nacht');
 assert.equal(vm.runInContext("currentCloudWeather(frame,[8,50],now,{cloud:{kind:'analysis',time:sampleTime,value:.4}}).condition",live),'Sonnig');
 assert.equal(vm.runInContext("currentCloudWeather(frame,[8,50],now,{cloud:{kind:'observation',provenance:'station',time:sampleTime,value:.4}}).icon",live),'01_sonnig');
 assert.equal(vm.runInContext("cloudWeather(44,true).icon",live),'09_nachts_wolkig');
 const modelSky=vm.createContext({frameVal:read,fogCondition:()=>null,isNightAt:()=>true});
 vm.runInContext(chunk('function cloudWeather(','function dailyWeatherFrame('),modelSky);
 assert.equal(vm.runInContext("frameWeather({d:{model:'ICON-D2'},values:{cloud:.4,ww:3},time:0,point:[8,50]}).icon",modelSky),'07_klare_nacht','Dry categorical weather must not override the numeric cloud fraction');
 live.phasePacket={schema:1,product:'HymecNG',time:new Date(sampleTime).toISOString(),grid:{nx:2,ny:2,west:7,south:50,step:1,missing:255},classes:Buffer.from([0,7,6,255]).toString('base64')};
 assert.equal(vm.runInContext("const phaseGrid=decodeRadarPhase(phasePacket);radarPhaseAt(phaseGrid,[8,50],now).code",live),7);
 assert.equal(vm.runInContext("radarPhaseAt(phaseGrid,[8,51],now)",live),null);
 assert.equal(vm.runInContext("radarPhaseAt(phaseGrid,[8,50],now+21*60000)",live),null);
 live.stationPacket={weather:[{timestamp:new Date(now-30*60000).toISOString(),source_id:1,condition:'snow'}],sources:[{id:1,observation_type:'current',station_name:'Oberstdorf',lat:47.398578,lon:10.275988,height:806}]};
 const resolve=s=>vm.runInContext(s,live);
 assert.equal(resolve("const op=[10.2761,47.4084],obs=decodeObservedPhase(stationPacket,op,815,now);obs.code"),7);
 assert.equal(resolve("decodeObservedPhase(stationPacket,op,1400,now)"),null,'valley station cannot substitute for a mountain');
 assert.equal(resolve("decodeObservedPhase(stationPacket,[11,48],815,now)"),null,'distant station cannot define local precipitation');
 assert.equal(resolve("decodeObservedPhase({...stationPacket,sources:[{...stationPacket.sources[0],observation_type:'forecast'}]},op,815,now)"),null,'forecast is not ground observation');
 assert.equal(resolve("decodeObservedPhase(stationPacket,op,815,now+31*60000)"),null,'expired ground report');
 assert.equal(resolve("observedPhaseCache.set(pointKey(op),obs);livePhaseWeather(frame,radar,resolveLivePhase(op,radar,now),op,now).condition"),'Leichter Schneefall');
 assert.match(resolve("livePhaseWeather(frame,radar,resolveLivePhase(op,radar,now),op,now).source"),/Bodenbeobachtung Oberstdorf/);
 assert.equal(resolve("resolveLivePhase(op,{...radar,rate:0},now)"),null,'no wet radar, no station phase substitution');
 console.log('Live weather: analysed snow/mix/rain/freezing phase, conservative fallback, cloud cover, no-data and staleness: OK');
}

(async()=>{
 assert.equal(ev('realData().file'),'icon-d2');
 ev("mapLayer='temp2'");assert.equal(ev('realData().file'),'icon-d2-de');
 ev("mapLayer='mlcape';const p=fields.mlcape;const a=fetchNativeMapFields(global,p,7);const b=fetchNativeMapFields(global,p,7);");
 assert.equal(ev('reads'),1);ev('finish.shift()()');await ev('Promise.all([a,b])');
 assert.equal(ev('global.decoded.get("7/mlcape")[0]'),100);
 ev('const jobs=Array.from({length:16},(_,i)=>fetchNativeMapFields(global,p,8+i));');
 assert.ok(ev('peak')<=2);
 for(let i=0;i<20;i++){ev('finish.splice(0).forEach(r=>r())');await new Promise(r=>setImmediate(r));if(!ev('nativeFieldLoading.size'))break}
 await ev('Promise.all(jobs)');
 assert.equal(ev('nativeFieldLoading.size'),0);assert.equal(ev('peak'),2);
 assert.equal(ev('global.decoded.size'),17);
 const previous=ev('reads');ev('fetchNativeMapFields(global,p,7)');assert.equal(ev('reads'),previous);
 ev('prefetchNextMapField(global,p,23)');assert.equal(ev('requests.get("24-mlcape.json.gz")'),1);ev('finish.shift()()');await new Promise(r=>setImmediate(r));
 assert.equal(ev('nativeFieldsReady(global,p,24)'),true);
 console.log('Native field selection, single download, bounded two-request queue, cache reuse and next-frame preload: OK');

// Own raw-data radar: strict time matching, north/south orientation,
// unknown phase never becomes rain, and canvas reuse across redraws.
{
 const grid={west:8,south:50,step:.01,nx:3,ny:2,scale:.01,missing:-32768};
 const pack=(v)=>{const b=Buffer.alloc(v.length*2);v.forEach((x,i)=>b.writeInt16LE(x,i*2));return b.toString('base64')};
 const t=now-5*60000,iso=new Date(t).toISOString(),amount=pack([10,10,10,0,-32768,100]),classes=Buffer.from([7,3,255,0,255,9]).toString('base64');
 let builds=0,rendered=null,draws=0;
 const canvas=()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:im=>{rendered=im.data;builds++}})});
 const c=vm.createContext({mapSource:'live',liveLayer:'radar',liveMinute:0,Date:TestDate,Map,Math,Number,atob,console,drawSatelliteClouds:()=>{},satelliteLayerInfo:()=>({}),radarBaseTime:()=>t,operaRadarData:null,radarPointData:{time:iso,grid,amount},radarPhaseData:{time:iso,grid:{...grid,missing:255},classes},radarNowcastData:null,document:{createElement:canvas},scheduleMap:()=>{},xy:(x,y)=>[x,y],drawContext:{save(){},restore(){},drawImage:()=>draws++}});
 vm.runInContext(chunk('function radarAdvectedIndex(','let radarMotionState=')+chunk('function drawSmoothRadarImage(','function drawSmoothRadarRaster(')+chunk('const radarCoverage=','function drawRealLiveField'),c);
 const r=s=>vm.runInContext(s,c);
 assert.equal(r('ownRadarObservation().source'),'DWD RY · Phase: DWD HymecNG');
 r('const f=ownRadarObservation();ownRadarRaster(f);ownRadarRaster(f);');
 assert.equal(builds,1);
 const rgba=i=>Array.from(rendered.slice(i*4,i*4+4));
 assert.equal(rgba(0)[3],0);assert.equal(rgba(1)[3],0); // missing radar must not hide the basemap or cloud mask
 assert.deepEqual(rgba(2),[240,0,199,224]); // north: hail 12 mm/h
 assert.deepEqual(rgba(3),[243,106,186,224]); // south: snow 1.2 mm/h
 assert.deepEqual(rgba(4),[8,121,223,224]); // south: rain
 assert.deepEqual(rgba(5),[66,217,255,224]); // distinct unknown-phase cyan, not rain or missing data
 assert.deepEqual(Array.from(new Uint8Array(r("radarWorkerPaint(f,'radar',ownRadarColors,RADAR_SOURCE_TOLERANCE_MS)"))),Array.from(rendered),'worker must match original renderer byte for byte');
 r('drawRealRadar(drawContext,{},new Date(f.time),()=>{},true)');
 assert.equal(draws,1);assert.equal(builds,1);
 r("ownRadarRaster(f,'snowfall')");assert.ok(rgba(3)[3]);assert.equal(rgba(4)[3],0);assert.equal(rgba(2)[3],0);
 r("ownRadarRaster(f,'types')");assert.ok(rgba(2)[3]);assert.ok(rgba(3)[3]);assert.ok(rgba(4)[3]);
 assert.equal(r('phaseCodeFromModel(71,NaN,-3,-4,90)'),7);assert.equal(r('phaseCodeFromModel(66,NaN,-1,-2,90)'),5);assert.equal(r('phaseCodeFromModel(68,NaN,0,-1,90)'),6);assert.equal(r('phaseCodeFromModel(89,NaN,8,7,90)'),9);assert.equal(r('phaseCodeFromModel(NaN,NaN,NaN,NaN,NaN)'),1);
 r('radarPhaseData.time=new Date(f.time-300000).toISOString()');
 assert.equal(r('ownRadarObservation().source'),'DWD RY · Phase: DWD HymecNG');
 assert.equal(r('ownRadarObservation().amount'),amount);
 r('radarPhaseData=null;radarNowcastData={time:radarPointData.time,grid:radarPointData.grid,frames:{5:radarPointData.amount}}');
 assert.equal(r('ownRadarObservation().source'),'DWD RY');
 assert.equal(r('ownRadarFrame(new Date(f.time+300000)).forecast'),true);
 assert.equal(r('ownRadarFrame(new Date(f.time+300000)).classes'),undefined);
 assert.equal(r('ownRadarFrame(new Date(f.time+600000))'),null);
 console.log('Own radar: snow/rain/hail/unknown colours, missing cells, five-minute scan matching, type and snow layers, model phase fallback, forecast isolation, raster reuse: OK');
}

// OPERA / Swiss priority and quality rules must agree in point readings,
// map pixels and the raster itself, including true zero vs. missing data.
{
 const grid={west:8,south:50,step:.01,nx:3,ny:2,scale:.01,missing:-32768};
 const pack=values=>{const b=Buffer.alloc(values.length*2);values.forEach((v,i)=>b.writeInt16LE(v,i*2));return b.toString('base64')};
 const packet=(age,values)=>({time:new Date(now-age*60000).toISOString(),grid,amount:pack(values)});
 let pixels;
 const radar=vm.createContext({console,Date:TestDate,Map,Math,Number,atob,operaRadarData:packet(6,[100,500,-32768,-32768,100,0]),swissRadarData:packet(5,[150,250,300,-32768,200,-32768]),radarPointData:packet(2,[0,-32768,-32768,25,400,100]),radarPhaseData:{time:new Date(now-3*60000).toISOString(),grid:{...grid,missing:255},classes:Buffer.from([3,3,3,3,3,3]).toString('base64')},radarNowcastData:null,document:{createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:im=>pixels=im.data})})},scheduleMap:()=>{}});
 vm.runInContext(html.match(/^function packedCell.*$/m)[0]+'\n'+chunk('function radarAdvectedIndex(','let radarMotionState=')+chunk('function drawSmoothRadarImage(','function drawSmoothRadarRaster(')+chunk('const radarCoverage=','function drawRealLiveField'),radar);const r=s=>vm.runInContext(s,radar);
 const sample=(p)=>r(`pointRadarAt(${JSON.stringify(p)})`);
 assert.equal(sample([8,50]).rate,0,'dry national primary cannot be overwritten by complementary radar');
 assert.match(sample([8.01,50]).source,/OPERA/);assert.equal(sample([8.01,50]).rate,5);
 assert.match(sample([8.02,50]).source,/MeteoSwiss/);assert.equal(sample([8.02,50]).rate,3);
 assert.match(sample([8,50.01]).source,/DWD/);assert.equal(sample([8,50.01]).rate,3);
 r('const fused=ownRadarObservation();ownRadarRaster(fused)');
 assert.equal(r('ownRadarPixel(fused,[8,50]).code'),0);assert.equal(pixels[3*4+3],0);
 assert.equal(r('ownRadarPixel(fused,[8.02,50]).rate'),3);
 assert.equal(r('ownRadarPixel(fused,[8.01,50]).rate'),5);
 // A phase packet must not change the chosen valid intensity source.
 r('radarPhaseData.time=new Date(Date.now()-2*60000).toISOString();radarPhaseData.classes='+JSON.stringify(Buffer.from([7,7,7,7,7,7]).toString('base64'))+';const snowFrame=ownRadarObservation();ownRadarRaster(snowFrame)');
 assert.match(sample([8.01,50]).source,/OPERA/);assert.equal(r('ownRadarPixel(snowFrame,[8.01,50]).code'),7);
 assert.deepEqual(Array.from(new Uint8Array(r("radarWorkerPaint(snowFrame,'radar',ownRadarColors,RADAR_SOURCE_TOLERANCE_MS)"))),Array.from(pixels),'phase-paired worker and point map must agree');
 for(const mode of ['types','snowfall']){
  r(`ownRadarRaster(snowFrame,'${mode}')`);
  assert.deepEqual(Array.from(new Uint8Array(r(`radarWorkerPaint(snowFrame,'${mode}',ownRadarColors,RADAR_SOURCE_TOLERANCE_MS)`))),Array.from(pixels),'worker and fallback must agree for '+mode);
 }
 const packed=JSON.stringify(JSON.stringify([pack([0,-32768,-32768]),pack([200,-32768,100])]));
 const mutable=r(`(()=>{const packed=JSON.parse(${packed}),recent=Date.now(),out=[],src=[
   {data:atob(packed[0]),time:recent,priority:1,factor:1},
   {data:atob(packed[1]),time:recent-600000,priority:0,factor:1}
  ];return [0,1,2].map(i=>{radarPackedSelection(src,i,300000,0,out);return [out[0],out[1]===recent,out[1]===0]})})()`);
 assert.equal(JSON.stringify(mutable),JSON.stringify([[0,true,false],[null,false,true],[100,false,false]]),'reused pair preserves real dry, missing, and cell-specific freshest valid fallback');
 assert.equal(r("selectRadarSample([{time:Date.now()-60000,rate:2,priority:0},{time:Date.now()-9*60000,rate:1,priority:2}],{time:Date.now()-9*60000,code:7}).priority"),0,'an older out-of-tolerance intensity cannot replace a valid newer scan');
 r('radarPointData=null;radarPhaseData=null');assert.equal(sample([8.02,50]).rate,3);assert.match(r('ownRadarObservation().source'),/OPERA/);
 r('radarPointData='+JSON.stringify(packet(2,[100,200,50,25,400,100]))+';operaRadarData.time='+JSON.stringify(new Date(now-19*60000).toISOString())+';swissRadarData=null');
 assert.match(sample([8.01,50]).source,/DWD/,'much newer measurement takes precedence');
 r('radarPointData=null;operaRadarData=null;radarPhaseData='+JSON.stringify({time:new Date(now-2*60000).toISOString(),grid,classes:Buffer.from([3,3,3,3,3,3]).toString('base64')}));
 assert.equal(r('ownRadarObservation()'),null,'phase alone cannot create a radar image');
 console.log('Radar-Verbund: DWD priority, OPERA/Swiss gap fill, dry preservation, time matching and fallback: OK');
}

 // Numeric radar is reused across zoom and fullscreen; no WMS fallback.
 const radarGrid={west:2,south:45,step:1,nx:2,ny:2,scale:.01,missing:-32768},radarAmount=Buffer.from([100,0,0,0,100,0,100,0]).toString('base64');
 const base=now-10*60000,draws=[];let builds=0;
 const radar=vm.createContext({mapSource:'live',liveLayer:'radar',liveMinute:0,console,Date:TestDate,Map,Math,Number,atob,drawSatelliteClouds:()=>{},satelliteLayerInfo:()=>({}),base,operaRadarData:{time:new Date(base).toISOString(),grid:radarGrid,amount:radarAmount},radarPointData:null,radarPhaseData:null,radarNowcastData:null,radarBaseTime:()=>base,document:{createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:()=>builds++})})},scheduleMap:()=>{},xy:(lon,lat,b)=>[(lon-b.west)*b.w/(b.east-b.west),(b.north-lat)*b.h/(b.north-b.south)],drawContext:{save(){},restore(){},drawImage:(...a)=>draws.push(a)}});
 vm.runInContext(chunk('function radarAdvectedIndex(','let radarMotionState=')+chunk('function drawSmoothRadarImage(','function drawSmoothRadarRaster(')+chunk('const radarCoverage=','function drawRealLiveField'),radar);
 const r=s=>vm.runInContext(s,radar);
 r("const time=new Date(radarBaseTime()),a={west:2,south:45,east:18,north:57,w:360,h:160},b={west:7,south:49,east:9,north:51,w:800,h:600};drawRealRadar(drawContext,a,time);drawRealRadar(drawContext,b,time)");
 assert.equal(builds,1);assert.equal(draws.length,2);assert.notEqual(draws[0][3],draws[1][3]);
 assert.equal(r('ownRadarObservation().rateFactor'),1);
 assert.equal(r('ownRadarFrame(new Date(base+90*60000))'),null);
 assert.equal(r('drawRealRadar(drawContext,a,new Date(base+90*60000))'),'loading');
 assert.equal(draws.length,2);
 console.log('Numeric radar frame reuse, correct geographic placement and no observation substitution for forecast: OK');
 const explanations=vm.createContext({});vm.runInContext(chunk('const parameterExplanations=','function showParameterHelp')+chunk('const expertMapLinks=','const expertDerivedDescriptions=')+chunk('const expertGroups=','el(\'expert-data\').innerHTML=expertGroups'),explanations);
 const missing=vm.runInContext('expertGroups.flatMap(g=>g[2]).filter(x=>!parameterExplanation(expertMapLinks[x[0]]||x[0])).map(x=>x[0])',explanations);
 assert.deepEqual(Array.from(missing),[]);
 console.log('Explanations for every expert parameter, including unavailable indices: OK');
})().catch(e=>{console.error(e);process.exitCode=1});

