'use strict';
// Synthetic fixtures exercise actual runtime functions, not live connectivity.
function testRadarDestination(source, decode){
 const cut=(a,b)=>{const x=source.indexOf(a),y=source.indexOf(b,x);if(x<0||y<=x)throw Error('Missing '+a);return source.slice(x,y);};
 let count=0;const eq=(a,b,name)=>{if(!Object.is(a,b))throw Error(name+': expected '+b+', got '+a);count++;};
 new Function(source);
 const defs=cut('function phaseCodeFromModel(','const radarTypeNames=')+
 cut('function radarProfilePhase(','const radarTransportCache=')+
 cut('function transportedRadarPhase(','function observationOnlyRadar(')+
 cut('function radarAdvectedIndex(','let radarMotionState=')+
 cut('function radarPackedSelection(','function rememberRadarRaster(')+
 cut('const RADAR_SOURCE_TOLERANCE_MS=','function radarPacketPhase(')+
 cut('function radarSourceCell(','function pointRadarAt(')+
 cut('function ownRadarPixel(','function drawOwnRadarSymbols(')+
 cut('const ownRadarColors=','function ownRadarMatch(')+
 cut('const forecastAttempts=','function timelineRadar(');
 const now=Date.now(),base=now-300000,valid=base+600000;
 const g={west:8,south:50,step:1,nx:2,ny:2,scale:.01,missing:-32768};
 const warm={orog:400,z950:52,t950:-.5,z925:75,t925:3,z900:100,t900:3,z850:150,t850:2};
 const cells=[{...warm,temp2:3,ww:61,rh2:95},{...warm,temp2:-2,ww:61,rh2:95},{...warm,temp2:-3,ww:71,rh2:95},{temp2:-2,ww:61,rh2:95}];
 const values=Object.fromEntries([...new Set(cells.flatMap(Object.keys))].map(k=>[k,Int16Array.from(cells,c=>Number.isFinite(c[k])?Math.round(c[k]*100):-32768)]));
 values.ww=Int16Array.from(cells,c=>c.ww);
 // Terrain uses a metre scale; avoid overflow in the Int16 fixture.
 values.orog=Int16Array.from(cells,c=>c.orog??-32768);
 const model={d:{nativeMap:true,grid:g,scales:{orog:1}},fieldValues:values,cells:new Uint8Array(4),key:'test-model'};
 const mock={frames:new Map(),pending:new Map(),requested:[],motion:null,anchor:base,baseFrame:{time:base,grid:g,amount:'ZABkAGQAZAA=',classes:'AwMDAw==',phaseTime:base,key:'scan',source:'DWD RY'},model};
 const api=new Function('atob','mock','clock','RealDate',
 `const Date=class extends RealDate {static now(){return clock;}};
 const nowcastMapFrames=mock.frames,nowcastFramePending=mock.pending;
 const fetchNowcastMapFrame=d=>mock.requested.push(d.getTime());
 const radarPhaseModels=()=>[mock.model];
 const satelliteTimelineAnchor=mock.anchor,satelliteRadarBasis=()=>mock.baseFrame;
 const radarMotionForBasis=()=>mock.motion,radarMotionState={key:'motion'};
 const packedCell=(s,n)=>{const b=atob(s);return (b.charCodeAt(2*n)|b.charCodeAt(2*n+1)<<8)<<16>>16};
 `+defs+'\nreturn {radarProfilePhase,radarModelPhase,ownRadarPixel,radarWorkerPaint,ownRadarColors,destinationRadarFrame,observedRadarForecast};')(decode,mock,now,Date);
 const get=data=>id=>data[id]??NaN;
 eq(api.radarProfilePhase(get({...warm,temp2:-2}),1),5,'warm nose');
 eq(api.radarProfilePhase(get({...warm,temp2:2}),3),3,'warm surface');
 eq(api.radarProfilePhase(get({...warm,temp2:-2,orog:NaN}),1),1,'missing terrain');
 eq(api.radarProfilePhase(get({...warm,temp2:-2,t925:-3,t900:-2,t850:-1}),1),1,'no warm layer');
 eq(api.radarProfilePhase(get({...warm,temp2:-2,orog:1000}),1),1,'below-ground levels excluded');
 const points=[[8,50],[9,50],[8,51],[9,51]];
 [3,5,7,1].forEach((code,i)=>eq(api.radarModelPhase([model],...points[i]),code,'destination phase '+i));
 const rv={time:valid,forecast:true,grid:g,amount:'ZABkAGQAZAA=',key:'fc/'+base+'/10',source:'RV'};
 mock.frames.set(valid,rv);
 const originalClasses=mock.baseFrame.classes;mock.baseFrame.classes=null;
 const fc=api.observedRadarForecast(valid);mock.baseFrame.classes=originalClasses;
 eq(fc.source.startsWith('DWD RV'),true,'fresh RV preferred');
 eq(fc.classes,null,'observed phase not transported');
 eq(fc.time,valid,'exact valid time');
 points.forEach((p,i)=>{const v=api.ownRadarPixel(fc,p);eq(v.code,[3,5,7,1][i],'point phase '+i);eq(Math.round(v.rate*100),1200,'RV rate unchanged '+i);});
 const rgba=new Uint8Array(api.radarWorkerPaint(fc,'radar',api.ownRadarColors,300000));
 points.forEach((p,i)=>{const ix=((1-Math.floor(i/2))*2+i%2)*4,hex=api.ownRadarColors[[3,5,7,1][i]][3],rgb=parseInt(hex.slice(1),16);eq(rgba[ix],rgb>>16,'worker red '+i);eq(rgba[ix+1],rgb>>8&255,'worker green '+i);eq(rgba[ix+2],rgb&255,'worker blue '+i);});
 const missing={...fc,amount:'AAAAAGQAAIA='};
 eq(api.ownRadarPixel(missing,points[0]).rate,0,'dry stays dry');
 eq(api.ownRadarPixel(missing,points[0]).code,0,'dry phase');
 eq(api.ownRadarPixel(missing,points[3]),null,'missing stays missing');
 const observed=api.ownRadarPixel(mock.baseFrame,points[1]);eq(observed.code,3,'measured Hymec class retained');eq(observed.estimated,false,'observed class not forecast');
 mock.frames.set(valid,{...rv,key:'fc/'+(now-30*60000)+'/35'});
 eq(api.observedRadarForecast(valid).forecast,undefined,'stale RV rejected');
 mock.frames.set(valid,{...rv,key:'fc/'+(now+60000)+'/5'});
 eq(api.observedRadarForecast(valid).forecast,undefined,'future initialization rejected');
 mock.frames.set(valid,{...rv,time:valid+300000});
 eq(api.observedRadarForecast(valid).forecast,undefined,'wrong valid time rejected');
 eq(mock.requested.length,1,'failed requests throttled');
 // A directly observed freezing-rain area must not suddenly become snow
 // when RV takes over five minutes later, despite a colder model.
 mock.baseFrame.classes='BQUFBQ==';
 const anchored=api.destinationRadarFrame({...rv,time:base+300000});
 points.forEach((p,i)=>eq(api.ownRadarPixel(anchored,p).code,5,'five-minute observation continuity '+i));
 const a=new Uint8Array(api.radarWorkerPaint(anchored,'radar',api.ownRadarColors,300000));
 const orange=parseInt(api.ownRadarColors[5][3].slice(1),16);
 eq(a[0],orange>>16,'anchored worker color');
 eq(a[1],orange>>8&255,'anchored worker color green');
 eq(api.ownRadarPixel({...anchored,amount:'AAAAAGQAAIA='},points[0]).code,0,'anchor never creates precipitation');
 eq(api.ownRadarPixel({...anchored,amount:'AAAAAGQAAIA='},points[3]),null,'anchor never fills nodata');
 eq(api.ownRadarPixel(api.destinationRadarFrame({...rv,time:base+25*60000}),points[2]).code,5,'same hourly model is not evidence of change');
 eq(api.ownRadarPixel(api.destinationRadarFrame({...rv,time:base+40*60000}),points[2]).code,1,'unresolved disagreement becomes uncertain');
 mock.model.time=base+20*60000;
 eq(api.ownRadarPixel(api.destinationRadarFrame({...rv,time:base+25*60000}),points[2]).code,7,'later model phase can change');
 eq(api.ownRadarPixel(api.destinationRadarFrame({...rv,time:base+50*60000}),points[2]).code,7,'anchor expires');

 return count;
}
if(typeof module!=='undefined'&&require.main===module){
 const fs=require('node:fs');console.log('PASS: '+testRadarDestination(fs.readFileSync('assets/app.js','utf8'),atob)+' radar destination regression assertions');
}
if(typeof module!=='undefined')module.exports=testRadarDestination;
