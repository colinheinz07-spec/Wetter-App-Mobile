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

// Actual published DWD KONRAD packet, immutable ref ba5a072dc27a110cbd331add6d97014e238e10a0.
// A genuine lightning cell plus a radar-only cell with gust potential. No source event link or
// actual ground-gust observation: neither cell's flags alone establish a WetterNah warning.
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const fixture=fs.readFileSync(__dirname+'/fixtures/konrad-20261231/konrad-1455.json');
assert.equal(crypto.createHash('sha256').update(fixture).digest('hex'),'882ec3284f01bbdd3cd90bb8e91ffe15865ebf9db23836f9728d5aca0a1a7c17');
const packet=JSON.parse(fixture),confirmed=packet.cells[0],radarCell=packet.cells[1];
assert.equal(packet.radarSites,17);assert.deepEqual(packet.missingRadarSites,[]);
assert.equal(packet.observed,Date.parse('2026-12-31T14:55:00Z')/1000);
assert.equal(confirmed.lightning,10);assert.equal(radarCell.lightning,0);assert.equal(radarCell.gustFlag,1);
assert.deepEqual(w.stormKinds(confirmed),['storm']);assert.deepEqual(w.stormKinds(radarCell),['stormwind','wind']);
assert.equal(w.stormTitle(confirmed),'Gewitterzelle');assert.equal(w.stormTitle(radarCell),'Konvektive Radar-Zelle');
assert.ok(w.stormFresh(packet,packet.generated+30));
assert.ok(w.stormHit(confirmed,confirmed.point,packet.generated+30).current);
assert.ok(w.stormCorridor(confirmed,packet.generated+30).length>0);
assert.ok(w.stormHit(radarCell,radarCell.point,packet.generated+30).current);
// The +60 centroid is geometrically covered by several uncertainty envelopes.
// A first intersecting segment end is NOT the arrival time or exposure end.
const lastCentroid=confirmed.path.at(-1),firstIntersection=w.stormHit(confirmed,lastCentroid.point,packet.generated+30);
assert.equal(lastCentroid.time,Date.parse('2026-12-31T15:55:00Z')/1000);
assert.equal(firstIntersection.time,Date.parse('2026-12-31T15:25:00Z')/1000);
const matched=w.stormCorridor(confirmed,packet.generated+30).filter(x=>w.pointInRing(...lastCentroid.point,x.ring));
assert.equal(matched.length,7);assert.equal(matched.at(-1).time,lastCentroid.time);
assert.equal(w.stormHit(confirmed,[7.12,51.65],packet.generated+30),null);

// Actual independent model warning at the second radar-only cell. Same
// source publication, unrounded metrics and admitted warning code retained;
// a radar-only gust flag is not an event-quality source link.
const actualWarning=fs.readFileSync(__dirname+'/fixtures/konrad-20261231/risk-cell2-1-4.json.gz');
assert.equal(crypto.createHash('sha256').update(actualWarning).digest('hex'),'6ee4cbcc5098abcdad771a6aa0758234699fbf79a74942cd312dc4de7d30deeb');
const actualTile=JSON.parse(require('node:zlib').gunzipSync(actualWarning));w.decodeRisk(actualTile);
const wt=1798729395,wn=w.cellsForPoint(actualTile.grid,radarCell.point);
assert.equal(wn,867);
const actualWind=w.regionalMapEvents(actualTile.periods,actualTile.grid,'wind',wn,'active',wt,wt,wt+1);
assert.equal(actualWind.length,1);assert.equal(actualWind[0].code,11);
assert.deepEqual(actualWind[0].regionalEventPhases,[{start:1798729200,end:1798732800,level:1,state:'active'},{start:1798732800,end:1798736400,level:1,state:'risk'}]);
assert.match(actualWind[0].summary,/Warnphasen bis 56 km\/h erwartet/);
assert.match(actualWind[0].summary,/Risikophasen bis 51 km\/h möglich/);
for(const k of ['storm','stormwind','stormrain','hail']) assert.deepEqual(w.regionalMapEvents(actualTile.periods,actualTile.grid,k,wn,'active',wt,wt,wt+1),[]);
console.log('PASS actual warning tile ccde89af: active L1 wind 15–16Z (56 km/h), contiguous risk 16–17Z (51 km/h) at radar-only cell2; no admitted storm warning, no false storm/hazard promotion.');

(async()=>{
 const elements=new Map(),handlers=new Map();let view='warnings',wall=(packet.generated+30)*1000,model=null,serving=packet,locationPoint=confirmed.path.at(-1).point;
 const el=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',classList:{contains:c=>c==='active'&&id==='page-'+view},querySelector:el,querySelectorAll:s=>id==='national-warning'&&s==='[data-nw-stage]'?['active','upcoming','risk'].map(k=>Object.assign(el('tab-'+k),{dataset:{nwStage:k}})):[],addEventListener(e,fn){handlers.set(id+':'+e,fn)},setAttribute(k,v){this[k]=v},getBoundingClientRect:()=>({width:390,height:420,left:0,top:0}),style:{setProperty(){}}});return elements.get(id)};
 class Clock extends Date{static now(){return wall;}}
 const ctx=vm.createContext({document:{getElementById:el,documentElement:{dataset:{theme:'light'}}},setTimeout,clearTimeout,setInterval(){},Date:Clock,AbortController,AbortSignal,TextDecoder,console,atob,WEATHER_APP_CONTEXT:{getLocation:()=>({lon:locationPoint[0],lat:locationPoint[1]})},async fetch(url){const d=url.includes('storm-tracks.json')?serving:url.includes('national-risks.json.gz')?model:null;return d?{ok:true,arrayBuffer:async()=>Uint8Array.from(Buffer.from(JSON.stringify(d))).buffer}:{ok:false,status:404};}});
 for(const file of ['basemap.js','geography.js','national-warnings.js'])vm.runInContext(fs.readFileSync(__dirname+'/../assets/'+file,'utf8'),ctx);
 await handlers.get('#nw-refresh:click')();
 assert.doesNotMatch(el('#nw-canvas').innerHTML,/data-storm-id/);
 assert.doesNotMatch(el('#nw-type-tiles').innerHTML,/data-nw-kind="storm"|data-nw-kind="wind"|data-nw-kind="stormwind"/,'No warning category admitted solely from the real KONRAD flags');
 assert.match(el('#nw-map-status').textContent,/Keine Entwarnung/);
 view='storm';await handlers.get('#st-refresh:click')();
 assert.equal((el('#st-canvas').innerHTML.match(/data-storm-id=/g)||[]).length,2);
 assert.match(el('#st-canvas').innerHTML,/fill-opacity=".16"/);assert.match(el('#st-canvas').innerHTML,/stroke-dasharray="5 3"/);
 assert.doesNotMatch(el('#st-canvas').innerHTML,/data-warning-kind/);
 assert.match(el('#st-cell-list').innerHTML,/Gewitterzelle/);assert.match(el('#st-cell-list').innerHTML,/Konvektive Radar-Zelle/);
 assert.match(el('#st-cell-list').innerHTML,/57 km\/h/);assert.match(el('#st-cell-list').innerHTML,/74 km\/h/);
 handlers.get('#st-cell-list:click')({target:{closest:()=>({dataset:{stCell:confirmed.id}})}});
 assert.match(el('#st-detail').innerHTML,/Zellzentrum/);assert.match(el('#st-detail').innerHTML,/Blitzaktivität/);assert.match(el('#st-detail').innerHTML,/6 mm \/ 60 min/);
 handlers.get('#st-cell-list:click')({target:{closest:()=>({dataset:{stCell:radarCell.id}})}});
 assert.match(el('#st-detail').innerHTML,/Konvektive Radar-Zelle/);assert.doesNotMatch(el('#st-detail').innerHTML,/Gewitterzelle/);
 handlers.get('#st-my-location:click')();assert.match(el('#st-detail').innerHTML,/Möglicher Zellbereich am gewählten Ort/);
 assert.match(el('#st-detail').innerHTML,/keine gesicherte Ankunftszeit/);
 assert.doesNotMatch(el('#st-detail').innerHTML,/bis etwa/,'The first uncertainty-envelope endpoint is not a local arrival or exposure endpoint');
 assert.match(el('#st-detail').innerHTML,/Geschätzte Menge beim Durchzug des stärksten Zellbereichs/);
 assert.doesNotMatch(el('#st-detail').innerHTML,/Niederschlagspotenzial am Zellort/);
 assert.match(el('#st-detail').innerHTML,/Radar-Rate am Zentrum/);
 locationPoint=[7.12,51.65];handlers.get('#st-my-location:click')();
 assert.match(el('#st-detail').innerHTML,/Kein zuletzt beobachteter oder prognostizierter Zellbereich/);
 assert.doesNotMatch(el('#st-detail').innerHTML,/Möglicher Zellbereich am gewählten Ort/);

 // Mechanical independent positive control: a valid admitted model storm
 // warning at the point, not a meteorological assertion for this observation.
 const t=wall/1000,grid={west:5.5,south:47,step:.05,nx:193,ny:165},empty=Buffer.alloc(grid.nx*grid.ny),admitted=Buffer.from(empty),nx=Math.round((confirmed.point[0]-grid.west)/grid.step),ny=Math.round((confirmed.point[1]-grid.south)/grid.step);
 for(let y=ny-2;y<=ny+2;y++)for(let x=nx-2;x<=nx+2;x++)admitted[y*grid.nx+x]=12;
 const layers=Object.fromEntries(['frost','wind','heat','fog','snow','freezing','ice','rain','storm'].map(k=>[k,(k==='storm'?admitted:empty).toString('base64')]));
 model={schema:1,generated:t,grid,models:[],periods:[{start:t-300,end:t+10500,layers}]};
 locationPoint=confirmed.point;view='warnings';await handlers.get('#nw-refresh:click')();handlers.get('#nw-my-location:click')();
 assert.match(el('#nw-type-tiles').innerHTML,/data-nw-kind="storm"/);
 assert.match(el('#nw-canvas').innerHTML,/data-warning-kind="storm"/);
 assert.match(el('#nw-detail').innerHTML,/Gewitter/);assert.match(el('#nw-detail').innerHTML,/L2/);
 assert.doesNotMatch(el('#nw-canvas').innerHTML,/data-storm-id/);assert.doesNotMatch(el('#nw-detail').innerHTML,/Storm Tracking|Zellfläche/);
 // Loss of radar observations does not remove independent admitted model warning.
 serving=null;await handlers.get('#nw-refresh:click')();
 assert.match(el('#nw-canvas').innerHTML,/data-warning-kind="storm"/);
 // New empty observation clears old footprints and reports no all-clear; time-expired data does too.
 view='storm';serving={...packet,cells:[],observed:t,generated:t};await handlers.get('#st-refresh:click')();
 assert.doesNotMatch(el('#st-canvas').innerHTML,/data-storm-id/);assert.match(el('#st-status').textContent,/Keine erkannten Zellen; das ist keine Entwarnung/);
 wall+=1201000;serving=packet;await handlers.get('#st-refresh:click')();
 assert.match(el('#st-status').textContent,/Aktuelle Zellbeobachtungen fehlen/);assert.doesNotMatch(el('#st-canvas').innerHTML,/data-storm-id/);
 console.log('PASS actual 31 Dec 14:55Z two-cell packet in dedicated view: real lightning / radar-only distinction, paths, direction and local corridor, no false active category; separately admitted model warning retained in warning map/detail after loss of tracking source; empty/stale honest.');
})().catch(err=>{console.error(err);process.exitCode=1;});

// Future real multi-hazard replay: independent historical station references,
// never convert these into local observations or KONRAD/cell hazard admissions.
const bayersoienRaw=fs.readFileSync(__dirname+'/fixtures/bad-bayersoien-20230826-station-reference.json');
assert.equal(crypto.createHash('sha256').update(bayersoienRaw).digest('hex'),'dddab13e09b2ca3d4b6ffdc41414154d664270c7d780f3380b71696a2b8d1111');
const bayersoien=JSON.parse(bayersoienRaw);assert.match(bayersoien.archiveStatus,/HTTP 403/);
for(const o of bayersoien.observations){
 assert.equal(o.rows.length,10);assert.ok(o.rows.every(r=>r.QN==='3'));
 assert(o.stationMetadata.approxDistanceKm>=7);
 const times=o.rows.map(r=>Date.parse('2023-08-26T'+r.MESS_DATUM.slice(8,10)+':'+r.MESS_DATUM.slice(10,12)+':00Z'));
 assert(times.every((t,i)=>!i||t-times[i-1]===600000));
 if(o.product==='precipitation'){
  const expected={'02708':11.07,'04850':16.38,'02290':17.61}[o.station];
  const lastSix=o.rows.slice(-6);assert(lastSix.every(r=>Number(r.RWS_10)>=0));
  assert.equal(lastSix[0].MESS_DATUM,'202308261340');assert.equal(lastSix.at(-1).MESS_DATUM,'202308261430');
  assert(Math.abs(lastSix.reduce((s,r)=>s+Number(r.RWS_10),0)-expected)<1e-8);
 }else{
  assert(o.rows.every(r=>Number(r.FX_10)>=0));
  assert(Math.abs(Math.max(...o.rows.map(r=>Number(r.FX_10)))*3.6-({'02290':81,'15214':62.28}[o.station]))<1e-8);
 }
}
console.log('PASS independent August 2023 10-minute station verification reference (not a local cell validation; archive missing)');

// Actual 31 Dec 19:25 UTC DWD-MCD source with unavailable Essen. A
// fresh partial packet contains zero MCD objects, not a complete all-clear.
const partial1925=require('./fixtures/mcd-20261231/mesocyclones-1925.json');
const pt1925=partial1925.check.checkedAt;
assert(w.validMcdPacket(partial1925,pt1925));
assert.equal(w.mcdState(partial1925,pt1925).state,'observed');
assert.equal(partial1925.snapshot.radarSites.length,16);
assert.deepEqual(partial1925.snapshot.missingRadarSites,['ESS']);
assert.match(w.mcdObservationCoverageText(partial1925.snapshot),/16\/17 Radarstandorte.*eingeschränkt.*0 Radarobjekte.*keine Entwarnung/);
assert.match(w.mcdObservationCoverageText(mcd.snapshot),/17 Radarstandorte.*1 Radarobjekte/);
assert(!w.mcdObservationCoverageText(mcd.snapshot).includes('eingeschränkt'));
const wrongCoverage={...mcd,snapshot:{...mcd.snapshot,radarSites:mcd.snapshot.radarSites.filter(s=>s!=='ASB'),missingRadarSites:['ASB']}};
assert(!w.validMcdPacket(wrongCoverage,mt)); // object source actually ASB, now unavailable
console.log('PASS actual DWD partial radar packet preserved and restricted coverage/no-all-clear label; unavailable object elevation rejected');
