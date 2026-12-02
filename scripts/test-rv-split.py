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
