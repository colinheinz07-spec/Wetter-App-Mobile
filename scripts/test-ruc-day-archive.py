import runpy,tempfile,time,json,shutil,hashlib,os,subprocess
from pathlib import Path
import numpy as np
m=runpy.run_path(str(Path(__file__).with_name('archive-ruc-day.py')));write=m['write'];read=m['read'];archive=m['archive'];pack=m['pack'];now=int(time.time())
with tempfile.TemporaryDirectory() as d:
 root=Path(d);grid=dict(west=2,south=45,nx=51,ny=2,step=.02,scale=.1,missing=-32768)
 a=np.zeros((2,51),dtype='<i2');a[0,50]=-32768
 p=dict(product='ruc-surface-map',run=now-3600,generated=now-3500,grid=grid,fields={'temp2':pack(a)})
 write(root/'analysis-map.json.gz',p);assert archive(root,now);f=read(root/f'history-{p["run"]}-1-0.json.gz');assert f['grid']['nx']==1 and f['run']==now-3600
 old=json.loads((root/'index.json').read_text());assert old['runs'][0]['maps']['temp2']['sha256']==hashlib.sha256((root/f'history-map-{p["run"]}-temp2.json.gz').read_bytes()).hexdigest();assert read(root/f'history-map-{p["run"]}-temp2.json.gz')['values']==pack(a);shutil.copy(root/'index.json',root/'previous-index.json');before={x.name:hashlib.sha256(x.read_bytes()).hexdigest() for x in root.glob('history-*.json.gz')};assert not archive(root,now);assert before=={x.name:hashlib.sha256(x.read_bytes()).hexdigest() for x in root.glob('history-*.json.gz')}
 p.update(run=now,generated=now);a[1,50]=35;p['fields']['temp2']=pack(a);write(root/'analysis-map.json.gz',p);assert archive(root,now);assert all(hashlib.sha256((root/n).read_bytes()).hexdigest()==v for n,v in before.items());assert len(json.loads((root/'index.json').read_text())['runs'])==2
 shutil.copy(root/'index.json',root/'previous-index.json');p.update(run=now+27*3600,generated=now+27*3600);write(root/'analysis-map.json.gz',p);assert archive(root,now+27*3600);assert len(json.loads((root/'index.json').read_text())['runs'])==1 and len((root/'expired.txt').read_text().splitlines())==6
 print('PASS: immutable append, duplicate suppression, tile edges, 26-hour prune')

# Migration of actual immutable point tiles, including mixed legacy/new maps.
backfill=m['backfill'];map_name=m['map_name']
with tempfile.TemporaryDirectory() as d:
 root=Path(d);grid=dict(west=2,south=45,nx=51,ny=2,step=.02,scale=.1,missing=-32768)
 a=np.arange(102,dtype='<i2').reshape(2,51);a[0,50]=-32768
 p=dict(product='ruc-surface-map',run=now-3600,generated=now-3500,grid=grid,fields={'temp2':pack(a),'wind':pack(a)})
 write(root/'analysis-map.json.gz',p);assert archive(root,now)
 original=json.loads((root/'index.json').read_text())
 legacy=json.loads((root/'index.json').read_text());legacy['runs'][0].pop('maps')
 for k in ('temp2','wind'):(root/map_name(p['run'],k)).unlink()
 (root/'index.json').write_text(json.dumps(legacy))
 tiles={x.name:hashlib.sha256(x.read_bytes()).hexdigest() for x in root.glob('history-[0-9]*-*-*.json.gz')}
 assert backfill(root,now)
 restored=json.loads((root/'index.json').read_text())
 assert restored['mapBackfillVersion']==1 and restored['mapBackfillIssues']==[]
 assert restored['runs']==original['runs'];assert restored['generated']==original['generated']
 assert all(hashlib.sha256((root/n).read_bytes()).hexdigest()==v for n,v in tiles.items())
 assert not backfill(root,now)
 shutil.copy(root/'index.json',root/'previous-index.json');p.update(run=now,generated=now);write(root/'analysis-map.json.gz',p);assert archive(root,now)
 assert json.loads((root/'index.json').read_text())['mapBackfillVersion']==1
 print('PASS: backfill preserves exact map hashes, immutable point tiles, run times and one-time marker')
with tempfile.TemporaryDirectory() as d:
 root=Path(d);grid=dict(west=2,south=45,nx=51,ny=2,step=.02,scale=.1,missing=-32768)
 a=np.zeros((2,51),dtype='<i2')
 p=dict(product='ruc-surface-map',run=now-3600,generated=now-3500,grid=grid,fields={'temp2':pack(a)})
 write(root/'analysis-map.json.gz',p);assert archive(root,now)
 index=json.loads((root/'index.json').read_text());index['runs'][0].pop('maps');(root/map_name(p['run'],'temp2')).unlink();(root/'index.json').write_text(json.dumps(index))
 # Missing original tile must not be reconstructed as a zero field.
 (root/f'history-{p["run"]}-1-0.json.gz').unlink()
 assert backfill(root,now)
 result=json.loads((root/'index.json').read_text());assert result['mapBackfillIssues'] and 'maps' not in result['runs'][0]
 print('PASS: incomplete original archive stays unavailable instead of fabricating data')
