'use strict';
// Actual source-field and RV replay through the regular home/hour/day UI.
// Transport is intercepted; no claim that these archived values are live.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const fixture=require('./fixtures/model-snow-point-proof-20270101.json'),radar=require('./fixtures/model-snow-alternative-rv-20270101.json');
const root=path.resolve(__dirname,'..'),origin='https://wetternah-snow-replay.invalid',now=Date.parse('2027-01-01T12:25:00Z');
const seedSnowReplay=({point,rows,fixture,radar})=>{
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
  weatherRealEnabled=true;renderWeather();
 };

(async()=>{const browser=await chromium.launch({headless:true});try{for(const width of [320,390,1024]){
 const page=await browser.newPage({viewport:{width,height:844},timezoneId:'Europe/Berlin',serviceWorkers:'block'}),errors=[];
 try{page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(now));
 await page.route(/^https?:\/\//,route=>{const url=route.request().url();if(!url.startsWith(origin+'/'))return route.abort();const relative=new URL(url).pathname.replace(/^\//,'')||'index.html',file=path.resolve(root,relative);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();if(relative==='assets/app.js'){const source=fs.readFileSync(file,'utf8'),marker='weatherRealEnabled=true;initPreferences();initModelData();';assert.ok(source.includes(marker));return route.fulfill({body:source.replace(marker,'globalThis.__seedSnowReplay='+seedSnowReplay.toString()+';'+marker),contentType:'text/javascript'});}return route.fulfill({path:file});});
 const {point,rows}=fixture;
 await page.addInitScript(point=>{localStorage.setItem('wetter.preferences.v1',JSON.stringify({startup:'last',last:{name:'Freilingen',lon:point[0],lat:point[1],kind:'Ort',region:'Westerwald',country:'Deutschland',countryCode:'DE'}}));},point);
 await page.goto(origin+'/',{waitUntil:'load'});await page.waitForSelector('.hourly');
 await page.evaluate(args=>globalThis.__seedSnowReplay(args),{point,rows,fixture:{run:fixture.run,generated:fixture.generated,scales:fixture.scales,grid:fixture.grid,sourceGrid:fixture.sourceGrid,ledgerGenerated:fixture.ledgerGenerated,sourceMapManifestSha256:fixture.sourceMapManifestSha256,hourlySnowCM:fixture.hourlySnowCM},radar});
 const h=page.locator('.hour').filter({hasText:'14–15 Uhr'});assert.equal(await h.count(),1);
 assert.match(await h.innerText(),/2–5 mm[\s\S]*1–2 cm · Modellschätzung/);await h.click();
 assert.match(await page.locator('#hour-detail').innerText(),/1–2 cm · Modellschätzung/);
 assert.match(await page.locator('#hour-detail').innerText(),/Schneehöhe · Modell \(Stundenende\)/);
 await page.locator('#hour-detail .hour-source-details summary').click();assert.match(await page.locator('#hour-detail').innerText(),/keine Messung|nicht zur Teilmenge addieren/);
 const next=page.locator('.hour').filter({hasText:'15–16 Uhr'});assert.match(await next.innerText(),/2–5 cm · Modellschätzung/);
 const today=page.locator('[data-day="0"]');assert.match(await today.innerText(),/Neuschnee:.*Teilmenge[\s\S]*Nur Modell 14:00–00:00: 5–10 cm \(separat\)/);
 if(!await page.locator('.day-open').count())await today.click();const afternoon=page.locator('[data-period="2"]');assert.match(await afternoon.innerText(),/Nur Modell 14:00–18:00:/);await afternoon.click();assert.match(await page.locator('#period-details').innerText(),/Neuschnee/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await page.locator('.day-open').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);assert.deepEqual(errors,[]);
 console.log('PASS actual D2 + RV replay through hour, afternoon and current day at '+width+'px');
 }finally{await page.close();}
 }}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
