"""Deterministic and read-only optional real packet replay."""
import runpy
import gzip
import json
from pathlib import Path
import sys
import numpy as np

mod=runpy.run_path(str(Path(__file__).with_name('warning-event-spans.py')))
backend=runpy.run_path(str(Path(__file__).with_name('ingest-mobile-warnings.py')))
spans,tile_events=mod['spans'],mod['tile_events']
def scalar(start,end,c):
    out=[]
    def stage(v):
        return 2 if 11<=v<=15 or 31<=v<=35 else 1 if 1<=v<=5 or 21<=v<=25 else 0
    for i,v in enumerate(c):
        st=stage(v)
        if not st:continue
        if out and out[-1][1]==i and stage(out[-1][2])==st and start[i]==end[i-1]:
            a,_,p=out[-1]
            out[-1]=a,i+1,max([p,v],key=lambda x:x%10)
        else:out.append((i,i+1,v))
    return out

rng=np.random.default_rng(276)
for _ in range(80):
    c=rng.choice([0,1,4,11,14,25,31,34,254,255],size=(35,90)).astype('u1')
    start=np.cumsum(rng.integers(1,4,size=35));end=start+1
    em,pk=spans(start,end,c)
    for i,col in enumerate(c.T):
        assert [(a,em[a,i],pk[a,i]) for a in np.flatnonzero(em[:,i])]==scalar(start,end,col)
a,e=spans([16,19,22,25],[19,22,25,26],np.array([[11],[14],[12],[0]],dtype='u1'))
assert a[:,0].tolist()==[3,0,0,0] and e[:,0].tolist()==[14,0,0,0]
a,e=spans([0,1,2,3],[1,2,3,4],np.array([[4],[11],[255],[14]],dtype='u1'))
assert a[:,0].tolist()==[1,2,0,4], 'unknown gap and risk vs warning cannot be bridged'
print('PASS: 7200 cell histories, midnight, changing severity, known/missing gaps, warning vs risk')
if len(sys.argv)>1:
    d=json.load(gzip.open(sys.argv[1],'rt'))
    for kind in ('snow','rain','durationrain','wind','fog','ice','storm'):
        s,e,heads,peaks=tile_events(d,kind,backend['unpack_packet'])
        joined=(heads>np.arange(len(s))[:,None]+1)&(peaks>0)
        print(kind,'cells',heads.shape[1],'slots',len(s),'events',np.count_nonzero(heads),'multi-slot',np.count_nonzero(joined))
