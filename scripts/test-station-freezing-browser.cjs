'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const sample=require('./fixtures/a18-station-freezing-observations.json').cases.find(x=>x.row.name==='Trollenhagen');
const assetRoot=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(assetRoot,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(assetRoot+path.sep))return res.writeHead(403).end();
 fs.readFile(file,(err,body)=>{if(err)return res.writeHead(404).end();res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(body);});
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const executablePath=process.env.WEATHER_CHROMIUM_PATH||undefined;
 const browser=await chromium.launch({executablePath,headless:true});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'}),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  const packet=zlib.gzipSync(JSON.stringify({schema:1,product:'DWD-SYNOP-observations',generated:sample.generated,rows:[sample.row]}));
  await page.clock.setFixedTime(new Date((sample.generated+1)*1000));
  await page.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(origin+'/'))return route.continue();
   if(url.includes('/mobile-observed-surface/surface-observations.json.gz'))return route.fulfill({body:packet,contentType:'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'}});
   return route.abort();
  });
  await page.goto(origin+'/index.html');
  await page.locator('#navigation [data-page="warnings"]').click();
  const marker=page.locator('#nw-canvas [data-nw-ice-site]');
  await marker.waitFor({timeout:20000});
  assert.equal(await marker.count(),1);
  assert.equal(await page.locator('#nw-canvas [data-warning-kind="ice"]').count(),0);
  assert.match(await page.locator('#nw-map-status').innerText(),/Keine Entwarnung/);
  await marker.press('Enter');
  const detail=page.locator('[data-nw-station-ice-detail]');
  await detail.waitFor();
  assert.match(await detail.innerText(),/Trollenhagen.*im 10-Minuten-Intervall bis/);
  assert.match(await detail.innerText(),/Keine Flächenwarnung/);
  assert.doesNotMatch(await detail.innerText(),/L[1-5]/);
  await page.locator('#nw-close').click();
  await page.locator('[data-nw-stage="upcoming"]').click();
  await marker.waitFor({state:'detached'});
  await page.locator('[data-nw-stage="active"]').click();
  await marker.waitFor();
  await page.clock.setFixedTime(new Date(sample.row.time*1000+3601000));
  await page.locator('[data-nw-stage="upcoming"]').click();
  await page.locator('[data-nw-stage="active"]').click();
  await marker.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  console.log('PASS Chromium: real SYNOP Trollenhagen interval, exact station details, no areal warning, active-only marker, stale observation removed.');
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>server.close());
