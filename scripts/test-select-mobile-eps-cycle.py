import runpy, pathlib
from datetime import datetime, timezone
m=runpy.run_path(str(pathlib.Path(__file__).with_name('select-mobile-eps-cycle.py')))
select,exact,urls=m['select'],m['exact_cycle'],m['urls']
t=exact('2026-12-26T21:00:00+00:00');previous=exact('2026-12-26T18:00:00+00:00')
now=datetime(2026,12,26,23,10,tzinfo=timezone.utc)
calls=[]
def complete(url): calls.append(url);return 'available'
assert select(now,previous,complete)[:2]==(t,'source_ready') and len(calls)==42 and set(calls)==set(urls(t))
calls.clear()
assert select(now,t,complete)[:2]==(None,'already_published') and not calls
def missing(url): return 'pending' if 'm/00' in url or '/e/15/' in url else 'available'
assert select(now,previous,missing)[:2]==(None,'source_pending')
assert select(now,previous,lambda _: 'unknown')[:2]==(None,'source_unknown')
midnight=datetime(2026,12,27,0,1,tzinfo=timezone.utc)
def newest_pending(url): return 'pending' if '2026-12-27T00' in url else 'available'
assert select(midnight,previous,newest_pending)[:2]==(t,'source_ready')
assert select(midnight,t,newest_pending)[:2]==(None,'source_pending')
assert select(midnight,t,lambda _: 'available')[:2]==(exact('2026-12-27T00:00:00+00:00'),'source_ready')
try: select(now,exact('2026-12-27T00:00:00+00:00'),complete)
except ValueError: pass
else: raise AssertionError('Future publication accepted')
assert select(now,previous,complete,clock=iter([0,100,100,100,100,100]).__next__)[:2]==(None,'source_unknown')
print('PASS: actual 3h target, 42 unique sources, no duplicate, complete/partial/unknown, UTC midnight, older available recovery, expired budget, future guard')
