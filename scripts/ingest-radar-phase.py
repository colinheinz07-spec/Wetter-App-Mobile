"""DWD HymecNG surface precipitation type, analysis only (lead 0).

Read the class legend from the ODIM HDF5 product instead of guessing codes.
Publish a compact categorical grid; no interpolation or amount estimation.
"""
import base64
import datetime as dt
import gzip
import io
import json
import urllib.request
import urllib.error
import socket
import sys
import time
from pathlib import Path

import h5py
import numpy as np
from pyproj import CRS, Transformer

URL = 'https://opendata.dwd.de/weather/radar/composite/hymecng/composite_HymecNG_LATEST_000-hd5'
RY_EXACT = 'https://opendata.dwd.de/weather/radar/radolan/ry/raa01-ry_10000-{stamp}-dwd---bin.hdf5'
HYMEC_EXACT = 'https://opendata.dwd.de/weather/radar/composite/hymecng/composite_HymecNG_{stamp}_000-hd5'
GRID = dict(west=2., south=45., step=.01, nx=1601, ny=1201, missing=255)
CLASSES = ('NO_PRECIPITATION', 'NOT_CLASSIFIED', 'DRIZZLE', 'RAIN',
           'FREEZING_DRIZZLE', 'FREEZING_RAIN', 'SNOW_RAIN', 'SNOW',
           'GRAUPEL', 'HAIL', 'LARGE_HAIL')

def string(value):
    return value.decode('ascii').strip('\x00 ') if isinstance(value, bytes) else str(value).strip('\x00 ')

def stamp(attrs, prefix=''):
    return dt.datetime.strptime(string(attrs[prefix+'date'])+string(attrs[prefix+'time']), '%Y%m%d%H%M%S').replace(tzinfo=dt.timezone.utc)

def decode(blob, now, max_age_minutes=25):
    with h5py.File(io.BytesIO(blob), 'r') as h:
        where = h['where'].attrs
        d = h['dataset1']; what = d['what'].attrs
        time = stamp(what, 'end')
        if string(what['prodname']) != 'HymecNG_top_view' or time != stamp(what, 'start') or time != stamp(h['what'].attrs):
            raise ValueError('Not a HymecNG surface analysis')
        if not now-dt.timedelta(minutes=max_age_minutes) <= time <= now:
            raise ValueError(f'Invalid scan time {time}')
        item = d['data1']; meta = item['what'].attrs; raw = item['data'][...]
        if string(meta['quantity']) != 'CLASS' or float(meta['gain']) != 1 or float(meta['offset']) != 0:
            raise ValueError('Unexpected class encoding')
        legend = {string(row['key']): int(string(row['value'])) for row in item['legend'][...]}
        if not set(CLASSES) <= legend.keys() or len(set(legend.values())) != len(legend):
            raise ValueError('Unexpected HymecNG class legend')
        if raw.dtype != np.uint8 or raw.shape != (int(where['ysize']), int(where['xsize'])):
            raise ValueError('Unexpected class grid')
        native = np.full(raw.shape, 255, dtype=np.uint8)
        for code, name in enumerate(CLASSES):
            native[raw == legend[name]] = code
        # Undetect and nodata are not equivalent to an explicit dry class.
        native[(raw == meta['nodata']) | (raw == meta['undetect'])] = 255
        crs = CRS.from_user_input(string(where['projdef']))
        project = Transformer.from_crs('EPSG:4326', crs, always_xy=True)
        dx, dy = float(where['xscale'])/crs.axis_info[0].unit_conversion_factor, float(where['yscale'])/crs.axis_info[1].unit_conversion_factor
        west, south = project.transform(float(where['LL_lon']), float(where['LL_lat']))
        east, north = west+raw.shape[1]*dx, south+raw.shape[0]*dy
        ex, ey = project.transform(float(where['UR_lon']), float(where['UR_lat']))
        if abs(ex-east)>dx or abs(ey-north)>dy:
            raise ValueError('HymecNG corner mismatch')
        x, y = np.meshgrid(GRID['west']+np.arange(GRID['nx'])*GRID['step'], GRID['south']+np.arange(GRID['ny'])*GRID['step'])
        sx, sy = project.transform(x, y)
        ix, iy = np.floor((sx-west)/dx).astype(int), np.floor((north-sy)/dy).astype(int)
        valid = (ix>=0)&(ix<raw.shape[1])&(iy>=0)&(iy<raw.shape[0])
        values = np.full(ix.shape, 255, dtype=np.uint8)
        values[valid] = native[iy[valid], ix[valid]]
        if not np.any(values != 255):
            raise ValueError('Empty class grid')
        return dict(schema=1, product='HymecNG', source='DWD Open Data · HymecNG (2 m AGL)', time=time.isoformat(), grid=GRID, classes=base64.b64encode(values.tobytes()).decode('ascii'))

def main():
    errors=[]
    for address in (URL, URL.replace('://opendata.dwd.de/', '://opendatao.dwd.de/')):
        try:
            request=urllib.request.Request(address, headers={'User-Agent':'WetterApp/1.0'})
            with urllib.request.urlopen(request, timeout=20) as response:
                blob=response.read()
            payload=decode(blob, dt.datetime.now(dt.timezone.utc), max_age_minutes=20)
            break
        except (OSError, ValueError, KeyError) as exc:
            errors.append(str(exc))
    else:
        raise RuntimeError('No fresh DWD HymecNG scan: '+'; '.join(errors))
    write_packet(payload)

def write_packet(payload, path=Path('data/radar-phase.json.gz')):
    path = Path(path); path.parent.mkdir(exist_ok=True); tmp = path.with_suffix('.tmp')
    with tmp.open('wb') as file:
        with gzip.GzipFile(filename='', fileobj=file, mode='wb', mtime=0) as z:
            z.write(json.dumps(payload, separators=(',', ':')).encode())
    tmp.replace(path)
    print(f'HymecNG scan {payload["time"]}: {path.stat().st_size} bytes', flush=True)


def recheck_after_publication(path=Path('data/radar-phase.json.gz'), *, clock=lambda:dt.datetime.now(dt.timezone.utc), sleep=time.sleep, opener=urllib.request.urlopen):
    """Keep the initial publication; one bounded late-source recovery on phase lane only.

    At most one RY HEAD and two exact HYMEC requests. A missing RY scan or a
    stale current cycle is not evidence that a phase should be expected.
    Validate the exact capture with the existing decoder before replacing.
    """
    with gzip.open(path, 'rt') as file:
        previous=json.load(file)
    observed=dt.datetime.fromisoformat(previous['time'])
    now=clock(); expected=now.replace(minute=now.minute//5*5,second=0,microsecond=0)
    if observed>=expected or expected-observed>dt.timedelta(minutes=15):
        return False
    try:
        req=urllib.request.Request(RY_EXACT.format(stamp=expected.strftime('%y%m%d%H%M')),method='HEAD',headers={'User-Agent':'WetterApp/1.0'})
        with opener(req,timeout=8) as response:
            if response.status!=200 or int(response.headers.get('Content-Length','0'))<=0:
                return False
    except (OSError,ValueError,TypeError):
        return False
    address=HYMEC_EXACT.format(stamp=expected.strftime('%Y%m%d_%H%M'))
    def retryable_status(status, headers):
        # Respect explicit service throttling/denial or Retry-After. A 404
        # for an exact recent timestamp can mean the file is not yet ready.
        return not (headers and headers.get('Retry-After')) and (status==404 or 500<=status<=599)
    def fetch_exact():
        try:
            request=urllib.request.Request(address,headers={'User-Agent':'WetterApp/1.0'})
            with opener(request,timeout=12) as response:
                if response.status!=200:
                    return None,retryable_status(response.status,response.headers)
                blob=response.read()
        except urllib.error.HTTPError as exc:
            return None,retryable_status(exc.code,exc.headers)
        except urllib.error.URLError as exc:
            why=exc.reason
            return None,isinstance(why,(TimeoutError,ConnectionError)) or isinstance(why,socket.gaierror) and why.errno==socket.EAI_AGAIN
        except (TimeoutError,ConnectionError):
            return None,True
        except OSError:
            return None,False
        try:
            payload=decode(blob,clock(),max_age_minutes=20)
            if dt.datetime.fromisoformat(payload['time'])==expected:
                return payload,False
        except (OSError,ValueError,KeyError,TypeError):
            pass
        # A corrupt file, wrong timestamp, or an unexpected class identity
        # is not transient publication latency. Preserve the previous scan.
        return None,False
    payload,retryable=fetch_exact()
    if payload is None and retryable:
        # DWD phase publication may follow the RY scan by 1–3 minutes.
        # Recheck once at +2:30 within this same 5-minute cycle. Existing
        # values were already published, and other radar lanes never wait.
        remaining=(expected+dt.timedelta(seconds=150)-clock()).total_seconds()
        if remaining<=0 or remaining>90:
            return False
        sleep(remaining)
        if clock()>=expected+dt.timedelta(minutes=5):
            return False
        payload,_=fetch_exact()
    if payload is None:
        return False
    write_packet(payload,path)
    return True

if __name__ == '__main__':
    if sys.argv[1:]==['--recheck-after-publication']:
        recheck_after_publication()
    else:
        main()
