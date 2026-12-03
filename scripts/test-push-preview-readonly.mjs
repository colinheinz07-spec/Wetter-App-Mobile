import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkExistingPushPreview} from './push-preview-readonly.mjs';

const key=Buffer.concat([Buffer.of(4),Buffer.alloc(64,127)]).toString('base64url');
const paths=['/','/api/weather-push/config','/api/weather-push/subscription','/warning-sw.js'];
const trace=[];
const request=async (url,options)=>{
 const u=new URL(url);
 assert.equal(u.origin,'https://wetter-warning-preview.colinheinz07-f9f.workers.dev');
 assert.equal(options.redirect,'manual');
 assert.ok(options.signal instanceof AbortSignal);
 assert.equal('body' in options,false,'probe never sends a request body');
 assert.equal('Authorization' in options.headers,false,'probe never sends a credential');
 trace.push([options.method,u.pathname]);
 if(u.pathname===paths[0])return new Response('<title>QA</title>',{headers:{'content-type':'text/html'}});
 if(u.pathname===paths[1])return Response.json({enabled:true,publicKey:key},{headers:{'access-control-allow-origin':u.origin}});
 if(u.pathname===paths[2]){
  assert.equal(options.method,'OPTIONS','must not register a subscriber');
  return new Response(null,{status:204,headers:{'access-control-allow-origin':u.origin,'access-control-allow-methods':'GET, PUT, DELETE, POST, OPTIONS'}});
 }
 if(u.pathname===paths[3])return new Response('registration.showNotification()',{headers:{'content-type':'text/javascript'}});
 assert.fail('Unexpected path: '+u.pathname);
};

assert.deepEqual(await checkExistingPushPreview(request),{home:200,config:200,preflight:204,serviceWorker:200});
assert.deepEqual(trace,paths.map((path,i)=>[i===2?'OPTIONS':'GET',path]));
let redirectRequests=0;
await assert.rejects(()=>checkExistingPushPreview(async()=>{
 redirectRequests++;
 return new Response(null,{status:302,headers:{Location:'https://must-not-follow.test/'}});
}),/Unexpected redirect/);
assert.equal(redirectRequests,1);
await assert.rejects(()=>checkExistingPushPreview(async (url,options)=>{
 if(new URL(url).pathname===paths[1])return Response.json({enabled:true,publicKey:'not_a_key'},{headers:{'access-control-allow-origin':new URL(url).origin}});
 return request(url,options);
}),/valid browser push public key/);

const workflow=readFileSync(new URL('../.github/workflows/wetternah-preview.yml',import.meta.url),'utf8');
assert.match(workflow,/workflow_dispatch:/);
assert.match(workflow,/inputs\.check_existing_https == true/);
assert.match(workflow,/test-warning-push-isolated-runtime\.mjs/);
assert.match(workflow,/test-warning-push-runtime\.mjs/);
assert.doesNotMatch(workflow,/^  push:|secrets\.|deploy-preview\.mjs|web\.push\.apple\.com|\/api\/weather-push\/test/m);
for(const line of workflow.split('\n').filter(line=>line.includes('wrangler deploy')))assert.match(line,/--dry-run\b/);
console.log('PASS: manual QA only, four fixed GET/OPTIONS probes, no request body, credentials, registration, redirect, provider or delivery.');
