'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const vm=require('node:vm');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const context=vm.createContext({});
for(const file of ['geography','geography-details'])vm.runInContext(fs.readFileSync('assets/'+file+'.js','utf8'),context);
for(const [key,hash] of Object.entries({
 rivers:'a066a7ac2e04cd92cd8a3a59a7b9b4bf61db96a9f549fd3685a4fb7e87ff3330',
 lakes:'68d9848c0575a021f982bca86801668652e35b98ec6977890ce44e9a5abacfac',
 region:'46b0373ee4834162a300ccc0b4567c4f4e82fa63714fa4cdd9fc3e7f7ab66686'
}))assert.equal(createHash('sha256').update(JSON.stringify(context.WEATHER_GEOGRAPHY_DETAILS[key])).digest('hex'),hash);
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'Europe/Berlin'});
  const errors=[],requested=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',req=>{if(req.url().includes('geography-details.js'))requested.push(req.url());});
  await page.route(/^https?:\/\//,route=>route.abort());
  await page.goto(pathToFileURL(path.resolve('index.html')).href);
  assert.equal(await page.locator('#page-weather.active .hero').count(),1);
  assert.equal(await page.locator('.real-day').count(),14);
  assert.equal(requested.length,0);
  await page.locator('#navigation button[data-page="warnings"]').click();
  assert.equal(requested.length,0);
  await page.locator('#navigation button[data-page="map"]').click();
  await page.waitForFunction(()=>window.WEATHER_GEOGRAPHY_DETAILS?.rivers.length>0);
  assert.equal(requested.length,1);
  await page.locator('#navigation button[data-page="weather"]').click();
  await page.locator('#navigation button[data-page="map"]').click();
  assert.equal(requested.length,1,'returning to the map reuses the loaded detail layer');
  assert.deepEqual(errors,[]);
  console.log('Lazy geography: 14 day rows, no startup/warnings request, exact map detail once and reused');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
