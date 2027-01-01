"""Mobile-owned 24h warning areas on the native ICON-D2 0.02-degree spacing.

Compare independent model families in identical 3-hour windows. No event is
declared observed, and convective/road-ice signals remain potential only.
"""
import base64
import hashlib
import re
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
import datetime as dt
from zoneinfo import ZoneInfo
import gzip
import json
from pathlib import Path
import urllib.request
import urllib.error
import os
import time
import threading
import numpy as np

ROOT='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App/generated-native-'
GRID=dict(west=5.5,south=47.,step=.02,nx=481,ny=411)
MODELS=(('ICON-D2','icon-d2-de',18),('ICON-EU','icon-eu-de',24),('IFS','ifs-de',24),('GFS','gfs-de',24))
FIELDS=('temp2','dew','wind','gust','visibility','ww','ptype','rainTotal','convTotal','tground','rh2','mlcape','mucape','mlcin','s06','orog','u850','v850','rh850','z850','ship','stp','snowWaterTotal','snowGspTotal','snowConTotal')
TYPES=('frost','wind','heat','fog','fogpotential','snow','freezing','ice','rain','durationrain','storm','stormwind','stormrain','hail','rotation')
POTENTIAL={'ice','fogpotential','stormwind','stormrain','hail','rotation'}
N=GRID['nx']*GRID['ny']

# September reference matrices + 3-hour snow reference.
SNOW_LOW={3:[1,3,8,15,25],6:[2,5,15,25,40],12:[3,8,20,35,55],24:[5,10,25,45,70],48:[8,15,35,60,90]}
SNOW_HIGH={3:[2,5,12,20,35],6:[3,8,20,35,55],12:[5,12,30,50,75],24:[8,18,40,65,95],48:[12,25,55,85,120]}
SHORT_RAIN={1:[15,25,40,60,90],3:[20,35,55,80,120],6:[25,40,65,95,140]}
LONG_RAIN={12:[20,30,45,65,90],24:[25,40,60,90,130],48:[35,50,80,120,180],72:[45,65,100,150,220]}
WIND_LOW=[50,70,100,120,150]
WIND_HIGH=[60,80,105,125,155]

def reference_level(amount,hours,matrix):
    keys=sorted(matrix)
    valid=np.isfinite(amount)&np.isfinite(hours)&(hours>0)
    result=np.zeros(np.shape(amount),dtype=np.uint8)
    for i in range(5):
        threshold=np.interp(hours,keys,[matrix[k][i] for k in keys])
        result[valid & ((amount>threshold) if i==4 else (amount>=threshold))]=i+1
    return np.where(valid,result,255).astype(np.uint8)

def snow_reference(amount,hours,orog):
    return np.where(orog>=800,reference_level(amount,hours,SNOW_HIGH),reference_level(amount,hours,SNOW_LOW)).astype(np.uint8)


def local_snow_metric(amount, hours, orog, warning_code):
    """Only show a local interval as the amount for its own severity.

    The decision may legitimately derive from a larger accumulation window.
    The old detail transport only knows the local interval, not that window.
    Keep the warning, but don't publish a short-interval amount as its basis.
    """
    target=warning_code%10
    local=snow_reference(amount,hours,orog)
    return np.isfinite(amount)&((target<=1)|((local!=255)&(local>=target)))


def event_totals(blocks,ends):
    # Per cell, contiguous wet periods only; missing and dry data terminate events.
    ahead=[];elapsed=[];total=np.zeros(N,np.float32);hours=np.zeros(N,np.float32)
    for i,(a,d,s,z) in enumerate(blocks):
        wet=np.isfinite(a)&(a>=.1)&(d>0)
        join=(blocks[i-1][3]==3)&(s==0) if i and ends[i]-ends[i-1]==10800 else False
        total=np.where(wet,np.where(join,total,0)+a,0);hours=np.where(wet,np.where(join,hours,0)+d,0)
        ahead.append(total);elapsed.append(hours)
    out=[None]*len(blocks);total=np.zeros(N,np.float32);hours=np.zeros(N,np.float32)
    for i in range(len(blocks)-1,-1,-1):
        a,d,s,z=blocks[i];wet=np.isfinite(a)&(a>=.1)&(d>0)
        join=(z==3)&(blocks[i+1][2]==0) if i+1<len(blocks) and ends[i+1]-ends[i]==10800 else False
        total=np.where(wet,np.where(join,total,0)+a,0);hours=np.where(wet,np.where(join,hours,0)+d,0)
        out[i]=(np.where(wet,ahead[i]+total-a,np.nan),np.where(wet,elapsed[i]+hours-d,np.nan))
    return out

def hourly_snow(fields,end):
    water=delta(fields,end,'snowWaterTotal',3600)
    water=np.fmax(water,delta(fields,end,'snowGspTotal',3600)+delta(fields,end,'snowConTotal',3600))
    temp=field_value(fields,end,'temp2');precip=delta(fields,end,'rainTotal',3600)
    ww=field_value(fields,end,'ww');pt=field_value(fields,end,'ptype');pure=np.isin(ww,[70,71,72,73,74,75,77,85,86])|np.isin(pt,[5,6])
    fallback=np.where(precip==0,0,np.where(pure,precip,np.nan))
    if isinstance(fields,GFSPhaseFields):
        fallback=np.where((precip==0)&~gfs_phase_signal(fields,end,3600,'snow'),0,np.nan)
        before=field_value(fields,end-3600,'temp2')
        temp=np.where(np.isfinite(before)&np.isfinite(temp),(before+temp)/2,np.where(np.isfinite(temp),temp,before))
    water=np.where(np.isfinite(water),water,fallback)
    return np.where(water==0,0,water*np.clip(7-temp*1.2,4,16)/10)

def block_snow(fields,end):
    hourly=np.stack([hourly_snow(fields,end-s) for s in (7200,3600,0)])
    complete=np.isfinite(hourly).all(axis=0);wet=hourly>=.1
    precise=complete&~(wet[0]&~wet[1]&wet[2])
    return (np.where(complete,hourly.sum(axis=0),fresh_snow_cm(fields,end)),
            np.where(precise,wet.sum(axis=0),3).astype(np.float32),
            np.where(precise&wet.any(axis=0),wet.argmax(axis=0),0).astype(np.uint8),
            np.where(precise&wet.any(axis=0),3-wet[::-1].argmax(axis=0),3).astype(np.uint8))

def stau_signal(fields,end,amount,level):
    # Conservative diagnostic: wet air at 850 hPa above ground, directed
    # towards rising terrain, with an independently modelled event enhancement.
    # Never multiply precipitation amounts or create a warning from terrain alone.
    u=field_value(fields,end,'u850');v=field_value(fields,end,'v850')
    rh=field_value(fields,end,'rh850');z=field_value(fields,end,'z850');h=field_value(fields,end,'orog')
    speed=np.hypot(u,v);valid=np.isfinite(speed)&(speed>=5)&(rh>=80)&(z>h+100)
    x=np.tile(np.arange(GRID['nx']),GRID['ny']);y=np.repeat(np.arange(GRID['ny']),GRID['nx'])
    # 12 km upstream, longitude scaled by latitude.
    ux=np.rint(np.where(valid,12*u/np.maximum(speed,.1)/(111.195*GRID['step']*np.cos(np.deg2rad(GRID['south']+y*GRID['step']))),0)).astype(int)
    uy=np.rint(np.where(valid,12*v/np.maximum(speed,.1)/(111.195*GRID['step']),0)).astype(int)
    xx=x-ux;yy=y-uy;covered=(xx>=0)&(xx<GRID['nx'])&(yy>=0)&(yy<GRID['ny'])
    j=np.clip(yy,0,GRID['ny']-1)*GRID['nx']+np.clip(xx,0,GRID['nx']-1)
    return (valid&covered&(level>=2)&(level<255)&(h-h[j]>=100)&np.isfinite(amount)&np.isfinite(amount[j])&(amount>=1.3*amount[j])&(amount-amount[j]>=15)).astype(np.uint8)

def daily_frost(fields,end):
    # Full local civil day, including DST. Missing hours never count as frost.
    zone=ZoneInfo('Europe/Berlin')
    day=dt.datetime.fromtimestamp(end-1,zone).date()
    a=int(dt.datetime.combine(day,dt.time.min,zone).timestamp())
    b=int(dt.datetime.combine(day+dt.timedelta(days=1),dt.time.min,zone).timestamp())
    result=np.ones(N,dtype=bool)
    for t in range(a,b+1,3600):
        value=field_value(fields,t,'temp2')
        result &= np.isfinite(value)&(value<0)
        if not result.any():break
    return result

def frost_block(fields,end):
    values=np.stack([field_value(fields,end-s,'temp2') for s in (7200,3600,0)])
    complete=np.isfinite(values).all(axis=0)
    lev=frost_level(values)
    peak=np.max(np.where(lev==255,0,lev),axis=0)
    wet=(lev>0)&(lev<255)
    hit=lev==peak[None,:]
    contiguous=~(hit[0]&~hit[1]&hit[2])
    precise=complete&contiguous&(peak>0)
    return (np.where(precise,hit.argmax(axis=0),0).astype(np.uint8),
            np.where(precise,3-hit[::-1].argmax(axis=0),3).astype(np.uint8),
            np.fmax.reduce(values))

def durationrain_windows(amounts, ends, step_hours, provenance=False, uncertain=None,clear_only=False):
    """Evaluate exact, complete 12/24/48/72-hour rolling amounts per model.

    Propagate the strongest supported window to the same wet episode only.
    A single known dry hourly gap bounded by wet hours is allowed; missing
    values and coarse three-hour dry blocks always split episodes. No
    threshold extrapolation below 12h or above 72h. Basis is a single
    qualifying window, not a sum of overlapping model cumulative values.
    """
    n=len(amounts);zero=np.zeros(N,np.uint8)
    wet=[np.isfinite(a)&(a>=.1) for a in amounts];segment=list(wet)
    if step_hours==1:
        for i in range(1,n-1):
            if ends[i]-ends[i-1]==3600 and ends[i+1]-ends[i]==3600:
                segment[i]=wet[i]|(np.isfinite(amounts[i])&wet[i-1]&wet[i+1])
    # A clear warning window may support its own continuous verified rain
    # phase, not adjacent ambiguous liquid upper bounds. The main risk
    # episode still uses the original segment and preserves those phases.
    if clear_only and uncertain is not None:segment=[ok&~uncertain[i] for i,ok in enumerate(segment)]
    peak=[zero.copy() for _ in amounts];basis=[np.full(N,np.nan,np.float32) for _ in amounts];hours=[zero.copy() for _ in amounts]
    qualifying_end=[np.full(N,-1,np.int16) for _ in amounts] if provenance else None
    ambiguity=[np.zeros(N,bool) for _ in amounts] if uncertain is not None else None
    for h in sorted(LONG_RAIN):
        width=h//step_hours
        if width>n:continue
        total=np.zeros(N,np.float32);count=np.zeros(N,np.int16);left=0;bad=np.zeros(N,np.int16)
        for i,a in enumerate(amounts):
            if i and ends[i]-ends[i-1]!=step_hours*3600:
                total[:]=0;count[:]=0;bad[:]=0;left=i
            ok=segment[i];total+=np.where(ok,a,0);count+=ok
            if uncertain is not None:bad+=ok&uncertain[i]
            if i-left>=width:
                j=i-width;total-=np.where(segment[j],amounts[j],0);count-=segment[j]
                if uncertain is not None:bad-=segment[j]&uncertain[j]
            if i-left+1<width:continue
            complete=(count==width)&((bad==0) if clear_only else True)
            lev=levels(total,LONG_RAIN[h]);hit=complete&(lev>0)&(lev<255)&((lev>peak[i])|((lev==peak[i])&((h<hours[i])|((h==hours[i])&(total>basis[i])))))
            peak[i][hit]=lev[hit];basis[i][hit]=total[hit];hours[i][hit]=h
            if provenance:qualifying_end[i][hit]=i
            if ambiguity is not None:ambiguity[i][hit]=bad[hit]>0
    # Bidirectional propagation, only across adjacent known wet/brief-gap
    # slots. Choose one internally consistent window (tie: shorter duration).
    for seq in (range(1,n),range(n-2,-1,-1)):
        direction=1 if seq.step>0 else -1
        for i in seq:
            j=i-direction
            if abs(ends[i]-ends[j])!=step_hours*3600:continue
            hit=segment[i]&segment[j]&(peak[j]>0)&((peak[j]>peak[i])|((peak[j]==peak[i])&((hours[j]<hours[i])|((hours[j]==hours[i])&(basis[j]>basis[i])))))
            peak[i][hit]=peak[j][hit];basis[i][hit]=basis[j][hit];hours[i][hit]=hours[j][hit]
            if provenance:qualifying_end[i][hit]=qualifying_end[j][hit]
            if ambiguity is not None:ambiguity[i][hit]=ambiguity[j][hit]
    rows=[(np.where(np.isfinite(a),l,255).astype(np.uint8),b,h) for a,l,b,h in zip(amounts,peak,basis,hours)]
    if not provenance:return rows
    # Offsets are signed hours from the current slot END. Never combine
    # amounts from different models or extend a confirmed warning artificially.
    first=np.full(N,-1,np.int16);prefix=np.zeros(N,np.float32);starts=[];prefixes=[]
    for i,a in enumerate(amounts):
        linked=segment[i]&segment[i-1] if i and ends[i]-ends[i-1]==step_hours*3600 else False
        first=np.where(segment[i],np.where(linked,first,i),-1).astype(np.int16)
        prefix=np.where(segment[i],np.where(linked,prefix,0)+np.where(segment[i],a,0),0)
        starts.append(first);prefixes.append(prefix)
    last=np.full(N,-1,np.int16);suffix=np.zeros(N,np.float32)
    for i in range(n-1,-1,-1):
        a=amounts[i];linked=segment[i]&segment[i+1] if i+1<n and ends[i+1]-ends[i]==step_hours*3600 else False
        last=np.where(segment[i],np.where(linked,last,i),-1).astype(np.int16)
        suffix=np.where(segment[i],np.where(linked,suffix,0)+np.where(segment[i],a,0),0)
        known=qualifying_end[i]>=0
        # The segment index differences correspond to real hours because
        # both passes reset on every timestamp gap.
        rows[i]+=tuple(np.where(known,v,np.nan).astype(dtype) for v,dtype in zip(((qualifying_end[i]-i)*step_hours,(starts[i]-i-1)*step_hours,(last-i)*step_hours,prefixes[i]+suffix-a),(np.float16,np.float16,np.float16,np.float32)))
    if ambiguity is not None:rows=[row+(a,) for row,a in zip(rows,ambiguity)]
    return rows

def prepare_events(model,ends):
    f=model['fields'];snow=[block_snow(f,e) for e in ends]
    short_components=[short_rain_components(f,e) for e in ends];short_rain=[c[0] for c in short_components]
    rain=[duration_rain_amount(f,e,short_rain[i]) for i,e in enumerate(ends)]
    zero=np.zeros(N,np.uint8);three=np.full(N,3,np.uint8)
    snow_events=event_totals(snow,ends);rain_events=event_totals([(a,three,zero,three) for a in rain],ends)
    uncertainty=[c[5] for c in short_components]
    long_windows=durationrain_windows(rain,ends,3,provenance=True,uncertain=uncertainty)
    clear_long=durationrain_windows(rain,ends,3,provenance=True,uncertain=uncertainty,clear_only=True) if any(row[7].any() for row in long_windows) else long_windows
    result=[]
    for i,e in enumerate(ends):
        a,d,start,finish=snow[i];sa,sh=snow_events[i];ra,rh=rain_events[i]
        orog=field_value(f,e,'orog')
        base=snow_reference(a,d,orog);total=snow_reference(sa,sh,orog)
        snow_level=np.maximum(np.where(base==255,0,base),np.where(total==255,0,total))
        use_total=(total<255)&((base==255)|(total>base))
        snow_basis=np.where(use_total,sa,a);snow_hours=np.where(use_total,sh,d)
        short=reference_level(short_rain[i],3,SHORT_RAIN)
        # Match the exact existing one-hour peak used in analyze(), not a
        # different window. A coarse liquid classification alone does not
        # establish the phase in each native hour.
        _,one,one_offset,one_uncertain,coarse_uncertain,coarse_ambiguous,clear_one,clear_one_offset=short_components[i]
        one_level=reference_level(one,1,SHORT_RAIN)
        hit=(one_level<255)&((short==255)|(one_level>short))&(one_level>0)
        basis_amount=np.where(hit,one,short_rain[i]);short_hours=np.where(hit,1,3)
        short_end=np.where(hit,one_offset,0)
        phase_uncertain=np.where(hit,one_uncertain,coarse_uncertain);basis_ambiguous=(hit&one_uncertain)|(~hit&coarse_ambiguous)
        basis_level=np.where(hit,one_level,short)
        for j in (i-1,i):
            if j>=0 and j+1<len(ends) and ends[j+1]-ends[j]==10800:
                b,c=snow[j],snow[j+1]
                peak=snow_reference(b[0]+c[0],b[1]+c[1],orog)
                pair=(b[0]>=.1)&(c[0]>=.1)&(b[3]==3)&(c[2]==0)&(peak<255)
                stronger=pair&(peak>snow_level)
                snow_basis=np.where(stronger,b[0]+c[0],snow_basis);snow_hours=np.where(stronger,b[1]+c[1],snow_hours)
                snow_level=np.maximum(snow_level,np.where(pair,peak,0))
                six=reference_level(short_rain[j]+short_rain[j+1],6,SHORT_RAIN)
                pair_rain=(short_rain[i]>=.1)&(short_rain[j]>=.1)&(short_rain[j+1]>=.1)&(six<255)
                stronger=pair_rain&(six>basis_level)
                basis_amount=np.where(stronger,short_rain[j]+short_rain[j+1],basis_amount);short_hours=np.where(stronger,6,short_hours)
                short_end=np.where(stronger,(ends[j+1]-e)//3600,short_end);phase_uncertain=np.where(stronger,short_components[j][4]|short_components[j+1][4],phase_uncertain)
                basis_level=np.where(stronger,six,basis_level);basis_ambiguous=np.where(stronger,short_components[j][5]|short_components[j+1][5],basis_ambiguous)
                short=np.where(pair_rain,np.maximum(np.where(short==255,0,short),six),short)
        main_short=(basis_amount,short_hours.astype(np.uint8),short_end.astype(np.int8),phase_uncertain)
        if (basis_ambiguous&(basis_level>0)&(basis_level<255)).any():
            # Only materialize another candidate when the winning positive
            # basis actually needs independent clear-window verification.
            clear_level=np.where(coarse_ambiguous,0,reference_level(short_rain[i],3,SHORT_RAIN)).astype(np.uint8)
            clear_one_level=reference_level(clear_one,1,SHORT_RAIN)
            clear_hit=(clear_one_level>0)&(clear_one_level<255)&((clear_level==255)|(clear_one_level>clear_level))
            clear_level=np.where(clear_hit,clear_one_level,clear_level).astype(np.uint8)
            clear_amount=np.where(clear_hit,clear_one,np.where(coarse_ambiguous,np.nan,short_rain[i]))
            clear_hours=np.where(clear_hit,1,3);clear_end=np.where(clear_hit,clear_one_offset,0);clear_uncertain=np.where(clear_hit,False,coarse_uncertain)
            for j in (i-1,i):
                if j>=0 and j+1<len(ends) and ends[j+1]-ends[j]==10800:
                    six=reference_level(short_rain[j]+short_rain[j+1],6,SHORT_RAIN)
                    pair_rain=(short_rain[i]>=.1)&(short_rain[j]>=.1)&(short_rain[j+1]>=.1)&(six<255)
                    clear_pair=pair_rain&~(short_components[j][5]|short_components[j+1][5])&((clear_level==255)|(six>clear_level))
                    clear_amount=np.where(clear_pair,short_rain[j]+short_rain[j+1],clear_amount);clear_hours=np.where(clear_pair,6,clear_hours)
                    clear_end=np.where(clear_pair,(ends[j+1]-e)//3600,clear_end);clear_uncertain=np.where(clear_pair,short_components[j][4]|short_components[j+1][4],clear_uncertain)
                    clear_level=np.where(clear_pair,six,clear_level).astype(np.uint8)
            clear_short=(clear_amount,clear_hours.astype(np.uint8),clear_end.astype(np.int8),clear_uncertain)
        else:clear_level=basis_level;clear_short=main_short
        long,basis,basis_hours,basis_end,event_start,event_end,event_amount,long_ambiguous=long_windows[i]
        result.append(dict(snow=gfs_snow_risk_level(f,e,10800,np.where(np.isfinite(a)&(a>=.1),np.maximum(1,snow_level),np.where(np.isfinite(a),0,255)).astype(np.uint8)),snowAmount=a,snowDuration=d,snowBasis=snow_basis,snowBasisHours=snow_hours,snowBasisOrog=orog,snowStart=start,snowEnd=finish,durationrain=long,durationrainBasis=basis,durationrainBasisHours=basis_hours,durationrainBasisEnd=basis_end,durationrainEventStart=event_start,durationrainEventEnd=event_end,durationrainEventAmount=event_amount,durationrainAmbiguous=long_ambiguous,durationrainClearBasis=clear_long[i],rain=short,shortRainAmbiguous=basis_ambiguous,shortRainClearLevel=clear_level,shortRainClearBasis=clear_short,shortRainBasis=main_short,shortRainAmounts=(short_rain[i],one),durationrainAmount=rain[i],rainStau=stau_signal(f,e,ra,long)))
    return result

# Native hourly event analysis, independent from the 3-hour transport blocks.
# 254 is an explicit "no hourly refinement" sentinel, not a weather state.
SNOW_PROVENANCE=('snowBasis','snowBasisHours','snowBasisOrog','snowBasisSource')
SNOW_TIMING_PROVENANCE=('snowBasisEnd','snowEventStart','snowEventEnd')
RAIN_PROVENANCE=('durationrainBasisEnd','durationrainEventStart','durationrainEventEnd','durationrainEventAmount','durationrainSource')
DURATION_AMBIGUITY='durationrainAmbiguous'
SHORT_BASIS_FIELDS=('shortRainBasis','shortRainMeta')
def short_basis_level(amount,hours):
    out=np.full(N,255,np.uint8)
    for h in (1,3,6):
        valid=hours==h;out[valid]=reference_level(amount,h,SHORT_RAIN)[valid]
    return out

def short_basis_meta(source,hours,offset,uncertain):
    # Source index, class 1/3/6h, end offset -2..+5h, phase-support bit.
    cls=np.where(hours==1,0,np.where(hours==3,1,2))
    return source*100+cls*20+(offset+3)*2+uncertain.astype(np.uint8)

HOURLY_KINDS=('frost','snow','rain','durationrain','wind','freezing','ice')
def hourly_liquid(fields,end):
    return liquid_amount(fields,end,3600)

def native_event_totals(amounts, with_bounds=False):
    # Forward/backward continuous wet run; a dry or missing hour breaks it.
    # A full source event is certified only when both adjacent hours are
    # actually finite and dry. A missing hour or forecast edge is not a
    # meteorological end. Basis timing itself remains exact for the known run.
    totals=[];lengths=[];start_closed=[];total=np.zeros(N,np.float32);length=np.zeros(N,np.uint16)
    closed=np.zeros(N,bool);prev=np.full(N,np.nan,np.float32)
    for a in amounts:
        wet=np.isfinite(a)&(a>=.1)
        if with_bounds:
            closed=np.where(wet,np.where(length>0,closed,np.isfinite(prev)&(prev>=0)&(prev<.1)),False)
            start_closed.append(closed)
            prev=a
        total=np.where(wet,total+a,0);length=np.where(wet,length+1,0).astype(np.uint16)
        totals.append(total);lengths.append(length)
    out=[None]*len(amounts);total=np.zeros(N,np.float32);length=np.zeros(N,np.uint16)
    closed=np.zeros(N,bool);nxt=np.full(N,np.nan,np.float32)
    for i in range(len(amounts)-1,-1,-1):
        a=amounts[i];wet=np.isfinite(a)&(a>=.1)
        if with_bounds:
            closed=np.where(wet,np.where(length>0,closed,np.isfinite(nxt)&(nxt>=0)&(nxt<.1)),False)
            nxt=a
        total=np.where(wet,total+a,0);length=np.where(wet,length+1,0).astype(np.uint16)
        out[i]=(np.where(wet,totals[i]+total-a,np.nan),np.where(wet,lengths[i]+length-1,0))
        if with_bounds:
            complete=wet&closed&start_closed[i]
            end=length.astype(np.int16)-1
            start=-lengths[i].astype(np.int16)
            out[i]+=tuple(np.where(mask,v,np.nan).astype(np.float16) for mask,v in ((wet,end),(complete,start),(complete,end)))
    return out

def hourly_precip_levels(amounts,orogs,snow=False,with_basis=False,provenance=False,with_snow_basis=False,with_short_basis=False,short_only=False,short_uncertain=None,clear_only=False,with_snow_timing=False):
    events=native_event_totals(amounts,with_bounds=snow and with_snow_basis and with_snow_timing)
    long_windows=durationrain_windows(amounts,[i*3600 for i in range(len(amounts))],1,provenance=provenance) if not snow and not short_only else []
    out=[];long=[];snow_basis=[];short_basis=[]
    for i,(a,h,event) in enumerate(zip(amounts,orogs,events)):
        total,duration=event[:2]
        wet=np.isfinite(a)&(a>=.1)
        if snow:
            level=snow_reference(total,duration,h)
            if with_snow_basis:snow_basis.append((total.copy(),duration.astype(np.float32),h.copy(),*event[2:]))
            out.append(np.where(wet,np.maximum(1,np.where(level==255,0,level)),np.where(np.isfinite(a),0,255)).astype(np.uint8))
        else:
            level=reference_level(a,1,SHORT_RAIN)
            if clear_only and short_uncertain is not None:level=np.where(short_uncertain[i]&(level<255),0,level).astype(np.uint8)
            out.append(level)
            if not short_only:long.append(long_windows[i][0])
            if with_short_basis:short_basis.append((a.copy(),np.ones(N,np.uint8),np.zeros(N,np.int8),short_uncertain[i] if short_uncertain is not None else np.zeros(N,bool)))
    # Local moving windows, not fixed clock blocks. Promote only the hours
    # inside the qualifying window, not an entire longer event.
    for width in ((3,6,12,24,48) if snow else (3,6)):
        if width>len(amounts):continue
        total=np.zeros(N,np.float32);known=np.zeros(N,np.int16);wet_count=np.zeros(N,np.int16);bad=np.zeros(N,np.int16)
        for i,a in enumerate(amounts):
            ok=np.isfinite(a);total+=np.where(ok,a,0);known+=ok;wet_count+=ok&(a>=.1)
            if short_uncertain is not None:bad+=ok&short_uncertain[i]
            if i>=width:
                old=amounts[i-width];okold=np.isfinite(old);total-=np.where(okold,old,0);known-=okold;wet_count-=okold&(old>=.1)
                if short_uncertain is not None:bad-=okold&short_uncertain[i]
            if i+1<width:continue
            complete=(known==width)&((wet_count==width) if snow else (wet_count>0))&((bad==0) if clear_only else True)
            if not complete.any():continue
            peak=snow_reference(total,width,orogs[i]) if snow else reference_level(total,width,SHORT_RAIN)
            for j in range(i-width+1,i+1):
                hit=complete&(amounts[j]>=.1)&(peak<255)&(out[j]<255)
                if snow and with_snow_basis:
                    stronger=hit&(peak>out[j]);old_a,old_h,old_o,*timing=snow_basis[j]
                    if timing:
                        old_end,event_start,event_end=timing
                        timing=(np.where(stronger,i-j,old_end).astype(np.float16),event_start,event_end)
                    snow_basis[j]=(np.where(stronger,total,old_a),np.where(stronger,width,old_h),np.where(stronger,orogs[i],old_o),*timing)
                if not snow and with_short_basis:
                    stronger=hit&(peak>out[j]);old_a,old_h,old_e,old_phase=short_basis[j]
                    short_basis[j]=(np.where(stronger,total,old_a),np.where(stronger,width,old_h),np.where(stronger,i-j,old_e),np.where(stronger,bad>0,old_phase))
                out[j]=np.where(hit,np.maximum(out[j],peak),out[j]).astype(np.uint8)
    return (out,long,long_windows,short_basis) if with_short_basis else (out,long,snow_basis) if with_snow_basis else (out,long,long_windows) if with_basis else (out,long)

def prepare_hourly(model,ends):
    if not ends:return {}
    f=model['fields'];times=list(range(ends[0]-7200,ends[-1]+1,3600))
    if not any((t,'temp2') in f and t%10800!=0 for t in times):return {}
    # Static model orography can be reused at native hours; never synthesize weather.
    terrain=field_value(f,ends[0],'orog')
    orogs=[terrain]*len(times)
    snow=[hourly_snow(f,t) for t in times];native=[native_rain_inputs(f,t) for t in times];short_rain=[v[0] for v in native];rain=[duration_rain_amount(f,t,short_rain[i],3600) for i,t in enumerate(times)]
    sl,_,sl_basis=hourly_precip_levels(snow,orogs,True,with_snow_basis=True,with_snow_timing=True)
    ambiguity=[v[1] for v in native]
    dl_basis=durationrain_windows(rain,times,1,provenance=True,uncertain=ambiguity);dl=[row[0] for row in dl_basis]
    rl,_,_,rl_basis=hourly_precip_levels(short_rain,orogs,with_short_basis=True,short_only=True,short_uncertain=ambiguity)
    clear_dl=durationrain_windows(rain,times,1,provenance=True,uncertain=ambiguity,clear_only=True) if any(row[7].any() for row in dl_basis) else dl_basis
    if any((row[3]&(lev>0)&(lev<255)).any() for row,lev in zip(rl_basis,rl)):
        clear_rl,_,_,clear_rl_basis=hourly_precip_levels(short_rain,orogs,with_short_basis=True,short_only=True,short_uncertain=ambiguity,clear_only=True)
    else:clear_rl=rl;clear_rl_basis=rl_basis
    result={};ice=ice_series(f,times,3600,model['model'])
    for i,t in enumerate(times):
        temp=field_value(f,t,'temp2');gust=field_value(f,t,'gust')
        wind=levels(gust,WIND_LOW);high=levels(gust,WIND_HIGH);wind[terrain>=800]=high[terrain>=800]
        causes=ice[t]
        frozen_amount=freezing_amount(f,t,3600)
        frozen_upper=freezing_upper(f,t,3600,frozen_amount) if (freezing_level(f,t,3600)==2).any() else None
        if frozen_upper is not None and not np.isfinite(frozen_upper).any():frozen_upper=None
        ice_evidence=ice_episode(f,t,3600) if ((causes&4)>0).any() else None
        result[t]={'frost':(frost_level(temp),temp),'snow':(gfs_snow_risk_level(f,t,3600,sl[i]),snow[i]),'snowBasis':sl_basis[i],'rain':(rl[i],short_rain[i]),'shortRainBasis':rl_basis[i],'shortRainClearLevel':clear_rl[i],'shortRainClearBasis':clear_rl_basis[i],'durationrainClearBasis':clear_dl[i],'durationrain':(dl[i],rain[i]),'wind':(wind,gust),
                   'freezing':(freezing_level(f,t,3600),frozen_amount),'freezingUpper':frozen_upper,'freezingEndpointOnly':ifs_endpoint_only(model['model'],f,t,3600),
                   'ice':(ice_level(f,t,3600,causes,episode=ice_evidence),causes.astype(np.float32)),
                   'iceEpisode':ice_evidence if ice_evidence is not None and (ice_evidence[0]>=3).any() else None,'iceDetails':ice_details(f,t,3600,causes) if (causes>0).any() else None,'freezingGround':field_value(f,t,'tground') if (freezing_level(f,t,3600)==2).any() else None,'durationrainBasis':dl_basis[i]}
    return result

def verified_rain_level(row,ev,kind):
    if kind=='rain':
        clear=ev.get('shortRainClearLevel')
        if clear is None:return np.where(ev.get('shortRainAmbiguous',np.zeros(N,bool)),0,row).astype(np.uint8)
    else:
        basis=ev.get('durationrainClearBasis')
        if basis is None:return np.where(ev.get('durationrainAmbiguous',np.zeros(N,bool)),0,row).astype(np.uint8)
        clear=basis[0]
    return np.where(row==255,255,np.where(clear==255,0,np.minimum(row,clear))).astype(np.uint8)

def rain_confirmed(code):
    return ((code>=11)&(code<=15))|((code>=31)&(code<=35))

def select_short_witness(ev,confirmed):
    main=ev.get('shortRainBasis')
    if main is None:return None
    clear=ev.get('shortRainClearBasis')
    if clear is None or not confirmed.any():return main
    if confirmed.all():return clear
    return tuple(np.where(confirmed,a,b) for a,b in zip(clear,main))

def select_duration_witness(ev,confirmed,main):
    clear=ev.get('durationrainClearBasis')
    if clear is None or not confirmed.any():return main
    if confirmed.all():return clear
    return tuple(np.where(confirmed,a,b) for a,b in zip(clear,main))

def hourly_block(models,hourly,end,codes,pack):
    # Only refine cells with three native, valid consecutive hourly values from
    # at least one independent model. Coarse-only cells retain the old window.
    result={}
    times=[end-7200,end-3600,end]
    hourly_by_model={id(m):h for m,h in zip(models,hourly)}
    snow_terrain={id(m):next((v for (_,k),v in m['fields'].items() if k=='orog'),np.full(N,np.nan,np.float32)) for m in models}
    for k in HOURLY_KINDS:
        usable=[]
        for m,h in zip(models,hourly):
            if not all(t in h for t in times):continue
            rows=[h[t][k] for t in times]
            complete=np.logical_and.reduce([a<255 for a,v in rows])
            if isinstance(m['fields'],GFSPhaseFields) and k in ('snow','ice','freezing','rain','durationrain'):
                # Partial phase evidence may support a risk, never an agreement.
                # Missing individual hours remain 255 in members, not zeros.
                complete=np.logical_or.reduce([a<255 for a,v in rows])
            if complete.any():usable.append((m,rows,complete))
        if not usable:continue
        refined=np.logical_or.reduce([ok for m,r,ok in usable])
        blocks=[];snow_extra=[];extras=[];ice_extra=[];short_extra=[]
        for j in range(3):
            members=[np.where(ok,rows[j][0],255).astype(np.uint8) for m,rows,ok in usable]
            chosen=combine(family_arrays([m for m,r,ok in usable],members),k)
            if k in ('snow','freezing'):
                vote_models=[m for m,r,ok in usable];vote_arrays=list(members)
                extra=[hourly_by_model[id(m)][times[j]].get('freezingEndpointOnly',np.zeros(N,bool)) for m,r,ok in usable] if k=='freezing' else None
                for m in models:
                    if isinstance(m['fields'],GFSPhaseFields) and not any(m is v for v in vote_models):
                        vote_models.append(m);vote_arrays.append(np.full(N,255,np.uint8))
                        if extra is not None:extra.append(np.zeros(N,bool))
                basis=[hourly_by_model[id(m)].get(times[j],{}).get('snowBasis') for m in vote_models] if k=='snow' else None
                verified=combine(gfs_family_verified(vote_models,vote_arrays,times[j],3600,k,extra,snow_basis=basis),k)
                chosen=retain_freezing_risk(chosen,verified)
            if k=='ice':
                vote_models=[m for m,r,ok in usable];votes=[np.where(ok,((rows[j][1].astype(np.uint8)&19)>0)|(((rows[j][1].astype(np.uint8)&4)>0)&~hourly_by_model[id(m)][times[j]].get('freezingEndpointOnly',np.zeros(N,bool))),255).astype(np.uint8) for m,rows,ok in usable]
                for m in models:
                    if isinstance(m['fields'],GFSPhaseFields) and not any(m is v for v in vote_models):vote_models.append(m);votes.append(np.full(N,255,np.uint8))
                direct=gfs_family_verified(vote_models,votes,times[j],3600,'ice')
                positive_direct=sum(a==1 for a in direct)
                agreed=(positive_direct>=2)&(positive_direct>sum(a!=255 for a in direct)/2)
                chosen[(chosen>=21)&(chosen<=25)&agreed]-=10
            # Regional hourly timing of a coarser agreed hazard is a forecast,
            # but a stronger single-model hourly signal stays a risk.
            parent=codes[k];positive=(chosen>0)&(chosen<=5)
            corroborated=positive&(parent>=11)&(parent<=15)&(chosen<=parent%10)
            # Icing phase and road surface can change rapidly; do not promote a single hourly model.
            if k in ('freezing','ice'):corroborated[:]=False
            else:
                # Do not refine a warning to a single model when a second valid family explicitly disagrees.
                corroborated&=sum(a!=255 for a in family_arrays([m for m,r,ok in usable],members))==1
                if k=='snow':corroborated&=~gfs_present_hourly(models,times[j])
            chosen[corroborated]+=30
            if k in ('rain','durationrain'):
                verified=[np.where(ok,verified_rain_level(rows[j][0],hourly_by_model[id(m)][times[j]],k),255).astype(np.uint8) for m,rows,ok in usable]
                clear=combine(family_arrays([m for m,r,ok in usable],verified),k)
                ordinary=(chosen>=11)&(chosen<=15);needs=ordinary&~((clear>=11)&(clear<=15)&(clear>=chosen))
                chosen[needs]=np.where((clear[needs]>=11)&(clear[needs]<=15),clear[needs],chosen[needs]%10)
                # A sole native family only times the coarser independently
                # corroborated warning if its actual native basis is clear.
                timed=(chosen>=31)&(chosen<=35)
                chosen[timed]=np.where((clear[timed]>0)&(clear[timed]<=5),30+np.minimum(clear[timed],chosen[timed]%10),chosen[timed]%10)
            # Don't erase a coarser warning when all hourly models disagree
            # with it completely. Preserve coarse interval, not invented timing.
            values=np.full(N,np.nan,np.float32);lo=np.full(N,np.inf,np.float32);hi=np.full(N,-np.inf,np.float32)
            extra=[np.full(N,np.nan,np.float32) for _ in (*SNOW_PROVENANCE,*SNOW_TIMING_PROVENANCE)] if k=='snow' else [];used={}
            rain_extra=[np.full(N,np.nan,np.float32) for _ in (*RAIN_PROVENANCE,DURATION_AMBIGUITY)] if k=='durationrain' else []
            surface=[np.full(N,np.nan,np.float32) for _ in range(5)] if k in ('ice','freezing') else [];selected=np.zeros(N,bool)
            sb=[np.full(N,np.nan,np.float32) for _ in SHORT_BASIS_FIELDS] if k=='rain' else []
            for m,rows,ok in sorted(usable,key=lambda u:u[0]['step']):
                a,v=rows[j];match=ok&(a>0)&(a<255)&np.isfinite(v)&(a>=chosen%10)
                if k in ('ice','freezing'):
                    family='DWD' if m['model'].startswith('ICON') else m['model'];taken=used.get(family,np.zeros(N,bool));contributor=ok&(a!=255)&~taken;used[family]=taken|(ok&(a!=255));eligible=contributor&(a>0)&(a<255)&(chosen%10>0)&(chosen<255)&(a>=chosen%10)
                    hit=eligible&~selected;selected|=hit
                    evidence=hourly_by_model[id(m)][times[j]]
                    if k=='ice':
                        details=evidence.get('iceDetails')
                        if details is not None:
                            for dest,src in zip(surface,details):dest[hit]=np.broadcast_to(src,(N,))[hit]
                    else:
                        details=evidence.get('freezingGround')
                        if details is not None:surface[0][hit]=details[hit]
                    phase_only=evidence.get('freezingEndpointOnly',np.zeros(N,bool))
                    surface[4][hit]=phase_only[hit] if k=='freezing' else (phase_only&((v.astype(np.uint8)&19)==0)&((v.astype(np.uint8)&4)>0))[hit]
                    upper=evidence.get('freezingUpper')
                    if upper is not None:
                        if k=='ice':surface[3][hit&((v.astype(np.uint8)&4)>0)]=upper[hit&((v.astype(np.uint8)&4)>0)]
                        else:surface[3][hit]=upper[hit]
                    episode_match=match.copy()
                    match&=hit
                if k=='wind':
                    family='DWD' if m['model'].startswith('ICON') else m['model'];taken=used.get(family,np.zeros(N,bool));contributor=ok&(a!=255)&~taken;used[family]=taken|(ok&(a!=255));match&=contributor&(chosen%10>0)&(chosen<255)
                if k=='rain':
                    family='DWD' if m['model'].startswith('ICON') else m['model'];taken=used.get(family,np.zeros(N,bool));contributor=ok&(a!=255)&~taken;used[family]=taken|(ok&(a!=255))
                    hev=hourly_by_model[id(m)][times[j]];short=select_short_witness(hev,rain_confirmed(chosen))
                    if short is not None:
                        amount,hours,offset,uncertain=short;lev=short_basis_level(amount,hours)
                        valid=match&contributor&(chosen%10>0)&(chosen<255)&(lev>=chosen%10)&(lev<255)&~np.isfinite(sb[0])
                        valid&=~rain_confirmed(chosen)|(verified_rain_level(a,hev,k)>=chosen%10)
                        sb[0][valid]=amount[valid];sb[1][valid]=short_basis_meta(next(i for i,mm in enumerate(models) if mm is m),hours,offset,uncertain)[valid]
                if k=='durationrain':
                    match&=(a==chosen%10)|rain_confirmed(chosen)
                    family='DWD' if m['model'].startswith('ICON') else m['model'];taken=used.get(family,np.zeros(N,bool));contributor=ok&(a!=255)&~taken;used[family]=taken|(ok&(a!=255))
                    hev=hourly_by_model[id(m)][times[j]];basis_row=select_duration_witness(hev,rain_confirmed(chosen),hev['durationrainBasis']);lev,amount,hours=basis_row[:3]
                    valid=match&contributor&(lev>=chosen%10)&(lev<255)&(chosen%10>0)&(chosen<255)&np.isfinite(amount)&(hours>=12)&~np.isfinite(lo)
                    lo=np.where(valid,amount,lo);hi=np.where(valid,hours,hi)
                    if len(basis_row)>=7:
                        for target,vv in zip(rain_extra,[*basis_row[3:7],next(i for i,mm in enumerate(models) if mm is m),basis_row[7] if len(basis_row)>7 else 0]):target[valid]=np.broadcast_to(vv,(N,))[valid]
                if k=='snow':
                    # Match the actual family_arrays contributor, not another same-family member.
                    family='DWD' if m['model'].startswith('ICON') else m['model']
                    taken=used.get(family,np.zeros(N,bool));contributor=ok&(a!=255)&~taken;used[family]=taken|(ok&(a!=255))
                    basis=hourly_by_model[id(m)][times[j]].get('snowBasis')
                    if basis is not None:
                        sa,sh,so,*timing=basis;lev=snow_reference(sa,sh,so)
                        qualified=match&contributor&(chosen%10>0)&(lev>=chosen%10)&(lev<255)&~np.isfinite(extra[0])
                        # Coordinates may exceed 3276 m; store metres at 1 m resolution.
                        for dest,src in zip(extra,(sa,sh,so/10,next(i for i,mm in enumerate(models) if mm is m),*timing)):dest[qualified]=np.broadcast_to(src,(N,))[qualified]
                    lo=np.where(match,np.minimum(lo,v),lo);hi=np.where(match,np.maximum(hi,v),hi)
                    match=match&local_snow_metric(v,1,snow_terrain[id(m)],chosen)
                values=np.where(match&~np.isfinite(values),v,values)
                if k=='ice':
                    episode=hourly_by_model[id(m)][times[j]].get('iceEpisode')
                    if episode is not None:
                        lev,amount,hours=episode
                        valid=episode_match&((v.astype(np.uint8)&4)>0)&(chosen%10>=3)&(lev>=chosen%10)&np.isfinite(amount)&np.isfinite(hours)&~np.isfinite(lo)
                        lo=np.where(valid,amount,lo);hi=np.where(valid,hours,hi)
            if k=='snow':
                lo=np.where(np.isfinite(values),lo,np.nan);hi=np.where(np.isfinite(values),hi,np.nan)
            blocks.append((chosen,values,lo,hi))
            if k=='snow':snow_extra.append(extra)
            if k=='durationrain':extras.append(rain_extra)
            if k in ('ice','freezing'):ice_extra.append(surface)
            if k=='rain':short_extra.append(sb)
        any_hit=np.logical_or.reduce([(a>0)&(a<255) for a,v,l,h in blocks])
        parent_hit=(codes[k]>0)&(codes[k]<255)
        if k not in ('freezing','ice'):refined &= ~(parent_hit&~any_hit)
        else:
            # Complete hourly data from independent families may invalidate an obsolete coarse warning.
            coverage=sum(a!=255 for a in family_arrays([m for m,r,ok in usable],[np.where(ok,0,255).astype(np.uint8) for m,r,ok in usable]))
            # A source-defined coarse GFS phase risk is not a confirmed
            # hour. If the finer products cannot place that risk in any
            # hour, preserve the original coarse *risk* (254 inheritance),
            # not a false all-clear or an invented hourly confirmation.
            parent_risk=((codes[k]>=1)&(codes[k]<=5))|((codes[k]>=21)&(codes[k]<=25));coarse_unplaced=np.zeros(N,bool)
            for m in models:
                f=m['fields']
                if not isinstance(f,GFSPhaseFields):continue
                if k=='freezing':coarse_unplaced|=gfs_phase_signal(f,end,10800,'freezing')
                else:
                    cause=ice_causes(f,end,10800);ground=field_value(f,end,'tground')
                    previous=(delta(f,end-10800,'rainTotal',10800)>0)&gfs_phase_signal(f,end-10800,10800,'rain')
                    coarse_unplaced|=(cause>0)|((ground<=0)&previous)
            refined &= ~((parent_hit&~any_hit)&((coverage<2)|(parent_risk&coarse_unplaced)))
        if not refined.any():continue
        def num(a):return pack(np.where(np.isfinite(a)&(np.abs(a)<3276),np.rint(a*10),-32768).astype('<i2'))
        metrics={'snow':('lo','hi'),'ice':('iceAmount','iceHours'),'durationrain':('durationrainBasis','durationrainBasisHours')}.get(k)
        result[k]=[dict(code=pack(np.where(refined,a,254).astype(np.uint8)),value=num(np.where(refined,v,np.nan)),**({metrics[0]:num(np.where(refined,l,np.nan)),metrics[1]:num(np.where(refined,h,np.nan))} if metrics else {})) for a,v,l,h in blocks]
        if k in ('ice','freezing'):
            for row,extra in zip(result[k],ice_extra):row.update({key:num(np.where(refined,x,np.nan)) for key,x in zip(('iceGround','icePrecip','icePrecipHours','freezingUpper','freezingEndpointOnly' if k=='freezing' else 'iceEndpointOnly'),extra) if (key not in ('freezingUpper','freezingEndpointOnly','iceEndpointOnly') or (refined&np.isfinite(x)&((x>0) if key.endswith('EndpointOnly') else True)).any())})
        if k=='snow':
            for row,extra in zip(result[k],snow_extra):row.update({key:num(np.where(refined,x,np.nan)) for key,x in zip((*SNOW_PROVENANCE,*SNOW_TIMING_PROVENANCE),extra) if key not in SNOW_TIMING_PROVENANCE or (refined&np.isfinite(x)).any()})
        if k=='rain':
            for row,extra in zip(result[k],short_extra):row.update({key:num(np.where(refined,x,np.nan)) for key,x in zip(SHORT_BASIS_FIELDS,extra)})
        if k=='durationrain':
            for row,extra in zip(result[k],extras):
                row.update({name:num(np.where(refined,v,np.nan)) for name,v in zip((*RAIN_PROVENANCE,DURATION_AMBIGUITY),extra)})
    return result

def load_hail(now,ends):
    root=ROOT+'icon-d2-ruc/'
    meta=read(root+'index.json');run=timestamp(meta['run']);g=meta['grid']
    if meta.get('product')!='hail' or meta.get('model')!='ICON-D2-RUC' or not 0<=now-run<=21600:raise ValueError('stale hail run')
    idx,valid=grid_indices(g)
    hours={int((e-s-run)/3600) for e in ends for s in (0,3600,7200) if (e-s-run)%3600==0 and int((e-s-run)/3600) in meta['hours']}
    def one(h):
        try:
            p=read(root+f'{h}-hail.json.gz?v='+meta['generated'])
            if (p['run'],p['generated'],p['hour'],p['field'])!=(meta['run'],meta['generated'],h,'hail'):raise ValueError('hail run changed')
            raw=np.frombuffer(base64.b64decode(p['values'],validate=True),dtype='<i2')
            if len(raw)!=g['nx']*g['ny']:raise ValueError('hail grid')
            a=raw[idx].astype(np.float32);a[(a==g['missing'])|~valid]=np.nan
            return run+h*3600,a*meta['scales']['hail']
        except Exception as e:print('hail',h,str(e)[:100]);return run+h*3600,np.full(N,np.nan,np.float32)
    with ThreadPoolExecutor(max_workers=5) as pool:fields=dict(pool.map(one,sorted(hours)))
    return {e:np.fmax.reduce([fields.get(e-s,np.full(N,np.nan,np.float32)) for s in (0,3600,7200)]) for e in ends}

def hail_level(size):
    return np.where(np.isfinite(size),np.where(size>8,5,np.where(size>=5,4,np.where(size>=3,3,np.where(size>=2,2,np.where(size>0,1,0))))),255).astype(np.uint8)

def timestamp(s):return int(dt.datetime.fromisoformat(s.replace('Z','+00:00')).timestamp())
# The outer model executor and inner field/shard executors used to permit
# up to 3 * 10 simultaneous GitHub HTTP reads. Share one process-wide
# network budget instead: it covers manifests, shards, legacy packets and
# hail without changing model eligibility, request count or source data.
# Retrying/cooling down occurs AFTER releasing the permit.
WARNING_HTTP_LANES=4
_warning_http_slots=threading.BoundedSemaphore(WARNING_HTTP_LANES)
_warning_http_lock=threading.Lock()
_warning_http_stats={'requests':0,'inFlight':0,'maxInFlight':0,'waitSeconds':0.0}
def warning_http_stats():
    with _warning_http_lock:return dict(_warning_http_stats,limit=WARNING_HTTP_LANES)

def read_bytes(url):
    req=urllib.request.Request(url,headers={'User-Agent':'WetterApp/1.0'})
    start=time.monotonic()
    with _warning_http_slots:
        with _warning_http_lock:
            _warning_http_stats['waitSeconds']+=time.monotonic()-start
            _warning_http_stats['requests']+=1
            _warning_http_stats['inFlight']+=1
            _warning_http_stats['maxInFlight']=max(_warning_http_stats['maxInFlight'],_warning_http_stats['inFlight'])
        try:
            with urllib.request.urlopen(req,timeout=30) as r:return r.read()
        finally:
            with _warning_http_lock:_warning_http_stats['inFlight']-=1

# Independent documented GitHub Contents route for small public source
# metadata only. Never invoke it to circumvent a 429/403 or Retry-After.
_metadata_api_lock=threading.Lock()
_metadata_api_remaining=8
_metadata_api_stopped=False

def alternate_metadata_url(raw):
    p=urllib.parse.urlsplit(raw)
    prefix='/colinheinz07-spec/Wetter-App/'
    if p.scheme!='https' or p.netloc!='raw.githubusercontent.com' or not p.path.startswith(prefix):return None
    parts=p.path[len(prefix):].split('/',1)
    if len(parts)!=2:return None
    branch,path=parts
    if not re.fullmatch(r'generated-native-[a-z0-9-]+',branch) or path not in ('index.json','warning-bundle/index.json'):return None
    return 'https://api.github.com/repos/colinheinz07-spec/Wetter-App/contents/'+path+'?ref='+urllib.parse.quote(branch,safe=''),path

def alternate_metadata_from_api(raw):
    global _metadata_api_remaining,_metadata_api_stopped
    target=alternate_metadata_url(raw)
    if target is None:raise ValueError('not an eligible metadata path')
    url,path=target
    with _metadata_api_lock:
        if _metadata_api_stopped or _metadata_api_remaining<=0:raise ValueError('metadata API budget exhausted')
        _metadata_api_remaining-=1
    try:
        req=urllib.request.Request(url,headers={'Accept':'application/vnd.github+json','User-Agent':'WetterNah/1.0'})
        # Same global HTTP lane budget as the primary source; bounded body.
        with _warning_http_slots:
            with _warning_http_lock:
                _warning_http_stats['requests']+=1;_warning_http_stats['inFlight']+=1
                _warning_http_stats['maxInFlight']=max(_warning_http_stats['maxInFlight'],_warning_http_stats['inFlight'])
            try:
                with urllib.request.urlopen(req,timeout=12) as res:
                    remaining=res.headers.get('X-RateLimit-Remaining')
                    if remaining is not None and int(remaining)<=2:
                        with _metadata_api_lock:_metadata_api_stopped=True
                    raw_doc=res.read(1024*1024+1)
            finally:
                with _warning_http_lock:_warning_http_stats['inFlight']-=1
        if len(raw_doc)>1024*1024:raise ValueError('metadata response too large')
        doc=json.loads(raw_doc)
        if doc.get('path')!=path or doc.get('encoding')!='base64' or doc.get('type')!='file':raise ValueError('wrong API source path')
        b=base64.b64decode(''.join(doc['content'].split()),validate=True)
        if not 0<len(b)<=512*1024 or len(b)!=doc.get('size') or hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()!=doc.get('sha'):raise ValueError('wrong API blob identity')
        print('warning-transport-metadata-api',json.dumps({'path':path,'blob':doc['sha'],'bytes':len(b)}),flush=True)
        return b
    except urllib.error.HTTPError as error:
        if error.code in (403,429) or error.headers and error.headers.get('Retry-After'):
            with _metadata_api_lock:_metadata_api_stopped=True
        raise

def read_bulk_bytes(url):
    # Retry a single bounded request, never hammer the service with one
    # request per missing shard member. Respect a longer Retry-After by
    # letting this cycle finish with remaining models.
    from warning_bundle import backend_max_conn,warning_retry_delay,read_timeout
    initial_rate_limit=False
    try:
        try:return read_bytes(url)
        except urllib.error.HTTPError as error:
            initial_rate_limit=error.code in (403,429)
            delay=warning_retry_delay(error)
            if delay is None:raise
            if backend_max_conn(error):
                print('warning-transport-backoff',json.dumps({'stage':'metadata','backendMaxConn':1,'delaySeconds':delay},separators=(',',':')),flush=True)
            time.sleep(delay)
            return read_bytes(url)
    except Exception as error:
        # No additional call if rate-limited, rejected, invalid, or the source
        # requested a long wait. Only known infrastructure saturation/timeout.
        if (not initial_rate_limit and os.environ.get('WETTERNAH_WARNING_METADATA_API')=='1' and alternate_metadata_url(url) and
            (backend_max_conn(error) and warning_retry_delay(error) is not None or read_timeout(error))):
            return alternate_metadata_from_api(url)
        raise

def decode_packet(b):
    return json.loads(gzip.decompress(b) if b[:2]==b'\x1f\x8b' else b)

def read(url):return decode_packet(read_bytes(url))

# Mutable publication refs may return a coherent previous generation from
# raw GitHub's 300s cache, even after the producer has atomically published.
# Give only the small native index a shared five-minute cycle key. Shards
# and bundle metadata remain generation/hash bound; no extra HTTP calls.
def native_manifest_url(root,now,coherence_retry=False):
    url=root+'index.json'
    if coherence_retry:return url+'?coherence='+str(now)
    if os.environ.get('WETTERNAH_WARNING_BUNDLE')=='1':return url+'?warning-cycle='+str(now//300)
    return url

def grid_indices(g):
    x,y=np.meshgrid(GRID['west']+GRID['step']*np.arange(GRID['nx']),GRID['south']+GRID['step']*np.arange(GRID['ny']))
    ix=np.rint((x-g['west'])/g['step']).astype(int).ravel();iy=np.rint((y-g['south'])/g['step']).astype(int).ravel()
    valid=(ix>=0)&(ix<g['nx'])&(iy>=0)&(iy<g['ny'])
    return np.clip(iy,0,g['ny']-1)*g['nx']+np.clip(ix,0,g['nx']-1),valid

def model_handoff_log(model,state,**facts):
    print('warning-model-handoff',json.dumps(dict(model=model,state=state,**facts),separators=(',',':')),flush=True)

def ifs_short_hours(hours):
    return isinstance(hours,list) and 31<=len(hours)<=49 and hours==list(range(0,3*len(hours),3))

def valid_ifs_short_manifest(m,branch,now,max_age):
    try:
        cycle=dt.datetime.fromisoformat(m['run'].replace('Z','+00:00'));generated=dt.datetime.fromisoformat(m['generated'].replace('Z','+00:00'))
        if cycle.utcoffset()!=dt.timedelta(0) or generated.utcoffset()!=dt.timedelta(0) or cycle.microsecond:return False
        run=int(cycle.timestamp());built=generated.timestamp()
        step=.25 if branch=='ifs-short-fallback-de' else .1
        return (m['schema']==2 and m['model']=='IFS' and abs(m['grid']['step']-step)<1e-8
                and 0<=now-run<=max_age*3600 and run<=built<=now+300 and cycle.hour in (6,18) and cycle.minute==0 and cycle.second==0
                and ifs_short_hours(m['hours']) and (branch!='ifs-short-fallback-de' or
                    m.get('sourceProduct')==branch and m.get('sourceResolutionDegrees')==.25))
    except (KeyError,ValueError,TypeError,OverflowError):return False

# GFS phase fields need the original validity-time and interval semantics.
# Only a validated generation-specific marker may activate this path. The
# previous source version stays byte compatible until its successor is ready.
GFS_SUPPORT_FIELDS={'gfsInstantPtype':1,'gfsIntervalFlags':1,'gfsFrozenPercent':.1,'gfsPrecipRate':.1}
class GFSPhaseFields(dict):
    def __init__(self,fields,run,windows,phase_basis='v2-timed'):
        super().__init__(fields);self.run=run;self.phase_windows=dict(windows);self.has_legacy=any(k[1]=='gfsLegacyPtype' for k in fields);self.phase_basis=phase_basis


def gfs_support_fields(m,h):
    q=m.get('gfsPhaseSupport')
    if m.get('model')!='GFS' or m.get('ptypeBasis')!='gfs-category-legacy-unbound-v0' or not isinstance(q,dict) or q.get('schema')!=2 or q.get('product')!='gfs-phase-support-v2' or q.get('legacyPhaseField')!='ptype' or q.get('instantPtypeField')!='gfsInstantPtype' or q.get('run')!=m.get('run') or q.get('generated')!=m.get('generated'):return set()
    fs=q.get('instantFields');win=q.get('intervalFlags');keys=m.get('frames',{}).get(str(h),());scales=m.get('scales',{})
    if not isinstance(fs,list) or not isinstance(win,dict) or not all(k in ('gfsInstantPtype','gfsFrozenPercent','gfsPrecipRate') for k in fs):return set()
    out={k for k in fs if k in keys and scales.get(k)==GFS_SUPPORT_FIELDS[k]}
    pair=win.get(str(h))
    if isinstance(pair,list) and len(pair)==2 and type(pair[0]) is int and type(pair[1]) is int and 0<=pair[0]<h and pair[1]==h and 'gfsIntervalFlags' in keys and scales.get('gfsIntervalFlags')==1:out.add('gfsIntervalFlags')
    return out


def gfs_phase_fields_for_source(m,fields,run,hours):
    """Rolling fallback cannot reinterpret the old untimed categorical mean
    as a wet instant or snowfall amount. Preserve independent fields and
    expose missing phase evidence, not dry weather or a confirmed warning.
    """
    q=m.get('gfsPhaseSupport');valid=(m.get('model')=='GFS' and m.get('ptypeBasis')=='gfs-category-legacy-unbound-v0' and isinstance(q,dict) and q.get('schema')==2 and q.get('product')=='gfs-phase-support-v2' and q.get('legacyPhaseField')=='ptype' and q.get('instantPtypeField')=='gfsInstantPtype' and q.get('run')==m.get('run') and q.get('generated')==m.get('generated') and isinstance(q.get('instantFields'),list) and all(k in ('gfsInstantPtype','gfsFrozenPercent','gfsPrecipRate') for k in q['instantFields']) and isinstance(q.get('intervalFlags'),dict))
    phase_fields={'ptype',*GFS_SUPPORT_FIELDS}
    if not valid:
        model_handoff_log('GFS','legacy_phase_basis_unavailable',run=run)
        checked={k:v for k,v in fields.items() if k[1] not in phase_fields}
        # Old categorical wire values can indicate possible occurrences only.
        # Retain this explicitly separate, never as the internal instant ptype.
        # This protects prior risks across an unexpected source rollback.
        checked.update({(t,'gfsLegacyPtype'):v for (t,k),v in fields.items() if k=='ptype'})
        return GFSPhaseFields(checked,run,{},phase_basis='legacy-risk-only')
    permitted={run+h*3600:gfs_support_fields(m,h) for h in hours}
    checked={k:v for k,v in fields.items() if k[1]!='ptype' and (k[1] not in GFS_SUPPORT_FIELDS or k[1] in permitted.get(k[0],set()))}
    # Only the new exact, separately named field may become the internal
    # validity-time category. The wire legacy field is never a fallback.
    for (t,k),value in tuple(checked.items()):
        if k=='gfsInstantPtype':checked[(t,'ptype')]=value
    windows={run+h*3600:run+q['intervalFlags'][str(h)][0]*3600 for h in hours if 'gfsIntervalFlags' in permitted[run+h*3600] and (run+h*3600,'gfsIntervalFlags') in checked}
    return GFSPhaseFields(checked,run,windows)


def gfs_legacy_risk_signal(fields,end,seconds,kind):
    """Unbound category supports only an uncertain occurrence, no exact
    phase mass or vote. Examine the native outputs in the window, not a
    stale category at its preceding boundary. Never used with valid v2.
    """
    if not isinstance(fields,GFSPhaseFields) or not fields.has_legacy:return np.zeros(N,bool)
    codes={'snow':(5,6,7),'freezing':(3,12),'rain':(1,7)}[kind]
    result=np.zeros(N,bool)
    for t in range(end-seconds+3600,end+1,3600):
        value=fields.get((t,'gfsLegacyPtype'))
        if value is not None:result|=np.isin(value,codes)
    return result


def gfs_phase_signal(fields,end,seconds,kind,overlap_risk=False):
    """Time-bound phase evidence, not a phase mass or a warning decision.
    A shorter exact interval or an instantaneous endpoint can support risk.
    Never assign a multi-hour average flag as a specific-hour phase. An
    overlapping source window may support a possible risk in a wet hour,
    never an exact phase, amount, or an extra confirming family.
    """
    if not isinstance(fields,GFSPhaseFields):return np.zeros(N,bool)
    start=end-seconds;bit={'snow':8,'freezing':2,'rain':1}[kind]
    codes={'snow':(5,6,7),'freezing':(3,12),'rain':(1,7)}[kind];possible=np.zeros(N,bool)
    for t in range(start,end+1,3600):
        value=fields.get((t,'ptype'))
        if value is not None:possible|=np.isin(value,codes)
    wet=delta(fields,end,'rainTotal',seconds)>0 if overlap_risk else np.zeros(N,bool)
    for finish,begin in fields.phase_windows.items():
        inside=begin>=start and finish<=end and finish>begin
        overlap=begin<end and finish>start and (overlap_risk or seconds>=10800)
        if not (inside or overlap):continue
        raw=fields.get((finish,'gfsIntervalFlags'))
        if raw is None:continue
        valid=np.isfinite(raw)&(raw>=0)&(raw<=15)&(raw==np.floor(raw))
        signal=valid&((np.where(valid,raw,0).astype(np.uint8)&bit)>0)
        possible|=signal if inside or seconds>=10800 else signal&wet
    # A legacy source rollback is uncertainty, not dry weather. It can
    # retain potential risks but gfs_phase_occurrence never uses this field.
    return possible|gfs_legacy_risk_signal(fields,end,seconds,kind)


def gfs_missing_snow_mass(fields,end,seconds):
    if not isinstance(fields,GFSPhaseFields):return np.zeros(N,bool)
    direct=delta(fields,end,'snowWaterTotal',seconds)
    parts=delta(fields,end,'snowGspTotal',seconds)+delta(fields,end,'snowConTotal',seconds)
    return ~np.isfinite(direct)&~np.isfinite(parts)


def gfs_snow_risk_level(fields,end,seconds,baseline):
    if not isinstance(fields,GFSPhaseFields):return baseline
    raw=delta(fields,end,'rainTotal',seconds)
    # A model's momentary snowfall and positive native precipitation rate
    # can support a risk even when the rounded interval total is zero. It
    # cannot prove a positive accumulated amount or a continuous event.
    trace=gfs_legacy_risk_signal(fields,end,seconds,'snow')
    for t in range(end-seconds,end+1,3600):
        trace|=np.isin(field_value(fields,t,'ptype'),(5,6,7))&(field_value(fields,t,'gfsPrecipRate')>0)
    risk=gfs_missing_snow_mass(fields,end,seconds)&gfs_phase_signal(fields,end,seconds,'snow',overlap_risk=True)&(~np.isfinite(raw)|(raw>0)|trace)
    # The all-water amount at the established ratio is only a possible
    # severity upper estimate; never expose it as an actual snowfall amount.
    a=field_value(fields,end-seconds,'temp2');b=field_value(fields,end,'temp2');mean=np.where(np.isfinite(a)&np.isfinite(b),(a+b)/2,np.where(np.isfinite(b),b,a))
    upper=np.where(np.isfinite(raw),raw*np.clip(7-mean*1.2,4,16)/10,np.nan)
    lev=snow_reference(upper,seconds/3600,field_value(fields,end,'orog'))
    upper_risk=np.maximum(1,np.where(lev==255,0,lev))
    return np.where(risk,np.maximum(np.where(baseline==255,0,baseline),upper_risk),baseline).astype(np.uint8)


def gfs_phase_only_mask(fields,end,seconds,kind):
    if not isinstance(fields,GFSPhaseFields):return np.zeros(N,bool)
    if kind=='snow':return gfs_missing_snow_mass(fields,end,seconds)
    if kind=='freezing':return np.ones(N,bool)
    if kind=='ice':return np.ones(N,bool)
    return np.zeros(N,bool)

def load_model(name,branch,max_age,now,ends,require_complete=False,_coherence_retry=False,_native_bytes=None):
    root=ROOT+branch+'/'
    bundle_enabled=os.environ.get('WETTERNAH_WARNING_BUNDLE')=='1'
    native_bytes=None;bundle=None
    try:
        if bundle_enabled:
            native_bytes=_native_bytes if _native_bytes is not None and not _coherence_retry else read_bulk_bytes(native_manifest_url(root,now,_coherence_retry));m=decode_packet(native_bytes)
        else:m=read(root+'index.json')
    except Exception:
        model_handoff_log(name,'manifest_unreadable')
        raise
    try:
        run=timestamp(m['run']);g=m['grid']
        valid_manifest=m['schema']==2 and m['model']==name and run<=now
    except Exception:
        model_handoff_log(name,'manifest_invalid')
        raise
    if not valid_manifest or now-run>max_age*3600:
        model_handoff_log(name,'model_stale' if valid_manifest else 'manifest_invalid',run=run,ageSeconds=now-run,limitSeconds=max_age*3600)
        raise ValueError('stale or invalid run')
    # A fallback is a different original-resolution product, never a renamed native raster.
    if branch=='ifs-fallback-de' and (name!='IFS' or m.get('sourceProduct')!=branch or m.get('sourceResolutionDegrees')!=.25 or abs(g['step']-.25)>1e-8 or m['hours']!=list(range(0,145,3))+list(range(150,361,6))):
        raise ValueError('invalid IFS 0.25 degree fallback provenance/horizon')
    if branch=='ifs-short-fallback-de' and not valid_ifs_short_manifest(m,branch,now,max_age):
        raise ValueError('invalid IFS short 0.25 degree fallback provenance/horizon')
    idx,valid=grid_indices(g); targets=set(ends)|{e-shift for e in ends for shift in (10800,21600,32400,43200)}
    hourly_rain={e-shift for e in ends if e<=now+48*3600 for shift in (3600,7200)}
    hours={h for h in m['hours'] if run+h*3600 in targets|hourly_rain}
    def load(pair):
        h,k=pair
        try:
            packet=f'{h}-{k}.json.gz'
            p=decode_packet(bundle.packet(packet)) if bundle is not None and packet in bundle.needed else read(root+packet+'?v='+m['generated'])
            if (p['schema'],p['run'],p['generated'],p['hour'],p['field'])!=(2,m['run'],m['generated'],h,k):raise ValueError('changed run')
            a=np.frombuffer(base64.b64decode(p['values'],validate=True),dtype='<i2')
            if len(a)!=g['nx']*g['ny']:raise ValueError('wrong grid')
            arr=a[idx].astype(np.float32);arr[(arr==g['missing'])|~valid]=np.nan;arr*=m['scales'][k]
            return (run+h*3600,k),arr
        except Exception as e:
            print(name,h,k,str(e)[:100],flush=True);return (run+h*3600,k),None
    jobs=[(h,k) for h in hours for k in FIELDS if k in m['frames'][str(h)] and (run+h*3600 in ends or run+h*3600 in targets and k in ('rainTotal','convTotal','temp2','ww','ptype','tground','rh2','snowWaterTotal','snowGspTotal','snowConTotal') or run+h*3600 in hourly_rain and k in ('rainTotal','temp2','gust','ww','ptype','tground','rh2','snowWaterTotal','snowGspTotal','snowConTotal'))]
    # New GFS evidence is loaded only from its exact manifest/packet generation,
    # and only at the already selected leads. Unknown optional support cannot
    # invalidate or fake the legacy core product.
    optional_phase_jobs=[(h,k) for h in hours for k in sorted(gfs_support_fields(m,h))] if name=='GFS' else []
    # Model surface height is time-invariant and may only be published at
    # initialization (IFS short 0.25°). Keep it an optional static input:
    # never fail an otherwise complete native/fallback import for this field.
    dynamic_jobs=list(jobs)
    jobs.extend(optional_phase_jobs)
    static_job=next(((h,'orog') for h in m['hours'] if 'orog' in m['frames'][str(h)]),None)
    if static_job is not None and not any(k=='orog' for h,k in jobs):jobs.append(static_job)
    if bundle_enabled and jobs:
        from warning_bundle import WarningBundle
        try:
            bundle=WarningBundle(read_bulk_bytes,root,native_bytes,[f'{h}-{k}.json.gz' for h,k in dynamic_jobs],read_shard_bytes=read_bytes)
            # A missing optional phase packet must not cause a full model
            # failure or raw-file fanout after a successful bundle handoff.
            absent=set()
            for h,k in optional_phase_jobs:
                name_=f'{h}-{k}.json.gz'
                if name_ in bundle.files:bundle.needed.add(name_)
                else:absent.add((h,k))
            if absent:
                jobs=[j for j in jobs if j not in absent]
                model_handoff_log(name,'optional_gfs_phase_fields_missing',branch=branch,count=len(absent))
            # Optional static height is read from the exact shard when present;
            # otherwise at most one legacy field request, not a bulk fallback.
            if static_job is not None:
                packet=f'{static_job[0]}-orog.json.gz'
                if packet in bundle.files:bundle.needed.add(packet)
            model_handoff_log(name,'bulk_transport_ready',branch=branch,shards=len(bundle.groups))
        except urllib.error.HTTPError as error:
            # Only a genuinely absent optional bundle on the initial read may
            # use the legacy path. After seeing conflicting metadata, a 404
            # can be a moving branch; never start a full raw field fanout.
            if error.code!=404 or _coherence_retry:
                model_handoff_log(name,'bulk_transport_unavailable',branch=branch,error='HTTP'+str(error.code))
                raise
            model_handoff_log(name,'bulk_transport_legacy',branch=branch,error='HTTP404')
        except (ValueError,KeyError,TypeError,IndexError) as error:
            # A generated branch may have advanced between manifest reads.
            # Rebuild complete read plan before any field fetch, once only.
            if not _coherence_retry:
                model_handoff_log(name,'bulk_transport_reload',branch=branch,error=type(error).__name__)
                return load_model(name,branch,max_age,now,ends,require_complete=require_complete,_coherence_retry=True)
            model_handoff_log(name,'bulk_transport_inconsistent',branch=branch,error=type(error).__name__)
            raise
        except Exception as error:
            model_handoff_log(name,'bulk_transport_unavailable',branch=branch,error=type(error).__name__)
            raise
    with ThreadPoolExecutor(max_workers=10) as pool:fields={k:v for k,v in pool.map(load,jobs) if v is not None}
    if bundle is not None:
        retry=bundle.retry_failed()
        retry_jobs=[(h,k) for h,k in jobs if f'{h}-{k}.json.gz' in retry and (run+h*3600,k) not in fields]
        if retry_jobs:
            before=len(fields)
            with ThreadPoolExecutor(max_workers=2) as pool:fields.update({k:v for k,v in pool.map(load,retry_jobs) if v is not None})
            model_handoff_log(name,'bulk_transport_shard_retry',branch=branch,shards=len(bundle.retried),requestedFields=len(retry_jobs),recoveredFields=len(fields)-before)
    state=('no_eligible_fields' if not jobs else 'field_processing_failed' if not fields else
           'partial_field_processing' if len(fields)!=len(jobs) else 'loaded_manifest_fields')
    model_handoff_log(name,state,run=run,requestedFields=len(jobs),loadedFields=len(fields))
    if bundle is not None and os.environ.get('WETTERNAH_WARNING_SHARD_CACHE'):
        model_handoff_log(name,'bulk_cache_reads',branch=branch,cacheHits=bundle.cache_hits,networkShards=bundle.cache_misses)
    loaded_dynamic=sum((run+h*3600,k) in fields for h,k in dynamic_jobs)
    if not loaded_dynamic or require_complete and loaded_dynamic!=len(dynamic_jobs):
        raise ValueError('no valid fields or incomplete fallback download')
    if static_job is not None and not any(k=='orog' and np.isfinite(v).any() for (_,k),v in fields.items()):
        model_handoff_log(name,'static_orography_unavailable',branch=branch,run=run)

    if require_complete:
        near=[e for e in ends if e<=now+48*3600]
        if not near or not all(all((e,k) in fields for k in ('temp2','gust','rainTotal'))
                               and (e-10800,'rainTotal') in fields for e in near):
            raise ValueError('no complete fallback warning window')
        model_handoff_log(name,'fallback_validated',branch=branch,run=run,
                          requestedFields=len(jobs))

    if name=='GFS':fields=gfs_phase_fields_for_source(m,fields,run,hours)
    return dict(model=name,run=run,fields=fields,step=g['step'],sourceProduct=branch,cacheComplete=bundle is not None and len(fields)==len(jobs) and len(jobs)>0,**optional_d2_snow_provenance(name,branch,m,native_bytes))

def levels(v,limits):
    result=np.zeros(N,dtype=np.uint8)
    result[~np.isfinite(v)]=255
    for i,x in enumerate(limits,1):result[np.isfinite(v)&((v>x) if i==5 else (v>=x))]=i
    return result

def categorical(valid,signal,level=1):
    return np.where(valid,np.where(signal,level,0),255).astype(np.uint8)

def field_value(fields,t,k):
    v=fields.get((t,k))
    if v is not None:return v
    if k=='orog':
        # load_model validates every field against the very same run and grid.
        # Only the static terrain is reusable at arbitrary valid timestamps.
        for (_,key),value in fields.items():
            if key=='orog':return value
    return np.full(N,np.nan,dtype=np.float32)

def delta(fields,end,k,seconds=10800):
    a=field_value(fields,end-seconds,k);b=field_value(fields,end,k)
    return np.where((a>=0)&(b>=0)&(b-a>=-.05),np.maximum(0,b-a),np.nan)

def fresh_snow_cm(fields,end):
    # Actual snow water accumulation, not change in existing snow cover.
    water=delta(fields,end,'snowWaterTotal')
    components=delta(fields,end,'snowGspTotal')+delta(fields,end,'snowConTotal')
    water=np.where(np.isfinite(water),water,components)
    precip=delta(fields,end,'rainTotal')
    ww=field_value(fields,end,'ww');pt=field_value(fields,end,'ptype')
    mixed=np.isin(ww,[68,69,83,84])|np.isin(pt,[7,8])
    pure=(np.isin(ww,[70,71,72,73,74,75,77,85,86])|np.isin(pt,[5,6]))&~mixed
    fallback=np.where(precip==0,0,np.where(pure,precip,np.nan))
    if isinstance(fields,GFSPhaseFields):fallback=np.where((precip==0)&~gfs_phase_signal(fields,end,10800,'snow'),0,np.nan)
    water=np.where(np.isfinite(water),water,fallback)
    t0=field_value(fields,end-10800,'temp2');t1=field_value(fields,end,'temp2')
    t=np.where(np.isfinite(t0)&np.isfinite(t1),(t0+t1)/2,np.where(np.isfinite(t1),t1,t0))
    # Temperature-dependent fresh-snow ratio; same approximation as mobile forecast.
    return np.where(water==0,0,water*np.clip(7-t*1.2,4,16)/10)

def freezing_phase(fields,t):
    """Return mutually consistent freezing phase and conflicting phase evidence."""
    ww=field_value(fields,t,'ww');pt=field_value(fields,t,'ptype')
    explicit=np.isin(ww,[56,57,66,67])|np.isin(pt,[3,12])
    other=np.isin(ww,[51,53,55,61,63,65,68,69,70,71,72,73,74,75,77,80,81,82,83,84,85,86,95,96,99])|np.isin(pt,[1,5,6,7,8])
    return explicit&~other,explicit&other

def ifs_endpoint_only(model,fields,end,seconds=10800):
    """IFS ptype is instantaneous. A positive total in its preceding native
    interval supplies a possible amount basis, not a confirmed freezing amount.
    A zero/missing total does not exclude freezing drizzle at the instant and
    must remain a signal, but cannot independently establish an interval vote
    or persistent liquid wetness. Direct DWD observation logic is untouched.
    """
    if model!='IFS':return np.zeros(N,bool)
    freeze,conflict=freezing_phase(fields,end)
    pt=field_value(fields,end,'ptype');ww=field_value(fields,end,'ww')
    total=freezing_interval_total(fields,end,seconds)
    return freeze&np.isin(pt,[3,12])&~np.isin(ww,[56,57,66,67])&(~np.isfinite(total)|(total<=0))


def interval_supported_codes(models,arrays,unsupported):
    # Keep every family and its original denominator. An endpoint-only positive
    # stays a risk and is ineligible as an interval-confirming positive vote.
    return family_arrays(models,[np.where(mask&(a>0)&(a<255),0,a).astype(np.uint8)
                                 for a,mask in zip(arrays,unsupported)])


def gfs_phase_occurrence(fields,end,seconds,kind):
    """Independent *occurrence* support, never a phase-specific amount.

    Use a positive native accumulation with matching, wet instantaneous
    endpoints or an original categorical interval fully inside this window.
    An overlapping mean, zero total or a momentary signal alone cannot vote.
    The mean may indicate mixed phases: only the occurrence is supported.
    """
    if not isinstance(fields,GFSPhaseFields):return np.zeros(N,bool)
    start=end-seconds;bit={'snow':8,'freezing':2,'rain':1}[kind]
    codes={'snow':(5,6,7),'freezing':(3,12),'rain':(1,7)}[kind]
    yes=np.zeros(N,bool)
    for t in range(start+3600,end+1,3600):
        a=field_value(fields,t-3600,'ptype');b=field_value(fields,t,'ptype')
        both=np.isin(a,codes)&np.isin(b,codes)
        rate=(field_value(fields,t-3600,'gfsPrecipRate')>0)|(field_value(fields,t,'gfsPrecipRate')>0)
        yes|=both&rate&(delta(fields,t,'rainTotal',3600)>0)
    for finish,begin in fields.phase_windows.items():
        if not (start<=begin<finish<=end):continue
        raw=fields.get((finish,'gfsIntervalFlags'))
        if raw is None:continue
        valid=np.isfinite(raw)&(raw>=0)&(raw<=15)&(raw==np.floor(raw))
        # A category in a source-defined window bounds occurrence but says
        # nothing about the exact minute, duration or mass of that phase.
        yes|=valid&((np.where(valid,raw,0).astype(np.uint8)&bit)>0)&(delta(fields,finish,'rainTotal',finish-begin)>0)
    return yes


def gfs_family_verified(models,arrays,end,seconds,kind,additional=None,snow_basis=None):
    verified=[]
    # Snowfall occurrence alone cannot corroborate a quantitative severity.
    # For L1 only, require another independent model with positive snowfall
    # amount and a positive snow vote. L2+ still requires two amount votes.
    peer_snow=np.zeros(N,bool)
    if kind=='snow' and any(isinstance(m['fields'],GFSPhaseFields) for m in models):
        family_seen={}
        for i in sorted(range(len(models)),key=lambda i:models[i]['step']):
            m,a=models[i],arrays[i]
            if isinstance(m['fields'],GFSPhaseFields):continue
            family='DWD' if m['model'].startswith('ICON') else m['model'];seen=family_seen.get(family,np.zeros(N,bool));contributor=(a!=255)&~seen;family_seen[family]=seen|(a!=255)
            basis=snow_basis[i] if snow_basis is not None else None
            if basis is None:continue
            amount,hours,orog=basis[:3];lev=snow_reference(amount,hours,orog)
            peer_snow|=contributor&(a>0)&(a<255)&np.isfinite(amount)&(amount>0)&(lev>=1)&(lev<255)
    for i,(m,a) in enumerate(zip(models,arrays)):
        fields=m['fields'];mask=gfs_phase_only_mask(fields,end,seconds,kind)
        if additional is not None:mask=mask|additional[i]
        if isinstance(fields,GFSPhaseFields):
            known=np.isfinite(field_value(fields,end,'ptype'))
            if fields.has_legacy:known|=np.isfinite(field_value(fields,end,'gfsLegacyPtype'))
            valid=(a!=255)|known
            positive=(a>0)&(a<255)
            if kind=='snow':
                occurrence=gfs_phase_occurrence(fields,end,seconds,'snow')&peer_snow
                fallback=np.where(positive&occurrence,1,0)
            elif kind=='freezing':
                occurrence=gfs_phase_occurrence(fields,end,seconds,'freezing')
                fallback=np.where(positive&occurrence,np.minimum(a,2),0)
            elif kind=='ice':
                causes=ice_causes(fields,end,seconds)
                snow=gfs_phase_occurrence(fields,end,seconds,'snow');freezing=gfs_phase_occurrence(fields,end,seconds,'freezing');rain=gfs_phase_occurrence(fields,end,seconds,'rain')
                occurrence=(((causes&1)>0)&rain)|(((causes&2)>0)&snow)|(((causes&4)>0)&freezing)|(((causes&16)>0)&(snow|rain))
                fallback=np.where(positive&occurrence,1,0)
            else:fallback=np.zeros(N,np.uint8)
            verified.append(np.where(mask&valid,fallback,a).astype(np.uint8))
        else:verified.append(np.where(mask&(a!=255),0,a).astype(np.uint8))
    return family_arrays(models,verified)


def gfs_present_hourly(models,end):
    present=np.zeros(N,bool)
    for m in models:
        if isinstance(m['fields'],GFSPhaseFields):
            present|=np.isfinite(field_value(m['fields'],end,'ptype'))
            if m['fields'].has_legacy:present|=np.isfinite(field_value(m['fields'],end,'gfsLegacyPtype'))
    return present


def retain_freezing_risk(chosen,verified):
    # A full agreement still needs its previous independent valid-family rule.
    # Preserve the endpoint-level risk even if it cannot establish a full interval.
    qualified=(chosen>=11)&(chosen<=15)
    unsupported=qualified&~((verified>=11)&(verified<=15)&(verified>=chosen))
    return np.where(unsupported,np.where((verified>=11)&(verified<=15),verified,chosen%10),chosen).astype(np.uint8)

def freezing_level(fields,end,seconds=10800):
    freeze,conflict=freezing_phase(fields,end)
    ww=field_value(fields,end,'ww');pt=field_value(fields,end,'ptype')
    extra=gfs_phase_signal(fields,end,seconds,'freezing',overlap_risk=True)&~conflict
    return categorical(((np.isfinite(ww)|np.isfinite(pt))&~conflict)|extra,freeze|extra,2)

# Provisional own severity criteria: liquid-equivalent freezing precipitation,
# not ice thickness, and not an official DWD warning threshold.
ICE_EPISODES=((3,3,3.0),(4,4,8.0),(5,6,15.0))
def ice_episode(fields,end,seconds=10800):
    level=np.zeros(N,np.uint8);amount=np.full(N,np.nan,np.float32);duration=np.full(N,np.nan,np.float32)
    if seconds not in (3600,10800) or isinstance(fields,GFSPhaseFields):return level,amount,duration
    def freezing(t):
        return freezing_phase(fields,t)[0]
    # Native hourly amounts only; a 3h total must never be split or assigned to freezing rain.
    if not freezing(end).any():return level,amount,duration
    start=end-seconds
    if not all((t,'rainTotal') in fields for t in range(start,end+1,3600)):return level,amount,duration
    wet={}
    for t in range(end-5*3600,end+6*3600,3600):
        a=delta(fields,t,'rainTotal',3600)
        g0=field_value(fields,t-3600,'tground');g1=field_value(fields,t,'tground')
        good=freezing(t-3600)&freezing(t)&np.isfinite(g0)&np.isfinite(g1)&(g0<=0)&(g1<=0)&np.isfinite(a)&(a>=.1)
        wet[t]=np.where(good,a,np.nan)
    for severity,hours,threshold in ICE_EPISODES:
        for finish in range(end,start+hours*3600+1,3600):
            slots=[wet.get(finish-j*3600) for j in range(hours)]
            if any(a is None for a in slots):continue
            total=np.sum(slots,axis=0)
            hit=np.isfinite(total)&(total>=threshold)&((severity>level)|((severity==level)&(total>amount)))
            level[hit]=severity;amount[hit]=total[hit];duration[hit]=hours
    return level,amount,duration

def freezing_interval_total(fields,end,seconds):
    # Accumulation over exactly the source interval, never split a coarse
    # value into invented hourly rates. Reject inconsistent intermediate
    # cumulative fields where present (a missing intermediate is permissible
    # for the total, not for confirmed freezing-phase attribution).
    start=end-seconds
    total=delta(fields,end,'rainTotal',seconds)
    if seconds==3600:return total
    last=field_value(fields,start,'rainTotal').copy()
    good=np.isfinite(total)
    for t in range(start+3600,end+1,3600):
        current=field_value(fields,t,'rainTotal')
        valid=np.isfinite(current)
        good&=~valid|((current>=0)&(current-last>=-.05))
        last=np.where(valid,current,last)
    return np.where(good,total,np.nan)

def freezing_upper(fields,end,seconds,exact):
    # Quantify the available *total* when the frozen-liquid share is not
    # resolved. Preserve the categorical hazard and exact quantities.
    good=freezing_phase(fields,end)[0]&~np.isfinite(exact)
    if isinstance(fields,GFSPhaseFields):
        good=(freezing_level(fields,end,seconds)==2)&~np.isfinite(exact)
        total=freezing_interval_total(fields,end,seconds)
        # Two rounded cumulative endpoints can hide up to 0.1 mm. This is
        # the total water *upper* bound only, including the packing margin.
        return np.where(good&np.isfinite(total)&(total>=0),np.ceil((total+.1)*10-1e-5)/10,np.nan)
    if not good.any():return np.full(N,np.nan,np.float32)
    total=freezing_interval_total(fields,end,seconds)
    good&=total>0
    # Pack an upper bound at 0.1 mm resolution, never round down.
    return np.where(good,np.ceil(total*10-1e-5)/10,np.nan)

def freezing_amount(fields,end,seconds=10800):
    # Both endpoints of every native hour must independently indicate freezing phase.
    if seconds not in (3600,10800) or isinstance(fields,GFSPhaseFields):return np.full(N,np.nan,np.float32)
    rows=[]
    for t in range(end-seconds+3600,end+1,3600):
        a=delta(fields,t,'rainTotal',3600)
        known=freezing_phase(fields,t)[0]&freezing_phase(fields,t-3600)[0]&np.isfinite(a)&(a>=0)
        rows.append(np.where(known,a,np.nan))
    # Zero cumulative change resolves no positive amount at source precision,
    # even when an endpoint has a categorical freezing signal.
    total=freezing_interval_total(fields,end,seconds)
    return np.where(np.isfinite(total),np.where(total==0,0,np.sum(rows,axis=0)),np.nan)

def ice_details(fields,end,seconds,causes):
    ground=np.where(causes>0,field_value(fields,end,'tground'),np.nan)
    precip=delta(fields,end,'rainTotal',seconds)
    amount=np.where((causes&18)>0,precip,np.nan)
    amount=np.where((causes&4)>0,freezing_amount(fields,end,seconds),amount)
    amount=np.where(np.isfinite(amount)&(amount>=0),amount,np.nan)
    if isinstance(fields,GFSPhaseFields):amount=np.full(N,np.nan,np.float32)
    return ground,amount,np.where(np.isfinite(amount),seconds/3600,np.nan)

def ice_level(fields,end,seconds=10800,causes=None,episode=None):
    if causes is None:causes=ice_causes(fields,end,seconds)
    ground=field_value(fields,end,'tground');rh=field_value(fields,end,'rh2');precip=delta(fields,end,'rainTotal',seconds)
    _,conflict=freezing_phase(fields,end)
    level=categorical((causes>0)|(~conflict&np.isfinite(ground)&(np.isfinite(precip)|np.isfinite(rh))),causes>0)
    level[(causes&4)>0]=2
    hit=(causes&4)>0
    if hit.any():
        severe,_,_=episode if episode is not None else ice_episode(fields,end,seconds)
        level[hit]=np.maximum(level[hit],severe[hit])
    return level

def ice_causes(fields,end,seconds=10800,model=None):
    ground=field_value(fields,end,'tground');rh=field_value(fields,end,'rh2')
    ww=field_value(fields,end,'ww');pt=field_value(fields,end,'ptype')
    amount=delta(fields,end,'rainTotal',seconds);previous=delta(fields,end-seconds,'rainTotal',seconds)
    before_ww=field_value(fields,end-seconds,'ww');before_pt=field_value(fields,end-seconds,'ptype')
    frozen=ground<=0
    freeze,conflict=freezing_phase(fields,end)
    snow=np.isin(ww,[68,69,70,71,72,73,74,75,77,83,84,85,86])|np.isin(pt,[5,6,7,8])
    liquid=np.isin(ww,[51,53,55,61,63,65,80,81,82,95,96,99])|np.isin(pt,[1])
    previous_liquid=np.isin(before_ww,[51,53,55,61,63,65,80,81,82,95,96,99])|np.isin(before_pt,[1])
    previous_freeze,previous_conflict=freezing_phase(fields,end-seconds)
    previous_liquid &= ~previous_conflict
    previous_freeze &= ~ifs_endpoint_only(model,fields,end-seconds,seconds)
    if isinstance(fields,GFSPhaseFields):
        # A previous possible phase does not establish a wet road surface.
        previous_freeze[:]=False;previous_liquid[:]=False
        freeze|=gfs_phase_signal(fields,end,seconds,'freezing',overlap_risk=True)&~conflict
        snow|=gfs_phase_signal(fields,end,seconds,'snow',overlap_risk=True)&(amount>0)
        liquid|=gfs_phase_signal(fields,end,seconds,'rain',overlap_risk=True)&(amount>0)
    wet=frozen&~freeze&~snow&((liquid&(amount>=.1))|(previous_liquid&(previous>=.1))|previous_freeze)
    mixed=np.isin(ww,[68,69,83,84])|np.isin(pt,[7,8])
    slush=mixed&~freeze&(amount>=.1)&np.isfinite(ground)&(ground<=1)
    snow_ice=frozen&snow&~mixed&~freeze&((amount>=.1)|np.isin(ww,[70,71,72,73,74,75,77,85,86]))
    rime=frozen&(rh>=95)&~wet&~snow_ice&~freeze&~slush
    # Do not silently reinterpret conflicting phase as snow, rain or rime.
    return np.where(conflict,0,wet.astype(np.uint8)|(snow_ice.astype(np.uint8)<<1)|(freeze.astype(np.uint8)<<2)|(rime.astype(np.uint8)<<3)|(slush.astype(np.uint8)<<4)).astype(np.uint8)

def gfs_completed_freezing_risk(fields,t):
    """A completed native mean-category window indicates possible trace
    freezing precipitation, even if the tenths-mm packed total is unchanged.
    No exact time, positive amount, wet road or independent warning vote.
    Only preserve potential residual icing while a valid ground remains frozen.
    """
    if not isinstance(fields,GFSPhaseFields):return np.zeros(N,bool)
    frozen=field_value(fields,t,'tground')<=0
    # An unbound category from an older native output is not evidence of
    # exact freezing-rain timing or wetness. It can only seed the same
    # explicitly possible residual-icing flag while ground stays frozen.
    legacy=fields.get((t,'gfsLegacyPtype')) if fields.has_legacy else None
    if legacy is not None:return np.isin(legacy,(3,12))&frozen
    start=fields.phase_windows.get(t);raw=fields.get((t,'gfsIntervalFlags'))
    if start is None or start>=t or raw is None:return np.zeros(N,bool)
    valid=np.isfinite(raw)&(raw>=0)&(raw<=15)&(raw==np.floor(raw))
    return valid&((np.where(valid,raw,0).astype(np.uint8)&2)>0)&frozen


def ice_series(fields,times,seconds,model=None):
    """Track modeled freezing wetness while continuous modeled surface is frozen.
    A data gap is unknown, not proof of thaw. No road observation is implied."""
    result={};carry=np.zeros(N,dtype=bool);possible=np.zeros(N,dtype=bool);last=None
    for t in times:
        if last is not None and t-last!=seconds:carry[:]=False;possible[:]=False
        causes=ice_causes(fields,t,seconds,model)
        ground=field_value(fields,t,'tground')
        # No invented values across missing or thawing ground temperatures.
        frozen=np.isfinite(ground)&(ground<=0);carry&=frozen;possible&=frozen
        causes=np.where(carry,causes|1,causes).astype(np.uint8)
        if model=='IFS':
            # Unquantified trace freezing may leave residual slippery surfaces.
            # Preserve a potential (bit32), never pretend wetness was proven.
            legacy=ice_causes(fields,t,seconds)
            uncertain=(possible|(((legacy&1)>0)&((causes&1)==0)))&frozen&((causes&1)==0)
            causes=np.where(uncertain,causes|32,causes).astype(np.uint8)
            endpoint=ifs_endpoint_only(model,fields,t,seconds)
            possible |= ((causes&4)>0)&frozen&endpoint
        elif isinstance(fields,GFSPhaseFields):
            endpoint=np.ones(N,bool)
            prior_liquid=(delta(fields,t-seconds,'rainTotal',seconds)>0)&gfs_phase_signal(fields,t-seconds,seconds,'rain',overlap_risk=True)
            # Use only already completed native windows, never distribute a
            # multi-hour average into earlier exact hours. At the first
            # forecast interval the preceding valid endpoint can initialize
            # possible residual icing; subsequent unknown/thawed ground clears it.
            completed=np.zeros(N,bool)
            for stamp in range(t-seconds,t+1,3600):
                evidence=gfs_completed_freezing_risk(fields,stamp)
                # Do not carry across a missing or positive ground endpoint.
                for later in range(stamp+3600,t+1,3600):evidence &= field_value(fields,later,'tground')<=0
                completed|=evidence
            causes=np.where((possible|prior_liquid|completed)&frozen,causes|32,causes).astype(np.uint8)
            possible |= (((causes&4)>0)|completed)&frozen
        else:endpoint=np.zeros(N,bool)
        carry |= ((causes&4)>0)&frozen&~endpoint
        possible &= ~carry
        result[t]=causes;last=t
    return result

def peak_hour_rain(fields,end):
    # A true maximum of native hourly accumulation differences. Never divide
    # a 3-hour total by three or claim an hourly amount without hourly inputs.
    return np.maximum.reduce([delta(fields,end-shift,'rainTotal',3600) for shift in (0,3600,7200)])

def liquid_amount(fields,end,seconds=10800):
    """Three-hour liquid amount with phase evidence; never count mixed snow as rain."""
    ww=field_value(fields,end,'ww');pt=field_value(fields,end,'ptype');temp=field_value(fields,end,'temp2')
    amount=delta(fields,end,'rainTotal',seconds)
    nonliquid=np.isin(ww,[56,57,66,67,68,69,70,71,72,73,74,75,77,83,84,85,86])|np.isin(pt,[3,5,6,7,8,12])
    liquid=(np.isin(ww,[51,53,55,61,63,65,80,81,82,95,96,99])|np.isin(pt,[1])|(temp>2))&~nonliquid
    return np.where(liquid|(amount==0),amount,np.nan)

def normal_rain_partition(fields,end,seconds,raw=None):
    """Same-run total minus known solid water gives ordinary-liquid upper bound.
    Graupel or freezing precipitation can still be present.
    """
    have=lambda k:(end,k) in fields and (end-seconds,k) in fields
    direct_present=have('snowWaterTotal');components_present=have('snowGspTotal') and have('snowConTotal')
    if not (direct_present or components_present):return np.full(N,np.nan,np.float32)
    raw=delta(fields,end,'rainTotal',seconds) if raw is None else raw
    direct=delta(fields,end,'snowWaterTotal',seconds) if direct_present else np.full(N,np.nan,np.float32)
    components=delta(fields,end,'snowGspTotal',seconds)+delta(fields,end,'snowConTotal',seconds) if components_present else np.full(N,np.nan,np.float32)
    agreement=~(np.isfinite(direct)&np.isfinite(components)&(np.abs(direct-components)>.15))
    solid=np.where(np.isfinite(direct),direct,components)
    return np.where(agreement&np.isfinite(raw)&np.isfinite(solid)&(solid>=0)&(solid<=raw+.05),np.maximum(0,raw-solid),np.nan).astype(np.float32)

# Decode categorical phase once per model/hour. The input fields remain
# unchanged; no interpolation of weather codes or temperature-only phase.
_WW_RAIN_BITS=np.zeros(100,np.uint8);_PT_RAIN_BITS=np.zeros(13,np.uint8)
for codes,flag in [([51,53,55,61,63,65,80,81,82,95,96,99],1),([70,71,72,73,74,75,77,85,86],2),([56,57,66,67],4),([68,69,83,84],8)]:
    _WW_RAIN_BITS[codes]=flag
for codes,flag in [([1],1),([5,6],2),([3,12],4),([7,8],8)]:_PT_RAIN_BITS[codes]=flag

def normal_phase_bits(fields,t):
    result=np.zeros(N,np.uint8)
    for k,lut in (('ww',_WW_RAIN_BITS),('ptype',_PT_RAIN_BITS)):
        v=fields.get((t,k))
        if v is None:continue
        idx=np.where(np.isfinite(v)&(v>=0)&(v<len(lut)),v,0).astype(np.int16)
        result|=np.where(v==idx,lut[idx],0).astype(np.uint8)
    return result

def native_rain_amount(fields,end,raw=None,partition=None,bits=None):
    """Native hour: normal liquid rain amount, explicit solid/freezing zero
    only without source partition. Mixed or conflicting phase is unavailable.
    """
    if raw is None and not all((t,'rainTotal') in fields for t in (end-3600,end)):return np.full(N,np.nan,np.float32)
    amount=delta(fields,end,'rainTotal',3600) if raw is None else raw
    bits=normal_phase_bits(fields,end) if bits is None else bits
    partition=normal_rain_partition(fields,end,3600,amount) if partition is None else partition
    clear=bits==1
    excluded=((bits&6)>0)&((bits&9)==0)
    fallback=np.where(clear,amount,np.where(excluded&np.isfinite(amount),0,np.nan))
    return np.where(amount==0,0,np.where(clear&np.isfinite(partition),np.minimum(amount,partition),fallback)).astype(np.float32)

def native_rain_ambiguity(fields,end,normal,raw=None,part=None):
    raw=delta(fields,end,'rainTotal',3600) if raw is None else raw;part=normal_rain_partition(fields,end,3600,raw) if part is None else part
    return np.isfinite(normal)&(normal>0)&np.isfinite(part)&(part<raw-.15)

def native_rain_inputs(fields,t):
    bits=normal_phase_bits(fields,t)
    if not all((e,'rainTotal') in fields for e in (t-3600,t)):
        z=np.full(N,np.nan,np.float32);return z,np.zeros(N,bool),z,bits
    raw=delta(fields,t,'rainTotal',3600)
    if isinstance(fields,GFSPhaseFields):
        # Direct total is a possible ordinary-liquid upper bound, not a
        # resolved phase mass. Native time-mean evidence cannot be treated
        # as an unambiguous single-hour liquid fraction.
        signal=gfs_phase_signal(fields,t,3600,'rain',overlap_risk=True)
        normal=np.where(raw==0,0,np.where(signal&(raw>0),raw,np.nan)).astype(np.float32)
        return normal,np.isfinite(normal)&(normal>0),raw,bits
    if not bits.any():return np.where(raw==0,0,np.nan).astype(np.float32),np.zeros(N,bool),raw,bits
    part=normal_rain_partition(fields,t,3600,raw)
    normal=native_rain_amount(fields,t,raw,part,bits)
    return normal,native_rain_ambiguity(fields,t,normal,raw,part),raw,bits

def short_rain_components(fields,end):
    """Same-run normal rain, native maximum, its UTC offset and phase trust.
    Prefer exact model water partition, otherwise native phase-resolved hourly
    differences. Coarse end-phase-only estimates are explicitly uncertain.
    """
    times=(end-7200,end-3600,end)
    inputs=[native_rain_inputs(fields,t) for t in times]
    native,native_bad,raw,bits=(np.stack(v) for v in zip(*inputs))
    complete=np.isfinite(native).all(axis=0)
    if isinstance(fields,GFSPhaseFields):
        raw3=delta(fields,end,'rainTotal')
        signal=gfs_phase_signal(fields,end,10800,'rain',overlap_risk=True)
        coarse=np.where(raw3==0,0,np.where(signal&(raw3>0),raw3,np.nan)).astype(np.float32)
        peak_idx=np.argmax(np.where(np.isfinite(native),native,-np.inf),axis=0)
        peak=np.max(np.where(np.isfinite(native),native,-np.inf),axis=0)
        one=np.where((peak>0)|(complete&(peak==0)),peak,np.nan).astype(np.float32)
        one_uncertain=np.isfinite(one)&(one>0);coarse_uncertain=np.isfinite(coarse)&(coarse>0)
        no_clear=np.full(N,np.nan,np.float32);no_offset=np.zeros(N,np.int8)
        return coarse,one,(peak_idx-2).astype(np.int8),one_uncertain,coarse_uncertain,coarse_uncertain,no_clear,no_offset
    conflicts=(np.isfinite(raw)&(raw>.05)&np.isfinite(native)&(native<raw-.05)).any(axis=0)
    freezing=np.zeros(N,bool);rain_seen=np.zeros(N,bool);all_phase_known=np.ones(N,bool)
    for i,t in enumerate(times):
        amt=raw[i];phase=bits[i]
        conflicts|=((phase&8)>0)&(amt>.05)
        freezing|=((phase&4)>0)&(~np.isfinite(amt)|(amt>.05))
        rain_seen|=(phase&9)>0
        all_phase_known&=((phase&11)>0)|(amt==0)
    raw3=delta(fields,end,'rainTotal')
    endpoint=bits[-1];temp=field_value(fields,end,'temp2')
    end_liquid=(((endpoint&1)>0)|(temp>2))&((endpoint&14)==0)
    legacy=np.where(raw3==0,0,np.where(rain_seen&end_liquid,raw3,np.nan))
    partition=normal_rain_partition(fields,end,10800,raw3)
    # At complete hourly coverage the explicit same-run mass partition is
    # more precise than an end-of-hour phase label. An unknown freezing
    # component cannot be silently interpreted as ordinary rain.
    use_partition=np.isfinite(partition)&(rain_seen|(legacy>0))&~freezing
    estimate_sum=np.sum(native,axis=0)
    # TOT_PREC also includes graupel. Subtracting known snow water gives
    # an upper bound, not a measured/precise liquid quantity. A differing
    # upper bound can support only a risk until another clear rain basis exists.
    ambiguous=use_partition&((complete&(np.abs(partition-estimate_sum)>.15))|conflicts|(partition<raw3-.15))
    coarse=np.where(use_partition,partition,np.where(complete,estimate_sum,np.where(conflicts,np.nan,legacy))).astype(np.float32)
    coarse_uncertain=(ambiguous|~complete)&np.isfinite(coarse)&(coarse>0)
    known_idx=np.argmax(np.where(np.isfinite(native),native,-np.inf),axis=0)
    known_peak=np.max(np.where(np.isfinite(native),native,-np.inf),axis=0)
    raw_idx=np.argmax(np.where(np.isfinite(raw),raw,-np.inf),axis=0)
    raw_peak=np.maximum.reduce(raw)
    estimate=(~complete)&(~conflicts)&(~freezing)&(legacy>0)&np.isfinite(raw_peak)&(raw_peak>known_peak)
    one=np.where(estimate,raw_peak,np.where(np.isfinite(known_peak),known_peak,np.nan)).astype(np.float32)
    offset=np.where(estimate,raw_idx-2,known_idx-2)
    one_uncertain=estimate|np.take_along_axis(native_bad,known_idx[None,:],axis=0)[0]
    clear=np.where(native_bad,-np.inf,np.where(np.isfinite(native),native,-np.inf));clear_idx=np.argmax(clear,axis=0);clear_peak=np.max(clear,axis=0)
    return coarse,one,offset.astype(np.int8),one_uncertain,coarse_uncertain,ambiguous,np.where(np.isfinite(clear_peak),clear_peak,np.nan).astype(np.float32),(clear_idx-2).astype(np.int8)

def duration_rain_amount(fields,end,normal=None,seconds=10800):
    if normal is None:normal=short_rain_components(fields,end)[0]
    raw=delta(fields,end,'rainTotal',seconds)
    return np.where((normal==0)&(raw>.05),np.nan,normal).astype(np.float32)

def sustained_rain(fields,end):
    """Assess every complete 12h window containing this rain interval.
    A future accumulation can trigger a warning at its start, not after 12h."""
    windows={e:duration_rain_amount(fields,e) for e in range(end-32400,end+32401,10800)}
    current=windows[end];best=np.full(N,np.nan,dtype=np.float32)
    for finish in range(end,end+32401,10800):
        stack=np.stack([windows[finish-shift] for shift in (0,10800,21600,32400)])
        complete=np.isfinite(stack).all(axis=0)
        total=np.where(complete,np.where((stack>=.5).sum(axis=0)>=3,stack.sum(axis=0),0),np.nan)
        best=np.fmax(best,total)
    return np.where(np.isfinite(current)&(current<.5),0,best)

def direct_storm(fields,end):
    ww=field_value(fields,end,'ww');cape=np.fmax(field_value(fields,end,'mlcape'),field_value(fields,end,'mucape'))
    cin=field_value(fields,end,'mlcin');convective=delta(fields,end,'convTotal')
    return np.isin(ww,[95,96,99])|((convective>=.5)&(cape>=500)&(np.abs(cin)<=125))

def maximum_gust(fields,end):
    return np.fmax.reduce([field_value(fields,end-s,'gust') for s in (0,3600,7200)])

def minimum_temp(fields,end):
    return np.fmin.reduce([field_value(fields,end-offset,'temp2') for offset in (0,3600,7200)])

def frost_level(temp):
    # Luftfrost: 0 °C itself is not frost; -10 enters L2, below -20 enters L3.
    return np.where(np.isfinite(temp),np.where(temp < -20,3,np.where(temp <= -10,2,np.where(temp < 0,1,0))),255).astype(np.uint8)

def analyze(fields,end,short_amounts=None,duration_level=None):
    def val(k,t=end):return fields.get((t,k),np.full(N,np.nan,dtype=np.float32))
    t=val('temp2');gust=maximum_gust(fields,end);v=val('visibility');ww=val('ww');pt=val('ptype');ground=val('tground');rh=val('rh2');orog=field_value(fields,end,'orog')
    precip=delta(fields,end,'rainTotal')
    snow=np.isin(ww,[70,71,72,73,74,75,77,85,86])|np.isin(pt,[5,6,7,8]);freeze=np.isin(ww,[56,57,66,67])|np.isin(pt,[3,12]);wet=np.isfinite(precip)&(precip>=.1)
    phase_known=np.isfinite(ww)|np.isfinite(pt)
    # Only classify rain totals with liquid-phase evidence; snow water is not rain.
    rain,hour_peak=short_amounts if short_amounts is not None else short_rain_components(fields,end)[:2]
    liquid=np.isfinite(rain)&(rain>0)
    if duration_level is None:duration_level=levels(sustained_rain(fields,end),LONG_RAIN[12])
    capes=np.fmax(val('mlcape'),val('mucape'));cin=val('mlcin');shear=val('s06')
    conv=direct_storm(fields,end)|((capes>=500)&(np.abs(cin)<=125)&wet)
    conv_known=np.isfinite(ww)|(np.isfinite(capes)&np.isfinite(cin)&np.isfinite(precip))
    storm=categorical(conv_known,conv);storm[conv&((capes>=1000)&(shear>=15)|(rain>=20))]=2
    # Height threshold is used only when model orography is known.
    wind=levels(gust,WIND_LOW);high=levels(gust,WIND_HIGH);wind[orog>=800]=high[orog>=800]
    heat=np.where(np.isfinite(t),np.where(t>=39,4,np.where(t>=37,3,0)),255).astype(np.uint8)
    # Separate ingredient-based severe-weather outlooks, never confirmation,
    # hail size or tornado probability. Lack of an ingredient stays missing.
    ship=val('ship');stp=val('stp')
    conv_gust=np.where(conv_known&np.isfinite(gust),np.where(conv,levels(gust,WIND_LOW),0),255).astype(np.uint8)
    conv_rain_level=np.maximum(np.where(np.isfinite(rain),levels(rain,SHORT_RAIN[3]),0),np.where(np.isfinite(hour_peak),levels(hour_peak,SHORT_RAIN[1]),0))
    conv_rain=np.where(conv_known&(np.isfinite(rain)|np.isfinite(hour_peak)),np.where(conv,conv_rain_level,0),255).astype(np.uint8)
    causes=ice_causes(fields,end)
    frost=frost_level(minimum_temp(fields,end))
    snow_cm=fresh_snow_cm(fields,end)
    snow_signal=np.isin(ww,[70,71,72,73,74,75,77,85,86])|(np.isin(pt,[5,6])&wet)|(snow_cm>=.1)
    snow_levels=categorical(phase_known|np.isfinite(snow_cm),snow_signal)
    snow_ref=snow_reference(snow_cm,3,orog)
    snow_levels=np.where(snow_signal&(snow_ref<255),np.maximum(snow_levels,snow_ref),snow_levels).astype(np.uint8)
    snow_levels=gfs_snow_risk_level(fields,end,10800,snow_levels)
    storm=np.where(conv,np.maximum(1,np.maximum(np.where(conv_gust<255,conv_gust,0),np.where(conv_rain<255,conv_rain,0))),storm).astype(np.uint8)
    dew=val('dew');meanwind=val('wind');spread=t-dew
    fog_known=np.isfinite(t)&np.isfinite(dew)&np.isfinite(meanwind)
    fog_signal=(spread>=-.5)&(spread<=1)&(meanwind>=0)&(meanwind<=12)&(~np.isfinite(rh)|(rh>=94))&~(np.isfinite(v)&(v>=0)&(v<=.25))
    return dict(frost=frost,wind=wind,heat=heat,
                fog=levels(np.where(v>=0,-v,np.nan),[-.25,-.05]),
                fogpotential=categorical(fog_known,fog_signal),
                snow=snow_levels,freezing=freezing_level(fields,end),
                ice=ice_level(fields,end),
                rain=np.where(np.isfinite(rain)|(np.isfinite(hour_peak)&(hour_peak>=SHORT_RAIN[1][0])),np.maximum(np.where(np.isfinite(rain),levels(rain,SHORT_RAIN[3]),0),np.where(np.isfinite(hour_peak),levels(hour_peak,SHORT_RAIN[1]),0)),255).astype(np.uint8),durationrain=duration_level,storm=storm,stormwind=conv_gust,stormrain=conv_rain,
                hail=categorical(conv_known&np.isfinite(ship),conv&(ship>=1)),
                rotation=categorical(conv_known&np.isfinite(stp),conv&(stp>=1)))

def combine(arrays,kind):
    if not arrays:return np.full(N,255,dtype=np.uint8)
    stack=np.stack(arrays);valid=stack!=255;positive=valid&(stack>0)
    count=positive.sum(axis=0);peak=np.where(positive,stack,0).max(axis=0)
    # 0: no threshold, 255: no input, 1..4 single-model risk, 11..14
    # agreement at conservative common severity, 21..24 multi-model potential.
    common=np.sort(np.where(positive,stack,0),axis=0)[-min(2,len(arrays))]
    out=np.where(valid.any(axis=0),peak,255).astype(np.uint8)
    both=(count>=2)&(count>valid.sum(axis=0)/2)
    out[both]=(20+common[both]) if kind in POTENTIAL else (10+common[both])
    if kind=='ice':
        # Higher icing severity needs independent agreement at that severity,
        # not merely agreement that there is some slippery surface.
        for severity in (5,4,3):
            high=(valid&(stack>=severity)).sum(axis=0)
            insufficient=(out>=20+severity)&(out<=25)&((high<2)|(high<=valid.sum(axis=0)/2))
            out[insufficient]=20+severity-1
    return out

def family_arrays(models,arrays):
    families={}
    for m,a in sorted(zip(models,arrays),key=lambda x:x[0]['step']):
        family='DWD' if m['model'].startswith('ICON') else m['model']
        families[family]=np.where(families[family]==255,a,families[family]) if family in families else a.copy()
    return list(families.values())

def compact_pack(arr):
    flat=np.ascontiguousarray(arr).reshape(-1)
    width=flat.dtype.itemsize
    if width not in (1,2):raise ValueError('warning packet width')
    ends=np.r_[np.flatnonzero(flat[1:]!=flat[:-1])+1,len(flat)].astype('<u4')
    if len(ends)*(4+width)+12<len(flat)*width:
        records=np.empty(len(ends),dtype=[('end','<u4'),('value','u1' if width==1 else '<i2')])
        records['end']=ends;records['value']=flat[ends-1]
        return 'r1:'+str(width)+':'+base64.b64encode(records.tobytes()).decode()
    return base64.b64encode(flat.tobytes()).decode()

def build(now,models,ends,watch=False,hail=None,prepared=None,hourly=None,near_hours=24,compact=False):
    periods=[]
    # Keep long-range outlooks smaller than the high-resolution 24h product.
    selection=(slice(None,None,2),slice(None,None,2)) if watch else (slice(None),slice(None))
    def pack(arr):
        selected=arr.reshape(GRID['ny'],GRID['nx'])[selection]
        return compact_pack(selected) if compact else base64.b64encode(selected.tobytes()).decode()
    continuation={k:np.zeros(N,dtype=bool) for k in TYPES}
    cutoff=now+86400
    prepared=prepared if prepared is not None else [prepare_events(m,ends) for m in models]
    if hourly is None:hourly=[prepare_hourly(m,[e for e in ends if e<=now+48*3600]) for m in models] if not watch else []
    terrain=np.full(N,np.nan,np.float32)
    for m in sorted(models,key=lambda m:m['step']):
        for e in ends:
            terrain=np.where(np.isfinite(terrain),terrain,field_value(m['fields'],e,'orog'))
            if np.isfinite(terrain).all():break
    terrain_packed=pack(np.where(np.isfinite(terrain),np.clip(np.rint(terrain),-32767,32767),-32768).astype('<i2'))
    coarse_ice=[ice_series(m['fields'],ends,10800,m['model']) for m in models]
    all_models,all_prepared,all_hourly,all_ice=models,prepared,hourly,coarse_ice
    used_ifs={}
    for ei,end in enumerate(ends):
        indices=warning_model_indices(all_models,end)
        models=[all_models[i] for i in indices];prepared=[all_prepared[i] for i in indices];coarse_ice=[all_ice[i] for i in indices]
        hourly=[all_hourly[i] for i in indices] if all_hourly else []
        rows=[analyze(m['fields'],end,prepared[i][ei].get('shortRainAmounts'),prepared[i][ei].get('durationrain')) for i,m in enumerate(models)]
        for mi,row in enumerate(rows):
            ev=prepared[mi][ei]
            row['ice']=ice_level(models[mi]['fields'],end,10800,coarse_ice[mi][end])
            row['snow']=np.where((ev['snow']>0)&(ev['snow']<255),ev['snow'],row['snow'])
            row['durationrain']=ev['durationrain']
            row['rain']=np.where((ev['rain']<255)&(row['rain']<255),np.maximum(ev['rain'],row['rain']),row['rain'])
            conv=(row['storm']>0)&(row['storm']<255)
            row['stormrain']=np.where(conv&(row['rain']<255),np.maximum(np.where(row['stormrain']<255,row['stormrain'],0),row['rain']),row['stormrain'])
            row['storm']=np.where(conv,np.maximum(row['storm'],np.where(row['stormrain']<255,row['stormrain'],0)),row['storm'])
        codes={k:combine(family_arrays(models,[r[k] for r in rows]),k) for k in TYPES}
        endpoint_only=[ifs_endpoint_only(m['model'],m['fields'],end) for m in models]
        freezing_verified=combine(gfs_family_verified(models,[r['freezing'] for r in rows],end,10800,'freezing',endpoint_only),'freezing')
        codes['freezing']=retain_freezing_risk(codes['freezing'],freezing_verified)
        snow_basis=[tuple(ev[ei][k] for k in ('snowBasis','snowBasisHours','snowBasisOrog')) if all(k in ev[ei] for k in ('snowBasis','snowBasisHours','snowBasisOrog')) else None for ev in prepared]
        snow_verified=combine(gfs_family_verified(models,[r['snow'] for r in rows],end,10800,'snow',snow_basis=snow_basis),'snow')
        codes['snow']=retain_freezing_risk(codes['snow'],snow_verified)
        # Single-model indications remain risks. Independent family agreement
        # is a minimum prerequisite for a model-based warning.
        # CAPE/CIN plus precipitation are ingredients, not proof of a storm.
        # A forecast warning requires independent explicit thunder/convection
        # signals; otherwise keep the event visibly in the risk layer.
        explicit=[np.where(row['storm']==255,255,np.where(direct_storm(m['fields'],end),np.where(ev.get('shortRainAmbiguous',np.zeros(N,bool)),np.maximum(1,np.maximum(np.where(row['stormwind']<255,row['stormwind'],0),verified_rain_level(row['rain'],ev,'rain'))),row['storm']),0)).astype(np.uint8) for m,row,ev in zip(models,rows,[p[ei] for p in prepared])]
        confirmed=combine(family_arrays(models,explicit),'storm');active=(confirmed>=11)&(confirmed<=15)
        uncertain=(codes['storm']>=11)&(codes['storm']<=15)&~active
        codes['storm'][uncertain]+=10
        codes['storm'][active]=confirmed[active]
        for hazard,ambkey in [('rain','shortRainAmbiguous'),('durationrain','durationrainAmbiguous')]:
            confirmed=(codes[hazard]>=11)&(codes[hazard]<=15)
            if not confirmed.any():continue
            verified=[verified_rain_level(row[hazard],ev,hazard) for row,ev in zip(rows,[p[ei] for p in prepared])]
            clear=combine(family_arrays(models,verified),hazard)
            needs=confirmed&~((clear>=11)&(clear>=codes[hazard])&(clear<=15))
            codes[hazard][needs]=np.where((clear[needs]>=11)&(clear[needs]<=15),clear[needs],codes[hazard][needs]%10)
        # Agreement on wet/snow/ice precipitation justifies a forecast warning;
        # humidity alone remains a risk (road surface state is not measured).
        direct=gfs_family_verified(models,[np.where(row['ice']==255,255,((causes[end]&19)>0)|(((causes[end]&4)>0)&~endpoint)).astype(np.uint8) for causes,row,endpoint in zip(coarse_ice,rows,endpoint_only)],end,10800,'ice')
        direct_ice=sum(a==1 for a in direct);valid_ice=sum(a!=255 for a in direct)
        codes['ice'][(codes['ice']>=21)&(codes['ice']<=25)&(direct_ice>=2)&(direct_ice>valid_ice/2)]-=10
        hail_size=(hail or {}).get(end)
        if hail_size is not None:
            hl=hail_level(hail_size);hit=(hl>0)&(hl<255)
            codes['hail'][hit]=20+hl[hit]
            storm=codes['storm'];base=storm%10
            supported=hit&(storm>0)&(storm<255)&(hl>base)
            uncertain=supported&~((storm>=11)&(storm<=15))
            storm[uncertain]=20+hl[uncertain]
        # Do not create another Watch for a continuous, already warned event.
        if watch:
            if end-10800<cutoff:
                for k,c in codes.items():continuation[k]=(c>=11)&(c<=15)
                continue
            for k,c in codes.items():
                continuation[k]&=(c>=11)&(c<=15)
                c[continuation[k]]=0
        elif end-10800>=now+near_hours*3600:break
        layers={k:pack(c) for k,c in codes.items()}
        # Numeric values from the same models/time that actually triggered
        # the hazard, not invented ranges derived from warning thresholds.
        metrics={}
        priority=sorted(zip(models,rows),key=lambda mr:mr[0]['step'])
        prepared_by_model={id(m):prepared[i][ei] for i,m in enumerate(models)}
        snow_start=np.full(N,0,np.uint8);snow_end=np.full(N,3,np.uint8);timing_known=np.zeros(N,bool)
        frost_start=np.zeros(N,np.uint8);frost_end=np.full(N,3,np.uint8);frost_timing=np.zeros(N,bool);frost_daily=np.zeros(N,np.uint8);frost_max=np.full(N,np.nan,np.float32)
        stau=np.zeros(N,np.uint8)
        for model,row in priority:
            ev=prepared_by_model[id(model)];match=(row['snow']==codes['snow']%10)&(row['snow']>0)&(row['snow']<255)&~timing_known
            snow_start[match]=ev['snowStart'][match];snow_end[match]=ev['snowEnd'][match];timing_known|=match
            frost_match=(row['frost']==codes['frost']%10)&(row['frost']>0)&(row['frost']<255)&~frost_timing
            fs,fz,_=frost_block(model['fields'],end);frost_start[frost_match]=fs[frost_match];frost_end[frost_match]=fz[frost_match];frost_timing|=frost_match
            if frost_match.any():
                f=model['fields'];daily=daily_frost(f,end)
                frost_daily[frost_match]=daily[frost_match]
                vals=np.stack([field_value(f,end-o,'temp2') for o in (7200,3600,0)])
                lev=frost_level(vals);qual=lev==row['frost'][None,:]
                vmax=np.max(np.where(qual,vals,-np.inf),axis=0)
                frost_max[frost_match]=np.where(np.isfinite(vmax),vmax,np.nan)[frost_match]
            stau=np.maximum(stau,np.where((row['durationrain']==codes['durationrain']%10)&(row['durationrain']<255),ev['rainStau'],0).astype(np.uint8))
        if hail_size is not None:metrics['hail']=pack(np.where(hit&np.isfinite(hail_size)&(hail_size>=0)&(hail_size<3276),np.rint(hail_size*10),-32768).astype('<i2'))
        snow_metric_available=np.zeros(N,bool)
        for kind,field in {'frost':'temp2','heat':'temp2','wind':'gust','fog':'visibility','snow':'snowCm','rain':'rainTotal','durationrain':'rainTotal','stormrain':'rainTotal','stormwind':'gust','stormhour':'hourRain','rainHour':'hourRain'}.items():
            chosen=np.full(N,np.nan,dtype=np.float32)
            metric_families={}
            for model,row in priority:
                f=model['fields'];hazard={'stormhour':'stormrain','rainHour':'rain','iceCause':'ice'}.get(kind,kind)
                family='DWD' if model['model'].startswith('ICON') else model['model']
                taken=metric_families.get(family,np.zeros(N,bool));contributor=(row[hazard]!=255)&~taken;metric_families[family]=taken|(row[hazard]!=255)
                if field=='snowCm':values=prepared_by_model[id(model)]['snowAmount']
                elif field=='rainTotal':values=(prepared_by_model[id(model)].get('shortRainAmounts') or short_rain_components(f,end)[:2])[0] if kind in ('rain','stormrain') else (prepared_by_model[id(model)].get('durationrainAmount') if 'durationrainAmount' in prepared_by_model[id(model)] else duration_rain_amount(f,end)) if kind=='durationrain' else delta(f,end,'rainTotal')
                elif field=='hourRain':values=(prepared_by_model[id(model)].get('shortRainAmounts') or short_rain_components(f,end)[:2])[1]
                elif field=='iceCause':values=coarse_ice[next(i for i,m in enumerate(models) if m is model)][end].astype(np.float32)
                elif kind=='frost':values=minimum_temp(f,end)
                elif field=='gust':values=maximum_gust(f,end)
                else:values=field_value(f,end,field)
                valid=(row[hazard]>0)&(row[hazard]<255)&np.isfinite(values)&~np.isfinite(chosen)
                # These scalar thresholds directly use this metric. A weaker
                # finer model cannot supply the numeric explanation for a
                # stronger agreed level, nor can a non-contributing family row.
                if kind in ('wind','heat','fog','stormwind'):
                    target=codes[hazard]%10
                    valid&=contributor&(target>0)&(codes[hazard]<255)&(row[hazard]>=target)
                if kind=='durationrain':valid&=row[hazard]==codes[kind]%10
                if kind=='frost':
                    target=codes['frost']%10
                    valid&=row[hazard]==target
                if kind=='iceCause':valid&=row[hazard]>=codes['ice']%10
                if kind=='snow':
                    ev=prepared_by_model[id(model)]
                    valid&=local_snow_metric(values,ev['snowDuration'],field_value(f,end,'orog'),codes['snow'])
                chosen[valid]=values[valid]
            available=np.isfinite(chosen)&(np.abs(chosen)<3276)
            if kind=='snow':snow_metric_available=available
            packed=np.where(available,np.rint(chosen*10),-32768).astype('<i2')
            metrics[kind]=pack(packed)
        # Select one actual family contributor for cause, surface and local amount.
        for hazard in ('ice','freezing'):
            used={};selected=np.zeros(N,bool);ground=np.full(N,np.nan,np.float32);amount=ground.copy();hours=ground.copy();cause=ground.copy();upper=ground.copy()
            c=codes[hazard];target=c%10;endpoint_metric=ground.copy()
            for model,row in priority:
                a=row[hazard];family='DWD' if model['model'].startswith('ICON') else model['model']
                taken=used.get(family,np.zeros(N,bool));contributor=(a!=255)&~taken;used[family]=taken|(a!=255)
                hit=contributor&(a>0)&(a<255)&(c<255)&(target>0)&(a>=target)&~selected;selected|=hit
                if not hit.any():continue
                f=model['fields']
                endpoint_metric[hit]=ifs_endpoint_only(model['model'],f,end)[hit]
                if hazard=='ice':
                    causes=coarse_ice[next(i for i,m in enumerate(models) if m is model)][end]
                    endpoint_metric[hit]=endpoint_metric[hit]*(((causes&19)==0)&((causes&4)>0))[hit]
                    g,v,h=ice_details(f,end,10800,causes)
                    cause[hit]=causes[hit];ground[hit]=g[hit];amount[hit]=v[hit];hours[hit]=h[hit]
                    fz=hit&((causes&4)>0)
                    if fz.any():upper[fz]=freezing_upper(f,end,10800,v)[fz]
                else:
                    g=field_value(f,end,'tground');v=freezing_amount(f,end)
                    ground[hit]=g[hit];amount[hit]=v[hit]
                    upper[hit]=freezing_upper(f,end,10800,v)[hit]
            keys=[('iceGround',ground),('icePrecip',amount),('icePrecipHours',hours),('iceCause',cause),('iceFreezingUpper',upper)] if hazard=='ice' else [('freezingGround',ground),('freezing',amount),('freezingUpper',upper)]
            if (endpoint_metric==1).any():keys.append(('iceEndpointOnly' if hazard=='ice' else 'freezingEndpointOnly',endpoint_metric))
            for key,values in keys:
                if key in ('freezingUpper','iceFreezingUpper') and not np.isfinite(values).any():continue
                metrics[key]=pack(np.where(np.isfinite(values)&(np.abs(values)<3276),np.rint(values*10),-32768).astype('<i2'))
        # Peak qualifying episode amount and duration from a model supporting the agreed severity.
        ice_amount=np.full(N,np.nan,np.float32);ice_hours=np.full(N,np.nan,np.float32)
        for model,row in priority:
            if not ((row['ice']>=3)&(row['ice']<=5)).any():continue
            lev,amount,hours=ice_episode(model['fields'],end)
            match=(lev>=3)&(lev>=codes['ice']%10)&(row['ice']>=codes['ice']%10)&(codes['ice']%10>=3)&(codes['ice']<255)&np.isfinite(amount)&~np.isfinite(ice_amount)
            ice_amount[match]=amount[match];ice_hours[match]=hours[match]
        for key,values in [('iceAmount',ice_amount),('iceHours',ice_hours)]:
            metrics[key]=pack(np.where(np.isfinite(values),np.rint(values*10),-32768).astype('<i2'))
        for hazard,keys in [('rain',SHORT_BASIS_FIELDS),('stormrain',('stormRainBasis','stormRainMeta'))]:
            extra=[np.full(N,np.nan,np.float32) for _ in keys];used={}
            target=codes[hazard]%10
            for model,row in priority:
                family='DWD' if model['model'].startswith('ICON') else model['model'];taken=used.get(family,np.zeros(N,bool));contributor=(row[hazard]!=255)&~taken;used[family]=taken|(row[hazard]!=255)
                ev=prepared_by_model[id(model)];short=select_short_witness(ev,rain_confirmed(codes[hazard]))
                if short is None:continue
                amount,hours,offset,uncertain=short;lev=short_basis_level(amount,hours)
                valid=contributor&(target>0)&(codes[hazard]<255)&(row[hazard]>=target)&(lev>=target)&(lev<255)&~np.isfinite(extra[0])
                valid&=~rain_confirmed(codes[hazard])|(verified_rain_level(row[hazard],ev,'rain')>=target)
                extra[0][valid]=amount[valid];extra[1][valid]=short_basis_meta(next(i for i,mm in enumerate(models) if mm is model),hours,offset,uncertain)[valid]
            for key,x in zip(keys,extra):metrics[key]=pack(np.where(np.isfinite(x)&(np.abs(x)<3276),np.rint(x*10),-32768).astype('<i2'))
        # SHIP is dimensionless, not a hail diameter. Preserve the actual
        # quantitative ingredient for single-model L1 when direct size absent.
        ship_value=np.full(N,np.nan,np.float32);used={}
        for model,row in priority:
            family='DWD' if model['model'].startswith('ICON') else model['model'];taken=used.get(family,np.zeros(N,bool));contributor=(row['hail']!=255)&~taken;used[family]=taken|(row['hail']!=255)
            v=field_value(model['fields'],end,'ship')
            valid=contributor&(codes['hail']%10==1)&(codes['hail']<255)&(row['hail']==1)&np.isfinite(v)&(v>=1)&~np.isfinite(ship_value)
            if hail_size is not None:valid&=~hit
            ship_value[valid]=v[valid]
        metrics['hailShip']=pack(np.where(np.isfinite(ship_value)&(ship_value<3276),np.rint(ship_value*10),-32768).astype('<i2'))
        # Qualifying duration-rain basis is separate from the per-slot amount.
        # Never sum these repeated rolling windows in the client.
        long_amount=np.full(N,np.nan,np.float32);long_hours=np.full(N,np.nan,np.float32);long_uncertainty=np.full(N,np.nan,np.float32)
        rain_extra=[np.full(N,np.nan,np.float32) for _ in RAIN_PROVENANCE];rain_used={}
        for model,row in priority:
            ev=prepared_by_model[id(model)];target=codes['durationrain']%10
            family='DWD' if model['model'].startswith('ICON') else model['model'];taken=rain_used.get(family,np.zeros(N,bool));contributor=(row['durationrain']!=255)&~taken;rain_used[family]=taken|(row['durationrain']!=255)
            main=(row['durationrain'],ev['durationrainBasis'],ev['durationrainBasisHours'],*(ev.get(k,np.full(N,np.nan,np.float32)) for k in RAIN_PROVENANCE[:-1]),ev.get(DURATION_AMBIGUITY,np.zeros(N,bool)))
            selected=select_duration_witness(ev,rain_confirmed(codes['durationrain']),main)
            lev,amount,hours,*rest=selected
            match=contributor&(target>0)&(codes['durationrain']<255)&(lev>=target)&(lev<255)&np.isfinite(amount)&~np.isfinite(long_amount)
            match&=rain_confirmed(codes['durationrain'])|(row['durationrain']==target)
            long_amount[match]=amount[match];long_hours[match]=hours[match];long_uncertainty[match]=rest[-1][match]
            for dest,vv in zip(rain_extra,[*rest[:4],next(i for i,mm in enumerate(models) if mm is model)]):dest[match]=np.broadcast_to(vv,(N,))[match]
        for key,values in [('durationrainBasis',long_amount),('durationrainBasisHours',long_hours),(DURATION_AMBIGUITY,long_uncertainty),*zip(RAIN_PROVENANCE,rain_extra)]:
            metrics[key]=pack(np.where(np.isfinite(values)&(np.abs(values)<3276),np.rint(values*10),-32768).astype('<i2'))
        metrics['rainStau']=pack((stau.astype('<i2')*10).astype('<i2'))
        metrics['frostMax']=pack(np.where(np.isfinite(frost_max),np.rint(frost_max*10),-32768).astype('<i2'))
        # Model spread, not a calibrated probability interval. Retain all
        # independent models with a valid snow phase and quantified snowfall.
        # This avoids a single rounded "0 cm" despite a snow signal.
        snow_members=[]
        for model,row in priority:
            snow_cm=prepared_by_model[id(model)]['snowAmount']
            qualified=(row['snow']>0)&(row['snow']<255)&np.isfinite(snow_cm)&(snow_cm>=0)
            snow_members.append(np.where(qualified,snow_cm,np.nan))
        snow_stack=np.stack(snow_members) if snow_members else np.empty((0,N))
        # Keep the model spread once the interval contains at least one
        # supporting amount. No range is attributed to a short slice whose
        # severity is only possible on a longer accumulation window.
        snow_valid=np.isfinite(snow_stack)
        count=snow_valid.sum(axis=0) if len(snow_stack) else np.zeros(N,dtype=int)
        snow_lower=np.where((count>0)&snow_metric_available,np.min(np.where(snow_valid,snow_stack,np.inf),axis=0),np.nan) if len(snow_stack) else np.full(N,np.nan)
        snow_upper=np.where((count>0)&snow_metric_available,np.max(np.where(snow_valid,snow_stack,-np.inf),axis=0),np.nan) if len(snow_stack) else np.full(N,np.nan)
        for key,values in [('snowMin',snow_lower),('snowMax',snow_upper)]:
            packed=np.where(np.isfinite(values)&(values>=0)&(values<3276),np.rint(values*10),-32768).astype('<i2')
            metrics[key]=pack(packed)
        extra=[np.full(N,np.nan,np.float32) for _ in SNOW_PROVENANCE]; target=codes['snow']%10; used={}
        for model,row in priority:
            ev=prepared_by_model[id(model)]
            family='DWD' if model['model'].startswith('ICON') else model['model'];taken=used.get(family,np.zeros(N,bool));contributor=(row['snow']!=255)&~taken;used[family]=taken|(row['snow']!=255)
            if not all(k in ev for k in SNOW_PROVENANCE[:-1]):continue
            sa,sh,so=(ev[k] for k in SNOW_PROVENANCE[:-1]);lev=snow_reference(sa,sh,so)
            # Emergency/trace L1 may have independent categorical evidence but no amount.
            # Never invent a numeric witness or remove that legitimate signal.
            ok=(target>0)&(codes['snow']<255)&contributor&(row['snow']>=target)&(lev>=target)&(lev<255)&~np.isfinite(extra[0])
            for dest,src in zip(extra,(sa,sh,so/10,next(i for i,mm in enumerate(models) if mm is model))):dest[ok]=np.broadcast_to(src,(N,))[ok]
        for key,x in zip(SNOW_PROVENANCE,extra):metrics[key]=pack(np.where(np.isfinite(x)&(np.abs(x)<3276),np.rint(x*10),-32768).astype('<i2'))
        refinement=hourly_block(models,hourly,end,codes,pack) if hourly and not watch else {}
        ifs=next((m for m in models if m['model']=='IFS' and eligible_ifs_warning_window(m,end)),None)
        if ifs is not None:used_ifs[(ifs['run'],ifs['step'])]=source_summary(ifs)
        periods.append(dict(start=end-10800,end=end,layers=layers,metrics=metrics,snowBasisSources=[source_summary(m) for m in models],durationrainSources=[source_summary(m) for m in models],metricVersion=2,frostThresholdVersion=2,warningVersion=3,hourly=refinement,timing={'snowStart':pack(snow_start),'snowEnd':pack(snow_end),'frostStart':pack(frost_start),'frostEnd':pack(frost_end),'frostDaily':pack(frost_daily)},**({'ifsSource':source_summary(ifs)} if ifs is not None else {})))
    grid=dict(GRID,step=.04,nx=241,ny=206) if watch else GRID
    # Only the near-risk top-level source inventory needs the optional
    # quantity pointer. Do not duplicate it in every period or watch tile.
    summary=[{**source_summary(m),**({'snowLedgerSource':m['snowLedgerSource']} if not watch and m.get('snowLedgerSource') else {}),**({'phaseEvidence':m['fields'].phase_basis} if isinstance(m['fields'],GFSPhaseFields) else {})} for m in all_models if m['model']!='IFS']
    # One family in the packet summary. Exact per-period source remains visible.
    representatives=sorted(used_ifs.values(),key=lambda m:(-m['run'],m['step']))
    if not representatives and len([m for m in all_models if m['model']=='IFS'])==1:representatives=[source_summary(m) for m in all_models if m['model']=='IFS']
    if representatives:summary.insert(next((i for i,m in enumerate(all_models) if m['model']=='IFS'),len(summary)),representatives[0])
    return dict(schema=1,warningPolicyVersion=2,generated=now,grid=grid,terrain=terrain_packed,models=summary,periods=periods,**({'ifsSources':representatives} if len(representatives)>1 else {}))

def unpack_packet(packet,width,grid):
    dtype=np.dtype('u1' if width==1 else '<i2')
    if packet.startswith('r1:'):
        records=np.frombuffer(base64.b64decode(packet[5:]),dtype=[('end','<u4'),('value',dtype)])
        a=np.repeat(records['value'],np.diff(np.r_[0,records['end']]).astype(np.intp))
    else:a=np.frombuffer(base64.b64decode(packet),dtype=dtype)
    return a.reshape(grid['ny'],grid['nx'])

# Keep the existing 64-cell tile layout and client limits. The two measured
# Alpine tiles on 24 Dec 17:15 UTC occupied ~9 MB before metadata omission;
# consumers permit 24 MiB, so preserve that evidence within a 10 MiB guard.
DETAIL_PACKET_LIMIT=10*1024*1024

def write_warning_payload(p,d,limit,mode,terrain_packet=None):
    payload=json.dumps(d,separators=(',',':')).encode()
    initial=len(payload);dropped=False
    if len(payload)>limit:
        # New optional endpoint marker must not displace any already supported
        # quantity, timing, or upper-bound evidence. Code remains risk.
        removed=False
        for period in d['periods']:
            for key in ('freezingEndpointOnly','iceEndpointOnly'):
                if key in period.get('metrics',{}):period['metrics'].pop(key);removed=True
            for row in [r for k in ('ice','freezing') for r in period.get('hourly',{}).get(k,[])]:
                for key in ('freezingEndpointOnly','iceEndpointOnly'):
                    if key in row:row.pop(key);removed=True
        if removed:
            dropped=True
            print('Endpoint-only metadata omitted for packet size',p,len(payload),flush=True)
            payload=json.dumps(d,separators=(',',':')).encode()
    if len(payload)>limit:
        # New snow timing is optional, never displace the existing quantities.
        removed=False
        for period in d['periods']:
            for row in period.get('hourly',{}).get('snow',[]):
                for key in SNOW_TIMING_PROVENANCE:
                    if key in row:row.pop(key);removed=True
        if removed:
            dropped=True
            print('Snow timing provenance omitted for packet size',p,len(payload),flush=True)
            payload=json.dumps(d,separators=(',',':')).encode()
    if len(payload)>limit:
        # Drop only the new optional freezing bounds first, not already
        # published exact warning bases, if a detail tile is oversized.
        omitted=False
        for period in d['periods']:
            for key in ('freezingUpper','iceFreezingUpper'):
                if key in period.get('metrics',{}):period['metrics'].pop(key);omitted=True
            for row in [r for k in ('ice','freezing') for r in period.get('hourly',{}).get(k,[])]:
                if 'freezingUpper' in row:row.pop('freezingUpper');omitted=True
        if omitted:
            dropped=True
            print('Freezing upper bounds omitted for packet size',p,len(payload),flush=True)
            payload=json.dumps(d,separators=(',',':')).encode()
    if len(payload)>limit:
        # Optional new provenance must not prevent publication of the
        # original warning and all previously supported quantitative
        # evidence. An oversize tile visibly falls back to legacy basis.
        removed=False
        for period in d['periods']:
            for key in (*RAIN_PROVENANCE,DURATION_AMBIGUITY,*SHORT_BASIS_FIELDS,'stormRainBasis','stormRainMeta','hailShip','iceGround','icePrecip','icePrecipHours','freezingGround','freezingUpper','iceFreezingUpper'):
                if key in period.get('metrics',{}):period['metrics'].pop(key);removed=True
                for row in [r for k in ('durationrain','rain','ice','freezing') for r in period.get('hourly',{}).get(k,[])]:
                    if key in row:row.pop(key);removed=True
        if removed:
            dropped=True
            print('Durationrain provenance omitted for packet size',p,len(payload),flush=True)
            payload=json.dumps(d,separators=(',',':')).encode()
    if len(payload)>limit:raise ValueError('Mobile warning packet exceeds safe size: '+str(p)+' '+str(len(payload)))
    # Model terrain is a presentation-only qualifier. Include the same exact
    # source cells as the overview only when spare transport budget remains;
    # never trade pre-existing quantitative warning evidence for it.
    if terrain_packet is not None and d.get('terrain') is None:
        extra=b',"terrain":'+json.dumps(terrain_packet,separators=(',',':')).encode()
        if len(payload)+len(extra)<=limit:
            payload=payload[:-1]+extra+b'}';d['terrain']=terrain_packet
    with gzip.open(p,'wb',compresslevel=3) as f:f.write(payload)
    # This evidence describes the transmitted tile, not pre-split arrays.
    # Consumers already enforce 24 MiB. Keep a much smaller 10 MiB limit
    # and explicitly record the measured 8–10 MiB exceptions.
    if d.get('tile') is not None and (len(payload)>8*1024*1024 or dropped):
        print('warning-detail-budget '+json.dumps({'mode':mode,'tile':d['tile'],'initialBytes':initial,'publishedBytes':len(payload),'compressedBytes':p.stat().st_size,'provenanceOmitted':dropped},separators=(',',':')),flush=True)
        if dropped:log_quantitative_diagnostics(d,mode+'-published-tile-'+str(d['tile'][0])+'-'+str(d['tile'][1]))
    return len(payload)

def overview_hourly_codes(period, grid):
    """Preserve the coarse snowfall timing already supplied to the detail.

    If all three slots inherit the parent, the local detail uses snowStart/
    snowEnd. The map previously expanded that parent to the entire three-hour
    window. Project only the same proven subwindow into the overview; preserve
    explicit hourly evidence, the parent, unavailable data, and all quantities.
    """
    projected = {k:[{'code':r['code']} for r in rows] for k,rows in period.get('hourly',{}).items()}
    timing = period.get('timing',{})
    rows = projected.get('snow', [])
    if period.get('warningVersion') != 3 or len(rows) != 3 or not all(k in timing for k in ('snowStart','snowEnd')) or 'snow' not in period.get('layers',{}):
        return projected
    parent = unpack_packet(period['layers']['snow'],1,grid)
    code = np.stack([unpack_packet(row['code'],1,grid) for row in rows])
    start,end = (unpack_packet(timing[k],1,grid) for k in ('snowStart','snowEnd'))
    positive = (((parent>=1)&(parent<=5))|((parent>=11)&(parent<=15))|((parent>=21)&(parent<=25))|((parent>=31)&(parent<=35)))
    eligible = (code==254).all(axis=0)&positive&(start<end)&(end<=3)
    for i in range(3):
        outside = eligible&((i<start)|(i>=end))
        if np.any(outside):
            rows[i]['code'] = compact_pack(np.where(outside,0,code[i]).astype(np.uint8))
    return projected

def write_split_snapshot(data,path,mode,tile_size=64):
    # The map receives only the codes that it actually displays; all numeric
    # values and 48-hour local timing stay in small independently fetched tiles.
    g=data['grid'];tiles={};base={k:v for k,v in data.items() if k not in ('periods','terrain')}
    for y in range(0,g['ny'],tile_size):
        for x in range(0,g['nx'],tile_size):
            tg=dict(g,west=g['west']+x*g['step'],south=g['south']+y*g['step'],nx=min(tile_size,g['nx']-x),ny=min(tile_size,g['ny']-y))
            tiles[(x,y)]=dict(base,grid=tg,periods=[],tile=[x//tile_size,y//tile_size],mode=mode)
    def cut(packet,width):
        a=unpack_packet(packet,width,g)
        return {key:compact_pack(a[y:y+tile_size,x:x+tile_size]) for key in tiles for x,y in [key]}
    overview=[]
    for p in data['periods']:
        meta={k:v for k,v in p.items() if k not in ('layers','metrics','timing','hourly')}
        tp={key:dict(meta,layers={},metrics={},timing={},hourly={}) for key in tiles}
        for name,width in [('layers',1),('metrics',2),('timing',1)]:
            for k,packet in p.get(name,{}).items():
                for key,v in cut(packet,width).items():tp[key][name][k]=v
        for k,rows in p.get('hourly',{}).items():
            for key in tp:tp[key]['hourly'][k]=[{} for _ in rows]
            for i,row in enumerate(rows):
                for name,packet in row.items():
                    for key,v in cut(packet,1 if name=='code' else 2).items():tp[key]['hourly'][k][i][name]=v
        for key,tile in tiles.items():tile['periods'].append(tp[key])
        if mode=='watch' or p['start']<data['generated']+86400:
            overview.append(dict(meta,layers=p['layers'],hourly=overview_hourly_codes(p,g)))
    out=dict(base,periods=overview,terrain=data.get('terrain'),overview=True,tileSize=tile_size,detailEnd=data['periods'][-1]['end'] if data['periods'] else data['generated'])
    path.parent.mkdir(parents=True,exist_ok=True);detail=path.parent/'details';detail.mkdir(exist_ok=True)
    size=write_warning_payload(path,out,20*1024*1024,mode);maximum=0
    terrain_parts=cut(data['terrain'],2) if isinstance(data.get('terrain'),str) else {}
    for (x,y),tile in tiles.items():
        maximum=max(maximum,write_warning_payload(detail/f'{mode}-{x//tile_size}-{y//tile_size}.json.gz',tile,DETAIL_PACKET_LIMIT,mode,terrain_parts.get((x,y))))
    print('Mobile warning transport',mode,'overview bytes',size,'largest detail bytes',maximum,'tiles',len(tiles),flush=True)

def probe_ifs_manifest(branch,now):
    url=native_manifest_url(ROOT+branch+'/',now)
    if os.environ.get('WETTERNAH_WARNING_BUNDLE')=='1':
        # Apply the same bounded transient-error policy as normal manifest reads.
        # Keep exact bytes for bundle SHA256 binding, rather than re-reading a mutable ref.
        raw=read_bulk_bytes(url)
        return decode_packet(raw),{'_native_bytes':raw}
    return read(url),{}

def load_warning_model(spec,now,ends):
    name,branch,max_age=spec
    if spec!=('IFS','ifs-de',24):
        return load_model(name,branch,max_age,now,ends)
    primary=None; failure=None
    try:primary=load_model(name,branch,max_age,now,ends)
    except Exception as error:failure=error
    fallback='ifs-fallback-de'
    try:
        meta,manifest=probe_ifs_manifest(fallback,now);fallback_run=timestamp(meta['run'])
        if (meta['schema']==2 and meta['model']==name and meta.get('sourceProduct')==fallback and meta.get('sourceResolutionDegrees')==.25 and abs(meta['grid']['step']-.25)<1e-8
                and 0<=now-fallback_run<=max_age*3600 and meta['hours']==list(range(0,145,3))+list(range(150,361,6))
                and (primary is None or fallback_run>primary['run'])):
            model_handoff_log(name,'fallback_attempt',branch=fallback,primaryFailure=type(failure).__name__ if failure else 'newer_available')
            alternate=load_model(name,fallback,max_age,now,ends,require_complete=True,**manifest)
            if primary is None or alternate['run']>primary['run']:primary=alternate
    except Exception as error:model_handoff_log(name,'fallback_unavailable',branch=fallback,error=type(error).__name__)
    # Probe short metadata before downloading another full packet. Newer short
    # sources live separately; never subtract accumulation fields across runs.
    candidates=[];short_native=None;short_meta=None;short_failure=None
    try:
        m,manifest=probe_ifs_manifest('ifs-short-de',now)
        if valid_ifs_short_manifest(m,'ifs-short-de',now,max_age) and (primary is None or timestamp(m['run'])>primary.get('run',now)):
            short_meta=m;short_native=load_model(name,'ifs-short-de',max_age,now,ends,require_complete=True,**manifest)
    except Exception as error:short_failure=error
    # The legacy unbundled path has no bounded probe retry. Preserve its
    # existing native-short fallback; the bundle path already exhausted its
    # transient retry or rejected invalid metadata and waits for the next cycle.
    if primary is None and short_native is None and short_meta is None and os.environ.get('WETTERNAH_WARNING_BUNDLE')!='1':
        try:short_native=load_model(name,'ifs-short-de',max_age,now,ends,require_complete=True)
        except Exception as error:short_failure=error
    if short_native is not None:candidates.append(short_native)
    short_branch='ifs-short-fallback-de'
    try:
        m,manifest=probe_ifs_manifest(short_branch,now);run=timestamp(m['run'])
        native_horizon=max(short_meta['hours']) if short_meta is not None else None
        if (valid_ifs_short_manifest(m,short_branch,now,max_age) and (primary is None or run>primary.get('run',now))
                and (short_native is None or run>short_native.get('run',now) or (run==short_native.get('run') and native_horizon is not None and m['hours'][-1]>native_horizon))):
            model_handoff_log(name,'fallback_attempt',branch=short_branch,primaryFailure=type(short_failure).__name__ if short_failure else 'newer_or_extended_available')
            candidates.append(load_model(name,short_branch,max_age,now,ends,require_complete=True,**manifest))
    except Exception as error:model_handoff_log(name,'fallback_unavailable',branch=short_branch,error=type(error).__name__)
    if primary is not None:candidates.insert(0,primary)
    if not candidates:raise short_failure or failure or ValueError('No valid IFS source')
    # Preserve legacy caller contract: the main remains the representative if
    # present; alternates are consumed only through explicit per-window routing.
    return dict(candidates[0],**({'variants':candidates[1:]} if len(candidates)>1 else {}))

def expand_warning_sources(models):
    return [v for m in models for v in [m,*m.get('variants',[])]]

def optional_d2_snow_provenance(name,branch,m,native_bytes):
    # No extra read, no model vote or warning decision change. Only bind an
    # optional amount product to the exact already-read native manifest.
    if name!='ICON-D2' or branch!='icon-d2-de' or not isinstance(native_bytes,bytes):return {}
    try:
        p=m['snowEventLedger']
        if (p['product']!='native-d2-hourly-snow-proof-v1' or p['sourceProduct']!=branch or
            p['sourceMapGenerated']!=m['generated'] or p['sourceResolutionDegrees']!=.02 or
            p['path']!='snow-event/point-index.json' or p['hours']!=list(range(1,49)) or
            p['tileSize']!=64 or not re.fullmatch(r'[0-9a-f]{64}',p['indexSha256']) or
            not 0<p['compressedBytes']<=8*1024*1024 or decode_packet(native_bytes)!=m):return {}
        return {'snowLedgerSource':dict(sourceMapManifestSha256=hashlib.sha256(native_bytes).hexdigest())}
    except (KeyError,ValueError,TypeError):return {}


def source_summary(m):
    return {k:m[k] for k in ('model','run','step','sourceProduct') if k in m}

def eligible_ifs_warning_window(m,end):
    f=m['fields']
    return all((end,k) in f for k in ('temp2','gust','rainTotal')) and (end-10800,'rainTotal') in f

def warning_model_indices(models,end):
    ifs=[i for i,m in enumerate(models) if m['model']=='IFS']
    if len(ifs)<=1:return list(range(len(models)))
    # Prefer newest initialization, then native resolution for that same
    # initialization, but only within a complete single-product 3h window.
    eligible=[i for i in ifs if eligible_ifs_warning_window(models[i],end)]
    selected=min(eligible,key=lambda i:(-models[i]['run'],models[i]['step'])) if eligible else None
    return [i for i in range(len(models)) if i not in ifs or i==selected]

def log_quantitative_diagnostics(data,mode):
    try:
        from warning_quant_audit import log_audit
        log_audit(data,mode)
    except Exception as error:
        # Diagnostic failure is not a new global publication gate.
        print('warning-quantitative-audit unavailable',mode,type(error).__name__,flush=True)

def main():
    now=int(dt.datetime.now(dt.timezone.utc).timestamp());first=(now//10800+1)*10800;ends=list(range(first,now+96*3600+10800,10800))
    def get_model(spec):
        try:return load_warning_model(spec,now,ends)
        except Exception as e:print(spec[0],str(e),flush=True);return None
    with ThreadPoolExecutor(max_workers=3) as pool:models=expand_warning_sources([m for m in pool.map(get_model,MODELS) if m])
    if not models:raise RuntimeError('No usable model runs')
    import sys
    try:hail=load_hail(now,ends)
    except Exception as e:print('Hail product unavailable',str(e),flush=True);hail={}
    print('warning-http-budget '+json.dumps(warning_http_stats(),separators=(',',':')),flush=True)
    prepared=[prepare_events(m,ends) for m in models]
    data=build(now,models,ends,hail=hail,prepared=prepared,near_hours=48,compact=True);path=Path(sys.argv[1] if len(sys.argv)>1 else 'data/national-risks.json.gz');path.parent.mkdir(parents=True,exist_ok=True)
    log_quantitative_diagnostics(data,'risk')
    write_split_snapshot(data,path,'risk')
    used_sources={ (m['model'],m['run'],m.get('sourceProduct')):m for m in [*data['models'],*data.get('ifsSources',[])]}
    del data
    watch=build(now,models,ends,watch=True,hail=hail,prepared=prepared,compact=True)
    log_quantitative_diagnostics(watch,'watch')
    write_split_snapshot(watch,path.with_name('national-watches.json.gz'),'watch')
    used_sources.update({(m['model'],m['run'],m.get('sourceProduct')):m for m in [*watch['models'],*watch.get('ifsSources',[])]})
    del watch
    print('Regional forecast',[(m['model'],len(m['fields'])) for m in models],len(ends),'windows',path.stat().st_size,flush=True)
    if os.environ.get('WETTERNAH_WARNING_SHARD_CACHE'):
        try:
            from warning_bundle import cache_inventory
            complete={m['model'] for m in models}=={spec[0] for spec in MODELS} and all(m.get('cacheComplete') for m in models)
            inventory=cache_inventory(complete)
            if inventory is not None:
                marker=Path(os.environ['WETTERNAH_WARNING_CACHE_MARKER'])
                marker.write_text(json.dumps(inventory,separators=(',',':')))
                print('warning-shard-cache '+json.dumps(inventory,separators=(',',':')),flush=True)
        except Exception as error:
            print('warning-shard-cache unavailable',type(error).__name__,flush=True)
    for model in used_sources.values():
        model_handoff_log(model['model'],'warning_snapshot_built',run=model['run'],sourceProduct=model.get('sourceProduct'),step=model.get('step'),snapshotGenerated=now)

if __name__=='__main__':main()


