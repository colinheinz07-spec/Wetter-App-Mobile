"""Offline causal replay contract (draft). No network, no app code, no thresholds.
The caller predeclares independent evaluation units and prediction support.
This module validates the evidence and scores qualified binary pairs only.
"""
from datetime import datetime
from hashlib import sha256
from collections import Counter, defaultdict
import re


def utc(s):
    if not isinstance(s,str) or not re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z',s):
        raise ValueError('explicit UTC timestamp required')
    return datetime.fromisoformat(s.replace('Z','+00:00'))


def input_at(row, payload, cutoff):
    """Strictly retain original packet bytes/times, never rewrite generated.
    availableAt means first provable app-facing publication or receipt, *not*
    a reconstructed validity or generated timestamp. A ref alone isn't proof.
    """
    required=('source','immutableRef','sha256','kind','validStart','validEnd',
              'issuedAt','availableAt','availabilityEvidence')
    if any(not row.get(k) for k in required): return 'unproven-availability'
    if not re.fullmatch(r'[0-9a-f]{64}',row['sha256']) or sha256(payload).hexdigest()!=row['sha256']:
        return 'hash-mismatch'
    a,b=utc(row['validStart']),utc(row['validEnd']);i,p,c=utc(row['issuedAt']),utc(row['availableAt']),utc(cutoff)
    if b<a or p<i: return 'invalid-time-order'
    if row['availabilityEvidence'] not in ('recorded-receipt','verified-publication'): return 'unproven-availability'
    if p>c: return 'not-yet-available'
    if row['kind']=='observation':
        if b>c or b>i: return 'future-observation'
    elif row['kind']=='forecast':
        if i>c: return 'future-issue'
    else: return 'invalid-kind'
    return 'eligible'


def score(rows):
    """Predeclared matched point/window/threshold cases; not an event matcher.
    Forecast and independent observation evidence are validated upstream. A
    negative requires complete observed coverage for that precise support.
    Null/ambiguous/missing forecast excluded, with counts by stratum.
    Do not mix risks or raw rate hints with warning actions.
    """
    groups=defaultdict(Counter);seen=set()
    for r in rows:
        if not all(r.get(k) is not None for k in ('caseId','hazard','level','region','regime','supportId','windowStart','windowEnd','metricUnit','levelCriterion')):
            raise ValueError('missing declared evaluation unit')
        if not 1<=r['level']<=5: raise ValueError('level')
        if r['levelCriterion'] not in ('exact','at-or-above'): raise ValueError('level criterion')
        if utc(r['windowEnd'])<=utc(r['windowStart']): raise ValueError('evaluation window')
        if r['caseId'] in seen: raise ValueError('duplicate case')
        seen.add(r['caseId'])
        key=(r['hazard'],r['level'],r['levelCriterion'],r['region'],r['regime'],r['metricUnit']);s=groups[key];s['declared']+=1
        if r.get('truth')=='ambiguous': s['ambiguous_truth']+=1;continue
        if r.get('truth') not in ('positive','negative') or not r.get('independentTruth') or not r.get('truthCoverageComplete'):
            s['missing_or_nonindependent_truth']+=1;continue
        if r.get('prediction') not in ('warning','no-warning') or r.get('predictionEvidence')!='eligible' or any(r.get('prediction'+k[0].upper()+k[1:])!=r[k] for k in ('supportId','windowStart','windowEnd','metricUnit','levelCriterion')):
            s['missing_or_incompatible_prediction']+=1;continue
        s[{('positive','warning'):'hit',('negative','warning'):'false_alarm',('positive','no-warning'):'miss',('negative','no-warning'):'correct_negative'}[(r['truth'],r['prediction'])]]+=1
    result={}
    div=lambda a,b:a/b if b else None
    for k,s in groups.items():
        h,f,m,n=[s[x] for x in ('hit','false_alarm','miss','correct_negative')]
        result[k]={**s,'qualified':h+f+m+n,'POD':div(h,h+m),'FAR':div(f,h+f),'CSI':div(h,h+f+m),'pairCoverage':div(h+f+m+n,s['declared'])}
    return result
