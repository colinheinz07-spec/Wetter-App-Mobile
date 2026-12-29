'use strict';
const assert=require('node:assert/strict');
const obs=require('../assets/observations.js');
const now=Date.now(),t=Math.floor(now/300000)*300,point=[10.2759,47.3984];
const site=(id,lon,height,value,time=t)=>({id,name:id,lon,lat:point[1],height,time,values:{temp2:value,phase:7,cloud:100}});
const rows=[site('Oberstdorf',10.27588,806,-.3),site('Nachbar',10.35,810,2),site('Berg',10.29,1800,-9),site('Oberstdorf',10.27588,806,3,t-3600)];
const surface={schema:1,product:'DWD-SYNOP-observations',temperatureSensorHeightM:2,generated:t,rows};
const grid={west:10,south:47,step:.5,nx:2,ny:2,scale:.01,missing:-32768};
const pack=values=>{const b=Buffer.alloc(values.length*2);values.forEach((v,i)=>b.writeInt16LE(v,i*2));return b.toString('base64')};
const r1={start:t-600,end:t-300,product:'RY',encoding:'row-rle-v1',rows:[pack([1,200,1,-32768]),pack([2,300])]},r2={start:t-300,end:t,product:'RY',amount:pack([350,0,-32768,100])};
const radar={schema:1,product:'RADOLAN-observed-history',generated:t,grid,intervals:[r1,r2]};
const mapGrid={west:10.27,south:47.4,step:.02,nx:2,ny:2,scale:.1,missing:-32768};
const analysis={schema:1,product:'ruc-surface-map',generated:t,run:t-1200,grid:mapGrid,fields:{temp2:pack([10,20,30,-32768]),dew:pack([5,5,25,-32768]),rh2:pack([980,850,960,-32768]),wind:pack([50,50,150,-32768]),winddir:pack([900,900,1800,-32768])}};
const satellite={schema:1,product:'DWD-METEOSAT-CTH',generated:t,time:t-600,grid:mapGrid,cloud:Buffer.from([0,100,55,255]).toString('base64')};
assert.equal(obs.cellAmount(radar,r1,[10,47]),2);assert.ok(Number.isNaN(obs.cellAmount(radar,r1,[10.5,47])));assert.equal(obs.cellAmount(radar,r1,[10.5,47.5]),3);
assert.equal(obs.cellAmount(radar,r2,[10,47]),3.5);assert.equal(obs.cellAmount(radar,r2,[10.5,47]),0);
// Exact rolling source product; no phase/quality confirmed by addition.
const i32=values=>{const b=Buffer.alloc(values.length*4);values.forEach((v,i)=>b.writeInt32LE(v,i*4));return b.toString('base64')};
const rh={schema:1,product:'RY-rolling-hour',start:t-3600,end:t,amountUnit:'mm',intervalMinutes:60,coverageCount:12,missingIntervalEnds:[],encoding:'row-rle-i32-v1',rows:[i32([1,299,1,-32768]),i32([1,393204,1,0])]};
const radarR={...radar,rollingHour:rh,rollingRy:[{notForClient:true}]};const cr=obs.radarPacket(radarR,now);
assert.equal(cr.rollingRy,undefined);
assert.equal(obs.rollingRawHourAt(cr,[10,47],now).amountMm,2.99);
assert.equal(obs.rollingRawHourAt(cr,[10,47.5],now).amountMm,3932.04);
assert.equal(obs.rollingRawHourAt(cr,[10.5,47],now),null);
assert.equal(obs.rollingRawHourAt(cr,[10.5,47.5],now).amountMm,0);
assert.equal(obs.rollingRawHourAt(cr,[10,47],(t+1201)*1000),null);
assert.equal(obs.radarPacket({...radarR,rollingHour:{...rh,coverageCount:11}},now).rollingHour,undefined);
assert.equal(obs.radarPacket({...radarR,rollingHour:{...rh,missingIntervalEnds:[t]}},now).rollingHour,undefined);
assert.equal(obs.rollingRawHourAt({...cr,rollingHour:{...rh,rows:[i32([1,299]),rh.rows[1]]}},[10,47],now),null);
const utcHour=Math.floor(t/3600)*3600,rw={product:'RW',start:utcHour-3600,end:utcHour,amount:pack([0,5,-32768,10])};
const matching={...radar,intervals:[rw],rollingHour:{...rh,start:utcHour-3600,end:utcHour}};
const ev=obs.radarHourEvidence(matching,[10,47],utcHour*1000);
assert.equal(ev.raw.amountMm,2.99);assert.equal(ev.corrected.amountMm,0);assert.equal(ev.sameWindow,true);assert.equal(ev.raw.phaseConfirmed,false);
assert.equal(obs.radarHourEvidence({...matching,rollingHour:rh},[10,47],now).sameWindow,t===utcHour);
assert.equal(obs.radarHourEvidence(matching,[10,47.5],utcHour*1000).corrected,null);
assert.throws(()=>obs.radarPacket({...radar,intervals:[r1,{...r2,start:r1.start}]},now));
assert.throws(()=>obs.surfacePacket({...surface,generated:t-14400},now));
assert.ok(Number.isNaN(obs.interpolate([rows[2]],point,806,'temp2')));
assert.ok(Number.isNaN(obs.interpolate(rows.slice(0,2),point,1800,'temp2')));
const alias={...rows[0],id:'alternate-feed-id'};
const betweenSites=[10.3059,47.3984];
assert.ok(Number.isNaN(obs.interpolate([rows[0],alias],betweenSites,810,'temp2')),'an alias is not a second independent station');
assert.equal(obs.interpolate([rows[0],alias,rows[1]],betweenSites,810,'temp2'),obs.interpolate(rows.slice(0,2),betweenSites,810,'temp2'));

// Real DWD MW_081's 10min 8.64km/h and distinct 60min 9.36km/h
// quantities are metadata, not one interchangeable maximum. The second
// site below uses a synthetic different window to exercise rejection.
const ga={...rows[0],values:{...rows[0].values,gust:8.64},gustEvidence:{durationMinutes:10,hourlyKmh:9.36}};
const gb={...rows[1],values:{...rows[1].values,gust:14},gustEvidence:{durationMinutes:60,hourlyKmh:14}};
assert.ok(Number.isNaN(obs.interpolate([ga,gb],betweenSites,810,'gust')));
assert.ok(Number.isFinite(obs.interpolate([ga,{...gb,gustEvidence:{durationMinutes:10}}],betweenSites,810,'gust')));
const legacy={...gb};delete legacy.gustEvidence;
assert.ok(Number.isNaN(obs.interpolate([ga,legacy],betweenSites,810,'gust')));
Object.assign(rows[0],ga);Object.assign(rows[1],gb);
rows[0].values.wind=0; // a qualified calm observation is not a missing value
rows[0].windSensorHeightsM={wind:27,gust:27,gustHourly:27};
surface.rows=[...rows,{...rows[0],id:'zz-alias'}, // identical physical site, not another measurement
 {id:'hourly-only',name:'Other station in the same raster cell',lon:10.267,lat:47.404,height:820,time:t,values:{gust:19},gustEvidence:{hourlyKmh:24}},
 {id:'unknown-gust',name:'Unknown gust reporting period',lon:10.264,lat:47.405,height:820,time:t,values:{gust:25}},
 {id:'invalid-gust',name:'Conflicting gust reporting period',lon:10.263,lat:47.405,height:820,time:t,values:{gust:25},gustEvidence:{durationMinutes:60,hourlyKmh:24}},
 {id:'stale-only',name:'Stale station',lon:10.268,lat:47.407,height:820,time:t-4800,values:{wind:99}},
 {id:'future-only',name:'Future station',lon:10.269,lat:47.407,height:820,time:t+3600,values:{wind:88}}];

const oldFetch=global.fetch;global.fetch=async url=>new Response(JSON.stringify(url.includes('analysis-map')?analysis:url.includes('satellite-cloud')?satellite:url.includes('surface')?surface:radar));
(async()=>{try{
 await obs.refresh(null,true);
 assert.equal(obs.phaseAt(point,810,now).code,7);assert.equal(obs.phaseAt(point,1600,now).code,7,'at the station coordinate a coarse terrain mismatch cannot suppress phase');assert.equal(obs.phaseAt([10.281,47.3984],1600,now),null,'reject a mismatched nearby but distinct site');
 assert.equal(obs.localTemperatureSeries(point,810,(t-900)*1000,t*1000).at(-1).temperature,-.3,'direct nearby temperature supports daily high');
 assert.equal(obs.localTemperatureSeries([10.65,47.3984],810,(t-900)*1000,t*1000).length,0,'regional stations cannot establish exact remote daily extrema');
 assert.equal(obs.current(point,810,now).temp2.value,-.3);assert.match(obs.current(point,810,now).temp2.source,/Messstation Oberstdorf/);
 assert.equal(obs.current(point,810,now).temp2.provenance,'station');
 const gDirect=obs.current(point,810,now).gust;assert.equal(gDirect.value,8.64);assert.equal(gDirect.gustInterval,10);assert.match(gDirect.source,/letzten 10 Min/);assert.match(gDirect.source,/Messhöhe 27 m über Grund/);assert.equal(gDirect.sensorHeightM,27);assert.equal(gDirect.nominal10m,false);assert.equal(obs.current(betweenSites,810,now).gust,undefined);
 const between=obs.current([10.3059,47.3984],810,now).temp2;
 assert.ok(Number.isFinite(between.value));
 assert.equal(between.kind,'observation','interpolation retains the internal blend category');
 assert.equal(between.provenance,'spatial','regional input is not a direct measurement');
 assert.equal(obs.mapField('temp2',now).kind,'analysis');assert.equal(obs.mapValue('temp2',[10.29,47.4],now),2);assert.ok(Number.isNaN(obs.mapValue('wind',[10.29,47.42],now)));
 // Click the exact same raster cell as the station, not the station coordinate.
 const sameCell=[10.279,47.3984],differentCell=[10.281,47.3984];
 const rawMap=obs.mapValue('temp2',sameCell,now);
 assert.equal(rawMap,1);
 const cellTemperature=obs.stationCellMeasurements(mapGrid,sameCell,'temp2',now);
 assert.deepEqual(cellTemperature.map(r=>[r.id,r.value,r.time]),[['Oberstdorf',-.3,t*1000]],'station and exact alias collapse; no neighbouring proxy');
 assert.deepEqual(obs.stationCellMeasurements(mapGrid,differentCell,'temp2',now).map(r=>r.id),['Berg'],'a neighbouring cell never borrows Oberstdorf');
 assert.deepEqual(obs.stationCellMeasurements(mapGrid,[10.29,47.42],'temp2',now),[]);
 assert.deepEqual(obs.stationCellMeasurements(mapGrid,[NaN,47.4],'temp2',now),[]);
 assert.deepEqual(obs.stationCellMeasurements({...mapGrid,step:.25},sameCell,'temp2',now),[],'coarse/global cells not interpreted as local station proximity');
 assert.deepEqual(obs.stationCellMeasurements(mapGrid,sameCell,'wind',now).map(r=>r.value),[0],'calm retained, stale/future stations rejected');
 const cellGust=obs.stationCellMeasurements(mapGrid,sameCell,'gust',now);
 assert.equal(cellGust.length,2,'unknown/conflicting intervals are not displayed');
 assert.deepEqual(cellGust.find(r=>r.id==='Oberstdorf'),{id:'Oberstdorf',name:'Oberstdorf',lon:10.27588,lat:point[1],height:806,time:t*1000,value:8.64,intervalMinutes:10,sensorHeightM:27,hourlyKmh:9.36,hourlyHeightM:27});
 assert.equal(cellGust.find(r=>r.id==='hourly-only').value,24);
 assert.equal(cellGust.find(r=>r.id==='hourly-only').intervalMinutes,60);
 assert.deepEqual(obs.stationCellMeasurements(mapGrid,sameCell,'gust',t*1000+75*60000+1),[],'a cached cell is filtered again at actual request time');
 assert.equal(obs.mapValue('temp2',sameCell,now),rawMap,'station readout does not modify numerical raster');

 assert.equal(obs.sampleField(obs.cloudField(now),[10.27,47.4]),0);assert.equal(obs.sampleField(obs.cloudField(now),[10.29,47.4]),100);assert.ok(Number.isNaN(obs.sampleField(obs.cloudField(now),[10.29,47.42])));
 assert.equal(obs.cloudField(now+3600000),null);assert.equal(obs.mapField('temp2',now+7200000).stale,true);assert.equal(obs.mapField('temp2',now+10800000),null);assert.equal(obs.fogAt([10.27,47.4],806,now+7200000),null);
 assert.ok(Math.abs(obs.dewpointFromHumidity(0,100))<.001,'saturated relative humidity yields dewpoint near air temperature');
 assert.ok(obs.dewpointFromHumidity(2,96)>1.4,'near-saturated air yields small dewpoint spread');
 assert.ok(Number.isNaN(obs.dewpointFromHumidity(2,110)),'invalid relative humidity is not accepted');
 assert.equal(obs.fogPotential(2,1.5,96,10),true);assert.equal(obs.fogPotential(2,0,96,10),false);assert.equal(obs.fogPotential(2,1.8,99,25),false);assert.equal(obs.fogPotential(2,NaN,99,5),false);
 assert.equal(obs.fogAt([10.27,47.4],806,now).state,'risk');assert.equal(obs.stationFog({values:{temp2:1,dew:.9,visibility:200,phase:7}}),false);assert.equal(obs.stationFog({values:{fog:1,visibility:200}}),true);assert.equal(obs.stationFog({values:{fog:1,visibility:4500}}),false);
 Object.assign(rows[0].values,{fog:1,visibility:180});
 surface.generated=t+1;
 await obs.refresh(null,true);
 assert.equal(obs.fogAt(point,806,now).rime,false,'subzero fog alone does not confirm rime');
 rows[0].values.fogRime=1;
 surface.generated=t+2;
 await obs.refresh(null,true);
 assert.equal(obs.fogAt(point,806,now).rime,true,'explicit fresh present-weather evidence');
 assert.equal(obs.current(point,1600,now).temp2.value,-.3,'same station keeps measured temperature despite mismatched DEM');
 assert.equal(obs.fogAt(point,1600,now).rime,true,'same station keeps explicit fog report despite mismatched DEM');
 assert.notEqual(obs.fogAt([10.281,47.3984],1600,now)?.state,'observed','valley evidence does not confirm mountain fog');
 const a=obs.accumulation([10,47],(t-600)*1000,t*1000);assert.equal(a.sum,5.5);assert.equal(a.complete,true);
 const b=obs.accumulation([10.5,47],(t-600)*1000,t*1000);assert.equal(b.sum,0);assert.equal(b.complete,false);
 const c=obs.accumulation([10,47],(t-900)*1000,t*1000);assert.equal(c.sum,5.5);assert.equal(c.complete,false);
 const extrema=obs.combineDayTemperature([{time:now-3600000,temperature:3}],[{start:now-7200000,end:now-3600000,temperature:5},{start:now,end:now+3600000,temperature:2}],now);
 assert.equal(extrema.hi,3);assert.equal(extrema.lo,2);assert.equal(extrema.maxHour.observed,true);

 const status=obs.diagnostics(now);
 assert.equal(status.sources.surface.dataTime,t*1000);
 assert.ok(status.sources.surface.publishedAt>status.sources.surface.dataTime,'publishing later is not a newer measurement');
 assert.equal(status.sources.radar.dataTime,t*1000);
 assert.equal(status.sources.analysis.loaded,true);
 assert.equal(status.sources.satellite.loaded,true);
 assert.equal(status.sources.analysis.error,null);
 global.fetch=async url=>url.includes('satellite-cloud')?new Response('unavailable',{status:503}):new Response(JSON.stringify(url.includes('analysis-map')?analysis:url.includes('surface')?surface:radar));
 await obs.refresh(null,true);
 const failed=obs.diagnostics(now);
 assert.match(failed.sources.satellite.error.message,/HTTP 503/,'failed imports must be diagnosable');
 assert.equal(failed.sources.satellite.loaded,true,'last validated snapshot is retained on fetch failure');
 // A mixed-height stations-only raster is retained, but is never
 // silently presented as a verified 10-m quantitative analysis.
 delete require.cache[require.resolve('../assets/observations.js')];
 const mixed=require('../assets/observations.js');
 const gg={west:5.5,south:47,step:.02,nx:481,ny:411,scale:.1,missing:-32768},n=gg.nx*gg.ny;
 const packed=Buffer.alloc(n*2);for(let i=0;i<n;i++)packed.writeInt16LE(50,i*2);
 const mixPacket={...surface,grid:{...gg,fields:{temp2:packed.toString('base64'),wind:packed.toString('base64'),cloud:packed.toString('base64')},times:{temp2:t,wind:t,cloud:t},windHeightProvenance:{stations:3,known:3,minM:10,maxM:27}}};
 global.fetch=async url=>url.includes('surface-observations')?new Response(JSON.stringify(mixPacket)):new Response('no model', {status:404});
 await mixed.refresh(null,true);
 assert.equal(mixed.mapValue('wind',[10,51],now),5);
 assert.equal(mixed.mapField('wind',now).nominal10m,false);
 assert.match(mixed.mapField('wind',now).source,/Messhöhen 10–27 m über Grund/);
 // Exact original air and visibility values from the published DWD SYNOP
 // packet: 100 m alone doesn't identify fog, but Meiningen did report rime.
 delete require.cache[require.resolve('../assets/observations.js')];
 const replay=require('../assets/observations.js');
 const fixture=require('./fixtures/observed-fog-replay-20261203.json').data,tReal=fixture.generated*1000, clock=Date.now;
 try{
  Date.now=()=>tReal;
  global.fetch=async url=>url.includes('surface-observations')?new Response(JSON.stringify(fixture)):new Response('not in replay',{status:404});
  await replay.refresh(null,true);
  const old=replay.fogAt([10.8507,48.18487],550,Date.parse('2026-12-03T08:06:00Z'));
  assert.equal(old?.state,'risk','Lechfeld: 100 m measured but present weather unavailable; no confirmed fog or L2');
  assert.equal(old?.visibility,100);
  const mist=replay.fogAt([9.92481,52.81523],68.5,tReal);
  assert.equal(mist?.state,'risk','Bergen: MIST reported at 1000 m, not confirmed FOG');
  assert.equal(mist?.visibility,1000);
  const rime=replay.fogAt([10.37714,50.56113],453,Date.parse('2026-12-03T08:06:00Z'));
  assert.equal(rime?.state,'observed','Meiningen explicit current fog and rime remains confirmed');
  assert.equal(rime?.rime,true);
  assert.equal(rime?.visibility,120);
  const dissipating=replay.fogAt([10.37714,50.56113],453,tReal);
  assert.equal(dissipating?.state,'risk','Meiningen: report now FOG but measured 1540 m; no stale rime attribution');
  assert.equal(dissipating?.visibility,1540);
  const zinnwald=replay.fogAt([13.75161,50.73135],877,tReal);
  assert.equal(zinnwald?.state,'observed','Zinnwald explicit fog remains confirmed');
  assert.equal(zinnwald?.rime,false);
  assert.equal(zinnwald?.visibility,110);
  assert.ok(!replay.fogStations(tReal).some(r=>r.id==='10238'),'station list confirms explicit fog only');
 }finally{Date.now=clock;}
 console.log('PASS: direct near-station snowfall and frost, height checks, missing cells, disjoint RADOLAN intervals, actual high replaces expired forecast');
 }finally{global.fetch=oldFetch;}})().catch(e=>{console.error(e);process.exitCode=1});
{const obs=require('../assets/observations.js'),end=1798385400,grid={west:7,south:50,step:.01,nx:2,ny:2,scale:.01,missing:-32768},q={schema:1,product:'RY-RW-isolated-crosscheck',end,history:[[0,end-1800,1111,10,2,end-4200]],cells:[[0,end-1800,1111,10,2,end-4200,248]]};
 const packet={schema:1,product:'RADOLAN-observed-history',generated:end+60,grid,intervals:[],radarQuality:q};
 const d=obs.radarPacket(packet,(end+60)*1000),e=obs.radarQualityEvidence(d,[7,50],end*1000,29.76,(end+60)*1000);
 assert.equal(e.rawMm,11.11);assert.equal(e.rwMm,.1);assert.equal(e.matchedEnd,(end-1800)*1000);
 assert.equal(obs.radarQualityEvidence(d,[7.01,50],end*1000,29.76,(end+60)*1000),null);
 assert.equal(obs.radarQualityEvidence(d,[7,50],end*1000-300000,29.76,(end+60)*1000),null);
 assert.equal(obs.radarQualityEvidence(d,[7,50],end*1000,28.76,(end+60)*1000),null);
 const invalid=obs.radarPacket({...packet,radarQuality:{...q,cells:[[0,end-1800,1111,100,2,end-4200,248]]}},(end+60)*1000);
 assert.equal(invalid.radarQuality,undefined);assert.deepEqual(invalid.intervals,[]);
 console.log('PASS: optional RY/RW quality, exact pixel/scan/rate, malformed crosscheck discarded without losing observations');}
{
 const o=require('../assets/observations.js'),f=require('./fixtures/station-precipitation-20261229.json'),g=f.radarComparison.grid,source={sourceFile:f.source.split('/').at(-1),retrievedAt:f.retrievedAt},rr={...f.cases.hourPositive.expected,...source},ref={start:rr.start*1000,end:rr.end*1000},now=ref.end+35*60000,point=[rr.lon,rr.lat];
 const q=records=>({schema:1,product:'DWD-SYNOP-station-water-equivalent',amountUnit:'mm',quality:'unverified-national-SYNOP',warningEligible:false,records});
 const data=records=>({generated:now/1000,stationPrecipitation:q(records)});
 const v=o.stationGaugeEvidence(data([rr]),g,point,ref,now);assert.deepEqual(v,{amountMm:2,distanceKm:0,coverage:'reported-hour',...ref});
 // The exact independent RY row and gauge-adjusted RW row both measure
 // substantially less than this actual station. This does not prove which
 // source caused the discrepancy or support a heavy-rain warning.
 const rowAt=(s,width)=>{const b=Buffer.from(s,'base64');let pos=0,read=width===4?i=>b.readInt32LE(i):i=>b.readInt16LE(i);for(let i=0;i<b.length;i+=width*2){const n=read(i),x=read(i+width);if(f.radarComparison.x>=pos&&f.radarComparison.x<pos+n)return x*g.scale;pos+=n}return NaN};
 assert.equal(f.radarComparison.raw.start,rr.start);assert.equal(f.radarComparison.rw.end,rr.end);
 assert.equal(rowAt(f.radarComparison.raw.row,4),.23);assert.equal(rowAt(f.radarComparison.rw.row,2),.2);
 assert.equal(o.stationGaugeEvidence(data([rr]),g,[rr.lon+.02,rr.lat],ref,now),null,'different cell');
 assert.equal(o.stationGaugeEvidence(data([rr]),g,point,{start:ref.start+300000,end:ref.end+300000},now),null,'different interval');
 const parts=Array.from({length:6},(_,i)=>({lon:rr.lon,lat:rr.lat,height:rr.height,amountMm:.2,durationMinutes:10,sensorHeightM:1,start:rr.start+i*600,end:rr.start+(i+1)*600,...source}));
 assert.equal(o.stationGaugeEvidence(data(parts),g,point,ref,now).coverage,'six-measured-intervals');
 assert.ok(Math.abs(o.stationGaugeEvidence(data(parts),g,point,ref,now).amountMm-1.2)<1e-9);
 assert.equal(o.stationGaugeEvidence(data([...parts,rr]),g,point,ref,now).amountMm,2,'no addition of overlapping direct hour and six 10-minute intervals');
 assert.equal(o.stationGaugeEvidence(data(parts.slice(0,5)),g,point,ref,now),null,'no missing-to-zero');
 assert.equal(o.stationGaugeEvidence(data([...parts.slice(0,5),{...parts[5],sensorHeightM:1.5}]),g,point,ref,now),null,'same sensor context');
 assert.equal(o.stationGaugeEvidence(data([{...rr,retrievedAt:now/1000+60}]),g,point,ref,now),null,'not yet retrieved');
 assert.equal(o.stationGaugeEvidence(data([rr,rr]),g,point,ref,now),null,'duplicate malformed record');
 assert.equal(o.stationGaugeEvidence(data([{...rr,amountMm:-.1}]),g,point,ref,now),null,'trace not numeric zero');
 assert.equal(o.stationGaugeEvidence(data([rr]),g,point,ref,ref.end+96*60000),null,'old reference cannot look current');
 const packet={schema:1,product:'DWD-SYNOP-observations',generated:now/1000,rows:[{id:'p',name:'p',lon:7,lat:50,height:1,time:now/1000,values:{temp2:1}}]};
 assert.equal(o.surfacePacket({...packet,stationPrecipitation:q([rr,rr])},now).stationPrecipitation,undefined);
 assert.equal(o.surfacePacket({...packet,stationPrecipitation:q([rr])},now).stationPrecipitation.records.length,1);
 console.log('PASS actual DWD gauge 2.0mm vs same exact cell/window RY 0.23mm and RW 0.2mm, additive optional source, six exact station intervals only, no warning promotion');
}
