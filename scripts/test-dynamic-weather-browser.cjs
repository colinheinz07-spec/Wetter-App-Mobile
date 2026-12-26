'use strict';
// Browser proof on actual index.html with the existing compact point-cache
// representation of pinned model runs. No weather values invented; all
// cells/valid times/units are the publication values in the source fixture.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),fixture=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/weather-symbol-points-20261226.json.gz'))));
const fixed=Date.parse('2026-12-26T17:03:00Z');
const places={Freilingen:['DE','Deutschland','Europe/Berlin'],Fischen:['DE','Deutschland','Europe/Berlin'],Bergen:['NO','Norwegen','Europe/Oslo'],Athens:['GR','Griechenland','Europe/Athens'],Tromso:['NO','Norwegen','Europe/Oslo']};
function packed(n){const p=Buffer.alloc(2);p.writeInt16LE(n);return p.toString('base64')}
function runs(name){return Object.entries(fixture.models).flatMap(([branch,m])=>{const p=m.points[name];if(!p)return [];const frames={};for(const [h,row] of Object.entries(p.vals))frames[h]=Object.fromEntries(Object.entries(row).map(([k,v])=>[k,packed(v===null?-32768:Math.round(v/m.scales[k]))]));return [{schema:1,model:m.model,run:m.run,generated:m.generated,pointNative:true,pointLocation:p.point,sourceProduct:branch,grid:{west:p.gridPoint[0],south:p.gridPoint[1],nx:1,ny:1,step:m.step,scale:.1,missing:-32768},hours:m.hours,scales:m.scales,frames}]})}
async function run(browser,engine='chromium'){
 const report=[];
 for(const [name,[countryCode,country,timeZone]] of Object.entries(places)){
  const point=fixture.points[name];
  const theme=name==='Fischen'||name==='Tromso'?'dark':'light',width=name==='Tromso'?320:390;
  const context=await browser.newContext({viewport:{width,height:844},timezoneId:timeZone,serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date(fixed));
   await page.route(/^https?:\/\//,r=>name==='Fischen'&&r.request().url().includes('/mobile-solar-data/solar.json.gz')?r.fulfill({body:fs.readFileSync(path.join(__dirname,'fixtures/weather-symbol-duett-20261226.json.gz')),contentType:'application/octet-stream',headers:{'access-control-allow-origin':'*'}}):r.abort());
   await page.addInitScript(({name,point,countryCode,country,timeZone,theme,runs})=>{
    const [lon,lat]=point,key=point.map(x=>x.toFixed(5)).join(',');
    const last={name,lon,lat,countryCode,country,timeZone,region:country,kind:'Ort'};
    localStorage.setItem('wetter.preferences.v1',JSON.stringify({theme,startup:'last',last,favorites:[last]}));
    localStorage.setItem('wetterapp-point-v3',JSON.stringify({key,runs}));
   },{name,point,countryCode,country,timeZone,theme,runs:runs(name)});
   await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'load'});
   await page.waitForFunction(()=>[...document.querySelectorAll('.forecast [data-day] .weather-symbol')].length>=10,null,{timeout:30000});
   assert.equal(await page.locator('#location-name').innerText(),name);
   if(name==='Fischen'){await page.waitForFunction(()=>document.body.textContent.includes('DUETT · Rasteranalyse'),null,{timeout:25000});assert.match(await page.locator('.parameter-value').filter({hasText:'Sonnenschein letzte Stunde'}).textContent(),/60\s*min/);}
   assert.equal(await page.locator('.forecast [data-day]').count(),14);assert.equal(await page.locator('.hourly [data-hour]').count(),24);
   const daily=await page.locator('.forecast [data-day]').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,asset:n.querySelector('.weather-symbol')?.getAttribute('data-asset'),code:n.querySelector('.weather-symbol')?.getAttribute('data-weather-icon'),label:n.querySelector('.weather-symbol')?.getAttribute('aria-label')})));
   assert.ok(daily.slice(1).filter(d=>d.asset).length>=10,JSON.stringify(daily));
   assert.ok(daily.every(d=>!d.asset||d.label&&!d.label.includes('?')));assert.ok(daily.every(d=>!d.asset||!(/^(rain|snow)_/.test(d.asset)&&/schneeregen/.test(d.code))),JSON.stringify(daily));
   // The day chosen by the actual weather engine is opened using its real UI.
   const first=daily.findIndex((d,i)=>i>0&&d.asset&&/^(rain|snow|sleet)/.test(d.asset));const index=first>0?first:1;
   await page.locator(`[data-day="${index}"]`).click();await page.waitForSelector('.day-open [data-period]');
   assert.equal(await page.locator('.day-open [data-period]').count(),4);
   const periods=await page.locator('.day-open [data-period]').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,asset:n.querySelector('.weather-symbol')?.getAttribute('data-asset'),code:n.querySelector('.weather-symbol')?.getAttribute('data-weather-icon'),label:n.querySelector('.weather-symbol')?.getAttribute('aria-label'),condition:n.querySelector('.period-condition')?.textContent})));
   assert.ok(periods.some(p=>p.asset));assert.ok(periods.every(p=>!p.asset||p.label&&!p.label.includes('?')));assert.ok(periods.every(p=>!p.asset||!(/^(rain|snow)_/.test(p.asset)&&/schneeregen/.test(p.code))),JSON.stringify(periods));assert.ok(periods.every(p=>!p.asset||p.label.startsWith(p.condition)),JSON.stringify(periods));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scroll');
   const bounds=await page.locator('.hourly .weather-symbol,.forecast .weather-symbol').evaluateAll(nodes=>nodes.map(n=>{const b=n.getBBox();return {x:b.x,y:b.y,right:b.x+b.width,bottom:b.y+b.height,asset:n.dataset.asset}}));
   assert.ok(bounds.every(b=>b.x>=-1&&b.y>=-1&&b.right<=161&&b.bottom<=146),JSON.stringify(bounds.filter(b=>b.x< -1||b.y< -1||b.right>161||b.bottom>146)));
   if(engine==='chromium'&&['Freilingen','Fischen','Tromso'].includes(name)){await page.locator('.forecast').scrollIntoViewIfNeeded();await page.screenshot({path:`ui-symbols-${name}-${theme}.png`,fullPage:true});}
   assert.deepEqual(errors,[]);report.push({name,theme,width,daily,periods});
   if(name==='Freilingen'){
    // Also exercise the actual registered location button, not a second app.
    await page.locator('#favorites-toggle').click();await page.locator('[data-favorite-index="0"]').first().click();await page.waitForFunction(()=>document.querySelector('#location-name')?.textContent==='Freilingen');
   }
  }finally{await context.close();}
 }
 // An independent visual review board of the actual production renderer,
 // not a weather forecast: all asset variants × three visible sizes × themes.
 if(engine==='chromium'){
  const context=await browser.newContext({viewport:{width:720,height:900},serviceWorkers:'block'}),page=await context.newPage();
  try{
   await page.route(/^https?:\/\//,r=>r.abort());await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'load'});
   for(const dark of [false,true]){
    const result=await page.evaluate(dark=>{
     const board=document.createElement('main');board.style.cssText=`display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:12px;background:${dark?'#122037':'#f8fafc'};color:${dark?'#f0f3f8':'#182b42'};font:11px system-ui`;
     const variants=[{sky:'day',cloud:18,clearFraction:.82,eventFraction:.04,amount:.5,hours:6,precipKind:'rain',precipTier:5},{sky:'night',cloud:65,clearFraction:.35,eventFraction:.5,amount:6,hours:6,precipKind:'snow',precipTier:4},{sky:'none',cloud:100,clearFraction:0,eventFraction:1,amount:30,hours:6,precipKind:'sleet',precipTier:4}];
     for(const id of WeatherIcons.assetKeys){const tile=document.createElement('section');tile.style.cssText='padding:4px;border:1px solid #9aacc2;border-radius:8px;display:grid;grid-template-columns:repeat(3,1fr);align-items:end';const label=document.createElement('b');label.textContent=id;label.style.gridColumn='span 3';tile.append(label);for(let i=0;i<variants.length;i++){const slot=document.createElement('div');slot.innerHTML=WeatherIcons.compose(id,id==='clear'?{...variants[i],sky:i===1?'night':'day',cloud:0,clearFraction:1}:variants[i]);const svg=slot.firstElementChild;svg.style.width=[24,36,48][i]+'px';svg.style.height='auto';slot.style.minHeight='48px';tile.append(slot);}board.append(tile);}
     const old=document.querySelector('[data-symbol-board]');if(old)old.remove();board.dataset.symbolBoard='yes';document.body.append(board);board.scrollIntoView();const issues=[];
     for(const svg of board.querySelectorAll('svg')){const b=svg.getBBox(),id=svg.dataset.asset; if(b.x< -1||b.y< -1||b.x+b.width>161||b.y+b.height>146)issues.push([id,b.x,b.y,b.x+b.width,b.y+b.height]);}
     return {count:board.querySelectorAll('svg').length,issues};
    },dark);
    assert.equal(result.count,168);assert.deepEqual(result.issues,[]);await page.locator('[data-symbol-board]').screenshot({path:`ui-symbol-catalog-${dark?'dark':'light'}.png`});
   }
  }finally{await context.close();}
 }
 console.log('PASS '+engine+': five pinned European sites × 14 actual forecast days, real app dayparts and 24 hours; 56-asset browser geometry matrix (Chromium).');
 console.log(JSON.stringify(report));
}
module.exports={run};
