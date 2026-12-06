const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync('assets/app.js','utf8');
new vm.Script(s);
const a1=s.indexOf("const profileLevels="),b1=s.indexOf("function currentSource(",a1);
const globals={frameVal:(f,id)=>f?.data?.[id]??NaN,pointProfile:null,forecastPriority:['GFS'],pointRuns:()=>[],quickRuns:()=>[],locationRuns:()=>[],currentGridFrame:()=>globals.other,modelAgeLimit:()=>24,HOUR_MS:3600000,pointKey:p=>p.join('/'),frameHumidity:f=>f.data.rh2};
const source=vm.createContext(globals);
vm.runInContext(s.slice(a1,b1),source);
const levels=(f,p)=>source.profileLevelUsable(k=>f[k],p),at=(f,id)=>source.localProfileValue({data:f},id);
// Source: Wetter-App D2 2026-12-05 18Z, b1da11fd5b1cd52a36e226b6537c2b03260202ee.
// Altenstadt: point-14-3.json.gz, SHA256 dba43fc91305eb9023729bd9feaab4c443626b98e7792f6273048fdd0ad19524.
const d2={orog:726,ps:946.8,temp2:-3.6,dew:-3.6,t1000:-.8,t975:-2.2,z975:49.4,t950:-3.5,z950:70,rh975:100,u975:-1.2,v975:-.1};
assert.equal(at(d2,'temp2'),-3.6); assert.ok(Number.isNaN(at(d2,'t975')));assert.ok(Number.isNaN(at(d2,'u975')));assert.ok(Number.isNaN(at(d2,'z975')));
// Idar-Oberstein: point-7-7.json.gz SHA256 5cd5d295c7769c4c31767e565f42e04c3016d20d1550000938f5f2a162432fa8.
const idar={orog:314,ps:997.2,temp2:.4,dew:-.4,z1000:29.1,t1000:.6,t975:-.8,rh975:97.4,z975:49.4,u975:-3,v975:-2}; 
assert.ok(Number.isNaN(at(idar,'t1000')));assert.equal(at(idar,'t975'),-.8);assert.equal(at(idar,'z975'),49.4);assert.equal(at(idar,'u975'),-3);
assert.ok(!levels({...idar,orog:600},975));assert.ok(!levels({...idar,ps:NaN},975));assert.ok(!levels({...idar,orog:NaN},975));assert.ok(!levels({...idar,z975:NaN},975));
const synth={orog:1600,ps:860,temp2:4,dew:3,wind:0,winddir:0,u10:0,v10:0,t850:99,rh850:100,z850:149,t700:0,rh700:90,z700:300,t500:-20,rh500:90,z500:560,thetae:999,tt:999,lapse:999};
assert.ok(Number.isNaN(at(synth,'thetae')));assert.ok(Number.isNaN(at(synth,'tt')));const diag=source.calculateExpertProfile(k=>synth[k]);
assert.ok(Number.isNaN(diag.thetae));assert.ok(Number.isNaN(diag.lapse));assert.equal(diag.lapse7,20/2.6);assert.ok(Number.isFinite(diag.lcl));
globals.other={time:1,data:{...idar,ps:NaN,t1000:9,orog:0,z1000:50}};assert.ok(Number.isNaN(source.currentParameterAt('t1000',[7,49],2,{time:1,data: idar}).value));
globals.other={time:1,data:{...idar,ps:1010,t1000:9,orog:0,z1000:50}};assert.equal(source.currentParameterAt('t1000',[7,49],2,{time:1,data: idar}).value,9);
assert.equal(at({wind100:22},'wind100'),22);
console.log('PASS profile: pinned columns + pressure/height absence, same-frame fallback, derived profiles and 100 m wind unchanged');

// Dec 5 18Z same point-index and exact point-7-7 payload above. Two
// different cells and valid times, manually evaluated against native values.
const contrast=f=> source.nearGroundTemperatureContrast(k=>f[k]??NaN);
const warming={temp2:-1.3,orog:443,ps:982.1,z975:50,t975:-.9,z950:70.8,t950:1,z1000:29.8,t1000:0};
const cooling={temp2:-.7,orog:278,ps:1002.6,z1000:29.9,t1000:-.6,z975:50.1,t975:-2};
assert.ok(Math.abs(contrast(warming)-1.70625)<1e-10);
assert.ok(Math.abs(contrast(cooling)+1.14059405940594)<1e-10);
assert.ok(Number.isNaN(contrast(d2)));
assert.ok(Number.isNaN(contrast({...warming,z975:NaN})));
assert.ok(Number.isNaN(contrast({...warming,t950:NaN})));
assert.ok(Number.isNaN(contrast({...warming,z950:92})));
assert.ok(Number.isNaN(contrast({...warming,z950:49})));
assert.equal(contrast({...warming,t1000:99}),contrast(warming));
assert.ok(Number.isNaN(at({...warming,nearGroundContrast:42},'nearGroundContrast')));
console.log('PASS profile: real shallow warming, cooling, terrain mask, missing/large/non-monotone level gaps');
