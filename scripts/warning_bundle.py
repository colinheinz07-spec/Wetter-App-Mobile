"""Read exact native field packets via generation-scoped, bounded ZIP shards."""
import hashlib,io,json,re,threading,zipfile,time,urllib.error

MAX_SHARD=8*1024*1024
class WarningBundle:
    def __init__(self,read_bytes,root,native_bytes,needed,read_shard_bytes=None):
        self.read_bytes=read_bytes; self.read_shard_bytes=read_shard_bytes or read_bytes;self.retried=set(); self.root=root; self.version=json.loads(native_bytes)['generated']
        native=json.loads(native_bytes); meta=json.loads(read_bytes(root+'warning-bundle/index.json?v='+self.version))
        if meta['schema']!=1 or meta['run']!=native['run'] or meta['generated']!=self.version or meta['nativeManifestSha256']!=hashlib.sha256(native_bytes).hexdigest():raise ValueError('bundle manifest differs from native generation')
        self.files={};self.groups={};self.data={};self.locks={};self.failures={}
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
                    s=self.groups[n];b=self.read_shard_bytes(self.root+'warning-bundle/'+n+'?v='+self.version)
                    if len(b)!=s['bytes'] or hashlib.sha256(b).hexdigest()!=s['sha256']:raise ValueError('wrong shard length/hash')
                    with zipfile.ZipFile(io.BytesIO(b)) as z:
                        if set(z.namelist())!=set(s['members']) or len(z.namelist())!=len(s['members']) or any(i.compress_type!=zipfile.ZIP_STORED or i.file_size>MAX_SHARD for i in z.infolist()):raise ValueError('wrong shard inventory')
                        self.data[n]={k:z.read(k) for k in s['members'] if k in self.needed}
                except Exception as e:self.failures[n]=e;raise
            return self.data[n][name]

    def retry_failed(self,pause=time.sleep):
        """One deferred re-read of a transiently failed shard, after workers join."""
        ready=[];wait=0
        for n,e in self.failures.items():
            if n in self.retried or not isinstance(e,urllib.error.HTTPError) or e.code not in (429,502,503,504):continue
            raw=e.headers.get('Retry-After') if e.headers else None
            try:delay=max(1,float(raw)) if raw is not None else 3
            except ValueError:continue
            if delay>15:continue
            ready.append(n);wait=max(wait,delay)
        if not ready:return set()
        pause(wait)
        packets=set()
        for n in ready:
            with self.locks[n]:
                self.retried.add(n);self.failures.pop(n,None)
                packets.update(k for k in self.groups[n]['members'] if k in self.needed)
        return packets
