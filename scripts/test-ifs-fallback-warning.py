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
