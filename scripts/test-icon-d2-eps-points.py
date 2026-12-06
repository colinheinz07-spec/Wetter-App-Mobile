"""Public-source replay, separate all-cell spherical check and negative paths."""
import argparse
from datetime import timedelta
import json
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile

import eccodes as ec
import numpy as np

HERE = Path(__file__).parent
SCRIPT = HERE/'ingest-icon-d2-eps-points.py'
m = runpy.run_path(str(SCRIPT))


def rejects(call, exc=ValueError):
    try:
        call()
    except exc:
        return
    raise AssertionError('Expected rejection')


def original(path):
    g = ec.codes_new_from_message(path.read_bytes())
    try:
        a = ec.codes_get_values(g)
        if ec.codes_get(g, 'bitmapPresent'):
            a[a == ec.codes_get(g, 'missingValue')] = np.nan
        return a
    finally:
        ec.codes_release(g)


def independent(source, points):
    lon = np.deg2rad(original(source/'CLON.grib2'))
    lat = np.deg2rad(original(source/'CLAT.grib2'))
    data = [original(source/f'm{i:02}.grib2') for i in range(1,21)]
    result = {}
    for name, pos in points.items():
        x,y = np.deg2rad(pos)
        central = np.sin((lat-y)/2)**2 + np.cos(y)*np.cos(lat)*np.sin((lon-x)/2)**2
        n = np.argmin(central)
        v = [d[n] for d in data]
        result[name] = sum(float(t) < 273.15 for t in v) if np.isfinite(v).all() else None
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Original fixture directory with points.json, CLON/CLAT and m01…m20')
    args = parser.parse_args()
    base = args.source
    pts = json.loads((base/'points.json').read_text())
    run = m['model_run']('2026-12-06T09:00Z')
    freq=m['frequency']
    assert freq({i:273.15 for i in range(1,21)})['membersBelowFreezing']==0
    assert freq({i:272.95 if i<=7 else 274 for i in range(1,21)})['probability']==.35
    assert freq({i:float('nan') if i==1 else 274 for i in range(1,21)}) is None
    rejects(lambda:freq({i:274 for i in range(1,20)}))
    rejects(lambda:freq({i:274 for i in range(20)}))
    rejects(lambda:m['model_run']('2026-12-06T09:00'))
    rejects(lambda:m['geometry']({'bad':[True,52]}))
    read = lambda i:(base/f'm{i:02}.grib2').read_bytes()
    b = read(1)
    decode = m['decode']
    rejects(lambda:decode(b,'2t','K',run,9,2))
    rejects(lambda:decode(b,'2t','K',run,10,1))
    rejects(lambda:decode(b,'2t','K',run-timedelta(hours=3),9,1))
    rejects(lambda:decode(b+b,'2t','K',run,9,1))
    rejects(lambda:decode((base/'CLAT.grib2').read_bytes(),'2t','K',run,9,1))
    with tempfile.TemporaryDirectory() as temp:
        out = Path(temp)/'summary.json'
        tool = [sys.executable,str(SCRIPT),'--run','2026-12-06T09:00Z','--lead','9','--points',
                str(base/'points.json'),'--clon',str(base/'CLON.grib2'),'--clat',str(base/'CLAT.grib2'),'--output',str(out)]
        subprocess.run(tool+['--input-dir',str(base)],check=True)
        baseline=out.read_bytes()
        doc=json.loads(baseline)
        assert independent(base,pts)=={n:q['membersBelowFreezing'] for n,q in doc['locations'].items()}
        assert len(set(doc['memberSha256'].values()))==20
        assert doc['valid']=='2026-12-06T18:00:00+00:00'
        # Incomplete local fixture cannot overwrite an existing valid output.
        bad = Path(temp)/'incomplete'
        bad.mkdir()
        (bad/'m01.grib2').symlink_to((base/'m01.grib2').resolve())
        failed=subprocess.run(tool+['--input-dir',str(bad)],capture_output=True)
        assert failed.returncode!=0 and out.read_bytes()==baseline
        print(f'{len(pts)} exact independent counts, 20 distinct genuine original files, missing/wrong/duplicate inputs fail closed.')

if __name__ == '__main__':
    main()
