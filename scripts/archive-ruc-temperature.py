#!/usr/bin/env python3
"""Archive published RUC model analyses without backfilling missed valid times."""
import argparse
import base64
import datetime as dt
import gzip
import json
import math
import os
from pathlib import Path

WINDOW = 86400
MAX_FILE = 8_000_000
MAX_TOTAL = 96_000_000
PRODUCT = 'ruc-temperature-archive'


def serialize(value):
    return json.dumps(value, separators=(',', ':'), allow_nan=False).encode()


def read_frame(path):
    if path.stat().st_size > MAX_FILE:
        raise ValueError('compressed frame exceeds size limit')
    with gzip.open(path, 'rb') as fd:
        data = fd.read(MAX_FILE + 1)
    if len(data) > MAX_FILE:
        raise ValueError('uncompressed frame exceeds size limit')
    packet = json.loads(data)
    if packet.get('schema') != 1 or packet.get('product') != 'ruc-surface-map':
        raise ValueError('not a RUC surface analysis')
    run, generated, grid = (packet[k] for k in ('run', 'generated', 'grid'))
    if type(run) is not int or type(generated) is not int or not 0 < run <= generated:
        raise ValueError('invalid analysis time')
    nx, ny = grid['nx'], grid['ny']
    if not all(type(n) is int and n >= 2 for n in (nx, ny)) or nx * ny > 1_250_000:
        raise ValueError('invalid grid dimensions')
    if not all(math.isfinite(grid[k]) for k in ('west', 'south', 'step')) or not (
        0 < grid['step'] <= 2 and -180 <= grid['west'] <= grid['west'] + (nx-1) * grid['step'] <= 180
        and -90 <= grid['south'] <= grid['south'] + (ny-1) * grid['step'] <= 90
        and grid['scale'] == .1 and grid['missing'] == -32768
    ):
        raise ValueError('invalid grid geometry or encoding')
    temp = packet['fields']['temp2']
    if len(base64.b64decode(temp, validate=True)) != 2 * nx * ny:
        raise ValueError('temperature field does not match grid')
    return dict(schema=1, product='ruc-surface-map', run=run, generated=generated,
                grid=grid, fields={'temp2': temp})


def stage(path, contents):
    tmp = path.with_suffix(path.suffix + '.tmp')
    tmp.write_bytes(contents)
    os.replace(tmp, path)


def archive(source, folder, now):
    folder.mkdir(parents=True, exist_ok=True)
    index = folder / 'index.json'
    frames = {}
    if index.exists():
        previous = json.loads(index.read_bytes())
        if previous.get('schema') != 1 or previous.get('product') != PRODUCT:
            raise ValueError('unexpected prior archive')
        for row in previous['frames']:
            run = row['run']
            if type(run) is not int or row['file'] != f'temperature-{run}.json.gz' or run in frames:
                raise ValueError('invalid prior frame identity')
            frames[run] = row
    if source is not None:
        packet = read_frame(source)
        run, generated = packet['run'], packet['generated']
        if generated > now:
            raise ValueError('future analysis generation time')
        if run >= now - WINDOW and (run not in frames or generated > frames[run]['generated']):
            name = f'temperature-{run}.json.gz'
            payload = gzip.compress(serialize(packet), compresslevel=5, mtime=0)
            if len(payload) > MAX_FILE:
                raise ValueError('archive frame exceeds size limit')
            stage(folder / name, payload)
            frames[run] = dict(run=run, generated=generated, file=name)

    kept, size, limited = [], 0, False
    for run in sorted(frames, reverse=True):
        if run < now - WINDOW:
            continue
        row = frames[run]
        path = folder / row['file']
        if not path.is_file() or path.is_symlink():
            raise ValueError('referenced archive frame is missing or unsafe')
        size += path.stat().st_size
        if size > MAX_TOTAL:
            limited = True
            break
        kept.append(row)
    result = dict(schema=1, product=PRODUCT, source='DWD ICON-D2-RUC',
                  windowSeconds=WINDOW, capacityLimited=limited, frames=kept[::-1])
    fresh = serialize(result)
    if not index.exists() or index.read_bytes() != fresh:
        stage(index, fresh)
    names = {row['file'] for row in kept}
    for path in folder.glob('temperature-*.json.gz'):
        if path.name not in names:
            path.unlink()
    return result


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--source', type=Path, help='published analysis-map.json.gz; omit for pruning only')
    p.add_argument('--archive', type=Path, required=True)
    p.add_argument('--now', type=int, default=int(dt.datetime.now(dt.timezone.utc).timestamp()))
    args = p.parse_args()
    result = archive(args.source, args.archive, args.now)
    print(f"{len(result['frames'])} verified analysis timestamps; capacity-limited={result['capacityLimited']}")
