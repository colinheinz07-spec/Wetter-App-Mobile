import importlib.util
import unittest
import urllib.error
import http.client
from pathlib import Path

spec=importlib.util.spec_from_file_location('storm',Path(__file__).with_name('ingest-storm-tracks.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
TIME='2026-11-22T17:20:00Z'; T=m.epoch(TIME)
XML=f'''<konrad3d><head><metadata><reference_time>{TIME}</reference_time></metadata><data><radar><available_sweeps><elevations site="ess"/></available_sweeps></radar></data></head><cells reference_time="{TIME}"><feature identifier="7"><metadata><code>test-7</code></metadata><geometry><covered_area>9</covered_area><centroid_3d><geodetic_coordinate><latitude>50</latitude><longitude>8</longitude></geodetic_coordinate></centroid_3d><polygons_projected><geodetic_coordinates><polygon><latitudes>49.98 49.98 50.02</latitudes><longitudes>7.98 8.02 8.02</longitudes></polygon></geodetic_coordinates></polygons_projected></geometry><intensity><max_value>55</max_value><heavy_rain_potential>20</heavy_rain_potential><heavy_rain_potential_accumulation_time>30</heavy_rain_potential_accumulation_time><gust_flag>-1000000000</gust_flag><hail_flag>2</hail_flag></intensity><lightning><lightning_rate>5</lightning_rate></lightning><tracking><cell_speed>35</cell_speed></tracking><forecast><centroid_forecasts><centroid_forecast forecast_time="2026-11-22T17:35:00Z"><geodetic_coordinate><latitude>50.1</latitude><longitude>8.15</longitude></geodetic_coordinate><uncertainty_ellipse><major_axis>3</major_axis><minor_axis>1</minor_axis><angle>45</angle></uncertainty_ellipse></centroid_forecast></centroid_forecasts></forecast></feature></cells></konrad3d>'''

class TestStorms(unittest.TestCase):
    def test_fields(self):
        d=m.parse_storms(XML,T+300); c=d['cells'][0]
        self.assertEqual(c['id'],'test-7');self.assertEqual(c['point'],[8,50]);self.assertEqual(c['gustFlag'],None)
        self.assertEqual(c['rainMm'],20);self.assertEqual(c['rainMinutes'],30);self.assertEqual(c['lightning'],5)
        self.assertEqual(c['path'][0]['ellipse'],[3,1,45]);self.assertEqual(c['path'][0]['time'],T+900)
        self.assertEqual(d['radarSites'],1)
    def test_stale_and_empty(self):
        with self.assertRaises(ValueError):m.parse_storms(XML,T+1201)
        empty=f'<konrad3d><head><metadata><reference_time>{TIME}</reference_time></metadata></head><cells reference_time="{TIME}"/></konrad3d>'
        self.assertEqual(m.parse_storms(empty,T+300)['cells'],[])
    def test_warning_integrity(self):
        with self.assertRaises(ValueError):m.parse_alerts({'type':'FeatureCollection','numberMatched':2,'features':[]},T)

class TestOfficialTransport(unittest.TestCase):
    def test_exact_retry(self):
        for error in (urllib.error.HTTPError(m.WFS,502,'Bad Gateway',{},None),
                      urllib.error.URLError(TimeoutError('TLS handshake timed out')),
                      http.client.RemoteDisconnected()):
            calls=[];delays=[]
            def fetch(url):
                calls.append(url)
                if len(calls)==1:raise error
                return b'actual response'
            self.assertEqual(m.get_official(fetch,delays.append),b'actual response')
            self.assertEqual(calls,[m.WFS,m.WFS])
            self.assertEqual(delays,[3])
    def test_bounded_and_no_limit_bypass(self):
        for err,expected in [(urllib.error.HTTPError(m.WFS,429,'rate limited',{'Retry-After':'60'},None),1),
                             (urllib.error.HTTPError(m.WFS,503,'retry',{'Retry-After':'60'},None),1),
                             (urllib.error.HTTPError(m.WFS,403,'denied',{},None),1),
                             (urllib.error.HTTPError(m.WFS,404,'missing',{},None),1),
                             (ValueError('bad source'),1),
                             (TimeoutError('still broken'),2)]:
            calls=[]
            def fetch(url):
                calls.append(url);raise err
            with self.assertRaises(type(err)):m.get_official(fetch,lambda _:None)
            self.assertEqual(len(calls),expected)
    def test_provider_delay_and_no_extra_success_request(self):
        calls=[];delays=[]
        def fetch(url):
            calls.append(url)
            if len(calls)==1:raise urllib.error.HTTPError(m.WFS,503,'retry',{'Retry-After':'8'},None)
            return b'ok'
        self.assertEqual(m.get_official(fetch,delays.append),b'ok');self.assertEqual(delays,[8])
        calls.clear();self.assertEqual(m.get_official(lambda url:(calls.append(url),b'ok')[1],delays.append),b'ok');self.assertEqual(calls,[m.WFS])


# Original DWD operational sequences, not synthetic storm classifications.
class OriginalSourceTest(unittest.TestCase):
    def test_exact_source_lineage_diagnostics(self):
        import xml.etree.ElementTree as ET
        path = Path(__file__).with_name('fixtures')/'konrad-20261227'
        files = sorted(path.glob('KONRAD3D_*.xml'))
        self.assertEqual(len(files), 7)
        track = []
        for f in files:
            raw = f.read_bytes()
            t = m.epoch(ET.fromstring(raw).findtext('head/metadata/reference_time'))
            c = m.parse_storms(raw,t+300)['cells'][0]
            d = c['diagnostics']
            self.assertIsNotNone(d['vilKgM2'])
            self.assertIsNotNone(d['vilDensityGM3'])
            self.assertIsNone(d['rotationSpeedMS']) # original sentinel, never 0
            if c['id']=='2026122702100000000000':track.append((t,c))
        self.assertEqual(len(track),6)
        for i,(t,c) in enumerate(track):
            d=c['diagnostics'];self.assertEqual(d['detections'],i+1)
            if i:self.assertIn({'id':c['id'],'observed':track[i-1][0],'probabilityPercent':100.0},d['predecessors'])
        self.assertEqual(track[1][1]['diagnostics']['lightningHistory5Min'],[None,None,1.0])
        self.assertEqual(track[1][1]['lightning'],0)
        self.assertEqual(track[1][1]['rainMinutes'],60)

class TestMcdActualSource(unittest.TestCase):
    def setUp(self):
        self.p=Path(__file__).with_name('fixtures')/'mcd-20261226'
        self.ref=m.epoch('2026-12-26T22:15:00Z')
    def read(self,suffix,available):
        name='meso_20261226_'+suffix+'.xml'
        return m.parse_mcd((self.p/name).read_bytes(),name,m.epoch(available),m.mcd_reference(name)+300)
    def test_independent_observed_object_and_disappearance(self):
        before=self.read('2210','2026-12-26T22:14:48Z')
        observed=self.read('2215','2026-12-26T22:19:47Z')
        after=self.read('2220','2026-12-26T22:24:38Z')
        self.assertEqual(len(before['objects']),0); self.assertEqual(len(after['objects']),0)
        self.assertEqual(observed['sourceSha256'],'397f6f4720fe7c545fef03ec424924daa1ad2584a228235933d840db70a8368e')
        self.assertEqual(len(observed['radarSites']),17);self.assertEqual(observed['missingRadarSites'],[])
        self.assertEqual(len(observed['objects']),1)
        o=observed['objects'][0]
        self.assertEqual(o['id'],f'dwd-mcd:{self.ref}:3')
        self.assertEqual(o['sourceIntensity'],2);self.assertNotIn('level',o);self.assertNotIn('gustKmh',o);self.assertNotIn('tornado',o)
        self.assertEqual(o['point'],[6.984141,54.21318]);self.assertEqual(o['elevations'],[{'site':'ASB','angles':[0.5,1.5]}])
        self.assertEqual(o['diagnostics']['shearMaxMSKm'],6.926766)
        self.assertEqual(o['diagnostics']['rotationalMaxMS'],13.87347)
        # Exact simultaneous official KONRAD source has no convective cells.
        source=m.parse_storms((self.p/'KONRAD3D_20261226T221500.xml').read_bytes(),self.ref+300)
        self.assertEqual(source['cells'],[])
        a=m.merge_mcd(None,observed,self.ref+300)
        same=m.merge_mcd(a,{**observed,'fetchedAt':self.ref+360},self.ref+360)
        self.assertEqual(same['snapshot'],observed) # true original fetch time
        err=m.merge_mcd(same,None,self.ref+400,'source-unavailable')
        self.assertEqual(err['check']['status'],'error');self.assertEqual(err['snapshot'],observed)
        old=m.merge_mcd(err,before,self.ref+420)
        self.assertEqual(old['check']['error'],'source-regression');self.assertEqual(old['snapshot'],observed)
        cleared=m.merge_mcd(old,after,self.ref+600)
        self.assertEqual(cleared['check']['status'],'ok');self.assertEqual(cleared['snapshot']['objects'],[])
        self.assertEqual(cleared['snapshot']['observed'],self.ref+300)
    def test_stale_mismatch_and_bounds(self):
        name='meso_20261226_2215.xml'; raw=(self.p/name).read_bytes()
        for bad in (b'<html/>',raw.replace(b'22:15:00',b'22:20:00'),raw.replace(b'ASB,BOO',b'ASB,ASB')):
            with self.assertRaises((ValueError,m.ET.ParseError)):m.parse_mcd(bad,name,self.ref+287,self.ref+300)
        with self.assertRaises(ValueError):m.parse_mcd(raw,name,self.ref+287,self.ref+1201)
        with self.assertRaises(ValueError):m.parse_mcd(raw,'meso_latest.xml',self.ref+287,self.ref+300)
        with self.assertRaises(ValueError):m.parse_mcd(raw,name,None,self.ref+300)
        with self.assertRaises(ValueError):m.parse_mcd(raw,name,self.ref-10,self.ref+300)
        # Unsupported native intensity cannot be reclassified as a level.
        o=m.parse_mcd(raw.replace(b'<meso_intensity>2',b'<meso_intensity>99'),name,self.ref+287,self.ref+300)['objects'][0]
        self.assertIsNone(o['sourceIntensity']);self.assertNotIn('level',o)
    def test_fetch_exact_no_extra_requests_and_degraded_file(self):
        import tempfile,json
        calls=[]
        name='meso_20261226_2215.xml'
        def get(url,cap):
            calls.append(url)
            if url==m.MCD:return ('<a href="meso_latest.xml">latest</a><a href="'+name+'">exact</a>').encode(),None
            return (self.p/name).read_bytes(),'Sat, 26 Dec 2026 22:19:47 GMT'
        observed=m.fetch_mcd(get,lambda:self.ref+300)
        self.assertEqual(calls,[m.MCD,m.MCD+name])
        calls.clear()
        with self.assertRaises(ValueError):m.fetch_mcd(get,lambda:self.ref+1201)
        self.assertEqual(calls,[m.MCD])
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)/'mesocyclones.json'
            m.publish_mcd(out,lambda:observed,lambda:self.ref+300)
            def fail():raise TimeoutError('unavailable')
            m.publish_mcd(out,fail,lambda:self.ref+600)
            d=json.loads(out.read_text());self.assertEqual(d['snapshot'],observed);self.assertEqual(d['check']['status'],'error')
            m.publish_mcd(out,lambda:self.read('2220','2026-12-26T22:24:38Z'),lambda:self.ref+601)
            d=json.loads(out.read_text());self.assertEqual(d['snapshot']['objects'],[]);self.assertEqual(d['check']['status'],'ok')

class TestMcdPartialCoverageOriginal(unittest.TestCase):
    def test_partial_original_scans(self):
        p=Path(__file__).with_name('fixtures')/'mcd-20261231'
        for suffix,available in [('1905','2026-12-31T19:10:08Z'),('1925','2026-12-31T19:30:03Z')]:
            name='meso_20261231_'+suffix+'.xml'
            raw=(p/name).read_bytes()
            # Exact original bytes, distinct genuine validity/availability times.
            a=m.epoch(available)
            obj=m.parse_mcd(raw,name,a,a+30)
            self.assertEqual(obj['sourceSha256'],'001cab785fbb2c7ed7341337cdb7da8c5c6d106fa3b2cb7d7d7c22a8cbeb4658')
            self.assertEqual(obj['observed'],m.mcd_reference(name))
            self.assertEqual(len(obj['radarSites']),16)
            self.assertEqual(obj['missingRadarSites'],['ESS'])
            self.assertEqual(obj['objects'],[])
            prior={'schema':1,'product':'DWD-MCD-observed','snapshot':obj,'check':{'status':'ok'}}
            self.assertEqual(m.merge_mcd(prior,obj,a+30)['snapshot'],obj)
        raw=(p/'KONRAD3D_20261231T192500.xml').read_bytes()
        self.assertEqual(__import__('hashlib').sha256(raw).hexdigest(),'f401b51131dbdff9181dc03f46c7c68e8444e50ebd489884678fe3aa25d4609d')
        k=m.parse_storms(raw,m.epoch('2026-12-31T19:30:32Z'))
        self.assertEqual(k['missingRadarSites'],['ess']);self.assertEqual(k['radarSites'],16)
        self.assertEqual(len(k['cells']),1) # partial MCD is not an all-clear
    def test_positive_existing_object_with_missing_other_site_and_invalid_guards(self):
        p=Path(__file__).with_name('fixtures')/'mcd-20261226'
        raw=(p/'meso_20261226_2215.xml').read_bytes()
        name='meso_20261226_2215.xml';a=m.epoch('2026-12-26T22:19:47Z');t=a+13
        # Controlled negatives, and preserve the original valid ASB object when
        # another radar is marked absent. These are not new observations.
        for bad in (raw.replace(b'ASB,BOO',b'ASB,asb'),raw.replace(b'ASB,BOO',b'AsB,BOO'),raw.replace(b'ASB,BOO',b'zzz,BOO'),raw.replace(b'ASB,BOO',b'asb,BOO')):
            with self.assertRaises(ValueError):m.parse_mcd(bad,name,a,t)
        original=m.parse_mcd(raw,name,a,t)
        partial=m.parse_mcd(raw.replace(b',ESS,',b',ess,'),name,a,t)
        self.assertEqual(partial['missingRadarSites'],['ESS'])
        self.assertEqual(partial['objects'],original['objects'])
        with self.assertRaises(ValueError):m.parse_mcd(b'<nowcast-data><radar-stations>asb,ess</radar-stations></nowcast-data>',name,a,t)

if __name__=='__main__': unittest.main()
