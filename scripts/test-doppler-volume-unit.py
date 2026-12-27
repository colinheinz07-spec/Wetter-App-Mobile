"""Small self-contained contract test for the optional volume import."""
import datetime as dt,importlib.util,io,json,tempfile,pathlib
from pathlib import Path
import h5py,numpy as np
spec=importlib.util.spec_from_file_location('d',Path(__file__).with_name('ingest-doppler-volume.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
pspec=importlib.util.spec_from_file_location('p',Path(__file__).with_name('publish-doppler-volume.py'));pub=importlib.util.module_from_spec(pspec);pspec.loader.exec_module(pub)
cycle=dt.datetime(2026,1,1,12,tzinfo=dt.timezone.utc);now=cycle+dt.timedelta(minutes=5)
def fixture(i,angle):
    start=cycle+dt.timedelta(seconds=i*20+2);end=start+dt.timedelta(seconds=15)
    f=io.BytesIO()
    with h5py.File(f,'w') as h:
        h.create_group('where').attrs.update(lon=8.,lat=50.,height=100.)
        h.create_group('what').attrs['source']='WMO:10410,NOD:deess'
        h.create_group('how').attrs.update(scan_count=10,simulated='False')
        d=h.create_group('dataset1');d.create_group('where').attrs.update(nrays=360,nbins=12,rscale=250.,rstart=0.,elangle=angle)
        d.create_group('what').attrs.update(startdate=start.strftime('%Y%m%d'),starttime=start.strftime('%H%M%S'),enddate=end.strftime('%Y%m%d'),endtime=end.strftime('%H%M%S'))
        t=np.linspace(start.timestamp(),end.timestamp()-.01,360);az=np.arange(360.)
        d.create_group('how').attrs.update(NI=9.,scan_index=i+1,task=f'SCAN {i+1} of 10',startazA=az,stopazA=(az+1)%360,startelA=np.full(360,angle),stopelA=np.full(360,angle),startazT=t,stopazT=t+.01)
        a=d.create_group('data1');a.create_group('what').attrs.update(quantity='VRADH',gain=.01,offset=-128.,nodata=65535,undetect=0)
        v=np.full((360,12),12800,dtype=np.uint16);v[0,0]=65535;v[1,0]=0;v[2,0]=15000;v[3,0]=12200
        a.create_dataset('data',data=v)
    name=f'ras07-vol5minng01_sweeph5onem_vradh_{i:02}-{end:%Y%m%d%H%M%S}00-ess-10410-hd5'
    return name,f.getvalue()

scans=[m.decode(raw,name,now) for name,raw in [fixture(i,a) for i,a in enumerate((5.5,4.5,3.5,2.5,1.5,.5,8,12,17,25))]]
assert scans[-1]['elevation']==25 and scans[-1]['raw'].dtype.itemsize==2
s=scans[-1]
for r,status in ((0,'missing'),(1,'undetect'),(2,'outside-nyquist'),(3,'measured')):
    g,_=m.forward_beam(125,25);x,y,_=m.GEOD.fwd(8,50,r+.5,g);q=m.point(s,x,y)
    assert q['status']==status and q['ray']==r and q['gate']==0 and q['surfaceWind'] is False
    if status in ('missing','undetect'):assert q['velocityMS'] is None
    if status=='measured':assert abs(q['velocityMS']+6)<1e-10
try:
    name,raw=fixture(0,5.5);m.decode(raw,name,now+dt.timedelta(hours=1));raise AssertionError('accepted stale sweep')
except ValueError:pass
with tempfile.TemporaryDirectory() as t:
    output=Path(t);ix=m.run(output,scans,True,128)
    assert ix['completeSites']==1 and len(ix['sites'][0]['sweeps'])==10
    files=list(output.glob('*.json.gz'));assert len(files)==10
    assert len(pub.select(ix,None,now))==1 and pub.select(ix,ix,now)[0][1]=='previous' and not pub.select(ix,ix,now+dt.timedelta(hours=1))
    try:m.write_site(scans[:-1],output);raise AssertionError('accepted incomplete volume')
    except ValueError:pass
print('PASS: native uint16, exact ray/height and velocity sign, explicit missing/undetect/Nyquist, all 10 elevations, stale/incomplete rejection, immutable volume selection')

# Recovery across identical source cycle without redownloading valid partials.
original=dict(fixture(i,5.5) for i in range(10))
urls={m.ROOT+'ess/hdf5/filter_polarimetric/'+k:v for k,v in original.items()}
ess=m.ROOT+'ess/hdf5/filter_polarimetric/'
seen=[]
def transport(jobs,cap,deadline,max_time,connect):
    seen.append(jobs)
    if cap==3_000_000:return {ess:''.join(f'<a href="{k}">x</a>' for k in original).encode()}
    return {u:urls[u] for u in jobs[:5]}
with tempfile.TemporaryDirectory() as t:
    output=Path(t)
    first,raws=m.fetch_all(now,1000000000,transport=transport)
    assert len(first)==5
    ix=m.run(output,first);assert ix['completeSites']==0
    assert m.write_partial(output,raws,ix)==5
    cached=m.read_partial(output/'partial-volume.json.gz',now);assert len(cached)==5
    second,raws=m.fetch_all(now,1000000000,cache=cached,transport=transport)
    assert len(second)==10 and len(seen[-1])==5
    ix=m.run(output,second);assert ix['completeSites']==1
    assert m.write_partial(output,raws,ix)==0
    assert not m.read_partial(output/'partial-volume.json.gz',now+dt.timedelta(hours=1))
    third,raws=m.fetch_all(now,1000000000,prior=ix,transport=transport)
    assert not third and not seen[-1]
print('PASS: partial same-cycle recovery, no stale cache or duplicate complete import')
