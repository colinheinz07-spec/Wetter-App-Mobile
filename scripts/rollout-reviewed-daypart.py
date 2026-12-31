"""Roll out reviewed main UI assets, preserving existing worker backend and bindings."""
import gzip, hashlib, io, json, os, pathlib, re, secrets, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from urllib.request import Request, urlopen, HTTPRedirectHandler, build_opener
from urllib.error import HTTPError

WORKER='wetter-warning-preview'
ORIGIN='https://wetter-warning-preview.colinheinz07-f9f.workers.dev'
PRIOR_PREFIX='5eb4732f-63c6-43be-a893-2372d227ede7'
PRIOR_UI_SOURCE='60abfaf28ef4053bbf40914cf73e6f16f93a1889'
PRIOR_SOURCE='c5b617bd3e56c07bcf3eb6d1f618bcb909600c40'
UI='4f389c22b6fa12ca94bde0a26138899857dedf5d'
UI_TREE='7752749b55c6749ac550392be6517afeaf960b15'
VERSION=re.compile(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}')
PREVIOUS_CHANGED=('app.js','mobile-design.css','national-warnings.js','observations.js','satellite-timeline.js','weather-icons.js','warning-terrain.js')
CHANGED=(*PREVIOUS_CHANGED,'national-warnings.css')
# Browser worker is referenced by app.js, not directly by index.html.
WORKER_ASSETS=('nowcast-worker.js',)
LOCAL={'/'+('assets/'+name):'assets/'+name for name in (*CHANGED,*WORKER_ASSETS)}
LOCAL['/']='index.html'
NEW={}
SAME={'/manifest.webmanifest':'manifest.webmanifest','/warning-sw.js':'warning-sw.js'}
for name in 'app-icon.svg base.css basemap.js geography.js hazards.js icon-d2-eps.js observations.js mobile-design.css national-map.svg national-warnings.js national-warnings.css nowcast-worker.js satellite-timeline.js warning-push.js warning-terrain.js weather-icons.js'.split():
    f='assets/'+name
    if name not in (*CHANGED,*WORKER_ASSETS): SAME['/'+f]=f
CONFIG='/api/weather-push/config'
OPERA='https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/mobile-radar-opera-wide/opera-wide.json.gz'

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

def matching(expected, version=None, *, own=None, timeout=90,
             fetch=public, clock=time.monotonic, pause=time.sleep):
    # A Cloudflare version override may be ignored until that edge receives
    # the deployment. Never accept partial or stale bytes, even transiently.
    # Require two complete consecutive snapshots; log only paths and hashes.
    end=clock()+timeout
    stable=0
    attempt=0
    def check(item):
        path,digest=item
        try:
            actual=sha(fetch(path,version))
            if actual!=digest: return path,digest,actual
        except (RuntimeError,OSError) as exc:
            return path,digest,'request-failed:'+type(exc).__name__
        return None
    while True:
        attempt+=1
        if own is not None: own()
        with ThreadPoolExecutor(max_workers=4) as pool:
            failures=[v for v in pool.map(check,expected.items()) if v is not None]
        if own is not None: own()
        if failures:
            stable=0
            for path,digest,actual in failures:
                print(f'Smoke attempt {attempt} version={version or "active"} {path} expected={digest} actual={actual}',flush=True)
        else:
            stable+=1
            print(f'Smoke attempt {attempt} version={version or "active"} all {len(expected)} byte hashes matched ({stable}/2)',flush=True)
            if stable==2: return
        if clock()+5>end:
            raise RuntimeError('Smoke verification failed: '+(', '.join(v[0] for v in failures) if failures else 'second complete pass not confirmed'))
        pause(5)

def payload(*pairs): return {'strategy':'percentage','versions':[{'version_id':v,'percentage':p} for v,p in pairs]}

def live_data_ready():
    with provider.open(Request(OPERA,headers={'Accept-Encoding':'identity'}),timeout=15) as response:
        require(response.status==200 and response.url==OPERA,'OPERA producer URL not ready')
        packet=response.read(500001)
    require(len(packet)<=500000,'OPERA packet exceeds bandwidth cap')
    with gzip.GzipFile(fileobj=io.BytesIO(packet)) as stream:
        raw=stream.read(3600001)
    require(len(raw)<=3600000,'OPERA packet exceeds decoder cap')
    d=json.loads(raw)
    require(d['schema']==1 and d['product']=='OPERA-RATE-WIDE' and d['nativeSpacingM']==2000
            and d['grid']['nx']==1451 and d['grid']['ny']==751,'Wrong OPERA product')
    age=(datetime.now(timezone.utc)-datetime.fromisoformat(d['time'])).total_seconds()
    require(age>=0,'OPERA source measurement is in the future')
    print('OPERA source measurement: '+d['time']+'; 2 km native')
    if age>20*60:
        print('OPERA Europe overlay: last packet is stale; verified UI keeps it hidden until fresh data arrive')
    else:
        print('OPERA Europe overlay: live packet meets the 20-minute data limit')

def verify_reviewed_tree():
    require(re.fullmatch('[a-f0-9]{40}',UI_TREE),'Tree pin is not a full SHA-1')
    require(run_git('rev-parse',UI+'^{tree}').decode().strip()==UI_TREE,'Reviewed UI tree not present')
    require(run_git('diff','--name-only',PRIOR_UI_SOURCE,UI,'--','assets','index.html','manifest.webmanifest','warning-sw.js').decode().splitlines()==['assets/app.js','assets/mobile-design.css','assets/national-warnings.css','assets/national-warnings.js','index.html'],
            'Public UI scope differed from reviewed warning and forecast map improvements')
    require(not run_git('diff','--name-only',UI,'HEAD','--','assets','index.html','manifest.webmanifest','warning-sw.js').strip(),'Main does not contain exactly the reviewed public UI (or newer change needs review)')
    html=run_git('show',UI+':index.html')
    render_html(html,{name:run_git('show',UI+':assets/'+name) for name in CHANGED})
    app=run_git('show',UI+':assets/app.js')
    for name in WORKER_ASSETS:
        token=sha(run_git('show',UI+':assets/'+name))[:16]
        require(app.count(('assets/'+name+'?v='+token).encode())==1,'Versioned browser worker not pinned to exact bytes: '+name)


def render_html(html, changed, names=CHANGED):
    require(set(changed)==set(names),'Unexpected asset set')
    for name in names:
        token=sha(changed[name])[:16].encode()
        pattern=rb'(assets/'+re.escape(name.encode())+rb'\?v=)[^"\s]+'
        html,n=re.subn(pattern,lambda m:m.group(1)+token,html)
        require(n==1,'Versioned reference missing or repeated: '+name)
    return html


def verify_prior_assets(current):
    # The published HTML contains rendered content-hash query parameters; unlike
    # the seven referenced JS/CSS files it must not be compared with raw Git bytes.
    html=run_git('show',PRIOR_UI_SOURCE+':index.html')
    assets={name:run_git('show',PRIOR_UI_SOURCE+':assets/'+name) for name in CHANGED}
    require(sha(render_html(html,{n:assets[n] for n in PREVIOUS_CHANGED},PREVIOUS_CHANGED))==current['/'],'Public HTML is not the expected old build')
    for name in CHANGED:
        path='/assets/'+name
        require(sha(assets[name])==current[path],'Public baseline asset differs: '+path)
    for name in WORKER_ASSETS:
        path='/assets/'+name
        require(sha(run_git('show',PRIOR_UI_SOURCE+':assets/'+name))==current[path],'Public baseline browser worker differs: '+path)

def uploaded_version_metadata(api, candidate, prior, *, pause=time.sleep):
    require(isinstance(candidate,str) and VERSION.fullmatch(candidate) and candidate!=prior,
            'New upload candidate identity is invalid')
    path='/versions/'+candidate
    for attempt in range(4):
        try:
            record=api(path)
        except RuntimeError as err:
            # Retry only the exact newly uploaded version metadata 404. Any
            # permission, wrong ID, or other error remains a hard stop.
            if str(err)!=f'Cloudflare GET {path} HTTP 404 100146' or attempt==3: raise
            print(f'Waiting for the exact uploaded version metadata ({attempt+1}/3)',flush=True)
            pause((3,10,20)[attempt])
            continue
        require(isinstance(record,dict) and record.get('id')==candidate,
                'New upload version metadata identity mismatch')
        return record

def main():
    key=os.environ.get('CLOUDFLARE_API_TOKEN','')
    account=os.environ.get('CLOUDFLARE_ACCOUNT_ID','')
    require(key and re.fullmatch('[a-f0-9]{32}',account),'Worker-scoped secret or account missing')
    verify_reviewed_tree()
    # The current live release is a reviewed side branch, not an ancestor of main.
    # Compare exact pinned trees and actual deployed byte hashes instead of ancestry.
    # A provider outage must not hold back a verified unrelated UI correction.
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
    PRIOR=start[1]
    require(PRIOR==PRIOR_PREFIX,'Existing production version differs from reviewed rollback version')
    old=api('/versions/'+PRIOR)
    b,vars_=get_config(old)
    current={p:sha(public(p)) for p in (*LOCAL,*SAME,CONFIG)}
    verify_prior_assets(current)
    for p,f in SAME.items(): require(sha(run_git('show',UI+':'+f))==current[p],'Preserved asset differs: '+p)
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
        (pub/'index.html').write_bytes(render_html((pub/'index.html').read_bytes(),{n:(pub/'assets'/n).read_bytes() for n in CHANGED}))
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
        result=subprocess.run([str(runtime/'.bin'/'wrangler'),'versions','upload','--config',str(config),'--message','Reviewed storm tracking, nowcast phase, model maps; unchanged Worker backend'],cwd=w,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,timeout=110)
        if result.returncode:
            # Do not publish expanded Wrangler or provider logs, which may contain configuration.
            code=re.search(r'\[code:\s*(\d+)\]',result.stdout)
            raise RuntimeError('Wrangler upload failed'+(' (Cloudflare code '+code[1]+')' if code else ''))
        m=re.search(r'Worker Version ID:\s*('+VERSION.pattern+')',result.stdout)
        require(m,'Unable to verify uploaded version ID')
        candidate=m[1]
        print('New uploaded candidate ID '+candidate,flush=True)
        assert_same_bindings(old,uploaded_version_metadata(api,candidate,PRIOR))
        expected={p:sha((pub/f).read_bytes()) for p,f in (LOCAL|NEW).items()}
        expected.update({p:current[p] for p in (*SAME,CONFIG)})
        versioned={ '/assets/'+n+'?v='+expected['/assets/'+n][:16]:expected['/assets/'+n] for n in (*CHANGED,*WORKER_ASSETS) }
        require(deployment()==start,'Production changed before staging')
        try:
            stage=api('/deployments',payload((PRIOR,100),(candidate,0)))
            stage_id=stage['id']
            require(deployment()==(stage_id,PRIOR),'Zero-traffic staging not confirmed')
            def stage_owned(): require(deployment()==(stage_id,PRIOR),'Production changed during staging')
            matching({**expected,**versioned},candidate,own=stage_owned)
            require(deployment()==(stage_id,PRIOR),'Production changed before switch')
            prod=api('/deployments',payload((candidate,100),(PRIOR,0)))
            prod_id=prod['id']
            require(deployment()==(prod_id,candidate),'Production switch not confirmed')
            def prod_owned(): require(deployment()==(prod_id,candidate),'Production changed during verification')
            matching({**expected,**versioned},own=prod_owned)
        except Exception as e:
            # Only roll back a version this run still owns; never overwrite another rollout.
            owner=deployment()
            if owner in [(stage_id,PRIOR),(prod_id,candidate)]:
                restored=api('/deployments',payload((PRIOR,100)))
                require(deployment()==(restored['id'],PRIOR),'Rollback could not be verified')
                matching(current,timeout=60)
                print('Restored reviewed previous version '+PRIOR)
            elif owner[1]==candidate:
                print('Deployment state uncertain: manual rollback verification required')
            raise e
        print('Reviewed UI '+UI+' served by version '+candidate+' and deployment '+prod_id+'; push remains paused.')

def selftest():
    PRIOR=PRIOR_PREFIX
    test=[{'id':'old','created_on':'1','versions':[{'version_id':PRIOR,'percentage':100}]},
          {'id':'new','created_on':'2','versions':payload((PRIOR,100),('0'*8+'-0000-0000-0000-'+'0'*12,0))['versions']}]
    assert active(test)==('new',PRIOR)
    test[1]['versions'][0]['percentage']=50;test[1]['versions'][1]['percentage']=50
    try: active(test)
    except RuntimeError: pass
    else: raise AssertionError('Multiple live versions were accepted')
    assert len(LOCAL)==10 and len(SAME)==10 and all(p.startswith('/') for p in (*LOCAL,*NEW,*SAME,CONFIG))
    verify_reviewed_tree()
    assets={name:run_git('show',PRIOR_UI_SOURCE+':assets/'+name) for name in CHANGED}
    expected={'/assets/'+name:sha(content) for name,content in assets.items()}
    expected['/']=sha(render_html(run_git('show',PRIOR_UI_SOURCE+':index.html'),{n:assets[n] for n in PREVIOUS_CHANGED},PREVIOUS_CHANGED))
    expected.update({'/assets/'+name:sha(run_git('show',PRIOR_UI_SOURCE+':assets/'+name)) for name in WORKER_ASSETS})
    verify_prior_assets(expected)
    for name in expected:
        wrong={**expected,name:'0'*64}
        try: verify_prior_assets(wrong)
        except RuntimeError: pass
        else: raise AssertionError('Changed baseline was accepted: '+name)
    # Delayed edge propagation: stale bytes must never count as a pass and
    # a subsequent complete two-pass read is required before promotion.
    logical=[0.]
    attempts={}
    def wait(seconds):logical[0]+=seconds
    def delayed(path,version):
        attempts[path]=attempts.get(path,0)+1
        return b'old' if path=='/b' and attempts[path]<=3 else path.encode()
    expected={p:sha(p.encode()) for p in ('/a','/b')}
    matching(expected,'candidate',fetch=delayed,clock=lambda:logical[0],pause=wait,timeout=40)
    assert attempts=={'/a':5,'/b':5}
    logical[0]=0
    try: matching(expected,'candidate',fetch=lambda p,v:b'wrong',clock=lambda:logical[0],pause=wait,timeout=10)
    except RuntimeError as err: assert 'Smoke verification failed' in str(err)
    else: raise AssertionError('Persistent wrong bytes accepted')
    logical[0]=0
    gate=[0]
    def stolen():
        gate[0]+=1
        if gate[0]>1:raise RuntimeError('Production changed during staging')
    try: matching(expected,'candidate',own=stolen,fetch=lambda p,v:p.encode(),clock=lambda:logical[0],pause=wait,timeout=20)
    except RuntimeError as err: assert 'Production changed' in str(err)
    else: raise AssertionError('Unowned deployment accepted')
    # Read-only recovery tests: exact ID, bounded 404s; no duplicate upload.
    new_candidate='11111111-2222-4333-8444-555555555555'
    requested=[]; sleeps=[]
    def transient(path):
        requested.append(path)
        if len(requested)<3: raise RuntimeError(f'Cloudflare GET {path} HTTP 404 100146')
        return {'id':new_candidate}
    assert uploaded_version_metadata(transient,new_candidate,PRIOR,pause=sleeps.append)=={'id':new_candidate}
    assert requested==['/versions/'+new_candidate]*3 and sleeps==[3,10]
    for err in (404,403):
        requested=[]; sleeps=[]
        def failing(path):
            requested.append(path)
            raise RuntimeError(f'Cloudflare GET {path} HTTP {err} '+('100146' if err==404 else '10000'))
        try: uploaded_version_metadata(failing,new_candidate,PRIOR,pause=sleeps.append)
        except RuntimeError: pass
        else: raise AssertionError('Unavailable version accepted')
        assert len(requested)==(4 if err==404 else 1)
        assert sleeps==([3,10,20] if err==404 else [])
    for wrong in (PRIOR,'other'):
        try: uploaded_version_metadata(lambda _: {'id':wrong},new_candidate,PRIOR,pause=lambda _:None)
        except RuntimeError: pass
        else: raise AssertionError('Wrong version metadata accepted')
    try: uploaded_version_metadata(lambda _:None,PRIOR,PRIOR,pause=lambda _:None)
    except RuntimeError: pass
    else: raise AssertionError('Wrong recovery candidate accepted')
    print('Release guard self-test passed: exact reviewed tree, five exact changed public source paths, exact browser-worker hash, unchanged server runtime (no network)')

if __name__=='__main__':
    try: selftest() if sys.argv[1:]==['--self-test'] else main()
    except Exception as e: print(str(e), file=sys.stderr);sys.exit(1)
