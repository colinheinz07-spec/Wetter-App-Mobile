const assert=require('node:assert/strict');
const w=require('../assets/national-warnings.js');
const t=100000;
assert.equal(w.alertStage({start:t-100,end:t+48*3600},t),'active');
assert.equal(w.alertStage({start:t+6*3600,end:t+30*3600},t),'active');
assert.equal(w.alertStage({start:t+24*3600,end:t+30*3600},t),'upcoming');
assert.equal(w.alertStage({start:t+72*3600,end:t+80*3600},t),'upcoming');
assert.equal(w.alertStage({start:t+4*86400,end:t+5*86400},t),null);
assert.equal(w.alertStage({start:t-100,end:t},t),null);
assert.equal(w.alertStage({start:t-100,end:t+100,possible:true},t),'risk');
assert.equal(w.modelStage(11),'active');assert.equal(w.modelStage(14),'active');
assert.equal(w.modelStage(22),'risk');assert.equal(w.modelStage(1),'risk');
assert.equal(w.modelStage(255),null);assert.equal(w.modelStage(0),null);
assert.equal(w.timedStage(12,t+43200,t+50000,t),'upcoming');
assert.equal(w.timedStage(12,t+43201,t+50000,t),'upcoming');
assert.equal(w.timedStage(12,t+43201,t+50000,t,true),'risk');
assert.deepEqual(w.upcomingPacketBounds({periods:[{end:t+64800}]},t),[t,t+64800]);
assert.equal(w.timedStage(2,t+3600,t+7200,t),'risk');
assert.equal(w.timedStage(12,t-1,t+1,t),'active');
assert.equal(w.timedStage(12,t-100,t,t),null);
assert.deepEqual(w.radarHazards(.1,4),[{kind:'ice',level:2}]);
assert.deepEqual(w.radarHazards(.1,255),[]);
assert.deepEqual(w.radarHazards(0,4),[]);
// Intensity is not phase evidence. The identical gate serves map, legend and tap detail.
for(const phase of [null,undefined,0,1,8,255])for(const rate of [15,30,60,100])assert.deepEqual(w.radarHazards(rate,phase),[]);
for(const [kind,phase] of [['snow',7],['mixed',6],['hail',9]])for(const [rate,level] of [[15,1],[30,2],[60,3]])assert.deepEqual(w.radarHazards(rate,phase),[{kind,level}]);
{const p=(start,c)=>({start,end:start+3600,decoded:{freezing:Uint8Array.from(c)},warningVersion:3});const ps=[p(t-1800,[12,0,0]),p(t+1800,[12,12,1]),p(t+5400,[0,12,1]),p(t+46800,[12,0,12])];assert.deepEqual([...w.timedGrid(ps,'freezing',3,t,'active',t,t+1).hazard],[2,0,0]);assert.deepEqual([...w.timedGrid(ps,'freezing',3,t,'upcoming',t,t+86400).hazard],[2,2,2]);assert.deepEqual([...w.timedGrid(ps,'freezing',3,t,'risk',t,t+86400).hazard],[0,0,1]);assert.deepEqual([...w.timedGrid(ps,'freezing',3,t,'risk',t+43200,t+86400,undefined,true).hazard],[2,0,2]);}
const smallGrid={west:7,south:50,step:.02,nx:3,ny:2};
const smallPeriod=(start,code,temp)=>{const b=Buffer.alloc(12);for(let i=0;i<6;i++)b.writeInt16LE(temp*10,i*2);return {start,end:start+10800,decoded:{frost:Uint8Array.from([code,code,0,code,0,0])},metricValues:{frost:b.toString('latin1')}}};
const merged=w.groupWarnings([smallPeriod(t,11,-1),smallPeriod(t+10800,12,-6),smallPeriod(t+21600,0,2),smallPeriod(t+32400,11,-3)],smallGrid,'frost',0,'active');
assert.equal(merged.length,2);assert.equal(merged[0].end,t+21600);assert.equal(merged[0].code,12);assert.match(merged[0].summary,/-6 bis -1 °C/);
assert.doesNotMatch(merged[0].summary,/Umkreis/);
// Same connected warning extends into other regions; their extrema must
// never contaminate actual local numbers (Westerwald versus mountains).
const local=(start,temps)=>{const p=smallPeriod(start,11,0),b=Buffer.alloc(12);temps.forEach((v,i)=>b.writeInt16LE(v*10,i*2));p.metricValues.frost=b.toString('latin1');return p};
const localEvent=w.groupWarnings([local(t,[-1,-15,0,-12,0,0]),local(t+10800,[-3,-14,0,-11,0,0])],smallGrid,'frost',0,'active')[0];
assert.match(localEvent.summary,/-3 bis -1 °C/);assert.doesNotMatch(localEvent.summary,/-15|-12/);
const amountPeriod=(start,k,v,version=2)=>{const b=Buffer.alloc(12);for(let i=0;i<6;i++)b.writeInt16LE(v*10,i*2);return {start,end:start+10800,metricVersion:version,decoded:{[k]:Uint8Array.from([11,11,0,0,0,0])},metricValues:{[k]:b.toString('latin1')}}};
const oldSnow=w.groupWarnings([amountPeriod(t,'snow',2),amountPeriod(t+10800,'snow',3)],smallGrid,'snow',0,'active')[0];
assert.match(oldSnow.summary,/nicht ausreichend berechenbar/,'an old snapshot without uncertainty data must not claim exact snowfall');
const modelSnow=(start,lo,hi)=>{const p=amountPeriod(start,'snow',hi);p.metricValues.snowMin=amountPeriod(start,'snowMin',lo).metricValues.snowMin;p.metricValues.snowMax=amountPeriod(start,'snowMax',hi).metricValues.snowMax;return p;};
const rangeSnow=w.groupWarnings([modelSnow(t,1,3),modelSnow(t+10800,0,2)],smallGrid,'snow',0,'active')[0];
assert.match(rangeSnow.summary,/1 bis 5 cm/,'fresh snow uses the sum of independent model min/max values for the exact clicked cell');
assert.match(rangeSnow.summary,/Modellwerte/,'uncertainty range is not claimed as an observation');
const traceSnow=w.groupWarnings([modelSnow(t,0,0)],smallGrid,'snow',0,'active')[0];
assert.doesNotMatch(traceSnow.summary,/0 cm/,'a trace-snow warning must not report an exact zero snowfall');
assert.match(traceSnow.summary,/kein messbarer Neuschneezuwachs/);
assert.match(w.groupWarnings([amountPeriod(t,'rain',21),amountPeriod(t+10800,'rain',22)],smallGrid,'rain',0,'active')[0].summary,/43 l\/m²/);
assert.doesNotMatch(w.groupWarnings([amountPeriod(t,'snow',12,1)],smallGrid,'snow',0,'active')[0].summary,/12 cm/);
assert.match(w.groupWarnings([amountPeriod(t,'durationrain',30,1)],smallGrid,'durationrain',0,'active')[0].summary,/keine verfügbaren Modellwerte/);
const ice=amountPeriod(t,'ice',0);ice.metricValues.iceCause=amountPeriod(t,'iceCause',3).metricValues.iceCause;
assert.match(w.groupWarnings([ice],smallGrid,'ice',0,'active')[0].summary,/überfrierende Nässe, Schneeglätte/);
{
 const grid={west:10.62,south:52.12,step:.02,nx:1,ny:1};
 const from=1796605200-7200;
 const hourly=(start,values,codes=[11,11,11])=>({
  start,end:start+10800,warningVersion:3,metricVersion:2,decoded:{ice:Uint8Array.of(11)},
  hourlyDecoded:{ice:values.map((v,i)=>{const b=Buffer.alloc(2);b.writeInt16LE(v*10);return{code:Uint8Array.of(codes[i]),value:b.toString('latin1')}})}
 });
 const first=hourly(from,[1,1,9]),second=hourly(from+10800,[9,9,9]);
 const [event]=w.groupWarnings([first,second],grid,'ice',0,'active',from+1);
 assert.equal(event.code,11);assert.equal(event.start,from);assert.equal(event.end,from+21600);
 assert.deepEqual(event.causePhases,[{start:from,end:from+7200,cause:1},{start:from+7200,end:from+21600,cause:9}]);
 assert.match(w.renderCausePhases(event,'active'),/Warnung gilt durchgehend/);
 assert.match(w.renderCausePhases(event,'risk'),/Modellpotenzial, keine Warnung/);
 const [constant]=w.groupWarnings([hourly(from,[1,1,1])],grid,'ice',0,'active',from+1);
 assert.equal(w.renderCausePhases(constant,'active'),'');
 for(const p of [hourly(from+10800,[9,0,9]),hourly(from+10800,[9,9,9],[11,254,11])]){
  const [unresolved]=w.groupWarnings([first,p],grid,'ice',0,'active',from+1);
  assert.equal(unresolved.end,from+21600,'unknown cause must not truncate an existing warning');
  assert.equal(w.renderCausePhases(unresolved,'active'),'','unknown cause or 3h fallback must not fabricate a chronology');
 }
 const gap=w.groupWarnings([hourly(from,[1,1,9],[11,0,11])],grid,'ice',0,'upcoming',from-1);
 assert.equal(gap.length,2,'a genuine missing hazard hour must not be joined');
 assert.ok(gap.every(e=>!w.renderCausePhases(e,'upcoming')));
}

const storm=amountPeriod(t,'storm',0);for(const [k,v] of [['stormwind',85],['stormrain',32],['stormhour',19],['hail',1]]){const p=amountPeriod(t,k,v);storm.metricValues[k]=p.metricValues[k];storm.decoded[k]=p.decoded[k]}
const stormSummary=w.groupWarnings([storm],smallGrid,'storm',0,'active')[0].summary;
assert.match(stormSummary,/85 km\/h/);assert.match(stormSummary,/Hagel möglich/);assert.match(stormSummary,/19 l\/m² in einer Stunde/);
assert.equal(w.fresh({schema:1,generated:t-1300},1200,t),false);
const outer=[[5,50],[8,50],[8,52],[5,52],[5,50]],hole=[[6,50.5],[7,50.5],[7,51.5],[6,51.5],[6,50.5]];
assert.equal(w.inPolygons([5.5,50.5],[[outer,hole]]),true);
assert.equal(w.inPolygons([6.5,51],[[outer,hole]]),false);
assert.equal(w.officialKind({event:'LEICHTER SCHNEEFALL'}),'snow');
assert.equal(w.officialKind({event:'WINDBÖEN'}),'wind');
assert.equal(w.officialKind({event:'STARKREGEN'}),'rain');
assert.equal(w.officialKind({event:'GEFRIERENDER REGEN'}),'ice');
assert.equal(w.officialKind({event:'GLÄTTE'}),'ice');
assert.equal(w.officialKind({event:'FROST'}),'frost');
assert.equal(w.officialKind({event:'SCHWERES GEWITTER'}),'storm');
assert.notEqual(w.warningGlyph('snow'),w.warningGlyph('rain'));
const freezingGlyph=w.warningGlyph('freezing');assert.match(freezingGlyph,/class="wx-ice-warning"/);assert.match(freezingGlyph,/polygon points="7.5,2 13.5,12.392 1.5,12.392" fill="#fff" stroke="#d52229"/);assert.match(freezingGlyph,/stroke="#151515"/);assert.doesNotMatch(freezingGlyph,/#f8d349/);
for(let level=1;level<=5;level++){assert.equal(w.warningGlyph('storm',level).includes('wx-storm-warning'),level>=3);assert.match(w.warningGlyph('wind',level),new RegExp('fill="'+(level===1?'#ffffff':'#d51f32')+'"'));}assert.doesNotMatch(w.warningGlyph('storm'),/wx-storm-warning/);
const candidates=w.markerCandidates(),polygon=[[outer,hole]];
for(const event of ['FROST','SCHNEEFALL','WINDBÖEN','STARKREGEN'])w.collectOfficialMarkers(candidates,{event,level:2,polygons:polygon});
const markers=w.selectMarkers(candidates);
assert.ok(markers.length&&markers.length<=36);
assert.equal(new Set(markers.map(x=>x.kind)).size,4,'Every hazard type appears when there is room');
for(let i=0;i<markers.length;i++){assert.ok(w.inPolygons(markers[i].p,polygon),'Marker is within true warning polygon and not inside a hole');for(let j=0;j<i;j++)assert.ok(Math.hypot(markers[i].x-markers[j].x,markers[i].y-markers[j].y)>=54,'Markers may not overlap');}
assert.match(w.markerMarkup(markers[0]),/data-warning-kind=/);
const ps=[{start:t-100,end:t+10700},{start:t+30000,end:t+40800},{start:t+90000,end:t+100800}];
assert.deepEqual(w.pickPeriods({periods:ps},t,'all'),ps.slice(0,2));
assert.deepEqual(w.pickPeriods({periods:ps},t,'0-6'),ps.slice(0,1));
assert.deepEqual(w.pickPeriods({periods:ps},t,'6-12'),ps.slice(1,2));
assert.deepEqual(w.pickPeriods({periods:ps},t,'now'),ps.slice(0,1));
assert.deepEqual(w.eventsInWindow(merged,[{start:t+10800,end:t+21600}]),merged.slice(0,1));
assert.equal(w.eventsInWindow(merged,[{start:t+10800,end:t+21600}])[0].start,t);
assert.deepEqual([2,3,4,5,6,7,9,10,0,1,8,255].map(w.radarKind),['rain','rain','freezing','freezing','mixed','snow','hail','hail','precip','precip','precip','precip']);
const radarPhase={time:1234567,grid:smallGrid,raw:String.fromCharCode(7,3,6,4,9,255)};
assert.equal(w.radarPhaseCode(radarPhase,[7,50],1234567),7);
assert.equal(w.radarPhaseCode(radarPhase,[7,50],1234567+300001),null);
require('../assets/basemap.js');require('../assets/geography.js');
const geo=w.mapGeometry(global.WEATHER_BASEMAP,global.WEATHER_EXTRA_GEO);
assert.ok(geo.outline.length>10000&&geo.states.length>10000,'Standalone Germany geometry is complete');
assert.equal(geo.districts.length,401);
assert.ok(geo.neighbors.length>1000);
assert.equal(w.districtAt(geo,[7.95,50.65]).name,'Westerwaldkreis');
assert.equal((w.gridContour(Uint8Array.from([1,1,1,1]),2,2,1).match(/M/g)||[]).length,1,'Adjacent cells share one seamless polygon');
assert.equal((w.gridContour(Uint8Array.from([1,1,1,1,0,1,1,1,1]),3,3,1).match(/M/g)||[]).length,2,'Polygon preserves interior hole');
assert.equal((w.gridContour(Uint8Array.from([1,0,0,1]),2,2,1).match(/M/g)||[]).length,2,'Diagonal cells do not invent a connecting area');
for(const [width,height] of [[320,420],[390,420],[768,600]]){
 const scale=Math.min(width/w.MAP_W,height/w.MAP_H),[x,y]=w.project(13.4,52.52);
 const p=w.unproject(x*scale+(width-w.MAP_W*scale)/2,y*scale+(height-w.MAP_H*scale)/2,width,height);
 assert.ok(Math.abs(p[0]-13.4)<1e-8&&Math.abs(p[1]-52.52)<1e-8,'Correct tap coordinates on letterboxed map');
 const original=w.mapView(),from=[width*.58,height*.48],to=[width*.47,height*.57],anchor=w.mapPoint(original,...from,width,height),zoomed=w.zoomMap(original,3,from,to,width,height),held=w.mapPoint(zoomed,...to,width,height);
 assert.ok(Math.abs(anchor[0]-held[0])<1e-8&&Math.abs(anchor[1]-held[1])<1e-8,'Pinch keeps geographic anchor even when fingers move');
 const panned=w.panMap(zoomed,15,-12,width,height);assert.notEqual(panned.cx,zoomed.cx);assert.notEqual(panned.cy,zoomed.cy);
 const edge=w.panMap(zoomed,100000,100000,width,height);assert.equal(edge.x,0);assert.equal(edge.y,0);
 assert.equal(w.mapView(50).zoom,w.MAX_ZOOM);assert.equal(w.mapView(.5).zoom,1);
}
assert.match(require('node:fs').readFileSync('assets/national-map.svg','utf8'),/viewBox="0 0 600 780"/);
// Simulate a WebView without an initialized main app, canvas context,
// ResizeObserver or a working fetch. The ground map must already exist.
const vm=require('node:vm'),fs=require('node:fs'),elements=new Map(),handlers=new Map();
const el=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',classList:{contains:()=>false},querySelector:el,querySelectorAll:s=>id==='national-warning'&&s==='[data-nw-stage]'?['active','upcoming','risk'].map(k=>Object.assign(el('tab-'+k),{dataset:{nwStage:k}})):[],addEventListener(e,fn){handlers.set(id+':'+e,fn)},setAttribute(k,v){this[k]=v},getBoundingClientRect:()=>({width:390,height:420,left:0,top:0}),style:{setProperty(){}}});return elements.get(id)};
const mobile=vm.createContext({document:{getElementById:el,documentElement:{dataset:{theme:'light'}}},setInterval(){},setTimeout,clearTimeout,console,Date,AbortController,TextDecoder,atob,WEATHER_BASEMAP:global.WEATHER_BASEMAP,WEATHER_EXTRA_GEO:global.WEATHER_EXTRA_GEO});
vm.runInContext(fs.readFileSync('assets/national-warnings.js','utf8'),mobile);
assert.match(el('national-warning').innerHTML,/src="assets\/national-map.svg"/);
assert.match(el('#nw-canvas').innerHTML,/<path d="M/,'Immediate independent SVG overlay before fetch');
const canvas=el('#nw-canvas'),zoomLabel=el('#nw-zoom-level');
assert.equal(canvas.viewBox,'0 0 600 780');handlers.get('#nw-zoom-plus:click')();assert.equal(zoomLabel.textContent,'1.6×');assert.notEqual(canvas.viewBox,'0 0 600 780');
handlers.get('#nw-zoom-reset:click')();assert.equal(canvas.viewBox,'0 0 600 780');
const touch=(a,b)=>({touches:[{clientX:a,clientY:210},{clientX:b,clientY:210}],cancelable:true,preventDefault(){}});
handlers.get('#nw-canvas:touchstart')(touch(155,235));handlers.get('#nw-canvas:touchmove')(touch(115,275));assert.equal(zoomLabel.textContent,'2×');
handlers.get('#nw-canvas:touchend')({touches:[]});const box=canvas.viewBox;handlers.get('#nw-canvas:touchstart')({touches:[{clientX:190,clientY:210}]});handlers.get('#nw-canvas:touchmove')({touches:[{clientX:220,clientY:240}],cancelable:true,preventDefault(){}});assert.notEqual(canvas.viewBox,box,'One-finger drag on zoomed map');
handlers.get('#nw-canvas:touchend')({touches:[]});handlers.get('#nw-zoom-reset:click')();assert.equal(canvas.viewBox,'0 0 600 780');
assert.equal(el('#nw-popup').hidden,true);
assert.doesNotMatch(el('national-warning').innerHTML,/id="nw-list"/);
// Inject independent sources and exercise the real refresh and map click code.
(async()=>{
 const now=Math.floor(Date.now()/1000),grid={west:5.5,south:47,step:.02,nx:481,ny:411};
 const frost=Buffer.alloc(grid.nx*grid.ny),empty=Buffer.alloc(frost.length),metric=Buffer.alloc(frost.length*2);for(let i=0;i<frost.length;i++)metric.writeInt16LE(-32768,i*2);for(let y=130;y<=170;y++)for(let x=105;x<=145;x++){const i=y*grid.nx+x;frost[i]=12;metric.writeInt16LE(x<125?-40:-20,i*2)}
 const layers=Object.fromEntries(['frost','wind','heat','fog','snow','freezing','ice','rain','storm'].map(k=>[k,(k==='frost'?frost:empty).toString('base64')]));
 const metrics={frost:metric.toString('base64')},model={schema:1,generated:now,grid,models:[],periods:[{start:now-300,end:now+10500,layers,metrics},{start:now+10500,end:now+21300,layers,metrics},{start:now+32100,end:now+42900,layers,metrics}]};assert.equal(w.validRisk(model),true);
 let cells=[{id:'test',point:[8,50],polygons:[[[7.98,49.98],[8.02,49.98],[8.02,50.02],[7.98,50.02]]],path:[],lightning:5,speedKmh:42,rainFlag:2,rainMm:22,rainMinutes:30}];
 const wg={west:5.5,south:47,step:.04,nx:241,ny:206},wf=Buffer.alloc(wg.nx*wg.ny),we=Buffer.from(wf);for(let y=65;y<=85;y++)for(let x=52;x<=72;x++)wf[y*wg.nx+x]=11;
 const wl=Object.fromEntries(Object.keys(layers).map(k=>[k,(k==='frost'?wf:we).toString('base64')]));
 const watch={schema:1,generated:now,grid:wg,models:[],periods:[{start:now+90000,end:now+100800,layers:wl}]};
 // A cold start during an outage can still report the last validated
 // packet timestamp without decoding its warning geometry.
 const respond=d=>({ok:true,arrayBuffer:async()=>Uint8Array.from(Buffer.from(JSON.stringify(d))).buffer});
 const lastPublished=now-6*3600;
 mobile.fetch=async url=>{
  if(!url.includes('national-risks.json.gz'))throw Error('observation unavailable');
  return respond({...model,generated:url.includes('mobile-warning-data')?lastPublished:lastPublished-3600});
 };
 await handlers.get('#nw-refresh:click')();
 const stamp=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(lastPublished*1000));
 assert.match(el('#nw-map-status').textContent,/Datenimport verzögert.*letztes Warnpaket.*Keine Entwarnung/);
 assert.ok(el('#nw-map-status').textContent.includes(stamp),'older fallback must not replace the primary timestamp');
 assert.doesNotMatch(canvas.innerHTML,/data-warning-kind="frost"/,'do not render stale model warnings');
 const diagnostic=el('#nw-map-status').textContent;
 mobile.fetch=async url=>{
  if(!url.includes('national-risks.json.gz'))throw Error('observation unavailable');
  return respond(url.includes('mobile-warning-data')?{...model,generated:now+600}:{...model,generated:now-7200,grid:{...grid,nx:1}});
 };
 await handlers.get('#nw-refresh:click')();
 assert.equal(el('#nw-map-status').textContent,diagnostic,'future or malformed timestamp must not replace real last publication');
 console.log('PASS: stale packet timestamp is diagnostic metadata only');
 // The brief degraded/fallback path may use a different grid. A late
 // CDN response with finer, older geometry must not undo newer evidence.
 const coarseGrid={west:5.5,south:47,step:.05,nx:193,ny:165};
 const coarseLayers=Object.fromEntries(Object.keys(layers).map(k=>[k,Buffer.alloc(coarseGrid.nx*coarseGrid.ny).toString('base64')]));
 const coarse={...model,grid:coarseGrid,generated:now-10,models:[{model:'GFS',run:now-3600}],periods:model.periods.map(p=>({start:p.start,end:p.end,layers:coarseLayers}))};
 const fine={...model,generated:now-70,models:[{model:'ICON-D2',run:now-7200}]};
 const installPacket=d=>{mobile.fetch=async url=>{if(!url.includes('national-risks.json.gz'))throw Error('observation unavailable');return respond(d)};};
 installPacket(coarse);await handlers.get('#nw-refresh:click')();
 assert.match(el('#nw-sources').textContent,/GFS/);
 installPacket(fine);await handlers.get('#nw-refresh:click')();
 assert.match(el('#nw-sources').textContent,/GFS/,'an older finer packet must not replace a newer accepted publication');
 assert.doesNotMatch(canvas.innerHTML,/data-warning-kind="frost"/,'do not resurrect older warning geometry');
 installPacket({...fine,generated:coarse.generated});await handlers.get('#nw-refresh:click')();
 assert.match(el('#nw-sources').textContent,/ICON-D2/,'prefer finer only when the publication time ties');
 installPacket({...coarse,generated:now-5});await handlers.get('#nw-refresh:click')();
 assert.match(el('#nw-sources').textContent,/GFS/,'a newer degraded publication must still be shown');
 installPacket({...fine,generated:now-3,models:[{model:'ICON-D2',run:now-3600},{model:'GFS',run:now-3600}]});
 await handlers.get('#nw-refresh:click')();
 assert.match(el('#nw-map-status').textContent,/Im Modell-Warnpaket fehlt: IFS.*Keine Entwarnung/);
 assert.match(canvas.innerHTML,/data-warning-kind="frost"/,'partial source coverage does not change current warning geometry');
 installPacket({...fine,generated:now-2,models:[{model:'ICON-D2',run:now-3600},{model:'GFS',run:now-3600},{model:'IFS',run:now-3600}]});
 await handlers.get('#nw-refresh:click')();
 assert.doesNotMatch(el('#nw-map-status').textContent,/Modell-Warnpaket fehlt: IFS/);
 console.log('PASS: warning publication ordering and explicit missing-family status');
 const urls=[];mobile.fetch=async url=>{urls.push(url);const d=url.includes('storm-tracks.json')?{schema:1,generated:now,observed:now-300,cells}:url.includes('national-risks.json.gz')?model:url.includes('national-watches.json.gz')?watch:null;if(!d)throw Error('Unexpected request '+url);return {ok:true,arrayBuffer:async()=>Uint8Array.from(Buffer.from(JSON.stringify(d))).buffer}};
 await handlers.get('#nw-refresh:click')();
 assert.doesNotMatch(canvas.innerHTML,/data-storm-id="test"/);
 assert.doesNotMatch(el('#nw-type-tiles').innerHTML,/data-nw-kind="storm"|data-nw-kind="stormrain"|data-nw-kind="rain"/,'A cell-only signal is not an admitted warning');
 assert.match(canvas.innerHTML,/data-warning-kind="frost"/);
 // The earlier synthetic pinch suppresses subsequent clicks for 450 ms.
 await new Promise(resolve=>setTimeout(resolve,500));
 const tap=(kind,dataset)=>{const [x,y]=w.project(8,50),scale=Math.min(390/w.MAP_W,420/w.MAP_H);handlers.get('#nw-canvas:click')({clientX:x*scale+(390-w.MAP_W*scale)/2,clientY:y*scale+(420-w.MAP_H*scale)/2,target:{closest:s=>s===kind?{dataset}:null}})};
 tap('[data-storm-id]',{stormId:'test'});assert.equal(el('#nw-popup').hidden,false);assert.doesNotMatch(el('#nw-detail').innerHTML,/42 km\/h|Storm Tracking/);
 handlers.get('#nw-close:click')();assert.equal(el('#nw-popup').hidden,true);assert.equal(el('#nw-detail').innerHTML,'');
 assert.match(el('#nw-type-tiles').innerHTML,/data-nw-kind="frost"/);
 handlers.get('#nw-type-tiles:click')({target:{closest:()=>({dataset:{nwKind:'frost'}})}});
 tap('[data-warning-kind]',{warningLon:'8',warningLat:'50'});assert.match(el('#nw-detail').innerHTML,/Leichter Frost · L1/);assert.match(el('#nw-detail').innerHTML,/Aktive Modellwarnprognose/);
 assert.match(el('#nw-detail').innerHTML,/Am ausgewählten Ort wird Luftfrost erwartet/);assert.match(el('#nw-detail').innerHTML,/-2 °C/);assert.doesNotMatch(el('#nw-detail').innerHTML,/-4 bis/);assert.match(canvas.innerHTML,/class="nw-districts"/);
 assert.equal((el('#nw-detail').innerHTML.match(/Leichter Frost · L1/g)||[]).length,1);
 assert.doesNotMatch(canvas.innerHTML,/data-storm-id="test"/);
 await handlers.get('tab-upcoming:click')();
 assert.match(el('#nw-type-tiles').innerHTML,/data-nw-kind="frost"/);
 tap('[data-warning-kind]',{warningLon:'8',warningLat:'50'});assert.match(el('#nw-detail').innerHTML,/Leichter Frost · L1/);
 assert.match(el('#nw-detail').innerHTML,/erwartet/);
 await handlers.get('tab-risk:click')();await handlers.get('#nw-time:change')({target:{value:'24-96'}});
 tap('[data-warning-kind]',{warningLon:'8',warningLat:'50'});assert.match(el('#nw-detail').innerHTML,/Möglichkeit/);assert.match(el('#nw-detail').innerHTML,/Prognostiziertes Risiko/);
 handlers.get('tab-active:click')();assert.equal(el('#nw-popup').hidden,true);
 tap('[data-storm-id]',{stormId:'test'});cells=[];await handlers.get('#nw-refresh:click')();assert.doesNotMatch(canvas.innerHTML,/data-storm-id="test"/);assert.doesNotMatch(el('#nw-detail').innerHTML,/42 km\/h/);
 assert.equal(urls.filter(u=>!u.includes('publication.json')).length,5);assert.equal(urls.filter(u=>u.includes('publication.json')).length,2,'two bounded pointer checks, no extra data requests');assert.ok(urls.every(url=>!url.includes('official')&&!url.includes('Warnungen_Gemeinden')));
 console.log('PASS: warning map, zoom, tap-only detail, close, forecast markers, cell-only signals excluded from warning map and no official API');
})().catch(e=>{console.error(e);process.exitCode=1});


// Uniform colours and severity priority across live/model overlays.
const cleanAreas=w.contourMarkup(Uint8Array.from([1,2,255,0]),{west:7,south:50,nx:2,ny:2,step:.02},true);
assert.equal(cleanAreas.length,6);
assert.match(cleanAreas[1],/#edc844/);assert.match(cleanAreas[2],/#f18b26/);
assert.doesNotMatch(cleanAreas.join(''),/opacity/);
assert.match(w.composeWarningAreas([['missing','A1','A2','',''],['','B1','','B3','']]),/missingA1B1A2B3/);
assert.equal((w.gridContour(Uint8Array.from([0,1,1,0]),2,2,1).match(/M/g)||[]).length,2);

assert.deepEqual([1,0,-.1,-9.9,-10,-20,-20.1,NaN].map(w.frostLevel),[0,0,1,1,2,2,3,0]);
assert.deepEqual([[12,-2],[13,-9],[13,-10],[14,-20],[14,-21],[31,-1],[255,NaN]].map(([c,t])=>w.legacyFrostCode(c,t)),[11,11,12,12,13,31,255]);

assert.equal(w.modelStage(15),'active');assert.equal(w.modelStage(25),'risk');assert.equal(w.modelStage(35),'active');
assert.equal(w.MAX_ZOOM,16);assert.deepEqual(w.heightSteps(2500),[200,400,600,800,1000,1500,2000,2500]);
const l5=w.contourMarkup(Uint8Array.from([1,5,255,0]),{west:7,south:50,nx:2,ny:2,step:.02},true);assert.match(l5[5],/#450568/);assert.match(l5[0],/#85929b/);

assert.deepEqual([-7.3,7.3,-.3,-7.5,7.5].map(w.wholeTemperature),['-7','7','0','-8','8']);

{const start=Date.parse('2026-11-29T11:00:00Z')/1000,b=Buffer.alloc(2),c=Buffer.alloc(2);b.writeInt16LE(-41);c.writeInt16LE(-7);const p={start,end:start+10800,warningVersion:3,decoded:{frost:[11]},metricValues:{frost:b.toString('latin1'),frostMax:c.toString('latin1')},timingDecoded:{frostStart:[0],frostEnd:[3],frostDaily:[1]}};const e=w.groupWarnings([p],{nx:1,ny:1},'frost',0,'active')[0];assert.match(e.summary,/Dauerfrost/);assert.match(e.summary,/-1 und -4/);}

{const raw=v=>{const b=Buffer.alloc(2);b.writeInt16LE(v*10);return b.toString('latin1')};const p={start:t,end:t+10800,warningVersion:3,metricVersion:2,decoded:{snow:[12]},metricValues:{},hourlyDecoded:{snow:[{code:[12],value:raw(3),lo:raw(3),hi:raw(4)},{code:[0],value:raw(0),lo:raw(0),hi:raw(0)},{code:[12],value:raw(4),lo:raw(4),hi:raw(5)}]}};const e=w.groupWarnings([p],{nx:1,ny:1},'snow',0,'active');assert.equal(e.length,2);assert.equal(e[0].end,t+3600);assert.equal(e[1].start,t+7200);assert.match(e[1].summary,/4 bis 5 cm/);assert.equal(w.arraysInWindow(p,'snow',t+3601,t+3602)[0][0],0);}

{const d=require('../assets/warning-terrain.js'),g=d.tilePlan({west:5.5,east:15.1,south:47,north:55.2},500),local=d.tilePlan({west:7.6,east:8.2,south:50.3,north:50.8},500);assert.ok(g.tiles.length<=24&&local.tiles.length<=24&&local.z>g.z);assert.equal(d.heightBand(1499),1000);assert.equal(d.heightBand(1500),1500);assert.equal(d.heightBand(399),200);const tile=d.decode(Uint8Array.from([128,100,128,255]),1,1);assert.equal(tile.v[0],100.5);assert.ok(Number.isNaN(d.sample(new Map(),10,8,50)));}

{const p={start:t,end:t+10800,warningVersion:3,metricVersion:2,decoded:{frost:[12,12,12]},metricPackets:{frost:Buffer.from([156,255,136,255,56,255]).toString('base64')}};const e=w.groupWarnings([p],{nx:3,ny:1},'frost',1,'active')[0];assert.match(e.summary,/-12 °C/);}

{const b=Buffer.alloc(15);for(const [i,end,v] of [[0,100,0],[1,200,12],[2,300,255]]){b.writeUInt32LE(end,i*5);b[i*5+4]=v}const s='r1:1:'+b.toString('base64'),a=w.unpackRisk(s,300);assert.equal(a[99],0);assert.equal(a[100],12);assert.equal(a[299],255);assert.equal(w.packedValue(s,200,1),255);const m=Buffer.alloc(12);m.writeUInt32LE(100,0);m.writeInt16LE(-32768,4);m.writeUInt32LE(200,6);m.writeInt16LE(-75,10);const q='r1:2:'+m.toString('base64');assert.equal(w.packedValue(q,100,2),-75);assert.equal(w.unpackRisk(q,200,2)[0],-32768);}

{const a=Uint8Array.from({length:40000},(_,i)=>(i+Math.floor(i/200))%2?3:0);assert.equal(w.complexMask(a,200,200,3),true);assert.equal(w.complexMask(new Uint8Array(40000).fill(3),200,200,3),false);}

{const {hazardTitle,localHazardTitle,frostLevel}=require('../assets/national-warnings.js');const assert=require('node:assert/strict');assert.deepEqual([1,2,3,4,5].map(i=>hazardTitle('storm',i)),['Leichtes Gewitter','Kräftiges Gewitter','Schweres Gewitter','Schweres Unwetter','Extremes Unwetter']);assert.equal(hazardTitle('frost',frostLevel(-5)),'Leichter Frost');assert.equal(hazardTitle('frost',frostLevel(-10)),'Strenger Frost');assert.equal(hazardTitle('frost',frostLevel(-21)),'Sehr strenger Frost');assert.equal(localHazardTitle('Gewitterpotenzial',1),'Gewitterpotenzial');assert.equal(localHazardTitle('Sturm / Orkan',4),'Orkanböen');assert.deepEqual([1,2,3,4,5].map(i=>localHazardTitle('Schneefall',i)),['Leichter Schneefall','Kräftiger Schneefall','Heftiger Schneefall','Unwetterartiger Schneefall','Extremer Schneefall']);assert.equal(hazardTitle('wind',2),'Sturmböen');assert.equal(hazardTitle('freezing',2),'Eisregen / gefrierender Sprühregen');assert.equal(hazardTitle('ice',2),'Erhebliche Glättegefahr');assert.equal(hazardTitle('ice',4),'Unwetterartige Glättegefahr');assert.equal(hazardTitle('ice',5),'Extreme Glättegefahr');assert.deepEqual(require('../assets/national-warnings.js').iceCauseLabels(31),['überfrierende Nässe','Schneeglätte','Eisregen / gefrierender Sprühregen','Reifglätte','Schneematsch']);console.log('PASS: shared severity names and preserved unconfirmed hazard labels');}
{
 const rows=[
  {kind:'ice',code:14,start:t+1,end:t+7200},
  {kind:'ice',code:24,start:t-60,end:t+3600},
  {kind:'ice',code:12,start:t-3600,end:t},
  {kind:'snow',code:12,start:t-3600,end:t+3600},
  {kind:'ice',code:13,start:t-3600,end:t+3600},
 ];
 assert.equal(w.radarIceForecastIndex(rows,t),4);
 assert.equal(w.radarIceForecastIndex(rows.slice(0,4),t),-1);
 assert.equal(w.radarIceForecastIndex([{kind:'ice',code:12,start:t,end:t+1}],t),0);
 assert.equal(w.radarIceForecastIndex([],t),-1);
 console.log('PASS: radar freezing signal is combined with active local Glätte only');
}
{
 for(const [kind,p] of [['snow',modelSnow(t,2,5)],['wind',amountPeriod(t,'wind',105)],['durationrain',amountPeriod(t,'durationrain',50)]]){
  p.warningVersion=3;
  const forecast=w.groupWarnings([p],smallGrid,kind,0,'active')[0];
  assert.match(forecast.summary,/werden erwartet/);
  assert.equal(w.groupWarnings([p],smallGrid,kind,0,'upcoming',t-43201).length,1);
  assert.equal(w.groupWarnings([p],smallGrid,kind,0,'risk',t-43201).length,0);
  const risk=w.groupWarnings([p],smallGrid,kind,0,'risk',t-43201,true)[0];
  assert.match(risk.summary,/möglich/);
  assert.doesNotMatch(risk.summary,/werden erwartet|Warnzeitraum/);
 }
 console.log('PASS: extended outlook remains risk-only and distinct from corroborated near-packet warnings');
}
{
 const metric=n=>Buffer.from(Int16Array.from({length:6},()=>10*n).buffer).toString('latin1');
 const ice=amountPeriod(t,'ice',0);
 ice.decoded.ice[0]=14;
 Object.assign(ice.metricValues,{iceAmount:metric(50),iceHours:metric(9)});
 const native=(code,fields={})=>({code:Uint8Array.of(code,0,0,0,0,0),value:metric(4),...fields});
 ice.hourlyDecoded={ice:[native(14,{iceAmount:metric(8),iceHours:metric(4)}),native(0),native(14)]};
 const out=w.groupWarnings([ice],smallGrid,'ice',0,'active');
 assert.equal(out.length,2);
 assert.match(out[0].summary,/8 l\/m² in 4 h/);
 assert.doesNotMatch(out[1].summary,/50 l\/m²|9 h|Eisansatz/);
 assert.match(out[1].summary,/Eisregen/);
 console.log('PASS: exactly timed ice details preserve native quantities and never inherit coarse ones');
}
{
 const run=t-3600;
 const known=w.modelCoverage({generated:t,models:[{model:'ICON-D2',run},{model:'ICON-EU',run:run-3600}]});
 assert.equal(known.families,1);
 assert.equal(known.runs.length,2);
 assert.match(known.notice,/Weniger als zwei unabhängige Modellfamilien.*IFS, GFS.*Keine Entwarnung/);
 assert.match(w.modelCoverage({generated:t,models:[...known.runs,{model:'IFS',run}]}).notice,/fehlt: GFS/);
 assert.equal(w.modelCoverage({generated:t,models:[...known.runs,{model:'IFS',run},{model:'GFS',run}]}).notice,'');
 assert.match(w.modelCoverage({generated:t,models:[...known.runs,{model:'GFS',run}]}).notice,/fehlt: IFS/);
 assert.equal(w.modelCoverage({models:[{model:'GFS',run},{model:'unknown',run}]}).families,1);
 assert.match(w.modelCoverage({generated:t,models:[{model:'IFS'}]}).notice,/Modellherkunft nicht belegt/);
 assert.equal(w.modelCoverage({generated:t,models:[{model:'IFS',run},{model:'IFS',run:run-3600}]}).families,1);
 console.log('PASS: packet freshness does not mask missing independent model coverage');
}
{
 const utc=iso=>Date.parse(iso)/1000;
 const a=utc('2026-10-25T00:45:00Z'),b=utc('2026-10-25T01:15:00Z');
 assert.match(w.displayWarningWindow(a,b),/02:45 (?:MESZ|GMT\+2) – .*02:15 (?:MEZ|GMT\+1)/);
 assert.match(w.displayWarningWindow(a,b,'mindestens '),/ – mindestens /);
 assert.doesNotMatch(w.displayWarningWindow(utc('2026-12-02T18:00:00Z'),utc('2026-12-02T19:00:00Z')),/MEZ|GMT/);
 assert.equal(w.timedStage(12,b,b+1,a),'upcoming','actual onset still follows UTC order at the DST boundary');
 assert.equal(w.timedStage(12,b,b+1,b),'active');
 console.log('PASS: repeated German hour is unambiguous and onset follows UTC order');
}
{
 const onset=t;
 const grid={west:7.8,south:50.5,nx:2,ny:1,step:.05};
 const make=(offset,hours,a,b)=>({start:onset+offset*3600,end:onset+(offset+hours)*3600,warningVersion:3,decoded:{frost:Uint8Array.of(a,b)}});
 const periods=[make(-1,4,11,11),make(3,3,1,0),make(6,3,0,1),make(9,3,1,1)];
 const active=n=>w.groupWarnings(periods,grid,'frost',n,'active',onset);
 const risk=n=>w.groupWarnings(periods,grid,'frost',n,'risk',onset);
 const result=w.attachAdjacentRisk(active(0),risk(0));
 assert.equal(result.length,1);
 assert.deepEqual([result[0].start,result[0].end,result[0].code],[onset-3600,onset+10800,11]);
 assert.deepEqual([result[0].nextRisk.start,result[0].nextRisk.end,result[0].nextRisk.code],[onset+10800,onset+21600,1]);
 assert.equal(w.attachAdjacentRisk(active(1),risk(1))[0].nextRisk,undefined,'Neighbor and later same-point gap must not supply continuation');
 assert.equal(w.attachAdjacentRisk(active(0),[{start:onset+10800,end:onset+21600,kind:'snow',code:1}])[0].nextRisk,undefined);
 assert.ok(!active(0)[0].nextRisk,'Original warning has not changed');
 console.log('PASS: point-only adjacent risk, same hazard, active time/level immutable, actual gap not filled');
}

// Use the same CI job for the home tile response-order regression.
require("./test-home-warning-generation.cjs");

// An event across midnight is one local warning, never three cards just
// because severity changes. Existing confidence and frost rules are separate.
{
 const start=Date.parse('2026-12-09T15:00:00Z')/1000; // 16:00 MEZ
 const snow=(i,code,lo,hi)=>{const p=modelSnow(start+i*10800,lo,hi);p.decoded.snow[0]=code;p.warningVersion=3;return p};
 const rows=[snow(0,11,1,2),snow(1,13,3,5),snow(2,12,2,4)];
 let es=w.groupWarnings(rows,smallGrid,'snow',0,'upcoming',start-1);
 assert.equal(es.length,1); assert.equal(es[0].start,start); assert.equal(es[0].end,start+32400);
 assert.equal(w.modelLevel(es[0].code),3);assert.equal(es[0].variableSeverity,true);
 assert.match(es[0].summary,/6 bis 11 cm/);
 assert.equal(w.groupWarnings(rows,smallGrid,'snow',0,'active',start+11000).length,1);
 assert.equal(w.groupWarnings(rows,smallGrid,'snow',0,'upcoming',start+11000).length,0);
 assert.equal(w.groupWarnings([rows[0],snow(1,0,0,0),rows[2]],smallGrid,'snow',0,'upcoming',start-1).length,2);
 assert.equal(w.groupWarnings([rows[0],snow(1,3,3,5),rows[2]],smallGrid,'snow',0,'upcoming',start-1).length,2);
 for(const [kind,v] of [['durationrain',21],['wind',90],['fog',.1],['ice',1],['rain',20]]){
  const ps=[11,13,12].map((c,i)=>{const p=amountPeriod(start+i*10800,kind,v+i);p.decoded[kind][0]=c;p.warningVersion=3;return p});
  const [e,...duplicates]=w.groupWarnings(ps,smallGrid,kind,0,'active',start+1);
  assert.deepEqual(duplicates,[],kind);assert.equal(e.end,start+32400,kind);
  if(kind==='durationrain')assert.match(e.summary,/66 l\/m²/);
  if(kind==='wind')assert.match(e.summary,/92 km\/h/);
 }
 // The home symbol path retains local phase levels although the warning card
 // itself remains one event with the peak severity.
 for(const kind of ['wind','storm']){
  const ps=[11,12,13,11].map((c,i)=>{const p=amountPeriod(start+i*10800,kind,90);p.decoded[kind][0]=c;p.warningVersion=3;return p});
  const events=w.groupWarnings(ps,smallGrid,kind,0,'upcoming',start-1,false,true);
  assert.equal(events.length,1);assert.equal(w.modelLevel(events[0].code),3);
  assert.deepEqual(events[0].severityPhases.map(p=>p.level),[1,2,3,1]);
  assert.deepEqual(events[0].severityPhases.map(p=>p.start),[start,start+10800,start+21600,start+32400]);
 }
 const frost=[11,12,11].map((c,i)=>({...smallPeriod(start+i*10800,c,-5),warningVersion:3}));
 assert.deepEqual(w.groupWarnings(frost,smallGrid,'frost',0,'upcoming',start-1).map(e=>w.modelLevel(e.code)),[1,2,1]);
 assert.doesNotMatch(require('fs').readFileSync('assets/national-warnings.js','utf8'),/\$\{renderCausePhases\(x,stage\)\}/);
}
{
 const start=Date.parse('2026-12-09T15:00:00Z')/1000,now=start+3600;
 const ps=[11,13,12].map((c,i)=>({start:start+i*10800,end:start+(i+1)*10800,
  warningVersion:3,decoded:{snow:Uint8Array.of(c),frost:Uint8Array.of(c)}}));
 assert.equal(w.timedGrid(ps,'snow',1,now,'upcoming',now,start+32400).hazard[0],0);
 assert.equal(w.timedGrid(ps,'snow',1,now,'active',now,now+1).hazard[0],1);
 assert.equal(w.timedGrid(ps,'frost',1,now,'upcoming',now,start+32400).hazard[0],3);
}
// Dauerregen episode overview: an actual published Traunstein interval had
// six L5 risk hours (28.7 l/m²), adjacent L1 warning hours, then L5 risk.
// This reduced fixture preserves the timing/status of that real packet;
// it is NOT a recomputation from the original forecast model fields.
{
 const g={west:12.62,south:47.76,step:.02,nx:1,ny:1};
 const start=Date.parse('2026-12-24T03:00:00Z')/1000;
 function pack(v){const b=Buffer.alloc(2);b.writeInt16LE(Number.isFinite(v)?Math.round(v*10):-32768);return b.toString('latin1')}
 function p(i,code,values,basis,hrs=12){const c=Uint8Array.of(code);return {start:start+i*10800,end:start+(i+1)*10800,warningVersion:3,metricVersion:2,decoded:{durationrain:c},metricValues:{durationrain:pack(values.reduce((a,b)=>a+b,0)),durationrainBasis:pack(basis),durationrainBasisHours:pack(hrs)},hourlyDecoded:{durationrain:values.map(v=>({code:c,value:pack(v),durationrainBasis:pack(basis),durationrainBasisHours:pack(hrs)}))}}}
 const periods=[p(0,5,[2.1,2.4,3.4],96),p(1,5,[5.4,7.4,8],96),p(2,11,[3,2.6,4.2],27),p(3,11,[5.1,6.8,5.2],27),p(4,5,[3.6,4.4,4.8],96)];
 const risks=w.groupWarnings(periods,g,'durationrain',0,'risk',start-1);
 assert.equal(risks.length,1);const e=risks[0];assert.equal(e.code,5);assert.equal(e.start,start);assert.equal(e.end,start+15*3600);assert.equal(e.horizonLimited,true);
 assert.deepEqual(e.phases.map(x=>[x.category,x.level,(x.end-x.start)/3600]),[['risk',5,6],['warning',1,6],['risk',5,3]]);
 assert.deepEqual(e.stats.rainBasis,{amount:96,hours:12,level:5});assert.match(e.summary,/96 l\/m² in 12 h/);assert.doesNotMatch(e.summary,/288|864|1440/);
 assert.equal(w.eventsInWindow(risks,[{start:start+6*3600,end:start+12*3600}]).length,0,'risk card must not show for warning-only map window');
 assert.equal(w.eventsInWindow(risks,[{start:start+12*3600,end:start+15*3600}]).length,1);
 assert.match(w.renderDurationrainPhases(e),/Risiko L5/);assert.match(w.renderDurationrainPhases(e),/Warnphase laut Modell L1/);
 const warnings=w.groupWarnings(periods,g,'durationrain',0,'upcoming',start-1);
 assert.equal(warnings.length,1);assert.equal(warnings[0].code,11);assert.equal(warnings[0].start,start+6*3600);assert.equal(warnings[0].end,start+12*3600);assert.match(warnings[0].summary,/27 l\/m² in 12 h/);assert.doesNotMatch(warnings[0].summary,/96 l\/m²/);
 assert.equal(w.attachAdjacentRisk(warnings,risks)[0].nextRisk.start,start+12*3600);
 const shortLegacy=[p(0,5,[2.1,2.4,3.4],NaN),p(1,5,[5.4,7.4,8],NaN)];
 const [signal]=w.groupWarnings(shortLegacy,g,'durationrain',0,'risk',start-1);assert.equal(signal.minimumDurationProven,false);assert.match(signal.summary,/Mindestdauer von 12 h nicht belegt/);
 const missing=p(2,255,[NaN,NaN,NaN],NaN);const separated=w.groupWarnings([shortLegacy[0],shortLegacy[1],missing,p(3,5,[8,8,8],96)],g,'durationrain',0,'risk',start-1);assert.equal(separated.length,2,'unknown interval is never bridged');
 const inherited=p(1,5,[10,20,30],96);inherited.hourlyDecoded.durationrain[1].code=Uint8Array.of(254);const [ie]=w.groupWarnings([inherited],g,'durationrain',0,'risk',start-1);assert.equal(ie.stats.known,2);assert.match(ie.summary,/Gesamtsumme nicht vollständig verfügbar/);
 const invalid=p(0,5,[8,8,8],96,6);const [bad]=w.groupWarnings([invalid],g,'durationrain',0,'risk',start-1);assert.equal(bad.minimumDurationProven,false);assert.doesNotMatch(bad.summary,/96 l\/m² in 6 h/);
 const [varying]=w.groupWarnings([p(0,2,[2,2,2],30),p(1,5,[8,8,8],96)],g,'durationrain',0,'risk',start-1);assert.equal(varying.code,5);assert.equal(w.durationrainLevelInWindow(varying,start,start+10800,start-1),2);assert.equal(w.durationrainLevelInWindow(varying,start+10800,start+21600,start-1),5);assert.equal(w.durationrainLevelInWindow(e,start+6*3600,start+12*3600,start-1),0);
 const outlook=w.groupWarnings([p(0,15,[8,8,8],96)],g,'durationrain',0,'risk',start-1,true);assert.equal(outlook[0].code,5);assert.equal(outlook[0].phases[0].category,'risk');
 console.log('PASS durationrain contiguous risk episode, separate warning stages, rolling basis not double counted, minimum/unknown/254/outlook, map-window matching');
}

{const grid={west:7,south:50,step:.02,nx:1,ny:1};const period=(start,v)=>({start,end:start+10800,warningVersion:3,metricVersion:2,decoded:{wind:Uint8Array.of(12)},metricValues:{wind:(()=>{const b=Buffer.alloc(2);b.writeInt16LE(v===null?-32768:v*10);return b.toString('latin1')})()}});
const event=w.groupWarnings([period(t,72),period(t+10800,86)],grid,'wind',0,'active')[0];
assert.match(event.summary,/Böen von 72 bis 86 km\/h/);assert.match(event.summary,/Spanne berechneter Modellwerte/);assert.equal(event.code,12);assert.equal(event.end,t+21600);
const missing=w.groupWarnings([period(t,null),period(t+10800,86)],grid,'wind',0,'active')[0];
assert.match(missing.summary,/Böen bis 86 km\/h/);assert.match(missing.summary,/Maximum verfügbarer Modellwerte/);assert.doesNotMatch(missing.summary,/Böen von/);
const decimal=w.groupWarnings([period(t,66.7),period(t+10800,67.1)],grid,'wind',0,'active')[0];
assert.equal(decimal.code,12);assert.equal(decimal.stats.lo,66.7);assert.equal(decimal.stats.hi,67.1);assert.match(decimal.summary,/Böen bis 67 km\/h/);assert.doesNotMatch(decimal.summary,/66,7|67,1|67 bis 67/);
const decimalRange=w.groupWarnings([period(t,66.7),period(t+10800,76.8)],grid,'wind',0,'active')[0];
assert.equal(decimalRange.stats.lo,66.7);assert.equal(decimalRange.stats.hi,76.8);assert.match(decimalRange.summary,/Böen von 67 bis 77 km\/h/);
assert.match(w.eventSummary('stormwind',{known:1,count:1,lo:66.7,hi:66.7},'risk',1),/Böen bis 67 km\/h/);
console.log('PASS: observed available interval extrema; whole km/h presentation, original unrounded statistics/stages, no invented uncertainty bands');}

{const ice=w.eventSummary('ice',{iceCause:2,groundLo:-1.4,groundHi:-.6,icePrecip:.2,icePrecipHours:1},'risk',1,'Oberhalb von 800 m Höhe');assert.match(ice,/^Oberhalb von 800 m Höhe: Glättegefahr/);assert.match(ice,/Schneeglätte/);assert.match(ice,/-1,4 bis -0,6 °C/);const freeze=w.eventSummary('freezing',{known:0,count:1,groundLo:-1,groundHi:0},'risk',2,'Oberhalb von 800 m Höhe');assert.match(freeze,/^Oberhalb von 800 m Höhe: Glättegefahr/);console.log('PASS: existing qualified topographic range reaches ice/freezing text without altering warning');}


{const summary=w.eventSummary('fogpotential',{known:0,count:1,lo:Infinity,hi:-Infinity},'risk',1);assert.match(summary,/Nebel bilden/);assert.match(summary,/Sichtweite.*nicht gesichert/);assert.doesNotMatch(summary,/\d+ m|beobachtet/);console.log('PASS: fog potential explains the actual evidence limitation without an invented visibility');}

{const grid={west:7,south:50,step:.02,nx:10,ny:10};const field=Int16Array.from({length:100},(_,i)=>i%10>=5?1000:200),codes=Uint8Array.from(field,h=>h>=1000?11:0),p={start:t,end:t+10800,decoded:{ice:codes},warningVersion:3},d={grid,terrainRaw:field,periods:[p]},event={kind:'ice',code:11,start:t,end:t+10800};const model=w.heightQualifier(d,event,55,'active',1000);assert.equal(model,'Oberhalb von 400 m Höhe');assert.equal(w.heightQualifier(d,event,55,'active',200),'');assert.equal(w.heightQualifier({...d,terrainRaw:null},event,55,'active',1000),'');console.log('PASS: locally contradictory ground elevation vetoes optional model height qualifier');}
{const sample={rate:24.48,time:1798384500000,priority:0,rateFactor:12,source:'DWD RADOLAN'},evidence={quality:'repeated-isolated-crosscheck',time:sample.time,rate:sample.rate};
 const qualified=w.radarRateDecision(sample,3,evidence);
 assert.deepEqual(qualified.hazards,[]);assert.equal(qualified.quality,evidence);
 for(const phase of [4,5,6,7,9,10])assert.deepEqual(w.radarRateDecision(sample,phase,evidence).hazards,w.radarHazards(sample.rate,phase));
 assert.deepEqual(w.radarRateDecision(sample,3,evidence,true).hazards,w.radarHazards(sample.rate,3));
 assert.deepEqual(w.radarRateDecision({...sample,priority:1,source:'EUMETNET OPERA',rateFactor:1},3,evidence).hazards,w.radarHazards(sample.rate,3));
 assert.deepEqual(w.radarRateDecision(sample,3,{...evidence,time:sample.time-300000}).hazards,w.radarHazards(sample.rate,3));
 assert.deepEqual(w.radarRateDecision(sample,3,null).hazards,w.radarHazards(sample.rate,3));
 assert.ok(qualified.rateSignal);assert.equal(w.radarRateDecision(sample,3,evidence,true).rawQuality,evidence);console.log('PASS: suspect RY evidence retained; rain rates do not set a warning level and all other hazards keep original levels');}


{ // Exact real original Heidenheim 19:15Z, one native 1km cell maps to two display cells.
 const time=1798398900000,sample={rate:76.44,priority:0,rateFactor:12,time,source:'DWD RADOLAN RY'};
 const d=w.radarRateDecision(sample,2,null);
 assert.deepEqual(d.hazards,[]);assert.equal(d.rateSignal.rate,76.44);
 // No new autonomous leveled warning from one unchecked RY pixel,
 // even for very intense signals or a separately reported rain phase.
 // Existing model/observed cell/official warnings are unchanged.
 for(const rate of [15,30,60,180,300,480,720,1080]){
   for(const support of [true,false]){
     const result=w.radarRateDecision({...sample,rate},2,null,support);
     assert.deepEqual(result.hazards,[]);assert.equal(result.rateSignal.rate,rate);
   }
 }
 assert.deepEqual(w.radarRateDecision(sample,4,null).hazards,[{kind:'ice',level:2}]);
 assert.equal(w.radarRateDecision(sample,255,null).rateSignal.kind,'precip');
 assert.equal(w.radarRateDecision({...sample,rate:0},2,null).rateSignal,null);
 assert.equal(w.radarRateDecision({...sample,rate:NaN},2,null).rateSignal,null);
 console.log('PASS: actual 19:15 RY is neutral, very intense or corroborated raw rates remain visible without autonomous warning levels; ice unchanged');}


// Synthetic reconstruction of the actual 31 Dec Allgäu source window.
{const start=Date.parse('2026-12-31T03:00:00Z')/1000,mid=start+3*3600,end=start+12*3600;
const e={kind:'snow',code:12,start,end,variableSeverity:true,stats:{sum:2.5,count:4},summary:'Original quantity stays intact',severityPhases:[{start,end:mid,level:1},{start:mid,end,level:2}]};
const a=w.withActiveWarningPhase(e,mid-1,'active');
assert.equal(a.displayLevel,1);assert.equal(a.code,e.code);assert.equal(a.start,e.start);assert.equal(a.end,e.end);assert.deepEqual(a.stats,e.stats);
assert.match(a.summary,/Aktuelle Modellphase: L1.*Ereignisspitze: L2/);assert.match(w.renderActiveWarningPhases(a),/L1 · aktuell.*L2/);
assert.equal(w.withActiveWarningPhase(e,mid,'active').displayLevel,2);
assert.strictEqual(w.withActiveWarningPhase(e,start-1,'active'),e);assert.strictEqual(w.withActiveWarningPhase(e,end,'active'),e);
assert.strictEqual(w.withActiveWarningPhase(e,mid,'upcoming'),e);assert.strictEqual(w.withActiveWarningPhase(e,mid,'risk'),e);
console.log('PASS current warning phase not event peak; boundaries, original magnitude, unchanged risk/upcoming');}

{
'use strict';
const assert=require('node:assert/strict'),w=require('../assets/national-warnings.js');
// Five-by-three raster and 2 geographic districts. Deliberately keep a
// valid non-warning, an unknown and an L3 isolated cell; never fill a district.
const rect=(left,right)=>[[left,-.49],[right,-.49],[right,2.49],[left,2.49],[left,-.49]],r=rect(-.49,4.49),A=rect(-.49,2.49),B=rect(2.51,4.49);
const geo={rings:[r],boxes:[[-.49,-.49,4.49,2.49]],districts:[{id:'a',name:'A',type:'Landkreis',rings:[A],boxes:[[-.49,-.49,2.49,2.49]]},{id:'b',name:'B',type:'Landkreis',rings:[B],boxes:[[2.51,-.49,4.49,2.49]]}]},grid={west:0,south:0,step:1,nx:5,ny:3},t=1798664800,start=t+3600,end=start+10800;
const n=15,code=Uint8Array.from([11,0,255,13,0,11,1,11,13,0,0,0,12,0,0]);const base={grid,periods:[{start,end,decoded:{snow:code,wind:code,rain:code,storm:code},warningVersion:3}]};const before=code.slice();const cov=w.regionalWarningCoverage(base,geo,[0,0],'snow','upcoming',t,t,end);assert.deepEqual(cov,{kind:'snow',stage:'upcoming',district:'Landkreis A',total:9,positive:4,noStatus:1,levels:[0,3,1,0,0,0],start:t,end});
assert.equal(w.regionalWarningCoverage(base,geo,[1,0],'snow','upcoming',t,t,end),null,'known no-warning cell not promoted by county');assert.equal(w.regionalWarningCoverage(base,geo,[2,0],'snow','upcoming',t,t,end),null,'unknown county cell not promoted');assert.equal(w.regionalWarningCoverage(base,geo,[1,1],'snow','upcoming',t,t,end),null,'risk cell remains risk');
const risk=w.regionalWarningCoverage(base,geo,[1,1],'snow','risk',t,t,end);assert.equal(risk.positive,1);assert.equal(risk.noStatus,1);assert.equal(w.regionalWarningCoverage(base,geo,[3,0],'storm','upcoming',t,t,end),null,'local convective hazards excluded');assert.equal(w.regionalWarningCoverage(base,geo,[3,0],'rain','upcoming',t,t,end),null,'local heavy rain excluded');
const s=w.regionalWarningContext(base,geo,[0,0],[{kind:'snow'},{kind:'snow'}],'upcoming',t,t,end);assert.match(s,/Teilgebiete betroffen/);assert.match(s,/4 von 9 Rasterpunkten mit Warnprognose/);assert.match(s,/1 ohne auswertbaren Warnstatus/);assert.match(s,/keine pauschale Kreiswarnung/);assert.match(s,/Keine Entwarnung/);assert.equal((s.match(/4 von 9/g)||[]).length,1);assert.doesNotMatch(s,/Dauerregen/);assert.deepEqual(code,before,'source unchanged');
const rtext=w.regionalWarningContext(base,geo,[1,1],[{kind:'snow'}],'risk',t,t,end);assert.match(rtext,/1 von 9 Rasterpunkten mit Risikosignal/);assert.doesNotMatch(rtext,/mit Warnprognose/);
const all={grid,periods:[{start,end,decoded:{snow:new Uint8Array(n).fill(11)},warningVersion:3}]};assert.match(w.regionalWarningContext(all,geo,[0,0],[{kind:'snow'}],'upcoming',t,t,end),/Alle ausgewerteten Rasterpunkte betroffen/);
assert.equal(w.regionalWarningCoverage(base,geo,[0,0],'snow','active',t,t,t+1),null);assert.equal(w.regionalWarningCoverage(base,geo,[3,0],'snow','upcoming',t,t,end).levels[3],2);
assert.equal(w.regionalWarningContext(base,geo,[0,0],[],'upcoming',t,t,end),'');assert.equal(w.regionalWarningContext(null,geo,[0,0],[{kind:'snow'}],'upcoming',t,t,end),'');
console.log('PASS regional context: no county fill, unknown and risk stay separate, local hazards excluded, labels exact, no source changes');

}
{
'use strict';
// Regression for the Active/Starkregen false category: a high rate is not
// a diagnosed warning. The synthetic radar fixture uses 4.19 mm in a
// five-minute interval (50.28 mm/h) and the phase code of the 30 Dec 21:05
// UTC real regression. It is not a one-hour total or a real warning.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const rules=require('../assets/national-warnings.js');
const src=fs.readFileSync('assets/national-warnings.js','utf8');
const t=Date.parse('2026-12-30T21:07:45Z')/1000,ratePoint=[6.7,51.67],warnPoint=[8,50];
const grid={west:5.5,south:47,step:.02,nx:481,ny:411},N=grid.nx*grid.ny;
const idx=Math.round((warnPoint[1]-grid.south)/grid.step)*grid.nx+Math.round((warnPoint[0]-grid.west)/grid.step);
const radarGrid={west:ratePoint[0],south:ratePoint[1],step:.01,nx:1,ny:1,scale:.01,missing:-32768};
const measured=Buffer.alloc(2);measured.writeInt16LE(419);
const rate={source:'DWD RADOLAN',grid:radarGrid,time:Date.parse('2026-12-30T21:05:00Z'),priority:0,rateFactor:12,amount:measured.toString('base64')};
const phase={time:'2026-12-30T21:00:00Z',grid:radarGrid,classes:Buffer.from([3]).toString('base64')};
const period=(start,code)=>{
 const rain=Buffer.alloc(N),metric=Buffer.alloc(N*2);rain[idx]=code;metric.writeInt16LE(260,idx*2);
 return {start,end:start+10800,layers:Object.fromEntries(Object.keys(rules.TYPES).map(k=>[k,(k==='rain'?rain:Buffer.alloc(N)).toString('base64')])),metricVersion:2,metrics:{rain:metric.toString('base64'),rainHour:metric.toString('base64')}};
};
const packet=(generated,codes)=>({schema:1,generated,grid,models:[{model:'ICON-D2',run:t-7200},{model:'IFS',run:t-3600},{model:'GFS',run:t-3600}],periods:codes.map((c,i)=>period(t-300+i*10800,c))});
const elements=new Map(),handlers=new Map();
const el=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',classList:{contains:()=>false,toggle(){}},querySelector:el,querySelectorAll:s=>id==='national-warning'&&s==='[data-nw-stage]'?['active','upcoming','risk'].map(k=>Object.assign(el('tab-'+k),{dataset:{nwStage:k}})):[],addEventListener(e,fn){handlers.set(id+':'+e,fn)},setAttribute(k,v){this[k]=v},getBoundingClientRect:()=>({width:390,height:420,left:0,top:0}),style:{setProperty(){}}});return elements.get(id)};
class Clock extends Date{static now(){return t*1000}}
let model=packet(t-120,[0,12,2]),location=ratePoint;
const respond=d=>({ok:true,arrayBuffer:async()=>new TextEncoder().encode(JSON.stringify(d)).buffer});
const ctx=vm.createContext({document:{getElementById:el,documentElement:{dataset:{theme:'light'}},createElement:()=>({getContext:()=>null})},setInterval(){},setTimeout,clearTimeout,console,Date:Clock,AbortController,atob,TextEncoder,TextDecoder,WEATHER_APP_CONTEXT:{radarSources:()=>[rate],radarPhase:()=>phase,getLocation:()=>({lon:location[0],lat:location[1]})},
 async fetch(url){
  if(url.includes('national-risks.json.gz'))return respond(model);
  if(url.includes('publication.json'))return respond({schema:1,snapshot:'abcde'.repeat(8),generated:model.generated});
  if(url.includes('storm-tracks.json'))return respond({schema:1,generated:t-15,observed:t-300,cells:[],missingRadarSites:[]});
  return {ok:false,status:404};
 }});
for(const f of ['basemap.js','geography.js'])vm.runInContext(fs.readFileSync('assets/'+f,'utf8'),ctx);
vm.runInContext(src,ctx);
const rainPill=()=>/data-nw-kind="rain"/.test(el('#nw-type-tiles').innerHTML);
const neutral=()=>/data-nw-radar-rate-signal/.test(el('#nw-canvas').innerHTML);
const marker=()=>/data-warning-kind="rain"/.test(el('#nw-canvas').innerHTML);
const legend=()=>!el('#nw-rate-legend').hidden;
const select=k=>handlers.get('#nw-type-tiles:click')({target:{closest:()=>({dataset:{nwKind:k}})}});
const pick=p=>{location=p;handlers.get('#nw-my-location:click')();};
const stage=k=>handlers.get('tab-'+k+':click')();
(async()=>{
 await handlers.get('#nw-refresh:click')();
 assert.equal(rainPill(),false,'raw 5-min rate may never open the active Starkregen warning category');
 assert.ok(neutral()&&legend());assert.equal(marker(),false);
 pick(ratePoint);
 assert.match(el('#nw-detail').innerHTML,/Hohe Radar-Niederschlagsrate · keine bestätigte Warnstufe/);
 assert.match(el('#nw-detail').innerHTML,/50,28 mm\/h/);
 assert.match(el('#nw-detail').innerHTML,/Keine gesicherte Stundenmenge.*keine Entwarnung/);
 assert.doesNotMatch(el('#nw-detail').innerHTML,/Starkregen · L/);
 await stage('upcoming');assert.equal(rainPill(),true);assert.equal(neutral(),false);assert.equal(legend(),false);
 await stage('risk');assert.equal(rainPill(),true);assert.equal(neutral(),false);assert.equal(legend(),false);
 await stage('active');assert.equal(rainPill(),false);assert.ok(neutral()&&legend());
 model=packet(t-60,[12,12,2]);await handlers.get('#nw-refresh:click')();
 assert.ok(rainPill()&&marker()&&neutral()&&legend());
 select('rain');assert.ok(marker());assert.equal(neutral(),false);assert.equal(legend(),false);
 pick(warnPoint);assert.match(el('#nw-detail').innerHTML,/Kräftiger Starkregen · L2/);assert.match(el('#nw-detail').innerHTML,/26 l\/m² innerhalb einer Stunde/);
 select('all');pick(ratePoint);assert.ok(neutral()&&legend());assert.match(el('#nw-detail').innerHTML,/data-nw-neutral-rate/);
 select('rain');model=packet(t-30,[0,12,2]);await handlers.get('#nw-refresh:click')();
 assert.equal(rainPill(),false);assert.equal(marker(),false);assert.ok(neutral()&&legend(),'old selected rain filter resets to All');
 handlers.get('#nw-radar:change')({target:{checked:false}});assert.equal(neutral(),false);assert.equal(legend(),false);
 console.log('PASS: isolated rate remains neutral in All; real admitted-model warning category/map/detail positive control; active/upcoming/risk and disappearing filter; no warning generation changes.');
})().catch(err=>{console.error(err);process.exitCode=1;});

}

{ // The upcoming view is an onset filter, not an issuance/lead-time rule.
 const now=Date.parse('2026-12-30T21:00:00Z')/1000, H=3600, grid={west:7,south:50,step:.02,nx:2,ny:1};
 const intervals=Array.from({length:10},(_,i)=>({start:now+i*3*H,end:now+(i+1)*3*H,warningVersion:3,decoded:{wind:Uint8Array.of(i===7?11:i===8?12:0,i===8?11:0)}}));
 const [a,b]=w.upcomingPacketBounds({periods:intervals},now);assert.equal(b,now+24*H);
 assert.equal(w.timedStage(11,now+24*H,now+27*H,now),'upcoming','issuance time not changed');
 const before=w.timedGrid(intervals,'wind',2,now,'upcoming',a,b);
 const full=w.groupWarnings(intervals,grid,'wind',0,'upcoming',now,false,true);
 assert.equal(full.length,1);assert.equal(full[0].start,now+21*H);assert.equal(full[0].end,now+27*H);assert.equal(full[0].code,12);
 const inView=w.eventsInWindow(full,[{start:a,end:b}]);assert.equal(inView.length,1);
 const card=w.withUpcomingWarningWindow(inView[0],a,b);assert.equal(card.displayLevel,before.hazard[0]);assert.equal(card.displayLevel,1);assert.equal(card.code,12);assert.equal(card.end,now+27*H);assert.deepEqual(card.stats,full[0].stats);assert.match(card.summary,/bis L1.*Ereignisspitze: L2/);assert.match(w.renderActiveWarningPhases(card),/L1 · im 24-Stunden-Fenster.*L2/);
 assert.equal(before.hazard[1],0);const later=w.groupWarnings(intervals,grid,'wind',1,'upcoming',now,false,true);assert.equal(later.length,1);assert.equal(later[0].start,now+24*H);assert.equal(w.eventsInWindow(later,[{start:a,end:b}]).length,0);
 const shifted=w.upcomingPacketBounds({periods:intervals},now+1);assert.equal(shifted[1],now+24*H+1);assert.equal(w.timedGrid(intervals,'wind',2,now+1,'upcoming',...shifted).hazard[1],1);
 assert.ok(w.timedGrid(intervals,'wind',2,now,'upcoming',a,now+30*H).hazard[1], 'full forecast remains valid outside this view');
 assert.deepEqual(w.upcomingPacketBounds({periods:[]},now),[now,now]);
 console.log('PASS 24h upcoming onset view, full event across boundary, later peak clearly separated, exact transition and no criterion changes');}

// Original 31 Dec 03:56:56 UTC warning details: all three inherited hourly
// codes have separate producer snowfall timing. Overview must agree with the
// existing local event rather than fill the whole coarse interval.
{
 const fixture=require('./fixtures/regional-snow-timing-20261231.json'),g={west:0,south:0,step:.02,nx:1,ny:1},t=fixture.publication.generated;
 const make=items=>items.map(q=>({start:q.start,end:q.end,warningVersion:3,decoded:{snow:Uint8Array.of(q.parent)},hourlyDecoded:q.hours?{snow:q.hours.map(c=>({code:Uint8Array.of(c)}))}:undefined,timingDecoded:{snowStart:Uint8Array.of(q.timing[0]),snowEnd:Uint8Array.of(q.timing[1])},metricValues:{},metricPackets:{}}));
 for(const c of fixture.cases){const p=make(c.periods),end=t+86400;assert.equal(w.timedGrid(p,'snow',1,t,c.stage,t,end).hazard[0],0);assert.equal(w.regionalMapEvents(p,g,'snow',0,c.stage,t,t,end).length,0);assert.deepEqual(w.localViewEvidence(p,['snow'],0,c.stage,t,t,end).visible,[]);}
 const at=1798686000,makeOne=(parent,hours,timing)=>make([{start:at,end:at+10800,parent,hours,timing}]),active=(p,h)=>{const a=at+h*3600+5;return w.timedGrid(p,'snow',1,a,'active',a,a+1)};
 const full=makeOne(11,[254,254,254],[2,3]);assert.equal(active(full,0).hazard[0],0);assert.equal(active(full,1).hazard[0],0);assert.equal(active(full,2).hazard[0],1);assert.equal(w.timedGrid(full,'snow',1,at+5,'upcoming',at+5,at+10800).hazard[0],1);
 const explicit=makeOne(11,[254,11,0],[2,3]);assert.deepEqual([0,1,2].map(h=>active(explicit,h).hazard[0]),[1,1,0]);
 const unknown=active(makeOne(255,[254,254,254],[2,3]),0);assert.equal(unknown.known[0],0);assert.equal(unknown.hazard[0],0);
 const invalid=makeOne(11,[254,254,254],[3,2]);assert.equal(active(invalid,0).hazard[0],1);
 console.log('PASS actual original two snow time-window disagreements; coarse timing, explicit rows, unavailable/invalid controls, no new hazard level');
}

// IFS endpoint quality is optional metadata, not a new hazard or severity.
{
 const assert=require('node:assert/strict'),w=require('../assets/national-warnings.js'),start=1799064000,end=start+10800;
 const pack=(v,width=2)=>{const b=Buffer.alloc(width);width===1?b.writeUInt8(v):b.writeInt16LE(v);return b.toString('base64')};
 function packet(proof){return {schema:1,grid:{nx:1,ny:1,west:8,south:50,step:.04},periods:[{start,end,warningVersion:3,metricVersion:2,frostThresholdVersion:2,layers:{ice:pack(2,1)},metrics:{ice:pack(40),iceCause:pack(40),icePrecip:pack(0),iceGround:pack(-20),...(proof?{iceEndpointOnly:pack(10)}:{})}}]}}
 const a=packet(true),b=packet(false);w.decodeRisk(a);w.decodeRisk(b);
 const current=w.groupWarnings(a.periods,a.grid,'ice',0,'risk')[0],legacy=w.groupWarnings(b.periods,b.grid,'ice',0,'risk')[0];
 assert.equal(current.code,legacy.code);assert.equal(current.start,legacy.start);assert.equal(current.end,legacy.end);assert.equal(w.modelStage(current.code),'risk');
 assert.match(current.summary,/momentanes Gefrierphasensignal.*keine durchgehende Dauer/);assert.doesNotMatch(legacy.summary,/momentanes Gefrierphasensignal/);
 assert.deepEqual(w.iceCauseLabels(32),['mögliche Restglätte nach ungeklärtem Gefrierphasensignal']);
 console.log('PASS IFS point-time evidence; unchanged risk level and window, legacy metadata compatibility, possible rest ice is not verified wetness');
}
