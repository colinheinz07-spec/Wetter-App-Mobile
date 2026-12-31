from pathlib import Path
import importlib.util
import numpy as np
p=Path(__file__).with_name('ingest-mobile-warnings.py')
spec=importlib.util.spec_from_file_location('r',p);r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r)
r.N=3
aa=lambda v: np.array(v,dtype=np.float32)
f={}
for t,ww,ground,p in [(0,[61,66,66],[.2,-1,-1],[12,0,1]),(3600,[73,66,61],[0,-2,-1],[15.4,0,2])]:
    for k,v in [('ww',ww),('tground',ground),('rainTotal',p)]:f[t,k]=aa(v)
causes=r.ice_causes(f,3600,3600);g,a,h=r.ice_details(f,3600,3600,causes)
assert causes[0]==2 and abs(a[0]-3.4)<1e-4 and g[0]==0 and h[0]==1
assert r.freezing_level(f,3600)[1]==2 and r.freezing_amount(f,3600,3600)[1]==0
assert np.isnan(r.freezing_amount(f,3600,3600)[2])
assert np.isnan(r.freezing_amount(f,3600,10800)).all()
# IFS has a native three-hour categorical frozen-drizzle endpoint and unchanged
# cumulative amount. This means no positive model amount, not observed dryness.
r.N=1
raw={(0,'rainTotal'):aa([92.5]),(10800,'rainTotal'):aa([92.5]),(10800,'ptype'):aa([12])}
assert r.freezing_amount(raw,10800,10800)[0]==0
raw[10800,'rainTotal']=aa([92.7])
assert np.isnan(r.freezing_amount(raw,10800,10800)[0])
# Existing severe episode retains its previous evidence independently of new
# local metadata.
r.GRID={'west':10.1,'south':47.46,'step':.02,'nx':1,'ny':1}
fields={}
for h in range(5):
    for k,v in [('ww',66),('tground',-2),('temp2',-2),('rainTotal',h*2)]:fields[h*3600,k]=aa([v])
models=[{'model':'ICON-D2','run':0,'step':.02,'fields':fields},{'model':'IFS','run':0,'step':.1,'fields':fields}]
d=r.build(0,models,[10800])
row=d['periods'][0]['hourly']['ice'][0]
def val(key,w=2):return int(r.unpack_packet(row[key],w,r.GRID)[0,0])
assert val('code',1)==14 and val('value')==40 and val('iceAmount')==80 and val('iceHours')==40
assert val('iceGround')==-20 and val('icePrecip')==20 and val('icePrecipHours')==10
print('PASS: observed original-model Balderschwang values, native trace, unknown phase, separate L4 episode and local model ground')

# Quantified independent model evidence: retain the selected native model
# and all codes, do not add models or infer an amount from warning level.
r.N=7;r.GRID={'west':14.4,'south':48.4,'step':.02,'nx':7,'ny':1}
base=1798837200
dwd={};eu={};gfs={}
for hour in range(4):
    t=base+hour*3600
    for target,ww,ground,p in [
        (dwd,[61 if hour==0 else 66,61 if hour==0 else 66,66,61 if hour<3 else 66,61 if hour==0 else 66,61 if hour==0 else 66,61 if hour==0 else 66],[-.2]*7,[.1*min(hour,1),0,.2*hour,.1*min(hour,1),0,0,0]),
        (eu,[66]*7,[-.5]*7,[.3*hour]*7),
        (gfs,[66,66,66,61 if hour==2 else 66,61,66,66],[-1.8,-1.8,-1.8,-1.8,-1.8,1,.0],[.1*hour,.1*hour,.1*hour,.1*hour,.1*hour,.1*hour,.01*hour])]:
        for k,v in [('ww',ww),('tground',ground),('rainTotal',p),('temp2',[-1]*7)]:target[t,k]=aa(v)
models=[{'model':'ICON-D2','run':base-3600,'step':.02,'fields':dwd},{'model':'ICON-EU','run':base-3600,'step':.0625,'fields':eu},{'model':'GFS','run':base-3600,'step':.25,'fields':gfs}]
d=r.build(base-3600,models,[base+10800])
p=d['periods'][0]
def vec(row,key,w=2):
    return r.unpack_packet(row[key],w,r.GRID).ravel().tolist()
# First hourly slot: primary unresolved/zero, GFS positive; no replacement
# when the primary is positive, when alternate has only a trace, a warmer
# surface, or only same-family evidence.
slot=p['hourly']['freezing'][0]
assert vec(slot,'code',1)[:3]==[12,12,12]
assert vec(slot,'value')[:3]==[-32768,0,2]
assert vec(slot,'freezingAlt')==[1,1,-32768,-32768,-32768,-32768,-32768],vec(slot,'freezingAlt')
assert vec(slot,'freezingAltSource')[:2]==[20,20] and vec(slot,'freezingAltGround')[:2]==[-18,-18]
slotIce=p['hourly']['ice'][0]
assert vec(slotIce,'value')[:2]==[40,40]
assert vec(slotIce,'freezingAlt')[:2]==[1,1]
# A three-hour witness is a distinct bound only if all three hourly
# endpoints in the alternate support it. Trace and warmer ground remain absent.
assert vec(p['metrics'],'freezingAlt')[:3]==[3,3,-32768]
assert vec(p['metrics'],'iceFreezingAlt')[:3]==[3,3,-32768]
print('PASS: independent freezing witness with intact primary, same-family exclusion, warm/trace/phase controls, hourly and coarse provenance')

# Archived actual projected model fields (not unrounded GRIB or observations).
# Four nonadjacent samples are replayed as independent vector columns; the
# synthetic GRID below serves solely as an array shape, not a map claim.
import json,gzip,datetime as dt,hashlib
source_raw=gzip.decompress(Path(__file__).parent.joinpath('fixtures/freezing-quantity-source-20261231.json.gz').read_bytes())
pts=[(8.34,47.12),(14.48,48.5),(14.5,48.44),(14.52,48.44)]
source=json.loads(source_raw)
r.N=4;r.GRID={'west':0,'south':0,'step':.02,'nx':4,'ny':1}
date=lambda s:int(dt.datetime.fromisoformat(s).timestamp())
models=[]
for i,name,step,run,prod in [(25,'ICON-D2',.02,'2026-12-31T12:00:00+00:00','icon-d2-de'),(26,'ICON-EU',.0625,'2026-12-31T12:00:00+00:00','icon-eu-de'),(28,'IFS',.1,'2026-12-31T06:00:00+00:00','ifs-short-de'),(29,'GFS',.25,'2026-12-31T06:00:00+00:00','gfs-de')]:
    rows={}
    for row in source:
        if row['model']!=i:continue
        vals=[row['values'][str(pt)]['value'] for pt in pts]
        rows[date(row['time']),row['field']]=aa([np.nan if v is None else v for v in vals])
    models.append({'model':name,'run':date(run),'step':step,'sourceProduct':prod,'fields':rows})
ends=[date('2027-01-02T00:00:00+00:00')]
actual=r.build(date('2027-01-01T18:00:00+00:00'),models,ends)
p=actual['periods'][0];slot=p['hourly']['freezing'][1]
assert vec(slot,'code',1)[1:]==[12,12,12]
assert vec(slot,'value')[1:]==[-32768,0,0]
assert vec(slot,'freezingUpper')[1]==1
assert vec(slot,'freezingAlt')[1:]==[1,1,1]
assert vec(slot,'freezingAltSource')[1:]==[30,30,30]
assert vec(slot,'freezingAltGround')[1:]==[-18,-18,-18]
# The coarse Alpine case previously had only endpoint phase and an upper
# bound, not a complete exact alternate. Do not invent a quantitative witness.
coarse=r.build(date('2026-12-31T17:00:00+00:00'),models,[date('2026-12-31T21:00:00+00:00')])['periods'][0]
assert vec(coarse['layers'],'freezing',1)[0]==12
assert vec(coarse['metrics'],'freezing')[0]==-32768 and vec(coarse['metrics'],'freezingUpper')[0]==6
assert 'freezingAlt' not in coarse['metrics'] or vec(coarse['metrics'],'freezingAlt')[0]==-32768
print('PASS: archived three actual GFS quantitative witnesses, D2 unknown/zero preserved, Alpine upper bound only; source SHA',hashlib.sha256(source_raw).hexdigest())
# UI fixture is produced by these same audited fields, rather than a manually
# assembled convenient warning packet. It contains only the two hazard layers.
p=actual['periods'][0]
fixture=json.loads(Path(__file__).with_name('fixtures').joinpath('freezing-quantity-source-ui-20261231.json').read_text())
q=fixture['periods'][0]
assert fixture['grid']==actual['grid']
assert all(q[k]==p[k] for k in ('start','end','warningVersion','metricVersion','frostThresholdVersion','snowBasisSources'))
assert q['layers']=={k:p['layers'][k] for k in ('freezing','ice')}
assert q['metrics']=={k:v for k,v in p['metrics'].items() if k.startswith(('freezing','ice'))}
assert q['hourly']=={k:p['hourly'][k] for k in ('freezing','ice')}

# Complete problematic L2 cell-times in the next actual issued warning
# packet (13 hourly, three coarse): only one positive exact alternate
# remains after the new D2 run; three former zero quantities are bounded
# by GFS interval precipitation, NOT by an exact freezing amount.
live_raw=gzip.decompress(Path(__file__).with_name('fixtures').joinpath('freezing-quantity-current-20261231.json.gz').read_bytes())
live=json.loads(live_raw);cases=live['cases'];pts=list(dict.fromkeys(tuple(x['pt']) for x in cases))
assert len(cases)==16
r.N=len(pts);r.GRID={'west':0,'south':0,'step':.02,'nx':len(pts),'ny':1}
models=[]
for i,name,step,run,prod in [(25,'ICON-D2',.02,'2026-12-31T15:00:00+00:00','icon-d2-de'),(26,'ICON-EU',.0625,'2026-12-31T12:00:00+00:00','icon-eu-de'),(28,'IFS',.1,'2026-12-31T06:00:00+00:00','ifs-short-de'),(29,'GFS',.25,'2026-12-31T06:00:00+00:00','gfs-de')]:
    rows={}
    for row in live['source']:
        if row['model']!=i:continue
        vals=[row['values'][str(pt)]['value'] for pt in pts]
        rows[date(row['time']),row['field']]=aa([np.nan if v is None else v for v in vals])
    models.append({'model':name,'run':date(run),'step':step,'sourceProduct':prod,'fields':rows})
ends=[date('2027-01-02T00:00:00+00:00'),date('2027-01-02T06:00:00+00:00')]
periods={}
for end in ends:
    periods[end]=r.build(date('2026-12-31T18:00:00+00:00'),models,[end],near_hours=48)['periods'][0]
exact=bounded=legacy=0
for c in cases:
    idx=pts.index(tuple(c['pt']));end=c['end'];p=periods[(end+10799)//10800*10800]
    if c['scope']=='coarse':row=p['metrics'];code=vec(p['layers'],'freezing',1)[idx];v=vec(row,'freezing')[idx]
    else:row=p['hourly']['freezing'][(c['start']-p['start'])//3600];code=vec(row,'code',1)[idx];v=vec(row,'value')[idx]
    assert code==12 and v==c['primary']
    upper=vec(row,'freezingUpper')[idx] if 'freezingUpper' in row else -32768
    alt=vec(row,'freezingAlt')[idx] if 'freezingAlt' in row else -32768
    if alt>0:
        assert vec(row,'freezingAltSource')[idx]==30
        assert alt==1
        bound=vec(row,'freezingAltBound')[idx]
        assert bound in (0,10)
        if bound==0:exact+=1
        else:bounded+=1;assert upper<=0 and v==0
    if upper>0:legacy+=1
    assert upper>0 or alt>0
assert (exact,bounded,legacy)==(1,3,13)
print('PASS: all 16 current L2 gaps have a disclosed quantity or bound; exact alternate 1, new alternate bounds 3, previous primary bounds 13 (one overlap)')
fixture=json.loads(Path(__file__).with_name('fixtures').joinpath('freezing-quantity-current-ui-20261231.json').read_text())
assert fixture['grid']==r.GRID and fixture['samplePoints']==[list(pt) for pt in pts]
for q,p in zip(fixture['periods'],periods.values()):
    assert all(q[k]==p[k] for k in ('start','end','warningVersion','metricVersion','frostThresholdVersion','snowBasisSources'))
    assert q['layers']=={k:p['layers'][k] for k in ('freezing','ice')}
    assert q['metrics']=={k:v for k,v in p['metrics'].items() if k.startswith(('freezing','ice'))}
    assert q['hourly']=={k:p['hourly'][k] for k in ('freezing','ice')}
