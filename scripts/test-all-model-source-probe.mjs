import assert from 'node:assert/strict';
import {sourceFamilies,sourcePlan,allSourceShadow} from '../cloudflare/all-model-source-probe.mjs';
const slot=Date.parse('2026-12-27T16:25:00Z'),now=slot+1000,plan=sourcePlan(slot);
const allUrls=plan.flatMap(x=>[...x.checks,...(x.fallback||[])]);
assert.equal(sourceFamilies.length,9);assert.equal(plan.length,14);assert.equal(new Set(plan.map(x=>x.family)).size,9);
assert.equal(new Set(allUrls).size,40);
assert.ok(allUrls.some(x=>x.includes('/icon-d2-eps/p/T_2M/r/2026-12-27T15%3A00/e/01/s/PT012H00M.grib2')));
assert.ok(allUrls.some(x=>x.includes('/icon-d2-eps/p/T_2M/r/2026-12-27T15%3A00/e/20/s/PT012H00M.grib2')));
assert.ok(allUrls.includes('https://opendata.dwd.de/weather/nwp/v1/m/icon-d2-ruc/p/U_10M/r/2026-12-27T16%3A00/s/PT000H00M.grib2'));
assert.ok(allUrls.includes('https://opendata.dwd.de/weather/nwp/v1/m/icon-d2-ruc/p/V_10M/r/2026-12-27T16%3A00/s/PT000H00M.grib2'));
assert.ok(allUrls.includes('https://opendata.dwd.de/weather/nwp/v1/m/icon-d2-ruc/p/VMAX_10M/r/2026-12-27T15%3A00/s/PT001H00M.grib2'));
assert.ok(!allUrls.some(x=>x.includes('/icon-d2-ruc/p/VMAX_10M/r/2026-12-27T16%3A00/s/PT000H00M.grib2')));
assert.ok(allUrls.some(x=>x.includes('/icon-d2-ruc/p/DEMAX_HAIL_S/r/2026-12-27T16%3A00/s/PT027H00M.grib2')));
assert.ok(allUrls.some(x=>x.includes('/icon-eu/p/TOT_PREC/r/2026-12-27T15%3A00/s/PT048H00M.grib2')));
assert.ok(allUrls.some(x=>x.includes('/icon-eu/p/TOT_PREC/r/2026-12-27T12%3A00/s/PT120H00M.grib2')));
assert.ok(allUrls.some(x=>x.endsWith('/gfs.t12z.pgrb2.0p25.f384.idx')));
assert.ok(allUrls.some(x=>x.includes('/06z/ifs/0p1/oper/20261227060000-90h-oper-fc-pl.index')));
const fake=(status=200,retry=null)=>({status,headers:{get:k=>k==='Retry-After'?retry:null}});
let called=[],writes=[];
let result=await allSourceShadow({slot,now,head:async url=>{called.push(url);return fake(url.includes('0p1')?404:200)}});
assert.equal(result.requests,40);assert.equal(called.length,new Set(called).size);
assert.equal(result.reports.length,14);assert(result.reports.every(x=>x.primary==='ready_hint'||x.fallback==='ready_hint'));
called=[];writes=[];
result=await allSourceShadow({slot,now,head:async url=>{called.push(url);return url.includes('ecmwf')?fake(429,'2400'):fake()},writeCooldown:async(p,t)=>writes.push([p,t])});
assert.equal(called.filter(u=>u.includes('ecmwf')).length,1);assert.equal(called.filter(u=>u.includes('opendata')).length,15);assert.equal(called.filter(u=>u.includes('noaa')).length,3);assert.deepEqual(writes,[['ECMWF',now+2400000]]);
assert(result.reports.filter(x=>x.provider==='ECMWF').every(x=>x.primary==='unknown'&&x.fallback==='not_checked'));
called=[];result=await allSourceShadow({slot,now,peekCooldown:async p=>p==='ECMWF'?now+900000:null,head:async url=>{called.push(url);return fake()}});
assert.equal(called.filter(u=>u.includes('ecmwf')).length,0);assert(result.reports.filter(x=>x.provider==='ECMWF').every(x=>x.primaryChecks.provider_backoff>0));
called=[];result=await allSourceShadow({slot,now,peekCooldown:async p=>{if(p==='DWD')throw Error('lock');return null},head:async url=>{called.push(url);return fake()}});
assert.equal(called.filter(u=>u.includes('opendata')).length,0);assert(result.reports.filter(x=>x.provider==='DWD').every(x=>x.primaryChecks.cooldown_unknown>0));
called=[];result=await allSourceShadow({slot,now,head:async url=>{called.push(url);throw Error('network timeout')}});
assert(result.reports.every(x=>x.primary==='unknown'&&x.fallback==='not_checked'));assert.equal(called.length,34);
called=[];result=await allSourceShadow({slot,now,clock:()=>slot+295000,head:async url=>called.push(url)});assert.equal(result.requests,0);assert.equal(called.length,0);
assert.equal((await allSourceShadow({slot,now:slot+300000,head:async()=>fake()})).state,'invalid_slot');
assert.equal((await allSourceShadow({slot:-300000,now:-299000,head:async()=>fake()})).state,'invalid_slot');
// Real observed legacy runtime exception is preserved only as a fixed counter.
const reason='Invalid redirect value. Use "follow" or "manual". To use "error", enable the fetch_redirect_error compatibility flag.';
result=await allSourceShadow({slot,now,head:async()=>{throw new TypeError(reason+' PRIVATE_URL_MUST_NOT_LEAK')}});
assert.deepEqual(result.failureTypes,{redirect_option_unsupported:34});assert(!JSON.stringify(result).includes('PRIVATE_URL_MUST_NOT_LEAK'));
for(const [e,type] of [[new DOMException('private','TimeoutError'),'timeout'],[new DOMException('private','AbortError'),'aborted'],[new TypeError('private'),'network_type_error'],[new Error('private'),'request_error']]){result=await allSourceShadow({slot,now,head:async()=>{throw e}});assert.deepEqual(result.failureTypes,{[type]:34});assert(!JSON.stringify(result).includes('private'));}
for(const status of [301,302,307,308,503]){result=await allSourceShadow({slot,now,head:async()=>fake(status)});assert.deepEqual(result.failureTypes,{[status<400?'redirect_response':'unexpected_http_status']:34});assert(result.reports.every(x=>x.primary==='unknown'&&x.fallback==='not_checked'));}
for(const status of [401,403,429]){writes=[];result=await allSourceShadow({slot,now,head:async u=>u.includes('ecmwf')?fake(status,'2400'):fake(),writeCooldown:async(p,t)=>writes.push([p,t])});assert.deepEqual(result.failureTypes,{['http_'+status]:1});assert.deepEqual(writes,[['ECMWF',now+2400000]]);assert.equal(result.requests,19);}
writes=[];result=await allSourceShadow({slot,now,head:async u=>u.includes('ecmwf')?fake(503,'2400'):fake(),writeCooldown:async(p,t)=>writes.push([p,t])});assert.deepEqual(result.failureTypes,{retry_after:1});assert.deepEqual(writes,[['ECMWF',now+2400000]]);
const hour=Date.parse('2026-12-27T17:00:00Z');
assert.equal((await allSourceShadow({slot:hour,now:hour+1000,head:async()=>fake()})).reports.length,14);
console.log('PASS 9 families / 14 lanes, exact source URLs and run times, 40 bounded/deduplicated HEADs, 0.25-only hint fallback, provider Retry-After, durable cooldown fail-closed, unknown/deadline no fake readiness, :00 source check. No dispatch/publication.');