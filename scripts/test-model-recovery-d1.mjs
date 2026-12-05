import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { recoverModels } from "../cloudflare/model-freshness.mjs";
import { reserveRecoverySlot } from "../cloudflare/model-recovery-lock.mjs";

const base=new URL("../cloudflare/push/package.json",import.meta.url);
const { Miniflare, convertV4MiniflareOptions }=process.env.MINIFLARE_MODULE
  ? createRequire(import.meta.url)(process.env.MINIFLARE_MODULE)
  : createRequire(base)("miniflare");
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,compatibilityDate:"2025-11-23",
  script:'export default { fetch: () => new Response("no public routes") }',
  d1Databases:{MODEL_RECOVERY_DB:"test-model-recovery"}}));
try {
 const db=await mf.getD1Database("MODEL_RECOVERY_DB");
 const another=await mf.getD1Database("MODEL_RECOVERY_DB");
 const when=Date.parse("2026-12-05T06:05:00Z");
 const next=when+3*3600000;
 const model="native-points.yml", posts=[];
 const status=async()=>[]; // GitHub has not surfaced the dispatched workflow yet.
 const fetcher=async url=>Response.json({model:url.includes("icon-d2")?"ICON-D2":"ICON-EU",
   run:"2026-12-03T03:00:00Z",generated:"2026-12-03T04:00:00Z",hours:[0,48]});
 const attempt=(binding,scheduledMs=when,dispatch=async name=>posts.push(name))=>recoverModels({
   now:scheduledMs,scheduledMs,status,fetcher,dispatch,reserve:(name,slot)=>reserveRecoverySlot(binding,name,slot)});
 const row=out=>out.find(x=>x.value?.name===model||x.status==="rejected");
 assert.equal(row(await attempt(undefined)).value.result,"recovery_lock_unavailable");
 assert.equal(row(await attempt(db)).value.result,"recovery_lock_unavailable"); // no table
 assert.deepEqual(posts,[]);
 const sql=readFileSync(new URL("../cloudflare/model-recovery-schema.sql",import.meta.url),"utf8");
 await db.prepare(sql).run();
 const outcomes=(await Promise.all(Array.from({length:16},(_,i)=>attempt(i%2?db:another)))).map(row);
 assert.equal(outcomes.filter(x=>x.value.result==="recovery_dispatched").length,1);
 assert.equal(outcomes.filter(x=>x.value.result==="recovery_slot_reserved").length,15);
 assert.deepEqual(posts,[model]);
 assert.equal(row(await attempt(db)).value.result,"recovery_slot_reserved"); // delayed visibility
 const failure=await attempt(db,next,async()=>{throw new Error("ambiguous response after POST");});
 assert.equal(row(failure).status,"rejected");
 assert.match(row(failure).reason.message,/ambiguous/);
 assert.equal(row(await attempt(another,next)).value.result,"recovery_slot_reserved"); // no retry
 assert.equal(row(await attempt(db,when)).value.result,"recovery_slot_reserved"); // older slot never reopens
 assert.equal(await reserveRecoverySlot(db,"ifs-data.yml",next),true); // a separate job is independent
 assert.deepEqual(posts,[model]);
 const marks=await db.prepare("SELECT workflow, slot_ms FROM model_recovery_slots ORDER BY workflow").all();
 assert.deepEqual(marks.results,[{workflow:"ifs-data.yml",slot_ms:next},
  {workflow:model,slot_ms:next-30*60000}]);
}finally{await mf.dispose();}
console.log("PASS workerd D1: 16 overlapping attempts → one POST; persistent same/older-slot block, ambiguous POST never retried, failed storage closed, independent workflows");
