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
