'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const text=fs.readFileSync('assets/app.js','utf8');
const body=text.slice(text.indexOf('function temperaturePaintValue('),text.indexOf('function drawTemperatureGridLabels('));
const sample=vm.runInNewContext(body+'\ntemperaturePaintValue');
const use=a=>(x,y)=>a[y][x];
assert.equal(sample(use([[2,3],[2,3]]),2,2,0,0,.25,.25),2.25);
assert.equal(sample(use([[2,3],[2,NaN]]),2,2,0,0,.25,.25),2);
assert.equal(sample(use([[2,3],[2,9]]),2,2,0,0,.25,.25),2);
assert.equal(sample(use([[2,3],[2,3]]),2,2,0,0,-.25,.25),2);
assert.equal(sample(use([[NaN,3],[2,3]]),2,2,0,0,.25,.25),NaN);
assert.equal(sample(use([[0,1],[0,1]]),2,2,0,0,.25,.25),.25);
console.log('PASS: display-only gradient, preserved front, boundary, missing cell and zero');

// Validate the regional producer/reader boundary and its time/coverage gates.
const decodeStart=text.indexOf('function decodedTemperatureArchive(');
const decodeEnd=text.indexOf('function historicalTemperatureField(',decodeStart);
const incaStart=text.indexOf('function decodeIncaTemperature(');
const incaEnd=text.indexOf('function liveIncaTemperature(',incaStart);
const ctxInca=require('node:vm').createContext({atob});
require('node:vm').runInContext(text.slice(decodeStart,decodeEnd)+text.slice(incaStart,incaEnd),ctxInca);
const nx=969,ny=401,run=1797775200,bytes=Buffer.alloc(nx*ny*2);
for(let i=0;i<nx*ny;i++)bytes.writeInt16LE(-32768,i*2);
bytes.writeInt16LE(13,2);
const packet={schema:1,product:'inca-temperature-map',source:'GeoSphere Austria INCA v2',nativeSpacingM:1000,run,generated:run+120,
 grid:{west:8.08,south:45.49,nx,ny,step:.01,scale:.1,missing:-32768},fields:{temp2:bytes.toString('base64')}};
const readInca=(d,now=(run+600)*1000)=>require('node:vm').runInContext('decodeIncaTemperature(d,now)',Object.assign(ctxInca,{d,now}));
const regional=readInca(packet);
assert.ok(Number.isNaN(regional.values[0]));
assert.ok(Math.abs(regional.values[1]-1.3)<1e-6);
assert.equal(regional.time,run*1000);
assert.throws(()=>readInca(packet,(run+5401)*1000),/Ungültige INCA/);
assert.throws(()=>readInca({...packet,nativeSpacingM:500}),/Ungültige INCA/);
assert.throws(()=>readInca({...packet,fields:{temp2:''}}),/Ungültiges Temperaturfeld/);
console.log('PASS: regional INCA reader, original valid time, mask, native 1 km metadata and stale/truncated rejection');
