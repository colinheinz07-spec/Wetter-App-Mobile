"""Publishable ICON-D2-EPS temperature member counts, not calibrated probabilities."""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
import gzip
import hashlib
import json
from pathlib import Path
import runpy
import tempfile
from urllib.parse import quote

import numpy as np
from scipy.spatial import cKDTree

P = runpy.run_path(str(Path(__file__).with_name('ingest-icon-d2-eps-points.py')))
# App grid for point queries. These are native nearest-cell values, not NWP reruns.
GRID = dict(west=5, south=47, step=.02, nx=551, ny=451)
LEADS = (6, 12)
CUTS_C = (-5, 0, 5)
COVERAGE_KM = 2.5


def mapping(lon_blob, lat_blob):
    lon = P['decode'](lon_blob, 'tlon', 'Degree E')
    lat = P['decode'](lat_blob, 'tlat', 'Degree N')
    if not (np.all(np.isfinite(lon) & (np.abs(lon) <= 180))
            and np.all(np.isfinite(lat) & (np.abs(lat) <= 90))):
        raise ValueError('Invalid native coordinates')
    x, y = np.meshgrid(GRID['west']+GRID['step']*np.arange(GRID['nx']),
                       GRID['south']+GRID['step']*np.arange(GRID['ny']))
    sphere = P['spherical']
    chord, index = cKDTree(sphere(lon,lat)).query(sphere(x.ravel(),y.ravel()))
    return index, (6371 * 2 * np.arcsin(chord/2)) <= COVERAGE_KM


def calculate(run, indices, supported, load):
    frames = []
    for lead in LEADS:
        included = supported.copy()
        counts = np.zeros((len(CUTS_C), len(indices)), dtype=np.uint8)
        hashes = []

        def get(member):
            blob = load(lead, member)
            field = P['decode'](blob, '2t', 'K', run, lead, member)
            return hashlib.sha256(blob).hexdigest(), field[indices]

        with ThreadPoolExecutor(max_workers=4) as pool:
            for digest, values in pool.map(get, P['MEMBERS']):
                included &= np.isfinite(values) & (values >= 190) & (values <= 350)
                counts += values < np.array(CUTS_C)[:,None]+273.15
                hashes.append(digest)
        if len(set(hashes)) != 20 or not np.any(included):
            raise ValueError('Expected complete distinct members with usable data')
        counts[:,~included] = 255
        frames.append(dict(lead=lead, valid=(run+timedelta(hours=lead)).isoformat(),
                           memberSha256=hashes, validCells=int(included.sum()),
                           counts=base64.b64encode(counts.tobytes()).decode('ascii')))
    return dict(schema=1, model='ICON-D2-EPS', quantity='T_2M',
                source=P['SOURCE'], grid=GRID, gridUuid=P['UUID'],
                mapping='nearest-native-cell-to-regular-grid', gridMatchMaxKm=COVERAGE_KM,
                product='uncalibrated-member-frequencies', run=run.isoformat(),
                members=list(P['MEMBERS']), thresholdsC=list(CUTS_C), frames=frames)


def coordinate_url(run, key):
    cycle=quote(run.strftime('%Y-%m-%dT%H:%M'),safe='')
    return f"{P['ROOT']}icon-d2/p/{key}/r/{cycle}/s/PT000H00M.grib2"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', required=True, type=P['model_run'])
    parser.add_argument('--source-dir', type=Path)
    parser.add_argument('--output', required=True, type=Path)
    a = parser.parse_args()
    def coordinate(key):
        return ((a.source_dir/f'{key}.grib2').read_bytes() if a.source_dir
                else P['read'](coordinate_url(a.run,key)))
    def member(h,i):
        return ((a.source_dir/str(h)/f'm{i:02}.grib2').read_bytes() if a.source_dir
                else P['read'](P['member_url'](a.run,h,i)))
    d = calculate(a.run,*mapping(coordinate('CLON'),coordinate('CLAT')),member)
    blob = gzip.compress(json.dumps(d,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode(),mtime=0)
    if len(blob)>220_000:
        raise ValueError('Product exceeds agreed 220 kB compressed size cap')
    with tempfile.NamedTemporaryFile(dir=a.output.parent,delete=False) as t:
        temp=Path(t.name)
        try:
            t.write(blob); t.flush()
            temp.replace(a.output)
        finally:
            temp.unlink(missing_ok=True)
    print(f"{d['run']}: {len(blob)} bytes; "+', '.join(f"+{x['lead']}h: {x['validCells']} cells" for x in d['frames']))


if __name__ == '__main__':
    main()
