import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../cloudflare/wetter-live-updater.mjs";

const config = JSON.parse(readFileSync(new URL("../cloudflare/wrangler.jsonc", import.meta.url), "utf8"));
assert.deepEqual(config.triggers.crons, ["*/5 * * * *"]);
assert.equal(config.name, "wetter-live-updater");

const expected = ["mobile-radar.yml", "mobile-observations.yml", "mobile-live.yml", "mobile-warnings.yml"];
const observationsWorkflow = readFileSync(new URL("../.github/workflows/mobile-observations.yml", import.meta.url), "utf8");
const delegated = [...observationsWorkflow.matchAll(/uses: \.\/\.github\/workflows\/([a-z-]+\.yml)/g)].map(x => x[1]);
for (const name of ["storm-tracking.yml", "doppler-radar.yml", "satellite-archive.yml"]) {
  assert.ok(delegated.includes(name), `Expected observation workflow to own ${name}`);
  assert.ok(!expected.includes(name), `Do not dispatch ${name} twice`);
}
const token = "fixture-not-real";
let posts = [], checks = [];
const now = Date.now();
const ordinaryTick = Math.floor(now / 60000) * 60000 - ((new Date(now).getUTCMinutes() + 59) % 60) * 60000;

function fixture({ running = null, recent = null, fail = null } = {}) {
  posts = [];
  checks = [];
  globalThis.fetch = async (url, options = {}) => {
    assert.match(options.headers?.Authorization || "", /^Bearer fixture-not-real$/);
    const pathname = new URL(url).pathname;
    const name = expected.find(x => pathname.includes("/" + x + "/"));
    assert.ok(name, "Unexpected GitHub workflow " + pathname);
    if (options.method === "POST") {
      posts.push(name);
      if (name === fail) return new Response("Forbidden", { status: 403 });
      return new Response(null, { status: 204 });
    }
    checks.push(name);
    const runs = name === running
      ? [{ status: "in_progress", created_at: new Date(now - 20 * 60000).toISOString() }]
      : name === recent
        ? [{ status: "completed", conclusion: "success", created_at: new Date(now).toISOString() }]
        : [];
    return Response.json({ workflow_runs: runs });
  };
}

const originalFetch = globalThis.fetch;
const originalLog = console.log;
const originalError = console.error;
try {
  console.log = () => {};
  console.error = () => {};
  const absent = await worker.fetch(new Request("https://example.test/health"), {});
  assert.equal(absent.status, 503);
  assert.equal((await absent.json()).githubConfigured, false);
  await assert.rejects(() => worker.scheduled({}, {}), /GITHUB_TOKEN/);

  fixture();
  await worker.scheduled({scheduledTime:ordinaryTick}, { GITHUB_TOKEN: token });
  assert.deepEqual(new Set(posts), new Set(expected));
  assert.equal(checks.length, expected.length);
  const healthy = await worker.fetch(new Request("https://example.test/health"), { GITHUB_TOKEN: token });
  assert.equal(healthy.status, 200);
  const health = await healthy.json();
  assert.equal(health.githubConfigured, true);
  assert.equal(health.workflows.length, expected.length);

  fixture({ running: "mobile-live.yml", recent: "mobile-radar.yml" });
  await worker.scheduled({scheduledTime:ordinaryTick}, { GITHUB_TOKEN: token });
  assert.deepEqual(new Set(posts), new Set(expected.filter(x => x !== "mobile-live.yml" && x !== "mobile-radar.yml")));

  fixture({ fail: "mobile-radar.yml" });
  await assert.rejects(() => worker.scheduled({scheduledTime:ordinaryTick}, { GITHUB_TOKEN: token }), /dispatch errors/);
} finally {
  globalThis.fetch = originalFetch;
  console.log = originalLog;
  console.error = originalError;
}
console.log("Cloudflare weather updater tests passed");

const { auditModelStarts, inspectModelProduct, modelFreshness, MODEL_WORKFLOWS, recoverySlot, recoverModels }=
  await import("../cloudflare/model-freshness.mjs");
const when=Date.parse("2026-12-02T21:05:00Z");
const nativePoints=MODEL_WORKFLOWS.find(x=>x.name==="native-points.yml");
const ifs=MODEL_WORKFLOWS.find(x=>x.name==="ifs-data.yml");
const gfs=MODEL_WORKFLOWS.find(x=>x.name==="gfs-data.yml");
const maps=MODEL_WORKFLOWS.find(x=>x.name==="native-maps.yml");
assert.equal(config.vars.MODEL_RECOVERY_ENABLED,"false");
assert.equal(ifs.sources[0].path,"main/data/ifs.meta.json");
assert.equal(gfs.sources[0].path,"main/data/gfs.meta.json");
for(const name of ["ifs","gfs"]){
  assert.ok(maps.sources.some(x=>x.path===`generated-native-${name}/index.json`));
  assert.ok(maps.sources.some(x=>x.path===`generated-native-${name}/point-index.json`));
}
assert.deepEqual(ifs.hours,[0,6,12,18]);
assert.deepEqual(gfs.hours,[4,10,16,22]);
assert.equal(recoverySlot(ifs,Date.parse("2026-12-02T19:15:00Z")),Date.parse("2026-12-02T18:45:00Z"));
assert.equal(recoverySlot(gfs,Date.parse("2026-12-02T22:35:00Z")),Date.parse("2026-12-02T22:05:00Z"));
assert.equal(recoverySlot(nativePoints,when),Date.parse("2026-12-02T20:35:00Z"));
assert.equal(recoverySlot(nativePoints,when+300000),null);
let submitted=[];
const published=(run,generated="2026-12-02T00:13:35Z",overrides=()=>null)=>async url=>{
  const path=new URL(url).pathname.replace(/^\/colinheinz07-spec\/Wetter-App\//,"");
  const source=MODEL_WORKFLOWS.flatMap(w=>w.sources).find(s=>s.path===path);
  assert.ok(source,`Unexpected model manifest ${path}`);
  const id={'ifs-short':'IFS','aifs-ens-control':'AIFS-ENS Control'}[source.model]??source.model.toUpperCase();
  const original={model:id,run,generated,maxHour:source.minLeadHours,hours:[0,source.minLeadHours]};
  return overrides(path,original)??Response.json(original);
};
const stagnant=published("2026-12-01T21:00:00Z");
const fresh=published("2026-12-02T18:00:00Z","2026-12-02T19:00:00Z");
const invalid=async()=>Response.json({run:"invalid"});
const health=await modelFreshness(when,stagnant);
assert.ok(health.every(x=>x.products.every(p=>p.state==="stale"&&p.maxLeadHours>=p.minLeadHours)));
const attempt=(fetcher,runs,scheduledMs=when)=>recoverModels({now:scheduledMs,scheduledMs,
  fetcher,status:async()=>runs,reserve:async()=>true,dispatch:async n=>submitted.push(n)});
const check=(result,name="native-points.yml")=>result.find(x=>x.value?.name===name)?.value.result;
const unexpectedlyCalled=async()=>{throw new Error("outside tick window: no reads or dispatch allowed")};
for(const now of [when-1,when+300000,when+86400000,NaN]){
 const result=await recoverModels({now,scheduledMs:when,fetcher:unexpectedlyCalled,
   status:unexpectedlyCalled,dispatch:unexpectedlyCalled});
 assert.equal(check(result),"outside_tick_window");
 assert.ok(result.every(x=>x.status==="fulfilled"));
}
const atEnd=await recoverModels({now:when+299999,scheduledMs:when,fetcher:stagnant,
  status:async()=>[],reserve:async()=>true,dispatch:async n=>submitted.push(n)});
assert.equal(check(atEnd),"recovery_dispatched");
assert.deepEqual(submitted,["native-points.yml"]);submitted=[];
assert.equal(check(await attempt(stagnant,[])),"recovery_dispatched");
assert.deepEqual(submitted,["native-points.yml"]);submitted=[];
assert.equal(check(await attempt(stagnant,[{status:"in_progress",created_at:"2026-12-02T20:00:00Z"}])),"already_running");
assert.equal(check(await attempt(stagnant,[{status:"completed",created_at:"2026-12-02T20:38:00Z"}])),"slot_already_started");
assert.equal(check(await attempt(stagnant,null)),"unknown_run_history");
assert.equal(check(await attempt(stagnant,[{status:"completed"}])),"unknown_run_history");
assert.equal(check(await attempt(fresh,[])),"already_fresh");
assert.equal(check(await attempt(invalid,[])),"unknown_freshness");
const partial=published("2026-12-01T21:00:00Z",undefined,(path,d)=>path.includes("icon-eu/point-index")
  ?Response.json({...d,hours:[0,6]}):null);
assert.equal(check(await attempt(partial,[])),"unknown_freshness");
const wrongModel=published("2026-12-01T21:00:00Z",undefined,(_,d)=>Response.json({...d,model:"ICON-EU"}));
assert.match((await inspectModelProduct(ifs.sources[0],when,wrongModel)).reason,/identity/);
assert.equal(check(await attempt(stagnant,[],when+300000)),"not_due");
assert.deepEqual(submitted,[]);
assert.equal(check(await attempt(stagnant,[],Date.parse("2026-12-02T19:15:00Z")),"ifs-data.yml"),"recovery_dispatched");
assert.equal(check(await attempt(stagnant,[],Date.parse("2026-12-02T22:35:00Z")),"gfs-data.yml"),"recovery_dispatched");
assert.deepEqual(submitted,["ifs-data.yml","gfs-data.yml"]);
const mapsSlot = Date.parse("2026-12-02T19:55:00Z");
const unattended=await recoverModels({now:mapsSlot,scheduledMs:mapsSlot,
  fetcher:async()=>{throw Error("passive window must not fetch")},status:async()=>{throw Error("passive window must not query runs")},
  dispatch:async n=>submitted.push(n)});
assert.equal(check(unattended,"native-maps.yml"),"monitor_only");
assert.deepEqual(submitted,["ifs-data.yml","gfs-data.yml"]);
console.log("PASS model backstop: independent compact IFS/GFS, global/native manifests, exact UTC schedules, unavailable/malformed/active/recent protections");


const aifsProducts=MODEL_WORKFLOWS.flatMap(x=>x.sources).filter(x=>x.model.startsWith("aifs"));
assert.equal(aifsProducts.length,6);
for(const model of ["aifs","aifs-ens-control"]){
 const products=aifsProducts.filter(x=>x.model===model);
 assert.ok(products.some(x=>x.path===`main/data/${model}.meta.json`&&x.observeOnly));
 assert.ok(products.some(x=>x.path===`generated-native-${model}/index.json`));
 assert.ok(products.some(x=>x.path===`generated-native-${model}/point-index.json`));
}
const slot=Date.parse("2026-12-03T02:45:00Z");
const run=(event,minutes)=>({event,created_at:new Date(slot+(minutes-30)*60000).toISOString()});
let queries=[];
const audit=async (runs, now=slot, scheduledMs=slot)=>auditModelStarts({now,scheduledMs,status:async name=>{
 queries.push(name);if(runs instanceof Error)throw runs;return runs;
}});
const result=async runs=>(await audit(runs))[0].result;
assert.equal(await result([run("schedule",14)]),"scheduled_started");
assert.equal(await result([run("workflow_dispatch",29)]),"other_trigger_in_window");
assert.equal(await result([run("schedule",5),run("schedule",9)]),"multiple_scheduled_starts");
assert.equal(await result([run("schedule",-1)]),"no_start_within_30_min");
assert.equal(await result([]),"no_start_within_30_min");
assert.equal(await result(null),"unknown_run_history");
assert.equal(await result(new Error("network")),"history_unavailable");
assert.deepEqual(new Set(queries),new Set(["icon-hourly.yml"]));
queries=[];
assert.deepEqual(await audit([],slot+5*60000),[]);
assert.deepEqual(await audit([],slot-60000),[]);
assert.deepEqual(await audit([],slot+60000,slot+60000),[]);
assert.deepEqual(queries,[]);
const ambiguous=[...Array.from({length:15},()=>run("schedule",31))];
assert.equal((await audit(ambiguous,slot+60000))[0].result,"unknown_truncated_history");
console.log("PASS six AIFS products and bounded, read-only model schedule audit");
const savedNow=Date.now, savedFetch=globalThis.fetch, savedLog=console.log;
const requests=[], logs=[];
try {
 Date.now=()=>slot;
 console.log=(label,v)=>logs.push({label,rows:v?JSON.parse(v):[]});
 globalThis.fetch=async (url,options)=>{
  const path=new URL(url).pathname;
  requests.push({path,method:options.method??"GET"});
  if(path.includes("/Wetter-App/actions/")){
    assert.ok(new URL(url).searchParams.get("branch")==="main");
    assert.ok(path.endsWith("icon-hourly.yml/runs"));
    return Response.json({workflow_runs:[]});
  }
  assert.ok(path.includes("/Wetter-App-Mobile/actions/"));
  return options.method==="POST"?new Response(null,{status:204}):Response.json({workflow_runs:[]});
 };
 await worker.scheduled({scheduledTime:slot},{GITHUB_TOKEN:token,MODEL_RECOVERY_ENABLED:"false"});
 assert.equal(requests.filter(x=>x.path.includes("/Wetter-App/actions/")).length,1);
 assert.equal(requests.filter(x=>x.method==="POST").length,4);
 assert.equal(logs.find(x=>x.label==="weather-model-schedule").rows[0].result,"no_start_within_30_min");
}finally{
 Date.now=savedNow;globalThis.fetch=savedFetch;console.log=savedLog;
}
console.log("PASS Worker due model checkpoint: one data-history GET and no model dispatch with recovery off");

// Closed-by-default trial admission. A future valid configuration does not authorize an earlier tick.
{
 const {recoveryMode}=await import("../cloudflare/model-freshness.mjs");
 const workflow="icon-hourly.yml",utc="2026-12-03T02:15:00Z";
 const env={MODEL_RECOVERY_ENABLED:"false",MODEL_RECOVERY_TRIAL_WORKFLOW:workflow,MODEL_RECOVERY_TRIAL_SLOT_UTC:utc};
 assert.deepEqual(recoveryMode(env),{only:{workflow,slot:Date.parse(utc)}});
 assert.equal(recoveryMode({MODEL_RECOVERY_ENABLED:"false"}),null);
 assert.deepEqual(recoveryMode({MODEL_RECOVERY_ENABLED:"true"}),{only:null});
 for(const bad of [{...env,MODEL_RECOVERY_ENABLED:"true"},{...env,MODEL_RECOVERY_TRIAL_WORKFLOW:"native-maps.yml"},
  {...env,MODEL_RECOVERY_TRIAL_SLOT_UTC:utc.replace(":15:",":16:")},{...env,MODEL_RECOVERY_TRIAL_SLOT_UTC:"2026-02-31T02:15:00Z"},
  {...env,MODEL_RECOVERY_TRIAL_SLOT_UTC:undefined},{...env,MODEL_RECOVERY_TRIAL_SLOT_UTC:utc.replace("Z","+00:00")}])
  assert.equal(recoveryMode(bad),null);
 for(const offSlot of [slot-3*3600000,slot+3*3600000,slot+20*60000]){
   const out=await recoverModels({now:offSlot,scheduledMs:offSlot,only:recoveryMode(env).only,
     fetcher(){throw Error("out-of-scope fetch");},status(){throw Error("out-of-scope status");},
     dispatch(){throw Error("out-of-scope POST");},reserve(){throw Error("out-of-scope reservation");}});
   assert.ok(out.every(x=>x.status==="fulfilled"));
 }
 console.log("PASS exact workflow and UTC trial scope, invalid config fail closed, other slots perform no recovery");
}

// The native IFS schedule uses :17, independently of other native maps (:25).
{
 const {nativeIfsLongHealth}=await import("../cloudflare/model-freshness.mjs");
 const t=Date.parse("2026-12-05T16:50:00Z");
 let reads=[];
 const inspect=(scheduledMs,now,runs=[])=>auditModelStarts({scheduledMs,now,status:async(name,options)=>{
  reads.push({name,options});return runs;
 }});
 let r=await inspect(t,t,[{event:"workflow_dispatch",created_at:"2026-12-05T16:31:00Z"}]);
 assert.equal(r.length,1);
 assert.deepEqual(reads,[{name:"native-maps.yml",options:{supplemental:true}}]);
 assert.equal(r[0].expectedLane,"ifs-long");
 assert.equal(r[0].evidence,"event_and_start_window_only");
 assert.equal(r[0].expectedAt,"2026-12-05T16:17:00.000Z");
 assert.equal(r[0].deadlineAt,"2026-12-05T16:47:00.000Z");
 assert.equal(r[0].result,"other_trigger_in_window");
 r=await inspect(t,t,[{event:"schedule",created_at:"2026-12-05T16:48:00Z"}]);
 assert.equal(r[0].result,"no_start_within_30_min"); // late scheduled start is not on time
 r=await inspect(t,t,[{event:"workflow_dispatch",created_at:"2026-12-05T16:20:00Z"},{event:"schedule",created_at:"2026-12-05T16:47:00Z"}]);
 assert.equal(r[0].result,"scheduled_started");
 assert.equal(r[0].firstTrigger,"schedule");
 reads=[];
 assert.deepEqual(await inspect(t-3*60000,t-3*60000),[]);
 assert.deepEqual(await inspect(t,t+5*60000),[]);
 assert.deepEqual(reads,[]);
 const day=Date.parse("2026-12-05T00:00:00Z");
 const all=(await Promise.all(Array.from({length:288},(_,i)=>inspect(day+i*300000,day+i*300000)))).flat();
 const sameDayNative=all.filter(x=>x.workflow==="native-maps.yml");
 assert.equal(sameDayNative.length,8);
 assert.deepEqual(sameDayNative.filter(x=>x.expectedLane==="ifs-long").map(x=>x.expectedAt.slice(11,16)),["04:17","10:17","16:17","22:17"]);
 assert.deepEqual(sameDayNative.filter(x=>x.expectedLane==="other-native-products").map(x=>x.expectedAt.slice(11,16)),["01:25","07:25","13:25","19:25"]);
 assert.equal(reads.filter(r=>r.options?.supplemental===true).length,8);
 assert.equal(reads.filter(r=>r.name==="mobile-eps.yml"&&r.options?.repository==="mobile").length,4);
 assert.equal(check(await recoverModels({now:t,scheduledMs:t,fetcher:unexpectedlyCalled,status:unexpectedlyCalled,dispatch:unexpectedlyCalled,reserve:unexpectedlyCalled}),"native-maps.yml"),"not_due");
 const products=[{workflow:"native-maps.yml",products:[
  {path:"generated-native-ifs/index.json",run:"2026-12-04T12:00:00Z",state:"stale",maxLeadHours:240},
  {path:"generated-native-ifs/point-index.json",state:"unavailable"},
  {path:"generated-native-ifs-de/index.json",run:"2026-12-05T00:00:00Z",state:"fresh",maxLeadHours:360}
 ]}];
 const iface=nativeIfsLongHealth(products,t);
 assert.equal(iface.sourceReadiness,"not_probed");
 assert.equal(iface.dispatch,"monitor_only");
 assert.equal(iface.expectedRun,"2026-12-05T00:00:00.000Z");
 assert.deepEqual(iface.products.map(x=>[x.product,x.state]),[["global-map","behind_expected_cycle"],["global-points","unavailable"],["germany-map","current"]]);
 assert.equal(nativeIfsLongHealth(products,Date.parse("2026-01-01T04:50:00Z")).expectedRun,"2025-12-31T12:00:00.000Z");
 assert.equal(nativeIfsLongHealth(products,Date.parse("2026-12-05T22:17:00Z")).expectedRun,"2026-12-05T12:00:00.000Z");
}
{
 // Integration: normal worker work continues; supplemental GET is omitted as
 // soon as an existing response signals low API quota.
 const t=Date.parse("2026-12-05T16:50:00Z"),requests=[],logs=[];
 try {
  Date.now=()=>t;console.log=(label,v)=>logs.push({label,rows:v?JSON.parse(v):[]});
  globalThis.fetch=async (url,options)=>{
   requests.push({url,method:options.method??"GET"});
   if(options.method==="POST")return new Response(null,{status:204});
   return Response.json({workflow_runs:[]},{headers:{"x-ratelimit-remaining":"40","x-ratelimit-reset":String(t/1000+120)}});
  };
  await worker.scheduled({scheduledTime:t},{GITHUB_TOKEN:token,MODEL_RECOVERY_ENABLED:"false"});
  assert.equal(requests.filter(x=>x.method==="POST").length,4);
  assert.equal(requests.filter(x=>x.url.includes("/Wetter-App/actions/")).length,0);
  assert.equal(logs.find(x=>x.label==="weather-model-schedule").rows[0].result,"history_unavailable");
 }finally{Date.now=savedNow;globalThis.fetch=savedFetch;console.log=savedLog;}
}
console.log("PASS native IFS monitoring: four precise UTC audits, no extra manifest probes, quota guard, read-only products and schedule/history distinction");

// EPS primary :21 has until :51; audit at the :55 worker tick, without a dispatch.
{
 const eps=Date.parse("2026-12-06T19:55:00Z");
 const calls=[];
 const read=async(name,options)=>{
   calls.push({name,options});
   return name==="mobile-eps.yml"?[
    {event:"schedule",created_at:"2026-12-06T19:53:00Z"},
    {event:"workflow_dispatch",created_at:"2026-12-06T19:39:00Z"}]:[];
 };
 const audit=await auditModelStarts({scheduledMs:eps,now:eps,status:read});
 const row=audit.find(x=>x.workflow==="mobile-eps.yml");
 assert.equal(row.expectedAt,"2026-12-06T19:21:00.000Z");
 assert.equal(row.deadlineAt,"2026-12-06T19:51:00.000Z");
 assert.equal(row.result,"other_trigger_in_window");
 assert.equal(row.scheduledStarts,0);
 assert.deepEqual(calls.find(x=>x.name==="mobile-eps.yml").options,{supplemental:true,repository:"mobile"});
 assert.equal((await auditModelStarts({scheduledMs:eps,now:eps,status:async()=>[
  {event:"schedule",created_at:"2026-12-06T19:51:00Z"}]}))
  .find(x=>x.workflow==="mobile-eps.yml").result,"scheduled_started");

 const originalNow=Date.now,originalFetch=globalThis.fetch, originalLog=console.log;
 const requests=[];
 try{
  Date.now=()=>eps;
  console.log=()=>{};
  globalThis.fetch=async (url,options)=>{
   const u=new URL(url);
   requests.push([u.pathname,u.searchParams.get("branch"),options.method??"GET"]);
   return Response.json({workflow_runs:[{event:"workflow_dispatch",created_at:new Date(eps).toISOString(),status:"in_progress"}]});
  };
  await worker.scheduled({scheduledTime:eps},{GITHUB_TOKEN:token,MODEL_RECOVERY_ENABLED:"false"});
  assert.deepEqual(requests.filter(x=>x[0].includes("mobile-eps.yml")),[
   ["/repos/colinheinz07-spec/Wetter-App-Mobile/actions/workflows/mobile-eps.yml/runs","main","GET"]]);
  assert.ok(requests.every(x=>x[2]==="GET"));
 }finally{Date.now=originalNow;globalThis.fetch=originalFetch;console.log=originalLog;}
 console.log("PASS EPS primary schedule diagnostics: correct repository, window and read-only bounded access");
}

// A missed GFS schedule can qualify for recovery only with measured quota
// headroom and a fresh second check after acquiring the D1 slot.
{
 const t=Date.parse("2026-12-06T22:35:00Z");
 const gfsPath="/repos/colinheinz07-spec/Wetter-App/actions/workflows/gfs-data.yml/";
 const log=[];
 async function trial({first="500",second="500",lateRun=false,expire=false}={}){
  let lock=0, reads=0, writes=0, clock=t;
  Date.now=()=>clock;
  console.log=(label,v)=>{if(label==="weather-pipeline-tick")log.push(JSON.parse(v));};
  globalThis.fetch=async (url,opts)=>{
   const u=new URL(url);
   if(u.hostname==="raw.githubusercontent.com"){
    assert.ok(u.pathname.endsWith("/data/gfs.meta.json"));
    return Response.json({model:"GFS",run:"2026-12-06T06:00:00Z",generated:"2026-12-06T13:06:52Z",maxHour:240});
   }
   if(u.pathname.startsWith(gfsPath)){
    if(opts.method==="POST"){writes++;return new Response(null,{status:204});}
    reads++;
    assert.equal(opts.cache,reads===2?"no-store":undefined);
    assert.equal(u.searchParams.get("branch"),"main");
    const rq=reads===1?first:second;
    if(expire&&reads===2)clock=t+5*60_000;
    return Response.json({workflow_runs:lateRun&&reads===2
      ?[{status:"queued",event:"schedule",created_at:new Date(t).toISOString()}]:[]},
      {headers:rq===null?{}:{"x-ratelimit-remaining":rq,"x-ratelimit-reset":String((t+60000)/1000)}});
   }
   assert.ok(u.pathname.includes("/Wetter-App-Mobile/"));
   return Response.json({workflow_runs:[{status:"in_progress",created_at:new Date(t).toISOString()}]});
  };
  await worker.scheduled({scheduledTime:t},{GITHUB_TOKEN:token,MODEL_RECOVERY_ENABLED:"false",
   MODEL_RECOVERY_TRIAL_WORKFLOW:"gfs-data.yml",MODEL_RECOVERY_TRIAL_SLOT_UTC:"2026-12-06T22:05:00Z",
   MODEL_RECOVERY_DB:{prepare:()=>({bind:()=>({run:async()=>{lock++;return {success:true,meta:{changes:1}};}})})}});
  return [reads,lock,writes,log.at(-1).successes.find(x=>x.name==="gfs-data.yml").result];
 }
 try{
  assert.deepEqual(await trial(),[2,1,1,"recovery_dispatched"]);
  assert.deepEqual(await trial({lateRun:true}),[2,1,0,"already_running"]);
  assert.deepEqual(await trial({expire:true}),[2,1,0,"outside_tick_window"]);
  assert.deepEqual(await trial({first:null}),[1,0,0,"recovery_quota_unavailable"]);
  assert.deepEqual(await trial({second:null}),[2,1,0,"recovery_quota_unavailable"]);
  assert.deepEqual(await trial({second:"100"}),[2,1,0,"recovery_quota_unavailable"]);
  assert.deepEqual(await trial({first:"100"}),[1,0,0,"recovery_quota_unavailable"]);
 }finally{
  Date.now=savedNow;globalThis.fetch=savedFetch;console.log=savedLog;
 }
 console.log("PASS conservative recovery: quota before claim/POST, late regular starts after D1 claim, and expired tick");
}

// An old Actions record without any job must not hold live weather indefinitely.
const dbSlots = new Map(), queuePosts = [], ownedRepo = "colinheinz07-spec/Wetter-App-Mobile";
const queueDb = { prepare() { return { bind(key,slot) { return { async run() {
  const changes = slot > (dbSlots.get(key) ?? -1) ? 1 : 0;
  if (changes) dbSlots.set(key,slot);
  return {success:true,meta:{changes}};
} }; } }; } };
const queueNow = Date.now();
const isoAgo = m => new Date(queueNow - m * 60000).toISOString();
let queueJobs = 0, queueState = "queued", newSuccess = false;
try {
  console.log = () => {};
  globalThis.fetch = async (input, options={}) => {
    const url = new URL(input);
    if (!url.pathname.includes("/Wetter-App-Mobile/")) return Response.json({workflow_runs:[]});
    if (/[/]runs[/]42[/]jobs$/.test(url.pathname))
      return Response.json({total_count:queueJobs,jobs:queueJobs?[{}]:[]});
    const name=expected.find(n=>url.pathname.includes("/"+n+"/"));
    assert.ok(name);
    if (options.method==="POST") { queuePosts.push(name); return new Response(null,{status:204}); }
    assert.equal(url.searchParams.get("branch"),"main");
    const result={id:43,status:"completed",conclusion:"success",created_at:isoAgo(newSuccess?5:12)};
    const stale={id:42,status:queueState,event:"workflow_dispatch",head_branch:"main",
      run_attempt:1,created_at:isoAgo(40),repository:{full_name:ownedRepo},head_repository:{full_name:ownedRepo}};
    return Response.json({workflow_runs:name==="mobile-live.yml"?[result,stale]:[{...result,created_at:isoAgo(1)}]});
  };
  const repeat = () => worker.scheduled({scheduledTime:ordinaryTick},{GITHUB_TOKEN:token,MODEL_RECOVERY_DB:queueDb});
  queueJobs=1; await repeat(); assert.equal(queuePosts.length,0);
  queueJobs=0; queueState="in_progress"; await repeat(); assert.equal(queuePosts.length,0);
  queueState="queued"; await Promise.all(Array.from({length:12},repeat));
  assert.deepEqual(queuePosts,["mobile-live.yml"]);
  await repeat(); assert.equal(queuePosts.length,1);
  newSuccess=true; await repeat(); assert.equal(queuePosts.length,2);
} finally {
  globalThis.fetch = originalFetch;
  console.log = originalLog;
}
console.log("Stale weather queue regression passed");

// Native IFS recovery is independent of compact and wide native imports.
{
const {nativeIfsRecoveryWindow,recoverNativeIfsGermany}=await import('../cloudflare/model-freshness.mjs');
const t=h=>Date.parse('2026-12-10T'+h+':00Z'), w=h=>nativeIfsRecoveryWindow(t(h));
assert.deepEqual(w('10:50'),{slot:t('10:17'),cycle:t('00:00')});
assert.deepEqual(w('11:20'),w('10:50'));
assert.deepEqual(w('16:50'),{slot:t('16:17'),cycle:t('00:00')});
assert.equal(w('04:50').cycle,Date.parse('2026-12-09T12:00Z'));
assert.equal(w('22:50').cycle,t('12:00'));
for(const time of ['00:20','10:45','11:25','13:50','21:20'])assert.equal(w(time),null);
let calls=[], code=200, age='2026-12-09T12:00:00Z', runStatus='completed', guard=null, claimed=true, late=false;
let fetcher=async (url,options)=>{
 calls.push(url.includes('ecmwf')?['head',url]:['manifest',url]);
 return url.includes('ecmwf')?{status:code}:{ok:true,json:async()=>({run:age,generated:'2026-12-10T00:55:00Z',model:'IFS',hours:[0,3,360]})};
};
let statuses=async (name,{refresh})=>{calls.push(['history',name,refresh]);return [{status:late&&refresh?'queued':runStatus,created_at:'2026-12-10T10:00Z'}]};
let reserve=async (...args)=>{calls.push(['reserve',...args]);return claimed};
let dispatch=async (...args)=>calls.push(['post',...args]);
let run=(time='10:50',skip=0)=>recoverNativeIfsGermany({now:t(time)+skip,scheduledMs:t(time),fetcher,status:statuses,reserve,dispatch,authorize:()=>guard});
const test=async (expect,time,skip)=>{calls=[];assert.equal((await run(time,skip)).result,expect);assert.equal(calls.filter(x=>x[0]==='post').length,expect==='recovery_dispatched'?1:0);return calls;};
await test('not_due','10:45'); assert.equal(calls.length,0);
await test('not_due','10:50',300000); assert.equal(calls.length,0);
await test('recovery_dispatched'); assert.deepEqual(calls.at(-1),['post','native-maps.yml','ifs-de']);assert.deepEqual(calls.at(-4),['reserve','native-maps.yml/ifs-de',t('10:17')]);assert.equal(calls.filter(x=>x[0]==='head').length,4);
age='2026-12-10T00:00:00Z';await test('already_published');assert.equal(calls.length,1);age='2026-12-09T12:00:00Z';
code=404;await test('source_endpoints_not_ready');assert.equal(calls.length,5);code=200;
runStatus='queued';await test('already_running');runStatus='completed';
guard='recovery_quota_unavailable';await test(guard);guard=null;
claimed=null;await test('recovery_lock_unavailable');claimed=false;await test('recovery_slot_reserved');claimed=true;
late=true;await test('already_running','11:20');late=false;
let durable=new Set(), sent=0;reserve=async (name,k)=>{let key=name+k;if(durable.has(key))return false;durable.add(key);return true};dispatch=async()=>{sent++};
let race=await Promise.all(Array.from({length:16},()=>run())); assert.equal(sent,1);assert.equal(race.filter(x=>x.result==='recovery_slot_reserved').length,15);
let manifestReads=0; sent=0; durable.clear();
const previousFetcher=fetcher;
fetcher=async (...args)=>{if(!args[0].includes('ecmwf')&&++manifestReads===2){age='2026-12-10T00:00:00Z';}return previousFetcher(...args);};
assert.equal((await run()).result,'already_published');assert.equal(sent,0);
console.log("IFS-DE scoped recovery regression passed");

}
