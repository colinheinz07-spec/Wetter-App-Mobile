const fs=require('fs'),zlib=require('zlib'),vm=require('vm');const path=require('node:path'),src=fs.readFileSync(process.argv[2]||path.join(__dirname,'../assets/app.js'),'utf8');const H=3600000,point=[7.84,50.56];
const d2=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/freilingen-20261231-native-point.json')));d2.frames=d2.fields;d2.val=(h,k)=>{const v=d2.fields[h]?.[k];return v===d2.missing||!Number.isFinite(v)?NaN:v*(d2.scales[k]??d2.grid.scale)};const eu=null;
function frame(d,h){return {d,hour:h,point,time:Date.parse(d.run)+h*H}}function frameVal(f,id){if(!f||f.interpolated)return NaN;if(id==='rainrate')return (f.d.val(f.hour,'rainTotal')-f.d.val(f.hour-1,'rainTotal'));return f.d.val(f.hour,id)}
const ctx=vm.createContext({frameVal,console,isNightAt:()=>true,radarProfilePhase:()=>1,HOUR_MS:H,locationRuns:(m,p)=>[d2].filter(d=>d.model===m),forecastPriority:['ICON-D2','ICON-EU'],modelAgeLimit:()=>24,modelProvider:m=>m.startsWith('ICON')?'DWD':m});
const a=src.indexOf('function frameHumidity('),b=src.indexOf('const HOUR_MS=',a);const c=src.indexOf('function forecastD2SnowProofWater('),d=src.indexOf('function forecastPrecipText(',c);vm.runInContext(src.slice(a,b)+src.slice(c,d),ctx);ctx.localFormat=v=>String(v);ctx.localTime=(v,o)=>new Intl.DateTimeFormat('de-DE',{...o,timeZone:'Europe/Berlin'}).format(v);ctx.pointKey=p=>p.join(',');ctx.d2ProofIdentity=p=>!!p&&/^[a-f0-9]{64}$/.test(p.sourceMapManifestSha256);ctx.snowLedgers=new Map();ctx.Date=class extends Date{static now(){return Date.parse('2026-12-31T09:00:00Z')}};d2.pointNative=true;d2.pointLocation=point;d2.grid={...d2.grid,nx:1,ny:1,west:7.84,south:50.56};
const assert=require('node:assert/strict');let pass=0;function check(x){assert.ok(x);pass++;}
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/actual-ledger.json'))),proof=fixture.proof;
const interval=h=>{const f=frame(d2,h);return {frame:f,before:frame(d2,h-1),hours:1,amount:frameVal(f,'rainrate'),start:f.time-H,end:f.time}};
const p=(lo,hi)=>{const intervals=Array.from({length:hi-lo},(_,i)=>interval(lo+i+1)),rain=intervals.reduce((n,r)=>n+r.amount,0);return {start:intervals[0].start,end:intervals.at(-1).end,nativeIntervals:intervals,rain,weather:ctx.forecastIcon(intervals,rain,hi-lo,100,true)};};
check(ctx.forecastD2SnowProofWater(interval(40))===null);check(!Number.isFinite(ctx.newSnowInterval(interval(40),true,true)));
ctx.snowLedgers.set('verified',proof);
for(let r of fixture.expected){const i=interval(r.hour);if(r.hour===27){check(Number.isNaN(ctx.forecastD2SnowProofWater(i)));check(Number.isNaN(ctx.newSnowInterval(i,false,true)));check(ctx.boundedD2SnowPacking(i)===.16);continue;}check(Math.abs(ctx.forecastD2SnowProofWater(i)-r.water)<1e-8);check(Math.abs(ctx.newSnowInterval(i,false,true)-r.snowCM)<1e-8);}
// Warning-specific old call remains unchanged.
check(!Number.isFinite(ctx.newSnowInterval(interval(40),true)));check(ctx.newSnowInterval(interval(40),true,true)===.1);
const periods=[p(17,23),p(23,29),p(29,35),p(35,41)],day={start:periods[0].start,end:periods.at(-1).end,rain:periods.reduce((n,p)=>n+p.rain,0),periods};
check(Math.abs(day.rain-20.4)<1e-8);const dayBounds=ctx.periodNewSnowBounds(day);check(Math.abs(dayBounds[0]-8.2754)<1e-8&&Math.abs(dayBounds[1]-8.4354)<1e-8);check(ctx.snowfallRangeText(day)==='5–10 cm · unsicher');check(ctx.snowfallRangeText(periods.at(-1))==='0.5–1 cm');
for(const bad of [{...proof,sourceGrid:{...proof.sourceGrid,uuid:'bad'}},{...proof,gridPoint:[7.86,50.56]},{...proof,run:'2026-12-31T03:00:00Z'},{...proof,snowLedgerSource:{}},{...proof,hourlySnowCM:[...proof.hourlySnowCM.slice(0,39),100,...proof.hourlySnowCM.slice(40)]}]){ctx.snowLedgers.clear();ctx.snowLedgers.set('bad',bad);check(ctx.forecastD2SnowProofWater(interval(40))===null);}
ctx.snowLedgers.clear();ctx.snowLedgers.set('good',proof);const conflict=JSON.parse(JSON.stringify(proof));conflict.hourlySnowCM[39]*=2;ctx.snowLedgers.set('conflicting',conflict);check(ctx.forecastD2SnowProofWater(interval(40))===null);
ctx.snowLedgers.clear();ctx.snowLedgers.set('verified',proof);
const beforeWW=d2.val,native=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/germany-cell.json')));d2.val=(h,k)=>k==='ww'&&native[h]?native[h].ww:beforeWW(h,k);
const e=p(35,41);const projection=src.slice(src.indexOf('function representativeWeatherDisplay'),src.indexOf('function summaryWeatherIcon'));vm.runInContext(projection,ctx);check(e.weather.temporalPhaseChange===true);check(ctx.representativeWeatherDisplay(e.weather).condition==='Regen und Schnee im Wechsel');check(ctx.snowfallRangeText(e)==='0.5–1 cm');check(ctx.snowfallCoverageDetail(day)[0][1].includes('nicht exakt auflösbar'));
// The actual independent regional warning basis is the full Fr14–19 MEZ concrete event,
// not a rounded six-hour section, and uses the existing warning endpoint-T ratio.
const eventStart=Date.parse('2027-01-01T13:00:00Z'),eventEnd=Date.parse('2027-01-01T18:00:00Z');
vm.runInContext(src.slice(src.indexOf('function exactEventSnowSource('),src.indexOf('function ',src.indexOf('function exactEventSnowSource(')+10)),ctx);
const eventProof={...proof,sourceProduct:'icon-d2-de',hours:Array.from({length:49},(_,i)=>i)};
const event=ctx.exactEventSnowSource(eventProof,point,eventStart,eventEnd,Date.parse('2026-12-31T08:57:54Z'));
check(event&&Math.abs(event.amountCM-7.8956)<1e-8);check(event.start===eventStart&&event.end===eventEnd);
console.log('PASS',pass,'assertions',dayBounds,ctx.periodNewSnowBounds(e),ctx.representativeWeatherDisplay(e.weather));
