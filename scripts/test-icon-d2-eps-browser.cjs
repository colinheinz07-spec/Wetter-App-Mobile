'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const zlib=require('node:zlib'),{pathToFileURL}=require('node:url');
const {chromium,webkit}=require('playwright');
const packet=fs.readFileSync(process.argv[2]);
const run=Date.parse(JSON.parse(zlib.gunzipSync(packet)).run);
require('../assets/icon-d2-eps.js');
const {accept,values}=globalThis.wetterNahEps;
const payload=()=>JSON.parse(zlib.gunzipSync(packet));
assert.equal(values(accept(payload()),[7.833,50.559],run+3600000)[0].frost,20);
assert.equal(values(accept(payload()),[9.993,53.552],run+3600000)[0].frost,0);
assert.deepEqual(values(accept(payload()),[20,53],run+3600000),[]);
assert.deepEqual(values(accept(payload()),[7.833,50.559],run+11*3600000+1),[]);
assert.equal(values(accept(payload()),[7.833,50.559],run+6*3600000).length,1);
const incomplete=payload();incomplete.members.pop();assert.equal(accept(incomplete),null);
const dates=payload();dates.frames[0].valid=dates.frames[1].valid;assert.equal(accept(dates),null);
const gap=payload(),n=gap.grid.nx*gap.grid.ny;
const k=Math.round((50.559-47)/.02)*551+Math.round((7.833-5)/.02);
const counts=Buffer.from(gap.frames[0].counts,'base64');counts[k]=255;counts[k+n]=255;counts[k+n*2]=255;gap.frames[0].counts=counts.toString('base64');
assert.equal(values(accept(gap),[7.833,50.559],run+3600000).length,1);
(async()=>{
 const engine=process.env.EPS_ENGINE||'chromium';
 const browser=await (engine==='webkit'?webkit:chromium).launch({executablePath:engine==='chromium'?process.env.WEATHER_CHROMIUM_PATH:undefined,headless:true});
 try {
  for(const [name,lon,lat,expected] of [['Freilingen',7.833,50.559,20],['Hamburg',9.993,53.552,0],['Ausserhalb',21,54,null]]){
   const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
   let requests=0;
   page.on('pageerror',e=>errors.push(e.message));
   await page.clock.setFixedTime(new Date(run+3600000));
   await page.addInitScript(s=>localStorage.setItem('wetter.preferences.v1',JSON.stringify({startup:'last',last:{...s,kind:'Ort',country:'Deutschland',countryCode:'DE'}})),{name,lon,lat});
   await page.route(/^https?:\/\//,r=>{
    if(!r.request().url().includes('/mobile-eps-data/temperature.json.gz'))return r.abort();
    requests++;
    return r.fulfill({body:packet,contentType:'application/octet-stream',headers:{'access-control-allow-origin':'*'}});
   });
   await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'load'});
   await page.locator('[data-page="expert"]').click();
   const panel=page.locator('#icon-eps-panel');
   await panel.locator('summary').click();
   assert.equal(requests,0);
   await panel.locator('button').click();
   const result=panel.locator('[data-eps-result]');
   await page.waitForFunction(()=>/unter 0 °C|keine aktuellen vollständigen/.test(document.querySelector('[data-eps-result]')?.textContent||''));
   assert.equal(requests,1);
   const answer=await result.innerText();
   if(expected===null)assert.match(answer,/keine aktuellen vollständigen/);
   else{
    assert.match(answer,new RegExp(expected+'/20 Mitglieder unter 0 °C'));
    assert.match(answer,/keine kalibrierte Eintrittswahrscheinlichkeit/);
    assert.match(answer,/kein Nachweis für Straßenglätte/);
   }
   await page.locator('[data-page="weather"]').click();
   await page.locator('[data-page="expert"]').click();
   assert.equal(await panel.evaluate(n=>n.open),true);
   assert.equal(await result.innerText(),answer);
   assert.equal(requests,1);
   assert.deepEqual(errors,[]);
   console.log(engine,name,answer.replaceAll('\n',' '));
   await context.close();
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
