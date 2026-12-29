'use strict';
// Inert evidence replay. This script neither modifies the project nor starts jobs.
// Usage: node test-connected-outlook.cjs /path/base-national-warnings.js [/path/watch-1-0.json.gz]
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto'),path=require('node:path');
const baseFile=process.argv[2];if(!baseFile)throw Error('provide exact base national-warnings.js');
const original=fs.readFileSync(baseFile,'utf8'),patch=fs.readFileSync(path.join(__dirname,'connected-outlook.patch'),'utf8');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
assert.equal(sha(original),'50660b505a41ed484befd87e9a53cd4366870f5f732bcd0795094b53afa0a041');
assert.equal(sha(patch),'1aecef5d140133742d706db784ce8b9bef9b48b5fbb24c8dff8544d64f9d9095');
function applyPatch(old,p){
 const a=old.split('\n');if(a.at(-1)==='')a.pop();let out=[],i=0;
 for(const h of p.split('\n@@ ').slice(1)){
  const l=h.split('\n'),m=l.shift().match(/^-(\d+),(\d+) \+(\d+),(\d+) @@$/);assert.ok(m);
  const start=Number(m[1])-1;out.push(...a.slice(i,start));i=start;let oldc=0,newc=0;
  for(const q of l){if(!q)continue;const c=q[0],v=q.slice(1);if(c===' '||c==='-'){assert.equal(a[i++],v,'context mismatch');oldc++;}if(c===' '||c==='+'){out.push(v);newc++;}}
  assert.equal(oldc,Number(m[2]));assert.equal(newc,Number(m[4]));
 }
 out.push(...a.slice(i));return out.join('\n')+'\n';
}
const candidate=applyPatch(original,patch);
assert.equal(sha(candidate),'f0bd263e931bf35ceff8152164edc63ffc53c8b16204fc3434fe3967d70df0b7');
function get(s){const m={exports:{}};new Function('module',s)(m);return m.exports;}
const old=get(original),nw=get(candidate),f=nw.groupOutlookRiskCards,g={west:8.06,south:47,step:.04,nx:64};
const e=(kind,start,end,code,summary='Basis')=>({kind,start,end,code,summary});
const q=[e('snow',0,10800,1,'0–1 cm'),e('snow',10800,21600,12,'7.8 cm/3h'),e('snow',32400,43200,1,'0–1 cm')],a=f(q,g,53);
assert.equal(a.length,2,'gap');
assert.equal(a[0].riskIntervals.length,2,'intervals');
assert.equal(nw.durationrainLevelInWindow(a[0],0,10800,-1),1,'level first');
assert.equal(nw.durationrainLevelInWindow(a[0],10800,21600,-1),2,'level second');
assert.equal(nw.durationrainLevelInWindow(a[0],21600,32400,-1),0,'gap level');
assert.ok(nw.renderOutlookRiskPhases(a[0]).includes('7.8 cm/3h'),'basis');
assert.equal(a[0].outlookId,f([q[0],{...q[1],code:13,end:25000}],g,53)[0].outlookId,'stable');
assert.equal(f([e('frost',0,10,1),e('frost',10,20,11)],g,53).length,2,'frost');
assert.equal(f([e('durationrain',0,10,1),e('durationrain',10,20,11)],g,53).length,2,'durationrain');
assert.equal(f([e('snow',0,10,1),e('ice',10,20,11)],g,53).length,2,'kind');
assert.equal(f([e('snow',0,10,1),e('snow',9,20,11)],g,53).length,2,'overlap');
console.log('PASS 11 synthetic event grouping assertions; exact patch/source SHA256 verified');

// Compact main card: one period-labelled representative quantitative
// summary; all original phase details are behind existing disclosure.
const selectedFirst=nw.outlookRiskSummary(a[0],0,10800,-1),selectedSecond=nw.outlookRiskSummary(a[0],10800,21600,-1);
assert.ok(selectedFirst.summary.includes('0–1 cm')&&!selectedFirst.summary.includes('7.8 cm/3h'));
assert.ok(selectedSecond.summary.includes('7.8 cm/3h')&&!selectedSecond.summary.includes('0–1 cm'));
assert.ok(selectedSecond.summary.includes('Teilphase L2')&&selectedSecond.summary.includes(nw.displayWarningWindow(10800,21600)));
const expanded=nw.renderOutlookRiskPhases(selectedSecond);
assert.ok(expanded.includes('Begründung oben')&&!expanded.includes('7.8 cm/3h')&&expanded.includes('0–1 cm'));
const card=candidate.split('\n').find(l=>l.includes('const modelText=signals.map'));
assert.ok(card.indexOf('<details class="nw-more">')<card.indexOf('renderOutlookRiskPhases(x)'));
assert.equal(card.match(/renderOutlookRiskPhases\(x\)/g).length,1);
// Exercise actual heightQualifier with different evidence in adjacent
// original intervals. The first is constrained to higher ground only,
// the second has stronger confidence but no matching risk-height pattern.
const hg={west:8,south:47,step:.04,nx:8,ny:8},hn=4+4*8,terrainRaw=Int16Array.from({length:64},(_,i)=>i%8>=4?1500:200);
const hdata={grid:hg,terrainRaw,periods:[{start:0,end:10800,decoded:{snow:Uint8Array.from({length:64},(_,i)=>i%8>=4?1:0)}},{start:10800,end:21600,decoded:{snow:Uint8Array.from({length:64},()=>11)}}]};
const ht=[e('snow',0,10800,1,'Menge A'),e('snow',10800,21600,11,'Menge B')],hcalls=[];
const hh=f(ht,hg,hn,p=>{const h=nw.heightQualifier(hdata,p,hn,'risk');hcalls.push([p.start,p.end,h]);return h?{...p,summary:h+' · '+p.summary}:p;});
assert.ok(hcalls[0][2].startsWith('Oberhalb'));assert.equal(hcalls[1][2],'');
assert.deepEqual(hcalls.map(x=>x.slice(0,2)),[[0,10800],[10800,21600]]);
assert.equal(hh[0].outlookPhases[0].summary,hcalls[0][2]+' · Menge A');
assert.equal(hh[0].outlookPhases[1].summary,'Menge B');
assert.equal(nw.outlookRiskSummary(hh[0],10800,21600,-1).summary.includes('Oberhalb'),false);
const ice=f([{...e('ice',0,10800,1,'Menge C'),causePhases:[{start:0,end:3600,cause:1},{start:3600,end:10800,cause:2}]},e('ice',10800,21600,11,'Menge D')],g,53)[0];
assert.ok(nw.renderOutlookRiskPhases(ice).includes('Glättephasen laut Modell'));
assert.ok(nw.renderOutlookRiskPhases(ice).includes('überfrierende Nässe')&&nw.renderOutlookRiskPhases(ice).includes('Schneeglätte'));
assert.ok(nw.renderOutlookRiskPhases(ice).includes('keine Warnung'));
assert.deepEqual(ice.outlookPhases[0].causePhases,[{start:0,end:3600,cause:1},{start:3600,end:10800,cause:2}]);
// Existing active/upcoming production grouping is byte-identical; the
// reviewed patch only hooks the long risk presentation, not any other call.
assert.equal(String(old.groupWarnings),String(nw.groupWarnings));
console.log('PASS compact, selected phase, exact original height and ice-cause controls; active/upcoming grouping unchanged');

if(process.argv[3]){
 const compressed=fs.readFileSync(process.argv[3]);
 // Git blob identity, not merely branch name or filename.
 assert.equal(crypto.createHash('sha1').update('blob '+compressed.length+'\0').update(compressed).digest('hex'),'aac681f2800a78742180afc2af381d7f4148f238');
 const d=JSON.parse(zlib.gunzipSync(compressed));assert.equal(d.generated,1798515108);
 nw.decodeRisk(d);const t=d.generated;
 for(const [n,k,before,after] of [[53,'snow',8,2],[58,'snow',8,3],[58,'ice',3,1],[1728,'wind',11,1],[819,'snow',4,1],[819,'ice',6,2]]){
  const legacy=old.groupWarnings(d.periods,d.grid,k,n,'risk',t,true),phases=nw.groupWarnings(d.periods,d.grid,k,n,'risk',t,true,true),cards=nw.groupOutlookRiskCards(phases,d.grid,n);
  assert.equal(legacy.length,before);assert.equal(cards.length,after);
  const view=p=>[p.start,p.end,p.code,p.summary],flatten=cards.flatMap(c=>c.outlookPhases||[c]);
  assert.deepEqual(flatten.map(view),legacy.map(view),'all original quantities and intervals preserved');
  for(const c of cards)if(c.outlookPhases){
   assert.equal(c.start,c.outlookPhases[0].start);assert.equal(c.end,c.outlookPhases.at(-1).end);
   for(let i=1;i<c.outlookPhases.length;i++)assert.equal(c.outlookPhases[i-1].end,c.outlookPhases[i].start);
   assert.deepEqual(c.riskIntervals,c.outlookPhases.flatMap(p=>p.severityPhases));
   const compact=nw.outlookRiskSummary(c,c.start,c.end,t), representative=c.outlookPhases[compact.outlookRepresentative];
   assert.ok(representative&&compact.summary.includes(representative.summary));
   assert.equal((compact.summary.match(/Weitere Risikophasen/g)||[]).length,1);
   assert.ok(nw.renderOutlookRiskPhases(compact).includes('Begründung oben'));
  }
  console.log('PASS actual cell',n,k,before+'→'+after,'(original quantities and intervals preserved)');
 }
}else console.log('SKIP actual raw-data replay; provide pinned gzip fixture as second argument');
