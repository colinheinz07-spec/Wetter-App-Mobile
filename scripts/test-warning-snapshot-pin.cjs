const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('assets/national-warnings.js','utf8'),helper=src.slice(src.indexOf('let warningPublication=null'),src.indexOf('let watchRequest=null'));
let t=1000,head='a'.repeat(40),records=[],generations={['a'.repeat(40)]:900,['b'.repeat(40)]:960};
const current=()=>({schema:1,snapshot:head,generated:generations[head]});let missing=false,unreachable=false,corrupt=false;
const ctx={now:()=>t,MOBILE_ROOT:'mobile/',fresh:(d,age)=>d?.schema===1&&Number.isFinite(d.generated)&&d.generated<=t+300&&t-d.generated<=age,fetchData:async(ref,file)=>{records.push([ref,file]);if(file==='publication.json'){if(missing)throw Error('404');return current();}if(unreachable&&ref==='a'.repeat(40))throw Error('404');return {schema:1,generated:corrupt?999:generations[ref]??generations[head]}}};
vm.createContext(ctx);vm.runInContext(helper+';globalThis.fetchMobileWarning=fetchMobileWarning;',ctx);
(async()=>{let d=await ctx.fetchMobileWarning('national-risks.json.gz');assert.equal(d.snapshot,'a'.repeat(40));assert.equal(d.generated,900);head='b'.repeat(40);let old=await ctx.fetchMobileWarning('details/risk-3-0.json.gz');assert.equal(old.generated,900);assert.equal(old.snapshot,d.snapshot);assert.equal(records.filter(x=>x[1]==='publication.json').length,1);console.log('PASS branch advanced between overview/detail, immutable pin remains old generation');
 unreachable=true;let next=await ctx.fetchMobileWarning('national-risks.json.gz');assert.equal(next.generated,960);assert.equal(next.snapshot,'b'.repeat(40));assert.equal(records.filter(x=>x[1]==='publication.json').length,2);console.log('PASS inaccessible retired snapshot switches only to newly validated pointer');
 corrupt=true;await assert.rejects(()=>ctx.fetchMobileWarning('national-risks.json.gz',true),/generation mismatch/);corrupt=false;console.log('PASS wrong generated field rejected');
 missing=true;let degraded=await ctx.fetchMobileWarning('national-risks.json.gz',true);assert.equal(degraded.snapshot,'b'.repeat(40));assert.equal(degraded.generated,960);console.log('PASS transient pointer failure retains the last valid coherent immutable generation');missing=false;
 const freshCtx={...ctx,fetchData:async(ref,file)=>{if(file==='publication.json')throw Error('404');return {schema:1,generated:950,ref}}};vm.createContext(freshCtx);vm.runInContext(helper+';globalThis.fetchMobileWarning=fetchMobileWarning;',freshCtx);const legacy=await freshCtx.fetchMobileWarning('national-risks.json.gz');assert.equal(legacy.ref,'mobile-warning-data');console.log('PASS staged deployment compatibility: no pointer uses existing branch');
})().catch(e=>{console.error(e);process.exitCode=1});

(async()=>{
 // Original public branch pointers at 03:15 partial and 03:25 recovered
 // (27 Dec, UTC); a stale intermediary served the former even after reload.
 const old={schema:1,snapshot:'dcdf62d29ea93387d3f0fdab13029133f2c0399f',generated:1798341423},newer={schema:1,snapshot:'e485fbd753004f340f07ea246009dd1854cf6873',generated:1798342009},commit='ce7bc2ce1b83eb98d09ce22d42ac30d8484ea4cb';
 let clock=1798342260,apiError=false,rawError=false,wrongRef=false,authorityNow=newer,records=[],corruptOnce=false;
 const c={now:()=>clock,MOBILE_ROOT:'mobile/',fresh:(d,age,t=clock)=>d?.schema===1&&Number.isFinite(d.generated)&&d.generated<=t+300&&t-d.generated<=age,fetchData:async(ref,file,root,revalidate)=>{
  records.push([ref,file,root,revalidate]);
  if(ref==='git/ref/heads'){if(apiError)throw Error('503');return {ref:wrongRef?'refs/heads/another':'refs/heads/mobile-warning-data',object:{type:'commit',sha:commit}};}
  if(file==='publication.json'){if(ref===commit)return authorityNow;if(rawError)throw Error('503');return old;}
  if(ref===newer.snapshot){if(corruptOnce&&!revalidate){corruptOnce=false;return {...old}}return {...newer};}
  if(ref===old.snapshot)return {...old};return {...newer};
 }};vm.createContext(c);vm.runInContext(helper+';this.fetchMobileWarning=fetchMobileWarning;this.readWarningPublication=readWarningPublication;',c);
 const outputs=await Promise.all([c.fetchMobileWarning('national-risks.json.gz'),c.fetchMobileWarning('details/risk-3-0.json.gz')]);assert.equal(outputs[0].snapshot,newer.snapshot);assert.equal(outputs[1].snapshot,newer.snapshot);assert.equal(records.filter(x=>x[0]==='git/ref/heads').length,1);assert.equal(records.filter(x=>x[0]===commit&&x[1]==='publication.json').length,1);assert.ok(!records.some(x=>x[0]===old.snapshot));
 rawError=true;apiError=true;const held=await c.fetchMobileWarning('national-risks.json.gz',true);assert.equal(held.snapshot,newer.snapshot);assert.equal(records.filter(x=>x[0]==='git/ref/heads').length,1,'no authority retry within 5 minute budget');
 clock+=301;wrongRef=true;apiError=false;const wrong=await c.readWarningPublication(true);assert.equal(wrong.snapshot,newer.snapshot,'wrong branch never replaces validated pointer');assert.equal(records.filter(x=>x[0]==='git/ref/heads').length,2);
 clock+=301;wrongRef=false;authorityNow={...old,generated:clock+1000};const future=await c.readWarningPublication(true);assert.equal(future.snapshot,newer.snapshot,'future pointer rejected');
 corruptOnce=true;const valid=await c.fetchMobileWarning('national-risks.json.gz',true);assert.equal(valid.snapshot,newer.snapshot);assert.ok(records.some(x=>x[0]===newer.snapshot&&x[3]===true),'inconsistent cached snapshot revalidated only once');
 clock=newer.generated+5401;apiError=true;assert.equal(await c.readWarningPublication(true),null,'prior pointer beyond existing age gate cannot be reused');
 console.log('PASS actual stale 03:17 warning pointer -> authoritative 03:26 generation, bounded/deduplicated recovery, wrong/future refs rejected, transient failure preserves exact valid generation, stale beyond original age gate rejected.');
})().catch(e=>{console.error(e);process.exitCode=1});

(async()=>{
 const fetchCode=src.slice(src.indexOf('async function fetchData('),src.indexOf('let warningPublication=null'));
 const records=[],sha='a'.repeat(40),t=1798342260;
 const c={now:()=>t,MOBILE_ROOT:'https://raw.githubusercontent.com/repo/',ROOT:'https://raw.githubusercontent.com/old/',AbortController,setTimeout,clearTimeout,TextDecoder,fetch:async(url,options)=>{records.push([url,options.cache]);return {ok:true,arrayBuffer:async()=>new TextEncoder().encode('{"ok":true}').buffer};}};
 vm.createContext(c);vm.runInContext(fetchCode+';this.f=fetchData;',c);
 await c.f(sha,'national-risks.json.gz',c.MOBILE_ROOT);await c.f(sha,'details/risk-3-0.json.gz',c.MOBILE_ROOT);await c.f('mobile-warning-data','publication.json',c.MOBILE_ROOT);await c.f(sha,'national-risks.json.gz',c.MOBILE_ROOT,true);
 assert.deepEqual(records,[[c.MOBILE_ROOT+sha+'/national-risks.json.gz','force-cache'],[c.MOBILE_ROOT+sha+'/details/risk-3-0.json.gz','force-cache'],[c.MOBILE_ROOT+'mobile-warning-data/publication.json?v='+Math.floor(t/60),'no-store'],[c.MOBILE_ROOT+sha+'/national-risks.json.gz?v='+Math.floor(t/60),'no-store']]);
 console.log('PASS only immutable warning paths use stable cache; moving publication pointer and inconsistent-response revalidation still fetch current bytes.');
})().catch(e=>{console.error(e);process.exitCode=1});
