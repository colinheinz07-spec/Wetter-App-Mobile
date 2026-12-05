import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {runInNewContext} from 'node:vm';
import rules from '../assets/national-warnings.js';
// Exact DWD RY observation crops (pre-change source hashes kept in fixtures).
const observations=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/a18-radar-single-echo.json.gz',import.meta.url))));
for(const {id,point,latest,oldLevel} of observations){
 const {packet}=latest; assert.match(latest.parentPacketSha256,/^[a-f0-9]{64}$/);
 const stamp=Date.parse(packet.time),[lon,lat]=point,pix=rules.cellsForPoint(packet.grid,point);
 const rate=Buffer.from(packet.amount,'base64').readInt16LE(pix*2)*.12;
 assert.deepEqual(rules.radarHazards(rate,null),[{kind:'precip',level:oldLevel}]);
 assert.deepEqual(rules.mapRadarHazards(rate,null),[]);
 const elements=new Map(),handlers=new Map();
 const el=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',classList:{contains:()=>false},querySelector:el,querySelectorAll:()=>[],addEventListener(e,fn){handlers.set(id+':'+e,fn)},setAttribute(k,v){this[k]=v},getBoundingClientRect:()=>({width:390,height:420,left:0,top:0}),style:{setProperty(){}}});return elements.get(id)};
 class Clock extends Date{static now(){return stamp+120000}}
 const ctx={document:{getElementById:el,documentElement:{dataset:{theme:'dark'}}},setTimeout,clearTimeout,setInterval(){},Date:Clock,AbortController,atob,TextDecoder,console,WEATHER_APP_CONTEXT:{
  radarSources:()=>[{source:'DWD RADOLAN',grid:packet.grid,time:stamp,amount:packet.amount,rateFactor:12,priority:0}],
  getLocation:()=>({lon,lat})
 },async fetch(){throw Error('No network is used in this replay');}};
 for(const name of ['basemap.js','geography.js','national-warnings.js'])runInNewContext(readFileSync(new URL('../assets/'+name,import.meta.url),'utf8'),ctx);
 handlers.get('#nw-my-location:click')();
 assert.match(el('#nw-detail').innerHTML,/Radarsignal nicht bestätigt.*mm\/h Wasseräquivalent.*Keine Entwarnung/);
 assert.doesNotMatch(el('#nw-detail').innerHTML,/Aktueller Radar-Gefahrenhinweis/);
 assert.doesNotMatch(el('#nw-type-tiles').innerHTML,/data-nw-kind="precip"/);
 assert.doesNotMatch(el('#nw-canvas').innerHTML,/data-warning-kind="precip"/);
 console.log(id+' old L'+oldLevel+'; only an unconfirmed rate in detail, no own radar warning');
}
for(const phase of [2,3,4,5,6,7,9,10])for(const rate of [.01,14.99,15,29.99,30,59.99,60])assert.deepEqual(rules.mapRadarHazards(rate,phase),rules.radarHazards(rate,phase));
console.log('PASS: identical detected ice/rain/snow/mixed precipitation/hail classes and levels; all three real unknown-phase single scans downgraded in UI.');
