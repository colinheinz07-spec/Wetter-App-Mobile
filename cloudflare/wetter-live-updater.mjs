import { auditModelStarts, modelFreshness, nativeIfsLongHealth, recoverModels, recoveryMode } from "./model-freshness.mjs";
import { reserveRecoverySlot } from "./model-recovery-lock.mjs";
// Cloudflare Worker: dispatch the existing mobile weather data pipelines every 5 minutes.
// The Python importers continue to run on GitHub Actions; the Worker does not claim to
// compute a new analysis merely by dispatching a job.
const REPOSITORY = "colinheinz07-spec/Wetter-App-Mobile";
const WORKFLOWS = Object.freeze([
  "mobile-radar.yml",
  "mobile-observations.yml",
  "mobile-live.yml",
  // mobile-observations.yml already calls storm, Doppler and satellite.
  "mobile-warnings.yml"
]);
const MODEL_REPOSITORY = "colinheinz07-spec/Wetter-App";
const ACTIVE = new Set(["queued", "in_progress", "waiting", "pending", "requested"]);
const MIN_DISPATCH_GAP_MS = 4 * 60 * 1000;

function headers(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "wetter-live-updater"
  };
}

// The supplemental native IFS audit never competes for the last API headroom.
let lowQuotaUntil=0;
function observeGithubQuota(response){
  const remaining=response.headers.get("x-ratelimit-remaining");
  const reset=response.headers.get("x-ratelimit-reset");
  if (remaining!==null && Number(remaining)<=100)
    lowQuotaUntil=Math.max(lowQuotaUntil,Date.now()+60_000,(Number(reset)||0)*1000);
}
async function github(token, path, options = {}, repository = REPOSITORY, onQuota) {
  const response = await fetch(`https://api.github.com/repos/${repository}/actions/workflows/` + path, {
    ...options,
    headers: { ...headers(token), ...options.headers },
    signal: AbortSignal.timeout(12000)
  });
  observeGithubQuota(response);
  onQuota?.(response.headers.get("x-ratelimit-remaining"));
  if (!response.ok) {
    // Never log authorization headers or the secret, including on failure.
    throw new Error(`GitHub API ${response.status} for ${path.split("?")[0]}`);
  }
  if (response.status === 204) return null;
  return response.json();
}

async function workflowStatus(name, token, repository = REPOSITORY, mainOnly = false, onQuota, refresh = false) {
  const response = await github(token, `${encodeURIComponent(name)}/runs?per_page=15${mainOnly ? "&branch=main" : ""}`, refresh ? {cache:"no-store"} : {}, repository, onQuota);
  if (mainOnly && !Array.isArray(response?.workflow_runs)) {
    throw new Error(`Invalid GitHub run history for ${name}`);
  }
  const runs = Array.isArray(response?.workflow_runs) ? response.workflow_runs : [];
  return { name, runs };
}

async function dispatchOne(name, token, now) {
  const { runs } = await workflowStatus(name, token);
  const running = runs.some(run => ACTIVE.has(run.status));
  if (running) return { name, result: "already_running" };
  const latest = runs.reduce((a, b) =>
    Date.parse(a?.created_at || 0) > Date.parse(b?.created_at || 0) ? a : b, null);
  if (latest && Number.isFinite(Date.parse(latest.created_at)) &&
      now - Date.parse(latest.created_at) < MIN_DISPATCH_GAP_MS) {
    return { name, result: "recently_started" };
  }
  await github(token, `${encodeURIComponent(name)}/dispatches`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ref: "main" })
  });
  return { name, result: "dispatched" };
}

async function executeTick(env, now = Date.now(), scheduledMs = now) {
  if (!env?.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN secret is missing");
  const results = await Promise.allSettled(
    WORKFLOWS.map(name => dispatchOne(name, env.GITHUB_TOKEN, now))
  );
  const successes = [], errors = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") successes.push(r.value);
    else errors.push({ workflow: WORKFLOWS[i], error: String(r.reason?.message || r.reason) });
  });
  // Only due model schedule checkpoints query history. In a recovery
  // window identical status calls share the result, never doubling requests.
  const history = new Map(), modelQuota = new Map();
  const modelStatus = (name, {supplemental=false,repository="data",refresh=false}={}) => {
    if (supplemental && Date.now()<lowQuotaUntil) throw Error("Supplemental model history skipped to preserve GitHub API quota");
    const repo=repository==="mobile"?REPOSITORY:MODEL_REPOSITORY;
    const key=repo+"/"+name;
    if (refresh || !history.has(key)) history.set(key, workflowStatus(name, env.GITHUB_TOKEN, repo, true, value => {
      modelQuota.set(key,value!==null && /^\d+$/.test(value) ? Number(value) : null);
    },refresh).then(r=>r.runs));
    return history.get(key);
  };
  const schedules = await auditModelStarts({scheduledMs,now,status:modelStatus});
  if (schedules.length) console.log("weather-model-schedule", JSON.stringify(schedules));
  const mode=recoveryMode(env);
  if (mode) {
    const model = await recoverModels({
      now, scheduledMs, only: mode.only,
      status: modelStatus,
      authorize: (tick,name) => {
        if (Date.now() < tick || Date.now() - tick >= 5*60_000) return "outside_tick_window";
        if (Date.now() < lowQuotaUntil || !(modelQuota.get(MODEL_REPOSITORY+"/"+name)>100)) return "recovery_quota_unavailable";
        return null;
      },
      reserve: (name,slot) => reserveRecoverySlot(env.MODEL_RECOVERY_DB,name,slot),
      dispatch: name => github(env.GITHUB_TOKEN, `${encodeURIComponent(name)}/dispatches`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: "main" })
      }, MODEL_REPOSITORY)
    });
    for (const result of model) {
      if (result.status === "fulfilled") successes.push(result.value);
      else errors.push({workflow:"model-recovery",error:String(result.reason?.message || result.reason)});
    }
  }
  const summary = { at: new Date(now).toISOString(), successes, errors };
  console.log("weather-pipeline-tick", JSON.stringify(summary));
  // A Cloudflare "success" event must not conceal failed GitHub API calls.
  if (errors.length) throw new Error(`${errors.length} GitHub workflow dispatch errors; see weather-pipeline-tick`);
  return summary;
}

async function health(env) {
  if (!env?.GITHUB_TOKEN) return Response.json({
    status: "configuration_missing", githubConfigured: false
  }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const checks = await Promise.allSettled(
    WORKFLOWS.map(name => workflowStatus(name, env.GITHUB_TOKEN))
  );
  const workflows = checks.map((r, i) => {
    const name = WORKFLOWS[i];
    if (r.status === "rejected") return { name, error: String(r.reason?.message || r.reason) };
    const latest = r.value.runs[0];
    const latestSuccessful = r.value.runs.find(run => run.conclusion === "success");
    return {
      name,
      lastStartedAt: latest?.created_at || null,
      lastEvent: latest?.event || null,
      lastStatus: latest?.status || null,
      lastConclusion: latest?.conclusion || null,
      lastSuccessfulAt: latestSuccessful?.created_at || null
    };
  });
  const bad = workflows.some(x => x.error);
  return Response.json({
    status: bad ? "github_error" : "connected",
    githubConfigured: true,
    cron: "*/5 * * * *",
    note: "A successful dispatch is not proof that fresh data was published.",
    workflows
  }, { status: bad ? 502 : 200, headers: { "Cache-Control": "no-store" } });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });
    if (path === "/" || path === "/health") return health(env);
    if (path === "/health/models") {
      const now=Date.now(),products = await modelFreshness(now);
      const available = products.every(x=>x.products.every(p=>p.state==="fresh"));
      return Response.json({status:available?"fresh":"degraded",checkedAt:new Date(now).toISOString(),nativeIfsLong:nativeIfsLongHealth(products,now),
        recoveryEnabled:recoveryMode(env)?.only===null,recoveryLockConfigured:typeof env?.MODEL_RECOVERY_DB?.prepare==="function",products},
        {status:available?200:503,headers:{"Cache-Control":"no-store"}});
    }
    return new Response("Not found", { status: 404 });
  },
  async scheduled(controller, env) {
    const now=Date.now();
    await executeTick(env, now, controller?.scheduledTime ?? now);
  }
};
