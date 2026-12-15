const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit,firefox}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const engine=process.env.WEATHER_ENGINE||'chromium',browser=await ({chromium,webkit,firefox}[engine]).launch({
   executablePath:engine==='chromium'?process.env.WEATHER_CHROMIUM_PATH:undefined,headless:true,
   args:engine==='chromium'?['--no-sandbox']:[]});
 try {
  for(const viewport of [{width:390,height:844},{width:1024,height:950}]){
   const page=await browser.newPage({viewport,serviceWorkers:'block'}),errors=[];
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
   assert.equal(await page.locator('.hourly .hour-wind').count(),24);
   await page.locator('.hourly [data-hour="1"]').click();
   assert.equal(await page.locator('.hourly [data-hour="1"]').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('.hourly [data-hour="0"]').getAttribute('aria-pressed'),'false');
   assert.match(await page.locator('#hour-detail').innerText(),/Niederschlagswahrscheinlichkeit/);
   if(!await page.locator('.day-open').count())await page.locator('[data-day="0"]').click();
   assert.equal(await page.locator('.day-open [data-period]').count(),4);
   assert.equal(await page.locator('.day-open .period-condition').count(),4);
   assert.equal(await page.locator('.day-open .period-toggle .period-temperature').count(),4);
   for(const value of await page.locator('.day-open .period-temperature').allTextContents())assert.match(value,/^(?:-?\d+ °C|—)$/);
   await page.locator('[data-period="0"]').click();
   assert.equal(await page.locator('#period-details').count(),1);
   await page.locator('[data-close-period]').click();
   assert.equal(await page.locator('#period-details').count(),0);
   for(const selector of ['.day-open','.day-open .period-grid','.day-open .hour-detail']){
    const overflow=await page.locator(selector).evaluate(n=>({width:n.clientWidth,scroll:n.scrollWidth,children:[...n.querySelectorAll('*')].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+1).slice(0,6).map(el=>[el.className?.baseVal||el.className,el.textContent?.slice(0,80),el.clientWidth,el.scrollWidth])}));
    assert.ok(overflow.scroll<=overflow.width+1,selector+' overflows at '+viewport.width+' px: '+JSON.stringify(overflow));
   }
   assert.equal(await page.locator('.home-risk-day').count(),3);
   assert.match(await page.locator('.home-risk').innerText(),/Datenabdeckung je Gefahr unterschiedlich. Keine Entwarnung./);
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
   await page.locator('[data-home-risk-open]').click();
   await page.waitForSelector('#page-warnings.active');
   await page.locator('[data-page="expert"]').click();
   await page.waitForSelector('#page-expert .model-comparison');
   assert.equal(await page.locator('#page-expert #icon-eps-panel').count(),1);
   assert.deepEqual(errors,[]);
   console.log(engine,viewport.width,'order, 720px radar, 14 days, 3 risk days, warnings navigation, expert model comparison: OK');
   await page.close();
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
