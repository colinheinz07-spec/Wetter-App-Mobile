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
