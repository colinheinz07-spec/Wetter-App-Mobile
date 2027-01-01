"""Snow warning basis must be the triggering amount, not the event slices."""
import importlib.util, numpy as np, base64, json, datetime as dt
from pathlib import Path
root=Path(__file__).parent
s=importlib.util.spec_from_file_location('r',root/'ingest-mobile-warnings.py');r=importlib.util.module_from_spec(s);s.loader.exec_module(r)
r.N=2;r.GRID=dict(west=12.98,south=47.57,step=.02,nx=2,ny=1)
fill=lambda a:np.asarray([a,a],np.float32)
a=[fill(2)]*24;h=[np.array([500.,900.],np.float32)]*24
before,_=r.hourly_precip_levels(a,h,True);after,_,basis=r.hourly_precip_levels(a,h,True,with_snow_basis=True)
assert all(np.array_equal(o,n) for o,n in zip(before,after)); assert after[0][0]==4; assert basis[0][0][0]==48 and basis[0][1][0]==24; assert r.snow_reference(*basis[0])[0]==4; assert not r.local_snow_metric(a[0],1,h[0],after[0])[0]
ends=list(range(10800,24*3600+1,10800)); fields={}
for i in range(25):
 t=i*3600
 for k,v in [('orog',500),('temp2',-3),('snowWaterTotal',i*2),('rainTotal',i*2),('ww',73),('dew',-4),('gust',50),('wind',15),('rh2',99)]: fields[(t,k)]=fill(v)
models=[dict(model=name,run=0,step=step,fields=fields) for name,step in [('ICON-D2',.02),('IFS',.1)]]
pkt=r.build(0,models,ends,near_hours=24);decode=lambda s:np.frombuffer(base64.b64decode(s),dtype='<i2')
for n in pkt['periods']:
 code=base64.b64decode(n['layers']['snow'])[0]; b=decode(n['metrics']['snowBasis'])[0]/10; hrs=decode(n['metrics']['snowBasisHours'])[0]/10; orog=decode(n['metrics']['snowBasisOrog'])[0];
 assert code==14,(code,b,hrs); assert b>=45 and hrs==24 and orog==500,(b,hrs,orog);assert decode(n['metrics']['snow'])[0]==-32768
 assert n['snowBasisSources'][0]['model']=='ICON-D2'; assert decode(n['metrics']['snowBasisSource'])[0]==0
# Same-family higher severity must not provide the selected basis if the finer
# model contributes a valid different level.
fields2={k:v.copy() for k,v in fields.items()}; fields2.update({(i*3600,'snowWaterTotal'):fill(i*4) for i in range(25)})
mods=[dict(model='ICON-D2',run=0,step=.02,fields=fields),dict(model='ICON-EU',run=0,step=.0625,fields=fields2),dict(model='IFS',run=0,step=.1,fields=fields)]
first=r.build(0,mods,ends,near_hours=24)['periods'][0]
assert base64.b64decode(first['layers']['snow'])[0]==14 and decode(first['metrics']['snowBasisSource'])[0]==0
# Actual GFS hourly point packet replay from same forecast cycle as the 14:55
# complaint. Single member, regional cell; not a replay of independent-family agreement.
f=json.loads((root/'fixtures/snow-gfs-berchtesgaden-20261224.json').read_text());run=int(dt.datetime.fromisoformat(f['run']).timestamp());raw={(run+int(h)*3600,k):fill(v) for h,row in f['frames'].items() for k,v in row.items()};ends=[run+3600*h for h in range(3,49,3)];a=r.prepare_events(dict(model='GFS',run=run,step=.25,fields=raw),ends);assert a[0]['snow'][0]==4;assert abs(a[0]['snowBasis'][0]-84.37)<.02;assert a[0]['snowBasisHours'][0]==39;assert a[0]['snowBasisOrog'][0]==1492;assert a[0]['snowAmount'][0]<5
# The historical plain-dictionary replay above deliberately reproduces the
# old unsupported derivation, not a meteorological quantity proof. The actual
# source entry point must not promote the legacy categorical mean into SWE.
legacy=r.gfs_phase_fields_for_source({'model':'GFS'},raw,run,[int(h) for h in f['frames']]);assert legacy.phase_basis=='legacy-risk-only'
corrected=r.prepare_events(dict(model='GFS',run=run,step=.25,fields=legacy),ends)
assert np.isnan(corrected[0]['snowBasis'][0]) and np.isnan(corrected[0]['snowAmount'][0]),'unsupported 84.37 cm must remain unknown'
assert any(0<int(ev['snow'][0])<255 for ev in corrected),'potential snow signal must remain a risk'
packet=r.build(run,[dict(model='GFS',run=run,step=.25,fields=legacy)],ends,near_hours=24)
assert all(base64.b64decode(period['layers']['snow'])[0] not in range(11,16) for period in packet['periods']),'legacy-only phase is not a confirmed snow warning'
print('PASS: unchanged snow thresholds and independent quantitative witness; historical GFS 84.37 cm/39h attribution reproduced and explicitly rejected by corrected source reader; potential risk retained')
