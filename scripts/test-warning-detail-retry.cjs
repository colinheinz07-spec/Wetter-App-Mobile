const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
const f=process.argv[2]||path.join(__dirname,'national-warnings.js'),w=require(path.resolve(f)),src=fs.readFileSync(f,'utf8');
const s=src.slice(src.indexOf('let localDetail=null'),src.indexOf('const stormNumber='));
let t=1000,requests=[],d={generated:900,snapshot:'a'.repeat(40),overview:true,tileSize:64,grid:{nx:1,ny:1,west:10,south:47,step:.02},periods:[{start:0,end:10800,decoded:{snow:Uint8Array.of(1)},metricVersion:2}]};
const ctx={...w,now:()=>t,point:[10,47],stage:'risk',filter:'snow',displayRisk:()=>d,stageBounds:()=>[t,t+86400],longRiskWindow:()=>false,inGermany:()=>true,MOBILE_ROOT:'',fetchData:(ref,file)=>new Promise((resolve,reject)=>requests.push({ref,file,resolve,reject})),page:{classList:{contains:()=>true}},render(){},decodeRisk(){},heightQualifier:()=>''};
vm.createContext(ctx);vm.runInContext(s+';globalThis.selectedModels=selectedModels;globalThis.state=()=>({localDetail,localDetailError,localDetailTask})',ctx);
(async()=>{
 assert.equal(ctx.selectedModels(t)[0].overviewOnly,true);assert.equal(requests.length,1);assert.equal(requests[0].ref,'a'.repeat(40));
 requests[0].resolve({schema:1,generated:901,mode:'risk',grid:d.grid,periods:d.periods});await new Promise(setImmediate);
 assert.equal(ctx.state().localDetailError,true);assert.equal(ctx.selectedModels(t)[0].overviewOnly,true);assert.equal(requests.length,1);
 t+=16;assert.equal(ctx.selectedModels(t)[0].overviewOnly,true);assert.equal(requests.length,2);assert.equal(requests[1].ref,'a'.repeat(40));
 requests[1].resolve({schema:1,generated:900,mode:'risk',grid:d.grid,periods:d.periods});await new Promise(setImmediate);
 assert.ok(ctx.state().localDetail);assert.equal(ctx.selectedModels(t)[0].overviewOnly,undefined);
 assert.equal(w.cellMaskPath(Uint8Array.of(0,1,1,1),2,2,1),'M1 0h1v1h-1ZM0 1h2v1h-2Z');
 console.log('PASS matching-generation retry, uncertainty-preserving overview, cooldown/no duplicate, exact model cells');
})().catch(e=>{console.error(e);process.exitCode=1;});
