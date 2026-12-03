"""GeoColour history can accept delayed exact scans, not false current imagery."""
from pathlib import Path
import runpy
import tempfile
from unittest.mock import patch

mod=runpy.run_path(str(Path(__file__).with_name('ingest-satellite-archive.py')))
update=mod['update_geocolour']
globals_=update.__globals__
now=1796303700  # 2026-12-03 13:15 UTC
cutoff=now-mod['RETENTION_SECONDS']
provider=1796299800  # advertised 12:10 UTC: outside the one-hour live gate
assert now-provider==65*60

with tempfile.TemporaryDirectory() as work:
    dest=Path(work)
    existing=provider-600
    (dest / f'{existing}.jpg').touch()
    fetched=[]
    with patch.dict(globals_, latest_capture=lambda:provider, download=lambda _,stamp:fetched.append(stamp)):
        update(dest,now,cutoff)
    assert set(fetched)=={provider} | {provider - i*600 for i in range(2,17)}
    assert len(fetched)==16
    for invalid in (provider+1,now+300,cutoff-600):
        with patch.dict(globals_, latest_capture=lambda:invalid):
            try:update(dest,now,cutoff)
            except ValueError:pass
            else:raise AssertionError('Accepted malformed or out-of-retention provider timestamp')
print('PASS: bounded exact-time GeoColour backfill, including a delayed source')
