"""Observed precipitation intervals for the previous 26 hours (DWD RADOLAN).

RW supplies completed hourly, gauge-adjusted fields. RY fills only the newer
5-minute intervals. Never add overlapping rolling RW windows or forecast data.
All intervals retain exact start/end and the missing mask; values are mm water
equivalent, not snow depth. Resampled nearest neighbour to a geographic grid.
"""
import base64
import concurrent.futures as cf
import datetime as dt
import gzip
import io
import json
import os
from pathlib import Path
import re
import urllib.request
import h5py
import numpy as np
from pyproj import CRS, Transformer

ROOT='https://opendata.dwd.de/weather/radar/radolan/'
PREVIOUS='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/mobile-radar-history/radar-history.json.gz'
UTC=dt.timezone.utc
GRID=dict(west=5.,south=47.,step=.01,nx=1051,ny=851,scale=.01,missing=-32768)

def read(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'WetterApp/1.0'}),timeout=20) as r:return r.read()

def read_previous():
    # Bound both compressed and decompressed data; no indefinite retry.
    cap=32*1024*1024
    prior=os.environ.get('RADAR_PREVIOUS_FILE')
    if prior:
        with open(prior,'rb') as r:blob=r.read(cap+1)
    else:
        with urllib.request.urlopen(urllib.request.Request(PREVIOUS,headers={'User-Agent':'WetterApp/1.0'}),timeout=10) as r:
            blob=r.read(cap+1)
    if len(blob)>cap: raise ValueError('previous compressed history too large')
    return blob

def validated_previous(blob,now,allow_expired=False):
    cap=96*1024*1024
    with gzip.GzipFile(fileobj=io.BytesIO(blob)) as f:raw=f.read(cap+1)
    if len(raw)>cap:raise ValueError('previous history too large')
    d=json.loads(raw)
    if not (d.get('schema')==1 and d.get('product')=='RADOLAN-observed-history' and d.get('grid')==GRID and type(d.get('generated')) is int and 0<d['generated']<=now and (allow_expired or d['generated']>=now-27*3600)):raise ValueError('previous history metadata')
    intervals=d.get('intervals')
    if not isinstance(intervals,list) or len(intervals)>324:raise ValueError('previous interval count')
    last=-1
    for r in intervals:
        s,e,p=r['start'],r['end'],r['product']
        if p not in ('RW','RY'):raise ValueError('previous product')
        duration=3600 if p=='RW' else 300
        if not (type(s) is int and type(e) is int and last<=s<e<=d['generated']<=now and r['encoding']=='row-rle-v1' and e-s==duration and s%duration==0 and len(r['rows'])==GRID['ny']):raise ValueError('previous interval metadata')
        for row in r['rows']:
            pairs=np.frombuffer(base64.b64decode(row,validate=True),dtype='<i2').reshape(-1,2)
            if not (len(pairs) and np.all(pairs[:,0]>0) and int(pairs[:,0].sum())==GRID['nx'] and np.all((pairs[:,1]>=0)|(pairs[:,1]==GRID['missing']))):raise ValueError('previous row data')
        last=e
    return intervals

def preserve_known_cells(new,old):
    # Same product and identical valid interval only: no numerical blending.
    # A missing pixel in a newer copy must not erase a valid earlier observation.
    result=[]
    missing=GRID['missing']
    for current,prior in zip(new['rows'],old['rows']):
        if current==prior:
            result.append(current);continue
        cur=np.frombuffer(base64.b64decode(current),dtype='<i2').reshape(-1,2)
        if not np.any(cur[:,1]==missing):
            result.append(current);continue
        prev=np.frombuffer(base64.b64decode(prior),dtype='<i2').reshape(-1,2)
        if np.all(prev[:,1]==missing):
            result.append(current);continue
        a=np.repeat(cur[:,1],cur[:,0]);b=np.repeat(prev[:,1],prev[:,0])
        restore=(a==missing)&(b!=missing)
        if not np.any(restore):
            result.append(current);continue
        a[restore]=b[restore]
        edges=np.r_[0,np.flatnonzero(a[1:]!=a[:-1])+1,len(a)]
        runs=np.empty((len(edges)-1,2),dtype='<i2');runs[:,0]=np.diff(edges);runs[:,1]=a[edges[:-1]]
        result.append(base64.b64encode(runs.tobytes()).decode('ascii'))
    return {**new,'rows':result}

def retain_intervals(fresh,previous,start,end):
    # Fresh data replace identical previous intervals; gauge-adjusted RW
    # prevails over overlapping RY. Never invent or sum overlapping amounts.
    lookup={(r['start'],r['end'],r['product']):r for r in previous}
    for r in fresh:
        key=(r['start'],r['end'],r['product'])
        lookup[key]=preserve_known_cells(r,lookup[key]) if key in lookup else r
    out=[];cursor=start
    while cursor<end:
        r=lookup.get((cursor,cursor+3600,'RW')) if cursor%3600==0 and cursor+3600<=end else None
        if r:
            out.append(r);cursor+=3600;continue
        r=lookup.get((cursor,cursor+300,'RY')) if cursor+300<=end else None
        if r:out.append(r)
        cursor+=300
    return out

def stamp(a,prefix):
    return int(dt.datetime.strptime(a[prefix+'date'].decode()+a[prefix+'time'].decode(),'%Y%m%d%H%M%S').replace(tzinfo=UTC).timestamp())

def decode(blob,product,end):
    with h5py.File(io.BytesIO(blob),'r') as h:
        d=h['dataset1']; a=d['what'].attrs; item=d['data1']; m=item['what'].attrs; w=h['where'].attrs
        start=stamp(a,'start'); valid=stamp(a,'end'); period=3600 if product=='rw' else 300
        if valid!=end or valid-start!=period or a['prodname'].decode().lower()!=product:raise ValueError('wrong interval/product')
        raw=item['data'][...]; q=m['quantity'].decode()
        if q not in ('ACRR','RATE') or raw.shape!=(int(w['ysize']),int(w['xsize'])):raise ValueError('wrong data layout')
        values=raw.astype(np.float32)*float(m['gain'])+float(m['offset'])
        if q=='RATE':values*=period/3600
        values[raw==m['undetect']]=0;values[raw==m['nodata']]=np.nan
        crs=CRS.from_user_input(w['projdef'].decode()); project=Transformer.from_crs('EPSG:4326',crs,always_xy=True)
        unit=crs.axis_info[0].unit_conversion_factor; dx=float(w['xscale'])/unit;dy=float(w['yscale'])/unit
        west,south=project.transform(float(w['LL_lon']),float(w['LL_lat']));north=south+raw.shape[0]*dy
        x,y=np.meshgrid(GRID['west']+np.arange(GRID['nx'])*GRID['step'],GRID['south']+np.arange(GRID['ny'])*GRID['step'])
        sx,sy=project.transform(x,y);ix=np.floor((sx-west)/dx).astype(int);iy=np.floor((north-sy)/dy).astype(int)
        ok=(ix>=0)&(ix<raw.shape[1])&(iy>=0)&(iy<raw.shape[0]);data=np.full(ix.shape,np.nan,dtype=np.float32);data[ok]=values[iy[ok],ix[ok]]
        packed=np.where(np.isfinite(data)&(data>=0)&(data<=327.67),np.rint(data*100),GRID['missing']).astype('<i2')
        if not np.any(packed!=GRID['missing']):raise ValueError('empty grid')
        # Encode equal runs per row so a mobile client can query a point without
        # expanding the entire 26-hour 1-km raster history into memory.
        rows=[]
        for row in packed:
            edges=np.r_[0,np.flatnonzero(row[1:]!=row[:-1])+1,len(row)]
            runs=np.empty((len(edges)-1,2),dtype='<i2');runs[:,0]=np.diff(edges);runs[:,1]=row[edges[:-1]]
            rows.append(base64.b64encode(runs.tobytes()).decode('ascii'))
        return dict(start=start,end=end,product=product.upper(),encoding='row-rle-v1',rows=rows)

def choose_intervals(rw,ry,start,end):
    # Prefer full UTC hours; use RY only for missing hourly windows and for
    # the unfinished latest hour. No interpolation over missing observations.
    chosen=[];cursor=start
    while cursor<end:
        if cursor%3600==0 and cursor+3600 in rw and cursor+3600<=end:
            chosen.append(('rw',cursor+3600,rw[cursor+3600]));cursor+=3600
        else:
            if cursor+300 in ry:chosen.append(('ry',cursor+300,ry[cursor+300]))
            cursor+=300
    return chosen

def listing(product,now):
    root=ROOT+product+'/';out={}
    for p in re.findall(r'href="([^"]+\.hdf5)"',read(root).decode()):
        m=re.search(r'-(\d{10})-dwd',p)
        if not m:continue
        t=int(dt.datetime.strptime(m[1],'%y%m%d%H%M').replace(tzinfo=UTC).timestamp())
        if now-27*3600<=t<=now:out[t]=root+p
    return out

def encode_rows(values,missing=-32768):
 out=[]
 for row in values:
  edges=np.r_[0,np.flatnonzero(row[1:]!=row[:-1])+1,len(row)]
  runs=np.empty((len(edges)-1,2),dtype='<i4');runs[:,0]=np.diff(edges);runs[:,1]=row[edges[:-1]]
  out.append(base64.b64encode(runs.tobytes()).decode('ascii'))
 return out
def decode_row(row,nx,missing,dtype='<i2'):
 pairs=np.frombuffer(base64.b64decode(row,validate=True),dtype=dtype).reshape(-1,2)
 if not len(pairs) or np.any(pairs[:,0]<=0) or int(pairs[:,0].sum())!=nx or not np.all((pairs[:,1]>=0)|(pairs[:,1]==missing)):raise ValueError('invalid rolling rain row')
 return np.repeat(pairs[:,1],pairs[:,0])
def rolling_hour(intervals,end,grid):
 if type(end)is not int or end%300:raise ValueError('rolling end not exact 5-minute boundary')
 if grid['scale']!=.01 or grid['missing']!=-32768:raise ValueError('unexpected raw units')
 by={}
 for r in intervals:
  if r.get('product')!='RY':continue
  t=r.get('end')
  if type(t)is not int or r.get('start')!=t-300 or t%300 or r.get('encoding')!='row-rle-v1' or len(r.get('rows',[]))!=grid['ny']:raise ValueError('wrong rolling interval')
  if t<=end-3600 or t>end:continue
  if t in by and by[t]!=r:raise ValueError('conflicting duplicate')
  by[t]=r
 need=list(range(end-3300,end+1,300));missing_times=[t for t in need if t not in by]
 # No numeric hour amount at a point unless all twelve source intervals
 # and all twelve corresponding raster values exist.
 total=np.full((grid['ny'],grid['nx']),grid['missing'],dtype='<i4')
 if not missing_times:
  for i in range(grid['ny']):
   a=np.array([decode_row(by[t]['rows'][i],grid['nx'],grid['missing']) for t in need],dtype=np.int32)
   good=np.all(a>=0,axis=0);s=a.sum(axis=0)
   # Sum all 12 int16 hundredths into int32, retaining extremes.
   total[i,good]=s[good]
 return {'schema':1,'product':'RY-rolling-hour','start':end-3600,'end':end,'amountUnit':'mm','intervalMinutes':60,'coverageCount':len(by),'missingIntervalEnds':missing_times,'encoding':'row-rle-i32-v1','rows':encode_rows(total,grid['missing'])}


def validated_rolling_previous(blob, now):
    # Optional ledger must not compromise existing 26-hour observed history.
    cap=96*1024*1024
    with gzip.GzipFile(fileobj=io.BytesIO(blob)) as stream: raw=stream.read(cap+1)
    if len(raw)>cap: raise ValueError('rolling previous packet too large')
    d=json.loads(raw)
    if d.get('schema')!=1 or d.get('product') not in ('RADOLAN-observed-history','RADOLAN-rolling-ledger') or d.get('grid')!=GRID:raise ValueError('rolling previous metadata')
    rows=d.get('rollingRy',[])
    if not isinstance(rows,list) or len(rows)>12:raise ValueError('rolling previous count')
    seen=set()
    for r in rows:
        t=r.get('end')
        if type(t)is not int or t>now or t%300 or t in seen or r.get('start')!=t-300 or r.get('product')!='RY' or r.get('encoding')!='row-rle-v1' or len(r.get('rows',[]))!=GRID['ny']:raise ValueError('rolling previous interval')
        seen.add(t)
        for row in r['rows']:decode_row(row,GRID['nx'],GRID['missing'])
    return rows

def supplement_rolling_ry(ry,rows,previous,fetch,now):
    # Retain exact original time stamps. Newest known source may be delayed;
    # previously valid scans survive an omitted listing.
    known={r['end']:r for r in previous if r.get('product')=='RY'}
    for r in rows:
        if r.get('product')!='RY':continue
        t=r['end'];known[t]=preserve_known_cells(r,known[t]) if t in known else r
    candidates=sorted(t for t in set(known)|set(ry) if now-3600<=t<=now and t%300==0)
    if not candidates:return [],None
    end=candidates[-1];need=list(range(end-3300,end+1,300))
    jobs=[('ry',t,ry[t]) for t in need if t not in known and t in ry]
    with cf.ThreadPoolExecutor(max_workers=3) as pool:
        for record in pool.map(fetch,jobs):
            if record:known[record['end']]=record
    # If listed newest scan failed to decode, keep actual most recent rather
    # than claiming its time; missing exact 5-minute slots remain missing.
    actual=max((t for t in known if t<=end and t>=end-3600),default=None)
    if actual is None:return [],None
    need=list(range(actual-3300,actual+1,300))
    ledger=[known[t] for t in need if t in known]
    return ledger,rolling_hour(ledger,actual,GRID)


def main():
    now=int(dt.datetime.now(UTC).timestamp());start=(now//3600-26)*3600;end=now//300*300
    rw=listing('rw',now);ry=listing('ry',now);jobs=choose_intervals(rw,ry,start,end)
    def get(job):
        product,t,url=job
        try:return decode(read(url),product,t)
        except Exception as e:print(product,t,str(e)[:100],flush=True);return None
    with cf.ThreadPoolExecutor(max_workers=5) as pool:rows=[r for r in pool.map(get,jobs) if r]
    if not rows:raise RuntimeError('No newly validated radar history; keep previous publication')
    fresh_rows=list(rows);prior_blob=None
    through=max(r['end'] for r in rows)
    # Preserve the last valid history, without substituting timestamps or
    # accumulating duplicate product intervals. Older records age out naturally.
    # Reconcile the pinned predecessor even if listings omit previously available scans.
    if os.environ.get('RADAR_PREVIOUS_FILE') or len(rows)<len(jobs) or sum(r['end']-r['start'] for r in rows)<through-start:
        try:
            prior_blob=read_previous();previous=validated_previous(prior_blob,now,allow_expired=bool(os.environ.get('RADAR_PREVIOUS_FILE')))
            rows=retain_intervals(rows,previous,start,end)
            print('Retained exact previously validated radar intervals',len(rows),flush=True)
        except Exception as e:
            raise RuntimeError('Radar history reconciliation failed; preserve previous publication') from e
    if not rows or rows[-1]['end']<now-3600:raise RuntimeError('No recent radar history')
    data=dict(schema=1,product='RADOLAN-observed-history',generated=now,grid=GRID,intervals=rows)
    ledger=[]
    try:
        # The workflow has already fetched its exact prior packet. Do not
        # download it again solely for the rolling ledger.
        try:
            cache_file=os.environ.get('RADAR_ROLLING_FILE')
            if cache_file:
                with open(cache_file,'rb') as stream: cached=stream.read(32*1024*1024+1)
                if len(cached)>32*1024*1024:raise ValueError('rolling ledger too large')
            else:cached=prior_blob
            previous_rolling=validated_rolling_previous(cached,now) if cached is not None else []
        except Exception as exc:
            print('Rolling previous ledger rejected, recover exact current source:',str(exc)[:120],flush=True);previous_rolling=[]
        ledger,hour=supplement_rolling_ry(ry,fresh_rows,previous_rolling,get,now)
        # Reuse the exact RY scans already verified by the rolling producer.
        # A scan recovered here may have failed in the main history batch.
        # The same disjoint merge preserves valid RW and never adds RY to it.
        if ledger:
            rows=retain_intervals(rows,ledger,start,end)
            data['intervals']=rows
        if hour is not None:data.update(rollingHour=hour)
    except Exception as exc:
        # Existing observed-history package remains usable. No fabricated hour.
        print('Rolling RY hour unavailable:',str(exc)[:120],flush=True)
    path=Path('data/radar-history.json.gz');path.parent.mkdir(exist_ok=True)
    # Atomic Git publication of both files. The app only downloads the summary;
    # rolling source intervals are reused by the next producer invocation.
    with gzip.open(path.with_name('radar-rolling-ledger.json.gz'),'wt',encoding='utf-8',compresslevel=3) as f:
        json.dump({'schema':1,'product':'RADOLAN-rolling-ledger','generated':now,'grid':GRID,'rollingRy':ledger},f,separators=(',',':'))
    with gzip.open(path,'wt',encoding='utf-8',compresslevel=3) as f:json.dump(data,f,separators=(',',':'))
    print(len(rows),'nonoverlapping radar intervals',path.stat().st_size,'bytes',flush=True)

if __name__=='__main__':main()
