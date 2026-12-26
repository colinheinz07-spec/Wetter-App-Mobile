"""Lossless archive of already validated DWD SYNOP point reports.
A separate bounded snapshot; no fabricated measurements or gridded analysis."""
import argparse,collections,gzip,hashlib,io,json,math,re,time
from pathlib import Path
AGE=26*3600; LIMIT=180000; CAP=12*1024*1024
FIELDS=dict(temp2=(-65,55),dew=(-80,50),rh2=(0,100),wind=(0,220),winddir=(0,360),slp=(850,1100),cloud=(0,100),visibility=(0,150000),gust=(0,300),snowDepth=(0,1500),phase=(2,11),strong=(0,1),fog=(1,1),fogRime=(1,1),freezingPrecipitationReportMinutes=(0,10))
def fin(x):return type(x) in (int,float) and math.isfinite(x)
def key(r):return r['id'],r['time']
def tile(r):return f"{math.floor(r['lon'])}-{math.floor(r['lat'])}"
def js(d):return json.dumps(d,sort_keys=True,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode()
def sha(b):return hashlib.sha256(b).hexdigest()
def readgz(b,cap=80*1024*1024):
 with gzip.GzipFile(fileobj=io.BytesIO(b)) as f:raw=f.read(cap+1)
 assert len(raw)<=cap
 return json.loads(raw)
def validate(r):
 required={'id','name','lon','lat','height','time','values'};assert required<=set(r)<=required|{'gustEvidence','windSensorHeightsM'}
 assert isinstance(r['id'],str) and 0<len(r['id'])<=128 and isinstance(r['name'],str) and len(r['name'])<=256
 assert all(fin(r[k]) for k in ('lon','lat','height')) and 4<=r['lon']<=17 and 46<=r['lat']<=56 and -100<=r['height']<=3200 and type(r['time']) is int
 assert isinstance(r['values'],dict) and r['values'] and all(k in FIELDS and fin(v) and FIELDS[k][0]<=v<=FIELDS[k][1] for k,v in r['values'].items())
 assert all(k not in r['values'] or type(r['values'][k]) is int for k in ('phase','strong','fog','fogRime','freezingPrecipitationReportMinutes'))
 assert r['values'].get('phase',2) in (2,3,4,5,6,7,8,9,11)
 assert r['values'].get('freezingPrecipitationReportMinutes',0) in (0,10)
 if 'gustEvidence' in r:
  e=r['gustEvidence'];assert isinstance(e,dict) and e and set(e)<={'durationMinutes','hourlyKmh'} and 'gust' in r['values']
  assert 'durationMinutes' not in e or type(e['durationMinutes']) is int and e['durationMinutes'] in (10,30,60)
  assert 'hourlyKmh' not in e or fin(e['hourlyKmh']) and 0<=e['hourlyKmh']<=300
  assert e.get('durationMinutes')!=60 or 'hourlyKmh' not in e or e['hourlyKmh']==r['values']['gust']
 if 'windSensorHeightsM' in r:
  h=r['windSensorHeightsM'];assert isinstance(h,dict) and h and set(h)<={'wind','winddir','gust','gustHourly'}
  assert all(fin(v) and .1<=v<=100 for v in h.values())
  assert all(k in r['values'] for k in h if k!='gustHourly')
  assert 'gustHourly' not in h or 'hourlyKmh' in r.get('gustEvidence',{})
 return r
def encode(t,rows):return gzip.compress(js(dict(schema=1,product='DWD-SYNOP-station-history-tile',tile=t,rows=rows)),compresslevel=5,mtime=0)
def load_old(root,now):
 if not (root/'index.json').exists():
  assert not any(root.iterdir())
  return None,[]
 p=root/'index.json';assert p.stat().st_size<=100000
 m=json.loads(p.read_bytes());assert m['schema']==1 and m['product']=='DWD-SYNOP-station-history-index' and type(m['generated']) is int and type(m['sourcePacketGenerated']) is int and m['sourcePacketGenerated']<=m['generated']<=now+60 and type(m['valid']) is int and m['valid']<=m['sourcePacketGenerated']
 assert isinstance(m['tiles'],dict) and len(m['tiles'])<=154
 assert 0<sum(v['bytes'] for v in m['tiles'].values())<=CAP and 0<sum(v['count'] for v in m['tiles'].values())<=LIMIT
 names={'index.json'};rows=[];seen=set()
 for t,v in m['tiles'].items():
  assert re.fullmatch(r'(?:[4-9]|1[0-7])-(?:4[6-9]|5[0-6])',t) and re.fullmatch('[a-f0-9]{64}',v['sha256']) and v['file']==f"station-{t}-{v['sha256']}.json.gz"
  p=root/v['file'];assert p.is_file() and not p.is_symlink() and p.stat().st_size==v['bytes'] and 0<v['bytes']<=CAP
  b=p.read_bytes();assert sha(b)==v['sha256'];d=readgz(b,16*1024*1024);assert d['schema']==1 and d['product']=='DWD-SYNOP-station-history-tile' and d['tile']==t and len(d['rows'])==v['count']
  for rr in d['rows']:
   r=validate(rr);assert tile(r)==t and m['generated']-AGE<=r['time']<=m['valid'] and key(r) not in seen;seen.add(key(r));rows.append(r)
  names.add(v['file'])
 assert names=={p.name for p in root.iterdir()} and max(r['time'] for r in rows)==m['valid']
 return m,rows
def build(packet,old,prior,now):
 assert packet['schema']==1 and packet['product']=='DWD-SYNOP-observations' and packet['temperatureSensorHeightM']==2 and type(packet['generated']) is int and isinstance(packet['rows'],list) and len(packet['rows'])<=80000
 if prior is not None and packet['generated']<=prior:return None
 assert now-10800<=packet['generated']<=now+60
 start=now-AGE;rows={}
 for rr in old:
  r=validate(rr);assert r['time']<=now
  if r['time']>=start:
   assert key(r) not in rows;rows[key(r)]={**r,'values':dict(r['values'])}
 for rr in packet['rows']:
  r=validate(rr);assert r['time']<=min(now,packet['generated'])
  if r['time']<start:continue
  k=key(r);p=rows.get(k)
  if p:
   assert all(r[a]==p[a] for a in ('lon','lat','height')),('station geometry conflict',k)
   if 'gust' in r['values']:
    p.pop('gustEvidence',None)
    if 'gustEvidence' in r:p['gustEvidence']=r['gustEvidence']
   heights=dict(p.get('windSensorHeightsM',{}))
   for k in ('wind','winddir','gust'):
    if k not in r['values']:continue
    for field in (('gust','gustHourly') if k=='gust' else (k,)):
     heights.pop(field,None)
     if field in r.get('windSensorHeightsM',{}):heights[field]=r['windSensorHeightsM'][field]
   if heights:p['windSensorHeightsM']=heights
   else:p.pop('windSensorHeightsM',None)
   p['values'].update(r['values'])
  else:rows[k]={**r,'values':dict(r['values'])}
 assert rows and len(rows)<=LIMIT
 grouped=collections.defaultdict(list)
 for r in sorted(rows.values(),key=lambda x:(x['time'],x['id'])):grouped[tile(r)].append(r)
 out={};entries={}
 for t,rs in grouped.items():
  b=encode(t,rs);h=sha(b);name=f'station-{t}-{h}.json.gz';out[name]=b;entries[t]=dict(file=name,sha256=h,count=len(rs),bytes=len(b))
 assert sum(map(len,out.values()))<=CAP
 return dict(schema=1,product='DWD-SYNOP-station-history-index',generated=now,sourcePacketGenerated=packet['generated'],valid=max(r['time'] for r in rows.values()),tiles=entries),out
def main():
 p=argparse.ArgumentParser();p.add_argument('packet',type=Path);p.add_argument('previous',type=Path);p.add_argument('output',type=Path);a=p.parse_args();now=int(time.time())
 assert a.packet.stat().st_size<=CAP and not a.output.exists()
 old,rows=load_old(a.previous,now);result=build(readgz(a.packet.read_bytes()),rows,old['sourcePacketGenerated'] if old else None,now)
 if result is None:print('station history: older/repeated source packet; unchanged');return
 m,files=result
 if old and old['tiles']==m['tiles']:print('station history: no new or expired observations');return
 a.output.mkdir()
 for name,b in files.items():(a.output/name).write_bytes(b)
 (a.output/'index.json').write_bytes(js(m))
 load_old(a.output,now)
 print('station history',sum(v['count'] for v in m['tiles'].values()),'rows',len(files),'tiles',sum(map(len,files.values())),'compressed bytes','last measurement',m['valid'],'source packet',m['sourcePacketGenerated'])
if __name__=='__main__':main()
