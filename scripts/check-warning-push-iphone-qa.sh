#!/usr/bin/env bash
# No Cloudflare login, real credentials, API requests or deployment.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
push="$PWD/cloudflare/push"
config="$(mktemp "$push/wrangler.iphone-check.XXXXXX.json")"
trap 'rm -rf "$tmp"; rm -f "$config"' EXIT
node scripts/prepare-iphone-qa-assets.mjs "$tmp/www"
node - "$config" "$tmp/www" <<'JS'
const fs=require('node:fs');
const a=JSON.parse(fs.readFileSync('cloudflare/push/wrangler.iphone-qa.example.jsonc'));
a.assets.directory=process.argv[3];
a.vars.APP_ORIGIN='https://wetter-warning-qa-iphone.local-test.workers.dev';a.vars.APP_URL=a.vars.APP_ORIGIN+'/';
a.d1_databases[0].database_id='00000000-0000-4000-8000-000000000001';a.ratelimits[0].namespace_id='10091';
fs.writeFileSync(process.argv[2],JSON.stringify(a));
JS
mkdir -p "$tmp/xdg"
(
 cd "$push"
 # Use a blank config home: the dry run has no existing account access.
 XDG_CONFIG_HOME="$tmp/xdg" WRANGLER_SEND_METRICS=false ./node_modules/.bin/wrangler deploy --dry-run --config "$config" --outdir "$tmp/bundle"
)
node scripts/test-warning-push-iphone-qa.mjs "$tmp/bundle/worker.iphone-qa.js"
