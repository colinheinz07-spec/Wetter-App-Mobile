import importlib.util
import numpy as np
from pathlib import Path
spec=importlib.util.spec_from_file_location('r',Path(__file__).with_name('ingest-mobile-warnings.py'));r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);r.N=3
def arr(v):return np.array(v,dtype=np.float32)
a=[arr([v,0,6]) for v in [4.1,4.1,4.1,4.3,4.3,4.3]]
# 25.2 mm / 6 hours at point 0; dry point 1; 36 mm/6 at point2.
before=r.hourly_precip_levels(a,[arr([0,0,0])]*6,with_basis=True)
after=r.hourly_precip_levels(a,[arr([0,0,0])]*6,with_short_basis=True)
for old,new in zip(before[0],after[0]):np.testing.assert_equal(old,new)
for i,(amount,h,off,u) in enumerate(after[3]):
 assert after[0][i][0]==1 and abs(amount[0]-25.2)<.01 and h[0]==6 and off[0]==5-i and not u[0]
 assert after[0][i][1]==0
lev,mm,hrs,off,unc=after[0][0],*after[3][0]
meta=r.short_basis_meta(2,hrs,off,unc);assert int(meta[0])==256
# coarse same six-hour pattern actual fields and raw hourly totals.
r.N=1
r.stau_signal=lambda *x:np.zeros(r.N,np.uint8)
def fill(v):return np.array([v],np.float32)
f={}
for i,v in enumerate([0,4.1,8.2,12.3,16.6,20.9,25.2]):
 f[i*3600,'rainTotal']=fill(v);f[i*3600,'temp2']=fill(5);f[i*3600,'ww']=fill(61)
m={'fields':f}
pr=r.prepare_events(m,[10800,21600])
for i,e in enumerate(pr):
 assert e['rain'][0]==1
 mm,h,off,unc=e['shortRainBasis'];print(i,mm,h,off,unc);assert abs(mm[0]-25.2)<.01 and h[0]==6 and off[0]==3-i*3 and not unc[0]
# one-hour severity derives from native data (no six-hour average).
for i,v in enumerate([0,1,16,17]):f[i*3600,'rainTotal']=fill(v)
pr=r.prepare_events(m,[10800])[0]
mm,h,off,unc=pr['shortRainBasis'];assert mm[0]==15 and h[0]==1 and off[0]==-1 and not unc[0]
# Mixed phase at actual peak is not silently described as liquid rain.
f[7200,'ww']=fill(68)
pr=r.prepare_events(m,[10800])[0];assert pr['rain'][0]==255 and r.analyze(f,10800)['rain'][0]==255
print('PASS unchanged short rainfall levels, six-hour rolling window, exact one-hour maximum and uncertain phase bit')
# Archived exact point values from original 12Z ICON-D2 SHA
# 5130c066fd44bc5544853dcdc02b26cbb1d0f343; valid Dec25 03–09 UTC.
r.GRID=dict(west=10.10,south=47.46,step=.02,nx=1,ny=1)
f={}
for i,(total,t,ww) in enumerate(zip([20.8,24.1,27.9,33.1,37.8,42.4,45.9],[.6,.7,.8,1.6,2.3,2.5,2.7],[73,73,73,63,63,63,63])):
 f[i*3600,'rainTotal']=fill(total);f[i*3600,'temp2']=fill(t);f[i*3600,'ww']=fill(ww)
for i,swe in [(0,5.8),(3,10.5),(6,10.5)]:
 f[i*3600,'snowGspTotal']=fill(swe);f[i*3600,'snowConTotal']=fill(0)
assert abs(r.liquid_amount(f,10800)[0]+r.liquid_amount(f,21600)[0]-25.1)<.01
assert abs(r.short_rain_components(f,10800)[0][0]+r.short_rain_components(f,21600)[0][0]-20.4)<.01
actual=r.prepare_events({'fields':f},[10800,21600]);assert all(e['rain'][0]==0 for e in actual)
m={'model':'ICON-D2','run':0,'step':.02,'fields':f}
packet=r.build(0,[m],[10800,21600],near_hours=24)
import base64
for p in packet['periods']:assert base64.b64decode(p['layers']['rain'])[0]==0
# Positive control same total but all liquid; exact basis remains unchanged.
for i,v in enumerate([0,4.1,8.2,12.3,16.6,20.9,25.2]):
 f[i*3600,'rainTotal']=fill(v);f[i*3600,'temp2']=fill(9);f[i*3600,'ww']=fill(95);f[i*3600,'gust']=fill(75);f[i*3600,'ship']=fill(2)
for i in [0,3,6]:f[i*3600,'snowGspTotal']=fill(0)
packet=r.build(0,[m],[10800,21600],near_hours=24,hail={10800:fill(0)})
for p in packet['periods']:
 assert base64.b64decode(p['layers']['rain'])[0]==1
 assert base64.b64decode(p['layers']['stormrain'])[0]==1
 assert base64.b64decode(p['layers']['stormwind'])[0]==2
 assert base64.b64decode(p['layers']['hail'])[0]==1
 def metric(k):return np.frombuffer(base64.b64decode(p['metrics'][k]),dtype='<i2')[0]/10
 assert abs(metric('shortRainBasis')-25.2)<.01
 assert abs(metric('stormRainBasis')-25.2)<.01
 assert metric('stormwind')==75 and metric('hailShip')==2
 if 'hail' in p['metrics']:assert metric('hail')==-3276.8
print('PASS archived Balderschwang false L1 eliminated; positive control, rain+stormrain exact basis, stormwind75km/h and independent SHIP2 retained')
# Known native rain hour remains valid even when adjacent phase is missing.
f2={(0,'rainTotal'):fill(0),(3600,'rainTotal'):fill(18),(3600,'ww'):fill(63)}
assert r.analyze(f2,10800)['rain'][0]==1
m2={'model':'ICON-D2','run':0,'step':.02,'fields':f2}
p=r.build(0,[m2],[10800],near_hours=24)['periods'][0]
assert base64.b64decode(p['layers']['rain'])[0]==1
assert np.frombuffer(base64.b64decode(p['metrics']['shortRainBasis']),dtype='<i2')[0]==180
print('PASS known native rain hour survives missing adjacent phase')
# Archived actual continuous event at Balderschwang, same immutable D2 run.
f3={}
for i,(total,t,ww) in enumerate(zip([20.8,24.1,27.9,33.1,37.8,42.4,45.9],[.6,.7,.8,1.6,2.3,2.5,2.7],[73,73,73,63,63,63,63])):
 f3[i*3600,'rainTotal']=fill(total);f3[i*3600,'temp2']=fill(t);f3[i*3600,'ww']=fill(ww)
for i,swe in [(0,5.8),(3,10.5),(6,10.5)]:f3[i*3600,'snowGspTotal']=fill(swe);f3[i*3600,'snowConTotal']=fill(0)
for i,total,t,ww in [(9,52.2,3.4,55),(12,54.2,3.3,55),(15,58.0,3.4,55),(18,61.5,3.7,55),(21,62.2,4.1,51)]:
 for k,v in [('rainTotal',total),('temp2',t),('ww',ww),('snowGspTotal',10.5),('snowConTotal',0)]:f3[i*3600,k]=fill(v)
ends=[i*3600 for i in range(3,22,3)]
before=r.durationrain_windows([r.liquid_amount(f3,e) for e in ends],ends,3)
after=r.prepare_events({'fields':f3},ends)
assert all(row[0][0]==2 and abs(row[1][0]-33.4)<.01 for row in before)
assert all(row['durationrain'][0]==1 and abs(row['durationrainBasis'][0]-28.7)<.01 and row['durationrainAmbiguous'][0] for row in after)
# Upper bound crossing threshold is risk, not confirmed by two ambiguous model signals.
f4={}
for i,(total,swe,ww) in enumerate(zip([0,5,10,15,20,25,35],[0,2,4,5,5,5,5],[73,73,73,63,63,63,63])):
 for k,v in [('rainTotal',total),('temp2',2),('ww',ww),('snowGspTotal',swe),('snowConTotal',0)]:f4[i*3600,k]=fill(v)
mods=[{'model':k,'run':0,'step':d,'fields':f4} for k,d in [('ICON-D2',.02),('GFS',.25)]]
packet=r.build(0,mods,[10800,21600],near_hours=24)
assert [base64.b64decode(p['layers']['rain'])[0] for p in packet['periods']]==[1,11]
# Complete independent ordinary rain coarse source (no native hours) retains actual warning.
clear={}
for i in range(5):
 for k,v in [('rainTotal',i*10),('ww',61),('temp2',7),('snowGspTotal',0),('snowConTotal',0)]:clear[i*10800,k]=fill(v)
mods=[{'model':k,'run':0,'step':d,'fields':clear} for k,d in [('ICON-D2',.02),('GFS',.25)]]
packet=r.build(0,mods,[10800,21600,32400,43200],near_hours=24)
assert all(base64.b64decode(p['layers']['durationrain'])[0]==12 for p in packet['periods'])
print('PASS archived durationrain L2→L1, two ambiguous upper bounds not confirmed, valid coarse two-family duration warning retained')
# Raw-hour maximum with phase evidence only at coarse endpoint must not
# become a confirmed warning solely from two identical unverified estimates.
f5={(0,'rainTotal'):fill(0),(3600,'rainTotal'):fill(1),(7200,'rainTotal'):fill(18),(10800,'rainTotal'):fill(19),(10800,'ww'):fill(61),(10800,'temp2'):fill(8)}
mods=[{'model':k,'run':0,'step':d,'fields':f5} for k,d in [('ICON-D2',.02),('GFS',.25)]]
p=r.build(0,mods,[10800],near_hours=24)['periods'][0]
assert base64.b64decode(p['layers']['rain'])[0]==1
assert np.frombuffer(base64.b64decode(p['metrics']['shortRainBasis']),dtype='<i2')[0]==170
print('PASS unclassified interior raw hour is risk rather than confirmed despite two sources')
# A stronger ambiguous 12h upper bound cannot erase an independent,
# exact clear lower 12h qualifying window within the same wet episode.
f6={}
for i in range(9):
 raw=min(i,4)*15+max(0,i-4)*9;swe=min(i,4)
 for k,v in [('rainTotal',raw),('temp2',6),('ww',61),('snowGspTotal',swe),('snowConTotal',0)]:f6[i*10800,k]=fill(v)
ends=[i*10800 for i in range(1,9)]
models6=[{'model':k,'run':0,'step':d,'fields':f6} for k,d in [('ICON-D2',.02),('GFS',.25)]]
events=r.prepare_events(models6[0],ends)
assert all(e['durationrain'][0]>=3 and e['durationrainAmbiguous'][0] for e in events)
assert all(e['durationrainClearBasis'][0][0]==0 for e in events[:4])
assert all(e['durationrainClearBasis'][0][0]==2 and abs(e['durationrainClearBasis'][1][0]-36)<.01 for e in events[4:])
packet=r.build(0,models6,ends,near_hours=24)
for i,p in enumerate(packet['periods']):
 def metric(k):return np.frombuffer(base64.b64decode(p['metrics'][k]),dtype='<i2')[0]/10
 code=base64.b64decode(p['layers']['durationrain'])[0]
 if i<4:
  assert 0<code<=5 and metric('durationrainAmbiguous')==1
 else:
  assert code==12 and metric('durationrainBasis')==36 and metric('durationrainBasisHours')==12 and metric('durationrainAmbiguous')==0
  assert p['end']+metric('durationrainBasisEnd')*3600==86400
print('PASS ambiguous duration phase remains risk; later clear L2 confirmed with exact witness')
# Native explicit-liquid endpoint plus actual solid mass is an upper bound,
# not a clear native amount. A truly clear intensive hour later stays confirmed.
f7={}
for i,(total,swe) in enumerate([(0,0),(20,2),(60,4),(86,4)]):
 for k,v in [('rainTotal',total),('temp2',6),('ww',61),('snowGspTotal',swe),('snowConTotal',0)]:f7[i*3600,k]=fill(v)
mods=[{'model':k,'run':0,'step':d,'fields':f7} for k,d in [('ICON-D2',.02),('GFS',.25)]]
p=r.build(0,mods,[10800],near_hours=24)['periods'][0]
assert base64.b64decode(p['layers']['rain'])[0]==12
codes=[base64.b64decode(row['code'])[0] for row in p['hourly']['rain']]
assert codes[0]<10 and codes[1]<10 and codes[2]==12,codes
m=np.frombuffer(base64.b64decode(p['hourly']['rain'][2]['shortRainBasis']),dtype='<i2')[0]/10
assert m==26
print('PASS ambiguous native liquid-endpoint residual remains risk; clear 26mm/1h retained as L2 with exact source witness')
