'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),zlib=require('node:zlib');
const src=fs.readFileSync('assets/app.js','utf8'),H=3600000,end=Math.floor(Date.now()/H)*H,requests=[];
// Native 200x200 selected tile; data represent known rain, uncertainty,
// no precipitation and snow, not a meteorological replay fixture.
const N=40000,phase=Buffer.alloc(N,0),wet=Buffer.alloc(N,0),peak=Buffer.alloc(N*2),mean=Buffer.alloc(N*2),n=156*200+184;
for(const [i,c,w,p,m] of [[n,3,12,13,10],[n+1,255,12,11,6],[n+2,7,10,5,3]]){phase[i]=c;wet[i]=w;peak.writeUInt16LE(p,i*2);mean.writeUInt16LE(m,i*2);}
const d={schema:1,product:'historical-radar-phase',start:(end-H)/1000,end:end/1000,grid:{west:6,south:49,step:.01,nx:200,ny:200},phase:phase.toString('base64'),wet:wet.toString('base64'),peak:peak.toString('base64'),mean:mean.toString('base64')};
let active=0,concurrency=0,refresh;
const refreshed=new Promise(r=>refresh=r);
const ctx=vm.createContext({Date,Math,Number,Map,atob,TextDecoder,Uint8Array,Response,Blob,DecompressionStream,AbortSignal,refreshPointUI:()=>refresh(),packedCell:(s,i)=>Buffer.from(s,'base64').readInt16LE(i*2),fetch:async url=>{requests.push(url);assert.ok(url.endsWith('/2-2.json.gz'));active++;concurrency=Math.max(concurrency,active);try{return new Response(zlib.gzipSync(Buffer.from(JSON.stringify(d))))}finally{active--}},isNightAt:()=>false,cloudWeather:()=>({icon:'06_bedeckt',condition:'Bedeckt'}),satelliteFrames:{cachedWithin:()=>[]}});
vm.runInContext(src.slice(src.indexOf('function diagnoseLiquidPhase('),src.indexOf('// Some hourly ICON packets'))+src.slice(src.indexOf('const historicalPhasePackets='),src.indexOf('function localPrecipitationHour(')),ctx);
(async()=>{const weather=lon=>vm.runInContext(`historicalHourWeather([],3,[${lon},50.56],${end-H},${end})`,ctx);assert.equal(weather(7.84).condition,'Niederschlag · Art nicht sicher bestimmbar');await Promise.race([refreshed,new Promise((_,r)=>{const t=setTimeout(()=>r(Error('not refreshed')),2000);t.unref()})]);assert.equal(weather(7.84).condition,'Mäßiger Regen');assert.equal(weather(7.85).condition,'Niederschlag · Art nicht sicher bestimmbar');assert.equal(weather(7.86).condition,'Leichter Schneefall');assert.equal(weather(7.87).condition,'Niederschlag · Art nicht sicher bestimmbar');assert.equal(requests.length,1);assert.equal(concurrency,1);console.log('PASS historical phase: exact hour, known/unknown/snow/dry contradiction, bounded tile reuse');})().catch(e=>{console.error(e);process.exitCode=1;});
