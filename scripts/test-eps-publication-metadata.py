#!/usr/bin/env python3
import base64
import gzip
import hashlib
import json
from pathlib import Path
import runpy
import unittest
from datetime import datetime,timedelta,timezone

metadata=runpy.run_path(str(Path(__file__).with_name('eps-publication-metadata.py')))['metadata']


def packet():
    n=551*451
    run=datetime(2026,12,27,3,tzinfo=timezone.utc)
    frames=[dict(lead=h,valid=(run+timedelta(hours=h)).isoformat(),memberSha256=[hashlib.sha256(f'{h}-{i}'.encode()).hexdigest() for i in range(20)],validCells=1,counts=base64.b64encode(b''.join(bytes([x])+bytes([255])*(n-1) for x in [2,6,12])).decode()) for h in [6,12]]
    return dict(schema=1,model='ICON-D2-EPS',quantity='T_2M',product='uncalibrated-member-frequencies',run=run.isoformat(),members=list(range(1,21)),thresholdsC=[-5,0,5],grid=dict(west=5,south=47,step=.02,nx=551,ny=451),frames=frames)


def compress(a):return gzip.compress(json.dumps(a).encode(),mtime=0)


class ManifestTests(unittest.TestCase):
    def test_exact_packet(self):
        a=packet();b=compress(a);m=metadata(b)
        self.assertEqual(m['run'],a['run']);self.assertEqual(m['packet']['sha256'],hashlib.sha256(b).hexdigest());self.assertEqual(m['packet']['size'],len(b));self.assertEqual(m['members'],list(range(1,21)))
        self.assertNotIn('counts',m['frames'][0]);self.assertLess(len(json.dumps(m)),4096)
    def test_invalid_packet(self):
        for change in (lambda p:p['members'].pop(),lambda p:p['frames'].pop(),lambda p:p['frames'][0]['memberSha256'].__setitem__(1,p['frames'][0]['memberSha256'][0]),lambda p:p['frames'][0].__setitem__('valid',p['run']),lambda p:p['frames'][0].__setitem__('validCells',0),lambda p:p.__setitem__('quantity','TOT_PREC'),lambda p:p['frames'][0].__setitem__('counts','AA==')):
            with self.subTest(change=change):
                p=packet();change(p)
                with self.assertRaises(ValueError):metadata(compress(p))
    def test_malformed_gzip(self):
        with self.assertRaises((ValueError,OSError)):metadata(b'invalid')

if __name__=='__main__':unittest.main()
