const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const s=fs.readFileSync(path.join(__dirname,'../assets/app.js'),'utf8'),slice=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const code=slice('function realModelValue','async function snapshotMetadata')+slice('function mapInterval','function mapFieldRequirements')+slice('const realPoint=','function compactLocationRun')+slice('function frameVal','// The model-based forecast frame')+slice('function frameHumidity','function fogCondition')+slice('function radarProfilePhase','function radarModelPhase')+slice('function cloudWeather','// Some hourly ICON packets')+slice('function precipitationWaterTolerance','function dailyWeatherFrame')+slice('const iconRainThresholds','const HOUR_MS');
const w=new Function('nativeTemperatureValue','supplementalWeatherField','fogCondition','isNightAt',code+';return {frameVal,frameWeather,phaseTerrainValue,modelSnowFraction,forecastIcon};')(()=>null,()=>null,()=>null,()=>false);
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/phase-static-terrain-20261229.json')));
const pack=v=>{const b=Buffer.alloc(2);b.writeInt16LE(v);return b.toString('base64')};
for(const c of fixture.cases){
 const f={d:c.dataset,hour:c.h,point:c.point,time:Date.parse(c.dataset.run)+c.h*3600000};
 assert(Number.isNaN(w.frameVal(f,'orog')));assert.equal(w.phaseTerrainValue(f),c.terrain);assert.equal(w.modelSnowFraction(f),0);
 const b=w.frameWeather(f);assert.equal(b.phase,'freezing');assert.equal(b.estimatedPhase,true);assert.equal(b.icon,'33_gefrierender_regen');
 const rate=w.frameVal(f,'rainrate');assert(rate>0);
 const r={frame:f,amount:rate*6,hours:6,family:'AI'};
 const out=w.forecastIcon([r],r.amount,6,99);
 assert.equal(out.phase,'freezing');assert.match(out.source,/Thermodynamische Abschätzung/);
 // Explicit display phase remains separate from warning/observed class.
 assert.notEqual(w.frameWeather(f,true,false).icon,'33_gefrierender_regen');
 const clone=()=>structuredClone(f);
 const noTerrain=clone();delete noTerrain.d.frames[0].orog;assert.equal(w.frameWeather(noTerrain).phaseUnavailable,true);
 const sentinel=clone();sentinel.d.frames[c.h].orog=pack(-32768);assert(Number.isNaN(w.phaseTerrainValue(sentinel)));assert.equal(w.frameWeather(sentinel).phaseUnavailable,true);
 const actual=clone();actual.d.frames[c.h].orog=pack(123);assert.equal(w.phaseTerrainValue(actual),123);
 const warmBoundary=clone();warmBoundary.d.frames[c.h-6].tground=pack(10);assert.equal(w.frameWeather(warmBoundary).phaseUnavailable,true);
 const noPriorWarmNose=clone();noPriorWarmNose.d.frames[c.h-6].t925=pack(-50);noPriorWarmNose.d.frames[c.h-6].t850=pack(-50);assert.equal(w.frameWeather(noPriorWarmNose).phaseUnavailable,true);
 const wrongCell=clone();wrongCell.point=[f.point[0]+.25,f.point[1]];assert(Number.isNaN(w.phaseTerrainValue(wrongCell)));
 const absentLocation=clone();delete absentLocation.d.pointLocation;assert(Number.isNaN(w.phaseTerrainValue(absentLocation)));
 const differentModel=clone();differentModel.d.model='IFS';assert(Number.isNaN(w.phaseTerrainValue(differentModel)));
 const nonNative=clone();nonNative.d.pointNative=false;assert(Number.isNaN(w.phaseTerrainValue(nonNative)));
 const invalidScale=clone();invalidScale.d.scales.orog=.1;assert(Number.isNaN(w.phaseTerrainValue(invalidScale)));
 const invalidTerrain=clone();invalidTerrain.d.frames[0].orog=pack(9999);assert(Number.isNaN(w.phaseTerrainValue(invalidTerrain)));
 const badWater=clone();badWater.d.frames[c.h-6].snowWaterTotal=pack(10);badWater.d.frames[c.h].snowWaterTotal=pack(9);assert(Number.isNaN(w.modelSnowFraction(badWater)));assert.equal(w.frameWeather(badWater).phaseUnavailable,true);
 // Explicit severe/frozen and liquid codes do not use the fallback:
 for(const [ptype,phase] of [[3,'freezing'],[12,'freezing_drizzle'],[5,'snow'],[7,'mixed']]){
  const explicit=clone();explicit.d.scales.ptype=1;explicit.d.frames[c.h].ptype=pack(ptype);
  const x=w.frameWeather(explicit);assert.equal(x.phase,phase);assert(!x.estimatedPhase);
 }
 const rain=clone();rain.d.scales.ptype=1;rain.d.frames[c.h].ptype=pack(1);rain.d.frames[c.h].temp2=pack(60);assert.equal(w.frameWeather(rain).phase,'rain');
 // Same-family phase evidence still weighted once per family; an explicit
 // contradictory independent family beats an estimated same-family phase.
 const rainFrame={...rain,d:{...rain.d,model:'IFS'}};
 const conflict=w.forecastIcon([r,r,{...r,frame:rainFrame,family:'IFS'}],r.amount,6,99);assert.equal(conflict.phase,'rain');
 console.log(c.k,c.point,c.h,c.terrain,rate,'mm/h',b.condition);
}
console.log('PASS actual forecast cells, forecast provenance, no unsupported terrain/SWE fallback, explicit frozen/rain controls, existing family vote');
