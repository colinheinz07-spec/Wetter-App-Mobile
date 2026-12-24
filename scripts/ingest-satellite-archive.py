"""Build the 24-hour timeline archive, including a capture-lag buffer."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from io import BytesIO
from itertools import islice
from pathlib import Path
import gzip
import base64
import runpy
import json
import os
import re
import sys
import shutil
import urllib.parse
import urllib.request
from xml.etree import ElementTree

from PIL import Image

ROOT = 'https://view.eumetsat.int/geoserver/mtg_fd/wms'
BOUNDS = [1, 44, 19, 58]
STEP = 600
DISPLAY_SECONDS = 24 * 3600
# The time slider is anchored to the last radar observation, not wall time.
# Retain a buffer for delayed captures and the older fallback image at its edge.
RETENTION_SECONDS = 26 * 3600


def epoch(value):
    return int(datetime.fromisoformat(value.replace('Z', '+00:00')).timestamp())


def request(params):
    url = ROOT + '?' + urllib.parse.urlencode(params)
    return urllib.request.urlopen(url, timeout=40)


def latest_capture():
    with request(dict(service='WMS', version='1.3.0', request='GetCapabilities')) as res:
        tree = ElementTree.parse(res)
    for layer in tree.findall('.//{*}Layer'):
        if (layer.findtext('{*}Name') or '').split(':')[-1] == 'rgb_geocolour':
            for dim in layer.findall('{*}Dimension'):
                if dim.get('name') == 'time':
                    return epoch(dim.get('default'))
    raise ValueError('Missing GeoColour observation clock')


def download(dest, stamp):
    target = dest / f'{stamp}.jpg'
    if target.exists():
        return stamp
    time = datetime.fromtimestamp(stamp, timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    try:
        with request(dict(service='WMS', version='1.1.1', request='GetMap', layers='rgb_geocolour',
                          styles='', srs='EPSG:4326', bbox=','.join(map(str, BOUNDS)), width=900,
                          height=700, format='image/png', transparent='true', time=time)) as res:
            warning = ' '.join(res.headers.get_all('Warning', []))
            actual = re.search(r'nearest value used: time=([\dT:.Z-]+)', warning, re.I)
            if ('nearest' in warning.lower() and not actual) or (actual and epoch(actual[1]) != stamp):
                return None
            image = Image.open(BytesIO(res.read())).convert('RGBA')
        if image.size != (900, 700) or image.getchannel('A').getextrema() != (255, 255):
            return None
        image.convert('RGB').save(target.with_suffix('.tmp'), format='JPEG', quality=88)
        os.replace(target.with_suffix('.tmp'), target)
        return stamp
    except Exception as exc:
        print(time, str(exc)[:160], flush=True)
        return None


RADAR_ROOT = 'https://opendata.dwd.de/weather/radar/radolan/ry/'
decode_radar = runpy.run_path(str(Path(__file__).with_name('ingest-radar-points.py')))['decode']


def radar_download(dest, stamp):
    target = dest / f'{stamp}.json.gz'
    if target.exists():
        return stamp
    date = datetime.fromtimestamp(stamp, timezone.utc)
    url = RADAR_ROOT + date.strftime('raa01-ry_10000-%y%m%d%H%M-dwd---bin.hdf5')
    try:
        with urllib.request.urlopen(url, timeout=35) as res:
            packet = decode_radar(res.read(), date)
        if epoch(packet['time']) != stamp:
            return None
        temp = target.with_suffix('.tmp')
        with gzip.open(temp, 'wt', compresslevel=3) as out:
            json.dump(packet, out, separators=(',', ':'))
        os.replace(temp, target)
        return stamp
    except Exception as exc:
        print('RY', date, str(exc)[:160], flush=True)
        return None


def saturated_cth(path):
    if not path.exists() or path.stat().st_size>4096:
        return False
    # Uniform full CTH rasters are <4 KiB in this publisher's gzip format.
    # A small packet alone is not evidence; inspect the actual raster bytes.
    try:
        with gzip.open(path, 'rt') as stream:
            packet = json.load(stream)
        if packet.get('product') != 'DWD-METEOSAT-CTH':
            return False
        pixels = base64.b64decode(packet['cloud'], validate=True)
        return len(pixels) >= 1_000_000 and pixels.count(100) == len(pixels)
    except (OSError, EOFError, ValueError, KeyError):
        return False


def update_cth(dest, now, cutoff):
    # Read the producer's actual capture list, never manufacture timestamps.
    # netCDF4 is not thread-safe: decode serially and bound work per job.
    ingest = runpy.run_path(str(Path(__file__).with_name('ingest-satellite-cloud.py')))
    root = ingest['ROOT']
    current = datetime.fromtimestamp(now, timezone.utc)
    names = sorted(set(re.findall(r'CTHin\d{12}n?EU\.nc\.bz2', ingest['get'](root).decode())), reverse=True)
    pending = []
    for name in names:
        scan = datetime.strptime(re.search(r'\d{12}', name)[0], '%Y%m%d%H%M').replace(tzinfo=timezone.utc)
        stamp = int(scan.timestamp())
        target = dest / f'{stamp}.cth.json.gz'
        if cutoff <= stamp <= now and stamp % 300 == 0 and (not target.exists() or saturated_cth(target)):
            pending.append((name, stamp))
    for name, stamp in pending[:8]:
        target = dest / f'{stamp}.cth.json.gz'
        # The same timestamp can appear twice in the listing. Never overwrite
        # a valid capture already saved during this run.
        if target.exists() and not saturated_cth(target):
            continue
        try:
            packet = ingest['decode'](ingest['get'](root + name), name, current, RETENTION_SECONDS)
            if packet['time'] != stamp:
                raise ValueError('CTH capture mismatch')
            temp = target.with_suffix('.tmp')
            with gzip.open(temp, 'wt', compresslevel=4) as out:
                json.dump(packet, out, separators=(',', ':'))
            os.replace(temp, target)
        except Exception as exc:
            print('CTH', name, str(exc)[:160], flush=True)


def update_phase(dest, now, cutoff):
    ingest = runpy.run_path(str(Path(__file__).with_name('ingest-radar-phase.py')))
    root = ingest['URL'].rsplit('/', 1)[0] + '/'
    current = datetime.fromtimestamp(now, timezone.utc)
    with urllib.request.urlopen(root, timeout=30) as response:
        names = sorted(set(re.findall(r'composite_HymecNG_\d{8}_\d{4}_000-hd5', response.read().decode())), reverse=True)
    pending = []
    for name in names:
        scan = datetime.strptime(name, 'composite_HymecNG_%Y%m%d_%H%M_000-hd5').replace(tzinfo=timezone.utc)
        stamp = int(scan.timestamp())
        if cutoff <= stamp <= now and stamp % 300 == 0 and not (dest / f'{stamp}.phase.json.gz').exists():
            pending.append((name, stamp))
    for name, stamp in pending[:24]:
        target = dest / f'{stamp}.phase.json.gz'
        try:
            with urllib.request.urlopen(root + name, timeout=25) as response:
                packet = ingest['decode'](response.read(), current, RETENTION_SECONDS / 60)
            if epoch(packet['time']) != stamp:
                raise ValueError('HymecNG capture mismatch')
            temp = target.with_suffix('.tmp')
            with gzip.open(temp, 'wt', compresslevel=4) as out:
                json.dump(packet, out, separators=(',', ':'))
            os.replace(temp, target)
        except Exception as exc:
            print('HymecNG', name, str(exc)[:160], flush=True)


def archive_index(now, history):
    cutoff = now - DISPLAY_SECONDS
    return dict(schema=1, bounds=BOUNDS, history=history,
                **{kind: [stamp for stamp in stamps if stamp >= cutoff]
                   for kind, stamps in history.items()})


def update_geocolour(dest, now, cutoff):
    latest = latest_capture()
    if not cutoff <= latest <= now or latest % STEP:
        raise ValueError('No aligned GeoColour capture in the retained window')
    # This is the history archive, not the live image. A delayed upstream
    # clock does not invalidate its exact earlier captures. The UI applies
    # its own freshness gate whenever it shows a current/forecast image.
    if latest < now - 3600:
        print('GeoColour source delayed; backfilling only confirmed historical times', flush=True)
    missing = (stamp for stamp in range(latest, cutoff - 1, -STEP)
               if not (dest / f'{stamp}.jpg').exists())
    # Bound actual GetMap calls per cycle. The exact-time check in download()
    # rejects the provider's nearest-image substitutions.
    stamps = list(islice(missing, 16))
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(lambda stamp: download(dest, stamp), stamps))


def main(dest):
    now = int(datetime.now(timezone.utc).timestamp())
    cutoff = now - RETENTION_SECONDS
    dest.mkdir(exist_ok=True, parents=True)
    # Satellite and radar clocks are independent. A delayed satellite image
    # must never prevent a new radar observation from entering the archive.
    try:
        update_geocolour(dest, now, cutoff)
    except Exception as exc:
        print('Satellite update delayed:', str(exc)[:160], flush=True)
    radar_step = 300
    latest_radar = (now // radar_step) * radar_step - radar_step
    # Backfill recent missing five-minute frames gradually, keeping each job bounded.
    radar_stamps = list(range(latest_radar, cutoff - 1, -radar_step))
    missing = [t for t in radar_stamps if not (dest / f'{t}.json.gz').exists()]
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(lambda t: radar_download(dest, t), missing[:24]))
    try:
        update_cth(dest, now, cutoff)
    except Exception as exc:
        print('CTH update delayed:', str(exc)[:160], flush=True)
    try:
        update_phase(dest, now, cutoff)
    except Exception as exc:
        print('HymecNG update delayed:', str(exc)[:160], flush=True)
    def retained(pattern, suffix, step):
        stamps = []
        for path in dest.glob(pattern):
            name = path.name.removesuffix(suffix)
            if not name.isdigit():
                continue
            stamp = int(name)
            if stamp < cutoff or stamp > now or stamp % step:
                path.unlink()
            else:
                stamps.append(stamp)
        return sorted(stamps)
    frames = retained('*.jpg', '.jpg', STEP)
    radar = retained('*.json.gz', '.json.gz', radar_step)
    # Keep a quarantined object's timestamp eligible for update_cth, but
    # never advertise a known saturated placeholder as an available scan.
    cth_all = retained('*.cth.json.gz', '.cth.json.gz', radar_step)
    cth = [stamp for stamp in cth_all if not saturated_cth(dest / f'{stamp}.cth.json.gz')]
    if len(cth_all) != len(cth):
        print(len(cth_all)-len(cth), 'saturated CTH captures excluded from index', flush=True)
    phase = retained('*.phase.json.gz', '.phase.json.gz', radar_step)
    # Server-side summaries use exact complete historical hours, no extra
    # upstream fetch. Bounded backfill with immutable inputs; independent
    # failure cannot invalidate the radar or satellite archives.
    try:
        build_hour = runpy.run_path(str(Path(__file__).with_name('history_phase.py')))['build']
        paired = set(radar) & set(phase)
        candidates = [end for end in sorted(paired, reverse=True)
                      if end % 3600 == 0 and end - 3600 >= cutoff
                      and all(t in paired for t in range(end-3300,end+1,300))
                      and not (dest / 'hourly-phase' / str(end) / 'liquid-evidence-v1').exists()]
        for end in candidates[:4]:
            try:
                build_hour(dest,end)
            except Exception as exc:
                print('Historical phase hour delayed:',end,str(exc)[:160],flush=True)
        for directory in (dest/'hourly-phase').glob('*'):
            if directory.is_dir() and directory.name.isdigit() and int(directory.name)-3600 < cutoff:
                shutil.rmtree(directory)
    except Exception as exc:
        print('Historical phase summary delayed:',str(exc)[:160],flush=True)

    if not frames and not radar and not cth and not phase:
        raise ValueError('Neither radar nor satellite archive has valid data')
    # Preserve the schema-1 array sizes for app versions already in use.
    history = dict(frames=frames, radar=radar, cth=cth, phase=phase)
    (dest / 'index.json').write_text(json.dumps(archive_index(now, history)))
    print(len(frames), 'verified images;', len(radar), 'verified radar scans;', len(cth), 'verified CTH captures;', len(phase), 'verified HymecNG captures', flush=True)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
