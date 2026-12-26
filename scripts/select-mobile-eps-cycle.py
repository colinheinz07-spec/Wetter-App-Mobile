"""Find an actually available, newer native ICON-D2-EPS temperature cycle.
Preflight only. The existing GRIB producer still checks every member and publishes atomically.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

ROOT = 'https://opendata.dwd.de/weather/nwp/v1/m/'
LEADS = (6, 12)
MEMBERS = range(1, 21)
MAX_CANDIDATES = 2
MAX_WORKERS = 4
MAX_SECONDS = 75

def exact_cycle(value):
    run = datetime.fromisoformat(value)
    if run.tzinfo is None or run.utcoffset() != timedelta(0) or run.minute or run.second or run.microsecond or run.hour % 3:
        raise ValueError('Expected exact three-hour native UTC cycle')
    return run.astimezone(timezone.utc)

def urls(run):
    cycle = quote(run.strftime('%Y-%m-%dT%H:%M'), safe='')
    coords = [f'{ROOT}icon-d2/p/{k}/r/{cycle}/s/PT000H00M.grib2' for k in ('CLON', 'CLAT')]
    fields = [f'{ROOT}icon-d2-eps/p/T_2M/r/{cycle}/e/{m:02}/s/PT{h:03}H00M.grib2' for h in LEADS for m in MEMBERS]
    return coords + fields

def head(url):
    try:
        req = Request(url, method='HEAD', headers={'User-Agent':'WetterNah-ICON-D2-EPS/1.0'})
        with urlopen(req, timeout=6) as response:
            if response.status != 200: return 'unknown'
            return 'available'
    except HTTPError as exc:
        return 'pending' if exc.code == 404 else 'unknown'
    except (URLError, OSError, TimeoutError):
        return 'unknown'

def select(now, published, probe=head, clock=time.monotonic):
    if now.tzinfo is None or now.utcoffset() != timedelta(0):
        raise ValueError('UTC now required')
    if published is not None and (exact_cycle(published.isoformat()) != published or published > now):
        raise ValueError('Invalid publication cycle')
    latest = now.replace(hour=now.hour//3*3, minute=0, second=0, microsecond=0)
    if published is not None and published >= latest:
        return None, 'already_published', []
    deadline = clock() + MAX_SECONDS
    seen = []
    unknown = False
    for i in range(MAX_CANDIDATES):
        run = latest - timedelta(hours=i*3)
        if published is not None and run <= published: break
        inventory = urls(run)
        # A late-cycle sentinel avoids requesting all 42 files while the
        # model is still being published. Verify the full set before import.
        sentinels = [inventory[-20], inventory[-1]]
        states = {}
        def checked(url):
            if clock() >= deadline: return 'unknown'
            try:
                x = probe(url)
                return x if x in ('available', 'pending', 'unknown') else 'unknown'
            except (OSError, TimeoutError):
                return 'unknown'
        with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
            states.update(zip(sentinels,pool.map(checked,sentinels)))
            if all(x == 'available' for x in states.values()):
                other = [u for u in inventory if u not in states]
                states.update(zip(other,pool.map(checked,other)))
        unknown |= 'unknown' in states.values()
        seen.append((run.isoformat(),len(states),sum(x=='available' for x in states.values()),sum(x=='pending' for x in states.values()),sum(x=='unknown' for x in states.values())))
        if len(states)==len(inventory) and all(x=='available' for x in states.values()):
            return run, 'source_ready', seen
        if clock() >= deadline:
            unknown=True
            break
    return None, 'source_unknown' if unknown else 'source_pending', seen

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--published', default='')
    args = parser.parse_args()
    published = exact_cycle(args.published) if args.published else None
    run, state, checks = select(datetime.now(timezone.utc), published)
    for cycle,n,available,pending,unknown in checks:
        print(f'EPS source {cycle}: {n} checked, {available} available, {pending} pending, {unknown} unknown', file=sys.stderr)
    print(f'EPS decision: {state}', file=sys.stderr)
    if state=='source_unknown': return 2
    if run: print(run.isoformat())
    return 0

if __name__ == '__main__':
    sys.exit(main())
