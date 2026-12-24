import base64,copy
import numpy as np
from warning_quant_audit import audit
def pack(a,w):
    return base64.b64encode(np.array(a,dtype='u1' if w==1 else '<i2').tobytes()).decode()
g=dict(nx=7,ny=1,west=10,south=47,step=.02)
# Genuine warning stage, true missing, trace rounding, potential, inherited,
# no hazard, unknown. No data are replaced and every group is counted once.
p={'start':0,'end':10800,'layers':{'freezing':pack([12,2,2,22,0,255,1],1),'durationrain':pack([12,12,2,0,255,0,0],1)},'metrics':{'freezing':pack([0,-32768,5,0,0,-32768,1],2),'durationrainBasis':pack([334,221,222,0,0,0,0],2),'durationrainBasisHours':pack([120,60,120,0,0,0,0],2),'durationrainEventStart':pack([0,0,0,0,0,0,0],2),'durationrainEventEnd':pack([200,60,140,0,0,0,0],2),'durationrainEventAmount':pack([414,221,222,0,0,0,0],2)},'hourly':{'freezing':[{'code':pack([254,32,12,255,0,2,2],1),'value':pack([-32768,1,0,0,0,0,-32768],2)}]}}
data={'grid':g,'periods':[p],'generated':0}
old=copy.deepcopy(data)
rows=audit(data);assert data==old
find=lambda scope,kind,stage,check,level:next(r for r in rows if (r['scope'],r['kind'],r['stage'],r['check'],r['level'])==(scope,kind,stage,check,level))
assert find('coarse','freezing','risk','metric_unavailable',2)['unavailable']==1
assert find('coarse','freezing','risk','positive_metric_rounded_zero',2)['unavailable']==1
assert find('coarse','freezing','warning','positive_metric_rounded_zero',2)['unavailable']==1
assert find('coarse','durationrain','warning','qualifying_window_unavailable',2)['unavailable']==1
assert find('coarse','durationrain','warning','event_provenance_unavailable',2)['unavailable']==1
assert find('hourly','freezing','warning','metric_unavailable',2)['cellsTimes']==2
assert find('hourly','freezing','risk','metric_unavailable',2)['unavailable']==1
# Adding model total upper bounds does not pretend an exact freezing amount.
p['metrics']['freezingUpper']=pack([-32768,12,-32768,-32768,-32768,-32768,-32768],2)
p['hourly']['freezing'][0]['freezingUpper']=pack([-32768,-32768,-32768,-32768,-32768,-32768,7],2)
rows=audit(data)
assert find('coarse','freezing','risk','metric_unavailable',2)['unavailable']==1
assert find('coarse','freezing','risk','exact_or_upper_unavailable',2)['unavailable']==0
assert find('hourly','freezing','risk','exact_or_upper_unavailable',2)['unavailable']==0
print('PASS: quantitative audit distinguishes trace/unknown, counts risks separately, does not alter warnings or promote inherited rows')
