from pathlib import Path
import importlib.util
import numpy as np
p=Path(__file__).with_name('ingest-mobile-warnings.py')
spec=importlib.util.spec_from_file_location('r',p);r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r)
r.N=3
aa=lambda v: np.array(v,dtype=np.float32)
f={}
for t,ww,ground,p in [(0,[61,66,66],[.2,-1,-1],[12,0,1]),(3600,[73,66,61],[0,-2,-1],[15.4,0,2])]:
    for k,v in [('ww',ww),('tground',ground),('rainTotal',p)]:f[t,k]=aa(v)
causes=r.ice_causes(f,3600,3600);g,a,h=r.ice_details(f,3600,3600,causes)
assert causes[0]==2 and abs(a[0]-3.4)<1e-4 and g[0]==0 and h[0]==1
assert r.freezing_level(f,3600)[1]==2 and r.freezing_amount(f,3600,3600)[1]==0
assert np.isnan(r.freezing_amount(f,3600,3600)[2])
assert np.isnan(r.freezing_amount(f,3600,10800)).all()
# IFS has a native three-hour categorical frozen-drizzle endpoint and unchanged
# cumulative amount. This means no positive model amount, not observed dryness.
r.N=1
raw={(0,'rainTotal'):aa([92.5]),(10800,'rainTotal'):aa([92.5]),(10800,'ptype'):aa([12])}
assert r.freezing_amount(raw,10800,10800)[0]==0
raw[10800,'rainTotal']=aa([92.7])
assert np.isnan(r.freezing_amount(raw,10800,10800)[0])
# Existing severe episode retains its previous evidence independently of new
# local metadata.
r.GRID={'west':10.1,'south':47.46,'step':.02,'nx':1,'ny':1}
fields={}
for h in range(5):
    for k,v in [('ww',66),('tground',-2),('temp2',-2),('rainTotal',h*2)]:fields[h*3600,k]=aa([v])
models=[{'model':'ICON-D2','run':0,'step':.02,'fields':fields},{'model':'IFS','run':0,'step':.1,'fields':fields}]
d=r.build(0,models,[10800])
row=d['periods'][0]['hourly']['ice'][0]
def val(key,w=2):return int(r.unpack_packet(row[key],w,r.GRID)[0,0])
assert val('code',1)==14 and val('value')==40 and val('iceAmount')==80 and val('iceHours')==40
assert val('iceGround')==-20 and val('icePrecip')==20 and val('icePrecipHours')==10
print('PASS: observed original-model Balderschwang values, native trace, unknown phase, separate L4 episode and local model ground')
