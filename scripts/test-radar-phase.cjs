const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
for(const path of (process.argv.length>2?process.argv.slice(2):['assets/app.js'])){
 const src=fs.readFileSync(path,'utf8');
 const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
 const part=cut('function diagnoseLiquidPhase(','function precipitationTier(')+cut('function radarAdvectedIndex(','let radarMotionState=')+cut('function phaseCodeFromModel','function localRadarPhaseDetail')+cut('const radarModelCellCache=','function refreshOwnRadarViews');
 const now=Date.now(),time=now-300000,run=new Date(now-3600000).toISOString(),g={nx:2,ny:2,west:8,south:50,step:1,scale:.01,missing:-32768};
 const canvas=()=>({getContext(){return {createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(im){this.im=im}}}});
 const ctx=vm.createContext({console,Date,Math,Number,Map,Set,Uint8Array,Uint32Array,Uint8ClampedArray,atob,document:{createElement:canvas},now,time,run,g,
  prepareLiveArea(){},mapModelRuns(model){return model==='ICON-D2'?[{model,run,generated:run,grid:g,hours:[0],frames:{0:{temp2:'x',ww:'x'}}}]:[]},modelRuns:()=>[],modelAgeLimit:()=>12,mapLeadTime:(d,h)=>Date.parse(d.run)+h*3600000,
  fetchNativeMapModel(){},realModelValue:(d,p,lon)=>p.id==='ww'?(lon===8?71:61):p.id==='temp2'?(lon===8?-3:5):NaN,
  packedCell:(s,n)=>Buffer.from(s,'base64').readInt16LE(n*2),
  rate:Buffer.from([100,0,200,0,100,0,0,0]).toString('base64'),phase:Buffer.from([7,3,6,0]).toString('base64')});
 const ev=s=>vm.runInContext(s,ctx);
 ev(part);
 assert.equal(ev('radarPhaseModels(time).length'),1,'a fresh model can supply an explicitly estimated phase for measured echoes');
 assert.equal(ev('radarPhaseModels(time,true).length'),1);
 ev('const models=radarPhaseModels(time,true)');
 assert.equal(ev('radarModelPhase(models,8,50)'),7);
 assert.equal(ev('radarModelPhase(models,9,50)'),3);
 assert.equal(ev('phaseCodeFromModel(61,NaN,-1,NaN,90)'),3);
 assert.equal(ev('phaseCodeFromModel(NaN,NaN,-3,NaN,90)'),7);
 assert.equal(ev('phaseCodeFromModel(NaN,NaN,NaN,NaN,NaN)'),1);
 assert.equal(ev('phaseCodeFromModel(NaN,NaN,-8,NaN,NaN)'),1);
 assert.equal(ev('phaseCodeFromModel(NaN,NaN,12,NaN,NaN)'),1);
 assert.equal(ev('phaseCodeFromModel(73,NaN,-8,NaN,NaN)'),7);
 assert.equal(ev('phaseCodeFromModel(66,NaN,-1,NaN,NaN)'),5);
 ev('const frame={grid:g,time,phaseTime:time,rateFactor:1,amount:rate,classes:phase,key:"fixture",models}');
 assert.equal(ev('ownRadarPixel(frame,[8,50]).code'),7);
 assert.equal(ev('ownRadarPixel(frame,[8,50]).rate'),1);
 assert.equal(ev('ownRadarPixel(frame,[9,50]).code'),3);
 assert.equal(ev('ownRadarPixel(frame,[8,51]).code'),6);
 assert.equal(ev('ownRadarPixel(frame,[9,51]).code'),0);
 assert.equal(ev('ownRadarPixel({...frame,classes:null,models:[]},[8,50]).code'),1);
 assert.equal(ev('ownRadarPixel({...frame,classes:null,models:[]},[8,50]).estimated'),false);
 assert.equal(ev('ownRadarPixel({...frame,classes:null},[8,50]).code'),7);
 assert.equal(ev('ownRadarPixel({...frame,classes:null},[8,50]).estimated'),true);
 assert.equal(ev('ownRadarPixel({...frame,classes:null,forecast:true},[8,50]).estimated'),true);
 ctx.wet=Buffer.from([120,0,250,0,244,1,0,128]).toString('base64');
 ctx.dry=Buffer.from([0,0,0,128,200,0,0,128]).toString('base64');
 ev('let operaRadarData={time:new Date(time).toISOString(),grid:g,amount:dry},swissRadarData={time:new Date(time).toISOString(),grid:g,amount:wet};');
 assert.equal(ev('pointRadarAt([8,50]).rate'),0);
 assert.equal(ev('pointRadarAt([9,50]).rate'),2.5);
 assert.equal(ev('pointRadarAt([8,51]).rate'),2);
 assert.equal(ev('pointRadarAt([9,51])'),null);
 assert.match(ev('ownRadarPixel(ownRadarObservation(),[8,50]).source'),/OPERA/);
 assert.equal(ev('ownRadarPixel(ownRadarObservation(),[9,51])'),null);
 assert.ok(ev('ownRadarRaster(ownRadarObservation())'));
 ev('swissRadarData.time=new Date(time-6*60000).toISOString()');
 assert.equal(ev('pointRadarAt([8,50]).rate'),0);
 assert.equal(ev('pointRadarAt([9,50])'),null,'a gap cannot be filled by a scan outside the allowed time tolerance');
 ev('swissRadarData.time=new Date(time-21*60000).toISOString()');
 assert.equal(ev('pointRadarAt([9,50])'),null);
 assert.equal(ev('pointRadarAt([8,50]).rate'),0);
 assert.ok(ev('ownRadarRaster(frame)'));
 assert.ok(!src.includes('function ensureRadarImage'));
 console.log(path+': measured phase, multi-source radar, explicitly estimated model fallback, raster, freshness: PASS');
}

{
 const source=fs.readFileSync('assets/app.js','utf8');
 const start=source.indexOf('function displayedOperaWide('),end=source.indexOf('function drawOperaWide(',start),now=Date.now();
 const wide={time:now-5*60000,forecast:false};
 const g={west:2,south:45,step:.01,nx:1601,ny:1201};
 const sandbox=vm.createContext({activePage:'map',mapSource:'live',mapRegion:'Europa',liveMinute:0,operaWide:wide,Date,
  ownRadarPixel:(f)=>f===wide?'wide':'primary',now,wide,g});
 vm.runInContext(source.slice(start,end),sandbox);
 const test=(e)=>vm.runInContext(e,sandbox);
 assert.equal(test('observedMapRadarPixel({grid:g,time:now},[1.3,52.63])'),'wide','outside national packet reach from co-timed OPERA');
 assert.equal(test('observedMapRadarPixel({grid:g,time:now},[10,50])'),'primary','do not replace core values or its missing states');
 assert.equal(test('observedMapRadarPixel({grid:g,time:now,forecast:true},[1.3,52.63])'),'primary','never turn current scan into forecast');
 assert.equal(test("displayedOperaWide({time:now-16*60000},wide,now)"),null,'mismatched analysis timestamps never combined');
 assert.equal(test("displayedOperaWide({time:now},{time:now+1},now)"),null,'future rejected');
 assert.equal(test("displayedOperaWide({time:now-21*60000},{time:now-21*60000},now)"),null,'stale rejected');
 assert.equal(test('liveMinute=-10; observedMapRadarPixel({grid:g,time:now},[1.3,52.63])'),'primary','no latest measurement in history');
 console.log('PASS: European radar supplement supports only co-timed live coverage outside the retained core.');
}

// Real OPERA 31 Dec 10:00 UTC, exact wide ref
// 16fb836c48991af2359969c6c04d77174bcfe6db; original packet sha256
// e8763c9dee9f3d3b569bc2008467a0f4138adb5e259345e32300cc27d9163fdd.
// Packed cell (150,150) at 0E/46N = 82 hundredths mm/h; (100,400)
// at -1E/51N is a genuine dry zero, not missing. Historic selection must
// not drop this data solely due to the slider being in the past.
{
 const source=fs.readFileSync('assets/app.js','utf8'),now=Date.parse('2026-12-31T10:17:30Z'),time=Date.parse('2026-12-31T10:00:00Z');
 const wide={time,grid:{west:-3,south:43,step:.02,nx:1451,ny:751},observationOnly:true,supplemental:true,source:'EUMETNET OPERA NIMBUS · CC BY 4.0'};
 const core={time,grid:{west:5,south:47,step:.01,nx:1051,ny:851},observationOnly:true,source:'DWD RY'};
 const wideCanvas={width:1451,height:751},coreCanvas={width:1051,height:851};
 let base=null,ready=true;
 const sample=(f,p)=>f===wide?p[0]===0&&p[1]===46?{rate:.82,code:1,time,source:wide.source}:p[0]===-1&&p[1]===51?{rate:0,code:0,time,source:wide.source}:null:{rate:2,code:3,time,source:core.source};
 const ctx=vm.createContext({activePage:'map',mapSource:'live',mapRegion:'Europa',liveLayer:'satellite',liveMinute:-10,operaWide:wide,Date:class extends Date{static now(){return now}},time,now,wide,core,wideCanvas,coreCanvas,ownRadarRaster:f=>ready&&f===wide?wideCanvas:null,displayedSatelliteRadar:()=>base,ownRadarPixel:sample});
 const cut=(a,b)=>{const x=source.indexOf(a),y=source.indexOf(b,x);assert.ok(x>=0&&y>x);return source.slice(x,y)};
 vm.runInContext(cut('function outsideRadarGrid(','function wideRadarMapActive(')+cut('function historicalOperaWide(','function drawSatelliteTimeline(')+';this.view=timelineRadarView;this.sample=timelineRadarSample;this.select=historicalOperaWide;',ctx);
 const info={timeline:true,date:new Date(time)};
 let v=ctx.view(info);assert.equal(v.base,null);assert.equal(v.wide.frame,wide);
 assert.equal(ctx.sample(v,[0,46]).rate,.82);assert.equal(ctx.sample(v,[0,46]).code,1);assert.equal(ctx.sample(v,[-1,51]).rate,0);assert.equal(ctx.sample(v,[-2,44]),null);
 base={frame:core,canvas:coreCanvas};v=ctx.view(info);assert.equal(v.base,base);assert.equal(v.wide.frame,wide);
 assert.equal(ctx.sample(v,[8,50]).source,'DWD RY');assert.equal(ctx.sample(v,[0,46]).source,wide.source);
 base={frame:{...core,time:time-300000},canvas:coreCanvas};v=ctx.view(info);assert.equal(v.base,null,'older national frame not mixed with exact OPERA');
 base={frame:{...core,forecast:true},canvas:coreCanvas};assert.equal(ctx.view(info).base,null);
 ready=false;assert.equal(ctx.view(info).wide,null,'undrawn wide frame is not advertised');ready=true;
 assert.equal(ctx.select({timeline:true,date:new Date(time+300000)}),null);
 assert.equal(ctx.select(info,{...wide,forecast:true}),null);
 assert.equal(ctx.select(info,{...wide,observationOnly:false}),null);
 assert.equal(ctx.select(info,wide,time-1),null);
 assert.equal(ctx.select(info,wide,time+25*3600000),null);
 ctx.mapRegion='Deutschland';assert.equal(ctx.select(info),null);ctx.mapRegion='Europa';
 ctx.liveMinute=5;assert.equal(ctx.select(info),null);ctx.liveMinute=0;assert.equal(ctx.select(info),null);
 console.log('PASS actual OPERA 10:00 historical rate .82 and dry 0, exact timestamp, no stale mixing or forecast, matching core priority, missing cells preserved');
}

// The worker is an isolated execution scope. Testing only the main-window
// renderer missed an actual ReferenceError for ordinary liquid model cells.
// Serialize the *actual* production list, execute it without global helpers,
// and compare its output byte for byte with the main-thread classifier.
{
 const source=fs.readFileSync('assets/app.js','utf8');
 const list=source.match(/const src=\[([^\]]+)\]\.map\(f=>f\.toString\(\)\)/)[1].split(',');
 const fn=name=>{const start=source.indexOf('function '+name+'('),line=source.indexOf('\n',start);assert.ok(start>=0,name);return source.slice(start,source.slice(start,line).endsWith('}')?line:source.indexOf('\n}',start)+2)};
 const realm=names=>{const w=vm.createContext({console,Date,Math,Number,Map,Set,Uint8Array,Int8Array,Int16Array,Uint32Array,Float32Array,atob});for(const name of names)vm.runInContext(fn(name),w);return w};
 const grid={west:8,south:50,step:1,nx:2,ny:2,scale:.1,missing:-32768};
 const no=-32768,frame={grid,forecast:true,time:Date.now()+300000,rateFactor:12,amount:Buffer.from(new Int16Array([10,20,30,40]).buffer).toString('base64'),models:[{d:{nativeMap:true,grid,scales:{temp2:.1,ww:1}},fieldValues:{ww:new Int16Array([61,71,66,no]),temp2:new Int16Array([40,-20,-10,no])}}]};
 const colors=vm.runInNewContext('('+source.match(/const ownRadarColors=(\{[\s\S]*?\n\});/)[1]+')');
 const main=realm([...new Set(['diagnoseLiquidPhase',...list])]),worker=realm(list);
 for(const mode of ['radar','types','snowfall']){
  const expected=Buffer.from(main.radarWorkerPaint(frame,mode,colors,300000));
  const result=Buffer.from(worker.radarWorkerPaint(frame,mode,colors,300000));
  assert.deepEqual(result,expected,mode+' worker and main raster differ');
  const pixels=new Uint32Array(result.buffer.slice(result.byteOffset,result.byteOffset+result.byteLength));
  assert.equal(pixels.filter(Boolean).length,mode==='snowfall'?1:4);
 }
 console.log('PASS actual isolated radar worker source includes liquid-phase dependency; radar/phase/snowfall match main thread');
}

// Real 31 Dec 11:00 UTC OPERA packet was still the latest published at
// 11:27:30 UTC. Simulated transport uses the exact schema/epoch, with a
// compact deterministic wet/dry raster instead of embedding the raw image.
(async()=>{
 const s=fs.readFileSync('assets/app.js','utf8'),time=Date.parse('2026-12-31T11:00:00Z'),grid={west:-3,south:43,step:.02,nx:1451,ny:751,scale:.01,missing:-32768};
 const bytes=Buffer.alloc(grid.nx*grid.ny*2);bytes.writeInt16LE(82,0);const packet={schema:1,product:'OPERA-RATE-WIDE',nativeSpacingM:2000,time:new Date(time).toISOString(),grid,amount:bytes.toString('base64')};
 const cut=(a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert.ok(x>=0&&y>x);return s.slice(x,y)};
 async function ingest(now,raw){const ctx=vm.createContext({activePage:'map',mapSource:'live',mapRegion:'Europa',liveLayer:'satellite',liveMinute:-25,Date:class extends Date{static now(){return now}},pointRead:()=>Promise.resolve(raw),scheduleMap(){}});vm.runInContext(cut('function ownRadarFresh(','\nfunction ')+'\n'+cut('const operaWideRoot=','function outsideRadarGrid(')+cut('function historicalOperaWide(','function timelineRadarView(')+';this.get=()=>operaWide;this.fetch=fetchOperaWide;this.live=displayedOperaWide;this.hist=historicalOperaWide;',ctx);await ctx.fetch();return ctx}
 const old=await ingest(time+27.5*60000,packet);assert.equal(old.get()?.time,time,'latest real observation should remain eligible for exact historical display');assert.equal(old.live({time,forecast:false}),null,'historical storage must not weaken the live age limit');assert.equal(old.hist({timeline:true,date:new Date(time)}),old.get());assert.equal(old.hist({timeline:true,date:new Date(time+300000)}),null);old.liveMinute=5;assert.equal(old.hist({timeline:true,date:new Date(time)}),null);old.liveMinute=-25;old.mapRegion='Deutschland';assert.equal(old.hist({timeline:true,date:new Date(time)}),null);
 const fresh=await ingest(time+19*60000,packet);assert.ok(fresh.live({time:time+5*60000}));assert.equal(fresh.live({time:time+6*60000}),null);assert.equal(fresh.live({time,forecast:true}),null);
 assert.equal((await ingest(time-1,packet)).get(),null);assert.equal((await ingest(time+24*3600000+1,packet)).get(),null);assert.equal((await ingest(time+27*60000,{...packet,product:'BAD'})).get(),null);
 console.log('PASS OPERA published observation older than live age: exact history only, no future/approximate substitution, expiry and live limits unchanged');
})().catch(error=>{console.error(error);process.exitCode=1});
