'use strict';
// Optional real-packet browser replay:
// node scripts/bench-warning-render.cjs WARNING_PACKET.gz BASELINE_NATIONAL_WARNINGS.js
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const [file,original]=process.argv.slice(2);
if(!file||!original)throw Error('Pass an authentic archived warning packet and the baseline JavaScript.');
const warningPacket=fs.readFileSync(file),data=JSON.parse(zlib.gunzipSync(warningPacket)),baseline=fs.readFileSync(original);
const root=process.cwd(),mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,b)=>{if(e)return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b)})});
const engine=process.env.WEATHER_BROWSER||'chromium',type={chromium,webkit}[engine];
const q=(xs,n)=>[...xs].sort((a,b)=>a-b)[Math.ceil(n*xs.length)-1];
const summary=xs=>[q(xs,.5),q(xs,.95),q(xs,1)].map(x=>Number(x.toFixed(2)));
const cases=['[data-nw-stage=risk]','[data-nw-stage=upcoming]','[data-nw-stage=active]'];
const output={before:[],after:[]};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const executablePath=process.env.WEATHER_BROWSER_EXECUTABLE||undefined;
 const args=process.env.WEATHER_BROWSER_ARGS?JSON.parse(process.env.WEATHER_BROWSER_ARGS):undefined;
 try{
 const runs=Number(process.env.WEATHER_BENCH_TRIALS||5);
 for(let trial=0;trial<runs;trial++)for(const mode of trial%2?['after','before']:['before','after']){
  const browser=await type.launch({headless:true,executablePath,args});
  try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('crash',()=>errors.push('renderer crashed'));
  await page.clock.setFixedTime(new Date((data.generated+120)*1000));
  await page.route('**/*',async r=>{const u=r.request().url();
   if(u.startsWith(url+'/'))return mode==='before'&&new URL(u).pathname==='/assets/national-warnings.js'?r.fulfill({body:baseline,contentType:'application/javascript'}):r.continue();
   if(u.includes('national-risks.json.gz'))return r.fulfill({body:warningPacket,contentType:'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'}});
   return r.fulfill({status:404,headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto(url+'/index.html',{waitUntil:'domcontentloaded'});await page.locator('#navigation [data-page="warnings"]').click();
  await page.waitForFunction(()=>document.querySelector('#nw-sources').textContent.includes('GFS'),null,{timeout:30000});
  if(process.env.WEATHER_BENCH_DEBUG)console.error('Loaded',engine,trial,mode);
  const result=[];
  for(const s of [...cases,...cases,...cases,cases[2]]){
   if(process.env.WEATHER_BENCH_ADVANCE)await page.clock.setFixedTime(new Date((data.generated+120+2*result.length)*1000));
   const out=await page.evaluate(async s=>{
    const canvas=document.querySelector('#nw-canvas'),target=document.querySelector(s);let svgReplacements=0;
    const obs=new MutationObserver(records=>{svgReplacements+=records.length});obs.observe(canvas,{childList:true});
    const start=performance.now();target.click();const handler=performance.now()-start;
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const paint=performance.now()-start;obs.disconnect();
    const tiles=[...document.querySelectorAll('#nw-type-tiles button')].map(b=>b.textContent);
    return {handler,paint,svgReplacements,tiles,svg:canvas.innerHTML,warningTitle:document.querySelector('#nw-explain').textContent};
   },s);
   out.svg=crypto.createHash('sha256').update(out.svg).digest('hex');
   result.push(out);
  }
  assert.deepEqual(errors,[]);output[mode].push(result);
  if(process.env.WEATHER_BENCH_DEBUG)console.error('Finished',engine,trial,mode);
  }finally{await browser.close()}
 }
 for(let trial=0;trial<output.before.length;trial++)for(let i=0;i<cases.length*3+1;i++){
  const fields=o=>[o.tiles,o.svg,o.warningTitle];assert.deepEqual(fields(output.before[trial][i]),fields(output.after[trial][i]));
 }
 for(const [mode,results] of Object.entries(output)){
  const changes=results.flat(),warm=results.flatMap(r=>r.slice(cases.length));console.log(JSON.stringify({engine,mode,n:changes.length,handlerMsP50P95Max:summary(changes.map(r=>r.handler)),paintMsP50P95Max:summary(changes.map(r=>r.paint)),warmPaintMsP50P95Max:summary(warm.map(r=>r.paint)),totalSvgReplacements:changes.reduce((sum,r)=>sum+r.svgReplacements,0)}));
 }
 }finally{server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
