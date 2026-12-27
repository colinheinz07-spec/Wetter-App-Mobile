'use strict';
// Actual index.html/browser + isolated deterministic source packets only.
// This is a UI/caching regression, NOT meteorological evidence.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),playwright=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://wetternah-history.test',engine=process.env.WEATHER_BROWSER||'chromium';
const t=s=>Math.floor(Date.parse(s)/1000),day=t('2026-12-21T23:00:00Z'),initial=t('2026-12-22T22:30:00Z'),nextDay=day+86400;
const grid={west:2,south:45,step:.02,nx:801,ny:601,scale:.1,missing:-32768};
const sourceTimes=[day+2*3600,day+9*3600,day+15*3600,day+21*3600],values=[-6,4,12,8],names=['Berlin','Hamburg'];
const pack=(size,val)=>{const a=Buffer.alloc(size*2);for(let i=0;i<size;i++)a.writeInt16LE(val,i*2);return a.toString('base64')};
const frameFields=['temp2','wind','cloud','dew','rh2','slp','winddir','gust'];
const forecastFields=['temp2','dew','wind','slp','cloud','rainTotal','gust','ww','winddir'];
const gustMeta=run=>({run:new Date((run-3600)*1000).toISOString(),valid:new Date(run*1000).toISOString(),intervalMinutes:60});
function index(times){return {schema:2,product:'ruc-point-history-index',grid,tileSize:50,valid:times.at(-1),generated:times.at(-1)+600,runs:times.map(run=>({run,generated:run+600,fields:[...frameFields].sort(),bytes:3000000,tileCount:221,coverage:Object.fromEntries(frameFields.map(k=>[k,481401])),gust:gustMeta(run)}))};}
function historyTile(run,x,y){const g={...grid,west:grid.west+x*50*grid.step,south:grid.south+y*50*grid.step,nx:Math.min(50,grid.nx-x*50),ny:Math.min(50,grid.ny-y*50)},i=sourceTimes.indexOf(run);const hamburg=x===8,temperature=i<0?15:values[i]+(hamburg?10:0);const v={temp2:temperature*10,wind:100,cloud:800,dew:temperature*10-20,rh2:850,slp:10150,winddir:1800,gust:220};return {schema:2,product:'ruc-point-history',grid:g,run,generated:run+600,fields:Object.fromEntries(frameFields.map(k=>[k,pack(g.nx*g.ny,v[k])])),gust:gustMeta(run)};}
let modelRun=t('2026-12-22T18:00:00Z'),modelTemp=25,now=initial,phase=0;
const modelGrid={west:8,south:50,step:6,nx:2,ny:2,scale:.1,missing:-32768};
function manifest(){const hours=Array.from({length:49},(_,i)=>i),run=new Date(modelRun*1000).toISOString();return {schema:3,model:'ICON-D2',run,generated:run,hours,grid:modelGrid,tileSize:8,frames:Object.fromEntries(hours.map(h=>[h,forecastFields])),scales:Object.fromEntries(forecastFields.map(k=>[k,k==='ww'?1:.1]))};}
function forecastTile(){const m=manifest(),v={temp2:modelTemp*10,dew:(modelTemp-2)*10,wind:100,slp:10100,cloud:100,gust:200,ww:0,winddir:1800};return {schema:3,run:m.run,generated:m.generated,key:'0-0',frames:Object.fromEntries(m.hours.map(h=>[h,Object.fromEntries(forecastFields.map(k=>[k,pack(4,k==='rainTotal'?2*h:v[k])]))]))};}
function observations(){return {schema:1,product:'DWD-SYNOP-observations',generated:now-60,rows:phase===0?[{id:'Berlin',name:'Berlin fixture',lon:13.4055,lat:52.5177,height:35,time:sourceTimes[1],values:{temp2:3,cloud:90,phase:3}}]:[{id:'Berlin',name:'Berlin fixture',lon:13.4055,lat:52.5177,height:35,time:now-120,values:{cloud:90}}]};}
function radar(){const g={west:9,south:52,step:5,nx:2,ny:2,scale:.01,missing:-32768};const a=Buffer.alloc(8);[200,100,200,100].forEach((v,i)=>a.writeInt16LE(v,i*2));return {schema:1,product:'RADOLAN-observed-history',generated:now-60,grid:g,intervals:Array.from({length:Math.floor((now-day)/3600)},(_,i)=>({product:'RW',start:day+i*3600,end:day+(i+1)*3600,amount:a.toString('base64')}))};}
(async()=>{const browser=await playwright[engine].launch({headless:true,...(engine==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}: {})});try{
 const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Berlin',serviceWorkers:'block'}),page=await context.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(now*1000));
 await page.route(/^https?:\/\//,route=>{const url=new URL(route.request().url()),p=url.pathname;if(url.origin===origin){if(p==='/assets/app.js'){const app=fs.readFileSync(path.join(root,'assets/app.js'),'utf8'),init='weatherRealEnabled=true;initPreferences();initModelData();initWeatherData();initRealLive();';assert(app.includes(init),'test refresh callback hook');return route.fulfill({contentType:'application/javascript',body:app.replace(init,init+'window.auditRequestRefresh=refreshPointUI;').replace('function renderWeather(){','function renderWeather(){window.auditWeatherRenderAttempts=(window.auditWeatherRenderAttempts||0)+1;')});}const file=path.resolve(root,'.'+(p==='/'?'/index.html':p));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();return route.fulfill({path:file});}
  const json=data=>route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}});requests.push(p);
  if(p.endsWith('/mobile-live-history/index.json'))return json(index(phase===2?[...sourceTimes,nextDay]:sourceTimes));
  const h=p.match(/mobile-live-history\/history-(\d+)-(\d+)-(\d+)\.json\.gz$/);if(h)return json(historyTile(...h.slice(1).map(Number)));
  if(p.endsWith('/surface-observations.json.gz'))return json(observations());
  if(p.endsWith('/radar-history.json.gz'))return json(radar());
  if(p.includes('/generated-points-icon-d2/')&&!p.includes('/quick/')&&!p.includes('/anchor/')){if(p.endsWith('point-index.json'))return json(manifest());if(p.endsWith('point-0-0.json.gz'))return json(forecastTile());}
  return route.fulfill({status:404,headers:{'access-control-allow-origin':'*'}});
 });
 await page.addInitScript(()=>{if(!localStorage.getItem('wetter.preferences.v1'))localStorage.setItem('wetter.preferences.v1',JSON.stringify({startup:'last',last:{name:'Berlin',lon:13.4055,lat:52.5177,kind:'Ort',region:'Berlin',country:'Deutschland',countryCode:'DE'}}));});
 async function openToday(){const tiles=page.locator('.day-open [data-period]');if(!await tiles.count())await page.locator('[data-day="0"]').click();return tiles;}
 async function expectTemps(expected){await openToday();await page.waitForFunction(e=>JSON.stringify([...document.querySelectorAll('.day-open .period-temperature')].map(x=>x.textContent.trim()))===JSON.stringify(e),expected,{timeout:30000});}
 async function select(name){await page.locator('#location-open').click();await page.locator('#search-input').fill(name);await page.locator('.location-result').filter({has:page.locator('strong',{hasText:new RegExp('^'+name+'$')})}).first().click();await page.waitForFunction(n=>document.querySelector('#location-name')?.textContent===n,name);}
 await page.goto(origin+'/',{waitUntil:'load'});await expectTemps(['-6 °C','3 °C','12 °C','8 °C']);
 assert.match(await page.locator('.day-open [data-period="0"] .rain').innerText(),/5[–-]10 mm/);
 // Closed night has a genuine nonzero observed amount; the details agree with the tile.
 await page.locator('.day-open [data-period="0"]').click();
 assert.match(await page.locator('#period-details').innerText(),/Vergangener Abschnitt/);
 assert.match(await page.locator('#period-details .detail-item').filter({hasText:'Niederschlagsmenge (Wasseräquivalent)'}).innerText(),/5[–-]10 mm/);
 await page.locator('#period-details [data-close-period]').click();
 // Deliberately schedule the real 450-ms data-refresh callback during a
 // trusted native pointer gesture. Before the guard, full rendering detached
 // the pressed button and Firefox never dispatched the activation click.
 async function beginRefreshGesture(){
  // Scroll and measure the current node in one browser task. A background
  // refresh may already have replaced a locator before the gesture starts;
  // record the actual pressed node, not an earlier locator's element handle.
  const center=await page.evaluate(()=>{const b=document.querySelector('.day-open [data-period="0"]');b.scrollIntoView({block:'center',behavior:'instant'});const r=b.getBoundingClientRect();window.auditOriginalPeriod=null;document.addEventListener('pointerdown',e=>{window.auditOriginalPeriod=e.target.closest?.('.day-open [data-period="0"]')||null;window.auditPointerId=e.pointerId;window.auditBeforeWeatherRender=window.auditWeatherRenderAttempts;window.auditRequestRefresh();},{once:true,capture:true});return [r.x+r.width/2,r.y+r.height/2];});
  await page.mouse.move(...center);await page.mouse.down();
  assert.equal(await page.evaluate(()=>!!window.auditOriginalPeriod),true,'native pointerdown must target the night tile');
  await page.waitForFunction(()=>window.auditWeatherRenderAttempts>window.auditBeforeWeatherRender,{},{timeout:2000});
  assert.equal(await page.evaluate(()=>window.auditOriginalPeriod.isConnected),true,'background refresh must not replace pressed forecast control');
 }
 async function expectDeferredRender(){await page.waitForFunction(()=>!window.auditOriginalPeriod.isConnected,{},{timeout:3500});}
 await beginRefreshGesture();await page.mouse.up();
 assert.match(await page.locator('#period-details').innerText(),/Vergangener Abschnitt/);
 await expectDeferredRender();assert.match(await page.locator('#period-details').innerText(),/Vergangener Abschnitt/);
 assert.match(await page.locator('#period-details .detail-item').filter({hasText:'Niederschlagsmenge (Wasseräquivalent)'}).innerText(),/5[–-]10 mm/);
 await page.locator('#period-details [data-close-period]').click();
 // Cancellation or a secondary touch must let the pending refresh resume.
 // Dispatch lifecycle events only for these cleanup paths; the activation
 // above and the keyboard check below remain real browser input.
 for(const cancel of ['pointercancel','multi-touch']){
  await beginRefreshGesture();await page.evaluate(cancel=>{document.dispatchEvent(new PointerEvent(cancel==='multi-touch'?'pointerdown':'pointercancel',{bubbles:true,pointerType:'touch',pointerId:cancel==='multi-touch'?98:window.auditPointerId,isPrimary:cancel!=='multi-touch',button:0}));},cancel);
  // Move off the control before releasing the real test mouse.
  await page.mouse.move(2,2);await page.mouse.up();await expectDeferredRender();
  assert.equal(await page.locator('#period-details').count(),0,'cancelled gesture must not open details');
 }
 // A lost pointer lifecycle (long press) cannot postpone refresh indefinitely.
 await beginRefreshGesture();await expectDeferredRender();await page.mouse.move(2,2);await page.mouse.up();
 // Keyboard activation must remain native and unaffected by pointer state.
 await page.locator('.day-open [data-period="0"]').press('Enter');
 assert.match(await page.locator('#period-details').innerText(),/Vergangener Abschnitt/);
 await page.locator('#period-details [data-close-period]').click();await expectTemps(['-6 °C','3 °C','12 °C','8 °C']);

 // New forecast cycle and missing surface history do not rewrite any past time.
 phase=1;modelRun=t('2026-12-22T21:00:00Z');modelTemp=32;now+=600;await page.clock.setFixedTime(new Date(now*1000));const before=requests.filter(u=>u.includes('generated-points-icon-d2')&&u.endsWith('point-0-0.json.gz')).length;await page.reload({waitUntil:'load'});await expectTemps(['-6 °C','3 °C','12 °C','8 °C']);
 await page.waitForFunction(()=>document.querySelector('[data-day="1"]')?.textContent.includes('32°'),{},{timeout:20000});assert(requests.filter(u=>u.includes('generated-points-icon-d2')&&u.endsWith('point-0-0.json.gz')).length>before,'new forecast data actually delivered');
 assert.match(await page.locator('.day-open [data-period="0"] .rain').innerText(),/5[–-]10 mm/);
 // Fresh location uses its own geographic tile, rather than Berlin's saved values.
 await select('Hamburg');await expectTemps(['4 °C','14 °C','22 °C','18 °C']);assert.match(await page.locator('.day-open [data-period="0"] .rain').innerText(),/10[–-]20 mm/);
 await select('Berlin');await expectTemps(['-6 °C','3 °C','12 °C','8 °C']);
 // The next local calendar day must not resurrect yesterday's four values.
 phase=2;now=nextDay+1800;await page.clock.setFixedTime(new Date(now*1000));await page.reload({waitUntil:'load'});await openToday();await page.waitForFunction(()=>document.querySelector('[data-day="0"]')?.textContent.includes('23.12.'));
 await page.waitForFunction(()=>document.querySelector('.day-open [data-period="0"] .period-temperature')?.textContent==='15 °C');
 await page.waitForFunction(()=>[...document.querySelectorAll('.day-open [data-period] .period-temperature')].every(e=>e.textContent!=='-6 °C'&&e.textContent!=='3 °C'&&e.textContent!=='12 °C'&&e.textContent!=='8 °C'));
 // 00:30 is a running night, even if temperature coverage has no future samples.
 await page.locator('.day-open [data-period="0"]').click();
 assert.match(await page.locator('#period-details').innerText(),/Laufender Abschnitt/);
 assert.doesNotMatch(await page.locator('#period-details').innerText(),/Vergangener Abschnitt/);
 await page.locator('#period-details [data-close-period]').click();
 assert.deepEqual(errors,[]);await context.close();console.log('PASS '+engine+': actual app day temperatures/precipitation, model change and reload, Hamburg/Berlin location isolation, local midnight reset');
 if(engine!=='chromium')await require('./test-dynamic-weather-browser.cjs').run(browser,engine);
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
