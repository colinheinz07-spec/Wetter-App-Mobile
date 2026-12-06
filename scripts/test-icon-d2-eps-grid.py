"""Compare the publishable gridded packet against DWD source at held locations."""
import argparse
import base64
import gzip
import json
from pathlib import Path
import runpy

import eccodes as ec
import numpy as np

HERE = Path(__file__).parent
G = runpy.run_path(str(HERE/'ingest-icon-d2-eps-grid.py'))
POINTS = {'Freilingen':(7.833,50.559),'Hamburg':(9.993,53.552),'Montabaur':(7.824,50.438),
          'Mittenwald':(11.263,47.441),'Helmstedt':(11.012,52.227),'Kaufbeuren':(10.621,47.882),
          'Kiel':(10.122,54.323),'Feldberg':(8.004,47.876),'Brocken':(10.617,51.799),
          'Dresden':(13.740,51.050),'Offenbach':(8.768,50.095),'Trier':(6.638,49.749)}


def field(path):
    handle=ec.codes_new_from_message(path.read_bytes())
    try:
        v=ec.codes_get_values(handle)
        if ec.codes_get(handle,'bitmapPresent'):
            v[v==ec.codes_get(handle,'missingValue')]=np.nan
        return v
    finally:
        ec.codes_release(handle)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('packet',type=Path)
    a=parser.parse_args()
    packet=json.loads(gzip.decompress(a.packet.read_bytes()))
    grid=packet['grid']; n=grid['nx']*grid['ny']
    xpath=np.deg2rad(field(a.source/'CLON.grib2'))
    ypath=np.deg2rad(field(a.source/'CLAT.grib2'))
    checked={}
    for frame in packet['frames']:
        h=frame['lead']
        original=[field(a.source/str(h)/f'm{i:02}.grib2') for i in range(1,21)]
        count_arrays=np.frombuffer(base64.b64decode(frame['counts'],validate=True),dtype=np.uint8).reshape((3,n))
        valid=(count_arrays!=255).all(axis=0)
        assert np.all(count_arrays[:,~valid]==255)
        assert np.sum(valid)==frame['validCells']
        assert np.all(np.diff(count_arrays[:,valid].astype(int),axis=0)>=0)
        assert np.max(count_arrays[:,valid])<=20
        dozen={}
        for name,(lon,lat) in POINTS.items():
            xi,yi=round((lon-grid['west'])/grid['step']),round((lat-grid['south'])/grid['step'])
            x,y=np.deg2rad([grid['west']+xi*grid['step'],grid['south']+yi*grid['step']])
            chord=np.sin((ypath-y)/2)**2+np.cos(y)*np.cos(ypath)*np.sin((xpath-x)/2)**2
            idx=int(chord.argmin())
            members=np.array([v[idx] for v in original])
            assert np.isfinite(members).all()
            predicted=[int(np.sum(members<273.15+c)) for c in packet['thresholdsC']]
            assert count_arrays[:,yi*grid['nx']+xi].tolist()==predicted,(name,h)
            dozen[name]=predicted[1]
        checked[h]=dozen
    # Incomplete member set cannot complete the job.
    i,s=G['mapping']((a.source/'CLON.grib2').read_bytes(),(a.source/'CLAT.grib2').read_bytes())
    def truncated(h,m):
        f=a.source/str(h)/f'm{m:02}.grib2'
        if m==20: raise FileNotFoundError(f)
        return f.read_bytes()
    try:
        G['calculate'](G['P']['model_run'](packet['run']),i,s,truncated)
    except FileNotFoundError:
        pass
    else:
        raise AssertionError('missing member accepted')
    print(json.dumps(checked))
    print(f'PASS: {len(checked)*len(POINTS)} independent original-file comparisons; a missing member refuses publication.')


if __name__=='__main__': main()
