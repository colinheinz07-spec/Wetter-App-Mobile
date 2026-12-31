"""EUMETNET OPERA RATE composite (CC BY 4.0), not DWD WMS imagery.

Read the public rolling object store; publish only a compact numeric grid.
RATE is instantaneous mm/h, not a five-minute accumulation.
"""
import base64
import datetime as dt
import gzip
import io
import json
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

import h5py
import numpy as np
from pyproj import CRS, Transformer

BUCKETS = (
    # EUMETNET ORD primary since 2026-12-08; keep the independent ECMWF fallback.
    'https://s3.r1.cloud.eumetsat.int/openradar-24h',
    'https://object-store.os-api.cci1.ecmwf.int/openradar-24h-backup',
)
GRID = dict(west=2., south=45., step=.01, nx=1601, ny=1201, scale=.01, missing=-32768)
WIDE = dict(west=-3., south=43., step=.02, nx=1451, ny=751, scale=.01, missing=-32768)

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent':'WetterApp/1.0 (OPERA CC BY 4.0)'})
    with urllib.request.urlopen(req, timeout=20) as response:
        return response.read()

def stamp(value):
    return dt.datetime.strptime(value, '%Y%m%dT%H%M').replace(tzinfo=dt.timezone.utc)

def listing_keys(bucket, prefix):
    # A full-day S3 listing can truncate long before the most recent RATE.
    # Limit discovery to the relevant UTC hours and require complete pages.
    keys = set()
    tokens = set()
    params = {'list-type': '2', 'prefix': prefix}
    for _ in range(3):
        root = ET.fromstring(get(bucket+'?'+urllib.parse.urlencode(params)))
        if root.tag.rsplit('}',1)[-1] != 'ListBucketResult':
            raise ValueError('Unexpected OPERA listing result')
        keys.update(el.text or '' for el in root.findall('.//{*}Key'))
        truncated = root.findtext('{*}IsTruncated')
        if truncated == 'false':
            return keys
        token = root.findtext('{*}NextContinuationToken')
        if truncated != 'true' or not token or token in tokens:
            raise ValueError('Incomplete OPERA listing')
        tokens.add(token)
        params['continuation-token'] = token
    raise ValueError('OPERA listing exceeded bounded page count')

def candidates(bucket, now):
    cutoff = now-dt.timedelta(minutes=35)
    hours = sorted({now.replace(minute=0,second=0,microsecond=0),
                    cutoff.replace(minute=0,second=0,microsecond=0)}, reverse=True)
    records = set()
    errors = []
    for hour in hours:
        prefix = hour.strftime('%Y/%m/%d/OPERA/COMP/OPERA@%Y%m%dT%H')
        try:
            keys = listing_keys(bucket, prefix)
            for key in keys:
                if not key.startswith(prefix):
                    continue
                parts = key.rsplit('/',1)[-1].split('@')
                if len(parts)!=4 or parts[0]!='OPERA' or parts[2]!='0' or parts[3]!='RATE.h5':
                    continue
                try:
                    time = stamp(parts[1])
                except ValueError:
                    continue
                if key != time.strftime('%Y/%m/%d/OPERA/COMP/OPERA@%Y%m%dT%H%M@0@RATE.h5'):
                    continue
                if cutoff<=time<=now:
                    records.add((time,key))
        except Exception as exc:
            errors.append(exc)
            print(f'{bucket} {prefix}: {exc}',flush=True)
    # A failed hour must not discard an independently complete fresh hour.
    if not records and errors:
        raise ValueError('OPERA hourly discovery incomplete') from errors[-1]
    return sorted(records, reverse=True)

def string(value):
    return value.decode('ascii').strip('\x00 ') if isinstance(value, bytes) else str(value).strip('\x00 ')

def decode(blob, time, grid=GRID):
    with h5py.File(io.BytesIO(blob), 'r') as h:
        where = h['where'].attrs
        what = h['what'].attrs
        actual = dt.datetime.strptime(string(what['date'])+string(what['time']), '%Y%m%d%H%M%S').replace(tzinfo=dt.timezone.utc)
        if abs((actual-time).total_seconds())>60:
            raise ValueError('OPERA timestamp differs from object key')
        item = next((h[k][j] for k in h if k.startswith('dataset') for j in h[k]
                     if j.startswith('data') and 'what' in h[k][j] and string(h[k][j]['what'].attrs.get('quantity',''))=='RATE'), None)
        if item is None:
            raise ValueError('Missing RATE product')
        meta, raw = item['what'].attrs, item['data'][...]
        if raw.shape!=(int(where['ysize']), int(where['xsize'])):
            raise ValueError('OPERA grid shape mismatch')
        crs = CRS.from_user_input(string(where['projdef']))
        project = Transformer.from_crs('EPSG:4326', crs, always_xy=True)
        dx, dy = float(where['xscale'])/crs.axis_info[0].unit_conversion_factor, float(where['yscale'])/crs.axis_info[1].unit_conversion_factor
        if grid is WIDE and (float(where['xscale']),float(where['yscale']))!=(2000.,2000.):
            raise ValueError('Unexpected OPERA source resolution')
        west, south = project.transform(float(where['LL_lon']),float(where['LL_lat']))
        east,north = west+raw.shape[1]*dx,south+raw.shape[0]*dy
        ex,ey = project.transform(float(where['UR_lon']),float(where['UR_lat']))
        if abs(ex-east)>dx*2 or abs(ey-north)>dy*2:
            raise ValueError('OPERA corner mismatch')
        x,y = np.meshgrid(grid['west']+np.arange(grid['nx'])*grid['step'], grid['south']+np.arange(grid['ny'])*grid['step'])
        px,py=project.transform(x,y)
        ix,iy=np.floor((px-west)/dx).astype(int),np.floor((north-py)/dy).astype(int)
        valid=(ix>=0)&(ix<raw.shape[1])&(iy>=0)&(iy<raw.shape[0])
        values=np.full(ix.shape,grid['missing'],dtype='<i2')
        samples=raw[iy[valid],ix[valid]]
        rates=samples.astype(float)*float(meta['gain'])+float(meta['offset'])
        rates[samples==meta['undetect']]=0.
        usable=(samples!=meta['nodata'])&np.isfinite(rates)&(rates>=0)
        output=np.full(samples.shape,grid['missing'],dtype='<i2')
        output[usable]=np.clip(np.rint(rates[usable]/grid['scale']),0,32767).astype('<i2')
        values[valid]=output
        if not np.any(values!=grid['missing']):
            raise ValueError('No valid OPERA pixels')
        return dict(schema=1,product='OPERA-RATE',source='EUMETNET OPERA NIMBUS (CC BY 4.0)',time=time.isoformat(),grid=grid,amount=base64.b64encode(values.tobytes()).decode('ascii'))

def main():
    now=dt.datetime.now(dt.timezone.utc)
    for bucket in BUCKETS:
        try:
            for time,key in candidates(bucket,now)[:2]:
                try:
                    raw=get(bucket+'/'+urllib.parse.quote(key,safe='/@')); data=decode(raw,time)
                    path=Path('data/opera-radar.json.gz');path.parent.mkdir(exist_ok=True)
                    tmp=path.with_suffix('.tmp')
                    with gzip.GzipFile(filename=str(tmp),mode='wb',mtime=0) as stream:
                        stream.write(json.dumps(data,separators=(',',':')).encode())
                    tmp.replace(path)
                    print(f'OPERA {time}: {path.stat().st_size} bytes')
                    # The existing national-size packet remains byte-compatible.
                    # A separate optional artifact carries the broader observation.
                    try:
                        wide=decode(raw,time,WIDE)
                        wide['product']='OPERA-RATE-WIDE'
                        wide['nativeSpacingM']=2000
                        wide_bytes=gzip.compress(json.dumps(wide,separators=(',',':')).encode(),mtime=0)
                        if len(wide_bytes)>1_000_000: raise ValueError('Wide packet exceeds transfer budget')
                        wide_path=path.with_name('opera-wide.json.gz')
                        tmp=wide_path.with_suffix('.tmp')
                        tmp.write_bytes(wide_bytes);tmp.replace(wide_path)
                    except (OSError,ValueError) as exc:
                        print('Optional wider OPERA coverage unavailable:',exc,flush=True)
                    return
                except Exception as exc:
                    print(f'{key}: {exc}',flush=True)
        except Exception as exc:
            print(f'{bucket}: {exc}',flush=True)
    raise RuntimeError('No fresh OPERA RATE product available')

if __name__=='__main__':
    main()
