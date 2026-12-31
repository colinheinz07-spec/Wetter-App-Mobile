import datetime as dt,importlib.util,gzip,json,tempfile,urllib.error
from pathlib import Path
ROOT=Path(__file__).parent; FIX=ROOT/'fixtures/freilingen-phase-20261231'
spec=importlib.util.spec_from_file_location('candidate',ROOT/'ingest-radar-phase.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
def date(s):return dt.datetime.fromisoformat('2026-12-31T'+s+'+00:00')
prior=json.load(gzip.open(FIX/'hymec-0845.json.gz')); exact=json.load(gzip.open(FIX/'hymec-0850.json.gz')); now_packet=json.load(gzip.open(FIX/'hymec-0855.json.gz')); blob=(FIX/'hymec-0850.h5').read_bytes();oldblob=(FIX/'hymec-0845.h5').read_bytes()
class Response:
 def __init__(self,body=b'',status=200,length=1):self.body=body;self.status=status;self.headers={'Content-Length':str(length)}
 def __enter__(self):return self
 def __exit__(self,*args):pass
 def read(self):return self.body

def run(case,*,start='08:51:06',prior=prior,expect=False,n=0,wait=0):
 clock=[date(start)];calls=[];sleep=[]
 def delay(t):sleep.append(t);clock[0]+=dt.timedelta(seconds=t)
 def open_(req,timeout=0):
  calls.append((req.get_method(),req.full_url))
  if req.get_method()=='HEAD':
   if case=='no_ry':raise urllib.error.HTTPError(req.full_url,404,'missing',{},None)
   return Response()
  if case=='ready':return Response(blob)
  if case=='old':return Response(oldblob)
  if case=='corrupt':return Response(b'invalid HDF5')
  if case=='403':raise urllib.error.HTTPError(req.full_url,403,'denied',{},None)
  if case=='429':raise urllib.error.HTTPError(req.full_url,429,'rate limited',{},None)
  if case=='retry-after':raise urllib.error.HTTPError(req.full_url,503,'wait',{'Retry-After':'60'},None)
  if case=='5xx':
   if clock[0]>=date('08:52:12'):return Response(blob)
   raise urllib.error.HTTPError(req.full_url,503,'temporarily unavailable',{},None)
  if case=='timeout':
   if clock[0]>=date('08:52:12'):return Response(blob)
   raise TimeoutError('timed out')
  if case=='recover' and clock[0]>=date('08:52:12'):return Response(blob)
  raise urllib.error.HTTPError(req.full_url,404,'missing',{},None)
 with tempfile.TemporaryDirectory(dir='.') as tmp:
  path=Path(tmp)/'phase.json.gz';m.write_packet(prior,path);old=path.read_bytes()
  got=m.recheck_after_publication(path,clock=lambda:clock[0],sleep=delay,opener=open_)
  assert got==expect,(case,got,calls,sleep);assert len(calls)==n,(case,calls);assert sum(sleep)==wait,(case,sleep)
  if got:assert json.load(gzip.open(path))==exact
  else:assert old==path.read_bytes()
 return calls,sleep
assert run('recover',expect=True,n=3,wait=84)[1]==[84]
run('ready',expect=True,n=2)
run('late',n=3,wait=84)
run('old',n=2)
run('corrupt',n=2)
run('403',n=2)
run('429',n=2)
run('retry-after',n=2)
run('5xx',expect=True,n=3,wait=84)
run('timeout',expect=True,n=3,wait=84)
run('no_ry',n=1)
run('ready',prior=exact,n=0)
run('late',start='08:52:45',n=2)
run('late',start='08:50:01',n=2)
run('late',start='08:55:01',prior=now_packet,n=0)
print('PASS 15 cases: actual source latency replay, immediate availability, missing RY, absent HYMEC, wrong timestamp, bounded wait/no-repeat. Existing snapshot preserved on failures.')
