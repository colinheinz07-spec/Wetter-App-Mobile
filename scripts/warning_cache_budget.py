"""Optional free-tier source cache: no publication dependency, no paid expansion."""
import json,os,hashlib,pathlib,re,urllib.request

CAP=256*1024*1024
# Documented free allowance is 10 GB per repository. Keep at least 2 GB
# headroom; API is approximately five minutes delayed. Never change limits.
FREE_GUARD=8_000_000_000
PREFIX='wetternah-warning-v1-'

def inventory(root,marker):
    if root.is_symlink() or marker.is_symlink():return None
    d=json.loads(marker.read_text())
    if not re.fullmatch(r'[0-9a-f]{64}',d.get('key','')):return None
    if type(d.get('bytes')) is not int or not 0<d['bytes']<=CAP:return None
    entries=list(root.iterdir())
    if not entries or any(x.is_symlink() or not x.is_file() or not re.fullmatch(r'[0-9a-f]{64}\.zip',x.name) for x in entries):return None
    if sum(x.stat().st_size for x in entries)!=d['bytes'] or len(entries)!=d['shards']:return None
    if any(hashlib.sha256(x.read_bytes()).hexdigest()!=x.stem for x in entries):return None
    key=hashlib.sha256('\n'.join(sorted(x.stem for x in entries)).encode()).hexdigest()
    return d if key==d['key'] else None

def eligible(d,matched,usage):
    if not d or matched==PREFIX+d['key']:return False
    return type(usage) is int and 0<=usage and usage+d['bytes']+CAP<=FREE_GUARD

def main():
    tmp=pathlib.Path(os.environ['RUNNER_TEMP'])
    d=inventory(tmp/'wetternah-warning-shards',tmp/'wetternah-warning-inventory.json')
    if not d or os.environ.get('MATCHED_KEY')==PREFIX+d['key']:return
    repo=os.environ['GITHUB_REPOSITORY']
    if not re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+',repo):return
    request=urllib.request.Request('https://api.github.com/repos/'+repo+'/actions/cache/usage',headers={'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'WetterNah-cache-budget'})
    with urllib.request.urlopen(request,timeout=10) as r:
        raw=r.read(65537)
        if len(raw)>65536:return
        usage=json.loads(raw)
    if usage.get('full_name','').lower()!=repo.lower():return
    if not eligible(d,os.environ.get('MATCHED_KEY'),usage.get('active_caches_size_in_bytes')):return
    with open(os.environ['GITHUB_OUTPUT'],'a') as f:f.write('save=1\nkey='+PREFIX+d['key']+'\n')
    print('Optional source cache eligible:',d['bytes'],'bytes; repo usage:',usage['active_caches_size_in_bytes'])

if __name__=='__main__':
    try:main()
    except Exception as e:print('Optional source cache skipped:',type(e).__name__)
