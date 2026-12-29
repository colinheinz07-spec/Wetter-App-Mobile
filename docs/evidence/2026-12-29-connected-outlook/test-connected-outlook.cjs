'use strict';
// Inert evidence replay. This script neither modifies the project nor starts jobs.
// Usage: node test-connected-outlook.cjs /path/base-national-warnings.js [/path/watch-1-0.json.gz]
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto'),path=require('node:path');
const baseFile=process.argv[2];if(!baseFile)throw Error('provide exact base national-warnings.js');
const original=fs.readFileSync(baseFile,'utf8'),patch=fs.readFileSync(path.join(__dirname,'connected-outlook.patch'),'utf8');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
assert.equal(sha(original),'50660b505a41ed484befd87e9a53cd4366870f5f732bcd0795094b53afa0a041');
assert.equal(sha(patch),'c73068c1ab41fd31b214fb3a831ef15118837ed382af3ddd9652a2bb08bb4346');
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
assert.equal(sha(candidate),'e3cf8777553b4eb6bc5947b93871d526cb591a10d0ff294fc62f985df15e6f5a');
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
  }
  console.log('PASS actual cell',n,k,before+'→'+after,'(original quantities and intervals preserved)');
 }
}else console.log('SKIP actual raw-data replay; provide pinned gzip fixture as second argument');
