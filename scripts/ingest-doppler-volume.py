"""Lossless, non-mosaicked DWD ODIM VRADH volume slices.

The PCP image product is not replaced. One file represents one real sweep
from one complete site volume. Ground ranges and beam-centre heights are
4/3-effective-earth model coordinates (WGS84 horizontal geodesic, standard
refraction, height relative to radar altitude MSL); not terrain AGL.
No velocity unfolding, surface wind or hazard inference takes place.
"""
from __future__ import annotations
import argparse, base64, datetime as dt, gzip
import hashlib, io, json, math, re, sys, time, subprocess, tempfile
from pathlib import Path
import h5py
import numpy as np
from pyproj import Geod
from PIL import Image

SITES='asb boo drs eis ess fbg fld hnr isn mem neu nhb oft pro ros tur umd'.split()
ROOT='https://opendata.dwd.de/weather/radar/sites/sweep_vol_v/'
UTC=dt.timezone.utc
EARTH_M=6371000.0*(4.0/3.0)
GEOD=Geod(ellps='WGS84')
FILENAME=re.compile(r'ras07-vol5minng01_sweeph5onem_vradh_(\d{2})-(\d{14})\d{2}-([a-z]{3})-(\d{5})-hd5')
RAY_KEYS=('startazA','stopazA','startelA','stopelA','startazT','stopazT')
COLORS=np.array([[0,69,37],[0,139,73],[39,195,116],[150,230,174],[185,195,200],[255,193,163],[247,113,87],[214,48,60],[126,16,47]],dtype=np.uint8)
LIMITS=[-30,-20,-10,-2,2,10,20,30]

def string(x):return x.decode() if isinstance(x,bytes) else str(x)
def iso(t):return t.isoformat().replace('+00:00','Z')
def stamp(a,k):return dt.datetime.strptime(string(a[k+'date'])+string(a[k+'time']),'%Y%m%d%H%M%S').replace(tzinfo=UTC)
def b64(a):return base64.b64encode(a.tobytes()).decode('ascii')
def finite(x):return bool(np.isfinite(x).all())
def filename_info(name):
    m=FILENAME.fullmatch(name)
    if not m:raise ValueError('not an identified VRADH volume source')
    index=int(m[1]);t=dt.datetime.strptime(m[2],'%Y%m%d%H%M%S').replace(tzinfo=UTC)
    if not 0<=index<=9 or m[3] not in SITES:raise ValueError('invalid station/scan index')
    cycle=t.replace(minute=t.minute//5*5,second=0,microsecond=0)
    return index,t,m[3],m[4],cycle

def decode(raw,name,now=None):
    idx,file_time,site,wmo,cycle=filename_info(name)
    now=now or dt.datetime.now(UTC)
    with h5py.File(io.BytesIO(raw),'r') as f:
        source=string(f['what'].attrs['source'])
        if ('NOD:de'+site) not in source.split(',') or ('WMO:'+wmo) not in source.split(','):raise ValueError('wrong source identity')
        if string(f['how'].attrs['simulated']).lower()!='false' or int(f['how'].attrs['scan_count'])!=10:raise ValueError('simulated/incomplete volume')
        d=f['dataset1'];dw=d['where'].attrs;dh=d['how'].attrs;what=d['what'].attrs
        start,end=stamp(what,'start'),stamp(what,'end')
        # Filename validity, exact scan boundaries and actual data age separate.
        if not cycle<=start<end<=cycle+dt.timedelta(minutes=5) or abs((end-file_time).total_seconds())>2 or not 0<=(now-end).total_seconds()<=900:raise ValueError('wrong or stale sweep interval')
        if int(dh['scan_index'])!=idx+1 or string(dh['task'])!=f'SCAN {idx+1} of 10':raise ValueError('wrong sweep index')
        groups=[v for k,v in d.items() if re.fullmatch(r'data\d+',k) and string(v['what'].attrs.get('quantity',''))=='VRADH']
        if len(groups)!=1:raise ValueError('VRADH unavailable/ambiguous')
        q=groups[0];m=q['what'].attrs;a=q['data'][:];nr,nb=int(dw['nrays']),int(dw['nbins'])
        if a.shape!=(nr,nb) or a.dtype.kind!='u' or a.dtype.itemsize not in (1,2) or not 1<=nr<=1440 or not 1<=nb<=4096:raise ValueError('native gate shape/encoding')
        a=a.astype('<u2',copy=False);rscale,rstart,nominal=float(dw['rscale']),1000*float(dw['rstart']),float(dw['elangle'])
        coords=f['where'].attrs;lon,lat,alt=float(coords['lon']),float(coords['lat']),float(coords['height'])
        if not finite([rscale,rstart,nominal,lon,lat,alt]) or not 0<rscale<=2000 or not 0<=rstart<200000 or not 0<=nominal<=30 or not -180<=lon<=180 or not -90<lat<90:raise ValueError('invalid volume geometry')
        rays=np.stack([np.asarray(dh[k],dtype='<f8') for k in RAY_KEYS])
        if rays.shape!=(6,nr) or not finite(rays):raise ValueError('invalid native ray metadata')
        az0,az1,el0,el1,ta,tb=rays;width=(az1-az0)%360
        if np.any((width<=0)|(width>10)) or np.any((el0 < -1)|(el0>30)|(el1 < -1)|(el1>30)) or np.any(tb<ta):raise ValueError('invalid ray extent/time')
        if np.min(ta)<start.timestamp()-2 or np.max(tb)>end.timestamp()+2:raise ValueError('ray times outside sweep validity')
        gain,offset=float(m['gain']),float(m['offset'])
        nodata,undetect=int(m['nodata']),int(m['undetect'])
        if not finite([gain,offset]) or gain<=0 or nodata==undetect or not all(0<=v<=65535 for v in (nodata,undetect)):raise ValueError('invalid native velocity encoding')
        ni=float(dh['NI'])
        if not np.isfinite(ni) or ni<=0:raise ValueError('invalid Nyquist metadata')
        valid=(a!=nodata)&(a!=undetect);vel=a.astype(np.float64)*gain+offset;outside=valid&(np.abs(vel)>ni)
        return dict(site=site,index=idx,source=source,sourceFile=name,sourceSha256=hashlib.sha256(raw).hexdigest(),
                    cycle=iso(cycle),start=iso(start),end=iso(end),lon=lon,lat=lat,heightMslM=alt,elevation=nominal,
                    rangeGateM=rscale,rangeStartM=rstart,nrays=nr,nbins=nb,gain=gain,offset=offset,missing=nodata,undetect=undetect,nyquistMS=ni,
                    validGates=int(valid.sum()),missingGates=int(np.count_nonzero(a==nodata)),undetectGates=int(np.count_nonzero(a==undetect)),outsideNyquistGates=int(outside.sum()),rays=rays,raw=a)

def forward_beam(slant,elevation):
    """Beam centre, not terrain: standard refraction effective-radius model."""
    e=np.deg2rad(elevation)
    # Rationalized height expression avoids cancellation near antenna.
    n=slant*slant+2*EARTH_M*slant*np.sin(e)
    height=n/(np.sqrt(EARTH_M*EARTH_M+n)+EARTH_M)
    ground=EARTH_M*np.arctan2(slant*np.cos(e),EARTH_M+slant*np.sin(e))
    return ground,height

def inverse_range(ground,elevation):
    angle=ground/EARTH_M
    return EARTH_M*np.sin(angle)/np.cos(np.deg2rad(elevation)+angle)

def locate(scan,azimuth,ground):
    az0,az1,el0,el1,ta,tb=scan['rays'];width=(az1-az0)%360;centre=(az0+width/2)%360
    # Always choose a ray whose actual interval contains the requested azimuth.
    # No interpolation across an azimuthal gap; overlap chooses closest centre.
    # Normal DWD 360 rays differ slightly from exact 1-degree increments.
    order=np.argsort(centre);sort=centre[order]
    i=np.searchsorted(sort,azimuth%360);lo,hi=order[(i-1)%len(order)],order[i%len(order)]
    da=lambda k:np.abs((azimuth-centre[k]+180)%360-180)
    oklo=da(lo)<=width[lo]/2+1e-8;okhi=da(hi)<=width[hi]/2+1e-8
    ray=np.where(oklo&(~okhi|(da(lo)<=da(hi))),lo,hi)
    radius=inverse_range(ground,(el0[ray]+el1[ray])/2)
    gate=np.floor((radius-scan['rangeStartM'])/scan['rangeGateM']).astype(np.int32)
    keep=(oklo|okhi)&(ground>=0)&(gate>=0)&(gate<scan['nbins'])
    return ray,gate,keep,radius

def point(scan,lon,lat):
    az,_,ground=GEOD.inv(scan['lon'],scan['lat'],lon,lat)
    ray,gate,keep,slant=locate(scan,np.asarray(az%360),np.asarray(ground))
    if not bool(keep):return dict(status='outside-coverage')
    ray,gate,slant=int(ray),int(gate),float(slant)
    az0,az1,el0,el1,ta,tb=scan['rays'];e=(el0[ray]+el1[ray])/2;a=(az0[ray]+(az1[ray]-az0[ray])%360/2)%360
    gateCentre=scan['rangeStartM']+(gate+.5)*scan['rangeGateM']
    g,h=forward_beam(gateCentre,e);x,y,_=GEOD.fwd(scan['lon'],scan['lat'],float(a),float(g))
    raw=int(scan['raw'][ray,gate]);v=raw*scan['gain']+scan['offset']
    status='missing' if raw==scan['missing'] else 'undetect' if raw==scan['undetect'] else 'outside-nyquist' if abs(v)>scan['nyquistMS'] else 'measured'
    return dict(status=status,raw=raw,velocityMS=v if status in ('measured','outside-nyquist') else None,ray=ray,gate=gate,
                rayStartUnixS=float(ta[ray]),rayEndUnixS=float(tb[ray]),gateCentreSlantM=gateCentre,
                gateCentreGroundM=float(g),gateCentreLon=x,gateCentreLat=y,beamCentreMslM=float(h)+scan['heightMslM'],
                beamCentreAboveRadarM=float(h),beamModel='standard-refraction-4/3-earth',surfaceWind=False)

def make_grid(scans,size_cap=1536):
    # Reuse the map projection across all 10 actual sweeps of one radar.
    # A display pixel is a geodesic sample. Native values remain lossless.
    s=scans[0];lon,lat=s['lon'],s['lat']
    maxr=max(float(forward_beam(v['rangeStartM']+v['rangeGateM']*v['nbins'],min(v['rays'][2].min(),v['rays'][3].min()))[0]) for v in scans)
    # Conservative geographic bounding box, including all azimuths.
    a=np.linspace(0,359.75,1440)
    x,y,_=GEOD.fwd(np.full(a.shape,lon),np.full(a.shape,lat),a,np.full(a.shape,maxr))
    west,east,south,north=float(np.min(x)),float(np.max(x)),float(np.min(y)),float(np.max(y))
    size=min(size_cap,max(256,int(np.ceil(2*maxr/min(v['rangeGateM'] for v in scans)))))
    xs=west+(np.arange(size)+.5)*(east-west)/size;ys=north-(np.arange(size)+.5)*(north-south)/size
    xx,yy=np.meshgrid(xs,ys)
    aa,_,d=GEOD.inv(np.full_like(xx,lon),np.full_like(yy,lat),xx,yy)
    return dict(bounds=[west,south,east,north],az=aa%360,d=d,size=size)

def preview(scan,grid):
    # Transparent missing/undetect and outside-Nyquist values never painted as
    # zero wind or a trustworthy circulation. No synthetic neighboring fill.
    # Skip projection lookup for pixels known farther than every gate of
    # this sweep. All other pixels retain the native ray/gate test.
    maxr=float(forward_beam(scan['rangeStartM']+scan['rangeGateM']*scan['nbins'],min(scan['rays'][2].min(),scan['rays'][3].min()))[0])
    candidate=grid['d']<=maxr+1e-6
    ray,gate,keep,_=locate(scan,grid['az'][candidate],grid['d'][candidate]);safe=np.clip(gate,0,scan['nbins']-1)
    raw=scan['raw'][ray,safe];v=raw.astype(np.float64)*scan['gain']+scan['offset']
    keep &= (raw!=scan['missing'])&(raw!=scan['undetect'])&(np.abs(v)<=scan['nyquistMS'])
    rgba=np.zeros((*candidate.shape,4),dtype=np.uint8);pixels=rgba.reshape(-1,4)
    indices=np.flatnonzero(candidate)[keep]
    pixels[indices,:3]=COLORS[np.digitize(v[keep],LIMITS)];pixels[indices,3]=235
    buf=io.BytesIO();Image.fromarray(rgba).save(buf,format='PNG',optimize=False,compress_level=4)
    return base64.b64encode(buf.getvalue()).decode('ascii')

def packet(scan,grid=None):
    d={k:v for k,v in scan.items() if k not in ('raw','rays')}
    d.update(schema=1,product='DWD-VRADH-volume-sweep',nativeDtype='uint16-le',rayDtype='float64-le',rayKeys=list(RAY_KEYS),
             nativeValues=b64(scan['raw']),rayMetadata=b64(scan['rays']),quantity='VRADH',unit='m/s',positiveDirection='away_from_radar',
             velocityUnfolding='not_performed_by_wetternah',surfaceWind=False,beamGeometry='standard-refraction-4/3-earth')
    if grid is not None:d.update(bounds=grid['bounds'],rasterSize=grid['size'],png=preview(scan,grid))
    return d

def write_site(scans,out,with_preview=False,size_cap=1536):
    if len(scans)!=10 or {s['index'] for s in scans}!=set(range(10)):raise ValueError('incomplete site volume')
    if len({(s['site'],s['cycle'],s['lon'],s['lat'],s['heightMslM']) for s in scans})!=1:raise ValueError('mixed site/cycle/geometry')
    ordered=sorted(scans,key=lambda s:s['index'])
    if any(a['end']>b['start'] for a,b in zip(ordered,ordered[1:])):raise ValueError('overlapping sweep time')
    grid=make_grid(scans,size_cap) if with_preview else None
    site=scans[0]['site'];cycle=scans[0]['cycle'];stamp=cycle.replace(':','').replace('-','')
    files=[]
    for scan in ordered:
        filename=f'{site}-{stamp}-{scan["index"]:02}.json.gz'
        p=packet(scan,grid);encoded=gzip.compress(json.dumps(p,separators=(',',':'),allow_nan=False).encode(),compresslevel=5,mtime=0)
        (out/filename).write_bytes(encoded)
        files.append(dict(file=filename,sha256=hashlib.sha256(encoded).hexdigest(),bytes=len(encoded),index=scan['index'],
                          elevation=scan['elevation'],start=scan['start'],end=scan['end'],validGates=scan['validGates'],outsideNyquistGates=scan['outsideNyquistGates']))
    return dict(site=site,cycle=cycle,lon=scans[0]['lon'],lat=scans[0]['lat'],heightMslM=scans[0]['heightMslM'],sweeps=files)

def curl_pool(jobs,cap,deadline,max_time,connect):
    """One bounded persistent libcurl connection pool, at most four transfers.
    A timed-out process may leave files; only completed, successful HTTP 200
    transfer records with exact byte counts are considered."""
    left=deadline-time.monotonic()
    if not jobs or left<=0:return {}
    with tempfile.TemporaryDirectory() as t:
        args=['curl','--parallel','--parallel-max','4','--silent','--show-error',
              '--fail','--retry','1','--retry-all-errors','--retry-max-time',str(max_time*2),
              '--connect-timeout',str(connect),'--max-time',str(max_time),
              '--max-filesize',str(cap),'--write-out','%{json}\n']
        for k,url in enumerate(jobs):args.extend(['--url',url,'--output',f'{t}/{k}'])
        try:r=subprocess.run(args,capture_output=True,timeout=left);stdout=r.stdout
        except subprocess.TimeoutExpired as e:stdout=e.stdout or b''
        results={}
        for line in stdout.splitlines():
            try:
                x=json.loads(line); i=int(x['urlnum']);data=Path(t,str(i)).read_bytes()
                if 0<=i<len(jobs) and x['exitcode']==0 and x['http_code']==200 and 0<len(data)<=cap and len(data)==int(x['size_download']) and x['url']==jobs[i]:results[jobs[i]]=data
            except (KeyError,ValueError,TypeError,OSError):continue
        print(f'Volume transport: {len(results)}/{len(jobs)} completed',file=sys.stderr)
        return results

def parse_listing(site,now,html):
    url=ROOT+site+'/hdf5/filter_polarimetric/'
    cycles={}
    for name in set(re.findall(r'href="([^"/]+)"',html.decode())):
        try:idx,t,ns,wmo,cycle=filename_info(name)
        except ValueError:continue
        if ns!=site or not 0<=(now-t).total_seconds()<=900:continue
        group=cycles.setdefault(cycle,{})
        if idx in group:raise ValueError('duplicate index in source listing')
        group[idx]=name
    complete=sorted((c for c,v in cycles.items() if set(v)==set(range(10))),reverse=True)
    if not complete:return []
    return [(url,name) for _,name in sorted(cycles[complete[0]].items())]

def fetch_all(now,deadline,prior=None,cache=None,transport=curl_pool):
    prior=prior or {};cache=cache or {}
    # Missing and oldest published sites first; rotate ties each five-minute cycle.
    previous={v['site']:v['cycle'] for v in prior.get('sites',[]) if v.get('site') in SITES}
    rotation=int(now.timestamp()//300)%len(SITES)
    order=sorted(SITES,key=lambda s:(previous.get(s,''),-sum(filename_info(n)[2]==s for n in cache),(SITES.index(s)-rotation)%len(SITES)))
    paths={s:ROOT+s+'/hdf5/filter_polarimetric/' for s in order}
    listing=transport(list(paths.values()),3_000_000,deadline,12,8)
    jobs=[];result=[];raws={}
    for site in order:
        if paths[site] not in listing:continue
        try:group=parse_listing(site,now,listing[paths[site]])
        except Exception as e:print(site,'listing:',e,file=sys.stderr);continue
        if not group:continue
        cycle=iso(filename_info(group[0][1])[4])
        if cycle<=previous.get(site,''):continue
        for url,name in group:
            if name in cache:
                try:result.append(decode(cache[name],name,now));raws[name]=cache[name];continue
                except Exception:pass
            jobs.append((url,name))
    data=transport([u+n for u,n in jobs],4_000_000,deadline,8,4)
    for url,name in jobs:
        if url+name not in data:continue
        try:
            raw=data[url+name];result.append(decode(raw,name,now));raws[name]=raw
        except Exception as e:print(name,'decode/download:',e,file=sys.stderr)
    # Salvage verified cache when a listing temporarily failed. Never mix cycles.
    cycles={v['site']:v['cycle'] for v in result}
    for name,raw in cache.items():
        if name in raws:continue
        try:
            v=decode(raw,name,now)
            if v['site'] in cycles and cycles[v['site']]!=v['cycle']:continue
            if v['cycle']<=previous.get(v['site'],''):continue
            result.append(v);raws[name]=raw;cycles[v['site']]=v['cycle']
        except Exception:continue
    return result,raws

def read_partial(path,now):
    if not path or not path.exists():return {}
    try:
        if path.stat().st_size>12_000_000:raise ValueError('cache size')
        with gzip.open(path,'rb') as f:raw=f.read(24_000_001)
        if len(raw)>24_000_000:raise ValueError('cache inflated size')
        rows=json.loads(raw);result={};total=0
        if not isinstance(rows,list) or len(rows)>153:raise ValueError('cache count')
        for row in rows:
            name=row['file'];data=base64.b64decode(row['data'],validate=True);total+=len(data)
            if total>10_000_000:raise ValueError('cache raw size')
            if hashlib.sha256(data).hexdigest()!=row['sha256']:continue
            try:decode(data,name,now)
            except Exception:continue
            result[name]=data
        return result
    except Exception as e:print('Partial cache rejected:',e,file=sys.stderr);return {}

def write_partial(out,raws,index):
    published={s['site']:s['cycle'] for s in index['sites']}
    rows=[];total=0
    for name,data in sorted(raws.items()):
        _,_,site,_,cycle=filename_info(name)
        if iso(cycle)<=published.get(site,''):continue
        if len(rows)>=153 or total+len(data)>10_000_000:break
        total+=len(data);rows.append(dict(file=name,sha256=hashlib.sha256(data).hexdigest(),data=base64.b64encode(data).decode()))
    path=out/'partial-volume.json.gz'
    if not rows:path.unlink(missing_ok=True)
    if rows:path.write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),compresslevel=5,mtime=0))
    return len(rows)

def run(out,scans,with_preview=False,size_cap=1536):
    out.mkdir(parents=True,exist_ok=True)
    by={}
    for scan in scans:by.setdefault(scan['site'],[]).append(scan)
    sites=[]
    for site,values in sorted(by.items()):
        try:sites.append(write_site(values,out,with_preview,size_cap))
        except ValueError as e:print(site,'volume excluded:',e,file=sys.stderr)
    
    index=dict(schema=1,product='DWD-VRADH-volume',completeSites=len(sites),expectedSites=len(SITES),unavailableSites=sorted(set(SITES)-{s['site'] for s in sites}),sites=sites)
    (out/'index.json').write_text(json.dumps(index,separators=(',',':'),allow_nan=False))
    return index

def main():
    arg=argparse.ArgumentParser();arg.add_argument('out',type=Path);arg.add_argument('--capture',type=Path)
    arg.add_argument('--preview',action='store_true');arg.add_argument('--budget',type=float,default=125);arg.add_argument('--size-cap',type=int,default=1536)
    arg.add_argument('--previous',type=Path);a=arg.parse_args();start=time.monotonic();raws={}
    if a.capture:
        sources=json.loads((a.capture/'source.json').read_text());cycle=dt.datetime.fromisoformat(sources['cycle'])
        now=cycle+dt.timedelta(minutes=5);scans=[]
        for r in sources['results']:
            raw=(a.capture/r['file']).read_bytes()
            if hashlib.sha256(raw).hexdigest()!=r['sha256']:raise ValueError('capture hash mismatch')
            scans.append(decode(raw,r['file'],now))
    else:
        now=dt.datetime.now(UTC);prior={}
        if a.previous:
            try:prior=json.loads((a.previous/'index.json').read_text())
            except (OSError,ValueError):pass
        cache=read_partial(a.previous/'partial-volume.json.gz',now) if a.previous else {}
        scans,raws=fetch_all(now,start+a.budget,prior,cache)
    index=run(a.out,scans,a.preview,a.size_cap)
    write_partial(a.out,raws,index)
    print(json.dumps(dict(sites=index['completeSites'],sweeps=sum(len(s['sweeps']) for s in index['sites']),
                         bytes=sum(s.stat().st_size for s in a.out.iterdir()),seconds=time.monotonic()-start)))
if __name__=='__main__':main()

