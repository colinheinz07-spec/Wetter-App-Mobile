#!/usr/bin/env python3
"""Compact producer manifest for source coordination; not an observation or forecast."""
import argparse
import base64
import gzip
import hashlib
import json
from datetime import datetime, timedelta
from pathlib import Path
import re


def metadata(blob):
    if not 0 < len(blob) <= 220_000:
        raise ValueError('invalid EPS packet size')
    import io
    with gzip.GzipFile(fileobj=io.BytesIO(blob)) as stream:
        raw = stream.read(8 * 1024 * 1024 + 1)
    if len(raw) > 8 * 1024 * 1024:
        raise ValueError('oversize EPS content')
    p = json.loads(raw)
    if (p['schema'], p['model'], p['quantity'], p['product']) != (1, 'ICON-D2-EPS', 'T_2M', 'uncalibrated-member-frequencies') or p['members'] != list(range(1,21)) or p['thresholdsC'] != [-5,0,5]:
        raise ValueError('unexpected EPS identity')
    run = datetime.fromisoformat(p['run'])
    if run.utcoffset() != timedelta(0) or run.minute or run.second or run.microsecond or run.hour % 3:
        raise ValueError('invalid EPS run')
    grid = p['grid']
    if grid != dict(west=5, south=47, step=.02, nx=551, ny=451):
        raise ValueError('unexpected grid')
    cells = grid['nx'] * grid['ny']
    if [f['lead'] for f in p['frames']] != [6,12]:
        raise ValueError('incomplete EPS frames')
    frames = []
    for f in p['frames']:
        if datetime.fromisoformat(f['valid']) != run + timedelta(hours=f['lead']):
            raise ValueError('invalid EPS valid time')
        hashes = f['memberSha256']
        if len(hashes) != 20 or len(set(hashes)) != 20 or not all(re.fullmatch(r'[0-9a-f]{64}', h) for h in hashes):
            raise ValueError('incomplete EPS members')
        counts = base64.b64decode(f['counts'],validate=True)
        n = f['validCells']
        if type(n) is not int or not 0 < n <= cells or len(counts) != 3*cells:
            raise ValueError('invalid EPS cells')
        bands = [counts[band*cells:(band+1)*cells] for band in range(3)]
        if sum(v <= 20 for v in bands[0]) != n or any(not (a == b == c == 255 or 0 <= a <= b <= c <= 20) for a,b,c in zip(*bands)):
            raise ValueError('invalid EPS counts')
        frames.append({k:f[k] for k in ('lead','valid','memberSha256','validCells')})
    return dict(schema=1, model=p['model'], quantity=p['quantity'], product=p['product'], run=p['run'], members=p['members'], frames=frames, packet=dict(path='temperature.json.gz',size=len(blob),sha256=hashlib.sha256(blob).hexdigest()))


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--packet',type=Path,required=True)
    p.add_argument('--output',type=Path,required=True)
    a=p.parse_args()
    result=metadata(a.packet.read_bytes())
    payload=json.dumps(result,separators=(',',':'),allow_nan=False).encode()+b'\n'
    if len(payload)>4096: raise ValueError('metadata too large')
    a.output.write_bytes(payload)


if __name__=='__main__': main()
