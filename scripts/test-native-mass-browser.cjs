'use strict';
// Actual archived ICON-D2 21 UTC point tile 8-8, +21/+22 source GRIB
// exact mass projected by the existing producer. Other fields unchanged.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const engine=process.env.WEATHER_BROWSER||'chromium',browserType=require('playwright')[engine];
const manifest=require('./fixtures/d2-native-mass-20270101-manifest.json'),tile=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/d2-native-mass-20270101-tile.json.gz'))));
const root=path.resolve(__dirname,'..'),origin='https://wetternah-native-mass-replay.invalid';
const runReplay=({manifest,tile})=>{
 const results=[],run=Date.parse(manifest.run),start=run+21*HOUR_MS,end=start+HOUR_MS;
 const read=(point,m,t)=>pointDataset(validatePointManifest(m,'ICON-D2'),t,point,pointCell(m,point));
 const sourcePoint=n=>[manifest.grid.west+(8*manifest.tileSize+n%24)*manifest.grid.step,manifest.grid.south+(8*manifest.tileSize+Math.floor(n/24))*manifest.grid.step];
 for(const n of [514,467,495,561]){
  const point=sourcePoint(n),d=read(point,manifest,tile),f=frameAt(d,point,end),b=frameAt(d,point,start);
  const p=forecastPeriod(point,start,Date.now(),end,d,true),whole=forecastPeriod(point,start-HOUR_MS,Date.now(),end,d,true);
  const exact=nativeMassForFrame(f,b),oldManifest={...manifest};delete oldManifest.nativeIntervalMass;
  const oldTile={...tile};delete oldTile.nativeIntervalMassV1;
  const old=read(point,oldManifest,oldTile);
  const invalid=read(point,{...manifest,nativeIntervalMass:{...manifest.nativeIntervalMass,sourceGridUUID:'0'.repeat(32)}},tile);
  const malformed=read(point,manifest,{...tile,nativeIntervalMassV1:{22:tile.nativeIntervalMassV1['22'].slice(0,-4)}});
  const oldForecast=forecastPeriod(point,start,Date.now(),end,old,true);
  // Exercise actual cache replacement, serialized point restore, and model-run isolation.
  const key=pointKey(point);pointModelCache.delete(key);putPointRun(point,old);
  const unchanged=putPointRun(point,d); // same run + generation must not falsely replace
  const regenerated={...d,generated:new Date(Date.parse(d.generated)+1000).toISOString()};
  const newer=putPointRun(point,regenerated);
  localStorage.setItem(pointStoreKey,JSON.stringify({key,runs:[d]}));pointModelCache.delete(key);restorePointWeather(point);
  const restored=pointModelCache.get(key)?.[0],restoredFrame=frameAt(restored,point,end),restoredPair=nativeMassForFrame(restoredFrame);
  results.push({n,exact,rain:p.rain,snow:newSnowInterval(p.intervals[0],true,true),defaultSnow:newSnowInterval(p.intervals[0],true),amount2:whole.rain,previous:forecastPeriod(point,start-HOUR_MS,Date.now(),start,d,true).rain,phase:summaryPhase(p.weather),icon:p.weather.icon,condition:p.weather.condition,old:oldForecast.rain,oldMass:nativeMassForFrame(frameAt(old,point,end)),invalidMass:nativeMassForFrame(frameAt(invalid,point,end)),malformedMass:nativeMassForFrame(frameAt(malformed,point,end)),unchanged,newer,restoredPair,wrongPoint:nativeMassForFrame({...f,point:[point[0]+manifest.grid.step,point[1]]})});
  if(n===514){
   // The quick/current packet covers +0...+12 only; the +22 correction
   // must never leak across the two cache namespaces or model runs.
   const hours=manifest.hours.slice(0,13),qm={...manifest,quick:true,hours,frames:Object.fromEntries(hours.map(h=>[h,manifest.frames[h]]))},qt={...tile,frames:Object.fromEntries(hours.map(h=>[h,tile.frames[h]])),nativeIntervalMassV1:{}};
   const q=read(point,qm,qt);quickCurrentCache.delete('ICON-D2/'+key);quickRestoredPoint=null;
   localStorage.setItem(quickStoreKey,JSON.stringify({key,runs:[q]}));restoreQuickWeather(point);
   const restoredQuick=quickRuns('ICON-D2',point)[0];results.at(-1).quickHours=restoredQuick?.hours.length;results.at(-1).quickOutside=Object.keys(restoredQuick?.nativeMassRecords||{}).length;
   pointModelCache.set(key,[d]);weatherRealEnabled=true;renderWeather();
  }
 }
 return results;
};
(async()=>{const browser=await browserType.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'Europe/Berlin',serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date('2027-01-02T02:25:00Z'));
 await page.route(/^https?:\/\//,route=>{const url=route.request().url();if(!url.startsWith(origin+'/'))return route.abort();const relative=new URL(url).pathname.replace(/^\//,'')||'index.html',file=path.resolve(root,relative);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();if(relative==='assets/app.js'){const source=fs.readFileSync(file,'utf8'),marker='weatherRealEnabled=true;initPreferences();initModelData();';assert.ok(source.includes(marker));return route.fulfill({body:source.replace(marker,'globalThis.__nativeMassReplay='+runReplay.toString()+';'+marker),contentType:'text/javascript'});}return route.fulfill({path:file});});
 await page.addInitScript(()=>localStorage.setItem('wetter.preferences.v1',JSON.stringify({startup:'last',last:{name:'Freilingen',lon:7.84,lat:50.56,kind:'Ort',region:'Westerwald',country:'Deutschland',countryCode:'DE'}})));
 await page.goto(origin+'/',{waitUntil:'load'});await page.waitForSelector('.hourly');
 const report=await page.evaluate(args=>globalThis.__nativeMassReplay(args),{manifest,tile});
 const expected=[[514,.0234375,0],[467,.015625,.0009765625],[495,.0078125,.0009765625],[561,.078125,.0411376953125]];
 for(let i=0;i<report.length;i++){const r=report[i],[n,water,solid]=expected[i];assert.equal(r.n,n);assert.deepEqual(r.exact,[water,solid]);assert.equal(r.rain,water);assert.equal(r.snow,solid);assert.equal(r.defaultSnow,solid);assert.ok(Math.abs(r.amount2-r.previous-water)<1e-8,JSON.stringify(r));assert.ok(r.icon&&r.condition,JSON.stringify(r));assert.equal(r.oldMass,null);assert.equal(r.invalidMass,null);assert.equal(r.malformedMass,null);assert.notEqual(r.old,water);assert.equal(r.wrongPoint,null);assert.equal(r.unchanged,false);assert.equal(r.newer,true);assert.deepEqual(r.restoredPair,[water,solid]);}
 // Exact absent snowfall doesn't prove an atmospheric phase near zero.
 assert.equal(report[0].quickHours,13);assert.equal(report[0].quickOutside,0);assert.notEqual(report[0].phase,'snow');assert.notEqual(report[0].phase,'mixed_interval');
 assert.equal(report[3].phase,'snow');
 assert.deepEqual(errors,[]);console.log('PASS real native mass through source decoder, forecastPeriod, weather classification and cache restore',engine,JSON.stringify(report));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
