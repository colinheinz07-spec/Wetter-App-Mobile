"""Roll out only the reviewed IST weather assets; keep the existing backend."""
import gzip, hashlib, io, json, math, os, pathlib, re, secrets, shutil, subprocess, sys, tempfile, time
from datetime import datetime, timezone
from urllib.request import Request, urlopen, HTTPRedirectHandler, build_opener
from urllib.error import HTTPError

WORKER='wetter-warning-preview'
ORIGIN='https://wetter-warning-preview.colinheinz07-f9f.workers.dev'
PRIOR='bb05d093-6487-4e8c-99c7-09d418a0115d'
PRIOR_UI_SOURCE='d685a576069a8ddcf56411e25b7b8a0f45ab9e8d'
PRIOR_SOURCE='c5b617bd3e56c07bcf3eb6d1f618bcb909600c40'
UI='52b6e534f45b4cbcf1262c4c1e0e2e42c2b8423a'
UI_TREE='3b75bbc91666a77bf56e8a1d9cb7950cd4925268'
VERSION=re.compile(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}')
LOCAL={'/assets/app.js':'assets/app.js','/assets/observations.js':'assets/observations.js','/assets/national-warnings.js':'assets/national-warnings.js','/':'index.html'}
FINGERPRINTED={'assets/app.js': ('assets/app.js?v=20261207-vorwarnzeiten', 'assets/app-ce48bf78514f.js'), 'assets/observations.js': ('assets/observations.js?v=20261207-nebelverlauf', 'assets/observations-09f783863692.js'), 'assets/national-warnings.js': ('assets/national-warnings.js?v=20261207-vorwarnzeiten', 'assets/national-warnings-c24c1525aa23.js')}
SAME={'/manifest.webmanifest':'manifest.webmanifest','/warning-sw.js':'warning-sw.js'}
for name in 'app-icon.svg base.css basemap.js geography.js hazards.js icon-d2-eps.js mobile-design.css national-map.svg national-warnings.css nowcast-worker.js satellite-timeline.js warning-push.js warning-terrain.js weather-icons.js'.split():
    f='assets/'+name
    SAME['/'+f]=f
CONFIG='/api/weather-push/config'
SYNOP='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/mobile-observed-surface/surface-observations.json.gz'

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs): return None

provider=build_opener(NoRedirect)

def require(ok, message):
    if not ok: raise RuntimeError(message)

def sha(b): return hashlib.sha256(b).hexdigest()

def active(rows):
    require(isinstance(rows,list) and rows,'Missing deployment history')
    d=max(rows,key=lambda x:x['created_on'])
    live=[v['version_id'] for v in d['versions'] if v['percentage']>0]
    require(len(live)==1 and VERSION.fullmatch(live[0]),'Another deployment is already in progress')
    require(sum(v['percentage'] for v in d['versions'])==100,'Unexpected traffic split')
    return d['id'],live[0]

def get_config(rec):
    b={x['name']:x for x in rec['resources']['bindings']}
    cfg={n:x['text'] for n,x in b.items() if x['type']=='plain_text'}
    require(cfg.get('PUSH_AUTOMATIC_ENABLED')=='false','Push is not paused on the chosen version')
    require(cfg.get('APP_ORIGIN')==ORIGIN and cfg.get('APP_URL')==ORIGIN+'/','Wrong app origin')
    require(b['PUSH_DB']['type']=='d1' and VERSION.fullmatch(b['PUSH_DB']['id']),'Expected D1 binding missing')
    require(b['PUSH_QUEUE']['type']=='queue' and b['PUSH_QUEUE']['queue_name']==WORKER+'-jobs','Wrong queue')
    require(b['VAPID_PRIVATE_KEY']['type']==b['VAPID_PUBLIC_KEY']['type']=='secret_text','Expected Web Push secrets missing')
    return b,cfg

def assert_same_bindings(prior, newer):
    p,pc=get_config(prior)
    n,nc=get_config(newer)
    require(p==n and pc==nc,'Worker bindings changed')
    keys=['compatibility_date','compatibility_flags','usage_model','assets']
    a=prior['resources']['script_runtime']
    b=newer['resources']['script_runtime']
    for k in keys:
        av,bv=a.get(k),b.get(k)
        if k=='assets':
            # Only serving configuration is comparable: the asset identifier must change.
            av,bv=(av or {}).get('config'),(bv or {}).get('config')
        require(av==bv,'Worker serving configuration changed: '+k)

def run_git(*args):
    return subprocess.check_output(['git',*args],stderr=subprocess.DEVNULL)

def public(path, version=None):
    h={'Cache-Control':'no-cache','Accept-Encoding':'identity',
       'User-Agent':'WetterNah-Release-Check/1.0','Accept':'*/*'}
    if path==CONFIG: h.update({'Origin':ORIGIN,'Accept':'application/json'})
    if version: h['Cloudflare-Workers-Version-Overrides']=WORKER+'="'+version+'"'
    url=ORIGIN+path+(('&' if '?' in path else '?')+'weather-smoke='+secrets.token_hex(8) if version else '')
    try:
        with urlopen(Request(url,headers=h),timeout=10) as r:
            require(r.status==200 and r.url.startswith(ORIGIN+'/'),'Smoke request unexpected: '+path)
            return r.read(5_000_000)
    except HTTPError as e:
        body=e.read(8192).decode('utf-8','replace').lower()
        msg='; site challenge' if 'cf-mitigated' in e.headers or 'just a moment' in body else ''
        raise RuntimeError('Public smoke GET '+path+' returned HTTP '+str(e.code)+msg) from None

def matching(expected, version=None, phase='live'):
    for path,digest in expected.items():
        for attempt in range(3):
            try:
                want=sha(public(path,version))
                require(want==digest,'digest '+want[:12]+' != '+digest[:12])
                break
            except (RuntimeError,OSError) as exc:
                if attempt==2:
                    detail=str(exc) if isinstance(exc,RuntimeError) else type(exc).__name__
                    raise RuntimeError(phase+' smoke failed for '+path+': '+detail) from None
                time.sleep(2)


def payload(*pairs): return {'strategy':'percentage','versions':[{'version_id':v,'percentage':p} for v,p in pairs]}

def validated_synop(packet, now):
    with gzip.GzipFile(fileobj=io.BytesIO(packet)) as stream:
        raw=stream.read(16_000_001)
    require(len(raw)<=16_000_000,'DWD SYNOP exceeds decoder cap')
    d=json.loads(raw)
    require(d['schema']==1 and d['product']=='DWD-SYNOP-observations'
            and type(d['generated']) is int and 0<=now-d['generated']<=3*3600
            and isinstance(d['rows'],list) and 0<len(d['rows'])<=80_000,
            'Invalid or stale DWD SYNOP packet')
    stations={}
    for row in d['rows']:
        vals=row.get('values',{})
        valid=row.get('time')
        point=tuple(row.get(k) for k in ('lon','lat','height'))
        vis=vals.get('visibility')
        if (type(valid) is not int or not 0<=now-valid<=90*60 or valid>d['generated']
            or not isinstance(row.get('id'),str) or not all(type(v) in (float,int) and math.isfinite(v) for v in point)
            or not (4<=point[0]<=17 and 46<=point[1]<=56)
            or type(vis) not in (float,int) or not math.isfinite(vis) or not 0<=vis<=100_000):
            continue
        stations[point]=max(valid,stations.get(point,0))
    require(len(stations)>=20,'DWD SYNOP has too few fresh independent visibility sites')
    return max(stations.values()),len(stations)


def live_data_ready():
    # The release consumes SYNOP visibility and does not change EPS code.
    # Exact asset checks still preserve the EPS client, warning and Push code.
    with provider.open(Request(SYNOP,headers={'Accept-Encoding':'identity'}),timeout=15) as response:
        require(response.status==200 and response.url==SYNOP,'SYNOP producer URL not ready')
        packet=response.read(2_500_001)
    require(len(packet)<=2_500_000,'DWD SYNOP packet exceeds bandwidth cap')
    valid,count=validated_synop(packet,int(time.time()))
    print('Public SYNOP data verified: '+datetime.fromtimestamp(valid,timezone.utc).isoformat()
          +'; '+str(count)+' distinct recent visibility sites')


def verify_reviewed_tree():
    require(re.fullmatch('[a-f0-9]{40}',UI_TREE),'Tree pin is not a full SHA-1')
    require(run_git('rev-parse',UI+'^{tree}').decode().strip()==UI_TREE,'Reviewed UI tree not present')
    require(run_git('diff','--name-only',PRIOR_UI_SOURCE,UI,'--','assets','index.html','manifest.webmanifest','warning-sw.js').decode().splitlines()==sorted(LOCAL.values()),
            'Scope exceeded: unexpected public asset change')



def fingerprint_bundle(read):
    html=read(UI,'index.html')
    old_assets={}
    new_assets={}
    for original,(reference,target) in FINGERPRINTED.items():
        content=read(UI,original)
        require(target.endswith('-'+sha(content)[:12]+'.js'),'Asset fingerprint changed')
        ref=reference.encode()
        require(html.count(ref)==1,'Expected precisely one reviewed asset reference')
        html=html.replace(ref,target.encode())
        old_assets[original]=read(PRIOR_UI_SOURCE,original)
        new_assets[target]=content
    return {'index.html':html,**old_assets,**new_assets}


def main(publish):
    key=os.environ.get('CLOUDFLARE_API_TOKEN','')
    account=os.environ.get('CLOUDFLARE_ACCOUNT_ID','')
    require(key and re.fullmatch('[a-f0-9]{32}',account),'Worker-scoped secret or account missing')
    verify_reviewed_tree()
    run_git('merge-base','--is-ancestor',UI,'HEAD')
    live_data_ready()
    base='https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/'+WORKER
    def api(path, body=None):
        data=json.dumps(body).encode() if body is not None else None
        req=Request(base+path,data=data,headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'})
        try:
            with provider.open(req,timeout=20) as r: v=json.load(r)
        except HTTPError as e:
            try: codes=','.join(str(x.get('code')) for x in json.load(e).get('errors',[]))
            except Exception: codes=''
            raise RuntimeError('Cloudflare '+('GET' if body is None else 'POST')+' '+path+' HTTP '+str(e.code)+' '+codes) from None
        require(v.get('success') is True,'Cloudflare rejected '+path)
        return v['result']
    def deployment(): return active(api('/deployments')['deployments'])
    start=deployment()
    require(start[1]==PRIOR,'Existing production version differs from reviewed rollback version')
    old=api('/versions/'+PRIOR)
    b,vars_=get_config(old)
    current={p:sha(public(p)) for p in (*LOCAL,*SAME,CONFIG)}
    require(sha(run_git('show',PRIOR_UI_SOURCE+':index.html'))==current['/'],'Public HTML is not the expected old build')
    for p,f in LOCAL.items(): require(sha(run_git('show',PRIOR_UI_SOURCE+':'+f))==current[p],'Public baseline asset differs: '+p)
    for p,f in SAME.items(): require(sha(run_git('show',UI+':'+f))==current[p],'Preserved asset differs: '+p)
    if not publish:
        print('Read-only preflight passed: scoped API access, unchanged production baseline and current SYNOP.')
        return
    candidate=PRIOR
    stage_id=None
    prod_id=None
    with tempfile.TemporaryDirectory(prefix='wetter-a18-') as name:
        d=pathlib.Path(name)
        w=d/'src'/'cloudflare'/'push'; w.mkdir(parents=True)
        a=d/'src'/'assets'; a.mkdir()
        (a/'national-warnings.js').write_bytes(run_git('show',PRIOR_SOURCE+':assets/national-warnings.js'))
        for f in ('worker.mjs','decisions.mjs'):
            (w/f).write_bytes(run_git('show',PRIOR_SOURCE+':cloudflare/push/'+f))
        runtime=pathlib.Path('cloudflare/push/node_modules').resolve()
        (w/'node_modules').symlink_to(runtime,target_is_directory=True)
        pub=d/'public'; pub.mkdir()
        git_files=run_git('ls-tree','-r','--name-only',UI,'--','assets','index.html','manifest.webmanifest','warning-sw.js').decode().splitlines()
        for f in git_files:
            path=pub/f;path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(run_git('show',UI+':'+f))
        for f,body in fingerprint_bundle(lambda ref,f:run_git('show',ref+':'+f)).items():
            (pub/f).write_bytes(body)
        (pub/'_headers').write_text('/*\n  X-Robots-Tag: noindex, nofollow\n')
        s=old['resources']['script_runtime']
        cfg={'name':WORKER,'main':'worker.mjs','compatibility_date':s['compatibility_date'],'compatibility_flags':s['compatibility_flags'],
             'keep_vars':True,'workers_dev':True,'preview_urls':False,'vars':vars_,
             'd1_databases':[{'binding':'PUSH_DB','database_name':WORKER,'database_id':b['PUSH_DB']['id']}],
             'queues':{'producers':[{'binding':'PUSH_QUEUE','queue':b['PUSH_QUEUE']['queue_name']}]},
             'ratelimits':[{'name':'PUSH_RATE_LIMITER','namespace_id':str(b['PUSH_RATE_LIMITER']['namespace_id']),'simple':b['PUSH_RATE_LIMITER']['simple']}],
             'assets':{'directory':'../../../public','run_worker_first':['/api/*']}}
        config=w/'wrangler.jsonc'
        config.write_text(json.dumps(cfg)); config.chmod(0o600)
        result=subprocess.run([str(runtime/'.bin'/'wrangler'),'versions','upload','--config',str(config),'--message','Reviewed fog and forecast warning display; unchanged backend'],cwd=w,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,timeout=110)
        if result.returncode:
            # Do not publish expanded Wrangler or provider logs, which may contain configuration.
            code=re.search(r'\[code:\s*(\d+)\]',result.stdout)
            raise RuntimeError('Wrangler upload failed'+(' (Cloudflare code '+code[1]+')' if code else ''))
        m=re.search(r'Worker Version ID:\s*('+VERSION.pattern+')',result.stdout)
        require(m,'Unable to verify uploaded version ID')
        candidate=m[1]
        assert_same_bindings(old,api('/versions/'+candidate))
        expected={p:sha((pub/f).read_bytes()) for p,f in LOCAL.items()}
        expected.update({'/'+f:sha((pub/f).read_bytes()) for f in (target for _,target in FINGERPRINTED.values())})
        expected.update({p:current[p] for p in (*SAME,CONFIG)})
        require(deployment()==start,'Production changed before staging')
        try:
            stage=api('/deployments',payload((PRIOR,100),(candidate,0)))
            stage_id=stage['id']
            require(deployment()==(stage_id,PRIOR),'Zero-traffic staging not confirmed')
            print('Checking parked version '+candidate+' at zero traffic',flush=True)
            matching(expected,candidate,phase='zero-traffic')
            require(deployment()==(stage_id,PRIOR),'Production changed before switch')
            prod=api('/deployments',payload((candidate,100),(PRIOR,0)))
            prod_id=prod['id']
            require(deployment()==(prod_id,candidate),'Production switch not confirmed')
            print('Checking public deployment '+prod_id,flush=True)
            matching(expected,phase='public')
            live_data_ready()
        except Exception as e:
            # Only roll back a version this run still owns; never overwrite another rollout.
            owner=deployment()
            if owner in [(stage_id,PRIOR),(prod_id,candidate)]:
                restored=api('/deployments',payload((PRIOR,100)))
                require(deployment()==(restored['id'],PRIOR),'Rollback could not be verified')
                matching(current,phase='rollback')
                print('Restored reviewed previous version '+PRIOR)
            elif owner[1]==candidate:
                print('Deployment state uncertain: manual rollback verification required')
            raise e
        print('Reviewed UI '+UI+' served by version '+candidate+' and deployment '+prod_id+'; push remains paused.')

def selftest():
    test=[{'id':'old','created_on':'1','versions':[{'version_id':PRIOR,'percentage':100}]},
          {'id':'new','created_on':'2','versions':payload((PRIOR,100),('0'*8+'-0000-0000-0000-'+'0'*12,0))['versions']}]
    assert active(test)==('new',PRIOR)
    test[1]['versions'][0]['percentage']=50;test[1]['versions'][1]['percentage']=50
    try: active(test)
    except RuntimeError: pass
    else: raise AssertionError('Multiple live versions were accepted')
    assert len(LOCAL)==4 and len(SAME)==16 and all(p.startswith('/') for p in (*LOCAL,*SAME,CONFIG))
    verify_reviewed_tree()
    bundle=fingerprint_bundle(lambda ref,f:run_git('show',ref+':'+f))
    for f,(_,target) in FINGERPRINTED.items():
        assert target.encode() in bundle['index.html']
        assert bundle[target]==run_git('show',UI+':'+f)
        assert bundle[f]==run_git('show',PRIOR_UI_SOURCE+':'+f)
        assert bundle[f]!=bundle[target]
    print('Release guard self-test passed: exact tree, fingerprinted assets, old page compatibility')

if __name__=='__main__':
    try:
        args=sys.argv[1:]
        require(args in (['--self-test'],['--check-access'],['--publish']), 'Choose --check-access, --self-test or --publish explicitly')
        selftest() if args==['--self-test'] else main(args==['--publish'])
    except Exception as e: print(str(e), file=sys.stderr);sys.exit(1)
