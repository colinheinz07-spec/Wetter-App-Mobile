"""Nonpublishing tests for exact retained RADOLAN intervals."""
import datetime as dt,gzip,json,base64,copy,importlib.util,sys
from pathlib import Path
import numpy as np
location=Path(__file__).with_name('ingest-radar-history.py')
spec=importlib.util.spec_from_file_location('radar',location); m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
row=base64.b64encode(np.array([[m.GRID['nx'],0]],dtype='<i2').tobytes()).decode()
start=1797984000
def frame(s,d,p,marker=None):
    rows=[row]*m.GRID['ny']
    if marker is not None:rows[0]=base64.b64encode(np.array([[m.GRID['nx'],marker]],dtype='<i2').tobytes()).decode()
    return dict(start=s,end=s+d,product=p,encoding='row-rle-v1',rows=rows)
def packet(rows,now=start+7200,grid=m.GRID):
    return gzip.compress(json.dumps(dict(schema=1,product='RADOLAN-observed-history',generated=now,grid=grid,intervals=rows)).encode())
rw=frame(start,3600,'RW',42);ry=[frame(start+300*i,300,'RY',i) for i in range(12)]
assert m.validated_previous(packet([rw]),start+7200)==[rw]
assert m.retain_intervals(ry,[rw],start,start+3600)==[rw]
assert m.retain_intervals([rw],ry,start,start+3600)==[rw]
assert m.retain_intervals([frame(start,3600,'RW',39)],[rw],start,start+3600)[0]['rows'][0]!=rw['rows'][0]
assert m.retain_intervals([],ry,start+300,start+900)==ry[1:3]
assert m.retain_intervals([],ry[1:],start,start+900)==ry[1:3]
for raw in [packet([rw],grid={**m.GRID,'step':.02}),packet([rw],now=start-28*3600),packet([rw],now=start+10800),packet([rw,rw]),packet([{**rw,'rows':['bad']*m.GRID['ny']}]),packet([{**rw,'end':start+7200}])]:
    try:m.validated_previous(raw,start+7200)
    except Exception:pass
    else:raise AssertionError('accepted invalid prior')
if len(sys.argv)>1:
    blob=Path(sys.argv[1]).read_bytes();d=json.loads(gzip.decompress(blob));rows=m.validated_previous(blob,d['generated'])
    r=next(i for i in rows if i['product']=='RW');fresh=[x for x in rows if x is not r]
    restored=m.retain_intervals(fresh,rows,rows[0]['start'],rows[-1]['end'])
    assert restored==rows
    print('Real packet: removed and restored',r['product'],r['start'],r['end'],'all',len(restored),'exact intervals byte-identical')
print('PASS exact observed intervals, no overlap, RW priority, newer valid same-time frame, corruption rejects')
