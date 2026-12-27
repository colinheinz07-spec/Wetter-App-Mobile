"""Nonpublishing tests for exact retained RADOLAN intervals."""
import datetime as dt,gzip,json,base64,copy,importlib.util,sys
from pathlib import Path
import numpy as np
location=Path(__file__).with_name('ingest-radar-history.py')
spec=importlib.util.spec_from_file_location('radar',location); m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
row=base64.b64encode(np.array([[m.GRID['nx'],0]],dtype='<i2').tobytes()).decode()
start=1797984000
def frame(s,d,p,marker=None):
    rows=[row]*m.GRID['ny']
    if marker is not None:rows[0]=base64.b64encode(np.array([[m.GRID['nx'],marker]],dtype='<i2').tobytes()).decode()
    return dict(start=s,end=s+d,product=p,encoding='row-rle-v1',rows=rows)
def packet(rows,now=start+7200,grid=m.GRID):
    return gzip.compress(json.dumps(dict(schema=1,product='RADOLAN-observed-history',generated=now,grid=grid,intervals=rows)).encode())
rw=frame(start,3600,'RW',42);ry=[frame(start+300*i,300,'RY',i) for i in range(12)]
assert m.validated_previous(packet([rw]),start+7200)==[rw]
assert m.retain_intervals(ry,[rw],start,start+3600)==[rw]
assert m.retain_intervals([rw],ry,start,start+3600)==[rw]
assert m.retain_intervals([frame(start,3600,'RW',39)],[rw],start,start+3600)[0]['rows'][0]!=rw['rows'][0]
assert m.retain_intervals([],ry,start+300,start+900)==ry[1:3]
assert m.retain_intervals([],ry[1:],start,start+900)==ry[1:3]
for raw in [packet([rw],grid={**m.GRID,'step':.02}),packet([rw],now=start-28*3600),packet([rw],now=start+10800),packet([rw,rw]),packet([{**rw,'rows':['bad']*m.GRID['ny']}]),packet([{**rw,'end':start+7200}])]:
    try:m.validated_previous(raw,start+7200)
    except Exception:pass
    else:raise AssertionError('accepted invalid prior')
if len(sys.argv)>1:
    blob=Path(sys.argv[1]).read_bytes();d=json.loads(gzip.decompress(blob));rows=m.validated_previous(blob,d['generated'])
    r=next(i for i in rows if i['product']=='RW');fresh=[x for x in rows if x is not r]
    restored=m.retain_intervals(fresh,rows,rows[0]['start'],rows[-1]['end'])
    assert restored==rows
    print('Real packet: removed and restored',r['product'],r['start'],r['end'],'all',len(restored),'exact intervals byte-identical')
print('PASS exact observed intervals, no overlap, RW priority, newer valid same-time frame, corruption rejects')

# Exercise the producer's publication boundary with validated synthetic frames;
# no remote source, no real publication, no fake observations in production.
import tempfile,os
now=start+7200+1800;end=now//300*300;hour=end//3600*3600
# Fix the synthetic clock so the retry fixture never overlaps the prior RW
# hour merely because CI runs in the first five minutes of a real hour.
actual_datetime=m.dt.datetime
class FixtureDatetime(actual_datetime):
    @classmethod
    def now(cls,tz=None):return actual_datetime.fromtimestamp(now,tz)
m.dt.datetime=FixtureDatetime
if end==hour:hour-=3600
old=frame(hour-3600,3600,'RW',42);new=frame(end-300,300,'RY',12)
m.listing=lambda p,n:{hour:'failed-old'} if p=='rw' else {end:'fresh'}
def read(url):
    if url=='failed-old':raise OSError('injected closed RW download failure')
    return b'fresh'
m.read=read;m.decode=lambda b,p,e:new
cwd=os.getcwd();previous_env=os.environ.get('RADAR_PREVIOUS_FILE')
try:
    with tempfile.TemporaryDirectory() as td:
        os.chdir(td);dest=Path('data/radar-history.json.gz');os.environ['RADAR_PREVIOUS_FILE']=str(Path(td,'prior.gz'))
        try:m.main()
        except RuntimeError as err:assert 'reconciliation failed' in str(err)
        else:raise AssertionError('unsafe publication')
        assert not dest.exists();print('PASS double-failure: no output')
        Path(os.environ['RADAR_PREVIOUS_FILE']).write_bytes(packet([old],now=now))
        m.main();d=json.loads(gzip.decompress(dest.read_bytes()));assert d['intervals']==[old,new];print('PASS pinned prior closes source gap')
        dest.unlink();m.listing=lambda p,n:{} if p=='rw' else {end:'fresh'}
        m.main();d=json.loads(gzip.decompress(dest.read_bytes()));assert d['intervals']==[old,new];print('PASS shorter inventory retains prior')
        # Expired trusted predecessor must not prevent recovery after a long outage.
        dest.unlink();stale=frame(hour-29*3600,3600,'RW',42)
        Path(os.environ['RADAR_PREVIOUS_FILE']).write_bytes(packet([stale],now=hour-28*3600))
        m.main();d=json.loads(gzip.decompress(dest.read_bytes()));assert d['intervals']==[new];print('PASS old trusted predecessor ages out, recent real observation can publish')
        # Main history retrieval failed once for this exact RY interval,
        # but the rolling retry recovered the original scan in the same run.
        # It must also reach the observed-history packet, not only its sidecar.
        dest.unlink();recovered=frame(end-600,300,'RY',27);calls={}
        m.listing=lambda p,n:{} if p=='rw' else {end-300:'retry',end:'fresh'}
        def retry_read(url):
            calls[url]=calls.get(url,0)+1
            if url=='retry' and calls[url]==1:raise IOError('injected initial RY fetch failure')
            return url.encode()
        m.read=retry_read;m.decode=lambda b,p,e:recovered if e==end-300 else new
        Path(os.environ['RADAR_PREVIOUS_FILE']).write_bytes(packet([old],now=now))
        m.main();d=json.loads(gzip.decompress(dest.read_bytes()))
        assert calls['retry']==2 and recovered in d['intervals'] and new in d['intervals']
        assert d['intervals']==sorted(d['intervals'],key=lambda x:x['start'])
        print('PASS recovered exact RY scan reaches main history packet in same run')
        # At a real hour boundary the recovered 5-minute RY overlaps a
        # higher-quality prior RW hour. Keep the RW in the history and retain
        # the recovered RY only in the rolling raw ledger; never double count.
        dest.unlink();now=start+7200+300;end=now//300*300;hour=end//3600*3600
        old=frame(hour-3600,3600,'RW',42);new=frame(end-300,300,'RY',12);recovered=frame(end-600,300,'RY',27);calls={}
        m.listing=lambda p,n:{} if p=='rw' else {end-300:'retry',end:'fresh'}
        Path(os.environ['RADAR_PREVIOUS_FILE']).write_bytes(packet([old],now=now))
        m.main();d=json.loads(gzip.decompress(dest.read_bytes()));ledger=json.loads(gzip.decompress(dest.with_name('radar-rolling-ledger.json.gz').read_bytes()))
        assert calls['retry']==2 and d['intervals']==[old,new] and recovered in ledger['rollingRy']
        print('PASS hour boundary: recovered RY only in raw ledger, RW remains authoritative')
finally:
    m.dt.datetime=actual_datetime
    os.chdir(cwd)
    if previous_env is None:os.environ.pop('RADAR_PREVIOUS_FILE',None)
    else:os.environ['RADAR_PREVIOUS_FILE']=previous_env
n=m.GRID['nx'];missing=m.GRID['missing'];encode=lambda pairs:base64.b64encode(np.array(pairs,dtype='<i2').tobytes()).decode()
prior={**old,'rows':list(old['rows'])};prior['rows'][0]=encode([[n,42]])
newcopy={**old,'rows':list(old['rows'])};newcopy['rows'][0]=encode([[1,missing],[n-1,12]])
r=m.preserve_known_cells(newcopy,prior);a=np.frombuffer(base64.b64decode(r['rows'][0]),dtype='<i2').reshape(-1,2)
assert a.tolist()==[[1,42],[n-1,12]]
print('PASS valid earlier cell only restores missing same-time/same-product value')

# New rolling ledger keeps the previous 12 exact RY intervals independently of
# the gauge-adjusted 26-hour public history. Unit test uses a compact native grid.
m.GRID=dict(west=5.,south=47.,step=.01,nx=2,ny=2,scale=.01,missing=-32768)
def raw(t,v,other=0):
    return {'start':t-300,'end':t,'product':'RY','encoding':'row-rle-v1','rows':[encode([[1,v],[1,other]]),encode([[2,0]])]}
end=start+3600
rr=[raw(t,32767,missing if t==end-300 else 100) for t in range(end-3300,end+1,300)]
s=m.rolling_hour(rr,end,m.GRID)
assert s['coverageCount']==12 and s['missingIntervalEnds']==[]
assert np.frombuffer(base64.b64decode(s['rows'][0]),dtype='<i4').reshape(-1,2).tolist()==[[1,393204],[1,missing]], 'raw extremes retained, missing never zero'
assert m.rolling_hour(rr+[rr[-1]],end,m.GRID)==s
assert m.rolling_hour(rr[:-1],end,m.GRID)['coverageCount']==11
assert m.rolling_hour(rr[:-1],end,m.GRID)['missingIntervalEnds']==[end]
for bad in [[*rr,raw(end,3)], [*rr[:-1],{**rr[-1],'product':'RW'}]]:
    if bad[-1].get('product')=='RW':
        assert m.rolling_hour(bad,end,m.GRID)['coverageCount']==11
    else:
        try:m.rolling_hour(bad,end,m.GRID)
        except ValueError:pass
        else:raise AssertionError('conflicting duplicate accepted')
calls=[]
def pull(job):calls.append(job[1]);return next(x for x in rr if x['end']==job[1])
listing={x['end']:str(x['end']) for x in rr}
ledger,h=m.supplement_rolling_ry(listing,[rr[-1]],[],pull,end)
assert len(calls)==11 and h==s and ledger==rr
calls.clear()
next_frame=raw(end+300,20)
ledger,h=m.supplement_rolling_ry({**listing,end+300:'next'},[next_frame],rr,pull,end+300)
assert not calls and h['coverageCount']==12 and h['end']==end+300
ledger,h=m.supplement_rolling_ry({**listing,end+300:'next'},[],rr,lambda job:None,end+300)
assert h['end']==end and ledger==rr
old_ledger=gzip.compress(json.dumps(dict(schema=1,product='RADOLAN-rolling-ledger',grid=m.GRID,generated=end,rollingRy=rr)).encode())
assert m.validated_rolling_previous(old_ledger,end)==rr
for corrupt in [rr+[rr[-1]],rr[:-1]+[{**rr[-1],'rows':['bad','bad']}],rr[:-1]+[raw(end+300,1)]]:
    try:m.validated_rolling_previous(gzip.compress(json.dumps(dict(schema=1,product='RADOLAN-rolling-ledger',grid=m.GRID,rollingRy=corrupt)).encode()),end)
    except Exception:pass
    else:raise AssertionError('Invalid rolling ledger accepted')
print('PASS rolling hour 12 exact RY frames, int32 overflow safety, gaps, retry only missing, predecessor validity')

# A radar intensity hint is qualified only by multiple isolated native pulses,
# a dry separation, exact completed-hour RY/RW discordance, and a later
# isolated pulse at the same point. No warning thresholds or original amount change.
g=m.GRID;end=(end//3600)*3600
past=[]
for j,t in enumerate(range(end-3300,end+1,300)):
    r=raw(t,300 if j==3 else 400 if j==4 else 0)
    r['isolatedRateCells']=[0] if j in (3,4) else [];r['qualityGeometry']='a'*64
    past.append(r)
rw={**raw(end,10),'product':'RW','start':end-3600,'qualityGeometry':'a'*64}
new={**raw(end+300,200),'isolatedRateCells':[0],'qualityGeometry':'a'*64}
q=m.radar_quality([rw,new],past,[*past[1:],new],[],g,end+360)
assert q['cells']==[[0,end,700,10,2,past[4]['end'],200]]
assert m.radar_quality([rw,new],past,[*past[1:],new],[],g,end+360)==q
# No fallback for one pulse, gaps, non-isolation, corrected wet measurement, or an older scan.
single=[{**r,'isolatedRateCells':[]} if j==3 else r for j,r in enumerate(past)]
assert m.radar_quality([rw,new],single,[*single[1:],new],[],g,end+360) is None
missingpast=[r for r in past if r['end']!=past[6]['end']]
assert m.radar_quality([rw,new],missingpast,[*missingpast[1:],new],[],g,end+360) is None
wet={**rw,'rows':raw(end,500)['rows']}
assert m.radar_quality([wet,new],past,[*past[1:],new],[],g,end+360) is None
notisolated={**new,'isolatedRateCells':[]}
assert m.radar_quality([rw,notisolated],past,[*past[1:],notisolated],[],g,end+360)['cells']==[]
assert m.radar_quality([rw],past,past,[],g,end+360)['cells']==[]
# Later positive RW contradicts older suspect history: no stale carry-over.
newrw={**rw,'start':end,'end':end+3600,'rows':raw(end+3600,100)['rows']}
later={**raw(end+3600+300,200),'isolatedRateCells':[0],'qualityGeometry':'a'*64}
assert m.radar_quality([rw,newrw,later],past,[later],q['history'],g,end+3900) is None
r=np.zeros((7,7),np.float32);r[3,3]=70
assert np.argwhere(m.isolated_native_rate(r)).tolist()==[[3,3]]
r[2,2]=2;assert not m.isolated_native_rate(r).any()
r[2,2]=np.nan;assert not m.isolated_native_rate(r).any()
print('PASS: repeated fully observed native isolation, matched-hour disagreement, later pulse; single real shower, missing support, wet RW, unrelated/future/revised hours not qualified')

assert m.radar_quality([rw,new],past,[*past[1:],{**new,'qualityGeometry':'b'*64}],[],g,end+360)['cells']==[]
print('PASS: changed exact native geometry never qualifies a current echo')

# Actual native Segeberg (x247,y552), complete 17:00–18:00Z matched RW.
# RATE values decoded from original HDF5; all 24 native neighbours were
# below 2 for the qualifying high pulses. Endpoint evidence is stronger.
rates=[17.65,0,93.99,0,111.37,0,0,7.44,0,17.65,0,147.18]
idx=[j for j,rate in enumerate(rates) if rate>=15]
atend=[]
for j,(ts,rate) in enumerate(zip(range(end-3300,end+1,300),rates)):
    atend.append({**raw(ts,int(np.rint(rate*100/12))),
        'isolatedRateCells':[0] if j in idx else [], 'qualityGeometry':'a'*64})
rw0={**rw,'rows':raw(end,0)['rows']}
qend=m.radar_quality([rw0,new],atend,[*atend[1:],new],[],g,end+360)
assert qend['history']==[[0,end,3293,0,5,end,'a'*64]], qend
assert qend['cells']==[]
assert qend['endpointCells']==[[0,end,3293,0,5,end,200]]
assert m.radar_quality([rw0],atend,atend,[],g,end+60)['cells']==[]
# Keep the stable current quality evidence only for a later same native pixel.
assert m.radar_quality([rw0,notisolated],atend,[*atend[1:],notisolated],[],g,end+360)['cells']==[]
# True short localized endpoint, matched nonzero amount, no observed separation,
# or absent endpoint geometry must not receive the new qualification.
singleton=[{**r,'isolatedRateCells':[0] if j==11 else []} for j,r in enumerate(atend)]
assert m.radar_quality([rw0,new],singleton,[*singleton[1:],new],[],g,end+360) is None
rwpos={**rw,'rows':raw(end,10)['rows']}
assert m.radar_quality([rwpos,new],atend,[*atend[1:],new],[],g,end+360) is None
continuous=[{**raw(r['end'],max(1,int(np.rint(rate*100/12)))),'isolatedRateCells':r['isolatedRateCells'],'qualityGeometry':'a'*64} for r,rate in zip(atend,rates)]
assert m.radar_quality([rw0,new],continuous,[*continuous[1:],new],[],g,end+360) is None
# No historic qualification when the original endpoint value is missing.
endmissing=[*atend[:-1],{**raw(end,-32768),'isolatedRateCells':[0],'qualityGeometry':'a'*64}]
assert m.radar_quality([rw0,new],endmissing,[*endmissing[1:],new],[],g,end+360) is None
print('PASS: exact matched zero-RW endpoint repeated anomaly, dry-separation controls, later same-cell only')

# Additive compatibility: actual endpoint and established legacy 17–18Z
# series remain separate public lists, even in a later synthetic recurrence.
end=1798394400
legacy_rates=[0,73.56,62.08,0,0,0,0,0,0,0,0,0]
mixed=[]
for j,(ts,rate,oldrate) in enumerate(zip(range(end-3300,end+1,300),rates,legacy_rates)):
    ids=([0] if rate>=15 else [])+([1] if oldrate>=15 else [])
    mixed.append({**raw(ts,int(np.rint(rate*100/12)),int(np.rint(oldrate*100/12))),
                  'isolatedRateCells':ids,'qualityGeometry':'a'*64})
rw0={**raw(end,0,0),'product':'RW','start':end-3600,'qualityGeometry':'a'*64}
later={**raw(end+300,200,200),'isolatedRateCells':[0,1],'qualityGeometry':'a'*64}
mixq=m.radar_quality([rw0,later],mixed,[*mixed[1:],later],[],g,end+360)
assert mixq['cells']==[[1,end,1130,0,2,end-2700,200]], mixq
assert mixq['endpointCells']==[[0,end,3293,0,5,end,200]], mixq
blob=gzip.compress(json.dumps({'grid':g,'radarQuality':mixq}).encode())
assert m.quality_previous(blob,end+360,g)==mixq['history']
# Actual subsequent Segeberg native center and neighbors dry from18:05–18:30.
# Other compact fixture cell is unknown, not invented as dry.
dry=[{**raw(end+300*j,0,-32768),'isolatedRateCells':[],'qualityGeometry':'a'*64} for j in range(1,7)]
actual=m.radar_quality([rw0,*dry],mixed,[*mixed[6:],*dry],[],g,end+1860)
assert actual['cells']==[] and 'endpointCells' not in actual
assert any(a[0]==0 and a[1]==end and a[2]==3293 and a[5]==end for a in actual['history'])
print('PASS: additive endpoint list, original legacy list unaffected, actual later dry scan does not create active quality')
