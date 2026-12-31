const assert=require('node:assert/strict'),fs=require('fs'),z=require('zlib'),path=require('path'),W=require('../assets/national-warnings.js');
// Actual immutable production warning tile: 30 Dec 23:26:30 UTC, risk-1-0.
const filename=path.join(__dirname,'fixtures','regional-event-risk-1-0.json.gz');
const fallback=path.join(__dirname,'..','fixtures','risk-1-0.json.gz');
const files=[filename,fallback];const actual=files.find(f=>fs.existsSync(f));assert(actual,'original source fixture required');
const bytes=fs.readFileSync(actual);assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),'57d9f8c8f46410cb3758411a9d0affe623da119d761451214af8811da64c1f15');const d=JSON.parse(z.gunzipSync(bytes));assert.equal(d.generated,1798673190);W.decodeRisk(d);const g=d.grid,n=g.nx*g.ny,t=d.generated,[start,end]=W.upcomingPacketBounds(d,t);
const center=2426,coords=[g.west+center%g.nx*g.step,g.south+Math.floor(center/g.nx)*g.step];assert(Math.abs(coords[0]-7.94)<1e-6&&Math.abs(coords[1]-47.74)<1e-6);
const risk=W.timedGrid(d.periods,'wind',n,t,'risk',start,end),up=W.timedGrid(d.periods,'wind',n,t,'upcoming',start,end);assert.equal(risk.hazard[center],1);assert.equal(up.hazard[center],0);assert([center-1,center+1,center-g.nx,center+g.nx].every(i=>up.hazard[i]===1));
const e=W.localViewEvidence(d.periods,['wind'],center,'upcoming',t,start,end);assert.deepEqual(e.visible,[]);assert.deepEqual(e.risks,['wind']);assert.match(W.emptyLocalWarningText(e,'upcoming'),/Modellrisiko, keine konkrete Warnung/);assert.match(W.emptyLocalWarningText(e,'upcoming'),/Wind \/ Sturm/);assert.doesNotMatch(W.emptyLocalWarningText(e,'upcoming'),/Keine Gefahr angezeigt/);
const adjacent=W.localViewEvidence(d.periods,['wind'],center+1,'upcoming',t,start,end);assert.deepEqual(adjacent.visible,['wind']);assert.match(W.emptyLocalWarningText(adjacent,'upcoming'),/Warnfläche vorhanden.*Einzelheiten derzeit nicht verfügbar/);
// Exhaustive one-tile parity for both adjacent real weather types and all
// views, including same-stage onset, missing and actual inherited slots.
let comparisons=0;for(const kind of ['snow','wind'])for(const stage of ['active','upcoming','risk']){
 const [a,b]=stage==='active'?[t,t+1]:[start,end],m=W.timedGrid(d.periods,kind,n,t,stage,a,b),r=W.timedGrid(d.periods,kind,n,t,'risk',a,b);
 for(let cell=0;cell<n;cell++){const x=W.localViewEvidence(d.periods,[kind],cell,stage,t,a,b);assert.equal(x.visible.length>0,m.hazard[cell]>0,`${kind}/${stage}/${cell} map parity`);assert.equal(x.risks.length>0,r.hazard[cell]>0,`${kind}/${stage}/${cell} risk parity`);comparisons++;}
}
const slot=(start,end,code)=>({start,end,decoded:{wind:Uint8Array.of(code)},warningVersion:3});const args=['wind'],s=1000,finish=1003;
function text(ps,stage='upcoming'){return W.emptyLocalWarningText(W.localViewEvidence(ps,args,0,stage,s,s,finish),stage);}
assert.match(text([]),/Warnstatus.*nicht verfügbar/);
assert.match(text([slot(s,finish,255)]),/Warnstatus.*nicht verfügbar/);
assert.match(text([slot(s,finish,0)]),/Keine WetterNah-Warnung.*Keine amtliche Entwarnung/);
assert.match(text([slot(s,s+1,0),slot(s+2,finish,0)]),/nicht vollständig bewertet/);
assert.match(text([slot(s,s+1,0),slot(s+1,finish,255)]),/nicht vollständig bewertet/);
assert.match(text([slot(s,s+1,1),slot(s+1,finish,255)]),/Modellrisiko.*nicht vollständig bewertet/);
assert.match(text([slot(s,finish,1)],'risk'),/Modellrisiko vorhanden.*Einzelheiten derzeit nicht verfügbar/);
console.log(`local warning status: original risk-only hole at 7.94E 47.74N, four original warning neighbors, ${comparisons} exact tile/map comparisons, missing/zero/partial/risk controls passed`);
