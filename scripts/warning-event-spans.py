"""Backend candidate: canonical temporal spans from admitted warning cells.

For shadow replay; does not write or change the current wire format. The
existing forecast thresholds, frost rules and all-clear policy stay upstream.
"""
import numpy as np


def spans(starts, ends, codes):
    start=np.asarray(starts,dtype=np.int64);end=np.asarray(ends,dtype=np.int64)
    c=np.asarray(codes)
    t=len(start)
    if start.ndim!=1 or end.shape!=start.shape or c.ndim!=2 or c.shape[0]!=t or c.dtype!=np.uint8 or t>65535:
        raise ValueError('invalid warning slot arrays')
    if np.any(end<=start) or np.any(start[1:]<end[:-1]):
        raise ValueError('overlapping or empty warning slots')
    out_end=np.zeros(c.shape,dtype=np.uint8 if t<=255 else np.uint16)
    out_peak=np.zeros_like(c)
    group=np.where(((11<=c)&(c<=15))|((31<=c)&(c<=35)),2,np.where(((1<=c)&(c<=5))|((21<=c)&(c<=25)),1,0))
    head=np.full(c.shape[1],-1,dtype=np.int32);peak=np.zeros(c.shape[1],dtype=np.uint8)
    for i in range(t):
        valid=group[i]!=0
        cont=valid&(head>=0)&(group[i]==group[i-1]) if i and start[i]==end[i-1] else np.zeros_like(valid)
        close=(head>=0)&~cont
        idx=np.flatnonzero(close)
        out_end[head[idx],idx]=i;out_peak[head[idx],idx]=peak[idx]
        head[close]=-1;peak[close]=0
        new=valid&~cont
        head[new]=i;peak[new]=c[i,new]
        stronger=cont&(c[i]%10>peak%10)
        peak[stronger]=c[i,stronger]
    idx=np.flatnonzero(head>=0)
    out_end[head[idx],idx]=t;out_peak[head[idx],idx]=peak[idx]
    return out_end,out_peak


def tile_events(tile, kind, decode):
    """Shadow events for a detail tile; no conversion of unknown into all-clear."""
    if kind=='frost':
        raise ValueError('frost uses its existing daily and hourly rules')
    grid=tile['grid']
    n=grid['nx']*grid['ny']
    starts,ends,rows=[],[],[]
    for p in tile['periods']:
        if kind not in p['layers']:
            raise ValueError('missing hazard layer')
        start,end=p['start'],p['end']
        if end-start!=10800:
            raise ValueError('unknown transport duration')
        coarse=decode(p['layers'][kind],1,grid).ravel()
        hourly=p.get('hourly',{}).get(kind,[])
        hourcodes=[decode(h['code'],1,grid).ravel() for h in hourly]
        refined=np.logical_and.reduce([c!=254 for c in hourcodes]) if len(hourcodes)==3 else np.zeros(n,dtype=bool)
        timing=p.get('timing',{})
        trim=kind=='snow' and 'snowStart' in timing and 'snowEnd' in timing
        sn_from=decode(timing['snowStart'],1,grid).ravel() if trim else None
        sn_to=decode(timing['snowEnd'],1,grid).ravel() if trim else None
        for i in range(3):
            values=coarse
            if trim:
                outside=(sn_from<sn_to)&(sn_to<=3)&((i<sn_from)|(i>=sn_to))
                # Preserve missing cells; timing is not evidence of no danger.
                values=np.where(outside&(coarse<254),0,values)
            if len(hourcodes)==3:
                values=np.where(refined,hourcodes[i],values)
            starts.append(start+i*3600);ends.append(start+(i+1)*3600);rows.append(values)
    em,pk=spans(starts,ends,np.asarray(rows,dtype=np.uint8).reshape(len(starts),n))
    return starts,ends,em,pk
