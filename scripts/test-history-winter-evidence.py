import json,numpy as np,sys
from history_phase import summarize
fixture=json.load(open('scripts/fixtures/history-winter-freilingen-20270101.json'));rows=fixture['rawScans'];names=list(rows[0]['rate']);pairs=[(np.array([r['rate'][p] for p in names],dtype='<i2'),np.array([r['phase'][p] for p in names],dtype='u1')) for r in rows]
a=summarize(pairs,True);b=summarize(pairs,True,True);assert all(np.array_equal(x,y) for x,y in zip(a,b[:8]));print('actual',dict(zip(names,zip(*[x.tolist() for x in b]))));i=names.index('Freilingen');assert b[4][i]==36 and b[9][i]==33 and b[8][i]==0 # mixed water, not all snow
for known,water,mix in [(7,120,0),(6,0,120),(3,0,0),(255,0,0)]:
 p=[(np.array([10],dtype='<i2'),np.array([known],dtype='u1'))]*12;r=summarize(p,True,True);assert r[8][0]==water and r[9][0]==mix
p=[(np.array([10],dtype='<i2'),np.array([7],dtype='u1'))]*11+[(np.array([-32768],dtype='<i2'),np.array([255],dtype='u1'))];r=summarize(p,True,True);assert list(r[8])==[65535] and list(r[9])==[65535]
print('PASS: original v2 unchanged, native amount classified as snow and mixed separately, unknown/missing remain distinct; no cm estimate')
# Reconstruct the one actual point on the correct native tile. All other
# cells are intentionally missing fixture cells; they are not observations.
from pathlib import Path
from unittest.mock import patch
import tempfile,gzip,base64
import history_phase as hp
N=40000;idx=156*200+184
vv=[]
for r in rows:
 a=np.full(N,-32768,dtype='<i2');c=np.full(N,255,dtype='u1');a[idx]=r['rate']['Freilingen'];c[idx]=r['phase']['Freilingen'];vv.append((a,c))
with tempfile.TemporaryDirectory() as tmp,patch.object(hp,'GRID',dict(west=6.0,south=49.0,step=.01,nx=200,ny=200)),patch.object(hp,'pair',side_effect=vv):
 hp.build(Path(tmp),1798808400);raw=(Path(tmp)/'hourly-phase/1798808400/0-0.json.gz').read_bytes();doc=json.loads(gzip.decompress(raw));assert len(gzip.decompress(raw))<=512*1024;assert doc['winterEvidenceVersion']==1
 b=gzip.decompress(base64.b64decode(doc['winterEvidenceV1']));assert int.from_bytes(b[idx*2:idx*2+2],'little')==0;assert int.from_bytes(b[2*N+idx*2:2*N+idx*2+2],'little')==33
 assert gzip.decompress(raw)==gzip.decompress(base64.b64decode(fixture['packetBase64']))
print('PASS: existing 512 KiB packet and exact native coordinate, optional winter bytes after legacy fields')
