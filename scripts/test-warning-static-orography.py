"""Static source-height must actually reach later warning windows, never block valid model data."""
import importlib.util, numpy as np, base64, json, os, datetime as dt, re
from pathlib import Path
spec=importlib.util.spec_from_file_location('r',Path(__file__).with_name('ingest-mobile-warnings.py'));r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);r.N=2
r.grid_indices=lambda g:(np.arange(2),np.ones(2,bool));os.environ.pop('WETTERNAH_WARNING_BUNDLE',None)
run='2026-12-24T06:00:00+00:00';gen='2026-12-24T13:03:42.689275+00:00';t=r.timestamp(run);hours=[0,3,6,9,12,15,18,21,24];scales={'temp2':.1,'gust':.1,'rainTotal':.1,'orog':1};m=dict(schema=2,model='IFS',run=run,generated=gen,hours=hours,frames={str(h):['temp2','gust','rainTotal']+(['orog'] if h==0 else []) for h in hours},scales=scales,grid={'nx':2,'ny':1,'step':.25,'west':13.,'south':47.5,'missing':-32768})
requests=[];static_error=False;all_dynamic_error=False

def read(url):
 if url.endswith('index.json'):return m
 h,k=re.search(r'/(\d+)-([A-Za-z0-9]+)\.json.gz',url).groups();h=int(h);requests.append((h,k))
 if (static_error and k=='orog') or (all_dynamic_error and k!='orog'):raise OSError('source unavailable')
 v={'orog':[1617,100],'temp2':[-20,-20],'gust':[500,500],'rainTotal':[h*10,h*10]}[k]
 return dict(schema=2,run=run,generated=gen,hour=h,field=k,values=base64.b64encode(np.asarray(v,dtype='<i2').tobytes()).decode())
r.read=read;end=t+12*3600;fields=r.load_model('IFS','ifs-de',24,t+9*3600,[end],require_complete=True)['fields'];assert requests.count((0,'orog'))==1;np.testing.assert_equal(r.field_value(fields,end,'orog'),[1617,100]);assert np.isnan(r.field_value(fields,end+600,'temp2')).all();
# Actual reported L4 basis from new immutable packet at 12.98E/47.57N and
# 12.94E/47.60N. The regional 0-orog packet from IFS fallback 06Z contains
# 1617 m at its nearest cell 13.00E,47.50N (blob1d0cda175cd3df33df936b4d95015e6781ce188e).
amount=np.array([73.9,73.9]);duration=np.array([42,42]);before=r.snow_reference(amount,duration,np.full(2,np.nan));after=r.snow_reference(amount,duration,r.field_value(fields,end,'orog'));assert before.tolist()==[4,4] and after.tolist()==[3,4],(before,after)
# Optional static input unavailable: valid dynamic fallback remains, no invented terrain.
static_error=True;fields=r.load_model('IFS','ifs-de',24,t+9*3600,[end],require_complete=True)['fields'];assert np.isnan(r.field_value(fields,end,'orog')).all();assert np.isfinite(r.field_value(fields,end,'temp2')).all()
all_dynamic_error=True;static_error=False
try:r.load_model('IFS','ifs-de',24,t+9*3600,[end],require_complete=False)
except ValueError:pass
else:raise AssertionError('static-only packet falsely counted as a valid model')
print('PASS: 0h terrain restamped nowhere; reused same-run static field; actual IFS partial warning L4→L3 at 1617m; static error does not block dynamic fallback; no static-only model')
