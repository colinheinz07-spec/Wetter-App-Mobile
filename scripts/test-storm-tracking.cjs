const assert=require('node:assert/strict');
const w=require('../assets/national-warnings.js');
const t=1795368000,cell={id:'cell-1',point:[8,50],polygons:[[[7.98,49.98],[8.02,49.98],[8.02,50.02],[7.98,50.02]]],areaKm2:9,lightning:12,speedKmh:42,hailFlag:2,rainFlag:3,gustFlag:null,path:[{time:t+900,point:[8.15,50],ellipse:[2,1,90]},{time:t+1800,point:[8.3,50],ellipse:[5,2,90]}]};
const snapshot={schema:1,generated:t+300,observed:t,cells:[cell]};
assert.ok(w.stormFresh(snapshot,t+301));
assert.ok(!w.stormFresh({...snapshot,generated:t+1201},t+1201),'Fresh download cannot refresh stale radar');
assert.ok(w.stormFresh({...snapshot,cells:[]},t+301),'Valid empty analysis');
assert.equal(w.stormTitle(cell),'Gewitterzelle');assert.equal(w.stormTitle({...cell,lightning:0}),'Konvektive Radar-Zelle');
assert.equal(w.stormLevel(cell),3);assert.deepEqual(w.stormKinds(cell),['storm','stormrain','rain','hail']);
assert.equal(w.direction(cell),90);assert.ok(w.stormHit(cell,[8,50],t+300).current);
assert.equal(w.stormHit(cell,[8.29,50],t+300).time,t+1800);
assert.equal(w.stormHit(cell,[9,50],t+300),null);
assert.equal(w.stormCorridor(cell,t+1801).length,0);
const geometry={type:'Polygon',coordinates:[[[7,49],[8,49],[8,50],[7,49]]]},properties={STATUS:'Actual',MSGTYPE:'Alert',SCOPE:'Public',ONSET:new Date((t-300)*1000).toISOString(),EXPIRES:new Date((t+300)*1000).toISOString(),SENT:new Date((t-600)*1000).toISOString(),IDENTIFIER:'id',SEVERITY:'Moderate',CERTAINTY:'Likely',EVENT:'SCHNEEFALL'};
const d=w.normalizeOfficial({type:'FeatureCollection',numberMatched:1,features:[{geometry,properties}]},t);
assert.equal(d.alerts.length,1);assert.equal(w.alertStage(d.alerts[0],t),'active');assert.equal(w.normalizeOfficial({type:'FeatureCollection',features:[{geometry,properties}]},t+301).alerts.length,0);
assert.throws(()=>w.normalizeOfficial({type:'FeatureCollection',numberMatched:3,features:[]},t));
console.log('PASS: live official warnings, expiry, independent radar time, lightning, hazard flags and forecast corridor');

const observed={...cell,lightning:0,diagnostics:{detections:6,lightningHistory5Min:[null,null,1],vilKgM2:0,vilDensityGM3:0.6,verticalExtentM:3200,assignedMesocyclones:1,splitEvent:true,mergeEvent:false}};
assert.deepEqual(w.stormKinds(observed),w.stormKinds({...cell,lightning:0}));
assert.equal(w.stormLevel(observed),w.stormLevel(cell));
const evidence=w.stormObservationEvidence(observed);
assert.ok(evidence.some(r=>r[0]==='Blitze in früheren Zellscans'));
assert.ok(evidence.some(r=>r[0]==='VIL · Flüssigwasser-Säulenwert'&&r[1]===0));
assert.ok(evidence.some(r=>r[0]==='Radar-Rotationssignal'&&r[1].includes('kein Tornadonachweis')));
assert.ok(evidence.some(r=>r[0]==='Zellteilung'));
assert.ok(!evidence.some(r=>r[0]==='Zellverschmelzung'));
assert.deepEqual(w.stormObservationEvidence({...cell,diagnostics:{vilKgM2:null,vilDensityGM3:-1,detections:.5,assignedMesocyclones:0,lightningHistory5Min:[null,0]}}),[]);
console.log('PASS: observed evidence stays separate from warning decision and missing fields');

// Real standalone DWD MCD: no simultaneous KONRAD cell, no warning created.
const mcd=require('./fixtures/mcd-20261226/mesocyclones-2215.json'),k2215=require('./fixtures/mcd-20261226/konrad-2215.json');
const mt=mcd.snapshot.observed+300,mo=mcd.snapshot.objects[0];
assert.ok(w.validMcdPacket(mcd,mt));assert.equal(w.mcdState(mcd,mt).state,'observed');
assert.equal(k2215.cells.length,0);assert.deepEqual(w.linkedMcdObjects(mcd,k2215,undefined,mt),[]);
assert.equal(mo.sourceIntensity,2);assert.equal(w.stormLevel(mo),0);assert.deepEqual(w.stormKinds(mo),[]);
assert.equal(mo.level,undefined);assert.equal(mo.gustKmh,undefined);
assert.equal(w.mcdState(mcd,mt+1201).state,'degraded');
const degraded={...mcd,check:{status:'error',checkedAt:mt+60,error:'source-unavailable'}};
assert.equal(w.mcdState(degraded,mt+60).state,'degraded');assert.deepEqual(w.mcdState(degraded,mt+60).snapshot,mcd.snapshot);
const malformed={...mcd,snapshot:{...mcd.snapshot,objects:[{...mo,observed:mo.observed+300}]}};
assert.equal(w.mcdState(malformed,mt).state,'unavailable');
// Synthetic polygon for *mechanical association only*, no claim of real linked case.
const [mlon,mlat]=mo.point;
const c={id:'link-test',point:[mlon,mlat],polygons:[[[mlon-.02,mlat-.02],[mlon+.02,mlat-.02],[mlon+.02,mlat+.02],[mlon-.02,mlat+.02]]],
 lightning:0,rainFlag:0,hailFlag:0,gustFlag:0,path:[]};
const equalTime={...k2215,cells:[c]};
const beforeKinds=w.stormKinds(c),beforeLevel=w.stormLevel(c),beforeHit=w.stormHit(c,mo.point,mt);
assert.deepEqual(w.linkedMcdObjects(mcd,equalTime,c,mt),[mo]);
assert.deepEqual(w.stormKinds(c),beforeKinds);assert.equal(w.stormLevel(c),beforeLevel);assert.deepEqual(w.stormHit(c,mo.point,mt),beforeHit);
assert.deepEqual(w.linkedMcdObjects(mcd,{...equalTime,observed:equalTime.observed-300},c,mt),[]);
assert.deepEqual(w.linkedMcdObjects(degraded,equalTime,c,mt+60),[]);
assert.deepEqual(w.linkedMcdObjects(mcd,equalTime,c,mt,true),[]);
const second={...c,id:'second'};
assert.deepEqual(w.linkedMcdObjects(mcd,{...equalTime,cells:[c,second]},c,mt),[]);
const nearby={...c,polygons:[],path:[{time:mt+900,point:mo.point,ellipse:[10,10,0]}]};
assert.deepEqual(w.linkedMcdObjects(mcd,{...equalTime,cells:[nearby]},nearby,mt),[]);
console.log('PASS real standalone MCD stays diagnostic; exact-time unique polygon linking only, no warning-level conversion/degraded links or forecast-corridor inference');
