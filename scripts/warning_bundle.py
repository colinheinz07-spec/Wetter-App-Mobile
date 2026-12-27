"""Read exact native field packets via generation-scoped, bounded ZIP shards."""
import hashlib,io,json,math,re,threading,zipfile,time,urllib.error,os,pathlib,tempfile

MAX_SHARD=8*1024*1024
# GitHub raw returned Backend.max_conn reached across independent models
# for more than eight seconds in a real cycle; the short retries exhausted
# during that same outage. Wait longer only for this known backend condition.
# This replaces the existing retry delay, not the retry budget. No shared gate.
def backend_max_conn(error):
    return isinstance(error,urllib.error.HTTPError) and error.code==503 and str(error.reason).strip().lower()=='backend.max_conn reached'

def read_timeout(error):
    # A stalled exact shard read is retryable; other IO/corruption failures
    # and provider HTTP errors retain their existing handling.
    return isinstance(error,TimeoutError) or isinstance(error,urllib.error.URLError) and isinstance(error.reason,TimeoutError)

def warning_retry_delay(error):
    if not isinstance(error,urllib.error.HTTPError) or error.code not in (429,502,503,504):return None
    raw=error.headers.get('Retry-After') if error.headers else None
    try:delay=float(raw) if raw is not None else 3
    except (ValueError,TypeError):return None
    if not math.isfinite(delay) or delay<0:return None
    delay=max(1,delay)
    if backend_max_conn(error):delay=max(delay,12)
    return delay if delay<=15 else None

# Cache hits are allowed only after a freshly retrieved native manifest and
# bundle index have established generation, exact byte length and digest. A
# cache cannot supply source metadata, timestamps, or override admission.
# Limit the total raw payload retained on each runner (including cache restores).
CACHE_LIMIT=256*1024*1024
_cache_lock=threading.Lock()

def cache_path(digest):
    root=os.environ.get('WETTERNAH_WARNING_SHARD_CACHE')
    if not root or not re.fullmatch(r'[0-9a-f]{64}',digest):return None
    directory=pathlib.Path(root)
    if directory.is_symlink():return None
    return directory/(digest+'.zip')

def valid_shard_bytes(b,s):
    return len(b)==s['bytes'] and hashlib.sha256(b).hexdigest()==s['sha256']

# Only these locally validated files can be retained as a new cache.
_cache_used=set()

def cached_shard(s):
    path=cache_path(s['sha256'])
    if path is None:return None
    with _cache_lock:
        try:
            if path.is_symlink() or path.stat().st_size!=s['bytes']:return None
            b=path.read_bytes()
            if not valid_shard_bytes(b,s):return None
            os.utime(path,None,follow_symlinks=False)
            return b
        except OSError:return None

def cache_entries(directory):
    return [x for x in directory.glob('*.zip') if re.fullmatch(r'[0-9a-f]{64}\.zip',x.name) and not x.is_symlink() and x.is_file()]

def persist_shard(s,b):
    # Called after ZIP inventory verification; verify hash again before any write.
    path=cache_path(s['sha256'])
    if path is None or not valid_shard_bytes(b,s) or len(b)>CACHE_LIMIT:return
    with _cache_lock:
        try:
            path.parent.mkdir(parents=True,exist_ok=True)
            if path.parent.is_symlink():return
            entries=cache_entries(path.parent)
            sizes={x:x.stat().st_size for x in entries}
            total=sum(sizes.values())-sizes.get(path,0)
            # Evict unused old bytes first. Bytes already verified by this run
            # remain on disk, unless the current working set itself exceeds cap.
            for x in sorted((x for x in entries if x!=path and x.stem not in _cache_used),key=lambda x:(x.stat().st_mtime_ns,x.name)):
                if total+len(b)<=CACHE_LIMIT:break
                x.unlink();total-=sizes[x]
            if total+len(b)>CACHE_LIMIT:return
            with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as f:
                f.write(b);tmp=f.name
            try:os.replace(tmp,path)
            finally:
                if os.path.exists(tmp):os.unlink(tmp)
        except OSError:return

def record_validated_shard(s):
    if cache_path(s['sha256']) is not None:
        with _cache_lock:_cache_used.add(s['sha256'])

def cache_inventory(complete):
    # No partial generation or stale/unvalidated bytes are eligible for saving.
    if not complete or not _cache_used:return None
    path=cache_path(next(iter(_cache_used)))
    if path is None:return None
    with _cache_lock:
        try:
            entries=cache_entries(path.parent)
            valid={x.stem:x for x in entries if x.stem in _cache_used}
            if set(valid)!=_cache_used:return None
            total=0
            for digest,x in valid.items():
                b=x.read_bytes();total+=len(b)
                if total>CACHE_LIMIT or hashlib.sha256(b).hexdigest()!=digest:return None
            # Prune only inside the dedicated cache folder and only exact shard files.
            for x in entries:
                if x.stem not in valid:x.unlink()
            return dict(key=hashlib.sha256('\n'.join(sorted(valid)).encode()).hexdigest(),bytes=total,shards=len(valid))
        except OSError:return None

class WarningBundle:
    def __init__(self,read_bytes,root,native_bytes,needed,read_shard_bytes=None):
        self.read_bytes=read_bytes; self.read_shard_bytes=read_shard_bytes or read_bytes;self.retried=set(); self.timeout_retry_used=False; self.root=root; self.version=json.loads(native_bytes)['generated']
        native=json.loads(native_bytes); meta=json.loads(read_bytes(root+'warning-bundle/index.json?v='+self.version))
        if meta['schema']!=1 or meta['run']!=native['run'] or meta['generated']!=self.version or meta['nativeManifestSha256']!=hashlib.sha256(native_bytes).hexdigest():raise ValueError('bundle manifest differs from native generation')
        self.files={};self.groups={};self.data={};self.locks={};self.failures={};self.cache_hits=0;self.cache_misses=0
        for s in meta['shards']:
            n=s['file'];members=s['members']
            if not re.fullmatch(r'\d{3}\.zip',n) or n in self.groups or not 0<s['bytes']<=MAX_SHARD or not re.fullmatch(r'[0-9a-f]{64}',s['sha256']) or not members:raise ValueError('invalid bundle shard metadata')
            self.groups[n]=s;self.locks[n]=threading.Lock()
            for name in members:
                if not re.fullmatch(r'\d+-[A-Za-z0-9]+\.json\.gz',name) or name in self.files:raise ValueError('invalid or duplicate member')
                self.files[name]=n
        if not set(needed)<=self.files.keys():raise ValueError('bundle missing eligible native packet')
        self.needed=set(needed)
    def packet(self,name):
        n=self.files[name]
        with self.locks[n]:
            if n in self.failures:raise self.failures[n]
            if n not in self.data:
                try:
                    s=self.groups[n];b=cached_shard(s);hit=b is not None
                    if not hit:b=self.read_shard_bytes(self.root+'warning-bundle/'+n+'?v='+self.version)
                    if not valid_shard_bytes(b,s):raise ValueError('wrong shard length/hash')
                    with zipfile.ZipFile(io.BytesIO(b)) as z:
                        if set(z.namelist())!=set(s['members']) or len(z.namelist())!=len(s['members']) or any(i.compress_type!=zipfile.ZIP_STORED or i.file_size>MAX_SHARD for i in z.infolist()):raise ValueError('wrong shard inventory')
                        self.data[n]={k:z.read(k) for k in s['members'] if k in self.needed}
                    if hit:self.cache_hits+=1
                    else:self.cache_misses+=1;persist_shard(s,b)
                    record_validated_shard(s)
                except Exception as e:self.failures[n]=e;raise
            return self.data[n][name]

    def retry_failed(self,pause=time.sleep):
        """One deferred re-read of a transiently failed shard, after workers join."""
        ready=[];timeout_candidates=[];wait=0
        for n,e in self.failures.items():
            if n in self.retried:continue
            if read_timeout(e):
                timeout_candidates.append(n);continue
            delay=warning_retry_delay(e)
            if delay is None:continue
            ready.append(n);wait=max(wait,delay)
        # One extra timeout shard per model, not an unrestricted slow-read
        # retry storm. Prefer the one with the most requested fields.
        if timeout_candidates and not self.timeout_retry_used:
            candidate=min(timeout_candidates,key=lambda n:(-sum(k in self.needed for k in self.groups[n]['members']),n))
            ready.append(candidate);self.timeout_retry_used=True;wait=max(wait,3)
            print('warning-transport-backoff',json.dumps({'stage':'shards','readTimeoutShard':candidate,'delaySeconds':wait},separators=(',',':')),flush=True)
        if not ready:return set()
        saturated=sum(backend_max_conn(self.failures[n]) for n in ready)
        if saturated:
            print('warning-transport-backoff',json.dumps({'stage':'shards','backendMaxConn':saturated,'plannedShardRetries':len(ready),'delaySeconds':wait},separators=(',',':')),flush=True)
        pause(wait)
        packets=set()
        for n in ready:
            with self.locks[n]:
                self.retried.add(n);self.failures.pop(n,None)
                packets.update(k for k in self.groups[n]['members'] if k in self.needed)
        return packets
