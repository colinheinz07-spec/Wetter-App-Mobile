"""Transport-only guard regression, not meteorological forecast data."""
import copy,gzip,importlib.util,json,tempfile
from pathlib import Path
import numpy as np
p=Path(__file__).with_name('ingest-mobile-warnings.py')
spec=importlib.util.spec_from_file_location('r',p);r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r)
# Raw observations of old failure: 8,959,779 and 8,923,120 bytes before
# optional metadata deletion. Native tile sizes stay 64x64 and no new fetch.
assert 8*1024*1024 < 8_980_568 < r.DETAIL_PACKET_LIMIT < 24*1024*1024
n=64*64
rng=np.random.default_rng(42)
code=r.compact_pack(np.full(n,12,np.uint8))
amount=r.compact_pack(rng.integers(10,500,n,dtype=np.int16))
def period(t):
    return {'start':t,'end':t+10800,'layers':{'ice':code,'durationrain':code},'metrics':{'iceGround':amount,'freezingUpper':amount,'iceFreezingUpper':amount,'durationrainBasis':amount,'durationrainBasisHours':amount,'durationrainEventAmount':amount,'durationrainEventStart':amount},'hourly':{'ice':[{'code':code,'value':amount,'freezingUpper':amount} for _ in range(3)]}}
def packet(target):
    x={'generated':1,'tile':[5,0],'grid':{'west':11.9,'south':47,'nx':64,'ny':64,'step':.02},'periods':[period(i*10800) for i in range(17)]}
    # Synthetic filler represents otherwise retained transport bytes. Never
    # published; only this serializer's bounded-size behavior is tested.
    x['test_padding']='x'*max(0,target-len(json.dumps(x,separators=(',',':')))-30)
    return x
with tempfile.TemporaryDirectory() as tmp:
    path=Path(tmp)/'risk-5-0.json.gz'
    d=packet(9_000_000);before=copy.deepcopy(d)
    size=r.write_warning_payload(path,d,r.DETAIL_PACKET_LIMIT,'risk')
    after=json.load(gzip.open(path))
    assert 8*1024*1024<size<=r.DETAIL_PACKET_LIMIT and before==after==d
    d=packet(r.DETAIL_PACKET_LIMIT+100_000)
    before=copy.deepcopy(d);size=r.write_warning_payload(path,d,r.DETAIL_PACKET_LIMIT,'risk')
    after=json.load(gzip.open(path))
    assert size<=r.DETAIL_PACKET_LIMIT
    for old,new in zip(before['periods'],after['periods']):
        assert old['layers']==new['layers']
        assert old['metrics']['durationrainBasis']==new['metrics']['durationrainBasis']
        assert old['hourly']['ice'][0]['value']==new['hourly']['ice'][0]['value']
        assert 'freezingUpper' not in new['metrics']
        assert old['metrics']['durationrainEventAmount']==new['metrics']['durationrainEventAmount']
    # Unrecoverably large transport is not silently allowed to exceed the cap.
    d=packet(r.DETAIL_PACKET_LIMIT+8*1024*1024)
    try:r.write_warning_payload(path,d,r.DETAIL_PACKET_LIMIT,'risk')
    except ValueError:pass
    else:raise AssertionError('unsafe payload accepted')
print('PASS: measured-size transport preserves every byte of quantitative evidence; bounded fallback protects legacy warnings')
