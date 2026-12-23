import datetime as dt,runpy
from pathlib import Path
s=runpy.run_path(str(Path(__file__).with_name('ingest-mobile-warnings.py')))
f=s['load_warning_model'];g=f.__globals__
now=int(dt.datetime(2026,12,22,22,tzinfo=dt.timezone.utc).timestamp());old=now-22*3600;new=old+12*3600
iso=lambda t:dt.datetime.fromtimestamp(t,dt.timezone.utc).isoformat()
full=list(range(0,145,3))+list(range(150,361,6));spec=('IFS','ifs-de',24)
def meta(run,step=.25,hours=full,source='ifs-fallback-de'):
 return dict(schema=2,model='IFS',run=iso(run),grid={'step':step},sourceProduct=source,sourceResolutionDegrees=step,hours=hours)
def trial(primary,alt,fallback_meta,expected):
 calls=[]
 def load(name,branch,max_age,t,ends,require_complete=False):
  calls.append((name,branch,require_complete));assert max_age==24
  if branch=='ifs-de':
   if primary is None:raise ValueError('primary unavailable')
   return dict(model=name,run=primary,step=.1,sourceProduct=branch)
  if branch=='ifs-fallback-de':
   assert require_complete
   if alt is None:raise ValueError('incomplete')
   return dict(model=name,run=alt,step=.25,sourceProduct=branch)
  assert branch=='ifs-short-de' and require_complete
  return dict(model=name,run=new,step=.1,sourceProduct=branch)
 g['load_model']=load;g['read']=lambda url:fallback_meta
 result=f(spec,now,[]);assert result['sourceProduct']==expected,(result,calls)
 assert len([c for c in calls if c[1]==expected])==1
 return calls
assert trial(new,new,meta(new),'ifs-de')==[('IFS','ifs-de',False)]
assert trial(old,new,meta(new),'ifs-fallback-de')==[('IFS','ifs-de',False),('IFS','ifs-fallback-de',True)]
trial(old,None,meta(new),'ifs-de')
trial(None,new,meta(new),'ifs-fallback-de')
trial(None,None,meta(new),'ifs-short-de')
for m in [meta(new,.1),meta(new,hours=full[:-1]),meta(new,source='wrong'),meta(now-25*3600),meta(now+1),{}]:trial(old,new,m,'ifs-de')
called=[];g['load_model']=lambda *args,**kw:called.append(args) or {'model':'GFS'};g['read']=lambda _:(_ for _ in ()).throw(AssertionError('unrelated fallback read'));assert f(('GFS','gfs-de',24),now,[])=={'model':'GFS'} and len(called)==1
print('PASS: warning IFS fallback only one family; native same-cycle priority; invalid/partial fallback retained primary or short; no GFS change')

# Newer short fallback uses exact 06/18 UTC cycles and available contiguous horizon.
import numpy as np, base64
short_run=now-4*3600
short_hours=list(range(0,145,3));short90=short_hours[:31]
def short_meta(branch,run=short_run,lead=144,step=None):
 step=(.25 if 'fallback' in branch else .1) if step is None else step
 return dict(schema=2,model='IFS',run=iso(run),generated=iso(now),grid={'step':step},sourceProduct=branch,sourceResolutionDegrees=step,hours=list(range(0,lead+1,3)))
valid=g['valid_ifs_short_manifest'];assert valid(short_meta('ifs-short-fallback-de'),'ifs-short-fallback-de',now,24)
assert valid(short_meta('ifs-short-fallback-de',lead=90),'ifs-short-fallback-de',now,24)
for bad in [short_meta('ifs-short-fallback-de',lead=87),short_meta('ifs-short-fallback-de',lead=147),short_meta('ifs-short-fallback-de',step=.1),short_meta('ifs-short-fallback-de',run=short_run+3600),short_meta('ifs-short-fallback-de',run=short_run-24*3600)]:assert not valid(bad,'ifs-short-fallback-de',now,24)
bad=short_meta('ifs-short-fallback-de');bad['hours'].remove(30);assert not valid(bad,'ifs-short-fallback-de',now,24)
bad=short_meta('ifs-short-fallback-de');bad['generated']=iso(now+301);assert not valid(bad,'ifs-short-fallback-de',now,24)
metas={'ifs-short-de':short_meta('ifs-short-de',lead=90),'ifs-short-fallback-de':short_meta('ifs-short-fallback-de')}
loads=[]
def source_read(url):
 for b,m in metas.items():
  if url.endswith(b+'/index.json'):return m
 raise FileNotFoundError(url)
def source_load(name,branch,max_age,t,ends,require_complete=False):
 loads.append(branch)
 if branch=='ifs-de':return dict(model=name,run=now-10*3600,step=.1,sourceProduct=branch,fields={})
 if branch=='ifs-short-de':return dict(model=name,run=short_run,step=.1,sourceProduct=branch,fields={})
 if branch=='ifs-short-fallback-de':return dict(model=name,run=short_run,step=.25,sourceProduct=branch,fields={})
 raise AssertionError(branch)
g['read']=source_read;g['load_model']=source_load
combined=f(spec,now,[]);sources=g['expand_warning_sources']([combined]);assert [m['sourceProduct'] for m in sources]==['ifs-de','ifs-short-de','ifs-short-fallback-de']
assert loads==['ifs-de','ifs-short-de','ifs-short-fallback-de']
metas['ifs-short-de']=short_meta('ifs-short-de',lead=144);loads.clear();combined=f(spec,now,[])
assert [m['sourceProduct'] for m in g['expand_warning_sources']([combined])]==['ifs-de','ifs-short-de'];assert 'ifs-short-fallback-de' not in loads
# Real warning build (tiny grid): no cumulative difference may span sources.
# Intentionally offset running totals between runs; a mixed boundary would invent or lose rain.
g['GRID']=dict(west=5.5,south=47.,step=.02,nx=2,ny=2);g['N']=4
ends=[10800,21600,32400,43200]
def fields(steps,base):
 out={}
 for i,e in enumerate(steps):
  for k,v in dict(temp2=8,gust=60,ww=61,rainTotal=base+i*25,orog=100).items():out[e,k]=np.full(4,v,np.float32)
 return out
long=dict(model='IFS',sourceProduct='ifs-de',run=0,step=.1,fields=fields([0,*ends],0))
native=dict(model='IFS',sourceProduct='ifs-short-de',run=1,step=.1,fields=fields([0,*ends[:2]],100))
coarse=dict(model='IFS',sourceProduct='ifs-short-fallback-de',run=1,step=.25,fields=fields([0,*ends[:3]],5))
variants=[long,native,coarse];assert [g['warning_model_indices'](variants,e) for e in ends]==[[1],[1],[2],[0]]
assert g['warning_model_indices'](variants,ends[-1]+10800)==[]
pkt=g['build'](0,variants,ends,near_hours=48);assert len(pkt['models'])==1 and pkt['models'][0]['model']=='IFS'
assert [p['ifsSource']['sourceProduct'] for p in pkt['periods']]==['ifs-short-de','ifs-short-de','ifs-short-fallback-de','ifs-de']
# One IFS vote, unaltered severity rules; coarse third window uses its own 25 mm increment.
for row in pkt['periods']:
 assert base64.b64decode(row['layers']['rain'])[0] not in range(11,16)
 assert np.frombuffer(base64.b64decode(row['metrics']['rain']),dtype='<i2')[0]==250
print('PASS: short fallback UTC/resolution/contiguous horizons; same-cycle native preference; coarse extension then main; single IFS vote; no cross-run cumulative rain differences')
