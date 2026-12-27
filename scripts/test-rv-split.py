"""Lossless RV splitting regression: original amounts, edge tiles and missing values."""
import base64, datetime as dt, gzip, importlib.util, json, tempfile
from pathlib import Path
import numpy as np

spec=importlib.util.spec_from_file_location('rv_split',Path(__file__).with_name('split-radar-nowcast.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
g=dict(west=4.,south=46.,step=.01,nx=129,ny=130,scale=.01,missing=-32768)
time='2026-11-29T20:00:00+00:00'
run=int(dt.datetime.fromisoformat(time).timestamp())
a=np.arange(g['nx']*g['ny'],dtype='<i2').reshape(g['ny'],g['nx'])
a[-1,-1]=-32768
frames={str(h):base64.b64encode(a.tobytes()).decode() for h in range(5,121,5)}
packet=dict(schema=1,product='RV',time=time,grid=g,intervalMinutes=5,frames=frames)
with tempfile.TemporaryDirectory() as d:
    root=Path(d)
    m.split(packet,root)
    assert len(list(root.glob('*.json.gz')))==28
    assert json.loads((root/'index.json').read_text())['pointTileSize']==128
    for h in range(5,121,5):
        with gzip.open(root/f'{run}-{h}.json.gz','rt') as f: frame=json.load(f)
        assert frame['amount']==frames[str(h)]
    for x,y in [(0,0),(128,0),(0,128),(128,128)]:
        with gzip.open(root/f'{run}-point-{x}-{y}.json.gz','rt') as f: tile=json.load(f)
        diag=tile['rollingHourDiagnostic']
        assert diag['phaseConfirmed'] is False and diag['waterEquivalent'] is True
        assert diag['observedLeads']==[]
        assert diag['grid']['nx']==tile['grid']['nx'] and diag['grid']['ny']==tile['grid']['ny']
        row=np.frombuffer(base64.b64decode(diag['rows'][0]),dtype='<i4').reshape(-1,19)
        assert np.all(row[:,0]>0) and sum(row[:,0])==tile['grid']['nx']
        assert np.all((row[:,1]==0)|(row[:,1]==((1<<24)-(1<<11))))
        for h in range(5,121,5):
            got=np.frombuffer(base64.b64decode(tile['frames'][str(h)]),dtype='<i2')
            assert np.array_equal(got,a[y:y+128,x:x+128].ravel())
print('PASS: 24 exact RV frames, 96 tile/lead combinations, edge geometry and missing values')

# Publishing keeps a cached, still-valid index usable, but never repeats its index
# or leaks unexpected old tree entries into the new snapshot.
line=lambda name: '100644 blob '+'a'*40+'\t'+name+'\n'
prev=line(f'{run-1800}-120.json.gz')
near=line(f'{run-300}-point-128-0.json.gz')
rows=[line('index.json'),prev,near,line(f'{run-2100}-5.json.gz'),line(f'{run}-5.json.gz'),
      line(f'{run+300}-120.json.gz'),line(f'{run-600}-other.json.gz'),line(f'{run-602}-5.json.gz')]
assert list(m.retain_tree(rows,time))==[prev,near]
print('PASS: cached RV manifests retain their frame and point objects for 30 minutes')

# A short intense early window is not necessarily the strongest remaining window.
from radar_rolling_forecast import accumulate_windows
obs={h:np.array([[200,0,-32768]],dtype='<i2') for h in range(-55,1,5)}
fore={h:np.array([[0,100,-32768]],dtype='<i2') for h in range(5,121,5)}
r=accumulate_windows(obs,fore,(1,3))
assert r['maximum'][:,0,0].tolist()==[2200,2000,1800,1600,1400,1200]
assert r['maxEnd'][:,0,0].tolist()==[5,10,15,20,25,30]
assert r['maximum'][:,0,1].tolist()==[1200]*6 and r['maxEnd'][:,0,1].tolist()==[60]*6
assert r['maximum'][:,0,2].tolist()==[-1]*6
assert r['completeWindows'].tolist()==[[(1<<24)-1,(1<<24)-1,0]]
# A huge rate is not multiplied by an hour and large accumulated values cannot overflow.
q=accumulate_windows({}, {h:np.array([[32767]],dtype='<i2') for h in range(5,121,5)},(1,1))
assert q['maximum'][:,0,0].tolist()==[393204]*6
print('PASS: independently complete 60min windows, known zeros, expired peak, gaps and int32 extremes')
