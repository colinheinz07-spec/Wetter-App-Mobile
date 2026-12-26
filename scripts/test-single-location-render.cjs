const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=readFileSync('assets/app.js','utf8');
const read=(a,b)=>{const i=app.indexOf(a), j=app.indexOf(b,i);assert.ok(i>=0&&j>i);return app.slice(i,j)};
const context=vm.createContext({
 calls:[],location:{name:'Berlin'},activePage:'settings',selectedHour:2,openDay:1,openPeriod:2,
 weatherRealEnabled:true, demoObservationAdapter:{sample:()=>({temp:7})},countryName:()=> 'Deutschland',
 clamp:n=>n, window:{scrollTo(){}}, document:{querySelectorAll:()=>[]}
});
const run=code=>vm.runInContext(code,context);
run(read('const europeanZones=','const localTime=')+read('function setPage(', '\n')+read('function selectWeatherPlace(', 'function cancelPlaceLookup')+`
const stopPlay=()=>calls.push('stop');const renderQuickPlaces=()=>calls.push('quick');const renderPreferenceControls=()=>calls.push('prefs');
const renderWeather=()=>calls.push('render:'+location.name);const closeDialog=()=>calls.push('close');const rememberWeatherPlace=(l,g)=>calls.push('remember:'+l.name+':'+g);
`);
for(const [weatherRealEnabled,name,fromGps] of [[true,'Hamburg',false],[false,'Berlin',true]]){
 run(`weatherRealEnabled=${weatherRealEnabled};calls.length=0;selectWeatherPlace({name:'${name}',lon:10,lat:53,countryCode:'DE'},{fromGps:${fromGps}})`);
 assert.equal(run('activePage'),'weather');
 assert.deepEqual(Array.from(run('calls')),[`remember:${name}:${fromGps}`,'close','quick','prefs','stop',`render:${name}`]);
 assert.equal(run('selectedHour'),0);assert.equal(run('openDay'),-1);assert.equal(run('openPeriod'),-1);
}
console.log('PASS: location selection renders once in real and demo modes, preserving GPS flag and reset state');
