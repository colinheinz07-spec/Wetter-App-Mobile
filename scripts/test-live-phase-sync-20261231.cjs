const fs=require('fs'),zlib=require('zlib'),vm=require('vm'),assert=require('assert/strict');
const path=require('node:path'),base=path.join(__dirname,'fixtures/freilingen-phase-20261231'),read=n=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(base,n+'.json.gz')))),now=Date.parse('2026-12-31T08:56:00Z'),point=[7.835,50.559],phase45=read('hymec-0845'),phase50=read('hymec-0850'),phase55=read('hymec-0855'),p50={time:Date.parse('2026-12-31T08:50:00Z'),rate:.96};
function load(file,phase,archive){const src=fs.readFileSync(file,'utf8'),ctx=vm.createContext({atob,point,now,p50,phase,archive,pointKey:p=>p.join(','),localTime:t=>new Date(t).toISOString(),satelliteFrames:{atOrBefore:(kind,time,maxAge)=>archive?{value:archive}:null},Math,Date});let a=src.indexOf('let radarPhaseData=null'),b=src.indexOf('async function fetchObservedPhase(',a);vm.runInContext(src.slice(a,b)+'\nradarPhaseData=phase;',ctx);return vm.runInContext('resolveLivePhase(point,p50,now)',ctx);}

let p=load(path.join(__dirname,'../assets/app.js'),null,phase50);assert.equal(p.code,3);assert.match(p.source,/Radararchiv/);assert.equal(p.time,p50.time);
p=load(path.join(__dirname,'../assets/app.js'),null,phase45);assert.equal(p.code,3);assert.equal(p50.time-p.time,300000);
assert.equal(load(path.join(__dirname,'../assets/app.js'),null,phase55),null,'reject archive future capture');
p=load(path.join(__dirname,'../assets/app.js'),phase50,phase45);assert.equal(p.code,3);assert.equal(p.time,p50.time);assert.equal(p.source,undefined,'preserve live phase source');
assert.equal(load(path.join(__dirname,'../assets/app.js'),null,null),null);
// An explicit current phase=1 (not classified) must not be overwritten by
// an earlier known archive just to paint a nicer symbol.
const changed=code=>{const b=Buffer.from(phase50.classes,'base64'),g=phase50.grid,x=Math.round((point[0]-g.west)/g.step),y=Math.round((point[1]-g.south)/g.step);b[y*g.nx+x]=code;return {...phase50,classes:b.toString('base64')}};
assert.equal(load(path.join(__dirname,'../assets/app.js'),changed(1),phase45).code,1);
assert.equal(load(path.join(__dirname,'../assets/app.js'),changed(0),phase45),null);

console.log('PASS real Freilingen 08:45/50/55 originals: actual archive rain recovers missing live observation; future/out-of-sync archive not accepted.');
