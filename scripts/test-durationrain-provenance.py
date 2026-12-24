import importlib.util
import numpy as np
from pathlib import Path
spec=importlib.util.spec_from_file_location('r',Path(__file__).with_name('ingest-mobile-warnings.py'));r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);r.N=3
amounts=[np.array([2.,2.,0.],dtype=np.float32) for i in range(24)]
# Known single dry hour bounded by wet slots; missing measurement splits separate case
amounts[4][0]=0;amounts[4][1]=np.nan
ends=[(i+1)*3600 for i in range(24)]
old=r.durationrain_windows(amounts,ends,1);new=r.durationrain_windows(amounts,ends,1,True)
for i,(a,b) in enumerate(zip(old,new)):
 for j in range(3):np.testing.assert_equal(a[j],b[j])
 for col in range(r.N):
  lev,mm,h,bend,estart,eend,etotal=[z[col] for z in b]
  if 0<lev<255:
   bi=int(i+bend);start=bi-int(h)+1;evfirst=int(i+estart+1);evlast=int(i+eend)
   assert evfirst<=start<=bi<=evlast
   assert abs(mm-sum(x[col] for x in amounts[start:bi+1]))<1e-5
   assert abs(etotal-sum(x[col] for x in amounts[evfirst:evlast+1]))<1e-5
  else:assert all(np.isnan(z[col]) for z in b[3:])
assert new[3][0][0]==2 and new[3][6][0]==46
assert new[3][0][1]==0 and new[5][6][1]==38
# no merge across time gap even if all amounts wet
ends[12:]=[e+3600 for e in ends[12:]]
new=r.durationrain_windows(amounts,ends,1,True)
assert new[13][4][0]==-2
print('provenance checks: exact amount, event and qualifying window; unchanged levels; dry gap, missing and time gap controls')
# Actual GFS 06 UTC regional point package, four independently located model cells.
import json,datetime as dt
f=json.load(open(Path(__file__).parent/'fixtures'/'gfs-durationrain-20261224.json'));r.N=len(f['points']);run=int(dt.datetime.fromisoformat(f['run']).timestamp());ends=[run+h*3600 for h in range(1,97)];keys={k for p in f['points'] for row in p['frames'].values() for k in row};fields={(run+h*3600,k):np.asarray([p['frames'][str(h)].get(k,np.nan) for p in f['points']],np.float32) for h in range(97) for k in keys};amounts=[r.hourly_liquid(fields,e) for e in ends];old=r.durationrain_windows(amounts,ends,1);new=r.durationrain_windows(amounts,ends,1,True)
for i,(a,b) in enumerate(zip(old,new)):
 for x,y in zip(a,b[:3]):assert np.array_equal(x,y,equal_nan=True)
 for k in range(r.N):
  lev,mm,h,bend,estart,eend,etotal=[z[k] for z in b]
  if 0<lev<255:
   bi=int(i+bend);start=bi-int(h)+1;evfirst=int(i+estart+1);evlast=int(i+eend);assert evfirst<=start<=bi<=evlast
   assert abs(mm-sum(x[k] for x in amounts[start:bi+1]))<1e-4;assert abs(etotal-sum(x[k] for x in amounts[evfirst:evlast+1]))<1e-4
assert np.isclose(new[0][1][3],32.6) and new[0][2][3]==12 and np.isclose(new[0][6][3],35.4)
print('PASS GFS real sample: 32.6 mm/12h qualifying L2 at 12.75E 47.75N; full 35.4mm event')
