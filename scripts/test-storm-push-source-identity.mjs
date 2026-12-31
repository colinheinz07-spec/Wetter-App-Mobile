import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {stormEvents,selectEvents,planNotifications} from '../cloudflare/push/decisions.mjs';

// Real independent DWD KONRAD3D 2026-12-31 16:05 UTC publication,
// fixture is the immutable published product, not an observed ground gust.
const bytes=readFileSync(new URL('./fixtures/konrad-20261231/konrad-1605.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'e5a490259ef179549efc59964448467079c17cbd228b8d91ceecbcf0f80bc85b');
const data=JSON.parse(bytes),t=data.generated;
assert.equal(data.observed,Date.parse('2026-12-31T16:05:00Z')/1000);
assert.equal(data.cells.length,3);
assert.deepEqual(data.cells.map(c=>[c.lightning,c.hailFlag,c.rainFlag,c.gustFlag]),[[2,1,0,0],[2,0,0,1],[4,0,0,1]]);
for(const c of data.cells)assert.deepEqual(stormEvents(data,c.point,t),[],'Actual L1 flags do not warrant a Push');
const mcd=JSON.parse(readFileSync(new URL('./fixtures/konrad-20261231/mcd-1605.json',import.meta.url)));
const {default:warningRules}=await import('../assets/national-warnings.js');
assert.equal(mcd.snapshot.observed,data.observed);
assert.equal(mcd.snapshot.objects.length,1);
for(const c of data.cells)assert.deepEqual(warningRules.linkedMcdObjects(mcd,data,c,t+60),[],'Observed MCD is a distinct source object, not linked by time');
const place=e=>({...e,placeId:'qa'});
// SYNTHETIC MECHANICAL CONTROL: these high flag values and quantities are
// deliberately altered; this is NOT a historical confirmed violent storm.
const c={...data.cells[0],hailFlag:2,rainFlag:2,gustFlag:2,rainMm:28,gustKmh:85};
const synthetic={...data,cells:[c]};
const events=stormEvents(synthetic,c.point,t).map(place);
assert.equal(events.length,1,'One source cell must yield one combined storm');
const [parent]=events;
assert.equal(parent.kind,'storm');
assert.equal(parent.level,2);
assert.equal(parent.start,data.observed);
assert.equal(parent.end,Math.max(t+300,t+600));
assert.equal(parent.radarSourceCellId,c.id);
assert.equal(parent.radarSourceObserved,data.observed);
assert.deepEqual(parent.linkedStormComponents.map(e=>e.kind),['stormrain','rain','hail','stormwind','wind']);
assert(parent.linkedStormComponents.every(e=>e.level===2&&e.start===parent.start&&e.end===parent.end));
assert.match(parent.details,/Blitzgefahr.*28 l\/m².*85 km\/h.*Hagelsignal/);
const send=planNotifications([],events,t,2);
assert.equal(send.send.length,1);
assert.equal(planNotifications(send.next,events,t+300,2).send.length,0);
const stronger={...synthetic,cells:[{...c,gustFlag:3}]};
const next=stormEvents(stronger,c.point,t+300).map(place);
assert.equal(next[0].level,3); assert.equal(planNotifications(send.next,next,t+300,2).send.length,1);
assert.deepEqual(stormEvents(synthetic,[0,0],t),[]);
const stale={...synthetic,generated:t+1201};
assert.deepEqual(stormEvents(stale,c.point,t+1201),[]);
const noLightning={...synthetic,cells:[{...c,lightning:0}]};
assert(!stormEvents(noLightning,c.point,t).some(e=>e.kind==='storm'));
const separate={kind:'wind',level:2,start:parent.start,end:parent.end,source:'Regionale Modellwarnung',placeId:'qa',validatedFuture:true};
assert.equal(selectEvents([...events,separate],t).length,2,'Independent warning is never suppressed merely for overlap');
console.log('PASS actual 3 L1 cells/no Push; synthetic same-cell storm components grouped, exact eligibility and escalation retained, separate model warning preserved.');
