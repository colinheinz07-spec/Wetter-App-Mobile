import base64
import gzip
import json
import runpy
import struct
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name('archive-ruc-temperature.py')


class TemperatureArchive(unittest.TestCase):
    def setUp(self):
        self.home = tempfile.TemporaryDirectory()
        self.addCleanup(self.home.cleanup)
        self.folder = Path(self.home.name) / 'archive'
        self.file = Path(self.home.name) / 'source.json.gz'

    def source(self, run, generated, temp=None):
        temp = temp if temp is not None else base64.b64encode(struct.pack('<4h', -30, -32768, 0, 40)).decode()
        with gzip.open(self.file, 'wt') as fd:
            json.dump(dict(schema=1, product='ruc-surface-map', run=run, generated=generated,
                           grid=dict(west=2,south=45,step=.02,nx=2,ny=2,scale=.1,missing=-32768),
                           fields={'temp2':temp,'wind':'omit'}), fd)

    def cli(self, now, source=True, success=True):
        cmd = [sys.executable, str(SCRIPT), '--now', str(now), '--archive', self.folder]
        if source:
            cmd += ['--source', self.file]
        result = subprocess.run(cmd, capture_output=True)
        self.assertEqual(result.returncode == 0, success, result.stderr)
        path = self.folder / 'index.json'
        return path.read_bytes() if path.exists() else None

    def test_exact_timestamp_missing_unchanged_and_retention(self):
        self.source(100000,100060)
        initial = self.cli(100061)
        frame = self.folder / 'temperature-100000.json.gz'
        with gzip.open(frame, 'rt') as fd:
            p = json.load(fd)
        self.assertEqual(set(p['fields']), {'temp2'})
        self.assertEqual(struct.unpack('<4h', base64.b64decode(p['fields']['temp2'])), (-30,-32768,0,40))
        self.assertEqual(self.cli(100600), initial)
        self.source(107200,107260)
        self.assertEqual([x['run'] for x in json.loads(self.cli(107261))['frames']], [100000,107200])
        self.assertEqual([x['run'] for x in json.loads(self.cli(186401,False))['frames']], [107200])
        self.assertFalse(frame.exists())

    def test_corrupt_future_do_not_replace_prior(self):
        self.source(100000,100060)
        initial = self.cli(100061)
        self.source(100000,100091, 'eeee')
        self.assertEqual(self.cli(100092, success=False), initial)
        self.source(100000,100092)
        self.assertEqual(self.cli(100091, success=False), initial)
        self.source(100000,100093)
        self.assertEqual(json.loads(self.cli(100093))['frames'][0]['generated'], 100093)

    def test_byte_budget_keeps_newest_and_discloses_loss(self):
        fn = runpy.run_path(str(SCRIPT))['archive']
        self.source(100000,100060)
        fn(self.file,self.folder,100061)
        fn.__globals__['MAX_TOTAL'] = (self.folder / 'temperature-100000.json.gz').stat().st_size + 10
        self.source(100600,100660)
        result = fn(self.file,self.folder,100661)
        self.assertTrue(result['capacityLimited'])
        self.assertEqual([x['run'] for x in result['frames']], [100600])


if __name__ == '__main__':
    unittest.main()
