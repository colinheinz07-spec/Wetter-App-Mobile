import importlib.util
import base64
from pathlib import Path
import numpy as np

def load(name):
    spec=importlib.util.spec_from_file_location(name,Path(__file__).with_name(name+'.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m

r=load('ingest-mobile-warnings')
def fill(v):return np.full(r.N,v,dtype=np.float32)
def field(end,**values):return {(end,k):fill(v) for k,v in values.items()}
end=10800
f=field(end,temp2=-6,gust=103,orog=100,ww=61,tground=0,rh2=96,rainTotal=21,mlcape=1500,mlcin=-25,s06=20);f[(0,'rainTotal')]=fill(0)
x=r.analyze(f,end)
assert x['frost'][0]==1 and x['wind'][0]==3 and x['rain'][0]==1 and x['ice'][0]==1
assert x['storm'][0]==3
assert r.analyze({},end)['frost'][0]==255
assert r.combine([x['frost'],fill(0).astype('uint8')],'frost')[0]==1
assert r.combine([x['frost'],fill(1).astype('uint8')],'frost')[0]==11
assert r.combine([x['storm'],x['storm']],'storm')[0]==13
assert x['stormwind'][0]==3 and x['stormrain'][0]==1 and x['hail'][0]==255
assert r.combine([x['stormwind'],x['stormwind']],'stormwind')[0]==23
assert r.combine([fill(255).astype('uint8')],'wind')[0]==255
assert r.combine([fill(2).astype('uint8'),fill(2).astype('uint8'),fill(0).astype('uint8')],'freezing')[0]==12
assert r.combine([fill(2).astype('uint8'),fill(2).astype('uint8'),fill(0).astype('uint8'),fill(0).astype('uint8')],'freezing')[0]==2
# Screenshot-inspired regression (not a historical replay): explicit freezing drizzle at the valid model hour, no intensity minimum.
trace_fields={**field(end,ww=56,tground=-.5,rainTotal=.025),**field(0,rainTotal=0)}
trace_models=[dict(model=m,run=0,step=.02,fields=trace_fields) for m in ('ICON-D2','IFS')]
trace=r.build(0,trace_models,[end])['periods'][0]
assert base64.b64decode(trace['layers']['freezing'])[0]==12
assert base64.b64decode(trace['layers']['ice'])[0]==12
assert r.analyze(field(end,temp2=39),end)['heat'][0]==4
assert r.analyze(field(end,temp2=37),end)['heat'][0]==3
assert r.analyze(field(end,ww=71,rainTotal=31,temp2=-1),end)['rain'][0]==255
assert r.analyze(field(end,ww=71,rainTotal=31,temp2=-1),end)['snow'][0]==1
models=[dict(model='ICON-D2',run=0,step=.02,fields=field(end,temp2=-4)),dict(model='GFS',run=0,step=.25,fields=field(end,temp2=-2))]
period=r.build(0,models,[end])['periods'][0]
assert np.frombuffer(base64.b64decode(period['metrics']['frost']),dtype='<i2')[0]==-40 # local highest-resolution model
assert np.frombuffer(base64.b64decode(period['metrics']['wind']),dtype='<i2')[0]==-32768
ends=list(range(10800,72*3600+1,10800))
fields={**{(e,'temp2'):fill(-2) for e in ends[:12]},**{(e,'temp2'):fill(2) for e in ends[12:14]},**{(e,'temp2'):fill(-3) for e in ends[14:]}}
models=[dict(model=m,run=0,step=.02,fields=fields) for m in ('ICON-D2','GFS')]
near=r.build(0,models,ends);watch=r.build(0,models,ends,watch=True)
assert len(near['periods'])==8 and len(watch['periods'])==16
assert watch['periods'][0]['start']==86400
assert watch['grid']['step']==.04
assert base64.b64decode(watch['periods'][0]['layers']['frost'])[0]==0 # continuing active event
assert base64.b64decode(watch['periods'][6]['layers']['frost'])[0]==11 # distinct later event
rain_fields={}
for i in range(5):
    rain_fields[(i*10800,'rainTotal')]=fill(i*8)
    rain_fields[(i*10800,'ww')]=fill(61)
assert r.analyze(rain_fields,43200)['durationrain'][0]==2
assert r.analyze(rain_fields,10800)['durationrain'][0]==2 # warn before the total has accumulated
mixed_rain=dict(rain_fields);mixed_rain[(21600,'ww')]=fill(68)
assert r.analyze(mixed_rain,10800)['durationrain'][0]==255
def storm_code(a,b):
    models=[dict(model=m,run=0,step=.02,fields=fields) for m,fields in [('ICON-D2',a),('GFS',b)]]
    return base64.b64decode(r.build(0,models,[end])['periods'][0]['layers']['storm'])[0]
assert storm_code(f,f)==23 # ingredients alone are not active warnings
explicit=dict(f);explicit[(end,'ww')]=fill(95)
convective=dict(f);convective.update(field(0,convTotal=0));convective[(end,'convTotal')]=fill(3)
assert storm_code(explicit,convective)==13
hourly={**field(end,ww=61,temp2=8),**{(i*3600,'rainTotal'):fill(v) for i,v in enumerate([0,0,17,18])}}
assert r.analyze(hourly,end)['rain'][0]==1 # not missed by 3h threshold
assert r.analyze(field(end,temp2=0),end)['frost'][0]==0
fog=field(end,temp2=2,dew=1.5,wind=5,rh2=97)
assert r.analyze(fog,end)['fogpotential'][0]==1
assert r.analyze(field(end,temp2=2,dew=-1,wind=5,rh2=97),end)['fogpotential'][0]==0
assert r.analyze(field(end,temp2=2,dew=1.5,wind=30,rh2=97),end)['fogpotential'][0]==0
assert r.analyze(field(end,temp2=2,wind=5,rh2=97),end)['fogpotential'][0]==255
assert base64.b64decode(r.build(0,[dict(model='ICON-D2',run=0,step=.02,fields=fog),dict(model='GFS',run=0,step=.25,fields=fog)],[end])['periods'][0]['layers']['fogpotential'])[0]==21
assert r.analyze({**field(end,temp2=2),**field(end-3600,temp2=-1)},end)['frost'][0]==1
regional=[dict(model='ICON-D2',run=0,step=.02,fields=field(end,temp2=-2)),dict(model='ICON-EU',run=0,step=.06,fields=field(end,temp2=-3)),dict(model='GFS',run=0,step=.25,fields=field(end,temp2=2))]
assert base64.b64decode(r.build(0,regional,[end])['periods'][0]['layers']['frost'])[0]==1 # not two independent families: keep as risk
snowfields=field(end,temp2=-2,ww=71,rainTotal=10,snowGspTotal=5,snowConTotal=1)
snowfields.update(field(0,temp2=-2,rainTotal=0,snowGspTotal=0,snowConTotal=0))
assert abs(r.fresh_snow_cm(snowfields,end)[0]-5.64)<.01
assert r.ice_causes(f,end)[0]&1
assert r.ice_causes(field(end,tground=-2,ww=71),end)[0]&2
assert r.ice_causes(field(end,tground=-1,ww=66),end)[0]&4
assert r.freezing_level(field(end,ww=56),end)[0]==2
assert r.freezing_level({},end)[0]==255
assert r.ice_level(field(end,ww=56),end)[0]==2
residual={**field(end,tground=-1,ww=0),**field(end-3600,ww=56)}
assert r.ice_causes(residual,end,3600)[0]&1
assert not r.ice_causes({**residual,**field(end,tground=2)},end,3600)[0]
# Persistent modeled icing cannot vanish just because precipitation stopped.
frozen_history={**field(end,ww=56,tground=-1),**field(end+3600,ww=0,tground=-1),**field(end+7200,ww=0,tground=-2),**field(end+10800,ww=0,tground=2)}
series=r.ice_series(frozen_history,[end,end+3600,end+7200,end+10800],3600)
assert series[end+7200][0]&1
assert not series[end+10800][0]
hourfields={(i*3600,'rainTotal'):fill(v) for i,v in enumerate([0,2,21,24])}
assert r.peak_hour_rain(hourfields,end)[0]==19
assert np.isnan(r.peak_hour_rain(field(end,rainTotal=24),end)[0])
period=r.build(0,[dict(model='ICON-D2',run=0,step=.02,fields=snowfields)],[end])['periods'][0]
assert period['metricVersion']==2
assert np.frombuffer(base64.b64decode(period['metrics']['snow']),dtype='<i2')[0]==56
assert np.frombuffer(base64.b64decode(period['metrics']['snowMin']),dtype='<i2')[0]==56
assert np.frombuffer(base64.b64decode(period['metrics']['snowMax']),dtype='<i2')[0]==56
# A second, independent model with less snowfall widens the point-specific
# possible accumulation interval; no hard-coded category endpoints.
less_snow=dict(snowfields)
less_snow[(end,'snowGspTotal')]=fill(2)
less_snow[(end,'snowConTotal')]=fill(0)
snow_models=[dict(model='ICON-D2',run=0,step=.02,fields=snowfields),dict(model='GFS',run=0,step=.25,fields=less_snow)]
ensemble=r.build(0,snow_models,[end])['periods'][0]
lo=np.frombuffer(base64.b64decode(ensemble['metrics']['snowMin']),dtype='<i2')[0]
hi=np.frombuffer(base64.b64decode(ensemble['metrics']['snowMax']),dtype='<i2')[0]
assert lo==19 and hi==56,(lo,hi)
unknown_fields=field(end,temp2=-2,ww=71)
unknown=r.build(0,[dict(model='ICON-D2',run=0,step=.02,fields=unknown_fields)],[end])['periods'][0]
assert np.frombuffer(base64.b64decode(unknown['metrics']['snowMin']),dtype='<i2')[0]==-32768
print('PASS: independent model agreement, uncertain convective signal, missing inputs, phase and own thresholds')


# Exact boundaries, missing cells and geographically independent severity.
assert r.frost_level(np.array([1,0,-.1,-9.9,-10,-19.9,-20,-20.1,np.nan])).tolist()==[0,0,1,1,2,2,2,3,255]
spatial=fill(-2);spatial[1:4]=[-10,-20,-20.1]
models=[dict(model=m,run=0,step=.02,fields={(end,'temp2'):spatial}) for m in ('ICON-D2','GFS')]
p=r.build(0,models,[end])['periods'][0]
assert p['frostThresholdVersion']==2
assert list(base64.b64decode(p['layers']['frost'])[:5])==[11,12,12,13,11]
# A warmer member cannot supply the metric for a stronger single-model risk.
models=[dict(model='ICON-D2',run=0,step=.02,fields=field(end,temp2=-13)),dict(model='GFS',run=0,step=.25,fields=field(end,temp2=-2))]
p=r.build(0,models,[end])['periods'][0]
assert base64.b64decode(p['layers']['frost'])[0]==11
assert np.frombuffer(base64.b64decode(p['metrics']['frost']),dtype='<i2')[0]==-20

# New local duration and extreme-hail reference cases.
assert r.reference_level(np.array([10.,20.,26.]),np.array([5.,5.,3.]),r.SNOW_LOW).tolist()==[2,3,5]
assert r.hail_level(np.array([0.,1.,2.,3.,7.,8.,8.1,np.nan])).tolist()==[0,1,2,3,4,4,5,255]
a=fill(3);zero=fill(0);three=fill(3);missing=fill(np.nan)
blocks=[(a,three,zero,three),(a,three,zero,three),(missing,three,zero,three),(a,three,zero,three)]
ev=r.event_totals(blocks,[10800,21600,32400,43200])
assert ev[0][0][0]==6 and ev[1][1][0]==6 and np.isnan(ev[2][0][0]) and ev[3][0][0]==3

# Stau diagnosis cannot raise an unsupported warning and must have wind data.
assert not r.stau_signal({},end,fill(100),fill(3)).any()
assert not r.stau_signal(field(end,u850=10,v850=0,rh850=90,z850=1500,orog=500),end,fill(100),fill(3)).any()

# Missing hourly data or a thaw cannot produce a Dauerfrost diagnosis.
from datetime import datetime
from zoneinfo import ZoneInfo
z=ZoneInfo('Europe/Berlin');a=int(datetime(2026,11,29,tzinfo=z).timestamp())
f={(a+i*3600,'temp2'):fill(-2) for i in range(25)}
assert r.daily_frost(f,a+13*3600)[0]
f[(a+14*3600,'temp2')]=fill(.1)
assert not r.daily_frost(f,a+13*3600)[0]
del f[(a+14*3600,'temp2')]
assert not r.daily_frost(f,a+13*3600)[0]
assert r.maximum_gust({**field(end,gust=50),**field(end-3600,gust=120)},end)[0]==120

# Native events: exact 5h and split across a dry hour, no fixed-clock requirement.
a=[fill(v) for v in [0,3,3,3,3,3,0,4,0,np.nan,4]]
e=r.native_event_totals(a)
assert e[1][0][0]==15 and e[5][1][0]==5 and e[7][0][0]==4 and e[10][1][0]==1
lo,_=r.hourly_precip_levels(a,[fill(300)]*len(a),True)
assert lo[1][0]>=3 and lo[6][0]==0 and lo[9][0]==255
rain,long=r.hourly_precip_levels([fill(v) for v in [0,5,60,5,0]],[fill(300)]*5)
assert rain[2][0]==4 and rain[0][0]==0

# A near event may extend across the 24-hour display horizon.
assert len(r.build(0,models,ends,near_hours=48)['periods'])==16

# Compact transport preserves the exact original cell values, including missing.
import struct
p=r.compact_pack(np.array([0]*100+[12]*100+[255]*100,dtype=np.uint8));assert p.startswith('r1:1:')
assert list(struct.iter_unpack('<IB',base64.b64decode(p[5:])))==[(100,0),(200,12),(300,255)]
p=r.compact_pack(np.array([-32768]*100+[-75]*100,dtype='<i2'));assert list(struct.iter_unpack('<Ih',base64.b64decode(p[5:])))==[(100,-32768),(200,-75)]

# Verify splitting preserves exact detail values and keeps the map metric-free.
import tempfile,gzip,json
with tempfile.TemporaryDirectory() as td:
    g=dict(west=5.5,south=47,step=.02,nx=4,ny=3)
    code=np.arange(12,dtype=np.uint8);metric=np.arange(12,dtype='<i2')*-10
    p=dict(start=0,end=10800,layers={'frost':r.compact_pack(code)},metrics={'frost':r.compact_pack(metric)},timing={},hourly={})
    d=dict(schema=1,generated=0,grid=g,models=[],periods=[p])
    path=Path(td)/'national-risks.json.gz';r.write_split_snapshot(d,path,'risk',tile_size=2)
    with gzip.open(path,'rt') as f:o=json.load(f)
    assert o['overview'] and 'metrics' not in o['periods'][0]
    with gzip.open(Path(td)/'details/risk-1-1.json.gz','rt') as f:tile=json.load(f)
    assert r.unpack_packet(tile['periods'][0]['metrics']['frost'],2,tile['grid']).tolist()==[[-100,-110]]

# Multi-hour freezing-rain thresholds: hourly phase and cold surfaces, no fabricated thickness.
def icing_fields(hours,rate):
    return {(i*3600,k):fill(v) for i in range(hours+1) for k,v in [('ww',66),('tground',-2),('rainTotal',i*rate)]}
for hours,rate,expected in [(3,1,3),(4,2,4),(6,2.5,5)]:
    data=icing_fields(hours,rate)
    lev,amount,duration=r.ice_episode(data,3600,3600)
    assert lev[0]==expected and abs(amount[0]-hours*rate)<.01 and duration[0]==hours
    assert r.ice_level(data,3600,3600)[0]==expected
    broken=dict(data);broken[(7200,'tground')]=fill(2)
    assert r.ice_episode(broken,3600,3600)[0][0]<expected
assert r.ice_episode(icing_fields(2,20),3600,3600)[0][0]==0
assert r.ice_causes({**field(end,tground=.5,ww=68,rainTotal=1),**field(0,rainTotal=0)},end)[0]&16
assert r.combine([fill(4).astype('uint8'),fill(4).astype('uint8'),fill(1).astype('uint8'),fill(1).astype('uint8')],'ice')[0]==22
assert r.combine([fill(4).astype('uint8'),fill(4).astype('uint8'),fill(1).astype('uint8')],'ice')[0]==24
assert r.combine([fill(5).astype('uint8'),fill(1).astype('uint8')],'ice')[0]==21
print('PASS: ice severity requires continuous native hourly evidence and independent agreement')

# A contradictory phase remains unknown and cannot manufacture a forecast
# freezing-rain warning, nor turn into an alternative cause. A distinct earlier
# verified freezing episode may still support pre-existing frozen wetness.
for ww,ptype in [(66,1),(61,3),(66,5),(70,12),(69,3)]:
    contradictory={**field(end,tground=-2,ww=ww,ptype=ptype,rh2=98,rainTotal=1),
                   **field(0,rainTotal=0)}
    assert r.freezing_level(contradictory,end)[0]==255
    assert r.ice_causes(contradictory,end)[0]==0
    assert r.ice_level(contradictory,end)[0]==255
    assert r.ice_level(contradictory,end,causes=fill(1).astype(np.uint8))[0]==1
assert r.freezing_level(field(end,ww=66,ptype=3),end)[0]==2
assert r.ice_causes(field(end,ww=66,ptype=3),end)[0]==4
print('PASS: conflicting phase is unavailable rather than a (double) freezing-rain signal')

ice_data=icing_fields(4,2)
ice_data.update({(h*3600,'temp2'):fill(-2) for h in range(5)})
ice_models=[dict(model=m,run=0,step=.02,fields=ice_data) for m in ('ICON-D2','IFS')]
ice_hour=r.build(0,ice_models,[10800])['periods'][0]['hourly']['ice'][0]
assert base64.b64decode(ice_hour['code'])[0]==14
assert np.frombuffer(base64.b64decode(ice_hour['iceAmount']),dtype='<i2')[0]==80
assert np.frombuffer(base64.b64decode(ice_hour['iceHours']),dtype='<i2')[0]==40
print('PASS: confirmed Level 4 hourly ice warnings carry the native 8 l/m² / 4h episode')

# Alpine 6h event: 36 cm meets L4 above 800 m. Its initial 4.5 cm/3h
# and 1.5 cm/1h are true increments, but not the basis for L4.
alpine={}
snow_sum=0
for hour,cm in enumerate([0,1.5,1.5,1.5,10.5,10.5,10.5,0,1.5,0]):
    snow_sum+=cm
    alpine.update(field(hour*3600,temp2=-2.5,orog=1000,ww=71,
                        snowWaterTotal=snow_sum,rainTotal=snow_sum))
alpine_models=[dict(model=name,run=0,step=.02,fields=alpine) for name in ('ICON-D2','GFS')]
alpine_packet=r.build(0,alpine_models,[10800,21600,32400])
def raw_metric(x):return np.frombuffer(base64.b64decode(x),dtype='<i2')[0]
def raw_code(x):return base64.b64decode(x)[0]
first,second,gap=alpine_packet['periods']
assert raw_code(first['layers']['snow'])==14
assert all(raw_metric(first['metrics'][k])==-32768 for k in ('snow','snowMin','snowMax'))
assert all(raw_code(row['code'])==14 for row in first['hourly']['snow'])
assert all(raw_metric(row[key])==-32768 for row in first['hourly']['snow'] for key in ('value','lo','hi'))
assert raw_code(second['layers']['snow'])==14 and raw_metric(second['metrics']['snow'])==315
assert raw_code(gap['hourly']['snow'][0]['code'])==0 and raw_code(gap['hourly']['snow'][1]['code'])==11
assert raw_metric(gap['hourly']['snow'][1]['value'])==15
assert r.local_snow_metric(fill(25),3,fill(1000),np.full(r.N,14,np.uint8))[0]
assert not r.local_snow_metric(fill(4.5),3,fill(1000),np.full(r.N,14,np.uint8))[0]
print('PASS: alpine L4 accumulation cannot be mislabeled with a short partial amount; ordinary separate snow retained')

# Handoff diagnostics: no admission policy or decoded value changes.
import io, contextlib, datetime as dt, json
w=r
n=1760000000; end=n+3600
stamp=lambda t:dt.datetime.fromtimestamp(t,dt.timezone.utc).isoformat()
def test(mode, expected, count=None):
  meta=dict(schema=2,model='IFS',run=stamp(n-1 if mode in ('stale','at_limit') else n),generated=stamp(n),grid=dict(west=5.5,south=47.,step=.02,nx=481,ny=411,missing=-32768),hours=[1],frames={'1':['temp2','gust']},scales={'temp2':.1,'gust':.1})
  now=n
  if mode=='at_limit':meta['run']=stamp(n-86400);meta['hours']=[25];meta['frames']['25']=meta['frames'].pop('1')
  if mode=='stale':meta['run']=stamp(n-86401)
  if mode=='future':meta['run']=stamp(n+1)
  if mode=='invalid':meta['schema']=9
  if mode=='empty':meta['frames']['1']=[]
  def read(url):
    if url.endswith('index.json'):
      if mode=='unreadable':raise OSError()
      return meta
    field='gust' if '-gust.json' in url else 'temp2'
    if mode=='failed' or mode=='partial' and field=='gust':raise OSError()
    return dict(schema=2,run=meta['run'],generated=meta['generated'],hour=meta['hours'][0],field=field,values=w.base64.b64encode(np.full(w.N,2,dtype='<i2').tobytes()).decode())
  w.read=read
  lines=io.StringIO()
  with contextlib.redirect_stdout(lines):
    try:o=w.load_model('IFS','ifs-de',24,now,[end])
    except (OSError,ValueError):o=None
  record=[json.loads(line.split(' ',1)[1]) for line in lines.getvalue().splitlines() if line.startswith('warning-model-handoff ')]
  assert len(record)==1 and record[0]['state']==expected,(mode,record)
  if count is not None:assert record[0]['loadedFields']==count
  if o:assert len(o['fields'])==count and all(np.allclose(x,.2) for x in o['fields'].values())
for case in [('unreadable','manifest_unreadable'),('invalid','manifest_invalid'),('future','manifest_invalid'),('stale','model_stale'),('at_limit','loaded_manifest_fields',2),('empty','no_eligible_fields',0),('failed','field_processing_failed',0),('partial','partial_field_processing',1),('success','loaded_manifest_fields',2)]:test(*case)
print('9 model-handoff regressions passed, including unchanged exact 24h boundary and decoded values')

w=load('ingest-mobile-warnings')
calls=[]
def baseline(name,branch,age,now,ends,require_complete=False):
    calls.append((name,branch,age,require_complete))
    if branch=='ifs-de' and missing: raise ValueError('stale')
    if branch=='ifs-short-de' and short_missing: raise ValueError('partial')
    return {'model':name,'branch':branch}
w.load_model=baseline
# Legacy test fixtures have no separate 0.25 degree product. Keep this isolated from live network.
w.read=lambda _: (_ for _ in ()).throw(FileNotFoundError('fallback not published'))
for missing,short_missing,expected in [(False,False,'ifs-de'),(True,False,'ifs-short-de'),(True,True,None)]:
    calls.clear()
    try: result=w.load_warning_model(('IFS','ifs-de',24),100,[10800])
    except ValueError: result=None
    assert (result and result['branch'])==expected
    assert calls==[('IFS','ifs-de',24,False)]+([('IFS','ifs-short-de',24,True)] if missing else [])
calls.clear()
assert w.load_warning_model(('GFS','gfs-de',24),100,[10800])['branch']=='gfs-de'
assert calls==[('GFS','gfs-de',24,False)]
print('Four same-family fallback routing tests passed')

# Exact new routing/provenance fixture tests use the same edited importer.
import runpy
runpy.run_path(str(Path(__file__).with_name('test-ifs-fallback-warning.py')),run_name='__main__')
# Duration rain: exact minimum 12h at unmodified reference limits; L5 strictly >90 mm / 12h.
# Small independent vectors avoid allocating a second national forecast for this unit test.
original_n=r.N;r.N=1
try:
    def duration(vals,step=1):return r.durationrain_windows([fill(v) for v in vals],[(i+1)*3600*step for i in range(len(vals))],step)
    assert all(x[0][0]==0 for x in duration([20]*6))
    # Actual published Traunstein slice 24 Dec04–10 CET, 28.7 mm.
    # Slice alone cannot establish a duration-rain level; full source windows matter.
    assert all(x[0][0]==0 for x in duration([2.1,2.4,3.4,5.4,7.4,8.0]))
    assert all(x[0][0]==4 for x in duration([7.5]*12))
    assert all(x[0][0]==5 and x[1][0]>90 and x[2][0]==12 for x in duration([8]*12))
    # One known hour with negligible rain is bridged; an unknown cannot be.
    assert all(x[0][0]==4 for x in duration([8]*5+[0]+[8]*6))
    assert duration([10]*6+[np.nan]+[10]*6)[6][0][0]==255
    assert all(x[0][0]==0 for i,x in enumerate(duration([10]*6+[np.nan]+[10]*6)) if i!=6)
    assert all(x[0][0]==0 for x in duration([40,40],3))
    assert all(x[0][0]==5 for x in duration([25]*4,3))
    assert all(x[0][0]==0 for x in duration([25,25,0,25,25],3))
    # A 12h intense episode within >72h continuous rain must not be diluted.
    # Exact overlapping windows never double-count rain or change thresholds.
    event=duration([1]*32+[9]*12+[1]*40)
    assert all(x[0][0]==5 and x[2][0]==12 and x[1][0]==108 for x in event)
    # Noncontiguous UTC slot boundaries split events even when both sides wet.
    gap=r.durationrain_windows([fill(30)]*4,[10800,21600,43200,54000],3)
    assert all(x[0][0]==0 for x in gap)
finally:r.N=original_n
print('PASS duration rain exact 12h minimum, real rolling basis, brief known gap, missing stop, coarse dry gap, UTC discontinuity, >72h episode')

# Actual original point-source codes from the same immutable warning packet.
# Projection only: unchanged parent/classification, no altered explicit rows.
import json
from copy import deepcopy
fixture=json.loads((Path(__file__).parent/'fixtures'/'regional-snow-timing-20261231.json').read_text())
grid={'nx':1,'ny':1}
def cp(v):return r.compact_pack(np.array([v],np.uint8))
for case in fixture['cases']:
    for q in case['periods']:
        if q['hours'] is None:continue
        p={'warningVersion':3,'layers':{'snow':cp(q['parent'])},'hourly':{'snow':[{'code':cp(c)} for c in q['hours']]},'timing':{'snowStart':cp(q['timing'][0]),'snowEnd':cp(q['timing'][1])}}
        previous=deepcopy(p)
        codes=r.overview_hourly_codes(p,grid)['snow']
        start,end=q['timing'];eligible=all(c==254 for c in q['hours']) and q['parent'] in {*range(1,6),*range(11,16),*range(21,26),*range(31,36)} and 0<=start<end<=3
        expected=[0 if eligible and not start<=i<end else c for i,c in enumerate(q['hours'])]
        assert [int(r.unpack_packet(c['code'],1,grid)[0,0]) for c in codes]==expected
        assert p==previous
# Exact source source-status controls: all inherited, explicit mixed rows,
# unknown, zero, invalid timing and out-of-scope hazard.
grid={'nx':6,'ny':1}
pack=lambda a:r.compact_pack(np.array(a,np.uint8))
p={'warningVersion':3,'layers':{'snow':pack([11,11,255,0,1,11])},'timing':{'snowStart':pack([2,2,2,2,1,3]),'snowEnd':pack([3,3,3,3,2,2])},'hourly':{'snow':[{'code':pack([254,254,254,254,254,254])},{'code':pack([254,11,254,254,254,254])},{'code':pack([254,0,254,254,254,254])}],'wind':[{'code':pack([11,11,255,0,1,11])}]*3}}
previous=deepcopy(p);out=r.overview_hourly_codes(p,grid);assert p==previous and out['wind']==p['hourly']['wind'];assert [r.unpack_packet(c['code'],1,grid)[0].tolist() for c in out['snow']]==[[0,254,254,254,0,254],[0,11,254,254,254,254],[254,0,254,254,0,254]]
print('PASS original snow overview timing projection; unchanged raw parent, explicit hourly rows, unknown states and unrelated hazards')

# IFS 2026-12-31 18 UTC, immutable original +90/+93 at 10.4E/51.9N:
# ptype12 is instantaneous, accumulated precipitation unchanged (18.8 mm packed,
# original difference exactly zero); ground -1.9 C. An unquantified signal
# must remain a risk but cannot establish a full interval or certain wet carry.
# Other controls below are explicitly synthetic and do not claim a real forecast.
r.N=1
E=10800
f={(0,'rainTotal'):fill(18.8),(E,'rainTotal'):fill(18.8),(E,'ptype'):fill(12),(E,'tground'):fill(-1.9),(E,'rh2'):fill(50),(2*E,'rainTotal'):fill(18.8),(2*E,'ptype'):fill(0),(2*E,'tground'):fill(-2),(2*E,'rh2'):fill(50)}
assert r.ifs_endpoint_only('IFS',f,E)[0] and r.freezing_level(f,E)[0]==2
series=r.ice_series(f,[E,2*E],E,'IFS')
assert series[E][0]&4 and series[2*E][0]&32 and not series[2*E][0]&1
assert r.ice_level(f,2*E,E,series[2*E])[0]==1
wet={**f,(E,'rainTotal'):fill(19.),(2*E,'rainTotal'):fill(19.)}
assert not r.ifs_endpoint_only('IFS',wet,E)[0] and r.ice_series(wet,[E,2*E],E,'IFS')[2*E][0]&1
assert not r.ifs_endpoint_only('ICON-D2',f,E)[0]
assert not r.ifs_endpoint_only('IFS',{**f,(E,'ww'):fill(66)},E)[0]
import itertools
models=[{'model':'ICON-D2','step':.02},{'model':'ICON-EU','step':.0625},{'model':'IFS','step':.1},{'model':'GFS','step':.25}]
for states in itertools.product((0,2,255),repeat=4):
    arr=[fill(v).astype('u1') for v in states];initial=r.combine(r.family_arrays(models,arr),'freezing')
    for unsupported in (False,True):
        clear=r.combine(r.interval_supported_codes(models,arr,[np.array([False]),np.array([False]),np.array([unsupported]),np.array([False])]),'freezing')
        result=r.retain_freezing_risk(initial,clear)
        assert not (11<=result[0]<=15 and not 11<=initial[0]<=15)
        assert result[0]>0 if 0<initial[0]<255 else result[0]==initial[0]
        if not unsupported or states[2]!=2:assert result[0]==initial[0]
print('PASS: IFS momentary phase remains a risk; possible rest icing distinguished from verified wetness; original independent denominator and no new agreement')

# Source-proven GFS interval and residual-icing regressions run in the existing warning CI.
import runpy
runpy.run_path(str(Path(__file__).with_name("test-gfs-phase-warning-support.py")))
