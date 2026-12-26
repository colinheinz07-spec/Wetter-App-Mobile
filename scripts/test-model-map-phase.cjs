'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const s=fs.readFileSync(process.argv[2]||path.resolve(__dirname,'../assets/app.js'),'utf8'),slice=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j);};
const tested=slice('function diagnoseLiquidPhase','function precipitationTier')+slice('function radarProfilePhase','function radarModelPhase')+slice('function phaseCodeFromModel','const radarTypeNames')+slice('function modelMapPhaseCode','function localRadarPhaseDetail')+slice('function combinedWeatherSample','function combinedWeatherPixel');
const frameVal=(f,id)=>f?.d?.fields?.[id]??NaN,realModelValue=(d,p)=>d.fields[p.id]??NaN;
const f=new Function('frameVal','realModelValue',tested+';return {phaseCodeFromModel,modelMapPhaseCode,modelPhaseAtPoint,combinedWeatherSample};')(frameVal,realModelValue);
const fixture=JSON.parse(fs.readFileSync(path.resolve(__dirname,'fixtures/model-map-phase.json'),'utf8'));
let count=0,liquid=0,oldWrong=0,newWrong=0,unchangedOutside=0;
for(const d of fixture.groups)for(const [hour,prev,rs,re,ww,ptype,temp2,dew,rh2,cloud] of d.rows){
 count++;const fields={ww,ptype,temp2,dew,rh2,cloud,rainrate:(re-rs)/(hour-prev)},data={...d,fields};
 const old=f.phaseCodeFromModel(ww,ptype,temp2,dew,rh2??NaN,true),next=f.modelMapPhaseCode(ww,ptype,temp2,dew,rh2??NaN,true);
 const knownLiquid=[50,51,52,53,54,55,58,59,60,61,62,63,64,65,80,81,82].includes(ww)||ptype===1;
 if(knownLiquid){liquid++;if(![2,3].includes(old))oldWrong++;if(![2,3].includes(next))newWrong++;}
 else {assert.equal(old,next);unchangedOutside++;}
 assert.equal(f.modelPhaseAtPoint({d:data,hour},true),next);
 const map=f.combinedWeatherSample(data,...d.point,hour,hour-prev);
 assert.equal(map.phase,next);assert.equal(map.rate,fields.rainrate);assert.equal(map.cloud,cloud);
}
assert.equal(count,143);assert.equal(liquid,77);assert.equal(oldWrong,0);assert.equal(newWrong,0);assert.equal(unchangedOutside,66);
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
console.log('PASS 143 actual native wet intervals including exact RH2: 77 explicit-liquid, shared point/map explicit liquid codes, 0 overrides; 66 other intervals unchanged; model point/map methods agree; freezing, hail, convection, genuine unknown and radar-fallback controls passed');
