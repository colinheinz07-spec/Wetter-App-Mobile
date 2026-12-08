"""Fetch one bounded, attributable KNMI MTG-CPP cloud mask for shadow operations.

A binary cloud mask is neither percent cover, cloud base nor ground visibility.
This candidate does not publish to any branch or replace the DWD live product.
Callers must fall back to their unchanged DWD path if this packet is missing,
invalid or stale. No network retries are performed within a run.
"""
import argparse
import base64
import datetime as dt
import gzip
import hashlib
import io
import json
import math
import os
from pathlib import Path
import tempfile
import time
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

import netCDF4
import numpy as np


ENDPOINT = 'https://anonymous.api.dataplatform.knmi.nl/wms/adaguc-server'
SOURCE = 'https://dataplatform.knmi.nl/dataset/mtg-cpp-products-1-0'
LICENSE = 'https://creativecommons.org/licenses/by/4.0/'
PRODUCT = 'KNMI-MTG-CPP-cloud-mask'
BBOX = (5, 47, 16, 56)
SIZE = 384  # output sampling grid, not the physical footprint over Germany
MAX_BYTES = 2 * 1024 * 1024
MAX_AGE = 45 * 60


def expected_axes(size):
    west, south, east, north = BBOX
    dx, dy = (east - west) / size, (north - south) / size
    return west + (np.arange(size) + .5) * dx, north - (np.arange(size) + .5) * dy


def decode(raw, now, size=SIZE):
    if not raw.startswith(b'\x89HDF\r\n\x1a\n') or len(raw) > MAX_BYTES:
        raise ValueError('Not a bounded NetCDF4 file')
    with netCDF4.Dataset('KNMI', memory=raw) as ds:
        if (ds.platform != 'MTG1' or ds.sensor != 'FCI' or ds['crs'].id != 'EPSG:4326'
                or 'KNMI' not in ds.institution or not ds.source.startswith('CPP_')):
            raise ValueError('Unexpected MTG/FCI product metadata')
        t, var = ds['time'], ds['cldmask']
        if (t.shape != (1,) or t.units != 'seconds since 1970-01-01 00:00:00'
                or var.dimensions != ('time', 'y', 'x') or var.shape != (1, size, size)
                or ds['x'].shape != (size,) or ds['y'].shape != (size,)
                or var.units != '1' or tuple(var.flag_values) != (0, 1)
                or var.flag_meanings != 'clear cloudy' or var.grid_mapping != 'crs'):
            raise ValueError('Unexpected cloud-mask grid, units or coding')
        x, y = expected_axes(size)
        if not (np.allclose(ds['x'][:].filled(np.nan), x, rtol=0, atol=1e-5)
                and np.allclose(ds['y'][:].filled(np.nan), y, rtol=0, atol=1e-5)):
            raise ValueError('Unexpected WCS grid alignment')
        capture = float(t[:].filled(np.nan)[0])
        if not math.isfinite(capture) or not capture.is_integer() or not 0 <= now - capture <= MAX_AGE:
            raise ValueError('Stale or future KNMI observation')
        capture = int(capture)
        cells = var[0]
        valid = ~np.ma.getmaskarray(cells)
        if not valid.any() or not np.isin(cells.compressed(), (0, 1)).all():
            raise ValueError('Cloud mask lacks valid binary observations')
        south_to_north = np.asarray(cells.filled(255), dtype='u1')[::-1]
    packet = dict(schema=1, product=PRODUCT, generated=now, time=capture,
                  source=SOURCE, license=LICENSE, attribution='Royal Netherlands Meteorological Institute (KNMI), MTG-CPP; binary cloud mask resampled by KNMI WCS',
                  nativeFootprint='variable; 2 km at satellite subpoint, not over Germany',
                  grid=dict(west=float(x[0]), south=float(y[-1]), dx=float(x[1]-x[0]),
                            dy=float(y[0]-y[1]), nx=size, ny=size, crs='EPSG:4326'),
                  encoding='uint8-row-major-south-to-north:0 clear,1 cloudy,255 missing',
                  sourceSha256=hashlib.sha256(raw).hexdigest(),
                  mask=base64.b64encode(south_to_north.tobytes()).decode('ascii'))
    return packet


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch():
    params = dict(dataset='mtg_cpp_products_1.0', service='WCS', request='GetCoverage',
                  COVERAGE='cloud_area_fraction', FORMAT='NetCDF4', CRS='EPSG:4326',
                  BBOX=','.join(map(str, BBOX)), WIDTH=SIZE, HEIGHT=SIZE, time='current')
    request = Request(ENDPOINT + '?' + urlencode(params),
                      headers={'Accept-Encoding': 'identity', 'User-Agent': 'WetterNah cloud-mask validation'})
    deadline = time.monotonic() + 22
    with build_opener(NoRedirect()).open(request, timeout=8) as response:
        if response.headers.get('Content-Encoding', 'identity').lower() != 'identity':
            raise ValueError('Unexpected HTTP compression')
        length = response.headers.get('Content-Length')
        if length and int(length) > MAX_BYTES:
            raise ValueError('KNMI body exceeds byte budget')
        raw = bytearray()
        while len(raw) <= MAX_BYTES:
            if time.monotonic() >= deadline:
                raise TimeoutError('KNMI transfer exceeded time budget')
            part = response.read1(min(65536, MAX_BYTES + 1 - len(raw)))
            if not part:
                return bytes(raw)
            raw.extend(part)
        raise ValueError('KNMI body exceeds byte budget')


def write_candidate(path, packet):
    # Caller serializes invocations. Never replace a newer snapshot with lagging
    # imagery even if provider caching unexpectedly returns an older response.
    if path.exists():
        with gzip.open(path, 'rt', encoding='utf-8') as file:
            existing = json.load(file)
        if existing.get('product') != PRODUCT:
            raise ValueError('Output belongs to a different producer')
        if existing['time'] >= packet['time']:
            return False
    buffer = io.BytesIO()
    with gzip.GzipFile(fileobj=buffer, mode='wb', mtime=0) as out:
        out.write(json.dumps(packet, separators=(',', ':'), allow_nan=False).encode())
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as file:
        tmp = Path(file.name)
        try:
            file.write(buffer.getvalue())
            file.flush()
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--input', type=Path, help='Replay already downloaded NetCDF4')
    parser.add_argument('--as-of', help='UTC timestamp for explicit offline replay')
    args = parser.parse_args()
    if args.as_of and not args.input:
        parser.error('--as-of requires --input')
    if args.input:
        with args.input.open('rb') as file:
            raw = file.read(MAX_BYTES + 1)
    else:
        raw = fetch()
    instant = dt.datetime.fromisoformat(args.as_of) if args.as_of else dt.datetime.now(dt.timezone.utc)
    if instant.tzinfo is None:
        parser.error('--as-of must include a timezone')
    packet = decode(raw, int(instant.timestamp()))
    wrote = write_candidate(args.output, packet)
    print(f'{PRODUCT} capture={packet["time"]} input_bytes={len(raw)} saved={wrote}')


if __name__ == '__main__':
    main()
