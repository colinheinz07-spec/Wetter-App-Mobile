import json,runpy,tempfile,time,sys
from pathlib import Path
m=runpy.run_path(str(Path(__file__).with_name('archive-station-history.py')))
build,readgz,load_old,validate,js=m['build'],m['readgz'],m['load_old'],m['validate'],m['js']
now=1798030800
def row(id='a',time=now-3600,lon=7.99,lat=50.99,values=None):return dict(id=id,name=id,lon=lon,lat=lat,height=100,time=time,values=values or {'temp2':-2.1,'visibility':800})
def packet(rows,generated=now):return dict(schema=1,product='DWD-SYNOP-observations',temperatureSensorHeightM=2,generated=generated,rows=rows)
def decode(files):return [r for f in files.values() for r in readgz(f)['rows']]
def reject(fn):
 try:fn()
 except (AssertionError,ValueError,TypeError,KeyError):return
 raise AssertionError('invalid data accepted')
a=build(packet([row()]),[],None,now);old=decode(a[1]);assert len(old)==1 and old[0]['time']==now-3600
b=build(packet([row(values={'temp2':-1.9}),row('b',time=now-7200,lon=8.01)],now+300),old,now,now+300)
rows=decode(b[1]);assert len(rows)==2 and b[0]['valid']==a[0]['valid']
assert next(r for r in rows if r['id']=='a')['values']=={'temp2':-1.9,'visibility':800}
assert build(packet([row()],now),rows,now+300,now+301) is None
c=build(packet([row(values={'temp2':-1.9})],now+600),rows,now+300,now+600)
assert c[0]['tiles']==b[0]['tiles'] and c[0]['valid']==b[0]['valid']
reject(lambda:build(packet([row(lon=8.01)],now+600),rows,now+300,now+600))
reject(lambda:build(packet([row(time=now+601)],now+600),rows,now+300,now+600))
for k,v in [('temp2',True),('temp2',None),('temp2',-32768),('wind',-1),('visibility',-1),('phase',10),('phase',2.5),('freezingPrecipitationReportMinutes',5)]:reject(lambda k=k,v=v:validate(row(values={k:v})))
with tempfile.TemporaryDirectory() as d:
 p=Path(d);(p/'index.json').write_bytes(js(b[0]))
 for k,v in b[1].items():(p/k).write_bytes(v)
 idx,actual=load_old(p,now+600);assert idx==b[0] and sorted(actual,key=lambda r:r['id'])==sorted(rows,key=lambda r:r['id'])
 f=p/next(iter(b[1]));data=f.read_bytes();f.write_bytes(bytes([data[0]^1])+data[1:]);reject(lambda:load_old(p,now+600))
print('PASS: preservation, time, identity, stale/no change, invalid fields, verified tile roundtrip and hash tamper')

# Optional gust provenance remains paired with the specific observation.
# A later correction without explicit reporting interval must not inherit it.
g={**row(values={'gust':8.64}),'gustEvidence':{'durationMinutes':10,'hourlyKmh':9.36}}
gArchived=decode(build(packet([g]),[],None,now)[1])
assert gArchived==[g]
gOther=decode(build(packet([row(values={'temp2':2})],now+300),gArchived,now,now+300)[1])[0]
assert gOther['gustEvidence']==g['gustEvidence'] and gOther['values']['gust']==8.64
gCorrection=decode(build(packet([row(values={'gust':7})],now+600),[gOther],now+300,now+600)[1])[0]
assert 'gustEvidence' not in gCorrection and gCorrection['values']['gust']==7
reject(lambda:validate({**g,'gustEvidence':{'durationMinutes':15}}))
reject(lambda:validate({**g,'gustEvidence':{'hourlyKmh':-1}}))
print('PASS: additive gust window metadata, no stale provenance on corrections')
h={**row(values={'wind':44.28,'winddir':260,'gust':50.76}),'gustEvidence':{'durationMinutes':10,'hourlyKmh':51.12},'windSensorHeightsM':{'wind':27.,'winddir':27.,'gust':27.,'gustHourly':27.}}
hArchived=decode(build(packet([h]),[],None,now)[1]);assert hArchived==[h]
hOther=decode(build(packet([row(values={'temp2':2})],now+300),hArchived,now,now+300)[1])[0]
assert hOther['windSensorHeightsM']==h['windSensorHeightsM']
hWind=decode(build(packet([row(values={'wind':5})],now+600),[hOther],now+300,now+600)[1])[0]
assert hWind['windSensorHeightsM']=={'winddir':27.,'gust':27.,'gustHourly':27.}
hGust=decode(build(packet([row(values={'gust':7})],now+900),[hWind],now+600,now+900)[1])[0]
assert hGust['windSensorHeightsM']=={'winddir':27.} and 'gustEvidence' not in hGust
for height in [-1,0,101,True,None]:
 reject(lambda height=height:validate({**h,'windSensorHeightsM':{'wind':height}}))
reject(lambda:validate({**row(values={'wind':10}),'windSensorHeightsM':{'gustHourly':10}}))
print('PASS: station archive sensor heights, old/partial reports and correction semantics')


# Exercise the exact publication step against a temporary LOCAL bare Git
# repository. No network, source API, GitHub dispatch or credentials.
def test_publish_step():
 import os,subprocess,textwrap
 root=Path(__file__).resolve().parents[1]
 workflow=(root/'.github/workflows/mobile-observations.yml').read_text()
 section=workflow.split('      - name: Retain qualified historical SYNOP point observations\n',1)[1]
 step=textwrap.dedent(section.split('        run: |\n',1)[1].split('\n  doppler:',1)[0])
 with tempfile.TemporaryDirectory(prefix='station-archive-git-') as name:
  base=Path(name);repo=base/'checkout';bare=base/'origin.git'
  subprocess.run(['git','init','--bare','-q',str(bare)],check=True)
  subprocess.run(['git','init','-q',str(repo)],check=True)
  def git(*args):return subprocess.check_output(['git',*args],cwd=repo,text=True).strip()
  git('config','user.name','Local station archive test');git('config','user.email','test@example.invalid');git('remote','add','origin',str(bare))
  (repo/'data').mkdir();(repo/'scripts').mkdir();(repo/'scripts/archive-station-history.py').write_bytes((root/'scripts/archive-station-history.py').read_bytes());(base/'run.sh').write_text(step)
  t=int(time.time())
  def write(value,gen):
   data=packet([row(time=t-3600,values={'temp2':value})],gen)
   (repo/'data/surface-observations.json.gz').write_bytes(__import__('gzip').compress(js(data)))
  def invoke(i):
   tmp=base/f'runner{i}';tmp.mkdir();r=subprocess.run(['bash',str(base/'run.sh')],cwd=repo,env={**os.environ,'RUNNER_TEMP':str(tmp)},capture_output=True,text=True);assert r.returncode==0,(r.stdout,r.stderr)
  def inspect():
   sha=git('ls-remote','--heads','origin','refs/heads/mobile-station-history').split()[0]
   ptr=json.loads(git('show',sha+':publication.json'));assert ptr['snapshot']==git('rev-parse',sha+'^1')
   idx=json.loads(git('show',ptr['snapshot']+':index.json'));assert ptr['generated']==idx['generated']
   return sha,ptr,idx
  write(1,t-30);invoke(1);sha1,ptr1,idx1=inspect()
  write(2,t-20);invoke(2);sha2,ptr2,idx2=inspect()
  assert sha2!=sha1 and idx1['valid']==idx2['valid']==t-3600
  assert ptr1['snapshot']!=ptr2['snapshot'] and git('cat-file','-t',ptr1['snapshot'])=='commit'
  write(9,t-40);invoke(3);assert inspect()[0]==sha2
 print('PASS: actual publication step, local atomic Git lease, stale update did not mutate ref')
test_publish_step()

if len(sys.argv)>1:
 prior=None;old=[]
 for p in sys.argv[1:]:
  d=readgz(Path(p).read_bytes());t=time.monotonic();idx,files=build(d,old,prior,d['generated']);current={(r['id'],r['time']) for r in d['rows']};old=decode(files);prev=sum((r['id'],r['time']) not in current for r in old);prior=d['generated']
  print(p,len(d['rows']),len(old),prev,len(files),sum(map(len,files.values())),round(time.monotonic()-t,3),'seconds')
 print('PASS: real immutable packet replay')
