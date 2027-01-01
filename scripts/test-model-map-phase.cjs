'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const s=fs.readFileSync(process.argv[2]||path.resolve(__dirname,'../assets/app.js'),'utf8'),slice=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j);};
const tested=slice('function diagnoseLiquidPhase','function precipitationTier')+slice('function radarProfilePhase','function radarModelPhase')+slice('function phaseCodeFromModel','const radarTypeNames')+slice('function gfsPhaseSupportFor','function gfsSnowTraceSignal')+slice('function modelMapPhaseCode','function localRadarPhaseDetail')+slice('function combinedWeatherSample','function combinedWeatherPixel');
const frameVal=(f,id)=>f?.d?.fields?.[id]??NaN,realModelValue=(d,p)=>d.fields[p.id]??NaN;
const f=new Function('frameVal','realModelValue',tested+';return {phaseCodeFromModel,modelMapPhaseCode,modelPhaseAtPoint,combinedWeatherSample};')(frameVal,realModelValue);
const fixture=JSON.parse(fs.readFileSync(path.resolve(__dirname,'fixtures/model-map-phase.json'),'utf8'));
let count=0,liquid=0,oldWrong=0,newWrong=0,unchangedOutside=0,gfsLegacy=0;
for(const d of fixture.groups)for(const [hour,prev,rs,re,ww,ptype,temp2,dew,rh2,cloud] of d.rows){
 count++;const fields={ww,ptype,temp2,dew,rh2,cloud,rainrate:(re-rs)/(hour-prev)},data={...d,fields};
 const old=f.phaseCodeFromModel(ww,ptype,temp2,dew,rh2??NaN,true),next=f.modelMapPhaseCode(ww,ptype,temp2,dew,rh2??NaN,true);
 const knownLiquid=[50,51,52,53,54,55,58,59,60,61,62,63,64,65,80,81,82].includes(ww)||ptype===1;
 if(knownLiquid){liquid++;if(![2,3].includes(old))oldWrong++;if(![2,3].includes(next))newWrong++;}
 else {assert.equal(old,next);unchangedOutside++;}
 const expected=d.model==='GFS'?(gfsLegacy++,1):next;
 assert.equal(f.modelPhaseAtPoint({d:data,hour},true),expected);
 const map=f.combinedWeatherSample(data,...d.point,hour,hour-prev);
 assert.equal(map.phase,expected);assert.equal(map.rate,fields.rainrate);assert.equal(map.cloud,cloud);
}
assert.equal(count,143);assert.equal(liquid,77);assert.equal(oldWrong,0);assert.equal(newWrong,0);assert.equal(unchangedOutside,66);assert.equal(gfsLegacy,44);
for(const [ww,pt,t,td,expected] of [
 [56,null,-2,-2,4],[66,null,-2,-2,5],[71,null,4,0,7],[89,null,2,1,9],[null,3,-2,-2,5],[null,7,0,0,6],[null,8,-2,-2,11],[null,12,-2,-2,4],
 [80,null,0,0,3],[81,null,0,0,3],[82,null,-1,-1,3],[61,3,-1,-1,5],[61,7,-1,-1,6],[96,1,1,1,9]
])assert.equal(f.modelMapPhaseCode(ww,pt,t,td,100,true),expected);
// Genuine unknown and unclassified convective signal keep original fallback.
for(const [ww,pt,t,td,rh] of [[NaN,NaN,NaN,NaN,NaN],[0,0,-5,-5,100],[95,NaN,0,0,100],[95,1,NaN,NaN,NaN],[0,0,10,5,80]]){
 assert.equal(f.modelMapPhaseCode(ww,pt,t,td,rh,true),f.phaseCodeFromModel(ww,pt,t,td,rh,true));
}
assert.equal(f.modelMapPhaseCode(61,1,2,1,90,false),0);
// The observation/RV fusion is deliberately not switched to this map helper.
const radar=slice('function radarModelPhase','const radarTransportCache');
assert.match(radar,/phaseCodeFromModel\(/);assert(!radar.includes('modelMapPhaseCode'));
console.log('PASS 143 actual native wet intervals including exact RH2: 77 explicit-liquid, shared point/map explicit liquid codes, 0 overrides to raw code helper; 66 other raw intervals unchanged; 44 legacy GFS intervals without timing/physical evidence remain neutral, non-GFS map methods agree; freezing, hail, convection, genuine unknown and radar-fallback controls passed');

// Live-to-model handoff regression using immutable, actual published manifests
// and 42 exact decoded source packet witnesses across six validities.
const bridgeFixture=JSON.parse(fs.readFileSync(path.resolve(__dirname,'fixtures/weather-map-bridge-20261231.json'),'utf8'));
const now=Date.parse(bridgeFixture.now),handoff=Date.parse(bridgeFixture.selectedNowcast);
const products=Object.fromEntries(bridgeFixture.products.map(d=>[d.file,{...d,nativeMap:true,frames:Object.fromEntries(Object.entries(d.frames).map(([h,ks])=>[h,Object.fromEntries(ks.map(k=>[k,true]))]))}]));
const bridgeSource=slice('function mapInterval','const nativeFieldQueue=')+slice('function futureMapHours','function mapCadence')+slice('function realModelValue','async function snapshotMetadata')+tested.replace(slice('function combinedWeatherSample','function combinedWeatherPixel'),'')+slice('function combinedWeatherSample','function combinedWeatherPixel');
const bridgeApi=new Function('weatherForecastBridge','mapLeadTime','modelAgeLimit','futureMapRuns',bridgeSource+';return {bridgedWeatherHours,bridgeWeatherCoverage,combinedWeatherSample};')({start:now},(d,h)=>Date.parse(d.run)+h*3600000,model=>model.startsWith('ICON-')?18:36,model=>Object.values(products).filter(d=>d.model===model));
const valid=(d,h)=>Date.parse(d.run)+h*3600000;
const hoursDE=bridgeApi.bridgedWeatherHours(products['icon-eu-de'],now),hoursEU=bridgeApi.bridgedWeatherHours(products['icon-eu'],now);
assert.equal(hoursDE.length,70);assert.deepEqual(hoursDE.slice(-3),[77,78,81]);
assert.equal(hoursEU.length,12);assert.deepEqual(hoursEU.slice(-3),[66,72,78]);
for(const d of Object.values(products)){
 const hours=bridgeApi.bridgedWeatherHours(d,now,{start:handoff});
 assert(hours.length>0&&valid(d,hours[0])>=handoff&&valid(d,hours.at(-1))<=now+72*3600000);
 assert(hours.every(h=>d.hours.includes(h)&&d.frames[h].cloud&&d.frames[h].rainTotal));
 assert(bridgeApi.bridgedWeatherHours(d,now,{start:now+73*3600000}).length===0);
}
assert.equal(bridgeApi.bridgedWeatherHours({...products['icon-eu-de'],nativeMap:false},now).length,0);
assert.equal(bridgeApi.bridgedWeatherHours({...products['icon-eu-de'],run:new Date(now-19*3600000).toISOString()},now).length,0);
assert.equal(bridgeApi.bridgedWeatherHours({...products['icon-eu-de'],run:new Date(now+3600000).toISOString()},now).length,0);
const missing=products['icon-eu-de'],bad={...missing,frames:{...missing.frames,12:{...missing.frames[12],cloud:false}}};
assert(!bridgeApi.bridgedWeatherHours(bad,now).includes(12));
let pairs=0,wetPairs=0,totalBytes=0,phaseUnknown=0;
for(const s of bridgeFixture.actualSamples){
 const d={...products[s.file],decoded:new Map()},h=s.hour,span=h-s.previous;
 assert(bridgeApi.bridgedWeatherHours(d,now).includes(h));
 for(const [key,packet] of Object.entries(s.packets)){
  assert.match(packet.hash,/^[a-f0-9]{64}$/);totalBytes+=packet.bytes;
  const [lead,field]=key.split('-'),scale=d.scales[field]??d.grid.scale,raw=new Int16Array(d.grid.nx*d.grid.ny).fill(d.grid.missing);
  for(const [i,[lon,lat]] of s.points.entries()){
   const x=Math.round((lon-d.grid.west)/d.grid.step),y=Math.round((lat-d.grid.south)/d.grid.step),v=packet.cells[i];
   if(v!==null)raw[y*d.grid.nx+x]=Math.round(v/scale);
  }
  d.decoded.set(lead+'/'+field,raw);
 }
 for(const [i,p] of s.points.entries()){
  const x=bridgeApi.combinedWeatherSample(d,...p,h,span);
  const a=s.packets[h+'-rainTotal'].cells[i],b=s.packets[s.previous+'-rainTotal'].cells[i],c=s.packets[h+'-cloud'].cells[i];
  assert(Math.abs(x.rate-(a-b)/span)<1e-8);assert(Math.abs(x.cloud-c)<1e-8);pairs++;
  if(x.rate>0){wetPairs++;if(x.phase===1)phaseUnknown++;}
 }
 // Missing input does not imply dry or clear conditions.
 d.decoded.delete(s.previous+'/rainTotal');assert(Number.isNaN(bridgeApi.combinedWeatherSample(d,...s.points[0],h,span).rate));
}
assert.equal(pairs,18);assert.equal(totalBytes,10546023);
assert.match(s,/Modellvorhersage · Wolken & Niederschlag/);assert.match(s,/Keine Radar- oder Satellitenmessung/);
assert.match(s,/MODELL · keine Messung/);assert.match(s,/await fetchNativeMapModel\(fallback,false,germanyMapRegion\(\)\)/);
console.log('PASS model-map handoff: 70 Germany / 12 Europe actual native future frames; 72h cap, +120min selection, stale/future/compact/missing rejects, '+pairs+' exact real local cloud/rain samples from 42 pinned packets; '+wetPairs+' wet, '+phaseUnknown+' unknown phase.');
const bridgeLifecycle=slice('function canBridgeWeather','function mapLabels');
const mkLifecycle=(coverage,onFetch=()=>{})=>{
 const ctx=require('node:vm').createContext({
  mapSource:'live',mapModel:'ICON-D2',mapLayer:'temp2',terrainMode:'weather-relief',liveLayer:'satellite',
  realLiveEnabled:true,modelDataMode:'real',selectedMapRun:null,weatherForecastBridge:null,mapTargetTime:null,
  liveMinute:120,activePage:'map',canBridgeWeather:null,liveHourlyMode:()=>false,Date:{now:()=>now},realLiveTime:()=>({getTime:()=>handoff}),
  bridgedModelWeather(){return this.weatherForecastBridge&&this.mapSource==='model'&&this.modelDataMode==='real'&&this.mapLayer==='weathercombo';},
  stopPlay(){},endMapGesture(){},satelliteFrames:{cancelObsolete(){}},renderMap(){},germanyMapRegion:()=>true,
  setMapSource(source){ctx.weatherForecastBridge=null;ctx.mapSource=source;},
  bridgeWeatherCoverage:model=>coverage[model]??-1,fetchMapAvailability:async model=>{await onFetch(model,ctx);},
  fetchNativeMapModel:async model=>{await onFetch(model,ctx);}
 });
 // Functions in the real global lexical state aren't methods; simulate
 // their closed-over context without relying on strict-mode global this.
 ctx.bridgedModelWeather=()=>!!ctx.weatherForecastBridge&&ctx.mapSource==='model'&&ctx.modelDataMode==='real'&&ctx.mapLayer==='weathercombo';
 require('node:vm').runInContext(bridgeLifecycle,ctx);return ctx;
};
(async()=>{
 let requested=[];let ctx=mkLifecycle({'ICON-EU':71*3600000},async m=>requested.push(m));
 await ctx.toggleWeatherForecastBridge();
 assert.equal(ctx.mapSource,'model');assert.equal(ctx.mapModel,'ICON-EU');assert.equal(ctx.mapLayer,'weathercombo');assert.equal(ctx.mapTargetTime,handoff);
 assert.deepEqual(requested,['ICON-EU']);await ctx.toggleWeatherForecastBridge();assert.equal(ctx.mapSource,'live');assert.equal(ctx.liveMinute,120);
 requested=[];ctx=mkLifecycle({'ICON-EU':35*3600000,IFS:70*3600000,GFS:71*3600000},async m=>requested.push(m));
 await ctx.toggleWeatherForecastBridge();assert.equal(ctx.mapModel,'IFS');assert.deepEqual(requested,['ICON-EU','IFS','IFS']);
 requested=[];ctx=mkLifecycle({'ICON-EU':-1,IFS:35*3600000,GFS:71*3600000},async m=>requested.push(m));
 await ctx.toggleWeatherForecastBridge();assert.equal(ctx.mapModel,'GFS');assert.deepEqual(requested,['ICON-EU','IFS','GFS','GFS']);
 requested=[];ctx=mkLifecycle({'ICON-EU':-1,IFS:71*3600000},async(m,state)=>{requested.push(m);if(m==='ICON-EU')state.mapModel='GFS'});
 await ctx.toggleWeatherForecastBridge();assert.equal(ctx.mapModel,'GFS');assert.deepEqual(requested,['ICON-EU'],'late data must not replace manual model choice');
 ctx=mkLifecycle({},async()=>{throw Error('must not fetch')});ctx.realLiveEnabled=false;await ctx.toggleWeatherForecastBridge();assert.equal(ctx.mapSource,'live');
 console.log('PASS model-map lifecycle: exact selected time, same canvas return offset, preferred/IFS/GFS fallback and manual selection retained, demo rejected');
})().catch(err=>{console.error(err);process.exitCode=1;});

require('./test-gfs-phase-map.cjs');
