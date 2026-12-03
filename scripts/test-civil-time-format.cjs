const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=readFileSync('assets/app.js','utf8');
const read=(a,b)=>{const i=app.indexOf(a), j=app.indexOf(b,i);assert.ok(i>=0&&j>i);return app.slice(i,j)};
const context=vm.createContext({});
const date=vm.runInContext(read('const dateFormats=','// Sunrise and sunset')+read('const HOUR_MS=', 'const frameAt=')+read('const timeText=', 'const forecastTimeText=')+'\n({timeText,localTime,localDay,dailyBoundaries,localBoundary})',context);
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
 for(const h of hours.concat([1,2,3]))assert.equal(date.localBoundary(t,d,h),legacyBoundary(t,d,h));
}
for(const [s,n] of [['2026-03-29T04:30:00Z',23],['2026-10-25T04:30:00Z',25],['2026-12-03T04:30:00Z',24]]){
 const bounds=date.dailyBoundaries(Date.parse(s),0);
 assert.equal((bounds.at(-1)-bounds[0])/3600000,n);
}
console.log('PASS: identical civil boundaries and visible dates, including Berlin DST 23/25-hour days, year transition and missing timestamp');
