"""Read-only deployment identity check; use with a checkout containing the pinned ref."""
import concurrent.futures, hashlib, subprocess, sys
from urllib.parse import quote
ROOT='https://wetter-warning-preview.colinheinz07-f9f.workers.dev'
REF='677135dff65b1ce0d865ae9362ddb2c64b50fdfb'
def git(*args):
    return subprocess.check_output(['git', *args])
def sha(b):
    return hashlib.sha256(b).hexdigest()
files=git('ls-tree','-r','--name-only',REF,'--','assets','index.html','manifest.webmanifest','warning-sw.js').decode().splitlines()
def check(name):
    expected=sha(git('show',REF+':'+name))
    endpoint=ROOT+('/' if name=='index.html' else '/'+quote(name,safe='/'))
    data=subprocess.check_output(['curl','-fsS','--retry','2','--max-time','20',endpoint])
    observed=sha(data)
    return (expected==observed, name,expected,observed)
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    results=list(pool.map(check,files))
for ok,name,expected,observed in results:
    print('PASS' if ok else 'FAIL',name,expected,observed)
sys.exit(not all(row[0] for row in results))
