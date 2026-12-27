const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),zlib=require('node:zlib'),crypto=require('node:crypto');
const src=fs.readFileSync(process.env.DOPPLER_APP||'assets/app.js','utf8'),start=src.indexOf('const dopplerVolumeRoot='),end=src.indexOf('function validDopplerTime(',start);assert(start>0&&end>start);
const cycle='2026-01-01T12:00:00Z',base=Date.parse(cycle),snapshot='a'.repeat(40),calls=[],files={};
const sweeps=[5.5,4.5,3.5,2.5,1.5,.5,8,12,17,25].map((elevation,index)=>{
 const start=new Date(base+index*20000+2000).toISOString(),end=new Date(base+index*20000+17000).toISOString();
 const p={schema:1,product:'DWD-VRADH-volume-sweep',site:'ess',cycle,index,start,end,elevation,quantity:'VRADH',unit:'m/s',positiveDirection:'away_from_radar',surfaceWind:false,velocityUnfolding:'not_performed_by_wetternah',beamGeometry:'standard-refraction-4/3-earth',bounds:[7,49,9,51],png:'synthetic-contract'};
 const b=zlib.gzipSync(JSON.stringify(p)),file='ess-20260101T120000Z-'+String(index).padStart(2,'0')+'.json.gz';
 files[file]=b;return {file,sha256:crypto.createHash('sha256').update(b).digest('hex'),bytes:b.length,index,elevation,start,end};
});
const idx={schema:1,product:'DWD-VRADH-volume',sites:[{site:'ess',cycle,lon:8,lat:50,sweeps}]};
let now=base+300000,tamper=false;class MockDate extends Date{static now(){return now}}
const select={value:'auto',replaceChildren(...args){this.options=args}};
const ctx=vm.createContext({Date:MockDate,Math,Number,Array,Set,Map,Promise,Uint8Array,AbortSignal,Response,Blob,DecompressionStream,crypto:crypto.webcrypto,
 mapCenter:[8,50],homeLocationPoint:()=>null,location:null,dopplerChoice:'auto',dopplerSites:[],el:()=>select,
 Option:class{constructor(label,value){this.label=label;this.value=value}},activePage:'map',liveLayer:'doppler',radarRevision:0,scheduleMap:()=>{},prepareLiveImage:()=>{},
 fetch:async url=>{calls.push(url);if(url.includes('publication.json'))return new Response(JSON.stringify({schema:1,product:'DWD-VRADH-volume',snapshot}));
 if(url.endsWith('/index.json'))return new Response(JSON.stringify(idx));const file=url.split('/').pop();assert(url.includes(snapshot));const b=Buffer.from(files[file]);if(tamper)b[20]^=1;return new Response(b)}
});vm.runInContext(src.slice(start,end),ctx);
(async()=>{
 await vm.runInContext('fetchDopplerVolume()',ctx);assert.equal(calls.length,0);
 vm.runInContext("dopplerElevationChoice='25'",ctx);await vm.runInContext('fetchDopplerVolume()',ctx);
 let p=vm.runInContext('currentDopplerVolume()',ctx);assert.equal(p.elevation,25);assert.equal(p.surfaceWind,false);assert.equal(p.time,p.end);assert.equal(calls.length,3);
 vm.runInContext("dopplerElevationChoice='17'",ctx);await vm.runInContext('fetchDopplerVolume()',ctx);assert.equal(vm.runInContext('currentDopplerVolume()',ctx).elevation,17);assert.equal(calls.length,4);
 tamper=true;vm.runInContext("dopplerElevationChoice='12'",ctx);await vm.runInContext('fetchDopplerVolume()',ctx);assert.equal(vm.runInContext('currentDopplerVolume()',ctx),null);
 tamper=false;vm.runInContext("dopplerChoice='ros';syncDopplerSiteOptions();dopplerElevationChoice='25'",ctx);assert.equal(vm.runInContext('dopplerChoice',ctx),'ros');assert.equal(vm.runInContext('currentDopplerVolume()',ctx),null);
 vm.runInContext("dopplerChoice='auto';dopplerElevationChoice='pcp'",ctx);await vm.runInContext('fetchDopplerVolume()',ctx);assert.equal(calls.length,5,'PCP default never fetches volume');
 vm.runInContext("dopplerElevationChoice='25'",ctx);now=base+1800000;assert.equal(vm.runInContext('currentDopplerVolume()',ctx),null);
 console.log('PASS Doppler optional volume: exact selected immutable sweep, SHA and stale reject, no manual site substitution, independent no-data and PCP default');
})().catch(e=>{console.error(e);process.exit(1)});
