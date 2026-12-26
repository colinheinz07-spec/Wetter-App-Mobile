"""Immutable point tiles from published RUC +0, no historical interpolation.
Inputs: verified map, optional previous manifest and UTC now. Outputs ONLY
new run blobs/index plus list of obsolete paths; callers retain old blobs by
Git index, never rewrite or download retained tiles in ordinary operation.
One bounded backfill can derive historical view packets from exact original tiles.
26h/30 runs and 150MB bound.
"""
import argparse,base64,gzip,hashlib,json,time,re,datetime as dt
from pathlib import Path
import numpy as np
TILE=50; MAX_AGE=26*3600; LIMIT=30; MAX_BYTES=150000000
FIELDS=('temp2','dew','wind','winddir','rh2','cloud','gust','slp')
MAP_FIELDS=('temp2','wind','gust'); MAX_MAP_BYTES=1500000
def map_name(run,k):return f'history-map-{run}-{k}.json.gz'
def map_paths(r):return [map_name(r['run'],k) for k in r.get('maps',{})]
def validate_maps(r):
 maps=r.get('maps',{}); return isinstance(maps,dict) and set(maps)<=set(MAP_FIELDS)&set(r['fields']) and all(isinstance(v,dict) and type(v.get('bytes')) is int and 0<v['bytes']<=MAX_MAP_BYTES and re.fullmatch(r'[0-9a-f]{64}',v.get('sha256','')) for v in maps.values())
def map_bytes(r):return sum(v['bytes'] for v in r.get('maps',{}).values())
def read(p):
 with gzip.open(p,'rt') as f:return json.load(f)
def write(p,d):
 with gzip.GzipFile(filename=str(p),mode='wb',compresslevel=5,mtime=0) as f:f.write(json.dumps(d,separators=(',',':')).encode())
def pack(a):return base64.b64encode(a.tobytes()).decode()
def paths(g,run):return [f'history-{run}-{x//TILE}-{y//TILE}.json.gz' for y in range(0,g['ny'],TILE) for x in range(0,g['nx'],TILE)]
def archive(root,now):
 m=read(root/'analysis-map.json.gz');g=m['grid'];run=m['run'];generated=m['generated'];assert m['product']=='ruc-surface-map' and 0<=now-run<=MAX_AGE and run<=generated<=now+60 and generated-run<=150*60 and g['step']==.02 and g['scale']==.1 and g['missing']==-32768
 nx,ny=g['nx'],g['ny'];assert nx*ny<=2000000 and nx>0 and ny>0
 old=[];backfill_info={};p=root/'previous-index.json'
 if p.exists():
  prev=json.loads(p.read_text());assert prev['schema']==2 and prev['product']=='ruc-point-history-index' and prev['grid']==g and prev['tileSize']==TILE;old=prev['runs'];assert isinstance(old,list) and len(old)<=LIMIT
  assert all(type(r['run']) is int and r['run']<=r['generated']<=now+60 and r['run']<=now and r['bytes']>0 and set(r['fields'])<=set(FIELDS) and r['tileCount']==len(paths(g,r['run'])) and validate_maps(r) for r in old)
  assert all(a['run']<b['run'] for a,b in zip(old,old[1:]))
  if prev.get('mapBackfillVersion')==1:backfill_info={k:prev[k] for k in ('mapBackfillVersion','mapBackfillIssues') if k in prev}
 if any(r['run']==run for r in old):
  print('Already archived immutable run',run);return False
 extras=root/'history-source.json.gz';gust=None
 if extras.exists():
  q=read(extras);assert q['schema']==1 and q['product']=='ruc-history-map-extras' and q['run']==run and q['generated']==generated and q['grid']==g and set(q['fields'])<= {'cloud','slp','gust'}
  if 'gust' in q['fields']:
   gust=q.get('gust');assert gust and gust['intervalMinutes'] in (0,60) and dt.datetime.fromisoformat(gust['valid']).timestamp()==run and dt.datetime.fromisoformat(gust['run']).timestamp()==run-gust['intervalMinutes']*60
  m['fields'].update(q['fields'])
 arrays={k:np.frombuffer(base64.b64decode(v,validate=True),dtype='<i2').reshape(ny,nx) for k,v in m['fields'].items() if k in FIELDS};assert 'temp2' in arrays
 files=[];size=0
 for y in range(0,ny,TILE):
  for x in range(0,nx,TILE):
   name=f'history-{run}-{x//TILE}-{y//TILE}.json.gz';p=root/name;tile=dict(g,nx=min(TILE,nx-x),ny=min(TILE,ny-y),west=g['west']+x*g['step'],south=g['south']+y*g['step'])
   values={k:pack(a[y:y+TILE,x:x+TILE].copy()) for k,a in arrays.items()};write(p,dict(schema=2,product='ruc-point-history',grid=tile,run=run,generated=generated,fields=values,**({'gust':gust} if gust else {})));size+=p.stat().st_size;files.append(name)
 new=dict(run=run,generated=generated,fields=sorted(arrays),bytes=size,tileCount=len(files),coverage={k:int(np.count_nonzero(a!=g['missing'])) for k,a in arrays.items()},**({'gust':gust} if gust else {}))
 retained=sorted([r for r in old if now-r['run']<=MAX_AGE]+[new],key=lambda r:r['run'])[-LIMIT:]
 assert sum(r['bytes'] for r in retained)<MAX_BYTES
 expired=[name for r in old if r['run'] not in {v['run'] for v in retained} for name in paths(g,r['run'])+map_paths(r)]
 # Optional map views are the exact same validated source as point tiles.
 # Preserve the point archive's byte reservation and discard older optional
 # maps first if necessary; never delete existing point coverage for a view.
 maps={}
 for k in MAP_FIELDS:
  if k not in arrays:continue
  name=map_name(run,k);p=root/name
  write(p,dict(schema=1,product='ruc-history-map',grid=g,run=run,generated=generated,field=k,values=pack(arrays[k]),**({'gust':gust} if k=='gust' else {})))
  raw=p.read_bytes()
  if len(raw)>MAX_MAP_BYTES:p.unlink();continue
  maps[k]={'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()}
 if maps:new['maps']=maps
 while sum(r['bytes']+map_bytes(r) for r in retained)>=MAX_BYTES:
  r=next((r for r in retained if r.get('maps')),None);assert r is not None
  for name in map_paths(r):
   if r is new:(root/name).unlink()
   else:expired.append(name)
  r.pop('maps')
 assert all(validate_maps(r) for r in retained)
 if 'mapBackfillIssues' in backfill_info:backfill_info['mapBackfillIssues']=[i for i in backfill_info['mapBackfillIssues'] if i.get('run') in {r['run'] for r in retained}]
 (root/'expired.txt').write_text(''.join(f'{name}\n' for name in expired));(root/'index.json').write_text(json.dumps(dict(schema=2,product='ruc-point-history-index',grid=g,tileSize=TILE,runs=retained,valid=retained[-1]['run'],generated=retained[-1]['generated'],**backfill_info),separators=(',',':')))
 print('New compressed bytes:',size,'retained bytes:',sum(r['bytes']+map_bytes(r) for r in retained),'expired paths:',len(expired));return True
def materialize_history_fields(root,g,r,keys):
 """Reassemble the exact stored original cells, never interpolate a gap."""
 nx,ny=g['nx'],g['ny'];run=r['run'];gust=r.get('gust')
 assert 'temp2' in r['fields'] and set(r['fields'])<=set(FIELDS) and r['tileCount']==len(paths(g,run))
 if 'gust' in r['fields']:
  assert gust and gust['intervalMinutes'] in (0,60) and dt.datetime.fromisoformat(gust['valid']).timestamp()==run and dt.datetime.fromisoformat(gust['run']).timestamp()==run-gust['intervalMinutes']*60
 arrays={k:np.full((ny,nx),g['missing'],dtype='<i2') for k in keys};size=0
 for y in range(0,ny,TILE):
  for x in range(0,nx,TILE):
   p=root/f'history-{run}-{x//TILE}-{y//TILE}.json.gz';d=read(p);size+=p.stat().st_size
   tile=dict(g,nx=min(TILE,nx-x),ny=min(TILE,ny-y),west=g['west']+x*g['step'],south=g['south']+y*g['step'])
   assert d['schema']==2 and d['product']=='ruc-point-history' and d['run']==run and d['generated']==r['generated'] and d['grid']==tile and set(d['fields'])==set(r['fields']) and d.get('gust')==gust
   for k in keys:
    a=np.frombuffer(base64.b64decode(d['fields'][k],validate=True),dtype='<i2').reshape(tile['ny'],tile['nx'])
    lo,hi=(-800,600) if k=='temp2' else (0,3000)
    assert np.all((a==g['missing'])|((a>=lo)&(a<=hi)))
    arrays[k][y:y+tile['ny'],x:x+tile['nx']]=a
 assert size==r['bytes'] and all(int(np.count_nonzero(a!=g['missing']))==r['coverage'][k] for k,a in arrays.items())
 return arrays

def backfill(root,now):
 """One bounded repair of the existing archive; do not mutate any point tile."""
 p=root/'index.json';d=json.loads(p.read_text());g=d['grid'];runs=d['runs']
 if d.get('mapBackfillVersion')==1:return False
 assert d['schema']==2 and d['product']=='ruc-point-history-index' and d['tileSize']==TILE and g['step']==.02 and g['scale']==.1 and g['missing']==-32768
 assert 0<g['nx']*g['ny']<=2000000 and 0<len(runs)<=LIMIT and all(a['run']<b['run'] for a,b in zip(runs,runs[1:]))
 assert all(type(r['run']) is int and r['run']<=r['generated']<=now+60 and r['run']<=now and r['bytes']>0 and validate_maps(r) for r in runs)
 budget=MAX_BYTES-sum(r['bytes']+map_bytes(r) for r in runs);assert budget>0
 made=0;issues=[]
 for r in reversed(runs):
  if now-r['run']>MAX_AGE:continue
  keys=[k for k in MAP_FIELDS if k in r['fields'] and k not in r.get('maps',{})]
  if not keys:continue
  try:arrays=materialize_history_fields(root,g,r,keys)
  except (ValueError,TypeError,KeyError,OSError,AssertionError) as e:
   issues.append({'run':r['run'],'reason':'invalid or incomplete original point tiles'});print('Backfill refused source run',r['run'],type(e).__name__,flush=True);continue
  for k,a in arrays.items():
   out=root/map_name(r['run'],k)
   # Existing descriptor-less objects are not silently replaced.
   assert not out.exists()
   write(out,dict(schema=1,product='ruc-history-map',grid=g,run=r['run'],generated=r['generated'],field=k,values=pack(a),**({'gust':r.get('gust')} if k=='gust' else {})))
   raw=out.read_bytes()
   if len(raw)>MAX_MAP_BYTES or len(raw)>=budget:
    out.unlink();issues.append({'run':r['run'],'field':k,'reason':'optional map byte limit'});continue
   r.setdefault('maps',{})[k]={'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()};budget-=len(raw);made+=1
 assert all(validate_maps(r) for r in runs) and sum(r['bytes']+map_bytes(r) for r in runs)<MAX_BYTES
 d['mapBackfillVersion']=1;d['mapBackfillIssues']=issues
 p.write_text(json.dumps(d,separators=(',',':')))
 print('Historical maps backfilled:',made,'issues:',len(issues),'retained bytes:',MAX_BYTES-budget,flush=True)
 return True

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('directory',type=Path);p.add_argument('--backfill',action='store_true');args=p.parse_args()
 (backfill if args.backfill else archive)(args.directory,int(time.time()))
