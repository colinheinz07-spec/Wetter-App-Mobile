"""Conservative hourly radar phase summary. Existing archived inputs only."""
import base64,gzip,json,os
from pathlib import Path
from datetime import datetime
import numpy as np
GRID=dict(west=2.0,south=45.0,step=.01,nx=1601,ny=1201)
N=GRID['nx']*GRID['ny']

def read(path):
    with gzip.open(path,'rt') as f:return json.load(f)
def stamp(s):return int(datetime.fromisoformat(s.replace('Z','+00:00')).timestamp())
def pair(dest,t):
    r=read(dest/f'{t}.json.gz');p=read(dest/f'{t}.phase.json.gz')
    if r['product']!='RY' or p['product']!='HymecNG' or stamp(r['time'])!=t or stamp(p['time'])!=t or r['intervalMinutes']!=5 or r['grid']!={**GRID,'scale':.01,'missing':-32768} or p['grid']!={**GRID,'missing':255}:raise ValueError('invalid phase/rate identity')
    a=np.frombuffer(base64.b64decode(r['amount'],validate=True),dtype='<i2'); c=np.frombuffer(base64.b64decode(p['classes'],validate=True),dtype='u1')
    if a.size!=N or c.size!=N:raise ValueError('wrong grid size')
    return a,c

def summarize(pairs,with_evidence=False,with_winter=False):
    # All twelve rate scans must have valid pixels. Require positive rates
    # and phase agreement for every wet scan. Unknown cannot become dry.
    amount,phase=pairs[0]; n=len(amount); code=np.zeros(n,dtype='u1');invalid=np.zeros(n,dtype=bool);wetcount=np.zeros(n,dtype='u1');peak=np.zeros(n,dtype='u2');total=np.zeros(n,dtype='u4')
    if with_evidence:
        # Preserve true drizzle/rain observations independently from the
        # strict all-scans phase. The accumulated RY amounts remain raw
        # hundredths of a millimetre, NOT estimated RW totals.
        rain=np.zeros(n,dtype='u4');drizzle=np.zeros(n,dtype='u4');flags=np.zeros(n,dtype='u1')
    if with_winter:
        if not with_evidence:raise ValueError('winter evidence requires complete rate evidence')
        snow=np.zeros(n,dtype='u4');mixed=np.zeros(n,dtype='u4')
    for a,c in pairs:
        wet=a>0; known=wet&(c>=2)&(c<=11); invalid|=(a<0)|(wet&~known)|(known&(code!=0)&(code!=c));code[(code==0)&known]=c[(code==0)&known];wetcount+=wet;total+=np.where(wet,a,0).astype('u4');np.maximum(peak,np.where(wet,a,0).astype('u2'),out=peak)
        if with_evidence:
            rain+=np.where(wet&(c==3),a,0).astype('u4')
            drizzle+=np.where(wet&(c==2),a,0).astype('u4')
            flags|=(known&~np.isin(c,[2,3])).astype('u1')
            flags|=((a<0).astype('u1')<<1)
        if with_winter:
            snow+=np.where(wet&(c==7),a,0).astype('u4')
            mixed+=np.where(wet&(c==6),a,0).astype('u4')
    code[invalid]=255
    mean=np.rint(np.divide(total,wetcount,out=np.zeros(n,dtype='f4'),where=wetcount>0)).astype('u2')
    if not with_evidence:return code,wetcount,peak,mean
    # 65535 is a missing evidence sentinel, never a clipped amount.
    # This leaves even exceptionally high observed amounts unchanged in
    # the existing accumulation product, which has its own wider fields.
    unavailable=((flags&2)>0)|(total>=65535)
    flags[unavailable]|=2
    # Exact uniform phases already contain the subtype; do not copy the
    # same full raster twice. Explicit partial subtype amounts are needed
    # only where the legacy phase is unknown.
    rain=np.where(code==255,rain,0)
    drizzle=np.where(code==255,drizzle,0)
    flags=np.where(code==255,flags,0).astype('u1')
    amounts=[np.where(unavailable,65535,v).astype('u2') for v in (total,rain,drizzle)]
    winter=[np.where(unavailable,65535,v).astype('u2') for v in (snow,mixed)] if with_winter else []
    return code,wetcount,peak,mean,*amounts,flags,*winter

def build(dest,end):
    # end is the scan endpoint of the hour ending at end; exclude start.
    pairs=[pair(dest,t) for t in range(end-3300,end+1,300)]
    summaries=summarize(pairs,with_evidence=True,with_winter=True)
    # At most 200x200 cells per requested point tile, preserving native grid
    # alignment. A compact manifest marker is placed only after all tiles.
    size=200; root=dest/'hourly-phase'/str(end);root.mkdir(parents=True,exist_ok=True)
    arrs=[a.reshape(GRID['ny'],GRID['nx']) for a in summaries]
    for y in range(0,GRID['ny'],size):
        for x in range(0,GRID['nx'],size):
            fields=[a[y:y+size,x:x+size] for a in arrs]
            g={**GRID,'west':GRID['west']+x*.01,'south':GRID['south']+y*.01,'nx':fields[0].shape[1],'ny':fields[0].shape[0]}
            data=dict(schema=1,product='historical-radar-phase',start=end-3600,end=end,grid=g,phaseEvidenceVersion=2,winterEvidenceVersion=1)
            for k,a in zip(('phase','wet','peak','mean'),fields[:4]):data[k]=base64.b64encode(a.astype('<u2' if k in ('peak','mean') else 'u1').tobytes()).decode()
            # Preserve the old client's 512 KiB decoded packet budget during
            # staggered rollout. Nested compressed evidence is optional and
            # bounded to seven bytes per native cell when decompressed.
            raw=b''.join(a.astype('<u2' if i<3 else 'u1').tobytes() for i,a in enumerate(fields[4:8]))
            data['phaseEvidence']=base64.b64encode(gzip.compress(raw,compresslevel=3,mtime=0)).decode()
            payload=json.dumps(data,separators=(',',':')).encode()
            if len(payload)>512*1024:
                print('Historical partial phase evidence omitted for legacy packet budget',end,x//size,y//size,len(payload),flush=True)
                del data['phaseEvidence'];data['phaseEvidenceOmitted']=True
                payload=json.dumps(data,separators=(',',':')).encode()
            # Additive and separately bounded; consumers of the v2 payload keep
            # the same exact legacy fields and all existing limits.
            if len(fields)==10 and 'phaseEvidence' in data:
                winter=b''.join(a.astype('<u2').tobytes() for a in fields[8:])
                data['winterEvidenceV1']=base64.b64encode(gzip.compress(winter,compresslevel=3,mtime=0)).decode()
                trial=json.dumps(data,separators=(',',':')).encode()
                if len(trial)<=512*1024:payload=trial
                else:del data['winterEvidenceV1']
            file=root/f'{x//size}-{y//size}.json.gz';temp=file.with_suffix('.tmp')
            with gzip.open(temp,'wb',compresslevel=3) as f:f.write(payload)
            os.replace(temp,file)
    (root/'complete').write_text(str(end))
    (root/'liquid-evidence-v2').write_text(str(end))
    (root/'winter-evidence-v1').write_text(str(end))

if __name__=='__main__':
 import sys
 build(Path(sys.argv[1]),int(sys.argv[2]))
