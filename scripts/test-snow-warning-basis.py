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
print('PASS: snow basis transport, unchanged thresholds, family witness, GFS 84.37 cm/39h at 1492m')

# P0 actual 29 Dec immutable regional IFS point underlying watch cell18.
# Source ref 2b5acb3a6ac4ba4370f8be7c4b9ada0fdbe106af, modeled run
# 28 Dec 18Z, generated 29 Dec03:33:07.451148Z; cell1099 (8.8E/47.0N,
# 1464m). At +54/+57 the packed 0.1mm fields below were independently
# retrieved and validated by run, generation, hour, field key and cell.
# Warning snapshot a11f5e4cf688708a3256148bca24ebd209a19525, tile watch-1-0,
# selected cell18 31Dec00–03Z has L2 basis from 20.7cm/30h, not this slice.
# The raw solid increment 0.5mm exceeds the total 0.4mm by packing roundoff;
# app.js already bounds to 0.4mm. The warning producer must do the same.
actual_run=r.timestamp('2026-12-28T18:00:00+00:00')
def same_run_fields(start,end,from_values,to_values,scales=None):
 return r.NativeWarningFields({(t,k):fill(v) for t,row in ((start,from_values),(end,to_values)) for k,v in row.items()},scales or {})
start=actual_run+54*3600;end=actual_run+57*3600
actual=same_run_fields(start,end,dict(temp2=-1.3,snowWaterTotal=.1,rainTotal=.5,ptype=5),dict(temp2=-2,snowWaterTotal=.6,rainTotal=.9,ptype=5),dict(snowWaterTotal=.1,rainTotal=.1))
water,known,total=r.snow_water_increment(actual,end,10800)
assert known.all() and np.allclose(water,.4) and np.allclose(total,.4)
assert np.allclose(r.fresh_snow_cm(actual,end),.3592,atol=1e-5)
# The exact current Balderschwang L2 peak is unaffected (ICON-EU commit
# 77903e3b061f277645b726fa698fe77e9766e067, +99/+102 model cell4034,
# 1294m, 7.2mm fresh solid water and 7.2mm total, mean temperature -0.3).
run=r.timestamp('2026-12-29T00:00:00+00:00');start=run+99*3600;end=run+102*3600
peak=same_run_fields(start,end,dict(temp2=.1,snowGspTotal=35.9,snowConTotal=5.6,rainTotal=43.5,ww=3),dict(temp2=-.7,snowGspTotal=43.1,snowConTotal=5.6,rainTotal=50.7,ww=73),dict(snowGspTotal=.1,snowConTotal=.1,rainTotal=.1))
peak_cm=r.fresh_snow_cm(peak,end);assert np.allclose(peak_cm,5.2992,atol=1e-5)
assert r.snow_reference(peak_cm,3,fill(1294))[0]==2
# Synthetic controls: contradiction vs permitted source quantization; neither
# direct WW snow nor a second field representation can re-create known bad
# mass. A missing rainTotal still permits an independently measured solid
# increment; previously available mass is not artificially zeroed.
for hours in (1,3):
  end=hours*3600
  calculate=(lambda fields:r.hourly_snow(fields,end)) if hours==1 else (lambda fields:r.fresh_snow_cm(fields,end))
  def make(rain,snow,**kw):
   vals=dict(temp2=-2,ww=73,snowWaterTotal=0,rainTotal=0)
   dst=dict(temp2=-2,ww=73,snowWaterTotal=snow,rainTotal=rain,**kw)
   return same_run_fields(0,end,vals,dst,dict(snowWaterTotal=.1,rainTotal=.1))
  assert np.isnan(calculate(make(0,.1))).all()
  assert np.isnan(calculate(make(1,1.3))).all()
  assert np.allclose(calculate(make(1,1.2)),.94)
  assert np.allclose(calculate(make(1,.7)),.658)
  assert np.allclose(calculate(make(np.nan,.7)),.658)
  assert np.allclose(calculate(make(1,np.nan)),.94) # previously allowed explicit phase fallback, absent SWE only
  assert np.allclose(calculate(make(0,0)),0)
  both=same_run_fields(0,end,dict(temp2=-2,snowWaterTotal=0,snowGspTotal=0,snowConTotal=0,rainTotal=0),dict(temp2=-2,snowWaterTotal=.5,snowGspTotal=.8,snowConTotal=.2,rainTotal=1))
  assert np.allclose(calculate(both),.47) # explicit native SWE preferred, alternatives never combined
  fine=same_run_fields(0,end,dict(temp2=-2,snowWaterTotal=0,rainTotal=0),dict(temp2=-2,snowWaterTotal=1.03,rainTotal=1),dict(snowWaterTotal=.01,rainTotal=.01))
  assert np.isnan(calculate(fine)).all() # source-declared finer resolution, not hardcoded .1 mm
print('PASS: native SWE budget matches forecast, actual IFS quantization regression and ICON-EU 5.3cm/3h L2 control; reject contradictions without phase fallback')
