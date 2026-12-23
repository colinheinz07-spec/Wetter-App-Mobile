"""Native point packet, halo, units and missing-data regression checks."""
import base64
import gzip
import json
import runpy
import tempfile
from unittest.mock import patch
from pathlib import Path

import numpy as np

m=runpy.run_path(str(Path(__file__).with_name('ingest-ruc-live.py')))
raw={'T_2M':np.array([272.15,276.15,278.15,280.15]),'TD_2M':np.array([270.15,273.15,275.15,277.15]),
     'U_10M':np.array([0,3,4,0]),'V_10M':np.array([0,4,0,0]),'PMSL':np.array([101300]*4),
     'RELHUM_2M':np.array([90,80,70,60]),'CLCT':np.array([100,20,10,0])}
fields=m['surface_fields'](raw)
fields['gust']=np.array([0,22,35,np.nan])
assert np.isclose(fields['temp2'][0],-1)
assert fields['wind'][0]==0 and fields['wind'][1]==18
assert fields['slp'][0]==1013
assert m['encode_field']('gust',fields['gust']).tolist()==[0,220,350,-32768]
# Archived Dec 7 RUC +0 had zeros in every available cell, including
# non-calm cells. Drop a degenerate field and try the previous-run maximum.
quality=m['gust_field']
assert quality(np.zeros(4),np.array([0,4,10,20]),0) is None
np.testing.assert_equal(quality(np.array([0,0,2,np.nan]),np.array([0,4,5,20]),0),[0,np.nan,7.2,np.nan])
np.testing.assert_equal(quality(np.array([0,0,2,np.nan]),np.array([0,4,5,20]),1),[0,0,7.2,np.nan])
np.testing.assert_equal(quality(np.zeros(2),np.zeros(2),0),[0,0])

native_uuid='c6b12daa91ad64045b26c1b6452a2a20'
try:
    m['decode'](b'not a grib','2026-12-05T22:00',parameter='VIS')
except ValueError as e:
    assert 'one complete GRIB2' in str(e)
else:
    raise AssertionError('malformed context packet accepted')
def context_decoder(blob, run, parameter=None):
    if parameter=='VIS':
        return native_uuid,np.array([110.25,82900.,np.nan,0.])
    if parameter=='CEILING':
        return native_uuid,np.array([670.125,-9.985,np.nan,123.5])
    raise ValueError('unknown parameter')
with patch.dict(m['optional_context'].__globals__,{'decode':context_decoder}):
    context=m['optional_context']('2026-12-05T22:00',native_uuid,4,
             lambda parameter,run:f'{parameter}/{run}/',lambda step:'PT000H00M.grib2',
             download=lambda url:bytes(url,'ascii'))
    assert context['visibility'].tolist()==[110.25,82900.,-1.,0.]
    assert context['ceiling'].tolist()==[670.125,-1.,-1.,123.5]
    assert m['optional_context']('2026-12-05T22:00','wrong',4,
             lambda parameter,run:'',lambda step:'',download=lambda url:b'test')=={}
    def partial(url):
        if url.startswith('CEILING'):raise OSError('fixture missing')
        return b'test'
    assert list(m['optional_context']('2026-12-05T22:00',native_uuid,4,
             lambda parameter,run:parameter,lambda step:'',download=partial))==['visibility']

lon=np.array([7.995,8.005,8.5,9.07]); lat=np.array([50.5,50.5,50.8,51.02])
run='2026-11-22T10:00:00+00:00';gen='2026-11-22T10:40:00+00:00'
gust={'run':'2026-11-22T09:00:00+00:00','valid':run,'intervalMinutes':60}
with tempfile.TemporaryDirectory() as out:
    manifest=m['build_snapshot'](out,lon,lat,fields,run,gen,gust,np.array([800,1000,1400,2000]))
    assert manifest['gridMapping']=='native-triangular-cells' and manifest['gust']==gust
    def unpack(key):
        with gzip.open(Path(out)/f'tile-{key}.json.gz','rt') as f: t=json.load(f)
        return t,np.frombuffer(base64.b64decode(t['lon']),dtype='<i4').tolist(),np.frombuffer(base64.b64decode(t['values']['temp2']),dtype='<i2').tolist()
    t1,l1,v1=unpack('7_50');t2,l2,v2=unpack('8_50')
    assert 799500 in l1 and 800500 in l1 and 799500 in l2 and 800500 in l2
    assert v1[l1.index(799500)]==-10 and v2[l2.index(800500)]==30
    assert t1['run']==run and t2['generated']==gen
    assert manifest['terrainScale']==1 and np.frombuffer(base64.b64decode(t1['terrain']),dtype='<i2')[l1.index(799500)]==800
    g=dict(west=8,south=50.5,step=.02,nx=8,ny=2)
    packet=m['build_analysis_map'](out,lon,lat,fields,run,gen,g)
    v=np.frombuffer(base64.b64decode(packet['fields']['temp2']),dtype='<i2')
    assert v[0] in [-10,30] and v[1]==30 and v[-1]==-32768
    assert packet['run']<packet['generated']
    archived=m['build_analysis_map'](out,lon,lat,fields,run,gen,g,history_context=manifest)
    with gzip.open(Path(out)/'history-source.json.gz','rt') as f: extra=json.load(f)
    assert archived==packet and set(packet['fields'])=={'temp2','dew','wind','winddir','rh2'}
    assert extra['grid']==packet['grid'] and extra['run']==packet['run'] and extra['generated']==packet['generated']
    assert set(extra['fields'])=={'cloud','slp','gust'} and extra['gust']==gust
    for value in extra['fields'].values():assert np.frombuffer(base64.b64decode(value),dtype='<i2')[-1]==-32768

    assert 'modelContext' not in manifest and 'modelContext' not in t1 and 'modelContext' not in packet
    changed=m['build_snapshot'](out,lon,lat,fields,run,gen,gust,np.array([800,1000,1400,2000]),context,native_uuid)
    new,_,_=unpack('7_50')
    assert changed['fields']==manifest['fields'] and new==t1
    with gzip.open(Path(out)/'context-7_50.json.gz','rt') as f: sidecar=json.load(f)
    assert [sidecar[k] for k in ('run','generated','key','count')]==[t1[k] for k in ('run','generated','key','count')]
    assert sidecar['gridUuid']==native_uuid
    meta=changed['modelContext']
    assert meta['kind']=='model-analysis' and meta['leadMinutes']==0 and meta['unit']=='m'
    assert meta['gridUuid']==native_uuid and meta['encoding']=='float32-le'
    assert meta['tilePrefix']=='context-'
    assert meta['verticalReference']=={'visibility':'surface','ceiling':'mean-sea-level'}
    a=np.frombuffer(base64.b64decode(sidecar['modelContext']['visibility']),dtype='<f4')
    assert a[l1.index(799500)]==110.25 and a[l1.index(800500)]==82900.
    c=np.frombuffer(base64.b64decode(sidecar['modelContext']['ceiling']),dtype='<f4')
    assert c[l1.index(799500)]==670.125 and c[l1.index(800500)]==meta['missing']

print('PASS: native source cells, border halo, genuine zero, missing values, units and completed gust interval')
