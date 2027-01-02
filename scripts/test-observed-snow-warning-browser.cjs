'use strict';
// Replay actual Freilingen morning trace in the original UI. Project only
// the exact archived point values; no guessed phase or accumulation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),playwright=require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://wetternah-observed-snow-replay.invalid',engine=process.env.WEATHER_BROWSER||'chromium',fixture=require('./fixtures/freilingen-observed-snow-warning-20270101-02.json'),point=fixture.weak.point;
const time=fixture.weak.phaseWet[0].time*1000,now=time+120000;
const seed=({point,model,history,phase,now})=>{
 const d={model:model.model,run:model.run,generated:model.generated,scales:model.scales,grid:{west:point[0],south:point[1],step:model.grid.step,nx:1,ny:1,scale:.1,missing:-32768},pointNative:true,pointLocation:point,sourceGrid:model.sourceGrid,hours:model.rows.map(r=>r.h),frames:{}};
 for(const row of model.rows){const f={};for(const [id,value] of Object.entries(row)){if(!Number.isFinite(value)||!Number.isFinite(d.scales[id]))continue;const b=new ArrayBuffer(2);new DataView(b).setInt16(0,Math.round(value/d.scales[id]),true);f[id]=btoa(String.fromCharCode(...new Uint8Array(b)));}d.frames[row.h]=f;}
 pointModelCache.set(pointKey(point),[d]);localHeights.set(pointKey(point),400);
 // Project exactly one observed grid point; all other pixels are missing.
 const grid={west:point[0],south:point[1],step:.01,nx:2,ny:2,scale:.01,missing:-32768};
 const b=new ArrayBuffer(8),v=new DataView(b);for(let i=0;i<4;i++)v.setInt16(i*2,-32768,true);v.setInt16(0,Math.round(phase.amount*100),true);
 radarPointData={schema:1,product:'RY',source:'DWD RADOLAN',grid,time:new Date(phase.time*1000).toISOString(),intervalMinutes:5,amount:btoa(String.fromCharCode(...new Uint8Array(b)))};
 radarPhaseData={schema:1,product:'HymecNG',source:'DWD Open Data · HymecNG (2 m AGL)',grid:{...grid,missing:255},time:radarPointData.time,classes:btoa(String.fromCharCode(phase.code,255,255,255))};
 Object.defineProperty(WeatherObservation,'radar',{configurable:true,get:()=>({generated:history.generated})});
 const obs=history.intervals.map(r=>({start:r.start*1000,end:r.end*1000,amount:r.amount,source:'DWD RADOLAN '+r.source})).filter(r=>r.end<=now);
 WeatherObservation.observedIntervals=(p,a,z)=>p[0]===point[0]&&p[1]===point[1]?obs.filter(r=>r.start>=a&&r.end<=z):[];
 WeatherObservation.accumulation=(p,a,z)=>{let cursor=a,sum=0,covered=0;for(const r of WeatherObservation.observedIntervals(p,a,z)){if(r.start!==cursor)break;sum+=r.amount;covered+=r.end-r.start;cursor=r.end;}return {sum:covered?sum:NaN,covered,through:cursor,complete:cursor===z};};
 weatherRealEnabled=true;renderWeather();
 globalThis.__warningReplay=()=>{const radar=pointRadarAt(point,now),phase=resolveLivePhase(point,radar,now),days=forecastCalendarDays(point,now,null,7),warnings=localWarnings(days,now,400,point);return {radar,phase,warnings:warnings.map(w=>({type:w.type,state:w.state,level:w.level,start:w.start,end:w.end})),hero:document.querySelector('.hero')?.innerText};};
};
(async()=>{const browser=await playwright[engine].launch({headless:true,...(engine==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}: {})});try{
 const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'Europe/Berlin',serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(now));
 await page.route(/^https?:\/\//,route=>{const url=new URL(route.request().url()),p=url.pathname;
  if(url.origin===origin){const file=path.resolve(root,'.'+(p==='/'?'/index.html':p));if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();if(p==='/assets/app.js'){const s=fs.readFileSync(file,'utf8'),marker='weatherRealEnabled=true;initPreferences();initModelData();';assert(s.includes(marker));return route.fulfill({body:s.replace(marker,'globalThis.__seedWarningReplay='+seed.toString()+';'+marker),contentType:'text/javascript'});}return route.fulfill({path:file});}
  return route.fulfill({status:404,headers:{'access-control-allow-origin':'*'}});
 });
 await page.addInitScript(point=>localStorage.setItem('wetter.preferences.v1',JSON.stringify({startup:'last',last:{name:'Freilingen',lon:point[0],lat:point[1],kind:'Ort',region:'Westerwald',country:'Deutschland',countryCode:'DE'}})),point);
 await page.goto(origin+'/',{waitUntil:'load'});await page.waitForSelector('.hourly');
 await page.evaluate(a=>globalThis.__seedWarningReplay(a),{point,model:fixture.weakPoint,history:fixture.weak.earlyHistory,phase:fixture.weak.phaseWet[0],now});
 const proof=await page.evaluate(()=>globalThis.__warningReplay());console.log(JSON.stringify(proof));assert.equal(proof.radar.amount,.02);assert.equal(proof.radar.rate,.24);assert.equal(proof.phase.code,7);assert.ok(proof.hero.includes('Schnee'),proof.hero);
 assert.ok(!proof.warnings.some(w=>w.type==='Schneefall'&&w.state==='analysis'),'observed trace snow must not become an active L1 snow warning');
 await page.locator('#navigation [data-page="warnings"]').click();
 const text=await page.locator('#local-warning-list').innerText();assert.ok(!text.includes('Aktuelle radarbasierte Niederschlagsanalyse'),text);await page.locator('#nw-my-location').click();await page.locator('#nw-detail').waitFor({state:'visible'});const map=await page.locator('#nw-detail').innerText();assert.ok(!/Aktueller Radar-Gefahrenhinweis[^\n]*Schnee|Schneefall · L1/.test(map),map);assert.ok(map.includes('Keine Entwarnung')||map.includes('keine amtliche Entwarnung')||map.includes('keine Entwarnung'),map);assert.deepEqual(errors,[]);
 console.log('PASS actual weak RY/HYMEC signal retains snow weather without phase-only warning on main and warning views',engine);
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
