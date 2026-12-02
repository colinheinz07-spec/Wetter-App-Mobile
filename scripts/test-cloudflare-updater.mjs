import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../cloudflare/wetter-live-updater.mjs";

const config = JSON.parse(readFileSync(new URL("../cloudflare/wrangler.jsonc", import.meta.url), "utf8"));
assert.deepEqual(config.triggers.crons, ["*/5 * * * *"]);
assert.equal(config.name, "wetter-live-updater");

const expected = ["mobile-radar.yml", "mobile-observations.yml", "mobile-live.yml", "mobile-warnings.yml", "storm-tracking.yml", "doppler-radar.yml"];
const token = "fixture-not-real";
let posts = [], checks = [];
const now = Date.now();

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
  await worker.scheduled({}, { GITHUB_TOKEN: token });
  assert.deepEqual(new Set(posts), new Set(expected));
  assert.equal(checks.length, expected.length);
  const healthy = await worker.fetch(new Request("https://example.test/health"), { GITHUB_TOKEN: token });
  assert.equal(healthy.status, 200);
  const health = await healthy.json();
  assert.equal(health.githubConfigured, true);
  assert.equal(health.workflows.length, expected.length);

  fixture({ running: "mobile-live.yml", recent: "mobile-radar.yml" });
  await worker.scheduled({}, { GITHUB_TOKEN: token });
  assert.deepEqual(new Set(posts), new Set(expected.filter(x => x !== "mobile-live.yml" && x !== "mobile-radar.yml")));

  fixture({ fail: "mobile-radar.yml" });
  await assert.rejects(() => worker.scheduled({}, { GITHUB_TOKEN: token }), /dispatch errors/);
} finally {
  globalThis.fetch = originalFetch;
  console.log = originalLog;
  console.error = originalError;
}
console.log("Cloudflare weather updater tests passed");

const { modelFreshness, MODEL_WORKFLOWS, recoverySlot, recoverModels }=await import("../cloudflare/model-freshness.mjs");
const when=Date.parse("2026-12-02T21:05:00Z");
const nativePoints=MODEL_WORKFLOWS.find(x=>x.name==="native-points.yml");
assert.equal(recoverySlot(nativePoints,when),Date.parse("2026-12-02T20:35:00Z"));
assert.equal(recoverySlot(nativePoints,when+300000),null);
let submitted=[];
const published=(run,generated="2026-12-02T00:13:35Z")=>async()=>Response.json({run,generated});
const stagnant=published("2026-12-01T21:00:00Z");
const fresh=published("2026-12-02T18:00:00Z","2026-12-02T19:00:00Z");
const invalid=async()=>Response.json({run:"invalid"});
const health=await modelFreshness(when,stagnant);
assert.ok(health.every(x=>x.products.every(p=>p.state==="stale")));
const attempt=(fetcher,runs,scheduledMs=when)=>recoverModels({now:when,scheduledMs,
  fetcher,status:async()=>runs,dispatch:async n=>submitted.push(n)});
const check=result=>result.find(x=>x.value?.name==="native-points.yml")?.value.result;
assert.equal(check(await attempt(stagnant,[])),"recovery_dispatched");
assert.deepEqual(submitted,["native-points.yml"]);submitted=[];
assert.equal(check(await attempt(stagnant,[{status:"in_progress",created_at:"2026-12-02T20:00:00Z"}])),"already_running");
assert.equal(check(await attempt(stagnant,[{status:"completed",created_at:"2026-12-02T20:38:00Z"}])),"slot_already_started");
assert.equal(check(await attempt(fresh,[])),"already_fresh");
assert.equal(check(await attempt(invalid,[])),"unknown_freshness");
assert.equal(check(await attempt(stagnant,[],when+300000)),"not_due");
assert.deepEqual(submitted,[]);
console.log("PASS model backstop: UTC slot, active/recent/fresh/missing guards; public run provenance audited");
