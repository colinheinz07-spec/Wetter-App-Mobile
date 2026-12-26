const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=readFileSync('assets/app.js','utf8');
const read=(a,b)=>{const i=app.indexOf(a), j=app.indexOf(b,i);assert.ok(i>=0&&j>i);return app.slice(i,j)};
const context=vm.createContext({});
const date=vm.runInContext(read('const dateFormats=','const realPoint=')+read('const HOUR_MS=', 'const frameAt=')+read('const timeText=', 'const forecastTimeText=')+'\n({timeText,localTime,localDay,dailyBoundaries,localBoundary,placeTimeZone,placeCountryCode,localSolarTimes})',context);
const locale='de-DE',timeZone='Europe/Berlin';
const legacyDay=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone});
// Reference implementation from the pre-change baseline.
const zone=new Intl.DateTimeFormat('en-GB',{timeZone,timeZoneName:'longOffset'});
function legacyBoundary(t,offset,hour){
 const [y,m,d]=legacyDay(t).split('-').map(Number),nominal=Date.UTC(y,m-1,d+offset,hour);
 let actual=nominal;
 for(let i=0;i<3;i++){
  const value=zone.formatToParts(actual).find(p=>p.type==='timeZoneName').value,match=/GMT([+-])(\d\d):(\d\d)/.exec(value);
  actual=nominal-(match?(match[1]==='-'?-1:1)*(+match[2]*60 + +match[3])*60000:0);
 }
 return actual;
}
const options=[{}, {day:'2-digit',month:'2-digit'}, {weekday:'long'}, {weekday:'short',hour:'2-digit',minute:'2-digit'},
 {hour:'2-digit',minute:'2-digit',hourCycle:'h23'},{hour:'2-digit',hourCycle:'h23'}, {hour:'2-digit',minute:'2-digit'},
 {day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}];
const times=['2024-01-17T06:00:00Z','2026-03-29T00:55:00Z','2026-03-29T01:05:00Z','2026-10-25T01:00:00Z','2026-10-25T02:05:00Z','2026-12-03T23:10:00Z','2026-12-31T23:30:00Z'].map(t=>Date.parse(t));
for(const t of [...times,NaN]) {
 assert.equal(date.localDay(t),legacyDay(t));
 const d=new Date(t);
 assert.equal(date.timeText(d),d.toLocaleDateString(locale,{day:'2-digit',month:'2-digit',timeZone:'UTC'})+' · '+d.toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit',timeZone:'UTC'})+' UTC');
 for(const opts of options)assert.equal(date.localTime(t,opts),new Date(t).toLocaleString(locale,{timeZone,...opts}));
}
for(const t of times)for(let d=-1;d<=16;d++){
 const hours=[0,6,12,18,24];
 assert.deepEqual(Array.from(date.dailyBoundaries(t,d)),hours.map(h=>legacyBoundary(t,d,h)));
 for(const h of hours.concat([1,2,3])){const day=date.localDay(date.localBoundary(t,d,0));const expected=h===2&&day==='2026-10-25'?Date.parse('2026-10-25T00:00:00Z'):h===2&&day==='2026-03-29'?Date.parse('2026-03-29T01:00:00Z'):legacyBoundary(t,d,h);assert.equal(date.localBoundary(t,d,h),expected);}
}
for(const [s,n] of [['2026-03-29T04:30:00Z',23],['2026-10-25T04:30:00Z',25],['2026-12-03T04:30:00Z',24]]){
 const bounds=date.dailyBoundaries(Date.parse(s),0);
 assert.equal((bounds.at(-1)-bounds[0])/3600000,n);
}
console.log('PASS: identical civil boundaries and visible dates, including Berlin DST 23/25-hour days, year transition and missing timestamp');

 // Regression tests for selected-place and explicit-zone calendar boundaries.
const T=Date.parse,stamp=T('2026-12-26T23:30:00Z');
context.location={countryCode:'GB'};assert.equal(date.localDay(stamp),'2026-12-26');
context.location={countryCode:'DE'};assert.equal(date.localDay(stamp),'2026-12-27');
context.location={countryCode:'FI'};assert.equal(date.localDay(stamp),'2026-12-27');
context.location={countryCode:'IS'};assert.equal(date.localDay(stamp),'2026-12-26');
assert.equal(date.placeTimeZone({countryCode:'DE'}),'Europe/Berlin');
assert.equal(date.placeTimeZone({country:'Deutschland'}),'Europe/Berlin');
assert.equal(date.placeTimeZone({countryCode:'DE',timeZone:'invalid-zone'}),'Europe/Berlin');
assert.equal(date.placeTimeZone({countryCode:'DE',timeZone:'Europe/Berlin'}),'Europe/Berlin');
assert.equal(date.placeTimeZone({countryCode:''}),'UTC');
for(const [zone,t,hours] of [
 ['Europe/Berlin','2026-03-29T12:00Z',23],['Europe/London','2026-10-25T12:00Z',25],
 ['America/New_York','2026-03-08T12:00Z',23],['America/Sao_Paulo','2026-12-26T12:00Z',24],
 ['Africa/Nairobi','2026-12-26T12:00Z',24],['Asia/Kathmandu','2026-12-26T12:00Z',24],
 ['Pacific/Kiritimati','2026-12-26T12:00Z',24],['Pacific/Honolulu','2026-12-26T12:00Z',24],
 ['Australia/Lord_Howe','2026-10-04T12:00Z',23.5]]){
 const bounds=date.dailyBoundaries(T(t),0,zone);assert.equal((bounds.at(-1)-bounds[0])/3600000,hours,zone);
 assert.deepEqual(Array.from(bounds,b=>date.localTime(b,{hour:'2-digit',minute:'2-digit'},zone)),['00:00','06:00','12:00','18:00','00:00']);
 for(const h of [9,21])assert.equal(date.localTime(date.localBoundary(T(t),0,h,zone),{hour:'2-digit',minute:'2-digit'},zone),String(h).padStart(2,'0')+':00');
}
assert.equal(date.localDay(T('2026-12-26T12:00Z'),'Pacific/Kiritimati'),'2026-12-27');
assert.equal(date.localDay(T('2026-12-26T12:00Z'),'Pacific/Honolulu'),'2026-12-26');
for(const [point,zone,month,hours] of [[[18.96,69.65],'Europe/Oslo','12',0],[[18.96,69.65],'Europe/Oslo','06',24],[[0,-90],'UTC','12',24],[[0,-90],'UTC','06',0]]){
 const sol=date.localSolarTimes(point,T('2026-'+month+'-26T12:00Z'),zone);
 assert.equal(sol.hours,hours);assert.equal(sol.rise,null);assert.equal(sol.set,null);assert.equal(sol.polar,hours?'day':'night');
}
for(const [point,zone,day] of [[[-149,-17],'Pacific/Tahiti','2026-12-26'],[[173,-41],'Pacific/Auckland','2026-12-27'],[[13.4,52.5],'Europe/Berlin','2026-12-26']]){
 const sol=date.localSolarTimes(point,T('2026-12-26T12:00Z'),zone);
 assert.equal(date.localDay(sol.rise,zone),day);assert.equal(date.localDay(sol.set,zone),day);
}
console.log('PASS selected-place switching, global civil-time utility, date line, polar night and midnight sun');

 // Run the actual selection and preference serialization entry points against
 // representative places; stub only browser UI and coordinate lookup.
const initialGerman={name:'Berlin',region:'Berlin',lon:13.4,lat:52.5};
const freilingen={name:'Freilingen',region:'Rheinland-Pfalz',countryCode:'DE',lon:7.84,lat:50.56};
const london={name:'London',region:'England',countryCode:'GB',lon:-.13,lat:51.5};
Object.assign(context,{locations:[initialGerman],location:initialGerman,homeLocationPoint:p=>[p.lon,p.lat],supportedPlace:(lon,lat)=>Number.isFinite(lon)&&Number.isFinite(lat),placeId:(name,lon,lat)=>name+'@'+lon+','+lat,countryName:cc=>({DE:'Deutschland',GB:'Vereinigtes Königreich'}[cc]||''),demoObservationAdapter:{sample:()=>({temp:7})},clamp:x=>x,rememberWeatherPlace:()=>{},closeDialog:()=>{},renderQuickPlaces:()=>{},renderPreferenceControls:()=>{},setPage:()=>{},weatherRealEnabled:true});
const preference=vm.runInContext(read('function selectWeatherPlace(','function cancelPlaceLookup(')+read('const preferenceKey=','let preferences=')+'\n({selectWeatherPlace,storedPlace,loadPreferences})',context);
assert.equal(date.placeTimeZone(initialGerman),'Europe/Berlin');
preference.selectWeatherPlace(london);assert.equal(date.localDay(stamp),'2026-12-26');
preference.selectWeatherPlace(freilingen);assert.equal(date.localDay(stamp),'2026-12-27');
const serialized=[initialGerman,freilingen,london,{...london,timeZone:'Europe/London'}].map(preference.storedPlace);
context.localStorage={getItem:()=>JSON.stringify({favorites:serialized,last:serialized[1]})};
const restored=preference.loadPreferences();
assert.equal(restored.last.countryCode,'DE');assert.equal(date.placeTimeZone(restored.last),'Europe/Berlin');
for(const [i,zone] of [[0,'Europe/Berlin'],[1,'Europe/Berlin'],[2,'Europe/London']]){preference.selectWeatherPlace(restored.favorites[i]);assert.equal(date.placeTimeZone(context.location),zone);}
assert.equal(serialized[3].timeZone,'Europe/London');
console.log('PASS German default and favorite restore, London switching, explicit IANA timezone serialization');
