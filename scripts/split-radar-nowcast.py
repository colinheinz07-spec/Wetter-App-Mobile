"""Split a validated RV packet into run-addressed, independently compressed frames."""
import gzip
import json
import base64
import datetime as dt
import numpy as np
import re
import sys
import os
from radar_rolling_forecast import accumulate_windows, encode_summary, load_ry_ledger
from pathlib import Path

def split(packet, target, ledger_path=None):
    g = packet['grid']
    n = g['nx'] * g['ny']
    assert packet['schema'] == 1 and packet['product'] == 'RV' and packet['intervalMinutes'] == 5
    run = int(dt.datetime.fromisoformat(packet['time']).timestamp())
    leads = list(range(5, 121, 5))
    assert set(packet['frames']) == {str(lead) for lead in leads}
    target.mkdir(parents=True, exist_ok=True)
    tile_size = 128
    manifest = dict(schema=1, product='RV-split', time=packet['time'], grid=g, intervalMinutes=5, leads=leads, pointTileSize=tile_size)
    decoded = {}
    for lead in leads:
        amount = packet['frames'][str(lead)]
        raw = base64.b64decode(amount, validate=True)
        assert len(raw) == n * 2
        decoded[lead] = np.frombuffer(raw, dtype='<i2').reshape(g['ny'], g['nx'])
        frame = dict(schema=1, product='RV-frame', time=packet['time'], lead=lead, grid=g, intervalMinutes=5, amount=amount)
        (target / f'{run}-{lead}.json.gz').write_bytes(gzip.compress(json.dumps(frame, separators=(',', ':')).encode(), compresslevel=5, mtime=0))
    try:
        observed=load_ry_ledger(ledger_path,g,packet['time']) if ledger_path else {}
    except (OSError,ValueError,TypeError,KeyError) as exc:
        print('Rolling precursor unavailable:',str(exc)[:160],file=sys.stderr)
        observed={}
    # Each spatial tile includes all forecast leads. A single point request
    # now needs only its tile, not the complete 83 MB nationwide payload.
    for y in range(0, g['ny'], tile_size):
        for x in range(0, g['nx'], tile_size):
            nx, ny = min(tile_size, g['nx']-x), min(tile_size, g['ny']-y)
            tile_grid = {**g, 'west':g['west']+x*g['step'], 'south':g['south']+y*g['step'], 'nx':nx, 'ny':ny}
            frames = {str(lead):base64.b64encode(a[y:y+ny,x:x+nx].tobytes()).decode('ascii') for lead,a in decoded.items()}
            tile = dict(schema=1, product='RV-point-tile', time=packet['time'], intervalMinutes=5, grid=tile_grid, x=x, y=y, frames=frames)
            tile_obs={h:a[y:y+ny,x:x+nx] for h,a in observed.items()}
            tile_fore={h:a[y:y+ny,x:x+nx] for h,a in decoded.items()}
            try:
                result=accumulate_windows(tile_obs,tile_fore,(ny,nx))
                tile['rollingHourDiagnostic']=encode_summary(result,tile_grid,packet['time'],tile_obs)
            except ValueError as exc:
                print('Rolling forecast diagnostic unavailable:',str(exc)[:120],file=sys.stderr)
            (target / f'{run}-point-{x}-{y}.json.gz').write_bytes(gzip.compress(json.dumps(tile,separators=(',',':')).encode(), compresslevel=5, mtime=0))
    (target / 'index.json').write_text(json.dumps(manifest, separators=(',', ':')), encoding='utf-8')

def retain_tree(lines, current_time, retention_minutes=30):
    current = int(dt.datetime.fromisoformat(current_time).timestamp())
    if not retention_minutes >= 25:
        raise ValueError('Retain every run the client can still accept')
    for line in lines:
        match = re.fullmatch(r'100644 blob [0-9a-f]{40,64}\t(\d+)-(?:point-\d+-\d+|\d+)\.json\.gz', line.rstrip('\n'))
        if not match:
            continue
        run = int(match.group(1))
        if run % 300 == 0 and current - retention_minutes * 60 <= run < current:
            yield line


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == '--retain-tree':
        manifest = json.loads(Path(sys.argv[2]).read_text())
        for line in retain_tree(sys.stdin, manifest['time']):
            sys.stdout.write(line)
    else:
        with gzip.open('data/radar-nowcast.json.gz', 'rt') as f:
            split(json.load(f), Path('data/rv-split'), os.environ.get('RV_RY_LEDGER_FILE'))
