'use strict';
const {chromium,webkit,firefox}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const engine=process.env.WEATHER_BROWSER||'chromium',browserType={chromium,webkit,firefox}[engine];
const root=process.cwd(),mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}fs.readFile(file,(e,b)=>{if(e){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(b)})});
const t=Math.floor(Date.now()/1000),start=Math.floor(t/10800)*10800,g={west:5.5,south:47,step:.02,nx:481,ny:411},n=g.nx*g.ny;
function packet(a,width=1){const records=[];for(let i=1;i<=a.length;i++)if(i===a.length||a[i]!==a[i-1]){const b=Buffer.alloc(4+width);b.writeUInt32LE(i);if(width===1)b[4]=a[i-1];else b.writeInt16LE(a[i-1],4);records.push(b)}if(records.length*(4+width)<a.length*width)return 'r1:'+width+':'+Buffer.concat(records).toString('base64');return Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')}
const empty=packet(new Uint8Array(n)),frost=new Uint8Array(n),rain=new Uint8Array(n);
for(let y=135;y<205;y++)for(let x=95;x<170;x++)frost[y*g.nx+x]=12;
for(let y=220;y<340;y++)for(let x=200;x<350;x++)if((x+y)%2===0)rain[y*g.nx+x]=13;
const kinds=['frost','wind','heat','fog','snow','freezing','ice','rain','storm'],layers=Object.fromEntries(kinds.map(k=>[k,k==='frost'?packet(frost):k==='rain'?packet(rain):empty]));
const overview={schema:1,generated:t,overview:true,tileSize:64,detailEnd:start+17*10800,grid:g,models:[],periods:Array.from({length:9},(_,i)=>({start:start+i*10800,end:start+(i+1)*10800,layers,frostThresholdVersion:2,warningVersion:3,metricVersion:2}))};
function detail(x,y){const grid={...g,west:g.west+x*64*g.step,south:g.south+y*64*g.step,nx:Math.min(64,g.nx-x*64),ny:Math.min(64,g.ny-y*64)},size=grid.nx*grid.ny,code=new Uint8Array(size),values=new Int16Array(size).fill(-32768);
 for(let j=0;j<grid.ny;j++)for(let i=0;i<grid.nx;i++){const k=j*grid.nx+i;code[k]=frost[(y*64+j)*g.nx+x*64+i];if(code[k])values[k]=-120}
 const l=Object.fromEntries(kinds.map(k=>[k,packet(k==='frost'?code:new Uint8Array(size))]));
 return {schema:1,generated:t,mode:'risk',grid,models:[],periods:Array.from({length:17},(_,i)=>({start:start+i*10800,end:start+(i+1)*10800,layers:l,metrics:{frost:packet(values,2)},frostThresholdVersion:2,warningVersion:3,metricVersion:2}))};
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;const browser=await browserType.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}),errors=[];let overviewRequests=0,detailRequests=0,pointerRequests=0;const pin="a".repeat(40);
 page.on('pageerror',e=>errors.push(e.message));page.on('crash',()=>errors.push('renderer crashed'));
 const gz=zlib.gzipSync(JSON.stringify(overview)),cors={'Access-Control-Allow-Origin':'*'};
 await page.route('**/*',async route=>{const u=route.request().url();if(u.startsWith(url+'/'))return route.continue();
  if(u.includes('publication.json')){pointerRequests++;return route.fulfill({body:JSON.stringify({schema:1,snapshot:pin,generated:t}),contentType:'application/json',headers:cors})}
  if(u.includes('national-risks.json.gz')){assert.ok(u.includes('/'+pin+'/'),'overview request uses immutable publication');overviewRequests++;return route.fulfill({body:gz,contentType:'application/octet-stream',headers:cors})}
  const m=u.match(/details\/risk-(\d+)-(\d+)\.json\.gz/);if(m){assert.ok(u.includes('/'+pin+'/'),'detail request uses same immutable publication');detailRequests++;return route.fulfill({body:zlib.gzipSync(JSON.stringify(detail(+m[1],+m[2]))),contentType:'application/octet-stream',headers:cors})}
  return route.abort()
 });
 await page.goto(url+'/index.html');await page.waitForSelector('#page-weather.active');assert.equal(overviewRequests,0);
 for(let i=0;i<3;i++){
  await page.locator('#navigation [data-page="warnings"]').click();
  await page.locator('[data-nw-kind="frost"]').waitFor({timeout:30000});
  assert.equal(await page.locator('#nw-canvas image[style="image-rendering:pixelated"]').count()>0,true,'complex mask uses bounded raster rendering');
  await page.locator('[data-nw-kind="frost"]').click();
  const marker=page.locator('#nw-canvas [data-warning-kind="frost"]').first();await marker.click();
  await page.waitForFunction(()=>document.querySelector('#nw-detail')?.textContent.includes('-12 °C'),null,{timeout:30000});
  await page.locator('#nw-close').click();
  await page.locator('#navigation [data-page="weather"]').click();
  await page.waitForFunction(()=>document.querySelector('#page-weather').classList.contains('active')&&!document.querySelector('#nw-canvas').children.length);
  assert.deepEqual(errors,[]);
 }
 assert.ok(overviewRequests>=3);assert.ok(detailRequests>=3);assert.ok(pointerRequests>=1);
 console.log('PASS '+engine+': compressed national overview, exact local detail, complex warning masks, repeated navigation and cleanup');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
