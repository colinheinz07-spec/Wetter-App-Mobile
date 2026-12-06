"""Estimate uncalibrated point air-frost frequencies from all ICON-D2-EPS members."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import tempfile
from urllib.parse import quote
from urllib.request import Request, urlopen

import eccodes as ec
import numpy as np
from scipy.spatial import cKDTree

ROOT = 'https://opendata.dwd.de/weather/nwp/v1/m/'
SOURCE = 'Datenbasis: Deutscher Wetterdienst, eigene Auswertung'
MEMBERS = tuple(range(1, 21))
UUID = 'c6b12daa91ad64045b26c1b6452a2a20'
CELLS = 542040
MAX_BYTES = 16 * 1024 * 1024


def model_run(value):
    run = datetime.fromisoformat(value)
    if run.tzinfo is None or run.utcoffset() != timedelta(0) or run.minute or run.second or run.microsecond or run.hour % 3:
        raise ValueError('Specify an exact ICON-D2-EPS cycle in UTC')
    return run.astimezone(timezone.utc)


def geometry(values):
    if not isinstance(values, dict) or not 1 <= len(values) <= 100:
        raise ValueError('Specify 1–100 named lon/lat points')
    for key, xy in values.items():
        if not isinstance(key, str) or not key or len(key) > 80 or not isinstance(xy, list) or len(xy) != 2 or not all(
                type(x) in (float, int) and np.isfinite(x) for x in xy):
            raise ValueError('Invalid named lon/lat point')
        if not -180 <= xy[0] <= 180 or not -90 <= xy[1] <= 90:
            raise ValueError('Invalid lon/lat coordinates')
    return values


def member_url(run, lead, member):
    cycle = quote(run.strftime('%Y-%m-%dT%H:%M'), safe='')
    return f'{ROOT}icon-d2-eps/p/T_2M/r/{cycle}/e/{member:02}/s/PT{lead:03}H00M.grib2'


def read(url):
    with urlopen(Request(url, headers={'User-Agent':'WetterNah-ICON-D2-EPS/1.0'}), timeout=25) as response:
        payload = response.read(MAX_BYTES + 1)
    if len(payload) > MAX_BYTES:
        raise ValueError(f'Unexpected file size: {url}')
    return payload


def decode(blob, name, units, run=None, lead=None, member=None):
    if not blob.startswith(b'GRIB') or blob[7] != 2 or int.from_bytes(blob[8:16], 'big') != len(blob) or not blob.endswith(b'7777'):
        raise ValueError('Expected exactly one complete GRIB2 message')
    g = ec.codes_new_from_message(blob)
    try:
        def get(keys): return [ec.codes_get(g, key) for key in keys.split()]
        actual = get('shortName units gridType uuidOfHGrid numberOfPoints')
        if actual != [name, units, 'unstructured_grid', UUID, CELLS]:
            raise ValueError(f'Unexpected field or grid: {actual}')
        if member is not None:
            actual = get('dataDate dataTime stepType stepUnits startStep endStep perturbationNumber typeOfEnsembleForecast numberOfForecastsInEnsemble typeOfLevel level productDefinitionTemplateNumber')
            expected = [int(run.strftime('%Y%m%d')), int(run.strftime('%H%M')), 'instant', 1, lead, lead, member, 192, 20, 'heightAboveGround', 2, 1]
            if actual != expected:
                raise ValueError(f'Unexpected member metadata for {member}: {actual}')
        a = ec.codes_get_values(g)
        if a.size != CELLS:
            raise ValueError('Unexpected cell count')
        if ec.codes_get(g, 'bitmapPresent'):
            a[a == ec.codes_get(g, 'missingValue')] = np.nan
        return a
    finally:
        ec.codes_release(g)


def spherical(lon, lat):
    x, y = np.radians(lon), np.radians(lat)
    return np.column_stack((np.cos(y)*np.cos(x), np.cos(y)*np.sin(x), np.sin(y)))


def frequency(member_values):
    if set(member_values) != set(MEMBERS):
        raise ValueError('Complete set of 20 distinct forecast members required')
    if not all(np.isfinite(v) and 190 <= v <= 350 for v in member_values.values()):
        return None
    n = sum(bool(v < 273.15) for v in member_values.values())
    return dict(membersBelowFreezing=n, probability=n/20)


def build(run, lead, points, lon_blob, lat_blob, load_member):
    if type(lead) is not int or not 0 <= lead <= 48:
        raise ValueError('Lead outside bounded importer range')
    points = geometry(points)
    lon, lat = decode(lon_blob, 'tlon', 'Degree E'), decode(lat_blob, 'tlat', 'Degree N')
    if not (np.all(np.isfinite(lon) & (np.abs(lon)<=180)) and np.all(np.isfinite(lat) & (np.abs(lat)<=90))):
        raise ValueError('Invalid coordinates')
    qx, qy = np.asarray(list(points.values())).T
    dist, indices = cKDTree(spherical(lon,lat)).query(spherical(qx,qy))
    km = 6371 * 2 * np.arcsin(dist/2)
    values, hashes = {}, {}
    def get_member(i):
        b = load_member(i)
        fields = decode(b,'2t','K',run,lead,i)
        return i,hashlib.sha256(b).hexdigest(),fields[indices]
    with ThreadPoolExecutor(max_workers=4) as pool:
        for i,h,selected in pool.map(get_member,MEMBERS):
            values[i], hashes[str(i)] = selected, h
    locations = {}
    for j,key in enumerate(points):
        if km[j] > 3.5:
            locations[key] = None
            continue
        result = frequency({i: values[i][j] for i in MEMBERS})
        locations[key] = None if result is None else dict(result, center=[float(lon[indices[j]]),float(lat[indices[j]])],distanceKm=round(float(km[j]),3))
    if not any(locations.values()):
        raise ValueError('No locations with complete, nearby, valid data')
    return dict(schema=1,product='icon-d2-eps-point-frost',model='ICON-D2-EPS',
                metric='air-temperature-at-2m-below-0C',aggregation='unweighted-member-frequency-not-calibrated',
                source=SOURCE,run=run.isoformat(),valid=(run+timedelta(hours=lead)).isoformat(),leadHours=lead,
                gridUuid=UUID,members=list(MEMBERS),memberSha256=hashes,locations=locations)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', required=True, type=model_run)
    parser.add_argument('--lead', type=int, required=True)
    parser.add_argument('--points', type=Path, required=True)
    parser.add_argument('--clon', type=Path, required=True)
    parser.add_argument('--clat', type=Path, required=True)
    parser.add_argument('--input-dir', type=Path, help='Replay files m01.grib2 … m20.grib2 instead of downloading')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    def load(i):
        return (args.input_dir/f'm{i:02}.grib2').read_bytes() if args.input_dir else read(member_url(args.run,args.lead,i))
    result = build(args.run,args.lead,json.loads(args.points.read_text()),args.clon.read_bytes(),args.clat.read_bytes(),load)
    with tempfile.NamedTemporaryFile(mode='w', dir=args.output.parent, delete=False, encoding='utf-8') as f:
        try:
            json.dump(result,f,ensure_ascii=False,separators=(',',':'),allow_nan=False)
            f.write('\n'); f.flush()
            Path(f.name).replace(args.output)
        finally:
            Path(f.name).unlink(missing_ok=True)

if __name__ == '__main__':
    main()
