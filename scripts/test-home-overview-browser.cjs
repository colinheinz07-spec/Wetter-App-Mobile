const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit,firefox}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const engine=process.env.WEATHER_ENGINE||'chromium',browser=await ({chromium,webkit,firefox}[engine]).launch({
   executablePath:engine==='chromium'?process.env.WEATHER_CHROMIUM_PATH:undefined,headless:true,
   args:engine==='chromium'?['--no-sandbox']:[]});
 try {
  for(const viewport of [{width:320,height:740},{width:390,height:844},{width:1024,height:950}]){
   const page=await browser.newPage({viewport,serviceWorkers:'block',timezoneId:'Europe/Berlin'}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   const replay=process.env.WEATHER_HOME_REPLAY_DIR;
   const packet=replay?Object.fromEntries(['radar-points.json.gz','radar-phase.json.gz','satellite-cloud.json.gz'].filter(n=>fs.existsSync(path.join(replay,n))).map(n=>[n,fs.readFileSync(path.join(replay,n))])):{};
   await page.route(/^https?:\/\//,route=>{
    const f=path.basename(new URL(route.request().url()).pathname);
    if(packet[f])return route.fulfill({body:packet[f],contentType:'application/octet-stream',headers:{'access-control-allow-origin':'*'}});
    return route.abort();
   });
   await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'load'});
   await page.waitForSelector('#home-risk-title');
   const boxes=await page.evaluate(()=>['.hourly','.home-live-radar','.forecast','#home-risk-outlook','.parameter-panel'].map(s=>document.querySelector(s).getBoundingClientRect().top));
   assert.ok(boxes.every((b,i)=>!i||b>boxes[i-1]),'requested visual order on phone and desktop');
   assert.equal(await page.locator('#home-map-radar').getAttribute('width'),'720');
   assert.equal(await page.locator('.forecast [data-day]').count(),14);
   assert.equal(await page.locator('.hourly [data-hour]').count(),24);
   assert.equal(await page.locator('.hourly .hour-probability').count(),24);
   assert.equal(await page.locator('.hourly [data-hour="0"] .hour-probability').isVisible(),false,'current hour has no forecast probability');
   assert.equal(await page.locator('.hourly .hour-wind').count(),24);
   await page.locator('.hourly [data-hour="1"]').click();
   assert.equal(await page.locator('.hourly [data-hour="1"]').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('.hourly [data-hour="0"]').getAttribute('aria-pressed'),'false');
   assert.equal(await page.locator('#hour-detail [aria-label="Niederschlagswahrscheinlichkeit"]').count(),1);
   await page.locator('.hourly [data-hour="0"]').click();
   assert.match(await page.locator('#hour-detail').innerText(),/Schneehöhe/);
   const hourSources=page.locator('#hour-detail .hour-source-details');
   assert.equal(await hourSources.getAttribute('open'),null);
   assert.doesNotMatch(await page.locator('#hour-detail').innerText(),/Taupunkt|Kurzfristkorrektur/);
   await hourSources.locator('summary').click();
   assert.match(await hourSources.innerText(),/Taupunkt|Datenquellen|Quellen und Details/);
   await hourSources.locator('summary').click();
   assert.ok(await page.locator('#hour-detail .detail-item').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)),'hour details never cover neighboring values');
   assert.doesNotMatch(await page.locator('[data-day="0"]').innerText(),/Gesamtmenge unklar|Temperaturdaten unvollständig|Kurzfristprognose/);
   if(!await page.locator('.day-open').count())await page.locator('[data-day="0"]').click();
   assert.equal(await page.locator('.day-open [data-period]').count(),4);
   assert.equal(await page.locator('.day-open .period-condition').count(),4);
   assert.equal(await page.locator('.day-open .period-toggle .period-temperature').count(),4);
   for(const value of await page.locator('.day-open .period-temperature').allTextContents())assert.match(value,/^(?:-?\d+ °C|—)$/);
   await page.locator('[data-period="0"]').click();
   assert.equal(await page.locator('#period-details').count(),1);
   const periodSources=page.locator('#period-details .period-source-details');
   assert.equal(await periodSources.getAttribute('open'),null);
   assert.doesNotMatch(await page.locator('#period-details').innerText(),/Phasengrundlage|Modellfamilien/);
   await periodSources.locator('summary').click();
   assert.match(await periodSources.innerText(),/Phasengrundlage/);
   assert.match(await periodSources.innerText(),/Temperaturdaten/);
   await periodSources.locator('summary').click();
   assert.doesNotMatch(await page.locator('.day-open .period-toggle').allTextContents().then(x=>x.join(' ')),/Modellfamilien|Wahrsch\. —/);
   await page.locator('[data-close-period]').click();
   assert.equal(await page.locator('#period-details').count(),0);
   await page.locator('.day-open').evaluate(n=>{if(n.scrollWidth>n.clientWidth+1)throw Error('Day period grid overflows')});
   // Use real home rendering and real four-tile navigation with a controlled
   // warning-system response. One merged event changes level during tomorrow.
   await page.evaluate(()=>{
    const day=new Date();day.setDate(day.getDate()+1);
    const bounds=[0,6,12,18,24].map(h=>{const b=new Date(day);b.setHours(h,0,0,0);return +b});
    const make=(kind,type,levels)=>({kind,type,state:'forecast',level:Math.max(...levels),start:bounds[0],end:bounds[4],peakStart:bounds[0],peakEnd:bounds[4],value:NaN,unit:'',period:24,models:['Test'],note:'Test warning phases',severityPhases:levels.map((level,i)=>({level,start:bounds[i],end:bounds[i+1]})).filter(p=>p.level)});
    const warnings=[make('wind','Wind / Sturm',[1,2,4,1]),make('storm','Gewitter',[0,2,3,0])];
    globalThis.__originalWarningSystem=globalThis.WeatherWarningSystem;
    globalThis.WeatherWarningSystem={...globalThis.WeatherWarningSystem,pointWarnings:()=>warnings,refreshPoint:()=>{}};
   });
   await page.locator('[data-day="1"]').click();
   const tiles=page.locator('.day-open [data-period]');
   assert.deepEqual(await tiles.locator('.wx-windsock').evaluateAll(nodes=>nodes.map(el=>el.getAttribute('data-wind-level'))),['1','2','4','1']);
   assert.deepEqual(await tiles.locator('.wx-windsock-flag').evaluateAll(nodes=>nodes.map(el=>el.getAttribute('fill'))),['#ffffff','#d51f32','#d51f32','#ffffff']);
   assert.equal(await tiles.nth(1).locator('.wx-storm-warning').count(),0);
   assert.equal(await tiles.nth(2).locator('.wx-storm-warning').count(),1);
   assert.equal(await tiles.nth(3).locator('.wx-storm-warning').count(),0);
   await tiles.nth(2).click();
   assert.match(await page.locator('#period-details').innerText(),/Windwarnung\s+Level 4/);
   assert.match(await page.locator('#period-details').innerText(),/Gewitterwarnung\s+Level 3/);
   assert.match(await page.locator('#period-details').innerText(),/Böen \(max\.\)/);
   await page.locator('[data-close-period]').click();
   await page.evaluate(()=>{globalThis.WeatherWarningSystem=globalThis.__originalWarningSystem;delete globalThis.__originalWarningSystem});
   assert.equal(await page.locator('.home-risk-day').count(),3);
   const riskText=await page.locator('.home-risk').innerText();
   assert.match(riskText,/Nur teilweise abgedeckt/);
   assert.match(riskText,/Keine Entwarnung bei Datenlücken\./);
   assert.equal(await page.locator('#page-weather .model-comparison').count(),0);
   assert.equal(await page.locator('#home-map-temperature').count(),1);
   assert.equal(await page.locator('#home-map-wind').count(),1);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scroll');
   if(packet['satellite-cloud.json.gz']){
    await page.locator('.home-live-radar').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>/\d:\d{2}.*CTH/.test(document.querySelector('#home-cloud-time')?.textContent),{},{timeout:20000});
    console.log(await page.locator('#home-cloud-time').innerText(),await page.locator('#home-value-radar').innerText());
   }
   if(process.env.WEATHER_HOME_SCREENSHOT&&viewport.width===390)await page.screenshot({path:process.env.WEATHER_HOME_SCREENSHOT,fullPage:true});
   // Existing iPhone entry point -> same fullscreen canvas -> clearly
   // labelled model-only timeline. No provider data in this offline UI
   // test; independently pinned actual-source samples are tested separately.
   await page.locator('[data-home-map="radar"]').click();
   await page.waitForSelector('#page-map.map-fullscreen.active');
   const bridge=page.locator('#map-weather-bridge');
   assert.equal(await bridge.isVisible(),true);assert.match(await bridge.innerText(),/bis zu 72 h/);
   await bridge.click();
   assert.match(await page.locator('#map-full-title').innerText(),/Modellvorhersage/);
   assert.match(await page.locator('#map-overlay-data').innerText(),/KEINE MODELLDATEN/);
   assert.equal(await page.locator('#map-time').isDisabled(),true);
   assert.match(await page.locator('#map-valid').textContent(),/Keine passende Modellprognose/);
   await bridge.click();
   assert.match(await page.locator('#map-full-title').innerText(),/Satellit|Radar|Wolken/);
   // Test-only complete miniature model with explicit timestamps and fields,
   // exercising the real renderer and slider. It is not production evidence.
   await page.evaluate(()=>{
    const run=new Date(Math.floor(Date.now()/3600000)*3600000-3600000).toISOString(),hours=Array.from({length:85},(_,i)=>i),frames={},decoded=new Map();
    for(const h of hours){
     frames[h]={cloud:true,rainTotal:true,ww:true,temp2:true,dew:true,rh2:true};
     for(const [k,v] of [['cloud',800],['rainTotal',h*2],['ww',61],['temp2',50],['dew',40],['rh2',850]])decoded.set(h+'/'+k,new Int16Array(4).fill(v));
    }
    const model={nativeMap:true,file:'icon-eu-de',model:'ICON-EU',run,generated:run,grid:{west:13,south:52,step:1,nx:2,ny:2,scale:.1,missing:-32768},hours,frames,decoded};
    nativeMapModels.set('icon-eu-de',model);nativeMapModels.set('icon-eu',{...model,file:'icon-eu'});
   });
   // Clicking from the nowcast endpoint starts at that validity or later,
   // never a fabricated 5-minute model frame.
   await page.evaluate(()=>{selectLiveNowcast(120)});
   await bridge.click();
   await page.waitForFunction(()=>mapFutureHours.length>0&&mapSource==='model'&&mapLayer==='weathercombo');
   assert.match(await page.locator('#map-overlay-data').innerText(),/MODELL · keine Messung/);
   assert.match(await page.locator('#map-full-subtitle').innerText(),/ICON-EU.*Prognose/);
   const times=await page.evaluate(()=>({first:mapLeadTime(realData(),mapFutureHours[0]),last:mapLeadTime(realData(),mapFutureHours.at(-1)),selected:mapLeadTime(realData(),mapHour),start:weatherForecastBridge.start,now:Date.now(),count:mapFutureHours.length}));
   assert(times.first>=times.start&&times.last<=times.now+72*3600000&&times.last>=times.now+70*3600000&&times.count>60);
   assert.equal(times.selected,times.first);
   await page.locator('#map-time').evaluate(n=>{n.value=n.max;n.dispatchEvent(new Event('input',{bubbles:true}))});
   await page.waitForFunction(()=>mapHour===mapFutureHours.at(-1));
   assert.match(await page.locator('#map-time').getAttribute('aria-valuetext'),/Uhr/);
   assert.match(await page.locator('#map-interval').textContent(),/Modelllauf ICON-EU.*Niederschlagsrate im Mittel.*Keine Radar- oder Satellitenmessung/);
   assert.equal(await page.locator('#model-canvas').count(),1);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'forecast handoff no horizontal overflow');
   await bridge.click();
   assert.equal(await page.evaluate(()=>mapSource),'live');
   assert.equal(await page.evaluate(()=>liveMinute),120,'return preserves selected nowcast offset');
   await page.locator('#map-full-close').click();
   await page.waitForSelector('#page-weather.active');

   await page.locator('[data-home-risk-open]').click();
   await page.waitForSelector('#page-warnings.active');
   await page.locator('[data-page="expert"]').click();
   await page.waitForSelector('#page-expert .model-comparison');
   assert.equal(await page.locator('#page-expert #icon-eps-panel').count(),1);
   assert.deepEqual(errors,[]);
   console.log(engine,viewport.width,'order, 720px radar, 14 days, 3 risk days, warnings navigation, expert model comparison: OK');
   await page.close();
  }
  await require('./test-dynamic-weather-browser.cjs').run(browser,engine);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
