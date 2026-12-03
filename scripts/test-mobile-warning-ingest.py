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

# Private numerical regression, not sampled weather. When a 3-hour snapshot
# rolls forward, true prior native hours remain accessible to diagnose ice.
first_end=9*3600
rolled_slot=7*3600
expected_context=set(range(1*3600,7*3600,3600))
assert r.native_ice_lookback([first_end])==expected_context
assert r.native_ice_lookback([])==set()
source={(t+4*3600,k):v for (t,k),v in icing_fields(4,2).items()}
old_published_times={3*3600,6*3600,7*3600,8*3600,9*3600}
old={pair:value for pair,value in source.items() if pair[0] in old_published_times}
new={pair:value for pair,value in source.items() if pair[0] in old_published_times or pair[0] in expected_context and pair[1] in r.ICE_CONTEXT_FIELDS}
assert r.ice_episode(old,rolled_slot,3600)[0][0]==0
lev,amt,length=r.ice_episode(new,rolled_slot,3600)
assert lev[0]==4 and amt[0]==8 and length[0]==4
new.pop((5*3600,'tground'))
assert r.ice_episode(new,rolled_slot,3600)[0][0]<4
print('PASS: ongoing multi-hour severe icing survives snapshot rollover only with complete native evidence')

# NOAA archived GFS 17 Jan 2024 00 UTC, Saarbrücken/Ensheim nearest cell
# (49.25°N, 7.00°E). Runtime regression, not observational calibration.
# Binary ranges and hashes identify the original GRIB fields exactly.
fixture=json.loads(Path(__file__).with_name('fixtures').joinpath('warning-ice-gfs-saarbruecken-20240117.json').read_text())
source={}
for record in fixture['records']:
    t=record['leadHour']*3600
    f={key:entry['value'] for key,entry in record['fields'].items()}
    assert f['CFRZR'] in (0,1) and sum(f[k] for k in ('CFRZR','CRAIN','CICEP','CSNOW'))==1
    # Mutually exclusive categorical flags at this cell. The native application
    # represents a categorical freezing rain signal as ptype=3.
    source.update(field(t,ptype=3 if f['CFRZR'] else 1,tground=f['TMP'],rainTotal=f['APCP']))
old={p:v for p,v in source.items() if p[0] in old_published_times}
new={p:v for p,v in source.items() if p[0] in old_published_times|r.native_ice_lookback([first_end])}
for hour in (7,8):
    t=hour*3600
    before=r.ice_level(old,t,3600)
    after=r.ice_level(new,t,3600)
    assert before[0]==2 and after[0]==3
    assert r.ice_episode(new,t,3600)[1][0]==3.125
    assert r.combine([after],'ice')[0]==3, 'one GFS family is an L3 risk, not a confirmed warning'
assert r.ice_episode(new,9*3600,3600)[0][0]==0, 'warming and rain end the freezing phase'
print('PASS: archived GFS Saarbrücken rollover retains the 3.125 l/m² / 3h single-family risk, not a confirmed warning')

# Exercise the real load_model() entry point using native-format one-cell
# packets. Only the HTTP transport is replaced, and values are rounded exactly
# as native maps (0.1 °C / 0.1 l/m²); the source is the GRIB record above.
actual_run=r.timestamp(fixture['runUtc'])
generated='2024-01-17T06:00:00Z'  # fixture transport metadata, not a publication claim
hour_frames={str(rec['leadHour']):['tground','ptype','rainTotal'] for rec in fixture['records']}
cell=dict(south=fixture['grid'][0],west=fixture['grid'][1],step=.25,nx=1,ny=1,missing=-32768)
scales=dict(tground=.1,ptype=1,rainTotal=.1)
index=dict(schema=2,model='GFS',run=fixture['runUtc'],generated=generated,grid=cell,scales=scales,
           hours=list(map(int,hour_frames)),frames=hour_frames)
packets={'index.json':index}
for (t,k),a in source.items():
    h=t//3600
    packed=base64.b64encode(np.array([np.rint(a[0]/scales[k])],dtype='<i2').tobytes()).decode()
    packets[f'{h}-{k}.json.gz?v={generated}']=dict(schema=2,run=index['run'],generated=generated,hour=h,field=k,values=packed)
original=r.read,r.GRID,r.N
try:
    r.read=lambda url:packets[url.rsplit('/',1)[1]]
    r.GRID=cell
    r.N=1
    loaded=r.load_model('GFS','offline-replay',24,actual_run+6*3600+5*60,[actual_run+first_end])['fields']
    assert (actual_run+5*3600,'tground') in loaded, 'actual native loader must retain the f005 pre-window endpoint'
    lev,amt,length=r.ice_episode(loaded,actual_run+7*3600,3600)
    assert lev[0]==3 and abs(amt[0]-3.1)<.01 and length[0]==3
finally:
    r.read,r.GRID,r.N=original
print('PASS: native packet reader retains real archived GFS endpoint; precision-aware replay 3.1 l/m² / 3h')
