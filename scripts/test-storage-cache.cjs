'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function harness(filename) {
  const app = fs.readFileSync(filename, 'utf8');
  function between(start, end) {
    const first = app.indexOf(start), last = app.indexOf(end, first + start.length);
    assert.ok(first !== -1 && last > first, [start, end].join(' -> '));
    return app.slice(first, last);
  }
  let now = Date.UTC(2026, 11, 10), calls = [], failed = false, pending;
  const state = vm.runInNewContext([
    between('const pointModelCache=', '\n'),
    between('const quickCurrentCache=', 'const quickStoreKey='),
    between('async function fetchQuickWeather(', 'const pointReads='),
    between('async function fetchLocationTile(', 'let locationRefreshKey='),
    '({ quick: fetchQuickWeather, full: fetchLocationTile, counts: () => [quickCurrentChecks.size, pointWeatherChecks.size] })'
  ].join('\n'), {
    Date: Object.assign(function (...args) {return new Date(...args)}, {now: () => now, parse: Date.parse}),
    pointKey: p => p,
    pointRead: async (root, file) => {
      calls.push([root,file]);
      if (pending) await pending;
      if (failed) throw new Error('test transport unavailable');
      return {quick:true, run:new Date(now).toISOString(), generated:new Date(now).toISOString(), hours:[0,1]};
    },
    validatePointManifest: m => m,
    pointCell: () => ({key:'test'}),
    pointDataset: () => ({}),
    newerSnapshot: () => true,
    pointRuns: () => [],
    putPointRun: () => false,
    location: 'different place',
    homeLocationPoint: p => p,
  });
  return {
    ...state,
    calls,
    tick: ms => { now += ms },
    fail: value => { failed = value },
    defer: value => { pending = value },
  };
}

async function verify(filename) {
  const h = harness(filename), root = 'example-root/', model = 'ICON-D2';
  assert.equal(await h.quick('A', model, root), true);
  assert.equal(await h.full('A', model, root), true);
  h.tick(59999);
  assert.equal(await h.quick('A', model, root), false);
  assert.equal(await h.full('A', model, root), false);
  h.tick(1);
  assert.equal(await h.quick('A', model, root), true);
  h.tick(59999);
  assert.equal(await h.full('A', model, root), false);
  h.tick(1);
  assert.equal(await h.full('A', model, root), true);

  h.fail(true);
  assert.equal(await h.full('B', model, root), false);
  assert.equal(await h.quick('B', model, root), false);
  h.fail(false);
  h.tick(14999);
  assert.equal(await h.full('B', model, root), false);
  h.tick(1);
  assert.equal(await h.full('B', model, root), true);
  assert.equal(await h.quick('B', model, root), false);

  let finish;
  h.defer(new Promise(resolve => {finish = resolve}));
  const start = h.calls.length, p = h.full('C', model, root);
  h.tick(150000);
  const swept = h.quick('D', model, root), q = h.full('C', model, root);
  assert.equal(h.calls.length - start, 2, 'still coalesces in-flight requests after check expires');
  h.defer(undefined);
  finish();
  assert.deepEqual(await Promise.all([p, swept, q]), [true,true,true]);
  assert.equal(h.calls.length - start, 4, 'one manifest and one tile per started request');

  const sample = harness(filename);
  for (let i=0;i<1000;i++) {
    await sample.quick('place-' + i, model, root);
    await sample.full('place-' + i, model, root);
    sample.tick(5000);
  }
  return { retained: [...sample.counts()], reads: sample.calls.length };
}

(async()=>{
  const candidate = await verify(process.argv[2] || path.join(__dirname, '../assets/app.js'));
  assert.ok(candidate.retained[0]<=18, 'current-only cooldown retention is bounded by recent checks');
  assert.ok(candidate.retained[1]<=30, 'full cooldown retention is bounded by recent checks');
  if (process.argv[3]) {
    const baseline = await verify(process.argv[3]);
    assert.equal(baseline.reads, candidate.reads, 'no additional reads under the same trace');
    console.log(JSON.stringify({baseline,candidate}));
  } else console.log(JSON.stringify({candidate}));
})().catch(err=>{console.error(err);process.exitCode=1});
