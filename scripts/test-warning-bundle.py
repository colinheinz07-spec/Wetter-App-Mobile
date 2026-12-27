import concurrent.futures,hashlib,io,json,zipfile,collections
from warning_bundle import WarningBundle
from urllib.parse import urlsplit
native=json.dumps({'run':'2026-12-24T00:00:00+00:00','generated':'2026-12-24T06:00:00+00:00'}).encode();meta=json.loads(native)
files={'0-temp2.json.gz':b'temp2','3-gust.json.gz':b'gust'};a=io.BytesIO()
with zipfile.ZipFile(a,'w') as z:
 for n,b in files.items():z.writestr(n,b)
shard=a.getvalue();desc={'schema':1,**meta,'nativeManifestSha256':hashlib.sha256(native).hexdigest(),'shards':[{'file':'000.zip','bytes':len(shard),'sha256':hashlib.sha256(shard).hexdigest(),'members':list(files)}]}
root='https://native.invalid/';count=collections.Counter();payload=shard

def read(url):
 path=urlsplit(url).path;count[path]+=1;return json.dumps(desc).encode() if path.endswith('/index.json') else payload
bundle=WarningBundle(read,root,native,files)
with concurrent.futures.ThreadPoolExecutor(10) as exe:res=list(exe.map(bundle.packet,list(files)*10))
assert res==list(files.values())*10 and count['/warning-bundle/000.zip']==1
try:WarningBundle(read,root,native,['9-temp2.json.gz']);raise AssertionError('missing field accepted')
except ValueError:pass
bad=WarningBundle(read,root,native,files);payload=shard[:-1]+bytes([shard[-1]^1]);before=count['/warning-bundle/000.zip']
for name in files:
 try: bad.packet(name);raise AssertionError('corruption accepted')
 except ValueError:pass
assert count['/warning-bundle/000.zip']==before+1
try:WarningBundle(read,root,native+b' ',files);raise AssertionError('different native manifest accepted')
except ValueError:pass
print('Warning bundle: concurrent single download, byte equality, corrupt shard, missing member and generation rejection passed')

# A 429 must not cause hundreds of legacy requests. One retry at most, and
# never retry before a longer Retry-After has elapsed.
import importlib.util,urllib.error,os
from pathlib import Path
spec=importlib.util.spec_from_file_location('ingest',Path(__file__).with_name('ingest-mobile-warnings.py'));ingest=importlib.util.module_from_spec(spec);spec.loader.exec_module(ingest)
calls=[];waits=[];ingest.time.sleep=waits.append

def limited(url):
 calls.append(url)
 if len(calls)==1:raise urllib.error.HTTPError(url,429,'rate limited',{'Retry-After':'4'},None)
 return b'valid bytes'
ingest.read_bytes=limited
assert ingest.read_bulk_bytes('https://native.invalid/x')==b'valid bytes' and len(calls)==2 and waits==[4]
calls.clear();waits.clear()
def long_limit(url):
 calls.append(url);raise urllib.error.HTTPError(url,429,'rate limited',{'Retry-After':'120'},None)
ingest.read_bytes=long_limit
try:ingest.read_bulk_bytes('https://native.invalid/x');raise AssertionError('429 hidden')
except urllib.error.HTTPError:pass
assert len(calls)==1 and waits==[]
print('Rate-limit backoff bounded; long Retry-After not ignored')

# One original shard can account for dozens of field-specific failures.
# Deferred retry is shard-scoped, bounded, and honours the provider.
payload=shard
for retry_after,repeat in [('1',False),('60',False),('1',True)]:
    requests=[];delays=[]
    def transient(url):
        requests.append(url)
        if len(requests)==1 or repeat:raise urllib.error.HTTPError(url,429,'rate limited',{'Retry-After':retry_after},None)
        return shard
    b=WarningBundle(read,root,native,files,read_shard_bytes=transient)
    for name in files:
        try:b.packet(name);raise AssertionError('429 hidden')
        except urllib.error.HTTPError:pass
    assert len(requests)==1
    pending=b.retry_failed(pause=delays.append)
    if retry_after=='60':
        assert not pending and not delays and len(requests)==1
        continue
    assert pending==set(files) and delays==[1]
    for name in files:
        try:assert b.packet(name)==files[name];assert not repeat
        except urllib.error.HTTPError:assert repeat
    assert len(requests)==2 and not b.retry_failed(pause=delays.append)
corrupt=WarningBundle(read,root,native,files,read_shard_bytes=lambda _:b'bad')
try:corrupt.packet(next(iter(files)));raise AssertionError('corruption accepted')
except ValueError:pass
assert not corrupt.retry_failed(pause=lambda _:None)
print('PASS one deferred shard retry after all initial readers; no retry on corruption, long delay or repeated 429')

# Actual 18Z D2-DE 26 Dec 20:47: source shard 009.zip (45 fields,
# 8343886 bytes) caused TimeoutError, leaving 553/598 fields. Retry an
# exact shard rather than every field; keep the timeout budget one per bundle.
for err in (TimeoutError('The read operation timed out'),urllib.error.URLError(TimeoutError('connect timeout'))):
    requests=[];delays=[]
    def transient(url):
        requests.append(url)
        if len(requests)==1:raise err
        return shard
    b=WarningBundle(read,root,native,files,read_shard_bytes=transient)
    for name in files:
        try:b.packet(name);raise AssertionError('timeout hidden')
        except (TimeoutError,urllib.error.URLError):pass
    assert len(requests)==1 and b.retry_failed(pause=delays.append)==set(files) and delays==[3]
    assert all(b.packet(name)==files[name] for name in files)
    assert len(requests)==2 and not b.retry_failed(pause=delays.append)
# Multiple failed shards are still bounded to one timeout retry per model.
# The two-field group is preferred over a single field, without raw fanout.
from unittest.mock import patch
synthetic=WarningBundle(read,root,native,files,read_shard_bytes=lambda _:shard)
synthetic.groups={'000.zip':{'members':['0-temp2.json.gz']},'001.zip':{'members':['0-temp2.json.gz','1-temp2.json.gz']}}
synthetic.locks={n:__import__('threading').Lock() for n in synthetic.groups}
synthetic.needed={'0-temp2.json.gz','1-temp2.json.gz'}
synthetic.failures={n:TimeoutError() for n in synthetic.groups}
assert synthetic.retry_failed(pause=lambda _:None)==synthetic.needed
assert synthetic.retried=={'001.zip'}
assert not synthetic.retry_failed(pause=lambda _:None) and '000.zip' in synthetic.failures
# Unknown OS failures or bad packet bytes do not grant an extra retry.
broken=WarningBundle(read,root,native,files,read_shard_bytes=lambda _:(_ for _ in ()).throw(IOError('other I/O')))
try:broken.packet(next(iter(files)));raise AssertionError('IO hidden')
except IOError:pass
assert not broken.retry_failed(pause=lambda _:None)
print('PASS bounded exact read-timeout recovery; no extra retries for corruption/unknown IO and no raw field fanout')


# Moving branch/invalid metadata never trigger a legacy stampede.
import numpy as np,base64,gzip,os,io,zipfile,hashlib,json,urllib.error
from unittest.mock import patch
N=1;grid=dict(west=10.,south=47.,step=.02,nx=1,ny=1)
def native(run):
 return json.dumps(dict(schema=2,model='ICON-D2',run=run,generated=run,hours=[0],frames={'0':['temp2']},grid=dict(grid,missing=-32768),scales={'temp2':.1})).encode()
old=native('2026-12-24T09:00:00+00:00');new=native('2026-12-24T12:00:00+00:00')
def fixture(n,value):
 m=json.loads(n);p=dict(schema=2,run=m['run'],generated=m['generated'],hour=0,field='temp2',values=base64.b64encode(np.array([value*10],dtype='<i2').tobytes()).decode())
 buf=io.BytesIO()
 with zipfile.ZipFile(buf,'w',compression=zipfile.ZIP_STORED) as z:z.writestr('0-temp2.json.gz',gzip.compress(json.dumps(p).encode()))
 b=buf.getvalue();desc=dict(schema=1,run=m['run'],generated=m['generated'],nativeManifestSha256=hashlib.sha256(n).hexdigest(),shards=[dict(file='000.zip',bytes=len(b),sha256=hashlib.sha256(b).hexdigest(),members=['0-temp2.json.gz'])])
 return json.dumps(desc).encode(),b,p
desc,shard,packet=fixture(new,7);old_desc,_,_=fixture(old,3)
now=ingest.timestamp(json.loads(new)['run']);ends=[ingest.timestamp(json.loads(old)['run']),now]
for mode in ('branch_switch','persistent','malformed','incomplete','mismatch_then_404','legacy'):
 calls=[]
 def rb(u):
  if '/warning-bundle/index.json' in u:
   calls.append('bundle')
   if mode=='legacy' or mode=='mismatch_then_404' and calls.count('bundle')>=2:raise urllib.error.HTTPError(u,404,'missing',{},None)
   if mode=='malformed':return b'garbage'
   if mode=='incomplete':return json.dumps({**json.loads(desc),'shards':[]}).encode()
   if mode=='persistent':return old_desc
   return desc
  calls.append('native')
  if mode in ('branch_switch','mismatch_then_404'):return old if calls.count('native')==1 else new
  return new
 def raw(u):
  calls.append('raw-field');assert mode=='legacy','raw field fanout forbidden';return packet
 def shardread(u):calls.append('shard');return shard
 with patch.multiple(ingest,N=N,GRID=grid,read_bulk_bytes=rb,read=raw,read_bytes=shardread),patch.dict(os.environ,{'WETTERNAH_WARNING_BUNDLE':'1'}):
  if mode in ('branch_switch','legacy'):
   v=ingest.load_model('ICON-D2','icon-d2-de',18,now,ends)
   assert len(v['fields'])==1 and abs(next(iter(v['fields'].values()))[0]-7)<1e-5
  else:
   try:ingest.load_model('ICON-D2','icon-d2-de',18,now,ends);raise AssertionError('invalid bundle accepted')
   except (ValueError,urllib.error.HTTPError):pass
 assert calls.count('native')<=2 and calls.count('bundle')<=2
 assert calls.count('raw-field')==(1 if mode=='legacy' else 0)
 print('PASS coherent generation guard',mode,calls)

# Nested model/field executors share one network budget. The mock server
# models a finite connection limit and verifies original response identity,
# including exception release; no extra retries or network requests.
import threading,time
spec=importlib.util.spec_from_file_location('budget_ingest',Path(__file__).with_name('ingest-mobile-warnings.py'));budget_ingest=importlib.util.module_from_spec(spec);spec.loader.exec_module(budget_ingest)
active=0;peak=0;started=0;mu=threading.Lock();first=threading.Event()
class Response:
 def __init__(self,url):self.url=url
 def __enter__(self):return self
 def __exit__(self,*args):
  global active
  with mu:active-=1
 def read(self):
  assert first.wait(5),'concurrency test did not reach expected parallelism'
  if '/throw/' in self.url:raise IOError('simulated read failure')
  return self.url.encode()
def mock_open(req,timeout):
 global active,peak,started
 assert timeout==30
 with mu:
  active+=1;started+=1;peak=max(peak,active)
  if active==4:first.set()
  assert active<=4,'network fanout exceeded process budget'
 return Response(req.full_url)
def task(i):
 url=f'https://native.invalid/{"throw" if i%7==0 else "ok"}/{i}'
 try:return budget_ingest.read_bytes(url)==url.encode()
 except IOError:return i%7==0
with patch.object(budget_ingest.urllib.request,'urlopen',mock_open):
 with concurrent.futures.ThreadPoolExecutor(30) as ex:assert all(ex.map(task,range(40)))
stats=budget_ingest.warning_http_stats()
assert (active,peak,started)==(0,4,40)
assert (stats['limit'],stats['maxInFlight'],stats['requests'],stats['inFlight'])==(4,4,40,0)
print('PASS: shared HTTP budget, 40 requests, four maximum in-flight, all original results and exception permits preserved')

# 26 Dec 01:41Z upstream raw GitHub max_conn incident: failed requests
# persisted for >8s; a 1/3s retry can be inside the same transient outage.
# Test uses an explicit synthetic 9s outage, NOT a provider availability claim.
from warning_bundle import warning_retry_delay
max_conn='Backend.max_conn reached'
def http(code,reason,header=None):
 return urllib.error.HTTPError('https://native.invalid/x',code,reason,{} if header is None else {'Retry-After':header},None)
for header,expected in [(None,12),('1',12),('4',12),('12',12),('14',14),('16',None),('120',None),('invalid',None),('NaN',None),('inf',None),('-1',None)]:
 assert warning_retry_delay(http(503,max_conn,header))==expected
assert warning_retry_delay(http(503,'Service unavailable'))==3
assert warning_retry_delay(http(503,'Service unavailable','1'))==1
assert warning_retry_delay(http(429,'rate limited','4'))==4
assert warning_retry_delay(http(404,'missing')) is None

for header,outage,delay in [('1',9,12),('14',9,14),('16',9,None),('1',100,12)]:
 clock=[0];requests=[];waits=[]
 def wait(seconds):
  waits.append(seconds);clock[0]+=seconds
 def during_outage(url):
  requests.append((url,clock[0]))
  if clock[0]<outage:raise http(503,max_conn,header)
  return b'current manifest'
 # A retry changes only the attempted request's pause; no other reader is gated.
 with patch.multiple(ingest,read_bytes=during_outage),patch.object(ingest.time,'sleep',wait):
  try:
   assert ingest.read_bulk_bytes('https://native.invalid/manifest')==b'current manifest'
   assert delay is not None and outage<=delay
  except urllib.error.HTTPError:assert delay is None or outage>delay
 assert len(requests)==(1 if delay is None else 2) and waits==([] if delay is None else [delay])
 # One affected ZIP accounts for every member; still exactly 1 initial and
 # at most 1 retry, no raw-field fanout or restart of successful shards.
 clock[0]=0;requests.clear();waits.clear()
 current_desc,current_shard,_=fixture(new,7)
 current_fields=['0-temp2.json.gz']
 def meta_read(url):return current_desc
 def shard_read(url):
  requests.append((url,clock[0]))
  if clock[0]<outage:raise http(503,max_conn,header)
  return current_shard
 b=WarningBundle(meta_read,root,new,current_fields,read_shard_bytes=shard_read)
 try:b.packet(current_fields[0]);raise AssertionError('503 hidden')
 except urllib.error.HTTPError:pass
 pending=b.retry_failed(pause=wait)
 if delay is not None:
  assert pending==set(current_fields)
  try:
   assert b.packet(current_fields[0]);assert outage<=delay
  except urllib.error.HTTPError:assert outage>delay
 assert len(requests)==(1 if delay is None else 2) and waits==([] if delay is None else [delay])
 assert not b.retry_failed(pause=wait)
print('PASS: observed max_conn retry floor, bounded one retry, provider delay, no raw fanout and no change to ordinary 503/429/404 control')

# 26 Dec 03:01Z real incident: the branch was published at 02:57:58Z,
# but an unversioned native index + matching old bundle could remain cached.
# Replay coherent old versus current generation on the exact consumer path;
# data here are synthetic one-cell fixtures, not a meteorological replay.
from urllib.parse import urlsplit
n_old,n_new=old,new
old_meta,old_zip,_=fixture(n_old,3)
new_meta,new_zip,_=fixture(n_new,7)
now=ingest.timestamp(json.loads(n_new)['run']);cycle=now//300
for fresh in (False,True):
 requests=[]
 def read_cycle(url):
  requests.append(url);parsed=urlsplit(url)
  if parsed.path.endswith('/warning-bundle/index.json'):
   assert parsed.query in ('v='+json.loads(n_old)['generated'],'v='+json.loads(n_new)['generated'])
   return new_meta if parsed.query.endswith(json.loads(n_new)['generated']) else old_meta
  if parsed.path.endswith('/index.json'):
   assert parsed.query==('warning-cycle='+str(cycle) if fresh else '')
   return n_new if parsed.query else n_old
  assert parsed.path.endswith('/warning-bundle/000.zip')
  return new_zip if parsed.query.endswith(json.loads(n_new)['generated']) else old_zip
 def forbidden_read(url):raise AssertionError('legacy fanout during coherent cycle: '+url)
 with patch.multiple(ingest,N=1,GRID=grid,read_bulk_bytes=read_cycle,read_bytes=read_cycle,read=forbidden_read),patch.dict(os.environ,{'WETTERNAH_WARNING_BUNDLE':'1'}):
  if fresh:result=ingest.load_model('ICON-D2','icon-d2-de',18,now,ends)
  else:
   # Historical URL shape changed only for the small mutable index.
   with patch.object(ingest,'native_manifest_url',lambda root,now,coherence_retry=False:root+'index.json'):
    result=ingest.load_model('ICON-D2','icon-d2-de',18,now,ends)
  expected=7 if fresh else 3
  assert len(result['fields'])==1 and np.isclose(next(iter(result['fields'].values()))[0],expected)
  assert result['run']==ingest.timestamp(json.loads(n_new if fresh else n_old)['run'])
 assert len(requests)==3 and len(set(requests))==3,'no added metadata/bundle/shard request'
# Stable cycle key shared across an entire five-minute UTC bucket; existing
# single coherence recovery has a separate URL. Legacy route unchanged.
with patch.dict(os.environ,{'WETTERNAH_WARNING_BUNDLE':'1'}):
 t=300*cycle
 for ofs in (0,1,299):assert ingest.native_manifest_url(root,t+ofs)==root+'index.json?warning-cycle='+str(cycle)
 assert ingest.native_manifest_url(root,t+300)==root+'index.json?warning-cycle='+str(cycle+1)
 assert ingest.native_manifest_url(root,t+5,True)==root+'index.json?coherence='+str(t+5)
 probes=[]
 def probe(url):probes.append(url);raise FileNotFoundError('fixture no fallback')
 def primary(name,branch,max_age,now,ends,require_complete=False):return {'model':name,'run':now-3600,'sourceProduct':branch}
 with patch.multiple(ingest,load_model=primary,read_bulk_bytes=probe):
  assert ingest.load_warning_model(('IFS','ifs-de',24),t+5,ends)['sourceProduct']=='ifs-de'
 assert probes==[ingest.ROOT+branch+'/index.json?warning-cycle='+str(cycle) for branch in ('ifs-fallback-de','ifs-short-de','ifs-short-fallback-de')]
with patch.dict(os.environ,{'WETTERNAH_WARNING_BUNDLE':'0'}):assert ingest.native_manifest_url(root,now)==root+'index.json'
print('PASS: coherent old versus current five-minute native pointer, exact generation binding, same 3-request plan, bounded shared cache key, original IFS probe count and legacy route')

# IFS eligibility probes and field loads share exact native-manifest bytes. A
# transient 503 on a probe gets the same bounded retry, not an unlogged miss.
import datetime as dt
now=int(dt.datetime(2026,12,27,2,tzinfo=dt.timezone.utc).timestamp()); run=now-8*3600
iso=lambda t:dt.datetime.fromtimestamp(t,dt.timezone.utc).isoformat()
short='ifs-short-fallback-de';native_short='ifs-short-de';calls=[];loads=[]
metadata=dict(schema=2,model='IFS',run=iso(run),generated=iso(now),grid={'step':.25},sourceProduct=short,sourceResolutionDegrees=.25,hours=list(range(0,145,3)))
# Preserve exact formatting (the warning bundle binds to byte hash).
raw=json.dumps(metadata,indent=2).encode()
def read_probe(url):
 calls.append(url)
 if url!=ingest.native_manifest_url(ingest.ROOT+short+'/',now):raise FileNotFoundError(url)
 if calls.count(url)==1:raise urllib.error.HTTPError(url,503,'Backend.max_conn reached',{},None)
 return raw
def load_probe(name,branch,max_age,t,ends,require_complete=False,**kw):
 loads.append((branch,kw))
 if branch=='ifs-de':raise ValueError('primary unavailable')
 assert branch==short and require_complete and kw['_native_bytes'] is raw
 return dict(model=name,run=run,step=.25,sourceProduct=branch)
with patch.dict(os.environ,{'WETTERNAH_WARNING_BUNDLE':'1'}),patch.multiple(ingest,read_bytes=read_probe,load_model=load_probe):
 assert ingest.load_warning_model(('IFS','ifs-de',24),now,[])['sourceProduct']==short
assert len(calls)==4 and len(loads)==2 and sum(ingest.ROOT+short+'/' in u for u in calls)==2
# Actual bundled load uses the passed native bytes, not another index read.
requests=[]
fixture_now=ingest.timestamp(json.loads(n_new)['run'])
with patch.multiple(ingest,N=1,GRID=grid,read_bulk_bytes=read_cycle,read_bytes=read_cycle,read=forbidden_read),patch.dict(os.environ,{'WETTERNAH_WARNING_BUNDLE':'1'}):
 result=ingest.load_model('ICON-D2','icon-d2-de',18,fixture_now,ends,_native_bytes=n_new)
assert len(requests)==2 and all('/warning-bundle/' in u for u in requests)
assert len(result['fields'])==1 and np.isclose(next(iter(result['fields'].values()))[0],7)
print('PASS: IFS fallback probe retry, exact bytes reused, no redundant native-short read after failed bounded probe')
# Persistent transport failure must remain a real failure; no third attempt,
# no false successful model or bypass of the 24h eligibility constraints.
persistent=[]
def persistent_read(url):
 persistent.append(url);raise urllib.error.HTTPError(url,503,'Backend.max_conn reached',{},None)
with patch.dict(os.environ,{'WETTERNAH_WARNING_BUNDLE':'1'}),patch.multiple(ingest,read_bytes=persistent_read,load_model=load_probe):
 try:ingest.load_warning_model(('IFS','ifs-de',24),now,[]);raise AssertionError('missing data accepted')
 except urllib.error.HTTPError:pass
assert len(persistent)==6 and len(set(persistent))==3
print('PASS: persistent backend failure remains missing; each fallback probe has at most one retry')

# Alternate small metadata transport, independent of the raw CDN.
import importlib.util,os,base64,json,hashlib,io,urllib.error,urllib.request
from unittest.mock import patch
from pathlib import Path
spec=importlib.util.spec_from_file_location('ingest',Path(__file__).with_name('ingest-mobile-warnings.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
root=m.ROOT+'ifs-short-de/';raw=root+'index.json?warning-cycle=1';api=m.alternate_metadata_url(raw)[0]
assert api.endswith('/contents/index.json?ref=generated-native-ifs-short-de')
a=json.dumps({'schema':2,'model':'IFS','run':'2026-12-26T18:00:00+00:00','generated':'2026-12-27T03:04:03+00:00','hours':[0,3,6]}).encode();doc={'path':'index.json','encoding':'base64','type':'file','size':len(a),'sha':hashlib.sha1(f'blob {len(a)}\0'.encode()+a).hexdigest(),'content':base64.b64encode(a).decode()};calls=[];wait=[]
class R(io.BytesIO):
 def __init__(self,d,remaining='50'):super().__init__(json.dumps(d).encode());self.headers={'X-RateLimit-Remaining':remaining}
def api_read(req,timeout):calls.append(req.full_url);assert timeout==12;return R(doc)
def err(code=503,reason='Backend.max_conn reached',after='2'):return urllib.error.HTTPError(raw,code,reason,{'Retry-After':after},None)
def fail(*a):raise err()
with patch.dict(os.environ,{'WETTERNAH_WARNING_METADATA_API':'1'}),patch.object(m,'read_bytes',fail),patch.object(m.time,'sleep',wait.append),patch.object(urllib.request,'urlopen',api_read):
 assert m.read_bulk_bytes(raw)==a and calls==[api] and wait==[12]
 for u,e in ((raw,err(429,'rate limited')),(raw,err(403,'denied')),(raw,err(503,after='60')),(root+'warning-bundle/000.zip',err()),('https://unrelated.invalid/index.json',err())):
  old=len(calls)
  with patch.object(m,'read_bytes',side_effect=e):
   try:m.read_bulk_bytes(u);raise AssertionError('unapproved fallback')
   except urllib.error.HTTPError:pass
  assert len(calls)==old
 with patch.object(m,'read_bytes',side_effect=[err(429,'limited'),err()]):
  old=len(calls)
  try:m.read_bulk_bytes(raw);raise AssertionError('rate limit circumvented')
  except urllib.error.HTTPError:pass
  assert len(calls)==old
 with patch.object(urllib.request,'urlopen',return_value=R({**doc,'sha':'0'*40})):
  try:m.read_bulk_bytes(raw);raise AssertionError('bad API digest accepted')
  except ValueError:pass
 with patch.object(urllib.request,'urlopen',return_value=R(doc,'2')):
  assert m.read_bulk_bytes(raw)==a
 old=len(calls)
 try:m.read_bulk_bytes(raw);raise AssertionError('exhausted API budget accepted')
 except ValueError:pass
 assert len(calls)==old
print('PASS exact bounded official metadata fallback, 429/403/long Retry-After preserved, non-metadata rejected, malformed blob rejected, rate budget stops.')

# Cross-run exact bytes: metadata is always freshly retrieved and pair verified.
import tempfile
import warning_bundle as cache_bundle
from warning_cache_budget import inventory as budget_inventory,eligible as cache_eligible,PREFIX as CACHE_PREFIX,FREE_GUARD,CAP
with tempfile.TemporaryDirectory() as td,patch.dict(os.environ,{'WETTERNAH_WARNING_SHARD_CACHE':td}):
    cache_bundle._cache_used.clear()
    d,z,p=fixture(new,7);names=['0-temp2.json.gz'];calls=collections.Counter()
    def meta_read(_):calls['meta']+=1;return d
    def shard_read(_):calls['shard']+=1;return z
    origin=WarningBundle(meta_read,root,new,names,shard_read)
    original=origin.packet(names[0])
    def outage(_):calls['outage']+=1;raise TimeoutError()
    cached=WarningBundle(meta_read,root,new,names,outage)
    assert cached.packet(names[0])==original and calls=={'meta':2,'shard':1}
    assert cached.cache_hits==1 and cached.cache_misses==0
    digest=hashlib.sha256(z).hexdigest();path=cache_bundle.cache_path(digest)
    path.write_bytes(z[:-1]+bytes([z[-1]^1]))
    recovered=WarningBundle(meta_read,root,new,names,shard_read)
    assert recovered.packet(names[0])==original and calls['shard']==2
    try:WarningBundle(outage,root,new,names,shard_read);raise AssertionError('stale cached metadata admitted')
    except TimeoutError:pass
    try:WarningBundle(meta_read,root,native('2026-12-24T09:00:00+00:00'),names,shard_read);raise AssertionError('old generation admitted')
    except ValueError:pass
    assert cache_bundle.cache_inventory(False) is None
    d=cache_bundle.cache_inventory(True)
    assert d['bytes']==len(z) and d['shards']==1
    marker=Path(td).parent/'inventory-test.json'
    try:
        marker.write_text(json.dumps(d));assert budget_inventory(Path(td),marker)==d
        assert cache_eligible(d,'',0) and not cache_eligible(d,CACHE_PREFIX+d['key'],0)
        assert not cache_eligible(d,'',None) and not cache_eligible(d,'',FREE_GUARD-CAP)
        path.write_bytes(z[:-1]+bytes([z[-1]^1]))
        assert budget_inventory(Path(td),marker) is None
        assert cache_bundle.cache_inventory(True) is None
    finally:
        marker.unlink(missing_ok=True)
        cache_bundle._cache_used.clear()
print('PASS verified exact cross-run shard cache; corruption and metadata failure never admitted, partial run and excess budget never saved')
# Rotation keeps verified current-run entries, prunes only unused exact files,
# and refuses to save if the working set does not fully fit.
with tempfile.TemporaryDirectory() as td,patch.dict(os.environ,{'WETTERNAH_WARNING_SHARD_CACHE':td}),patch.object(cache_bundle,'CACHE_LIMIT',48):
    def make_shard(n):
        b=bytes([n])*16;return dict(sha256=hashlib.sha256(b).hexdigest(),bytes=len(b)),b
    a,b,c,e=[make_shard(i) for i in range(1,5)]
    for i,(s,p) in enumerate((a,b,c)):
        cache_bundle.persist_shard(s,p);os.utime(cache_bundle.cache_path(s['sha256']),(100+i,100+i))
    assert cache_bundle.cached_shard(b[0])==b[1]
    cache_bundle.record_validated_shard(b[0])
    cache_bundle.persist_shard(e[0],e[1]);cache_bundle.record_validated_shard(e[0])
    assert not cache_bundle.cache_path(a[0]['sha256']).exists()
    assert cache_bundle.cache_path(b[0]['sha256']).exists()
    assert sum(x.stat().st_size for x in Path(td).glob('*.zip'))<=48
    result=cache_bundle.cache_inventory(True)
    assert result['bytes']==32 and result['shards']==2
    assert cache_bundle.cache_inventory(True)==result
    cache_bundle._cache_used.clear()
print('PASS bounded shard cache rotation and deterministic content-only inventory keys')
