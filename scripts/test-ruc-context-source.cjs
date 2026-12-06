const {readFileSync}=require('node:fs');
const {join,resolve}=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
// DWD, data prepared by WetterNah; two real 09Z publications with different generation times.
const source=join(__dirname,'fixtures','ruc-context-source-20261206'),root=resolve(__dirname,'..');
const data=(name)=>readFileSync(join(source,name));
const point={name:'Freilingen',lon:7.834,lat:50.559,kind:'Ort',region:'Rheinland-Pfalz',country:'Deutschland',countryCode:'DE'};
(async()=>{const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true});try{
for(const mode of ['new','blocked-sidecar']) {
 const ctx=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Berlin'});
 const page=await ctx.newPage();const calls={core:0,mobile:0,optional:0};const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.clock.setFixedTime(new Date('2026-12-06T10:20:00Z'));
 await page.addInitScript(p=>localStorage.setItem('wetter.preferences.v1',JSON.stringify({startup:'last',last:p})),point);
 await page.route(/.*/,async r=>{
  const u=new URL(r.request().url());if(u.protocol==='file:'){
   return r.continue();
  }
  const path=u.pathname,last=path.split('/').at(-1);
  const local=(name,type='application/json')=>r.fulfill({status:200,contentType:type,headers:{'Access-Control-Allow-Origin':'*'},body:data(name)});
  if(path.includes('/mobile-live-data/')){
   if(last==='index.json'){await new Promise(r=>setTimeout(r,140));return local('index.json');}
   if(last==='tile-7_50.json.gz'){calls.mobile++;return local(last,'application/gzip');}
   if(last==='context-7_50.json.gz'){calls.optional++;return mode==='blocked-sidecar'?r.fulfill({status:404,headers:{'Access-Control-Allow-Origin':'*'}}):local(last,'application/gzip');}
  }
  if(path.includes('/generated-live-ruc/')){
   if(last==='index.json')return local('legacy.json');
   if(last==='tile-7_50.json.gz'){calls.core++;return local('legacy-tile.gz','application/gzip');}
  }
  return r.abort();
 });
 await page.goto('file://'+join(root,'index.html'),{waitUntil:'load'});
 await page.waitForTimeout(500);
 assert.ok(calls.core>=1); assert.equal(calls.optional,0); assert.equal(calls.mobile,0);
 await page.locator('#ruc-context-panel summary').click(); await page.locator('#ruc-context-fetch').click();
 const value=page.locator('#ruc-context-result');
 await page.waitForFunction(mode=>document.querySelector('#ruc-context-result')?.textContent.includes(mode==='new'?'Keine Messung und kein Nachweis für Nebel.':'Kein aktueller Modellkontext für diesen Ort verfügbar.'),mode,{timeout:5000});
 const displayed=await value.textContent();
 assert.equal(calls.optional,1);assert.equal(calls.mobile,1);assert.deepEqual(errors,[]);
 if(mode==='new')assert.match(displayed,/Modell-Sichtweite: 411 m.*Modellgelände derselben Zelle: 10 m/);
 console.log(mode,JSON.stringify(calls),displayed);
 await ctx.close();
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
