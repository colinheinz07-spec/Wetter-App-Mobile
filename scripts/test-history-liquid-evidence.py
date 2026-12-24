"""Actual Freilingen RY/HymecNG pairs, 24 Dec 2026 (11–12, 12–13, 15–16 UTC).
All wet amounts from the existing native 1-km archive in hundredths of mm.
Prior strict phase=255 for all three hours despite observed liquid phases.
This fixture preserves alternatives and unknown mass; it is not a forecast.
"""
import numpy as np
from history_phase import summarize
# 12 consecutive five-minute scan ends. Codes on dry scans do not affect phase.
h12=[(2,2),(3,3),(10,2),(5,3),(10,3),(6,3),(8,3),(10,3),(8,3),(11,3),(8,2),(2,0)]
h13=[(0,0)]*4+[(3,3),(8,2),(2,255)]+[(0,0)]*5
h16=[(0,0)]*2+[(3,3),(8,255)]+[(0,0)]*5+[(11,3),(11,255),(0,0)]
def pack(rows):return [(np.array([a],dtype='<i2'),np.array([c],dtype='u1')) for a,c in rows]
def check(rows,total,rain,drizzle,flags,phase):
    old=summarize(pack(rows));new=summarize(pack(rows),with_evidence=True)
    assert all(np.array_equal(a,b) for a,b in zip(old,new[:4]))
    assert [int(v[0]) for v in new[4:]]==[total,rain,drizzle,flags]
    assert int(new[0][0])==phase
check(h12,83,61,20,0,255)
check(h13,13,3,8,0,255)
check(h16,33,14,0,0,255)
# All known ordinary rain: sparse subtype fields are zero, exact phase retained.
check([(10,3)]*12,120,0,0,0,3)
check([(10,2)]*12,120,0,0,0,2)
# Hazardous/conflicting solid phase must never become inferred ordinary liquid.
check([(10,3)]*11+[(1,5)],111,110,0,1,255)
check([(10,3)]*11+[(1,7)],111,110,0,1,255)
check([(0,255)]*12,0,0,0,0,0)
check([(10,3)]*11+[(-32768,255)],65535,65535,65535,2,255)
# Sentinel is explicit, never an artificially capped amount.
check([(32767,3)]*12,65535,65535,65535,0,3)
print('PASS: real Freilingen 1.29mm RY, 1.06mm explicitly classified liquid; legacy exact phase, conflict, missing and extreme unchanged')
