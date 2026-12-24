"""Actual Freilingen RY/HymecNG pairs, 24 Dec 2026 (11–12, 12–13, 15–16 UTC).
All wet amounts from the existing native 1-km archive in hundredths of mm.
Prior strict phase=255 for all three hours despite observed liquid phases.
This fixture preserves alternatives and unknown mass; it is not a forecast.
"""
import numpy as np
from history_phase import summarize
# 12 consecutive five-minute scan ends. Codes on dry scans do not affect phase.
h12=[(2,2),(3,3),(10,2),(5,3),(10,3),(6,3),(8,3),(10,3),(8,3),(11,3),(8,2),(2,0)]
h13=[(0,0)]*4+[(3,3),(8,2),(2,255)]+[(0,0)]*5
h16=[(0,0)]*2+[(3,3),(8,255)]+[(0,0)]*5+[(11,3),(11,255),(0,0)]
def pack(rows):return [(np.array([a],dtype='<i2'),np.array([c],dtype='u1')) for a,c in rows]
def check(rows,total,rain,drizzle,flags,phase):
    old=summarize(pack(rows));new=summarize(pack(rows),with_evidence=True)
    assert all(np.array_equal(a,b) for a,b in zip(old,new[:4]))
    assert [int(v[0]) for v in new[4:]]==[total,rain,drizzle,flags]
    assert int(new[0][0])==phase
check(h12,83,61,20,0,255)
check(h13,13,3,8,0,255)
check(h16,33,14,0,0,255)
# All known ordinary rain: sparse subtype fields are zero, exact phase retained.
check([(10,3)]*12,120,0,0,0,3)
check([(10,2)]*12,120,0,0,0,2)
# Hazardous/conflicting solid phase must never become inferred ordinary liquid.
check([(10,3)]*11+[(1,5)],111,110,0,1,255)
check([(10,3)]*11+[(1,7)],111,110,0,1,255)
check([(0,255)]*12,0,0,0,0,0)
check([(10,3)]*11+[(-32768,255)],65535,65535,65535,2,255)
# Sentinel is explicit, never an artificially capped amount.
check([(32767,3)]*12,65535,65535,65535,0,3)
print('PASS: real Freilingen 1.29mm RY, 1.06mm explicitly classified liquid; legacy exact phase, conflict, missing and extreme unchanged')
# Serializer compatibility: bound nested evidence so older Live-App clients
# still accept the exactly unchanged four historical arrays during rollout.
import history_phase as hp
import base64,gzip,json,tempfile
from pathlib import Path
from unittest.mock import patch
n=200*200;rng=np.random.default_rng(42)
phase=np.full(n,255,np.uint8);wet=np.full(n,12,np.uint8);peak=np.ones(n,np.uint16);mean=peak.copy()
legacy=(phase,wet,peak,mean)
compressible=(*legacy,np.full(n,83,np.uint16),np.full(n,61,np.uint16),np.full(n,20,np.uint16),np.zeros(n,np.uint8))
# Transport-only high-entropy fixture exercises optional-data fallback.
# It is not a forecast and is never published.
dense=(*legacy,*[rng.integers(0,65535,n,dtype=np.uint16) for _ in range(3)],rng.integers(0,256,n,dtype=np.uint8))
for fields,omitted in [(compressible,False),(dense,True)]:
    with tempfile.TemporaryDirectory() as tmp,patch.object(hp,'GRID',dict(west=2.0,south=45.0,step=.01,nx=200,ny=200)),patch.object(hp,'pair',lambda *args:None),patch.object(hp,'summarize',lambda *args,**kwargs:fields):
        hp.build(Path(tmp),3600)
        f=Path(tmp)/'hourly-phase/3600/0-0.json.gz';raw=gzip.open(f,'rb').read();doc=json.loads(raw)
        assert len(raw)<=512*1024 and doc['phaseEvidenceVersion']==2
        assert bool(doc.get('phaseEvidenceOmitted'))==omitted
        for key,arr in zip(('phase','wet','peak','mean'),legacy):
            assert base64.b64decode(doc[key])==arr.tobytes()
        if not omitted:assert gzip.decompress(base64.b64decode(doc['phaseEvidence']))==b''.join(a.tobytes() for a in fields[4:])
        else:assert 'phaseEvidence' not in doc
print('PASS: compatible nested archive packet, unchanged legacy, bounded optional high-entropy fallback')
