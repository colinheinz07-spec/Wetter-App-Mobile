"""Offline gate for the standalone KNMI shadow adapter; no network calls."""
import base64
import gzip
import importlib.util
import json
from pathlib import Path
import tempfile

import netCDF4

S = importlib.util.spec_from_file_location('adapter', Path(__file__).with_name('ingest-knmi-cloud-mask.py'))
adapter = importlib.util.module_from_spec(S)
S.loader.exec_module(adapter)


def fixture(path, bad_axis=False, bad_flag=False):
    x, y = adapter.expected_axes(2)
    with netCDF4.Dataset(path, 'w', format='NETCDF4') as data:
        data.platform, data.sensor, data.institution, data.source = 'MTG1', 'FCI', 'KNMI', 'CPP_6.1'
        for name, length in [('time', 1), ('x', 2), ('y', 2)]:
            data.createDimension(name, length)
        time = data.createVariable('time', 'f8', ('time',))
        time.units = 'seconds since 1970-01-01 00:00:00'
        time[0] = 10000
        data.createVariable('crs', 'i4').id = 'EPSG:4326'
        data.createVariable('x', 'f8', ('x',))[:] = x + bool(bad_axis)
        data.createVariable('y', 'f8', ('y',))[:] = y
        mask = data.createVariable('cldmask', 'f4', ('time', 'y', 'x'), fill_value=-1)
        mask.units, mask.flag_values, mask.flag_meanings, mask.grid_mapping = '1', [0, 1], 'clear cloudy', 'crs'
        mask[0] = [[1, -1], [0, 2 if bad_flag else 1]]
    return path.read_bytes()


def rejected(function, *args):
    try:
        function(*args)
    except ValueError:
        return
    raise AssertionError('Malformed or stale evidence was accepted')


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    source = root / 'sample.nc'
    raw = fixture(source)
    decoded = adapter.decode(raw, 11000, 2)
    assert decoded['time'] == 10000 and decoded['generated'] == 11000
    assert decoded['license'] == 'https://creativecommons.org/licenses/by/4.0/'
    assert base64.b64decode(decoded['mask']) == bytes([0, 1, 1, 255])
    rejected(adapter.decode, raw, 9999, 2)
    rejected(adapter.decode, raw, 10000 + adapter.MAX_AGE + 1, 2)
    rejected(adapter.decode, b'<html>provider error</html>', 11000, 2)
    rejected(adapter.decode, fixture(source, bad_axis=True), 11000, 2)
    rejected(adapter.decode, fixture(source, bad_flag=True), 11000, 2)
    out = root / 'candidate.json.gz'
    assert adapter.write_candidate(out, decoded)
    assert not adapter.write_candidate(out, dict(decoded, time=9999))
    assert not adapter.write_candidate(out, dict(decoded, generated=11001))
    with gzip.open(out, 'rt') as file:
        assert json.load(file) == decoded
    assert adapter.write_candidate(out, dict(decoded, time=10001))
print('Passed: freshness; missing cells; geographic order; schema; no duplicate or older writes.')
