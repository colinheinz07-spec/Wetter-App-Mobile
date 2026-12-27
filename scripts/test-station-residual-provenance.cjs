'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),zlib=require('node:zlib');
const source=fs.readFileSync('assets/app.js','utf8'),ob=require('../assets/observations.js'),H=3600000;
const now=1798389368*1000,t=1798387200;
const brocken={id:'10453',name:'Brocken',lon:10.61828,lat:51.79861,height:1134.7,time:t,values:{wind:54,winddir:250,gust:68.76},windSensorHeightsM:{wind:27,winddir:27,gust:27,gustHourly:27},gustEvidence:{durationMinutes:10,hourlyKmh:68.76}};
const ordinary={id:'10282',name:'Feldberg/Mecklenburg',lon:13.41749,lat:53.31762,height:115.3,time:t,values:{temp2:5.2,wind:16.56,winddir:250,gust:23.4},windSensorHeightsM:{wind:10,winddir:10,gust:10,gustHourly:10},gustEvidence:{durationMinutes:10,hourlyKmh:29.16}};
const sohland={id:'6129',name:'Sohland/Spree',lon:14.42662,lat:51.05935,height:290.5,time:t+600,values:{temp2:-.3}};
const legacy={...ordinary,id:'legacy-height',name:'Unknown height fixture',lon:12.9,windSensorHeightsM:undefined};
const surface={schema:1,product:'DWD-SYNOP-observations',generated:now/1000,temperatureSensorHeightM:2,rows:[brocken,ordinary,sohland,legacy]};
const oldNow=Date.now,oldFetch=global.fetch;
Date.now=()=>now;global.fetch=async url=>url.includes('surface-observations')?new Response(JSON.stringify(surface)):new Response('',{status:404});
const point=r=>[r.lon,r.lat],near=r=>[r.lon+.005,r.lat];
const frameVal=(f,id)=>f?.values?.[id]??NaN;
const box=vm.createContext({Math,Number,HOUR_MS:H,Set,frameVal,frameHumidity:f=>frameVal(f,'rh2'),frameAt:(d,p,time)=>({d,point:p,time,values:d.baseline}),isNightAt:()=>false,cloudWeather:()=>({icon:'06_bedeckt',condition:'Bedeckt'})});
vm.runInContext(source.slice(source.indexOf('const localNowcastFields='),source.indexOf('function hourlyField(')),box);
function adjust(samples,forecast={wind:20,gust:35,winddir:220,temp2:6},baseline={wind:18,gust:30,winddir:215,temp2:5}){
 const start=t*1000+H,end=start+H,h={start,end,point:[0,0],frame:{d:{baseline},values:forecast},temperature:forecast.temp2,cloud:100,weather:{icon:'06_bedeckt',condition:'Bedeckt'}};
 return box.applyCurrentHour(h,{start:t*1000,now,live:samples,temperature:samples.temp2,weather:{icon:'06_bedeckt',condition:'Bedeckt'}});
}
(async()=>{try{
 await ob.refresh(null,true);
 const high=ob.current(point(brocken),brocken.height,now),nearHigh=ob.current(near(brocken),brocken.height,now),regular=ob.current(point(ordinary),ordinary.height,now),nearRegular=ob.current(near(ordinary),ordinary.height,now);
 assert.equal(high.wind.value,54);assert.equal(high.wind.sensorHeightM,27);assert.equal(high.wind.kind,'observation');assert.equal(high.gust.value,68.76);assert.equal(high.gust.gustInterval,10);assert.equal(high.wind.sameSite,true);
 assert.equal(nearHigh.wind.value,54);assert.equal(nearHigh.wind.kind,'estimate');assert.equal(nearHigh.wind.provenance,'station-nearby');assert.deepEqual(nearHigh.wind.stationPoint,point(brocken));assert.match(nearHigh.wind.source,/Stationsnahe Schätzung/);
 assert.equal(regular.wind.value,16.56);assert.equal(regular.wind.nominal10m,true);assert.equal(regular.temp2.sensorHeightM,2);
 assert.equal(nearRegular.temp2.value,5.2);assert.equal(nearRegular.temp2.kind,'estimate');assert.equal(nearRegular.temp2.provenance,'station-nearby');assert.equal(nearRegular.wind.nominal10m,true);
 assert.equal(ob.current(point(sohland),sohland.height,now).temp2.value,-.3,'actual station frost stays actual');
 assert.equal(ob.current(near(sohland),sohland.height,now).temp2.kind,'estimate','nearby observation is not measured at user point');
 const unknown=ob.current(point(legacy),legacy.height,now);assert.equal(unknown.wind.sensorHeightM,null);
 for(const input of [high,nearHigh,nearRegular,unknown]){const result=adjust(input);assert.equal(result.forecastValues.wind,20);assert.equal(result.forecastValues.winddir,220);assert.equal(result.forecastValues.gust,35);}
 // Actual ICON-D2 12Z forecast tile 14-11 (SHA256
 // 3fdf414e30650018846b5b291550d5e496908994191974c03a26c85ca74ae715).
 // Original 16Z 10m wind 24.6 km/h, 18Z 29.3 / 73.8 km/h.
 const brockenForecast=adjust(high,{wind:29.3,gust:73.8,winddir:252.5,temp2:-.8},{wind:24.6,gust:60.6,winddir:252.9,temp2:-.9});
 assert.equal(brockenForecast.forecastValues.wind,29.3);assert.equal(brockenForecast.forecastValues.gust,73.8);
 const ordinaryForecast=adjust(regular,{wind:16.4,gust:28.3,winddir:237.3,temp2:3.5},{wind:15.2,gust:25.8,winddir:237.3,temp2:4.1});
 assert.ok(Math.abs(ordinaryForecast.forecastValues.wind-17.62097777777778)<1e-8);assert.equal(ordinaryForecast.forecastValues.gust,28.3);
 const normal=adjust(regular);assert.notEqual(normal.forecastValues.wind,20);assert.notEqual(normal.forecastValues.winddir,220);assert.equal(normal.forecastValues.gust,35,'a qualified mean-wind anomaly does not imply a gust anomaly');
 assert.equal(adjust(nearRegular).forecastValues.temp2,6,'nearby temperature cannot be transported into short-range forecast');
 assert.notEqual(normal.forecastValues.temp2,6,'ordinary explicit 2-m co-located station retains existing correction');
 const grid={west:10.61,south:51.79,step:.02,nx:2,ny:2,scale:.1,missing:-32768};const rows=ob.stationCellMeasurements(grid,point(brocken),'wind',now);assert.equal(rows[0].value,54);assert.equal(rows[0].sensorHeightM,27);
 assert.equal(ob.stationCellMeasurements(grid,[10.65,51.81],'wind',now).length,0);
 console.log('PASS actual Brocken 27m 54 km/h and 10min 68.76 km/h, nearby vs exact, ordinary 10m / 2m, no unproved wind/gust residual, map station evidence unchanged');
 if(process.argv[2]){
  const p=process.argv[2],d=JSON.parse(zlib.gunzipSync(fs.readFileSync(p+'/surface.gz'))),forecast=JSON.parse(fs.readFileSync(p+'/d2-points.json','utf8'));
  for(const [name,r] of Object.entries({Brocken:brocken,'Feldberg/Mecklenburg':ordinary,'Sohland/Spree':sohland})){
   const raw=d.rows.find(x=>x.id===r.id&&x.time===r.time);assert.ok(raw);for(const [k,v] of Object.entries(r.values))assert.equal(raw.values[k],v);
   const tile=forecast[name];if(!tile)continue;
   const baseHour=(r.time-Date.parse(tile.run)/1000)/3600,targetHour=(t+7200-Date.parse(tile.run)/1000)/3600;
   // At the exact hourly observation, no temporal interpolation is needed.
   if(!Number.isInteger(baseHour)||!tile.frames[baseHour]||!tile.frames[targetHour])continue;
   const current=ob.current(point(r),r.height,now),a=adjust(current,tile.frames[targetHour],tile.frames[baseHour]);
   const weight=box.shortRangeWeight(current.wind,now,(t+7200)*1000),oldWind=Math.max(0,tile.frames[targetHour].wind+weight*(current.wind.value-tile.frames[baseHour].wind));
   const oldGust=Math.max(oldWind,tile.frames[targetHour].gust+oldWind-tile.frames[targetHour].wind);
   console.log(name,'run',tile.run,'base',tile.frames[baseHour],'forecast',tile.frames[targetHour],'old correction reconstructed',oldWind,oldGust,'candidate',a.forecastValues.wind,a.forecastValues.gust);
  }
  console.log('PASS original SYNOP records matched compact fixture; actual forecast replay shown above');
 }
}finally{Date.now=oldNow;global.fetch=oldFetch}})().catch(e=>{console.error(e);process.exitCode=1});
