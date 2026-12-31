"""Actual DWD observational track validation, not a meteorological warning skill score."""
import base64,gzip,hashlib,importlib.util,json,math,pathlib,statistics,xml.etree.ElementTree as ET
here=pathlib.Path(__file__).parent
fixture=here/'fixtures'/'konrad-20261231'
spec=importlib.util.spec_from_file_location('ingest',here/'ingest-storm-tracks.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
encoded=json.loads(gzip.decompress((fixture/'source-1550-1615.json.gz').read_bytes()))
replay=json.loads((fixture/'track-replay-1550-1615.json').read_bytes())
published=json.loads((fixture/'konrad-1605.json').read_bytes())
scans={}
for name,b64 in encoded.items():
 raw=base64.b64decode(b64,validate=True)
 if name=='mcd-original.xml':
  assert hashlib.sha256(raw).hexdigest()=='f997e0ea5d3b3692422a124a11c4f7af912c3051b88bb5ceb439554e0a38fdc9'
  md=json.loads((fixture/'mcd-1605.json').read_bytes())
  snap=md['snapshot']
  assert m.parse_mcd(raw,snap['sourceFile'],snap['sourceLastModifiedAt'],snap['fetchedAt'])==snap
  assert len(snap['objects'])==1 and snap['objects'][0]['sourceIntensity']==1
  continue
 x=ET.fromstring(raw);t=m.epoch(x.findtext('head/metadata/reference_time'))
 assert hashlib.sha256(raw).hexdigest()==replay['sourceSha'][str(t)]
 scans[t]=m.parse_storms(raw,t+300)
 if name=='konrad-160500.xml':
  assert json.dumps(m.parse_storms(raw,published['generated']),sort_keys=True)==json.dumps(published,sort_keys=True)
assert len(scans)==6
assert sorted(scans)==list(range(1798732200,1798733701,300))

def dist(a,b):
 p,q=math.radians(a[1]),math.radians(b[1]);dl=math.radians(b[0]-a[0])
 h=math.sin((q-p)/2)**2+math.cos(p)*math.cos(q)*math.sin(dl/2)**2
 return 6371.0088*2*math.asin(math.sqrt(min(1,h)))

def same_track(c,t0,t1):
 current=c
 for t in range(t0+300,t1+1,300):
  if t not in scans:return None
  matches=[x for x in scans[t]['cells'] if x['id']==c['id'] and len(x['diagnostics']['predecessors'])==1 and x['diagnostics']['predecessors'][0]=={'id':c['id'],'observed':t-300,'probabilityPercent':100.0} and not x['diagnostics']['mergeEvent'] and not x['diagnostics']['splitEvent']]
  if len(matches)!=1:return None
  current=matches[0]
 return current
rows=[];missing=[]
for t,d in sorted(scans.items()):
 for c in d['cells']:
  for fc in c['path']:
   goal=fc['time'];lead=(goal-t)//60
   if goal not in scans or lead not in (5,10,15,20,25):continue
   match=same_track(c,t,goal)
   if not match:
    missing.append(dict(id=c['id'],base=t,valid=goal,lead=lead,reason='continuous source track not available'));continue
   rows.append(dict(id=c['id'],base=t,valid=goal,lead=lead,forecast=fc['point'],observed=match['point'],errorKm=dist(fc['point'],match['point'])))
assert rows==replay['matched']
assert missing==replay['unmatched']
assert len(rows)==20 and len(missing)==12
for lead,count,unmatched in [(5,8,3),(10,6,3),(15,4,2),(20,2,2),(25,0,2)]:
 rs=[r['errorKm'] for r in rows if r['lead']==lead]
 miss=sum(r['lead']==lead for r in missing)
 assert len(rs)==count and miss==unmatched
 print('KONRAD3D',lead,'min;',count,'matched,',miss,'unmatched, center MAE km',round(statistics.mean(rs),3) if rs else None)
print('PASS: independently decoded original six scans and real forecast centroid replay; no association across lost or ambiguous source tracks.')
