'use strict';
// Browser regression through index.html. The Freilingen replay uses exact
// original weather values; the isolated temperature branch tests presentation
// with controlled data and is not meteorological evidence.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const baseline=process.env.FREILINGEN_BASELINE||'';
const replay=require('./fixtures/freilingen-cloud-conflict-20261206.json');
const root=path.resolve(__dirname,'..'),origin='https://wetternah-replay.invalid';
const real=require('./fixtures/freilingen-cloud-conflict-20261227.json');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  for(const mode of ['original','stale','missing',...(baseline?[]:['real-model'])]){
   const sample=mode==='real-model'?real:replay,{replayTime,point,height}=sample;
   const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Berlin',serviceWorkers:'block'});
   const page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.setFixedTime(new Date(replayTime*1000));
    await page.route(/^https?:\/\//,route=>{
     const url=route.request().url();
     if(url.startsWith(origin+'/')){
      const name=new URL(url).pathname.replace(/^\//,'')||'index.html',file=path.resolve(root,name);
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
      if(name==='assets/app.js'){
       const text=baseline?execFileSync('git',['show',baseline+':assets/app.js'],{cwd:root,encoding:'utf8'}):fs.readFileSync(file,'utf8');
       const body=text.replace('weatherRealEnabled=true;initPreferences();initModelData();',
        `localHeights.set(pointKey(${JSON.stringify(point)}),${height});
         ${['original','real-model'].includes(mode)?'':"temperatureForecastAt=()=>({value:5,source:'Nur Browser-Test'});"}
         weatherRealEnabled=true;initPreferences();initModelData();`);
       return route.fulfill({body,contentType:'text/javascript'});
      }
      return route.fulfill({path:file});
     }
     const data=!['original','real-model'].includes(mode)?null:url.includes('mobile-observed-surface/surface-observations.json.gz')?sample.station:url.includes('mobile-satellite-cloud/satellite-cloud.json.gz')?sample.cth:mode==='real-model'&&url.includes('mobile-live-data/index.json')?sample.manifest:mode==='real-model'&&url.includes('mobile-live-data/tile-7_50.json.gz')?sample.tile:null;
     return data?route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}}):route.abort();
    });
    await page.addInitScript(({point,time,mode})=>{
     const [lon,lat]=point,key=point.map(x=>x.toFixed(5)).join(',');
     localStorage.setItem('wetter.preferences.v1',JSON.stringify({startup:'last',last:{name:'Freilingen',lon,lat,kind:'Ort',region:'Westerwald',country:'Deutschland',countryCode:'DE'}}));
     if(mode==='stale')localStorage.setItem('wetter-mobile-local-analysis-v1',JSON.stringify({key,sample:{run:time-3*3600000,generated:time-3*3600000+5000,center:point,values:{temp2:-2}}}));
    },{point,time:replayTime*1000,mode});
    await page.goto(origin+'/',{waitUntil:'load'});
    assert.equal(await page.locator('#location-name').innerText(),'Freilingen');
    if(mode==='original'){
     await page.waitForFunction(({baseline})=>baseline?document.querySelector('.hero .condition')?.textContent?.includes('Heiter'):document.querySelector('.hero .weather-evidence')?.textContent?.includes('Wolken im Satellitenbild'),{baseline});
     const source=await page.locator('.hero .live-source-list').textContent();
     if(baseline)assert.doesNotMatch(source,/Meteosat CTH/);
     else{
      assert.match(source,/SYNOP.*Meteosat CTH/);
      assert.equal(await page.locator('.hero .condition').textContent(),'Wetterzustand nicht bestätigt');
     }
    }else if(mode==='real-model'){
     await page.waitForFunction(()=>document.querySelector('.hero .condition')?.textContent==='Wolkig'&&document.querySelector('.hero .live-source-list')?.textContent?.includes('Abweichend: DWD SYNOP')&&document.querySelector('.hero .live-source-list')?.textContent?.includes('Meteosat CTH'));
     const source=await page.locator('.hero .live-source-list').textContent();
     assert.match(source,/ICON-D2-RUC.*Abweichend: DWD SYNOP.*Meteosat CTH/);
     // The user-facing card now carries concise uncertainty; full evidence
     // must still be readable after opening the existing source disclosure.
     assert.equal(await page.locator('.hero .weather-evidence').textContent(),'Bewölkung geschätzt');
     assert.doesNotMatch(await page.locator('.hero .weather-evidence').textContent(),/Ortsbewölkung modellgestützt geschätzt/);
     assert.match(source,/Ortsbewölkung modellgestützt geschätzt/);
     const sourceDetails=page.locator('.hero details.hero-sources');
     await sourceDetails.locator('summary').click();
     assert.equal(await sourceDetails.evaluate(e=>e.open),true);
     assert.match(await sourceDetails.innerText(),/Ortsbewölkung modellgestützt geschätzt/);
     assert.equal(await page.locator('.hero .hero-weather svg.weather-symbol').count()>0,true,'dynamic weather graphic visible');
     const current=page.locator('.hour[data-hour="0"]');
     await current.click();
     assert.match(await page.locator('#hour-detail').textContent(),/74\s*%/);
    }else{
     const expected=mode==='stale'?'-2':'—';
     const hero=page.locator('.hero .temp'),current=page.locator('.hour[data-hour="0"]'),other=page.locator('.hour[data-hour="1"]');
     assert.equal((await hero.textContent()).replace(/\s|°C/g,''),expected);
     assert.equal((await current.locator('strong').textContent()).replace(/\s|°/g,''),baseline?'5':expected);
     assert.equal((await other.locator('strong').textContent()).replace(/\s|°/g,''),'5');
     await current.click();
     assert.match(await page.locator('#hour-detail').textContent(),baseline?/Temperatur5 °C/:mode==='stale'?/Temperatur-2 °C/:/Temperatur— °C/);
     assert.match(await current.textContent(),baseline?/Prognose · keine Analyse/:mode==='stale'?/nicht aktuell/:/Keine aktuelle Temperatur/);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS: Freilingen '+mode+' '+(baseline?'baseline':'candidate')+' on weather page at 390px');
   }finally{await context.close();}
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
