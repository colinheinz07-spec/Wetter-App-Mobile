"""Isolated file:// Git fixture: parentless ref, retained immutable old blob,
lease and expired path without re-upload. No network or production writes.
"""
import tempfile,subprocess,os,hashlib
from pathlib import Path

def git(root,*args,**kw):return subprocess.check_output(['git','-C',str(root),*args],stderr=subprocess.STDOUT,**kw).decode().strip()
with tempfile.TemporaryDirectory() as d:
 root=Path(d);remote=root/'remote.git';remote.mkdir();git(remote,'init','--bare');git(remote,'config','uploadpack.allowFilter','true');git(remote,'config','uploadpack.allowAnySHA1InWant','true')
 origin=remote.as_uri();ref='refs/heads/mobile-live-history'
 def repo(name):
  p=root/name;p.mkdir();git(p,'init');git(p,'config','user.name','github-actions[bot]');git(p,'config','user.email','41898282+github-actions[bot]@users.noreply.github.com');git(p,'remote','add','origin',origin);return p
 def commit(p,old):
  git(p,'commit','-m','Generated RUC point history');sha=git(p,'rev-parse','HEAD');git(p,'push','--force-with-lease='+ref+':'+old,'origin','HEAD:'+ref);return sha
 a=repo('a');old_data=os.urandom(2_000_000);(a/'history-100-0-0.json.gz').write_bytes(old_data);(a/'history-99-0-0.json.gz').write_bytes(os.urandom(500000));(a/'index.json').write_text('index1');git(a,'add','.');old=commit(a,'');blob=git(a,'rev-parse','HEAD:history-100-0-0.json.gz')
 size_before=sum(x.stat().st_size for x in (remote/'objects').rglob('*') if x.is_file());b=repo('b');git(b,'fetch','--depth=1','--filter=blob:none','origin',ref);git(b,'read-tree','FETCH_HEAD');assert not (b/'history-100-0-0.json.gz').exists();git(b,'update-index','--force-remove','--stdin',input=b'history-99-0-0.json.gz\n');(b/'index.json').write_text('index2');git(b,'add','--','index.json');(b/'history-101-0-0.json.gz').write_bytes(os.urandom(100000));newblob=git(b,'hash-object','-w',str(b/'history-101-0-0.json.gz'));git(b,'update-index','--add','--cacheinfo','100644,'+newblob+',history-101-0-0.json.gz');new=commit(b,old);size_after=sum(x.stat().st_size for x in (remote/'objects').rglob('*') if x.is_file());assert git(remote,'rev-parse',ref+':history-100-0-0.json.gz')==blob;assert 'history-99-' not in git(remote,'ls-tree','--name-only',ref);assert new!=old and size_after-size_before<150000;assert not git(remote,'cat-file','-p',new).splitlines()[1].startswith('parent ');print('PASS: parentless immutable retained blob, expired deletion, delta-size upload',size_after-size_before,'bytes for 100000-byte new blob; no old file checkout')
