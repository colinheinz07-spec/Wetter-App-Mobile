'use strict';
// Actual source-field and RV replay through the regular home/hour/day UI.
// Transport is intercepted; no claim that these archived values are live.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const fusion=require('./fixtures/freilingen-rv-snow-fusion-20270101.json'),winter=require('./fixtures/history-winter-freilingen-20270101.json');
const fixture=require('./fixtures/model-snow-point-proof-20270101.json'),radar=require('./fixtures/model-snow-alternative-rv-20270101.json');
const root=path.resolve(__dirname,'..'),origin='https://wetternah-snow-replay.invalid',now=Date.parse('2027-01-01T12:25:00Z');
const seedSnowReplay=({point,rows,fixture,radar,fused})=>{
  const d={model:'ICON-D2',run:fixture.run,generated:fixture.generated,scales:fixture.scales,grid:{west:point[0],south:point[1],step:fixture.grid.step,nx:1,ny:1,scale:.1,missing:-32768},pointNative:true,pointLocation:point,sourceGrid:fixture.sourceGrid,hours:rows.map(r=>r.h),frames:{}};
  for(const row of rows){const f={};for(const [id,value] of Object.entries(row)){if(!Number.isFinite(value)||!Number.isFinite(d.scales[id]))continue;const b=new ArrayBuffer(2);new DataView(b).setInt16(0,Math.round(value/d.scales[id]),true);f[id]=btoa(String.fromCharCode(...new Uint8Array(b)));}d.frames[row.h]=f;}
  pointModelCache.set(pointKey(point),[d]);
  const proof={model:'ICON-D2',run:fixture.run,generated:fixture.ledgerGenerated,grid:fixture.grid,sourceProduct:'icon-d2-de',quantitySourceProduct:'icon-d2-native-hourly-snow-proof',snowLedgerOnly:true,snowLedgerSource:{sourceMapManifestSha256:fixture.sourceMapManifestSha256},pointKey:pointKey(point),gridPoint:point,sourceGrid:fixture.sourceGrid,hourlySnowCM:fixture.hourlySnowCM};
  snowLedgers.set('verified-fixture',proof);
  // Use exactly the immutable, valid 5-minute RV source amounts supplied by
  // the fixture. The app still performs all clipping, addition, phase,
  // native estimate, coverage and presentation decisions.
  const base=Date.parse(radar.run),frames={};for(const r of radar.rows){const b=new ArrayBuffer(2);new DataView(b).setInt16(0,Math.round(r.amountMM*100),true);frames[(Date.parse(r.end)-base)/60000]=btoa(String.fromCharCode(...new Uint8Array(b)));}
  radarNowcastData={schema:1,product:'RV',time:radar.run,grid:{west:point[0],south:point[1],step:.01,nx:1,ny:1,scale:.01,missing:-32768},frames};
  if(fused){
   // These are exact point values from the immutable RY/RW and HymecNG
   // packets; preserve the real five-minute valid times and source codes.
   Object.defineProperty(WeatherObservation,'radar',{configurable:true,get:()=>({generated:fused.radar.history.generated})});
   const obs=fused.radar.history.values.map(r=>({...r,start:r.start*1000,end:r.end*1000,source:'DWD RADOLAN '+r.source}));
   WeatherObservation.observedIntervals=(_p,start,end)=>obs.filter(r=>r.start>=start&&r.end<=end);
   WeatherObservation.accumulation=(p,start,end)=>{let cursor=start,sum=0,covered=0;for(const r of WeatherObservation.observedIntervals(p,start,end)){if(r.start!==cursor)break;sum+=r.amount;covered+=r.end-r.start;cursor=r.end;}return {sum:covered?sum:NaN,covered,through:cursor,complete:cursor===end};};
   const phaseEntries=[...fused.phaseA.filter(r=>!r.error).map(r=>({time:r.time,code:r.phase.Freilingen})),...fused.phaseB.rows.map(r=>({time:r.time,code:r.phase}))];
   const phaseMap=new Map(phaseEntries.map(r=>[r.time*1000,{time:r.time*1000,value:{schema:1,product:'HymecNG',time:new Date(r.time*1000).toISOString(),grid:{west:point[0],south:point[1],step:.01,nx:1,ny:1,missing:255},classes:btoa(String.fromCharCode(r.code))}}]));
   const baseAt=satelliteFrames.atOrBefore.bind(satelliteFrames);satelliteFrames.atOrBefore=(kind,t,tol)=>kind==='phase'&&phaseMap.has(t)?phaseMap.get(t):baseAt(kind,t,tol);
  }
  weatherRealEnabled=true;renderWeather();
   globalThis.__snowReplayReport=()=>{const d=forecastCalendarDays(point,Date.now(),null,2)[0];return {day:document.querySelector('[data-day="0"]')?.innerText,bounds:displaySnowBounds(d),coverage:forecastSnowCoverage(d),periods:d.periods.map(p=>({start:p.start,end:p.end,rain:p.rain,closed:p.closedRadarWaterComplete,bounds:displaySnowBounds(p),hours:p.localHours?.map(h=>({start:h.start,rain:h.rain,bounds:displaySnowBounds(h),temps:h.snowTemperatureSpan,history:h.historical,phase:h.weather?.phaseRecord,rows:h.segments?.length}))})),packets:[...historicalPhasePackets.keys()]};};
 };

(async()=>{const browser=await chromium.launch({headless:true});try{for(const [width,full] of [[320,false],[390,false],[1024,false],[320,true],[390,true],[1024,true]]){
 const page=await browser.newPage({viewport:{width,height:844},timezoneId:'Europe/Berlin',serviceWorkers:'block'}),errors=[];
 try{page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(full?Date.parse('2027-01-01T13:45:00Z'):now));
 await page.route(/^https?:\/\//,route=>{const url=route.request().url();if(full&&url.includes('/hourly-phase/1798808400/2-2.json.gz'))return route.fulfill({body:Buffer.from(winter.packetBase64,'base64'),contentType:'application/gzip',headers:{'access-control-allow-origin':'*'}});if(!url.startsWith(origin+'/'))return route.abort();const relative=new URL(url).pathname.replace(/^\//,'')||'index.html',file=path.resolve(root,relative);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();if(relative==='assets/app.js'){const source=fs.readFileSync(file,'utf8'),marker='weatherRealEnabled=true;initPreferences();initModelData();';assert.ok(source.includes(marker));return route.fulfill({body:source.replace(marker,'globalThis.__seedSnowReplay='+seedSnowReplay.toString()+';'+marker),contentType:'text/javascript'});}return route.fulfill({path:file});});
 const selected=full?fusion.point:fixture,{point,rows}=selected;const selectedRadar=full?{run:fusion.radar.rv.time,rows:Object.entries(fusion.radar.rv.values).map(([m,v])=>({end:new Date(Date.parse(fusion.radar.rv.time)+Number(m)*60000).toISOString(),amountMM:v/100}))}:radar;
 await page.addInitScript(point=>{localStorage.setItem('wetter.preferences.v1',JSON.stringify({startup:'last',last:{name:'Freilingen',lon:point[0],lat:point[1],kind:'Ort',region:'Westerwald',country:'Deutschland',countryCode:'DE'}}));},point);
 await page.goto(origin+'/',{waitUntil:'load'});await page.waitForSelector('.hourly');
 await page.evaluate(args=>globalThis.__seedSnowReplay(args),{point,rows,fixture:{run:selected.run,generated:selected.generated,scales:selected.scales,grid:selected.grid,sourceGrid:selected.sourceGrid,ledgerGenerated:selected.ledgerGenerated,sourceMapManifestSha256:selected.sourceMapManifestSha256,hourlySnowCM:selected.hourlySnowCM},radar:selectedRadar,fused:full?fusion:null});
 const h=page.locator('.hour').filter({hasText:'14–15 Uhr'});assert.equal(await h.count(),1);
 if(full){try{await page.waitForFunction(()=>{const t=document.querySelector('[data-day="0"]')?.innerText||'';return t.includes('Gesamt:')&&t.includes('3–6 cm')&&!/Teilmenge|Nur Modell|separat/.test(t)},{},{timeout:20000});}catch(e){console.error('FULL REPLAY DIAGNOSTIC',JSON.stringify(await page.evaluate(()=>globalThis.__snowReplayReport())));throw e;}assert.match(await h.innerText(),/14–15 Uhr/);}else assert.match(await h.innerText(),/2–5 mm[\s\S]*1–1,5 cm/);await h.click();
 assert.match(await page.locator('#hour-detail').innerText(),full?/1–2 mm[\s\S]*0,5–1 cm/:/1–1,5 cm/);
 assert.match(await page.locator('#hour-detail').innerText(),full?/Schneehöhe · letzte Messung/:/Schneehöhe · Modell \(Stundenende\)/);
 await page.locator('#hour-detail .hour-source-details summary').click();assert.match(await page.locator('#hour-detail').innerText(),/Keine Schneehöhenmessung/);
 const next=page.locator('.hour').filter({hasText:'15–16 Uhr'});assert.match(await next.innerText(),full?/1 cm/:/2,5–3 cm/);
 const today=page.locator('[data-day="0"]');if(full){assert.match(await today.innerText(),/Neuschnee: 3–6 cm/);assert.doesNotMatch(await today.innerText(),/Teilmenge|Nur Modell|separat/);}else{assert.match(await today.innerText(),/Neuschnee:.*Teilmenge|Noch erwartet:.*Neuschnee/);assert.doesNotMatch(await today.innerText(),/Nur Modell|separat/);}
 if(!await page.locator('.day-open').count())await today.click();const afternoon=page.locator('[data-period="2"]');assert.match(await afternoon.innerText(),/Neuschnee/);assert.doesNotMatch(await afternoon.innerText(),/Nur Modell|separat/);await afternoon.click();assert.match(await page.locator('#period-details').innerText(),/Neuschnee/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await page.locator('.day-open').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);assert.deepEqual(errors,[]);
 console.log('PASS '+(full?'actual full day RY/RW/HymecNG/RV/model fusion':'actual D2 + RV, genuinely incomplete history')+' through hour, afternoon and day at '+width+'px');
 }finally{await page.close();}
 }}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
