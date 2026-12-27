"""Publish only the isolated generated Doppler volume snapshot, not PCP.

Called by the existing Doppler workflow AFTER ordinary PCP publication.
The immutable snapshot pointer avoids index/tile publication races. Retain
still-current previous complete site volumes if the source temporarily fails;
never mix actual sweep times between volumes. Ref is lease-protected.
"""
import argparse,datetime as dt,json,re,subprocess,sys
from pathlib import Path
UTC=dt.timezone.utc
REF='refs/heads/doppler-volume-data'
SUBJECT='Generated Doppler VRADH volume snapshot'
SITES='asb boo drs eis ess fbg fld hnr isn mem neu nhb oft pro ros tur umd'.split()

def stamp(t):return dt.datetime.fromisoformat(t.replace('Z','+00:00'))
def validate_site(s):
    if s.get('site') not in SITES or not isinstance(s.get('sweeps'),list) or len(s['sweeps'])!=10:raise ValueError('invalid site manifest')
    cycle=stamp(s['cycle']);prefix=s['site']+'-'+s['cycle'].replace(':','').replace('-','')
    if cycle.tzinfo is None or cycle.second or cycle.minute%5:raise ValueError('invalid volume cycle')
    for i,f in enumerate(s['sweeps']):
        if f['index']!=i or f['file']!=f'{prefix}-{i:02}.json.gz' or not re.fullmatch('[a-f0-9]{64}',f['sha256']) or not 1<=f['bytes']<=10_000_000:raise ValueError('invalid sweep manifest')
        a,b=stamp(f['start']),stamp(f['end'])
        if not cycle<=a<b<=cycle+dt.timedelta(minutes=5):raise ValueError('invalid sweep time')
        if i and stamp(s['sweeps'][i-1]['end'])>a:raise ValueError('overlapping sweep time')
    return s

def validate_index(index):
    if index.get('schema')!=1 or index.get('product')!='DWD-VRADH-volume' or not isinstance(index.get('sites'),list):raise ValueError('wrong generated product')
    sites=[validate_site(s) for s in index['sites']]
    if len({s['site'] for s in sites})!=len(sites):raise ValueError('duplicate site')
    return sites

def select(new,previous,now):
    """Pure selection; returns [(site,origin)] without replacing a newer cycle."""
    selected={}
    if previous:
        for s in validate_index(previous):
            end=stamp(s['sweeps'][-1]['end'])
            if dt.timedelta(0)<=now-end<=dt.timedelta(minutes=15):selected[s['site']]=(s,'previous')
    for s in validate_index(new):
        end=stamp(s['sweeps'][-1]['end'])
        if not dt.timedelta(0)<=now-end<=dt.timedelta(minutes=15):continue
        old=selected.get(s['site'])
        if old is None or stamp(s['cycle'])>stamp(old[0]['cycle']):selected[s['site']]=(s,'new')
    return [selected[k] for k in sorted(selected)]

def git(*args,data=None):
    return subprocess.check_output(['git',*args],input=data).decode().strip()

def publish(out,now=None):
    new=json.loads((out/'index.json').read_text())
    remote=git('ls-remote','--heads','origin',REF)
    previous=remote.split()[0] if remote else ''
    prior=None
    if previous:
        if not re.fullmatch('[a-f0-9]{40}',previous):raise ValueError('invalid branch ref')
        git('fetch','--depth=1','origin',previous)
        if git('log','-1','--format=%s',previous)!=SUBJECT:raise ValueError('not our exact generated branch')
        prior=json.loads(git('show',previous+':index.json'))
    chosen=select(new,prior,now or dt.datetime.now(UTC))
    cache=out/'partial-volume.json.gz'
    cache_blob=None
    if cache.exists():
        if cache.stat().st_size>12_000_000:raise ValueError('partial cache exceeds cap')
        cache_blob=git('hash-object','-w',str(cache))
    new_complete=any(origin=='new' for _,origin in chosen)
    if not new_complete and previous:
        # A partial recovery is not a new complete meteorological snapshot.
        # Keep the existing index, sweep blobs and immutable pointer byte for
        # byte, even when all prior sweeps have aged out. Their original
        # timestamps still identify age; the frontend rejects stale sweeps.
        # Persist only a changed cache in the mutable publication wrapper.
        if cache_blob is None:
            print('No newer complete usable volume; preserving publication');return
        rows=git('ls-tree',previous).splitlines()
        cache_row=f'100644 blob {cache_blob}\tpartial-volume.json.gz'
        if cache_row in rows:
            print('No newer complete volume or changed partial cache; preserving publication');return
        rows=[r for r in rows if not r.endswith('\tpartial-volume.json.gz')]
        rows.append(cache_row)
        tree=git('mktree',data=('\n'.join(sorted(rows))+'\n').encode())
        commit=git('commit-tree',tree,'-p',previous,'-m',SUBJECT)
        git('push','--force-with-lease='+REF+':'+previous,'origin',commit+':'+REF)
        print('Persisted changed partial cache; existing complete snapshot and data times unchanged');return
    if not new_complete and cache_blob is None:
        print('No verified complete or partial volume; preserving publication');return
    rows=[]
    for site,origin in chosen:
        for f in site['sweeps']:
            filename=f['file']
            if origin=='new':
                path=out/filename
                if path.stat().st_size!=f['bytes']:raise ValueError('wrong file size')
                import hashlib
                if hashlib.sha256(path.read_bytes()).hexdigest()!=f['sha256']:raise ValueError('wrong sweep file hash')
                blob=git('hash-object','-w',str(path))
            else:blob=git('rev-parse',previous+':'+filename)
            rows.append(f'100644 blob {blob}\t{filename}')
    names={s['site'] for s,_ in chosen}
    idx=dict(schema=1,product='DWD-VRADH-volume',completeSites=len(names),expectedSites=len(SITES),unavailableSites=sorted(set(SITES)-names),retainedSites=sorted(s['site'] for s,o in chosen if o=='previous'),sites=[s for s,_ in chosen])
    content=json.dumps(idx,separators=(',',':'),allow_nan=False).encode()
    blob=git('hash-object','-w','--stdin',data=content);rows.append(f'100644 blob {blob}\tindex.json')
    if cache_blob is not None:
        rows.append(f'100644 blob {cache_blob}\tpartial-volume.json.gz')
    tree=git('mktree',data=('\n'.join(sorted(rows))+'\n').encode())
    snap=git('commit-tree',tree,'-m',SUBJECT)
    pointer=json.dumps(dict(schema=1,product='DWD-VRADH-volume',snapshot=snap),separators=(',',':')).encode()
    b=git('hash-object','-w','--stdin',data=pointer);rows.append(f'100644 blob {b}\tpublication.json')
    tree=git('mktree',data=('\n'.join(sorted(rows))+'\n').encode())
    commit=git('commit-tree',tree,'-p',snap,'-m',SUBJECT)
    git('push','--force-with-lease='+REF+':'+previous,'origin',commit+':'+REF)
    print(f'Published {len(names)} complete site volumes; snapshot {snap}')

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('out',type=Path);publish(a.parse_args().out)

