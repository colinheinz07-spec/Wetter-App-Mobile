const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const src=fs.readFileSync('assets/app.js','utf8');
const read=(a,b)=>{const i=src.indexOf(a), j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j)};
const node={querySelector:()=>action},action={},calls=[];
const context=vm.createContext({el:()=>node,warningDisplayName:w=>w.type,warningColor:()=>'#fff',
 liveEscape:s=>s,localTime:()=>'Folgetag',setPage:p=>calls.push(p),HOUR_MS:3600000});
vm.runInContext(read('function renderHomeRiskOutlook','function renderLocalWarnings')+
 read('function shortRangeFogForecast','function applyCurrentHour'),context);
const H=3600000,t=Date.parse('2026-12-03T08:06:00Z'),midnight=Date.parse('2026-12-03T00:00:00Z');
const days=Array.from({length:3},(_,i)=>({start:midnight+i*24*H,end:midnight+(i+1)*24*H}));
const risk=(type,level,start,end,state='risk')=>({type,level,start:t+start*H,end:t+end*H,state});
context.renderHomeRiskOutlook(days,[risk('Wind',3,4,36),risk('Wind',5,4,35),risk('Nebel',1,1,24,'forecast'),risk('Nebel',1,1,12),risk('Schnee',2,48,60),risk('Glätte',6,1,14),risk('Starkregen',2,-4,-1)],t);
assert.equal((node.innerHTML.match(/class="home-risk-day"/g)||[]).length,3);
assert.equal((node.innerHTML.match(/>L5</g)||[]).length,2);
assert.doesNotMatch(node.innerHTML,/>L3<|Schnee|Glätte|Starkregen/);
assert.match(node.innerHTML,/Warnprognose/);assert.match(node.innerHTML,/Potenzial/);assert.match(node.innerHTML,/Nur teilweise abgedeckt/);
assert.match(node.innerHTML,/Keine Entwarnung/);action.onclick();assert.deepEqual(calls,['warnings']);
const fixture=JSON.parse(fs.readFileSync('scripts/fixtures/observed-fog-replay-20261203.json','utf8'));
const records=(function find(o){if(!o||typeof o!=='object')return null;if(Array.isArray(o)&&o.some(r=>r?.id==='10548'))return o;for(const x of Object.values(o)){const r=find(x);if(r)return r}return null})(fixture);
const row=records.find(r=>r.id==='10548'&&r.time*1000===Date.parse('2026-12-03T08:00:00Z'));assert.ok(row);
const clear={icon:'01_klar'}, saturated={temp2:-.1,dew:-.35,rh2:98,wind:25}, at={end:t+H,rain:0}, actual={now:t,weather:{fogObserved:true,fogTime:row.time*1000}};
assert.equal(context.shortRangeFogForecast(at,actual,saturated,clear).condition,'Gefrierender Nebel möglich');
const possible={now:t,weather:{fogRisk:true,fogTime:row.time*1000}};
assert.equal(context.shortRangeFogForecast(at,possible,saturated,clear).condition,'Nebel weiter möglich');
for(const [hour,weather,conditions] of [[at,possible,{...saturated,rh2:72}],[{...at,rain:NaN},possible,saturated],[{...at,rain:.2},possible,saturated],[{...at,end:t+3*H},possible,saturated],[at,{now:t+H,weather:possible.weather},saturated]])assert.equal(context.shortRangeFogForecast(hour,weather,conditions,clear),clear);
console.log('PASS: location risk levels, timing, gaps and fog remains possible only with supporting short-range conditions');

// Real station transitions: use only reports through the analysis cutoff.
// Clear sky is an adversarial forecast stub, not a meteorological feed.
const observations=fs.readFileSync('assets/observations.js','utf8');
const replay=require('./fixtures/fog-continuity-station-replay.json');
const simulate=(past,site,asof)=>{
 const c=vm.createContext({packet:{rows:past}});
 return vm.runInContext(observations.replace('const api={refresh,','surface=packet;const api={refresh,')+
  '\nWeatherObservation.fogAt('+JSON.stringify([site.lon,site.lat])+','+site.height+','+asof+')',c);
};
for(const [kind,[before,site,later]] of Object.entries(replay.cases)){
 const asof=site.time*1000+6*60000, start=site.time*1000+H, end=start+H;
 const state=simulate([before,site],site,asof);
 assert.equal(state.state,'observed');
 assert.equal(state.liftTrend,kind==='lifting',site.name);
 const nowcast={now:asof,weather:{fogObserved:true,fogTime:state.time,fogLiftTrend:state.liftTrend}};
 const row={start,end,rain:0},dryModel={temp2:5,dew:0,rh2:70};
 const got=context.shortRangeFogForecast(row,nowcast,dryModel,clear);
 assert.equal(later.values.visibility<=1000,kind!=='lifting','held-back observation: '+site.name);
 assert.equal(got.fogPersistence===true,kind!=='lifting',site.name);
 assert.equal(context.shortRangeFogForecast({...row,rain:.2},nowcast,dryModel,clear),clear,'does not hide precipitation');
 assert.equal(context.shortRangeFogForecast({...row,start:start+H,end:end+H},nowcast,dryModel,clear),clear,'no indefinite persistence');
 assert.equal(context.shortRangeFogForecast(row,{...nowcast,now:asof+31*60000},dryModel,clear),clear,'old observations do not anchor forecast');
}
console.log('PASS: independent hour-ahead station replay, stable fog at List/Arkona and visibility recovery at Arkona');

// The third calendar day can show evidenced snowfall after 48 elapsed hours.
const e=midnight+2*24*H+16*H;
context.renderHomeRiskOutlook(days,[
 {type:'Schneefall',state:'risk',snowEvidence:true,level:2,start:e,end:e+H},
 {type:'Sturm / Orkan',state:'risk',level:2,start:e,end:e+H},
 {type:'Schneefall ohne Nachweis',state:'risk',level:2,start:e,end:e+H}
],t);
assert.match(node.innerHTML,/Schneefall/);
assert.doesNotMatch(node.innerHTML,/Sturm \/ Orkan|Schneefall ohne Nachweis/);
console.log('PASS: third day surfaces evidenced snowfall under a separate hazard-specific horizon');

// Verified published packet c29dd143... at Freilingen: distinct L1 glätte
// model risk intervals 15–17 and 23–04 local time. No change in meteorology.
const windows=require('./fixtures/home-risk-windows-20270101.json');
const dt=(s)=>Date.parse(s),start=dt('2026-12-31T23:00:00Z');
const cal=Array.from({length:3},(_,i)=>({start:start+i*24*H,end:start+(i+1)*24*H}));
context.localRiskContextOnly=()=>false;
context.warningTime=(a,b)=>new Date(a).toISOString()+' – '+new Date(b).toISOString();
const real=windows.events;assert.equal(real.length,2);
assert(real[0].end<real[1].start);assert.equal(real[1].end-real[1].start,5*H);
const before=JSON.stringify(real);
const ws=[];ws.events=real;
context.renderHomeRiskOutlook(cal,ws,windows.now);
let daysHTML=node.innerHTML.split('<li class="home-risk-day">').slice(1);
assert.equal((daysHTML[0].match(/Glättepotenzial/g)||[]).length,2);
assert.equal((daysHTML[1].match(/Glättepotenzial/g)||[]).length,1);
for(const e of real)assert(daysHTML[0].includes(context.warningTime(e.start,e.end)));
assert(daysHTML[1].includes(context.warningTime(real[1].start,real[1].end)),'preserve whole cross-midnight event');
assert.equal((daysHTML[0].match(/Ereignis /g)||[]).length,2);
assert.equal(JSON.stringify(real),before,'no changes to original event object and phases');
const mixed={...real[0],phases:[{...real[0].phases[0],end:real[0].start+H,state:'forecast'},{...real[0].phases[0],start:real[0].start+H,state:'risk'}]};
const mixedWs=[];mixedWs.events=[mixed,real[1]];
context.renderHomeRiskOutlook(cal,mixedWs,windows.now);
assert.match(node.innerHTML,/Warnprognose und Risiko · Ereignis/);
assert.match(node.innerHTML,/Potenzial · Ereignis/);
assert.equal((node.innerHTML.match(/class="home-risk-day"/g)||[]).length,3);
console.log('PASS actual geographically matched separate risk windows, unchanged phases, mixed status, cross-midnight label');
