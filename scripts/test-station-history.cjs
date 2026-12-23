const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),zlib=require('node:zlib'),{createHash,webcrypto}=require('node:crypto'),path=require('node:path');
let now=1798030800000,head='a'.repeat(40),delayResolve=null,hold=false,missing=false;const records=[];const packets=new Map(),indexByRef=new Map();const stamp=Math.floor(now/1000)-3600;
function make(ref,generation,rows){const tiles={};for(const [key,rs] of Object.entries(rows)){const gz=zlib.gzipSync(Buffer.from(JSON.stringify({schema:1,product:'DWD-SYNOP-station-history-tile',tile:key,rows:rs})));const sha=createHash('sha256').update(gz).digest('hex'),file=`station-${key}-${sha}.json.gz`;packets.set(`${ref}/${file}`,gz);tiles[key]={file,sha256:sha,count:rs.length,bytes:gz.length};}indexByRef.set(ref,{schema:1,product:'DWD-SYNOP-station-history-index',generated:generation,sourcePacketGenerated:generation,valid:stamp,tiles});}
const row=(id,lon,lat,v)=>({id,name:id,lon,lat,height:100,time:stamp,values:{temp2:v,visibility:800,snowDepth:0}});
const a='a'.repeat(40),b='b'.repeat(40),c='c'.repeat(40);
make(a,Math.floor(now/1000)-1000,{'7-50':[row('west',7.99,50.99,4)]});make(b,Math.floor(now/1000)-100,{'7-50':[row('west',7.99,50.99,5)],'13-52':[row('east',13.4,52.5,-2)]});
make(c,Math.floor(now/1000)+600,{'7-50':[row('west',7.99,50.99,6)],'13-52':[row('east',13.4,52.5,-2)]});
const bad=indexByRef.get(c).tiles['7-50'];const corrupt=Buffer.from(packets.get(c+'/'+bad.file));corrupt[0]^=1;packets.set(c+'/'+bad.file,corrupt);
class FakeDate extends Date{static now(){return now;}}
const C={console,Date:FakeDate,fetch:async(url)=>{const u=new URL(url),[repo,ref,file]=u.pathname.split('/').slice(-3);records.push([ref,file]);if(missing)return new Response('',{status:404});if(file==='publication.json')return new Response(JSON.stringify({schema:1,snapshot:head,generated:indexByRef.get(head).generated}));if(file==='index.json'&&indexByRef.has(ref))return new Response(JSON.stringify(indexByRef.get(ref)));if(hold&&ref===a&&file.endsWith('.gz'))await new Promise(r=>delayResolve=r);const data=packets.get(`${ref}/${file}`);return data?new Response(data):new Response('',{status:404});},Response,Blob,DecompressionStream,AbortSignal,TextDecoder,Uint8Array,crypto:webcrypto,atob,btoa,setTimeout,clearTimeout};vm.createContext(C);
let src=fs.readFileSync(path.join(__dirname,'../assets/observations.js'),'utf8');src=src.replace('const api={refresh,','const api={stationTiles,stationManifest,stationTilePacket,refreshStationArchive,stationHistoryRows,readStationArchive,refresh,');vm.runInContext(src,C);const api=C.WeatherObservation;
const wait=async(pred)=>{for(let i=0;i<200;i++){if(pred())return;await new Promise(r=>setTimeout(r,5));}throw Error('timeout');};
const later=()=>new Promise(r=>setTimeout(r,70));
(async()=>{
 const west=[7.99,50.99],east=[13.4,52.5];
 const temp=p=>api.localTemperatureSeries(p,100,stamp*1000,stamp*1000)[0]?.temperature;
 assert.equal(api.stationTiles(west).length,4);assert.ok(api.stationTiles(west).includes('8-51'));
 hold=true;api.refreshPointHistory(west,()=>api.refreshPointHistory(west,()=>{}));await wait(()=>delayResolve);
 head=b;now+=5*60000;api.refreshPointHistory(west,()=>{});await wait(()=>records.some(x=>x[0]===b&&x[1]==='index.json'));
 hold=false;delayResolve();await wait(()=>temp(west)===5);
 assert.equal(api.localHistoricalSurface(west,100,stamp*1000,stamp*1000)[0].values.visibility,800);
 api.refreshPointHistory(east,()=>{});await wait(()=>temp(east)===-2);
 assert.equal(temp(west),5);assert.equal(api.localTemperatureSeries(east,100,stamp*1000+1,now).length,0);
 assert.ok(records.some(x=>x[0]===a&&x[1].endsWith('.gz')));assert.ok(records.some(x=>x[0]===b&&x[1].endsWith('.gz')));assert.ok(!records.some(x=>x[0]==='mobile-station-history'&&x[1].endsWith('.gz')));
 const stationRequests=()=>records.filter(([r])=>r==='mobile-station-history'||[a,b,c].includes(r)).length;const prior=stationRequests();api.refreshStationArchive(west,()=>{});await later();assert.equal(stationRequests(),prior);
 head=c;now+=5*60000;api.refreshStationArchive(west,()=>{});await wait(()=>records.some(x=>x[0]===c&&x[1].endsWith('.gz')));await later();assert.equal(temp(west),5);
 const last=stationRequests();api.refreshStationArchive(west,()=>{});await later();assert.equal(stationRequests(),last,'failed tile not reloaded within five minutes');
 missing=true;now+=5*60000;await api.readStationArchive();assert.equal(temp(west),5);assert.equal(temp(east),-2);
 console.log('PASS pin/race/location switch/no synthetic timestamp/hash reject/throttle/outage preservation');
})().catch(e=>{console.error(e);process.exit(1)});
