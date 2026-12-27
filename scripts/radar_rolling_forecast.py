"""DWD RY observations + RV forecast: exact non-overlapping 5 min units.
The 24 sliding 60-minute windows are diagnostics, not warning decisions.
No extrapolation of rate, phase diagnosis, gap filling, or invented coverage.
The six age-dependent maxima allow the UI to exclude expired window ends
without transmitting the whole 24-window amount grid to each mobile client.
"""
import base64,collections,datetime as dt,gzip,json
from pathlib import Path
import numpy as np

MISSING=-32768
THRESHOLDS=(1500,2500,4000,6000,9000)  # diagnostic only, never creates a warning
FIELDS=['count','completeWindows','threshold15Windows','threshold25Windows','threshold40Windows','threshold60Windows','threshold90Windows']+[name+str(c) for c in range(0,26,5) for name in ('maxHundredthsMmAfter','maxEndLeadAfter')]

def load_ry_ledger(path,grid,rv_time):
    run=int(dt.datetime.fromisoformat(rv_time).timestamp())
    if not path or run%300:return {}
    if Path(path).stat().st_size>32*1024*1024:raise ValueError('compressed ledger exceeds limit')
    with gzip.open(path,'rb') as f:raw=f.read(96*1024*1024+1)
    if len(raw)>96*1024*1024:raise ValueError('ledger exceeds limit')
    d=json.loads(raw)
    expected=dict(west=5.,south=47.,step=.01,nx=1051,ny=851,scale=.01,missing=MISSING)
    h=d.get('grid')
    if d.get('schema')!=1 or d.get('product')!='RADOLAN-rolling-ledger' or h!=expected or type(d.get('generated')) is not int or d['generated']<=0:raise ValueError('invalid ledger')
    if grid.get('scale')!=.01 or grid.get('missing')!=MISSING or grid.get('step')!=h['step']:raise ValueError('incompatible RV units')
    dx=(h['west']-grid['west'])/grid['step'];dy=(h['south']-grid['south'])/grid['step']
    x,y=round(dx),round(dy)
    if abs(x-dx)>1e-6 or abs(y-dy)>1e-6:raise ValueError('unaligned grids')
    rows=d.get('rollingRy')
    if not isinstance(rows,list) or len(rows)>12:raise ValueError('invalid ledger length')
    out={};seen=set()
    for r in rows:
        t=r.get('end')
        if type(t)is not int or t%300 or t>d['generated'] or t in seen or r.get('start')!=t-300 or r.get('product')!='RY' or r.get('encoding')!='row-rle-v1' or len(r.get('rows',[]))!=h['ny']:raise ValueError('invalid ledger interval')
        seen.add(t);lead=(t-run)//60
        if not -55<=lead<=0:continue
        aligned=np.full((grid['ny'],grid['nx']),MISSING,dtype='<i2')
        l=max(x,0);rgt=min(x+h['nx'],grid['nx']);b=max(y,0);top=min(y+h['ny'],grid['ny'])
        if rgt>l and top>b:
            for j in range(b,top):
                pairs=np.frombuffer(base64.b64decode(r['rows'][j-y],validate=True),dtype='<i2').reshape(-1,2)
                if not len(pairs) or np.any(pairs[:,0]<=0) or int(pairs[:,0].sum())!=h['nx'] or np.any((pairs[:,1]<0)&(pairs[:,1]!=MISSING)):raise ValueError('invalid ledger row')
                aligned[j,l:rgt]=np.repeat(pairs[:,1],pairs[:,0])[l-x:rgt-x]
        out[lead]=aligned
    return out

def accumulate_windows(observed,forecast,shape):
    if set(observed)-set(range(-55,1,5)) or set(forecast)-set(range(5,121,5)) or set(observed)&set(forecast):raise ValueError('invalid original time sequence')
    missing=np.full(shape,MISSING,dtype=np.int16);ring=collections.deque()
    running=np.zeros(shape,np.int32);coverage=np.zeros(shape,np.uint8)
    maximum=np.full((6,*shape),-1,np.int32);max_end=np.zeros((6,*shape),np.uint8)
    complete_windows=np.zeros(shape,np.uint32);threshold_windows=np.zeros((len(THRESHOLDS),*shape),np.uint32)
    for lead in range(-55,121,5):
        d=(observed if lead<=0 else forecast).get(lead,missing)
        if d.shape!=shape or d.dtype.kind!='i' or np.any((d<0)&(d!=MISSING)) or np.any(d>32767):raise ValueError('invalid source amount')
        good=d>=0;v=np.where(good,d,0).astype(np.int32)
        ring.append((v,good));running+=v;coverage+=good
        if len(ring)>12:a,mask=ring.popleft();running-=a;coverage-=mask
        if lead<=0:continue
        complete=coverage==12;bit=np.uint32(1<<(lead//5-1));complete_windows[complete]|=bit
        for j,cut in enumerate(range(0,26,5)):
            if lead<=cut:continue
            improves=complete&(running>maximum[j]);maximum[j,improves]=running[improves];max_end[j,improves]=lead
        for i,k in enumerate(THRESHOLDS):
            hit=complete&(running>=k);threshold_windows[i,hit]|=bit
    return dict(maximum=maximum,maxEnd=max_end,completeWindows=complete_windows,thresholdWindows=threshold_windows)

def encode_summary(result,grid,rv_time,observed_leads):
    rows=[]
    for y in range(grid['ny']):
        a=np.stack([result['completeWindows'][y],*result['thresholdWindows'][:,y],*[b for j in range(6) for b in (result['maximum'][j,y],result['maxEnd'][j,y])]],axis=1).astype('<i4')
        changes=np.any(a[1:]!=a[:-1],axis=1);edges=np.r_[0,np.flatnonzero(changes)+1,len(a)]
        b=np.column_stack([np.diff(edges),a[edges[:-1]]]).astype('<i4')
        rows.append(base64.b64encode(b.tobytes()).decode())
    return dict(schema=1,product='RV-RY-rolling-hour-diagnostic',time=rv_time,grid={**grid,'missing':-1},intervalMinutes=60,forecastStepMinutes=5,waterEquivalent=True,phaseConfirmed=False,observedLeads=sorted(observed_leads),thresholds=[x/100 for x in THRESHOLDS],encoding='row-rle-i32-suffix-v1',fields=FIELDS,rows=rows)
