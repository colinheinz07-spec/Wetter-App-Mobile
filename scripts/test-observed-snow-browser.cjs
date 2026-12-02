'use strict';
// Replays real DWD data, without any weather-model responses. Run with
// a local copy of the archived input (URL in the error message below).
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const source='https://opendata.dwd.de/weather/weather_reports/synoptic/germany/geojson/Z__C_EDZW_20261202055500_bda01%2Csynop_bufr_GER_999999_999999__MW_271.geojson.gz';
const input=process.argv[2];if(!input)throw Error('Usage: node scripts/test-observed-snow-browser.cjs <SYNOP MW_271.gz>\n'+source);
const root=path.resolve(__dirname,'..');
const at=Date.parse('2026-12-02T06:00:00Z')/1000;
const testedAt=Date.parse('2026-12-02T21:00:00Z')/1000;
const replay=JSON.parse(execFileSync('python3',['-B','-c',[
 'import gzip,json,runpy,sys',
 'decode=runpy.run_path(sys.argv[1])["decode"]',
 'at,now=map(int,sys.argv[3:])',
 'rows=[r for r in decode(json.load(gzip.open(sys.argv[2])),now) if r["time"]==at]',
 'print(json.dumps(dict(schema=1,product="DWD-SYNOP-observations",generated=now,rows=rows)))',
].join('\n'),path.join(root,'scripts/ingest-observed-surface.py'),input,String(at),String(testedAt)],{encoding:'utf8'}));
const sample=(id,depth)=>{const s=replay.rows.find(r=>r.id===id);assert.equal(s?.values.snowDepth,depth);return s;};
const feldberg=sample('10908',13),oberstdorf=sample('10948',2),hohenpeissenberg=sample('10962',0);
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const c=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Berlin',serviceWorkers:'block'}),page=await c.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date(testedAt*1000));
  await page.route(/^https?:\/\//,route=>route.request().url().includes('mobile-observed-surface/surface-observations.json.gz')?route.fulfill({json:replay,headers:{'access-control-allow-origin':'*'}}):route.abort());
  await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'load'});
  await page.waitForFunction(()=>WeatherObservation.surface?.rows?.length>0,{},{timeout:20000});
  const select=async s=>{
   await page.evaluate(r=>localStorage.setItem('wetter.preferences.v1',JSON.stringify({startup:'last',last:{name:r.name,lon:r.lon,lat:r.lat,kind:'Messstation',region:'Deutschland',country:'Deutschland',countryCode:'DE'}})),s);
   await page.reload({waitUntil:'load'});
   await page.waitForFunction(name=>document.querySelector('#location-name')?.textContent===name&&WeatherObservation.surface?.rows?.length>0,s.name,{timeout:20000});
  };
  const panel=page.locator('.parameter-group').filter({hasText:'Niederschlag & Schnee'});
  const item=panel.locator('.parameter-value').filter({hasText:'Schneehöhe · letzte Stationsmessung'});
  const show=async()=>{if(!await panel.evaluate(e=>e.open))await panel.locator('summary').click();};
  for(const [sample,expected] of [[feldberg,13],[oberstdorf,2],[hohenpeissenberg,0]]){
   await select(sample);
   assert.equal(await page.evaluate(r=>WeatherObservation.snowDepthAt([r.lon,r.lat],r.height)?.value,sample),expected);
   await page.waitForFunction(value=>[...document.querySelectorAll('.parameter-value')].some(e=>e.querySelector('.p-label')?.textContent==='Schneehöhe · letzte Stationsmessung'&&e.querySelector('strong')?.textContent===value+' cm'),expected,{timeout:10000});
   await show();
   assert.match(await item.innerText(),new RegExp('(?:^|\\n)'+expected+' cm(?:$|\\n)'));
   const provenance=await item.locator('.p-desc').innerText();
   assert.ok(provenance.includes(sample.name),provenance);
   assert.match(provenance,/DWD SYNOP.*02\.12.*07:00 Uhr.*0 m Entfernung/);
   assert.match(await panel.locator('.parameter-value').filter({hasText:'Schneehöhe · Modell'}).innerText(),/Nicht verfügbar/);
   assert.match(await panel.locator('.parameter-value').filter({hasText:'Neuschnee heute'}).innerText(),/Menge unklar/);
   console.log(sample.name,expected+' cm',provenance);
  }
  await select({name:'Freilingen',lon:7.8347,lat:50.5592});
  await show();
  assert.match(await item.innerText(),/— cm.*Keine passende/s);
  assert.equal(await page.evaluate(r=>WeatherObservation.snowDepthAt([r.lon+.01,r.lat],r.height+800),feldberg),null,'reject a nearby but terrain-incompatible point');
  assert.equal(await page.evaluate(r=>WeatherObservation.snowDepthAt([r.lon+.01,r.lat],NaN),feldberg),null,'no transfer if target height is unknown');
  assert.deepEqual(errors,[]);
  console.log('PASS: 3 real DWD observations, accurate zero, time, provenance, altitude guard and separation from modeled snow and new snow.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
