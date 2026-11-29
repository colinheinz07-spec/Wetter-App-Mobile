"""Split a validated RV packet into run-addressed, independently compressed frames."""
import gzip
import json
import base64
import datetime as dt
from pathlib import Path

def split(packet, target):
    g = packet['grid']
    n = g['nx'] * g['ny']
    assert packet['schema'] == 1 and packet['product'] == 'RV' and packet['intervalMinutes'] == 5
    run = int(dt.datetime.fromisoformat(packet['time']).timestamp())
    leads = list(range(5, 121, 5))
    assert set(packet['frames']) == {str(lead) for lead in leads}
    target.mkdir(parents=True, exist_ok=True)
    manifest = dict(schema=1, product='RV-split', time=packet['time'], grid=g, intervalMinutes=5, leads=leads)
    for lead in leads:
        amount = packet['frames'][str(lead)]
        assert len(base64.b64decode(amount, validate=True)) == n * 2
        frame = dict(schema=1, product='RV-frame', time=packet['time'], lead=lead, grid=g, intervalMinutes=5, amount=amount)
        (target / f'{run}-{lead}.json.gz').write_bytes(gzip.compress(json.dumps(frame, separators=(',', ':')).encode(), compresslevel=5, mtime=0))
    (target / 'index.json').write_text(json.dumps(manifest, separators=(',', ':')), encoding='utf-8')

if __name__ == '__main__':
    with gzip.open('data/radar-nowcast.json.gz', 'rt') as f:
        split(json.load(f), Path('data/rv-split'))
