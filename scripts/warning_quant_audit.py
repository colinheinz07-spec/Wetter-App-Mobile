"""Non-mutating diagnostics for already-computed warning packs.

Counts are cell-times, not unique weather events or official warnings. Unknown
secondary quantities are disclosed as evidence gaps, never used to demote
valid warnings or to change the producer's threshold logic.
"""
import base64
import collections
import json
import numpy as np

MISSING=-32768
SCALAR=('frost','heat','wind','fog','rain','freezing','stormrain','stormwind','hail')

def unpack(packet,width,grid):
    dtype=np.dtype('u1' if width==1 else '<i2')
    if packet.startswith('r1:'):
        if not packet.startswith(f'r1:{width}:'):
            raise ValueError('incompatible width')
        records=np.frombuffer(base64.b64decode(packet[5:]),dtype=[('end','<u4'),('value',dtype)])
        a=np.repeat(records['value'],np.diff(np.r_[0,records['end']]).astype(np.intp))
    else:a=np.frombuffer(base64.b64decode(packet),dtype=dtype)
    if a.size!=grid['nx']*grid['ny']:raise ValueError('incompatible grid size')
    return a.reshape(-1)

def audit(data):
    g=data['grid'];size=g['nx']*g['ny'];missing_value=np.full(size,MISSING,dtype=np.int16);totals=collections.defaultdict(lambda:[0,0]);examples={}
    def row_audit(p,kind,codes,values,scope,start):
        positive=np.isin(codes,[*range(1,6),*range(11,16),*range(21,26),*range(31,36)])
        if not positive.any():return
        level=codes%10;active=((codes>=11)&(codes<=15))|((codes>=31)&(codes<=35))
        def v(key):return values.get(key,missing_value)
        def finite(key):return v(key)!=MISSING
        def valid(key):return finite(key)&(v(key)>=0)
        def freezing_alt(prefix,include_bound=False):
            # A separate exact interval witness, never replacement of primary
            # or an event total. Require complete, valid source provenance.
            src=v(prefix+'Source')
            good=(src>=0)&(src%10==0)&(v(prefix)>0)&finite(prefix+'Ground')&(v(prefix+'Ground')<=0)&np.isin(v(prefix+'Bound'),[0,10] if include_bound else [0])
            admitted=np.zeros(size,bool)
            sources=p.get('snowBasisSources',[])
            for j,model in enumerate(sources):
                if isinstance(model,dict) and isinstance(model.get('model'),str) and isinstance(model.get('run'),int) and 0<model['run']<=start and isinstance(model.get('step'),(int,float)) and model['step']>0:admitted|=src==j*10
            return good&admitted
        if kind in SCALAR:
            # Temperatures can be negative, fog zero denotes the first 100m bin.
            good=finite(kind) if kind in ('frost','heat') else valid(kind)
            checks={'metric_unavailable':good}
            # Zero at 0.1-unit resolution can be a rounded trace or a wrongly
            # chosen segment; it is not the same as a missing source field.
            if kind in ('rain','freezing','stormrain','stormwind','wind','hail'):
                checks['positive_metric_rounded_zero']=~valid(kind)|(v(kind)>0)
            if kind in ('rain','stormrain'):
                prefix='shortRain' if kind=='rain' else 'stormRain'
                checks['qualifying_basis_unavailable']=valid(prefix+'Basis')&(v(prefix+'Basis')>0)&valid(prefix+'Meta')
            if kind=='freezing':
                checks['model_ground_unavailable']=finite('freezingGround')
                # Keep exact amount gaps visible; a total upper bound is not
                # a freezing precipitation accumulation.
                checks['exact_or_upper_unavailable']=valid('freezing')|(valid('freezingUpper')&(v('freezingUpper')>0))
                checks['positive_primary_or_independent_unavailable']=(v('freezing')>0)|freezing_alt('freezingAlt')
                checks['positive_or_bounded_quantity_unavailable']=(v('freezing')>0)|(v('freezingUpper')>0)|freezing_alt('freezingAlt',True)
            if kind=='hail':checks['hail_size_or_ship_unavailable']=(valid('hail')&(v('hail')>0))|(valid('hailShip')&(v('hailShip')>0))
        elif kind=='snow':
            local=valid('snow')
            basis=valid('snowBasis')&(v('snowBasis')>0)&(v('snowBasisHours')>0)&valid('snowBasisSource')
            checks={'amount_unavailable':local|basis,'qualifying_basis_unavailable':basis|((level==1)&local),
                    'basis_model_elevation_unavailable':~basis|finite('snowBasisOrog')}
        elif kind=='durationrain':
            basis=valid('durationrainBasis')&(v('durationrainBasis')>0)&(v('durationrainBasisHours')>=120)
            event=finite('durationrainEventStart')&finite('durationrainEventEnd')&((v('durationrainEventEnd').astype(np.int32)-v('durationrainEventStart').astype(np.int32))>=120)&valid('durationrainEventAmount')
            checks={'qualifying_window_unavailable':basis,'event_provenance_unavailable':event}
        elif kind=='ice':
            checks={'cause_unavailable':valid('iceCause')&(v('iceCause')>0),'severe_episode_amount_unavailable':(level<3)|(valid('iceAmount')&(v('iceAmount')>0)&(v('iceHours')>0)), 'model_ground_unavailable':finite('iceGround')}
            # Report only phase/amount provenance expected from wet/snow/slush
            # signals; rime or carried residual wetness does not imply precipitation.
            checks['ice_precip_unavailable']=((v('iceCause')//10)&22)==0
            checks['ice_precip_unavailable']|=valid('icePrecip')&(v('icePrecipHours')>0)
            checks['ice_precip_or_upper_unavailable']=checks['ice_precip_unavailable']|(((v('iceCause')//10)&4)>0)&valid('iceFreezingUpper')&(v('iceFreezingUpper')>0)
            checks['freezing_positive_primary_or_independent_unavailable']=((v('iceCause')//10)&4)==0
            checks['freezing_positive_primary_or_independent_unavailable']|=(v('icePrecip')>0)|freezing_alt('iceFreezingAlt')
            checks['freezing_positive_or_bounded_quantity_unavailable']=((v('iceCause')//10)&4)==0
            checks['freezing_positive_or_bounded_quantity_unavailable']|=(v('icePrecip')>0)|(v('iceFreezingUpper')>0)|freezing_alt('iceFreezingAlt',True)
        elif kind=='storm':
            # Secondary quantities are available or missing; the absence of all
            # is NOT evidence that a thunderstorm itself is absent.
            checks={'companion_quantity_unavailable':(valid('stormrain')&(v('stormrain')>0))|(valid('stormwind')&(v('stormwind')>0))|(valid('hail')&(v('hail')>0))}
        else:return
        # Group 1..5 = risk, 6..10 = warning; exclude invalid/inherited rows.
        group=np.where(positive,level+5*active,0).astype(np.intp)
        count=np.bincount(group,minlength=11)
        for reason,good in checks.items():
            bad=np.flatnonzero(positive&~good)
            failures=np.bincount(group[bad],minlength=11)
            for i in np.flatnonzero(count[1:])+1:
                stage='warning' if i>5 else 'risk'
                n=int((i-1)%5+1);key=(scope,kind,n,stage,reason)
                totals[key][0]+=int(count[i]);totals[key][1]+=int(failures[i])
                if failures[i] and key not in examples:
                    cell=int(bad[np.flatnonzero(group[bad]==i)[0]])
                    examples[key]={'lon':round(g['west']+g['step']*(cell%g['nx']),5),'lat':round(g['south']+g['step']*(cell//g['nx']),5),'start':start,'end':start+(3600 if scope=='hourly' else 10800)}
    for p in data['periods']:
        metrics={k:unpack(packet,2,g) for k,packet in p.get('metrics',{}).items()}
        for k,packet in p.get('layers',{}).items():
            codes=unpack(packet,1,g)
            row_audit(p,k,codes,metrics,'coarse',p['start'])
        for k,rows in p.get('hourly',{}).items():
            for i,row in enumerate(rows):
                if 'value' not in row:continue # map overview is code-only; diagnostics use detail data
                c=unpack(row['code'],1,g)
                vals={name:unpack(packet,2,g) for name,packet in row.items() if name!='code'}
                vals[{'ice':'iceCause'}.get(k,k)]=vals['value']
                if k=='freezing' and 'iceGround' in vals:vals['freezingGround']=vals['iceGround']
                if k=='ice' and 'freezingUpper' in vals:vals['iceFreezingUpper']=vals['freezingUpper']
                if k=='ice':
                    for suffix in ('','Source','Ground','Bound'):
                        if 'freezingAlt'+suffix in vals:vals['iceFreezingAlt'+suffix]=vals['freezingAlt'+suffix]
                # 'sta' durations are stage-independent; inherited 254 rows are excluded.
                row_audit(p,k,c,vals,'hourly',p['start']+i*3600)
    return [{'scope':key[0],'kind':key[1],'level':key[2],'stage':key[3],'check':key[4],'cellsTimes':counts[0],'unavailable':counts[1],**({'example':examples[key]} if key in examples else {})} for key,counts in sorted(totals.items())]

def log_audit(data,mode):
    result=audit(data)
    # Bounded deterministic output. Missing quantity is never a new global
    # publication blocker, downstream repair uses original evidence.
    print('warning-quantitative-audit '+json.dumps({'mode':mode,'generated':data['generated'],'evaluatedChecks':sum(row['cellsTimes'] for row in result),'groups':len(result),'counts':[row for row in result if row['unavailable']>0]},separators=(',',':')),flush=True)
    return result
