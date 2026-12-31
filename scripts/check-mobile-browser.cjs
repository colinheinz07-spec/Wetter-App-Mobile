'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const source=require('node:fs').readFileSync(path.join(process.cwd(),'assets/app.js'),'utf8');
const rangeStart=source.indexOf('const forecastTempBands='),rangeEnd=source.indexOf('function dayRow(',rangeStart);
assert.ok(rangeStart>=0&&rangeEnd>rangeStart);
const {forecastTemperature,dayTemperatureRange}=require('node:vm').runInNewContext(source.slice(rangeStart,rangeEnd)+'\n({forecastTemperature,dayTemperatureRange})');
const rangeCases=[[3,7],[3,3],[7,3],[NaN,7],[3,NaN],[-12,23]].map(([low,high])=>forecastTemperature(low,'low',false,'Nachtminimum')+dayTemperatureRange(low,high,3,4)+forecastTemperature(high,'high',false,'Tageshöchstwert'));

(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 let errors=[],failures=[];
 for(const width of [320,360,390,768]){
  const context=await browser.newContext({viewport:{width,height:844},timezoneId:'Europe/Berlin',reducedMotion:'reduce',colorScheme:width===390?'light':'dark'});
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(width+': '+e.message));
  await page.route(/^https?:\/\//,route=>route.abort());
  await page.goto('file://'+path.join(process.cwd(),'index.html'),{waitUntil:'load'});
  await page.waitForTimeout(450);
  assert.equal(await page.locator('#navigation button[data-page]').count(),5,'Expected five sections');
  assert.ok(await page.locator('#page-weather .hero').count(), 'Weather hero not rendered');
  assert.ok(await page.locator('#welcome-date').textContent(),'Localized day should be shown');
  const theme=await page.evaluate(()=>document.documentElement.dataset.theme);
  assert.equal(theme,width===390?'light':'dark','System theme should match device preference');
  assert.ok(await page.locator('#page-weather .home-shortcuts button').count()===4,'Home shortcuts missing');
  const dimensions=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,nav:document.querySelector('#navigation').getBoundingClientRect().width}));
  if(dimensions.document>dimensions.viewport+3)failures.push(width+'px horizontal overflow '+JSON.stringify(dimensions));
  await page.locator('#navigation button[data-page="hazards"]').click();
  assert.ok(await page.locator('#page-hazards.active').count(),'Hazards menu not activated');
  assert.match(await page.locator('#hazard-selected-place').innerText(),/Standort: Berlin/,'Hazards must inherit the initial weather location');
  await page.locator('[data-hazard-tab="water"]').click();
  assert.equal(await page.locator('#hazard-water').isVisible(),true,'Flood area missing');
  await page.locator('#navigation button[data-page="expert"]').click();
  assert.ok(await page.locator('#expert-data details').count()>2,'Expert groups lost');
  await page.locator('[data-expert-help="SBCAPE"]').click();
  assert.equal(await page.locator('#parameter-help-dialog').evaluate(d=>d.open),true,'Parameter explanation did not open');
  assert.match(await page.locator('#parameter-help-description').innerText(),/Auftriebsenergie/);
  await page.locator('#parameter-help-close').click();
  assert.equal(await page.locator('#parameter-help-dialog').evaluate(d=>d.open),false,'Parameter explanation did not close');
  await page.locator('#navigation button[data-page="weather"]').click();
  assert.ok(await page.locator('#page-weather.active .forecast').count(),'7-day forecast missing');
  const firstDay=page.locator('.real-day[data-day="0"]');
  await firstDay.click();
  assert.equal(await firstDay.getAttribute('aria-expanded'),'true');
  assert.equal(await firstDay.locator('.forecast-water-equivalent').count(),1);
  assert.equal(await firstDay.locator('.forecast-water-equivalent').innerText(),'— mm','Offline without input must not show a total or an invented zero');
  const alignment=await page.evaluate(cases=>{
   const row=document.querySelector('.real-day'), measures=[],base=window.innerWidth;
   for (const markup of cases) {
    row.querySelector('.tempgroup').innerHTML=markup;
    const [l,track,h]=row.querySelector('.tempgroup').children;
    const rect=e=>{const r=e.getBoundingClientRect();return [r.left,r.right]};
    const f=track.querySelector('.range-fill');
    measures.push({track:rect(track),low:rect(l),high:rect(h),hasPoint:f?.classList.contains('range-point')??false,visible:getComputedStyle(track).visibility,fill:f?rect(f):null,overflow:document.documentElement.scrollWidth>base+3});
   }
   return measures;
  },rangeCases);
  assert.equal(alignment[1].hasPoint,true,'Equal forecasts need a visible marker');
  assert.equal(alignment[2].visible,'visible','Separate daytime/night extremes can be inverted');
  assert.equal(alignment[3].visible,'hidden','Missing value must not paint a data range');
  assert.equal(alignment[4].visible,'hidden','Missing value must not paint a data range');
  for(const x of alignment){
   assert.equal(x.high[1],alignment[0].high[1],'Right-hand value must not move');
   assert.equal(x.low[0],alignment[0].low[0],'Left-hand value must not move');
   assert.deepEqual(x.track,alignment[0].track,'Track must occupy the same space');
   assert.equal(x.overflow,false);
   if(x.fill)assert.ok(x.fill[0]>=x.track[0]&&x.fill[1]<=x.track[1]+.1,'Range must fit the track');
  }

  assert.equal(await page.locator('[data-period]').count(),4);
  const afternoon=page.locator('[data-period="2"]');
  await afternoon.click();
  assert.equal(await afternoon.getAttribute('aria-expanded'),'true');
  assert.match(await page.locator('#period-details').innerText(),/Nachmittag/);
  assert.doesNotMatch(await page.locator('#period-details').innerText(),/Niederschlagsdauer|Taupunkt/,'Technical details stay collapsed in the compact weather view');
  await page.locator('#period-details details summary').click();
  assert.match(await page.locator('#period-details').innerText(),/Niederschlagsdauer/);
  assert.match(await page.locator('#period-details').innerText(),/Taupunkt/);
  await page.locator('[data-period="1"]').click();
  assert.equal(await afternoon.getAttribute('aria-expanded'),'false');
  assert.match(await page.locator('#period-details').innerText(),/Vormittag/);
  const expanded=await page.evaluate(()=>document.documentElement.scrollWidth);
  if(expanded>width+3)failures.push(width+'px expanded forecast overflow '+expanded);
  await page.locator('[data-close-period]').click();
  assert.equal(await page.locator('#period-details').count(),0);
  await afternoon.click();
  await page.locator('.real-day[data-day="1"]').click();
  assert.equal(await page.locator('#period-details').count(),0);
  assert.equal(await page.locator('[data-period]').count(),4);
  await page.screenshot({path:'ui-'+width+'.png',fullPage:true});
  await context.close();
 }
 await browser.close();
 assert.deepEqual(failures,[],'Responsive overflow regression');
 assert.deepEqual(errors,[],'JS runtime error');
 console.log('PASS: 320 / 360 / 390 / 768 px in light/dark themes, navigation, 14-day, hazards and experts, no errors');
})().catch(e=>{console.error(e);process.exit(1)});

