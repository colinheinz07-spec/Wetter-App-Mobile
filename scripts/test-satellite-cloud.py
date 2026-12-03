"""Meteosat product identity, scan timestamps, explicit cloud-free and missing pixels."""
import base64
import bz2
import datetime as dt
import gzip
import json
import runpy
import tempfile
from pathlib import Path

import netCDF4

decode=runpy.run_path(str(Path(__file__).with_name('ingest-satellite-cloud.py')))['decode']
now=dt.datetime(2026,11,22,22,20,tzinfo=dt.timezone.utc)
with tempfile.TemporaryDirectory() as d:
    path=Path(d)/'fixture.nc'
    with netCDF4.Dataset(path,'w',format='NETCDF3_CLASSIC') as ds:
        ds.source='Meteosat';ds.nominal_product_time='2026-11-22 22:00:00'
        for name,n in [('time',1),('lat',2),('lon',2)]:ds.createDimension(name,n)
        ds.createVariable('lat','f4',('lat',))[:]=[50,50.03]
        ds.createVariable('lon','f4',('lon',))[:]=[8,8.03]
        ds.createVariable('opa','i2',('time','lat','lon'),fill_value=-1)[:]=[[[0,100],[45,-1]]]
    blob=bz2.compress(path.read_bytes())
    packet=decode(blob,'CTHin202611222200nEU.nc.bz2',now)
    assert list(base64.b64decode(packet['cloud']))==[0,100,45,255]
    assert packet['grid']==dict(west=8,south=50,step=.03,nx=2,ny=2)
    for name,at in [('CTHin202611222150nEU.nc.bz2',now),('CTHin202611222200nEU.nc.bz2',now+dt.timedelta(hours=1))]:
        try:decode(blob,name,at)
        except ValueError:pass
        else:raise AssertionError('Accepted a mismatched or stale scan')
print('PASS: actual cloud opacity, clear sky, missing pixels, timestamps and metadata integrity')

# Regression: the live archive held a continent-wide uniform 100% placeholder
# despite a later official source for that timestamp carrying clear regions.
with tempfile.TemporaryDirectory() as d:
    import numpy as np
    path = Path(d) / 'europe.nc'
    nx, ny = 1601, 933
    with netCDF4.Dataset(path, 'w', format='NETCDF3_CLASSIC') as ds:
        ds.source = 'Meteosat'
        ds.nominal_product_time = '2026-11-22 22:00:00'
        for name, n in [('time', 1), ('lat', ny), ('lon', nx)]:
            ds.createDimension(name, n)
        ds.createVariable('lat', 'f4', ('lat',))[:] = 35.02 + .03*np.arange(ny)
        ds.createVariable('lon', 'f4', ('lon',))[:] = -20. + .03*np.arange(nx)
        ds.createVariable('opa', 'i2', ('time','lat','lon'), fill_value=-1)[:] = 100
    def read_packet():
        return decode(bz2.compress(path.read_bytes()),'CTHin202611222200nEU.nc.bz2',now)
    try:
        read_packet()
    except ValueError as exc:
        assert 'Uniform opaque' in str(exc)
    else:
        raise AssertionError('Accepted uniformly opaque Europe placeholder')
    with netCDF4.Dataset(path,'r+') as ds:
        ds['opa'][0, 0, 0] = 0
    assert base64.b64decode(read_packet()['cloud']).count(100) == nx*ny-1
    with netCDF4.Dataset(path,'r+') as ds:
        ds['opa'][:] = 0
    assert not any(base64.b64decode(read_packet()['cloud'])), 'Real clear-sky signal is not discarded'
print('PASS: all-opaque Europe placeholders rejected; overcast regions and clear sky retained')

# The 3 Dec provider outage left eight stale names in the listing. Reject
# by nominal timestamps before retrieving their full NetCDF payloads.
from unittest.mock import patch

publisher=runpy.run_path(str(Path(__file__).with_name('ingest-satellite-cloud.py')))
pub=publisher['main'].__globals__
NOW=dt.datetime(2026,12,3,13,6,tzinfo=dt.timezone.utc)
class OutageClock(dt.datetime):
    @classmethod
    def now(cls, tz=None):
        return NOW

STALE=[f'CTHin20261203{time}nEU.nc.bz2' for time in ('1210','1200','1150','1140','1130','1120','1110','1100')]
EDGE='CTHin202612031221nEU.nc.bz2'
NEW='CTHin202612031250nEU.nc.bz2'
BROKEN='CTHin202612031300nEU.nc.bz2'
FUTURE='CTHin202612031310nEU.nc.bz2'
INVALID='CTHin202613031250nEU.nc.bz2'
LEGACY='CTHin202612031245.nc.bz2'
assert publisher['recent_names'](' '.join([*STALE,EDGE,NEW,BROKEN,FUTURE,INVALID,LEGACY,NEW]), NOW)==[BROKEN,NEW,EDGE]

def replay_listing(names):
    seen=[]
    def get(url):
        seen.append(url.removeprefix(pub['ROOT']))
        if url==pub['ROOT']:return ' '.join(names).encode()
        return b'netCDF bytes'
    def decode_fallback(blob, name, now):
        assert blob==b'netCDF bytes' and now==NOW
        if name==BROKEN:raise ValueError('Uniform opaque CTH placeholder')
        assert name==NEW
        return {'grid':{},'time':int(publisher['capture_time'](name).timestamp())}
    with tempfile.TemporaryDirectory() as work, patch.dict(pub, get=get, decode=decode_fallback, Path=lambda _:Path(work)), patch.object(pub['dt'], 'datetime', OutageClock):
        publisher['main']()
        with gzip.open(Path(work)/'satellite-cloud.json.gz','rt') as f:
            assert json.load(f)['time']==1796302200
    return seen

assert replay_listing([*STALE,BROKEN,FUTURE,NEW])==['',BROKEN,NEW]
calls=[]
def stale_only_get(url):
    calls.append(url)
    assert url==pub['ROOT'], 'Stale scan must not be downloaded'
    return ' '.join(STALE).encode()
with patch.dict(pub,get=stale_only_get),patch.object(pub['dt'],'datetime',OutageClock):
    try:publisher['main']()
    except RuntimeError as err:assert '45-minute freshness window' in str(err)
    else:raise AssertionError('Freshness outage must remain a failure')
assert calls==[pub['ROOT']]
print('PASS: stale/future scans cause no body downloads; fresh observations, valid fallback and failure semantics retained')
