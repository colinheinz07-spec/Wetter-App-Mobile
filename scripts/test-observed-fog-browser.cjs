'use strict';
// Exercises the weather card and local warning view with exact DWD station
// rows (no model, invented meteorological values or push destinations).
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const source=require('./fixtures/observed-fog-replay-20261203.json').data;
const root=path.resolve(__dirname,'..');
const choose=(id,t)=>source.rows.find(r=>r.id===id&&r.time*1000===t);
const utc=s=>Date.parse('2026-12-03T'+s+':00Z');
const cases=[
 {site:choose('10856',utc('08:00')),time:utc('08:06'),hero:'Nebel möglich',evidence:'Nicht bestätigt',visibility:100,local:/Nebelpotenzial.*Beobachtungsbasierter Risikohinweis/s,reject:/Dichter Nebel.*Aktuell beobachtet/s},
 {site:choose('10238',utc('09:00')),time:utc('09:06')+10000,hero:'Bedeckt',evidence:'Nebel möglich · Niederschlag nicht bestätigt',visibility:1000,local:/Nebelpotenzial.*Beobachtungsbasierter Risikohinweis/s,reject:/Dichter Nebel.*Aktuell beobachtet/s},
 {site:choose('10548',utc('08:00')),time:utc('08:06'),hero:'Gefrierender Nebel',visibility:120,local:/Gefrierender Nebel · L2.*Aktuell beobachtet/s},
 {site:choose('10548',utc('09:00')),time:utc('09:06')+10000,hero:'Bedeckt',evidence:'Nebel möglich · Niederschlag nicht bestätigt',visibility:1540,local:/Nebelpotenzial.*Beobachtungsbasierter Risikohinweis/s,reject:/Gefrierender Nebel.*Aktuell beobachtet/s},
 {site:choose('10582',utc('09:00')),time:utc('09:06')+10000,hero:'Dichter Nebel',visibility:110,local:/Nebel.*L2.*Aktuell beobachtet/s},
];
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  for(const test of cases){
   const {site,time,hero,evidence,visibility,local,reject}=test,c=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Berlin',serviceWorkers:'block'}),page=await c.newPage(),errors=[];
   try{
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.setFixedTime(new Date(time));
    // The test envelope replays what was available at the chosen wall clock;
    // the rows preserve their exact measurements and original valid times.
    const replay={...source,generated:Math.min(source.generated,time/1000),rows:source.rows.filter(r=>r.time*1000<=time)};
    await page.route(/^https?:\/\//,route=>route.request().url().includes('mobile-observed-surface/surface-observations.json.gz')?route.fulfill({json:replay,headers:{'access-control-allow-origin':'*'}}):route.abort());
    await page.addInitScript(s=>localStorage.setItem('wetter.preferences.v1',JSON.stringify({startup:'last',last:{name:s.name,lon:s.lon,lat:s.lat,kind:'Messstation',region:'Deutschland',country:'Deutschland',countryCode:'DE'}})),site);
    await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'load'});
    await page.waitForFunction(()=>WeatherObservation.surface?.rows?.length>0,{},{timeout:20000});
    assert.equal(await page.locator('#location-name').innerText(),site.name);
    await page.waitForFunction(({main,note})=>document.querySelector('.hero .condition')?.textContent===main&&(!note||document.querySelector('.hero .weather-evidence')?.textContent===note),{main:hero,note:evidence},{timeout:20000});
    assert.equal(await page.locator('.hero .condition').innerText(),hero);
    if(evidence)assert.equal(await page.locator('.hero .weather-evidence').innerText(),evidence);
    if(hero==='Gefrierender Nebel'){assert.equal(await page.locator('.hero .weather-symbol').getAttribute('data-asset'),'freezingfog');assert.equal(await page.locator('.hero .wx-ice-warning').count(),1);await page.locator('.hero').screenshot({path:'ui-symbols-observed-freezingfog.png'});}
    if(hero==='Dichter Nebel'){assert.equal(await page.locator('.hero .weather-symbol').getAttribute('data-asset'),'densefog');await page.locator('.hero').screenshot({path:'ui-symbols-observed-densefog.png'});}
    assert.match(await page.locator('.hour[data-hour="0"]').innerText(),new RegExp(hero));
    const group=page.locator('details.parameter-group').filter({hasText:'Wolken, Nebel & Sicht'});
    await group.locator('summary').click();
    const station=group.locator('.parameter-value').filter({hasText:'Sichtweite · Stationsmessung'});
    assert.equal((await station.locator('strong').innerText()).replace(/[.\s]/g,''),visibility+'m');
    assert.match(await station.locator('.p-desc').innerText(),/DWD SYNOP.*Messstation.*Entfernung.*Uhr/);
    const model=group.locator('.parameter-value').filter({hasText:'Sichtweite · Modell'});
    assert.match(await model.locator('strong').innerText(),/—/);
    await page.locator('#navigation button[data-page="warnings"]').click();
    const weather=await page.locator('#local-warning-list').innerText();
    assert.match(weather,local);
    assert.ok(weather.replace(/[.\s]/g,'').includes(visibility+'m'),weather);
    if(reject)assert.doesNotMatch(weather,reject);
    assert.deepEqual(errors,[]);
    console.log(site.name,new Date(time).toISOString(),hero,visibility+'m','(hero + Warnungen)');
   }finally{await c.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
