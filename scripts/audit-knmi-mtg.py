"""Read-only comparison of one already downloaded KNMI MTG WCS cloud-mask
capture with independently reported clear/overcast DWD SYNOP extremes.

This is not a fog validation or a live-ingestion service. No network calls.
Usage: python scripts/audit-knmi-mtg.py CLOUD.nc SYNOP.json.gz
"""
import argparse
import base64
import datetime as dt
import gzip
import json
from pathlib import Path

import numpy as np
from netCDF4 import Dataset


def assess(mask_file, synop_file, cth_file=None):
    with Dataset(mask_file) as dataset:
        x = np.asarray(dataset.variables['x'][:])
        y = np.asarray(dataset.variables['y'][:])
        t = dataset.variables['time']
        var = dataset.variables['cldmask']
        if (x.ndim != 1 or y.ndim != 1 or not 1 < len(x) <= 1500 or not 1 < len(y) <= 1500
                or not np.isfinite(x).all() or not np.isfinite(y).all()
                or not (np.diff(x) > 0).all() or not ((np.diff(y) > 0).all() or (np.diff(y) < 0).all())
                or var.dimensions != ('time', 'y', 'x') or var.shape != (1, len(y), len(x))
                or var.units != '1' or t.shape != (1,) or t.units != 'seconds since 1970-01-01 00:00:00'
                or dataset.variables['crs'].id != 'EPSG:4326'):
            raise ValueError('Unexpected MTG WCS CRS, axes, timeline or mask units')
        time = int(t[0])
        mask = np.asarray(np.ma.filled(var[0], np.nan))
        if not np.isfinite(mask).any() or np.any(~np.isin(mask[np.isfinite(mask)], [0, 1])):
            raise ValueError('Missing or unrecognized cloud mask')
    with gzip.open(synop_file, 'rt', encoding='utf-8') as file:
        synop = json.load(file)
    if synop.get('product') != 'DWD-SYNOP-observations':
        raise ValueError('Expected DWD SYNOP observations')
    sites = {}
    for row in synop['rows']:
        cloud = row.get('values', {}).get('cloud')
        coords = (row['lon'], row['lat'], row['height'])
        if (not isinstance(cloud, (float, int)) or not 0 <= cloud <= 100
                or abs(row['time']-time) > 600 or not (x[0] <= coords[0] <= x[-1] and min(y[0], y[-1]) <= coords[1] <= max(y[0], y[-1]))):
            continue
        p = (abs(row['time']-time), -row['time'])
        if coords not in sites or p < sites[coords][0]:
            sites[coords] = (p, cloud)
    cth = None
    if cth_file:
        with gzip.open(cth_file, 'rt', encoding='utf-8') as file:
            cth = json.load(file)
        if cth.get('product') != 'DWD-METEOSAT-CTH' or cth.get('time') != time:
            raise ValueError('CTH must be a real concurrent capture')
        grid = cth['grid']
        cth_mask = np.frombuffer(base64.b64decode(cth['cloud'], validate=True), dtype='u1').reshape(grid['ny'], grid['nx'])
    paired = {str(cut): dict(clearAgree=0, clearDisagree=0, cloudyAgree=0, cloudyDisagree=0) for cut in (1, 50, 90)}
    paired_knmi = dict(clearAgree=0, clearDisagree=0, cloudyAgree=0, cloudyDisagree=0)
    missing_cth = 0
    report = dict(captureUtc=dt.datetime.fromtimestamp(time, dt.timezone.utc).isoformat(),
                  shape=list(mask.shape), clearCells=int(np.sum(mask == 0)), cloudyCells=int(np.sum(mask == 1)),
                  missingCells=int(np.sum(~np.isfinite(mask))),
                  nearbyTimeStations=len(sites), partlyCloudyExcluded=0, maskMissingAtStation=0,
                  clearAgree=0, clearDisagree=0, cloudyAgree=0, cloudyDisagree=0)
    for (lon, lat, _), (_, cloud) in sites.items():
        sampled = mask[np.argmin(abs(y-lat)), np.argmin(abs(x-lon))]
        if 12.5 < cloud < 87.5:
            report['partlyCloudyExcluded'] += 1
        elif not np.isfinite(sampled):
            report['maskMissingAtStation'] += 1
        else:
            extreme = 'cloudy' if cloud >= 87.5 else 'clear'
            observed_cloudy = cloud >= 87.5
            metric = extreme+('Agree' if sampled == observed_cloudy else 'Disagree')
            report[metric] += 1
            if cth is not None:
                cx, cy = round((lon-grid['west'])/grid['step']), round((lat-grid['south'])/grid['step'])
                if not (0 <= cx < grid['nx'] and 0 <= cy < grid['ny']) or cth_mask[cy,cx] > 100:
                    missing_cth += 1
                    continue
                paired_knmi[metric] += 1
                for cut, counts in paired.items():
                    result = cth_mask[cy,cx] >= int(cut)
                    counts[extreme+('Agree' if result == observed_cloudy else 'Disagree')] += 1
    if cth is not None:
        report.update(pairedKnmi=paired_knmi, pairedDwdCthByOpacityCut=paired, missingCth=missing_cth)
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('wcs', type=Path)
    parser.add_argument('synop', type=Path)
    parser.add_argument('--cth', type=Path)
    args = parser.parse_args()
    print(json.dumps(assess(args.wcs, args.synop, args.cth), indent=2))
