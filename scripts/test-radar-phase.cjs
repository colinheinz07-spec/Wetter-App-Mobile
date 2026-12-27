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
