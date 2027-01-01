'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const a=fs.readFileSync(require('node:path').join(__dirname,'../assets/app.js'),'utf8');
const sn=(p,q)=>{const i=a.indexOf(p),j=a.indexOf(q,i+1);assert(i>=0&&j>i);return a.slice(i,j);};
const src=sn("const liveAnalysisCache=","const liveContextOrigins=")+sn("function usableRucGust(","// A regional model")+sn("async function fetchLiveAnalysis(","function usableRucGust(")+sn("function liveSample(id","// A missing dewpoint");
const run=Date.parse('2026-12-20T22:00:00Z'), now=run+3900000, point=[13.405,52.518], center=[13.408,52.52],key='berlin';
// Actual co-timed Berlin RUC point records: legacy zero at 8.0 km/h wind,
// and the verified Mobile previous-hour maximum of 17.8 km/h.
const old={run,generated:run+2300000,center,values:{gust:0,wind:8,temp2:4.3},gust:{intervalMinutes:0}};
const mobile={run,generated:run+1200000,center,values:{gust:17.8,wind:8,temp2:4.3},gust:{intervalMinutes:60}};
async function replay(left,right,mobileSample=mobile){
 const c=vm.createContext({point,now,liveAge:5400000,lastAnalysisAge:21600000,
 Date:{now:()=>now,parse:Date.parse},pointKey:()=>key,liveTileKey:()=> '13_52',fetchLocalHeight(){},
 liveInitialState:()=>null,liveAreaAnalysisFallback:()=>null,validLiveValue:(_,n)=>Number.isFinite(n)&&n>=0,
 location:{},homeLocationPoint:()=>point,refreshLiveHero(){},localStorage:{setItem(){}},liveAnalysisStore:'test',
 localTime:()=> '23:00',liveContextOrigins:new WeakMap(),mobileLiveAnalysisRoot:'mobile',liveAnalysisRoot:'old',
 validateLiveAnalysis:m=>m,decodeLiveTile:(_,sample)=>sample,
 pointRead:async (root,path)=>{await new Promise(r=>setTimeout(r,root==='old'?left:right));const q=root==='old'?old:mobileSample;
  return path==='index.json'?{run:new Date(q.run).toISOString(),generated:new Date(q.generated).toISOString(),fields:['gust'],tiles:['13_52']}:q;}});
 vm.runInContext(src,c);
 await vm.runInContext('fetchLiveAnalysis(point,true)',c);
 assert.equal(vm.runInContext("liveAnalysisCache.get('berlin').generated",c),old.generated);
 return vm.runInContext("liveSample('gust',null,point,now)",c);
}
(async()=>{for(const t of [[1,9],[9,1]]){const g=await replay(...t);assert.equal(g.value,17.8);assert.equal(g.kind,'interval');assert.equal(g.time,run);}
 for(const c of [{...mobile,center:[14,52.52]},{...mobile,run:run-3600000},{...mobile,values:{gust:0,wind:8},gust:{intervalMinutes:0}}]){
  const g=await replay(1,9,c);assert.equal(g.kind,'missing');}
 console.log('PASS: native Berlin gust, both arrival orders; unrelated cells and hours suppressed');
})().catch(err=>{console.error(err);process.exit(1);});

// Long-range AIFS lacks a gust maximum. Four actual packed IFS cells
// (31 Dec 12 UTC, 0.1 degree original raster, 7.8/7.9E, 50.6/50.7N).
// The backend metadata is snapshot-bound; the reduced fixture is explicitly
// only a deterministic UI replay, not an observed gust or skill score.
const longSource=sn('const supplementaryGustCache=','function periodRainDetailAmount(');
const H=3600000, nowLong=Date.parse('2027-01-01T00:36:00Z'),
runLong='2026-12-31T12:00:00+00:00',gen='2026-12-31T21:55:40.167385+00:00',
start=Date.parse('2027-01-12T23:00:00Z'),end=start+24*H,
loc=[7.84,50.56], rows={294:[90,83,85,83],300:[189,121,198,177],306:[324,274,351,346],312:[437,386,437,435],318:[405,394,396,414],324:[412,430,389,421]};
const manifest={schema:2,model:'IFS',run:runLong,generated:gen,
grid:{west:7.8,south:50.6,step:.1,nx:2,ny:2,scale:.1,missing:-32768},scales:{gust:.1},
hours:Object.keys(rows).map(Number),frames:Object.fromEntries(Object.keys(rows).map(h=>[h,['gust']])),
gustIntervalProof:{schema:1,product:'ifs-native-10m-maximum-v1',run:runLong,generated:gen,intervals:Object.fromEntries(Object.keys(rows).map(h=>[h,[+h-6,+h]]))}};
const frame=(h,override={})=>{const b=Buffer.alloc(8);rows[h].forEach((v,i)=>b.writeInt16LE(v,2*i));return {schema:2,run:runLong,generated:gen,hour:h,field:'gust',values:b.toString('base64'),...override};};
const day={start,end,model:'AIFS',gust:NaN,periods:Array.from({length:4},(_,i)=>({start:start+6*i*H,end:start+6*(i+1)*H,model:'AIFS',gust:NaN}))};
function longReplay(m=manifest,badFrame=null){
 let reads=0,refreshes=0,point=loc;
 const ctx=vm.createContext({HOUR_MS:H,modelAgeLimit:()=>36,pointKey:p=>p?.join(','),
 availableGustSummary:p=>({value:p.gust,unverified:false}),localFormat:(v,d)=>v.toFixed(d),
 Date:{now:()=>nowLong,parse:Date.parse},atob,activePage:'weather',location:{},
 homeLocationPoint:()=>point,refreshPointUI:()=>refreshes++,
 nativeMapRead:async(file,path,compressed,version)=>{assert.equal(file,'ifs-de');reads++;
 if(path==='index.json')return m;assert.equal(version,gen);const h=+path.match(/^([0-9]+)-gust.json.gz$/)[1];return frame(h,h===306&&badFrame?badFrame:{});}});
 vm.runInContext(longSource,ctx);
 return {ctx,reads:()=>reads,refreshes:()=>refreshes,setPoint:p=>{point=p}};
}
async function settle(c){for(let i=0;i<30&&vm.runInContext('supplementaryGustPending.size',c);i++)await new Promise(r=>setImmediate(r));assert.equal(vm.runInContext('supplementaryGustPending.size',c),0);}
(async()=>{
 const p=longReplay(),c=p.ctx;
 const w=c.gustProofWindows(manifest,start,end,nowLong);
 assert.equal(w.length,5);
 assert.equal(w[0].h,300);assert.equal(w[4].h,324);
 const wRows=w.map(x=>({...x,value:rows[x.h][0]*.1}));
 const bounds=c.gustIntervalBounds(wRows,start,end);
 assert.equal(bounds.lower,43.7);assert.equal(bounds.upper,43.7);assert.equal(bounds.exact,true);
 const partial=c.gustIntervalBounds(wRows.filter(x=>x.start<start+6*H&&x.end>start),start,start+6*H);
 assert.equal(partial.lower,null);assert.equal(partial.upper,32.4);assert.equal(partial.exact,false);
 assert.equal(c.gustProofWindows(manifest,start,end,Date.parse(runLong)+37*H),null);
 assert.equal(c.gustProofWindows(manifest,start,end,start+1),null);
 const broken=[{...manifest,sourceProduct:'ifs-fallback-de'}, {...manifest,grid:{...manifest.grid,step:.25}}, {...manifest,gustIntervalProof:null},
 {...manifest,gustIntervalProof:{...manifest.gustIntervalProof,run:'2026-12-31T00:00:00Z'}},
 {...manifest,gustIntervalProof:{...manifest.gustIntervalProof,intervals:{...manifest.gustIntervalProof.intervals,306:[301,306]}}},
 {...manifest,frames:{...manifest.frames,306:'gust'}}];
 for(const m of broken)assert.equal(c.gustProofWindows(m,start,end,nowLong),null);
 assert.equal(c.gustIntervalBounds(wRows.slice(1),start,end),null);
 c.requestSupplementaryGust(day,[NaN,50.56],nowLong);assert.equal(p.reads(),0);
 c.requestSupplementaryGust(day,loc,nowLong);await settle(c);
 assert.equal(p.reads(),6);assert.equal(p.refreshes(),1);
 assert.equal(c.gustSummaryText(day,0,loc,nowLong),'44 km/h · IFS-Prognose');
 assert.equal(c.gustSummaryText(day.periods[0],0,loc,nowLong),'bis 33 km/h im IFS-Modellfenster · genaue Zeit unklar');
 assert.equal(c.gustSummaryText({...day,gust:20},0,loc,nowLong),'20 km/h');
 assert.equal(c.gustSummaryText(day,0,[8,50],nowLong),'—');
 assert.equal(c.gustSummaryText(day,0,loc,nowLong+120000),'—');
 c.requestSupplementaryGust(day,loc,nowLong);assert.equal(p.reads(),6);
 for(const bad of [{generated:'unrelated'}, {field:'wind'}, {values:'AA=='}]){
  const q=longReplay(manifest,bad);q.ctx.requestSupplementaryGust(day,loc,nowLong);await settle(q.ctx);
  assert.equal(q.ctx.gustSummaryText(day,0,loc,nowLong),'—');assert.equal(q.refreshes(),0);
 }
 const moved=longReplay();moved.ctx.requestSupplementaryGust(day,loc,nowLong);moved.setPoint([8,50]);await settle(moved.ctx);
 assert.equal(moved.ctx.gustSummaryText(day,0,loc,nowLong),'—');assert.equal(moved.reads(),1);
 console.log('PASS: IFS long-range original-window bounds, source identity, missing data, native gust priority, location race and request cache');
})().catch(err=>{console.error(err);process.exit(1)});
