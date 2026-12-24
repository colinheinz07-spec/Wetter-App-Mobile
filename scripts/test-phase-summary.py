import numpy as np
from history_phase import summarize
# dry, rain, phase conflict, unknown wet, missing rate, snow
p=np.array([0,5,5,5,-32768,5],dtype='<i2'); c=np.array([255,3,3,255,255,7],dtype='u1')
q=p.copy();d=c.copy();d[2]=7
code,wet,peak,mean=summarize([(p,c)]*11+[(q,d)])
assert code.tolist()==[0,3,255,255,255,7]
assert wet.tolist()==[0,12,12,12,0,12]
assert peak.tolist()==[0,5,5,5,0,5]
assert mean.tolist()==[0,5,5,5,0,5]
print('PASS: dry, wet, mixed phase, unknown phase, missing rate, snow')
