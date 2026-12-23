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

# Exercise the producer's publication boundary with validated synthetic frames;
# no remote source, no real publication, no fake observations in production.
import tempfile,os
now=int(dt.datetime.now(dt.timezone.utc).timestamp());end=now//300*300;hour=end//3600*3600
if end==hour:hour-=3600
old=frame(hour-3600,3600,'RW',42);new=frame(end-300,300,'RY',12)
m.listing=lambda p,n:{hour:'failed-old'} if p=='rw' else {end:'fresh'}
def read(url):
    if url=='failed-old':raise OSError('injected closed RW download failure')
    return b'fresh'
m.read=read;m.decode=lambda b,p,e:new
cwd=os.getcwd();previous_env=os.environ.get('RADAR_PREVIOUS_FILE')
try:
    with tempfile.TemporaryDirectory() as td:
        os.chdir(td);dest=Path('data/radar-history.json.gz');os.environ['RADAR_PREVIOUS_FILE']=str(Path(td,'prior.gz'))
        try:m.main()
        except RuntimeError as err:assert 'reconciliation failed' in str(err)
        else:raise AssertionError('unsafe publication')
        assert not dest.exists();print('PASS double-failure: no output')
        Path(os.environ['RADAR_PREVIOUS_FILE']).write_bytes(packet([old],now=now))
        m.main();d=json.loads(gzip.decompress(dest.read_bytes()));assert d['intervals']==[old,new];print('PASS pinned prior closes source gap')
        dest.unlink();m.listing=lambda p,n:{} if p=='rw' else {end:'fresh'}
        m.main();d=json.loads(gzip.decompress(dest.read_bytes()));assert d['intervals']==[old,new];print('PASS shorter inventory retains prior')
        # Expired trusted predecessor must not prevent recovery after a long outage.
        dest.unlink();stale=frame(hour-29*3600,3600,'RW',42)
        Path(os.environ['RADAR_PREVIOUS_FILE']).write_bytes(packet([stale],now=hour-28*3600))
        m.main();d=json.loads(gzip.decompress(dest.read_bytes()));assert d['intervals']==[new];print('PASS old trusted predecessor ages out, recent real observation can publish')
finally:
    os.chdir(cwd)
    if previous_env is None:os.environ.pop('RADAR_PREVIOUS_FILE',None)
    else:os.environ['RADAR_PREVIOUS_FILE']=previous_env
n=m.GRID['nx'];missing=m.GRID['missing'];encode=lambda pairs:base64.b64encode(np.array(pairs,dtype='<i2').tobytes()).decode()
prior={**old,'rows':list(old['rows'])};prior['rows'][0]=encode([[n,42]])
newcopy={**old,'rows':list(old['rows'])};newcopy['rows'][0]=encode([[1,missing],[n-1,12]])
r=m.preserve_known_cells(newcopy,prior);a=np.frombuffer(base64.b64decode(r['rows'][0]),dtype='<i2').reshape(-1,2)
assert a.tolist()==[[1,42],[n-1,12]]
print('PASS valid earlier cell only restores missing same-time/same-product value')
