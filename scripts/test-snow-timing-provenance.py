"""Exact-source native snowfall timing regression (no network needed).

ICON-D2 25 Dec 2026 21Z, manifest generated 23:03:03.292828Z
blob ddb015a518c96452c8f27d80a0299208f1b2c0ae, Balderschwang [10.105,47.465].
The raw water totals and 2m temperatures below were read from matching
generated-native-icon-d2-de fields +32…+47, verified run/generated/hour/field.
Source warning packet f78fb656069ec5555deb5882adb16ab62f358533.
"""
import importlib.util
from pathlib import Path
import numpy as np

spec=importlib.util.spec_from_file_location('ingest',Path(__file__).with_name('ingest-mobile-warnings.py'))
ingest=importlib.util.module_from_spec(spec);spec.loader.exec_module(ingest)
ingest.N=5
totals=np.array([0,0,0,.2,1.5,3,3.4,3.4,3.4,3.4,3.5,3.6,3.8,4.3,6.1,6.2],dtype=np.float32)
temps=np.array([2,1.7,.8,0,-.5,-.7,-.6,-.6,-.6,-.4,-.8,-1,-1.1,-1.4,-1.3,-1.6],dtype=np.float32)
cm=np.diff(totals)*np.clip(7-temps[1:]*1.2,4,16)/10
raw=np.tile(cm[:,None],(1,5))
raw[6,1]=np.nan # Missing immediately after first event.
raw[2,2]=0 # Dry within the first event.
raw[1,3]=np.nan # Missing immediately before first event.
raw[:,4]=.3 # Source horizon edge is not a proven event end.
terrain=[np.full(5,1145)]*len(raw)
old=ingest.hourly_precip_levels(raw,terrain,True,with_snow_basis=True)
new=ingest.hourly_precip_levels(raw,terrain,True,with_snow_basis=True,with_snow_timing=True)
for old_level,new_level in zip(old[0],new[0]):assert np.array_equal(old_level,new_level)
for legacy,timed in zip(old[2],new[2]):
 assert len(legacy)==3
 for a,b in zip(legacy,timed[:3]):assert np.array_equal(a,b,equal_nan=True)
# +35…+38 are one source event, +44…+46 a distinct event.
for i in list(range(2,6))+list(range(11,14)):
 amount,hours,_,end,start,event_end=new[2][i]
 a,b=(2,5) if i<6 else (11,13)
 assert abs(amount[0]-(2.6128 if i<6 else 2.1412))<2e-5
 assert hours[0]==b-a+1 and end[0]==b-i and start[0]==a-i-1 and event_end[0]==b-i
 assert np.isnan(start[4])
 if i<6:
  assert np.isnan(start[1]) and np.isnan(event_end[1])
  assert np.isnan(start[3]) and np.isnan(event_end[3])
assert np.isnan(new[2][0][3][0])
# Random missing and wet intervals with varying elevation and long windows.
rng=np.random.default_rng(16);ingest.N=61
raw=rng.uniform(0,7,(55,61)).astype(np.float32)
raw[rng.random(raw.shape)<.1]=np.nan;raw[rng.random(raw.shape)<.2]=0
terrain=[rng.integers(0,2500,61) for _ in raw]
old=ingest.hourly_precip_levels(raw,terrain,True,with_snow_basis=True)
new=ingest.hourly_precip_levels(raw,terrain,True,with_snow_basis=True,with_snow_timing=True)
for a,b in zip(old[0],new[0]):assert np.array_equal(a,b)
for i,(legacy,timed) in enumerate(zip(old[2],new[2])):
 for a,b in zip(legacy,timed[:3]):assert np.array_equal(a,b,equal_nan=True)
 for n,(amount,width,_,end,es,ee) in enumerate(zip(*timed)):
  if np.isfinite(end) and amount>0:
   start_idx=i+int(end)-int(width)+1;end_idx=i+int(end)
   assert start_idx<=i<=end_idx
   assert abs(amount-np.sum(raw[start_idx:end_idx+1,n]))<2e-4
  if np.isfinite(es):
   assert 0<=raw[i+int(es),n]<.1
   assert 0<=raw[i+int(ee)+1,n]<.1
print('3355 random native slots and two exact D2 source episodes passed')

# Packet-bound fallback must remove only the newly optional timing fields.
# Actual risk-3-0 packet f78fb656 was 1,851,843 bytes; deliberately dense
# upper bound +1,576,896 bytes = 3,428,739 < existing 10 MiB guard.
import gzip,json,tempfile
base={'periods':[{'metrics':{'snowMin':'keep'},'hourly':{'snow':[{'code':'keep','snowBasis':'keep'}]}}]}
d=json.loads(json.dumps(base))
row=d['periods'][0]['hourly']['snow'][0]
for k in ingest.SNOW_TIMING_PROVENANCE:row[k]='x'*100
limit=len(json.dumps(base,separators=(',',':')).encode())
with tempfile.TemporaryDirectory() as tmp:
 path=Path(tmp)/'packet.json.gz'
 assert ingest.write_warning_payload(path,d,limit,'risk')==limit
 assert json.loads(gzip.decompress(path.read_bytes()))==base
print('Optional timing transport guard passed')
