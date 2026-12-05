'use strict';
// Local replay over an unmodified, previously published .json.gz packet.
// Arguments: WARNING.gz BASELINE.js; optional WEATHER_RADAR_POINTS, WEATHER_RADAR_PHASE.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const [file,original]=process.argv.slice(2);
if(!file||!original)throw Error('Provide an archived warning packet and the baseline JavaScript.');
const warningPacket=fs.readFileSync(file),plain=zlib.gunzipSync(warningPacket),data=JSON.parse(plain),baseline=fs.readFileSync(original);
const rateFile=process.env.WEATHER_RADAR_POINTS,phaseFile=process.env.WEATHER_RADAR_PHASE;
const rate=rateFile?fs.readFileSync(rateFile):null,phase=phaseFile?fs.readFileSync(phaseFile):null;
const root=process.cwd(),mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,b)=>{if(e)return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b)})});
const engine=process.env.WEATHER_BROWSER||'chromium',type={chromium,webkit}[engine];
const q=(xs,n)=>[...xs].sort((a,b)=>a-b)[Math.ceil(n*xs.length)-1];
const summary=xs=>[q(xs,.5),q(xs,.95),q(xs,1)].map(x=>Number(x.toFixed(2)));
const output={before:[],after:[]};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const executablePath=process.env.WEATHER_BROWSER_EXECUTABLE||undefined;
 const args=process.env.WEATHER_BROWSER_ARGS?JSON.parse(process.env.WEATHER_BROWSER_ARGS):undefined;
 const runs=Number(process.env.WEATHER_BENCH_TRIALS||5);
 try{
 for(let trial=0;trial<runs;trial++)for(const mode of trial%2?['after','before']:['before','after']){
  const browser=await type.launch({headless:true,executablePath,args});
  try{
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[],requests=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('crash',()=>errors.push('renderer crashed'));
   await page.clock.setFixedTime(new Date((data.generated+120)*1000));
   await page.route('**/*',async r=>{const u=r.request().url();
    if(u.startsWith(url+'/'))return mode==='before'&&new URL(u).pathname==='/assets/national-warnings.js'?r.fulfill({body:baseline,contentType:'application/javascript'}):r.continue();
    const headers={'Access-Control-Allow-Origin':'*'};
    const input=u.includes('national-risks.json.gz')?warningPacket:u.includes('radar-points.json.gz')?rate:u.includes('radar-phase.json.gz')?phase:null;
    if(input){requests.push(new URL(u).pathname);return r.fulfill({body:input,contentType:'application/octet-stream',headers});}
    return r.fulfill({status:404,headers});
   });
   await page.goto(url+'/index.html',{waitUntil:'domcontentloaded'});
   await page.locator('#page-weather.active').waitFor();
   let profiler;
   if(engine==='chromium'&&process.env.WEATHER_BENCH_PROFILE){
    profiler=await page.context().newCDPSession(page);await profiler.send('Profiler.enable');await profiler.send('Profiler.start');
   }
   const out=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const canvas=document.querySelector('#nw-canvas'),source=document.querySelector('#nw-sources');
    if(!canvas||!source)return reject(Error('Warning map DOM not ready'));
    let packetAt=NaN;
    const watch=new MutationObserver(()=>{
     if(!source.textContent.includes('GFS')||Number.isFinite(packetAt))return;
     packetAt=performance.now();
     requestAnimationFrame(()=>requestAnimationFrame(()=>{
      clearTimeout(limit);watch.disconnect();
      resolve({ready:performance.now()-start,packet:packetAt-start,svg:canvas.innerHTML,stage:document.querySelector('#nw-explain').textContent,labels:[...document.querySelectorAll('#nw-type-tiles button')].map(b=>b.textContent)});
     }));
    });
    watch.observe(source,{subtree:true,childList:true});
    const limit=setTimeout(()=>{watch.disconnect();reject(Error('Warning packet never rendered'));},15000);
    const start=performance.now();
    document.querySelector('#navigation [data-page="warnings"]').click();
   }));
   if(profiler){const {profile}=await profiler.send('Profiler.stop');fs.writeFileSync(process.env.WEATHER_BENCH_PROFILE+'-'+mode+'.json',JSON.stringify(profile));}
   out.svg=crypto.createHash('sha256').update(out.svg).digest('hex');
   assert.deepEqual(errors,[]);assert.ok(requests.some(p=>p.includes('national-risks.json.gz')));output[mode].push(out);
   if(process.env.WEATHER_BENCH_DEBUG)console.log(JSON.stringify({engine,trial,mode,...out,requests}));
  }finally{await browser.close()}
 }
 for(let trial=0;trial<runs;trial++){
  const visual=o=>[o.svg,o.stage,o.labels];assert.deepEqual(visual(output.before[trial]),visual(output.after[trial]));
 }
 for(const [mode,results] of Object.entries(output))console.log(JSON.stringify({engine,mode,n:results.length,gzipBytes:warningPacket.length,plainBytes:plain.length,readyMsP50P95Max:summary(results.map(o=>o.ready)),packetMsP50P95Max:summary(results.map(o=>o.packet))}));
 }finally{server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
