'use strict';
// Actual immutable published ICON-D2 point source, before the 09:26 MEZ screenshot.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../assets/app.js'),'utf8'),icons=fs.readFileSync(path.join(__dirname,'../assets/weather-icons.js'),'utf8');
const d=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/freilingen-20261231-native-point.json'),'utf8')),H=3600000,run=Date.parse(d.run),point=d.point;
d.frames=d.fields;
d.val=(h,id)=>{let v=d.fields[h]?.[id];return v===d.missing||!Number.isFinite(v)?NaN:v*(d.scales[id]??.1)};
function frame(h){return {d,hour:h,point,time:run+h*H}}
function frameVal(f,id){if(!f||f.interpolated)return NaN;if(id==='rainrate')return d.val(f.hour,'rainTotal')-d.val(f.hour-1,'rainTotal');return d.val(f.hour,id)}
const localTime=(t,o)=>new Intl.DateTimeFormat('de-DE',{...o,timeZone:'Europe/Berlin'}).format(t),ctx=vm.createContext({frameVal,console,isNightAt:()=>true,radarProfilePhase:()=>1,HOUR_MS:H,localTime,localFormat:v=>String(v)});
const section=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j)};
vm.runInContext(section('function frameHumidity(','const HOUR_MS=')+section('function forecastD2SnowProofWater(','function forecastPrecipText')+section('function representativeWeatherDisplay(','function summaryWeatherIcon(')+section('function summarizeTemperatureHours(','function dominantSectionWeather(')+section('function forecastCalendarExtrema(','function forecastCalendarDays('),ctx);
vm.runInContext(icons,ctx);
const rows=(lo,hi)=>Array.from({length:hi-lo},(_,i)=>{const f=frame(lo+i+1),before=frame(lo+i);return {frame:f,before,hours:1,amount:frameVal(f,'rainrate'),start:before.time,end:f.time}});
const period=(lo,hi)=>({start:frame(lo).time,end:frame(hi).time,nativeIntervals:rows(lo,hi),rain:rows(lo,hi).reduce((n,r)=>n+r.amount,0)});
const parts=[17,23,29,35].map(h=>period(h,h+6)),day={start:parts[0].start,end:parts.at(-1).end,periods:parts,rain:parts.reduce((n,p)=>n+p.rain,0)};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
close(day.rain,20.4);parts.forEach((p,i)=>close(p.rain,[.9,.2,13.9,5.4][i]));
const evening=ctx.forecastIcon(parts[3].nativeIntervals,parts[3].rain,6,100,true),display=ctx.representativeWeatherDisplay(evening);
assert.equal(display.condition,'Regen und Schnee');assert.equal(display.icon,'12_regen_2');close(evening.phaseWater.rain,2.5);close(evening.phaseWater.snow,1.1);close(evening.phaseWater.unknown,1.8);
const unknown=ctx.frameWeather(frame(22));assert.equal(unknown.phaseUnavailable,true);close(frameVal(frame(22),'rainrate'),.1);
const glyph=ctx.WeatherIcons.render(unknown.icon,unknown.condition,'',1,0,unknown);assert.match(glyph,/wx-precip-neutral/);assert.doesNotMatch(glyph,/wx-drop|wx-flake|wx-bolt/);assert.equal(ctx.WeatherIcons.assetKeys.length,56);
const coverage=ctx.forecastSnowCoverage(day);close(coverage.known,8.32007288557214);assert.deepEqual(JSON.parse(JSON.stringify(coverage.gaps)),[{start:Date.parse('2027-01-01T21:00:00Z'),end:Date.parse('2027-01-01T23:00:00Z')}]);assert.equal(ctx.snowfallRangeText(day),'5–10 cm · Teilmenge');assert.match(JSON.stringify(ctx.snowfallCoverageDetail(day)),/22:00.*00:00/);
const st=day.start,temps=Array.from({length:24},(_,i)=>({end:st+(i+1)*H,temperature:d.val(18+i,'temp2')}));const extrema=ctx.forecastCalendarExtrema({start:st,end:day.end,duration:24,temperatureHours:temps},{temperatureHours:[{end:st,temperature:d.val(17,'temp2')}]});close(extrema.lo,.2);close(extrema.hi,2.6);assert.equal(extrema.lowIncomplete,false);assert.equal(extrema.highIncomplete,false);
console.log('PASS actual Freilingen Dec31 06Z point: amount, unresolved trace neutral, recovered partial phase, snow gap, calendar min/max');
