const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const real=require('./fixtures/mcd-20261226/mesocyclones-2215.json'),nativeKonrad=require('./fixtures/mcd-20261226/konrad-2215.json');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})}),errors=[];
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'Europe/Berlin'}),t=real.snapshot.observed+300;
  let mcd=real,storm=nativeKonrad,mcdRequests=0;
  page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(t*1000));
  await page.route(/^https?:\/\//,route=>{const u=route.request().url();if(u.includes('storm-tracks-data/mesocyclones.json')){mcdRequests++;return route.fulfill({json:mcd,headers:{'Access-Control-Allow-Origin':'*'}})}if(u.includes('storm-tracks-data/storm-tracks.json'))return route.fulfill({json:storm,headers:{'Access-Control-Allow-Origin':'*'}});return route.abort()});
  await page.goto('file://'+path.join(process.cwd(),'index.html'));await page.locator('#navigation button[data-page="warnings"]').click();
  await page.waitForFunction(()=>document.querySelector('#nw-sources')?.textContent.includes('1 Radarobjekte'));
  const canvas=page.locator('#nw-canvas');
  assert.equal(await canvas.locator('[data-storm-id]').count(),0);
  assert.equal(await canvas.locator('[data-warning-kind]').count(),0);
  assert.equal(await page.locator('[data-nw-mcd-diagnostic]').count(),0);
  assert.equal(mcdRequests,1);
  // Mechanical synthetic polygon, NOT a weather claim: exactly the real
  // MCD point inside one synthetic simultaneous cell.
  const [x,y]=real.snapshot.objects[0].point,c={id:'link-browser-test',point:[x,y],polygons:[[[x-.04,y-.04],[x+.04,y-.04],[x+.04,y+.04],[x-.04,y+.04]]],areaKm2:9,lightning:0,rainFlag:0,gustFlag:0,hailFlag:0,path:[]};
  storm={...nativeKonrad,cells:[c]};await page.locator('#nw-refresh').click();
  await page.locator('[data-storm-id="link-browser-test"]').waitFor();await page.locator('[data-storm-id="link-browser-test"] .nw-zoom-stable circle').last().click();
  await page.locator('[data-nw-mcd-diagnostic]').waitFor();await page.locator('[data-nw-mcd-diagnostic] summary').click();
  const detail=await page.locator('[data-nw-mcd-diagnostic]').innerText();
  assert.match(detail,/6,93 m\/s\/km/);assert.match(detail,/13,87 m\/s/);assert.match(detail,/Kein Tornadonachweis/);assert.match(detail,/keine eigene Wetterwarnung/);assert.doesNotMatch(detail,/\bL[1-5]\b/);
  const markerCount=await canvas.locator('[data-warning-kind]').count();
  // Source check failure: retain previous observed record but disable all links.
  mcd={...real,check:{status:'error',checkedAt:t+300,error:'source-unavailable'}};
  await page.clock.setFixedTime(new Date((t+300)*1000));await page.locator('#nw-refresh').click();
  await page.waitForFunction(()=>document.querySelector('#nw-sources')?.textContent.includes('letzter Messzeitpunkt'));
  assert.equal(await canvas.locator('[data-warning-kind]').count(),markerCount);
  assert.equal(await canvas.locator('[data-storm-id]').count(),1);
  assert.equal(await page.locator('[data-nw-mcd-diagnostic]').count(),0);
  assert.equal(mcdRequests,2);assert.deepEqual(errors,[]);
  console.log('PASS actual standalone MCD source info only; exact synthetic polygon detail; degraded source disassociates, all warnings unchanged');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
