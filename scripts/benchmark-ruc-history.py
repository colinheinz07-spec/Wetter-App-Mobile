"""Offline resource test. Repeats one real archived map with synthetic times
and extra fields to stress size/retention; never publishes simulated weather.
"""
import runpy,tempfile,shutil,gzip,json,sys,time,datetime as dt,hashlib
from pathlib import Path
import numpy as np
m=runpy.run_path(str(Path(__file__).with_name('archive-ruc-day.py')));read=m['read'];write=m['write'];archive=m['archive'];pack=m['pack'];source=read(Path(sys.argv[1]));grid=source['grid'];q=np.frombuffer(__import__('base64').b64decode(source['fields']['rh2']),dtype='<i2').copy();wind=np.frombuffer(__import__('base64').b64decode(source['fields']['wind']),dtype='<i2').copy();missing=grid['missing'];extras={'cloud':pack(q),'gust':pack(np.where(wind==missing,missing,np.minimum(3000,wind*2)).astype('<i2')),'slp':pack(np.where(q==missing,missing,10000+q//10).astype('<i2'))}
base=source['run'];sizes=[];selected=[]
with tempfile.TemporaryDirectory() as d:
 root=Path(d);manifest=None
 for i in range(28):
  run=base+i*3600;generated=run+1800;source.update(run=run,generated=generated)
  write(root/'analysis-map.json.gz',source)
  iso=lambda t:dt.datetime.fromtimestamp(t,dt.timezone.utc).isoformat();write(root/'history-source.json.gz',dict(schema=1,product='ruc-history-map-extras',run=run,generated=generated,grid=grid,fields=extras,gust={'valid':iso(run),'run':iso(run-3600),'intervalMinutes':60}))
  if manifest: (root/'previous-index.json').write_text(json.dumps(manifest))
  assert archive(root,generated)
  manifest=json.loads((root/'index.json').read_text());files=list(root.glob('history-[0-9]*-*-*.json.gz'));assert len(files)==221 and all(str(run) in x.name for x in files)
  payload=sum(x.stat().st_size for x in files);assert payload==manifest['runs'][-1]['bytes'];sizes.append(payload);loc=root/f'history-{run}-5-5.json.gz';selected.append((run,loc.stat().st_size));assert manifest['runs'][0]['run']>=generated-26*3600
  if i==25:
   assert len(manifest['runs'])==26 and len((root/'expired.txt').read_text().splitlines())==0
  if i==27:assert len(manifest['runs'])==26 and len((root/'expired.txt').read_text().splitlines())==221
  for x in files:x.unlink()
 total=sum(r['bytes'] for r in manifest['runs']);location=sum(size for run,size in selected if run>=manifest['runs'][0]['run']);print(json.dumps({'simulatedRuns':28,'retainedRuns':len(manifest['runs']),'retainedCompressedBytes':total,'maxNewRunCompressedBytes':max(sizes),'manifestBytes':(root/'index.json').stat().st_size,'selectedTileInitialBytes':location,'selectedTileUpdatedBytes':selected[-1][1],'totalCompressedNewUploadBytes':sum(sizes)}))
