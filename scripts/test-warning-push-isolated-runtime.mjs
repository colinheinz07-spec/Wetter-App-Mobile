import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

const require=createRequire(new URL('../cloudflare/push/package.json',import.meta.url));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare');
const qa=JSON.parse(readFileSync(new URL('../cloudflare/push/wrangler.qa-readonly.jsonc',import.meta.url),'utf8'));
let outbound=0;
const mf=new Miniflare(convertV4MiniflareOptions({
 modules:true,scriptPath:resolve('worker.js'),
 script:readFileSync(process.argv[2]||'/tmp/wetter-push-qa-build/worker.js','utf8').replace(/\n\/\/# sourceMappingURL=.*$/m,''),
 compatibilityDate:qa.compatibility_date,compatibilityFlags:qa.compatibility_flags,
 bindings:qa.vars,
 async outboundService(){outbound++;return new Response(null,{status:500})}
}));
try{
 const api='https://wetter-warning-qa-readonly.test/api/weather-push/';
 const health=await mf.dispatchFetch(api+'config');
 assert.equal(health.status,200);
 assert.deepEqual(await health.json(),{enabled:false,mode:'isolated-read-only'});
 for(const [path,method] of [['subscription','OPTIONS'],['subscription','PUT'],['subscription','DELETE'],['test','POST']]){
  assert.equal((await mf.dispatchFetch(api+path,{method})).status,503,method+' '+path+' must fail closed');
 }
 assert.equal(outbound,0);
 console.log('PASS: isolated workerd has zero external calls; GET reports disabled; registration, removal and test cannot run.');
}finally{await mf.dispose()}
