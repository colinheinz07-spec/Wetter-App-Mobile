import importlib.util, numpy as np, base64
from pathlib import Path
s=importlib.util.spec_from_file_location('r',Path(__file__).with_name('ingest-mobile-warnings.py'));r=importlib.util.module_from_spec(s);s.loader.exec_module(r);r.N=2;r.GRID=dict(west=12.,south=47.,step=.02,nx=2,ny=1);fill=lambda v:np.full(2,v,np.float32);end=10800
models=[]
for m,step,gust,temp,vis in [('ICON-D2',.02,55,37,.2),('ICON-EU',.0625,150,40,0),('IFS',.1,126,40,0),('GFS',.25,130,40,0)]:
 fields={(t,k):fill(v) for t in (0,3600,7200,10800) for k,v in [('gust',gust),('temp2',temp),('visibility',vis),('orog',100),('rainTotal',0)]};models.append(dict(model=m,run=0,step=step,fields=fields))
p=r.build(0,models,[end])['periods'][0];decode=lambda k:np.frombuffer(base64.b64decode(p['metrics'][k]),'<i2')[0]/10
for k,lev in [('wind',4),('heat',4),('fog',2)]:assert base64.b64decode(p['layers'][k])[0]==10+lev,(k,p['layers'][k]);
assert decode('wind')==126,decode('wind');assert decode('heat')==40,decode('heat');assert decode('fog')==0,decode('fog');assert decode('wind')!=150 # finer D2 represents this family, not the higher EU row
for row in p['hourly']['wind']:
 assert base64.b64decode(row['code'])[0]==14;assert np.frombuffer(base64.b64decode(row['value']),'<i2')[0]/10==126
print('PASS: quantitative wind/heat/fog witnesses meet existing actual severity; finer D2 family retained, hourly and coarse wind consistent')
