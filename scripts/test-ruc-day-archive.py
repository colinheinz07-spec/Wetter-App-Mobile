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
