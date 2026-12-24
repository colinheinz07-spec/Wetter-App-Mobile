"""Regression cases transcribed from native ICON-D2 2026-12-24 12 UTC.
Immutable source 5130c066fd44bc5544853dcdc02b26cbb1d0f343,
WW/rainTotal/tground at native +3/+4,+21/+22 and +6..+9.
Coordinates are actual audit cells. Additional synthetic invalid/trace controls.
"""
from pathlib import Path
import importlib.util
import numpy as np
p=Path(__file__).with_name('ingest-mobile-warnings.py')
spec=importlib.util.spec_from_file_location('r',p);r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r)
a=lambda v: np.array(v,dtype=np.float32)
r.N=1
def replay(rows,seconds,expected,expected_exact=None):
    f={}
    for h,ww,total,ground in rows:
        for k,v in [('ww',ww),('rainTotal',total),('tground',ground),('temp2',ground)]:f[h*3600,k]=a([v])
    end=rows[-1][0]*3600
    exact=r.freezing_amount(f,end,seconds)
    upper=r.freezing_upper(f,end,seconds,exact)
    assert np.isnan(exact[0]) if expected_exact is None else abs(exact[0]-expected_exact)<1e-4
    assert np.isnan(upper[0]) if expected is None else abs(upper[0]-expected)<1e-4
    return f
# 14.2E/47.08N, +3/+4: snow to freezing drizzle, 1.2 mm total.
replay([(3,73,3.,-.3),(4,57,4.2,-.4)],3600,1.2)
# 9.82E/47N, +21/+22: snow showers to freezing drizzle, .7 mm.
replay([(21,85,45.7,-1.2),(22,57,46.4,-.8)],3600,.7)
# 15.1E/47.06N, +6..9: rain to freezing rain, .2 mm total.
replay([(6,80,.7,1.1),(7,80,.8,0),(8,66,.8,-.9),(9,66,.9,-.9)],10800,.2)
# True native freeze, trace, missing predecessor, non-monotone, conflict.
replay([(0,66,2.,-1),(1,66,3.,-1)],3600,None,1.)
replay([(0,73,2.,-1),(1,57,2.,-1)],3600,None,0.)
replay([(1,57,2.,-1)],3600,None)
replay([(0,73,1.,-1),(1,57,.8,-1)],3600,None)
f=replay([(0,73,1.,-1),(3,57,1.2,-1)],10800,.2)
assert np.isnan(r.freezing_upper({**f,(10800,'ptype'):a([1])},10800,10800,r.freezing_amount(f,10800,10800))[0])
replay([(0,73,1.,-1),(1,57,2.,-1),(2,57,.8,-1),(3,57,1.2,-1)],10800,None)
# Coarse-only native interval stays three hours, never fabricated hourly.
f=replay([(0,73,1.,-1),(3,57,1.2,-1)],10800,.2)
r.GRID={'west':14.2,'south':47.08,'step':.02,'nx':1,'ny':1}
models=[{'model':'ICON-D2','run':0,'step':.02,'fields':f},{'model':'IFS','run':0,'step':.1,'fields':f}]
d=r.build(0,models,[10800]);p=d['periods'][0]
def val(row,key,w=2):return int(r.unpack_packet(row[key],w,r.GRID)[0,0])
assert val(p['layers'],'freezing',1)%10==2
assert val(p['metrics'],'freezing')==-32768
assert val(p['metrics'],'freezingUpper')==2
assert val(p['metrics'],'iceFreezingUpper')==2
assert 'freezing' not in p['hourly']
# Hourly values use the same selected family contributor. A more distant
# model's larger exact amount must not substitute for the first witness.
f=replay([(0,73,3.,-.3),(1,57,4.2,-.4),(2,57,4.3,-.4),(3,57,4.4,-.4)],3600,None,.1)
g={**f,(0,'ww'):a([66]),(0,'rainTotal'):a([0.])}
models=[{'model':'ICON-D2','run':0,'step':.02,'fields':f},{'model':'IFS','run':0,'step':.1,'fields':g}]
p=r.build(0,models,[10800])['periods'][0]
row=p['hourly']['freezing'][0]
assert val(row,'code',1)%10==2
assert val(row,'value')==-32768
assert val(row,'freezingUpper')==12
row=p['hourly']['ice'][0]
assert val(row,'code',1)%10==2
assert val(row,'icePrecip')==-32768
assert val(row,'freezingUpper')==12
print('PASS: exact audited native values, unallocated upper bounds, same-model witness, coarse interval, conflict/trace/negative controls')
