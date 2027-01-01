"""Original GFS phase time semantics and quantity-independent risk guards."""
from pathlib import Path
import importlib.util,numpy as np
spec=importlib.util.spec_from_file_location('r',Path(__file__).with_name('ingest-mobile-warnings.py'));r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r)
r.N=8;r.GRID=dict(west=5.5,south=47.,step=.25,nx=8,ny=1);H=3600
arr=lambda v:np.asarray(v,dtype=np.float32);fill=lambda v:np.full(r.N,v,np.float32)
# 0 exact snow endpoints + positive amount, 1 longer mean only, 2 zero
# amount with snow at endpoints, 3 exact native mean freezing + positive
# amount, 4 unsupported/invalid phase, 5 rain with mixed fraction, 6 both
# freezing endpoints but dry, 7 unknown phase and positive total.
f={}
for h in (0,1,2,3):
 for k,v in [('ptype',[5,0,5,0,0,1,3,np.nan]),('gfsPrecipRate',[1,0,.1,0,0,2,.1,np.nan]),('gfsFrozenPercent',[45,np.nan,100,0,-1,30,0,np.nan]),('rainTotal',[2*h,h,0,.5*h,h,10*h,0,h]),('tground',[-2,-2,-2,-1,-1,2,-1,-1]),('temp2',[-2,-2,-2,0,1,3,0,-1]),('rh2',90),('orog',100)]:f[(h*H,k)]=arr(v) if isinstance(v,list) else fill(v)
f[(H,'gfsIntervalFlags')]=arr([8,0,8,2,16,1,2,np.nan]);f[(3*H,'gfsIntervalFlags')]=arr([8,8,8,2,-1,1,2,np.nan])
g=r.GFSPhaseFields(f,0,{H:0,3*H:0})
assert r.gfs_phase_occurrence(g,H,H,'snow').tolist()==[True,False,False,False,False,False,False,False]
assert r.gfs_phase_occurrence(g,3*H,3*H,'snow')[:3].tolist()==[True,True,False]
assert r.gfs_phase_occurrence(g,H,H,'freezing')[3] and not r.gfs_phase_occurrence(g,H,H,'freezing')[6]
assert r.gfs_phase_signal(g,H,H,'snow',overlap_risk=True)[1] # possible hour, not confirmation
assert r.gfs_phase_signal(g,H,H,'snow')[1]==False
assert not np.any(r.hourly_snow(g,H)>0) # even when endpoints both snow
assert np.isnan(r.freezing_amount(g,H,H)).all()
assert np.isnan(r.freezing_amount(g,3*H,3*H)).all()
assert np.isnan(r.ice_episode(g,3*H)[1]).all()
assert r.gfs_snow_risk_level(g,H,H,np.full(r.N,255,np.uint8))[2]==1 # instantaneous trace remains risk only
v0=np.array([3,3,3,0,0,0,0,0],np.uint8);v1=np.array([5,5,5,0,0,0,0,0],np.uint8)
models=[{'model':'ICON-D2','fields':{},'step':.02},{'model':'GFS','fields':g,'step':.25}];basis=[(fill(10),fill(3),fill(100)),None]
verified=r.combine(r.gfs_family_verified(models,[v0,v1],H,H,'snow',snow_basis=basis),'snow')
assert verified[0]==11 and verified[1]==3 and verified[2]==3 # GFS occurrence can never prove L2+
assert r.combine(r.gfs_family_verified(models,[v0,v1],H,H,'snow',snow_basis=[(fill(.1),fill(3),fill(100)),None]),'snow')[0]==3
assert r.combine(r.gfs_family_verified(models,[v0,v1],H,H,'snow',snow_basis=None),'snow')[0]==3
# Same-family non-contributing regional model must not supply a threshold witness.
models2=[models[0],{'model':'ICON-EU','fields':{},'step':.06},models[1]]
assert r.combine(r.gfs_family_verified(models2,[v0,v0,v1],H,H,'snow',snow_basis=[(fill(.1),fill(3),fill(100)),basis[0],None]),'snow')[0]==3
# Positive total with no resolved fraction stays an explicitly ambiguous
# upper bound; no normal-rain positive can alone confirm a rain warning.
normal,bad,_,_=r.native_rain_inputs(g,H);assert normal[5]==10 and bad[5] and np.isnan(normal[7]);assert normal[2]==0 and not bad[2]
c,one,_,one_unc,coarse_unc,ambiguous,clear,_=r.short_rain_components(g,3*H)
assert c[5]==30 and one[5]==10 and one_unc[5] and coarse_unc[5] and ambiguous[5] and np.isnan(clear[5])
# Freezing upper bound includes 0.1mm cumulative quantization margin, never exact mass.
fa=r.freezing_amount(g,H,H);upper=r.freezing_upper(g,H,H,fa);assert upper[3]>=.5 and np.isfinite(upper[6]) and np.isnan(fa[3]);assert np.isclose(upper[6],.1)
vv=np.array([0,0,0,2,0,0,2,0],np.uint8)
confirmed=r.combine(r.gfs_family_verified(models,[vv,vv],H,H,'freezing'),'freezing');assert confirmed[3]==12 and confirmed[6]==2
# GFS risk-only residual wetness cannot be turned into direct ice agreement.
wet=r.ice_series(g,[H,2*H,3*H],H,'GFS');assert all(a.dtype==np.uint8 for a in wet.values());assert all(not ((a&32)>0).all() for a in wet.values())
# Completed native mean carries only possible residual icing, not a
# positive amount or a warning vote. No premature exact-hour placement.
trace={}
for h in (0,1,2,3,4,5):
 for k,v in [('ptype',0),('gfsPrecipRate',0),('rainTotal',.4),('tground',-2 if h<=4 else 1),('rh2',80),('temp2',-2)]:trace[(h*H,k)]=fill(v)
trace[(3*H,'gfsIntervalFlags')]=arr([2,0,2,2,0,0,np.nan,16]);trace[(4*H,'tground')][2]=np.nan;trace[(4*H,'tground')][3]=.1
trace_fields=r.GFSPhaseFields(trace,0,{3*H:0})
res=r.ice_series(trace_fields,[H,2*H,3*H,4*H,5*H],H,'GFS')
assert not np.any(res[H]&32) and not np.any(res[2*H]&32)
assert (res[3*H]&32).tolist()==[32,0,32,32,0,0,0,0]
assert (res[4*H]&32).tolist()==[32,0,0,0,0,0,0,0]
assert not np.any(res[5*H]&32)
assert np.isnan(r.ice_details(trace_fields,3*H,H,res[3*H])[1]).all()
assert not r.gfs_phase_occurrence(trace_fields,3*H,H,'freezing').any()
assert r.ice_series(trace_fields,[4*H],H,'GFS')[4*H][0]&32
# A missing or malformed original window is never used.
meta={'model':'GFS','ptypeBasis':'gfs-category-legacy-unbound-v0','run':'2027-01-01T00:00:00Z','generated':'2027-01-01T06:00:00Z','scales':{'gfsInstantPtype':1,'gfsIntervalFlags':1,'gfsFrozenPercent':.1,'gfsPrecipRate':.1},'frames':{'1':['gfsInstantPtype','gfsIntervalFlags','gfsFrozenPercent','gfsPrecipRate']},'gfsPhaseSupport':{'schema':2,'product':'gfs-phase-support-v2','legacyPhaseField':'ptype','instantPtypeField':'gfsInstantPtype','run':'2027-01-01T00:00:00Z','generated':'2027-01-01T06:00:00Z','intervalFlags':{'1':[0,1]},'instantFields':['gfsInstantPtype','gfsFrozenPercent','gfsPrecipRate']}}
assert r.gfs_support_fields(meta,1)=={'gfsInstantPtype','gfsIntervalFlags','gfsFrozenPercent','gfsPrecipRate'};meta['gfsPhaseSupport']['intervalFlags']['1']=[0,2];assert r.gfs_support_fields(meta,1)=={'gfsInstantPtype','gfsFrozenPercent','gfsPrecipRate'};meta['gfsPhaseSupport']['generated']='other';assert not r.gfs_support_fields(meta,1)
# An older source can reappear while a corrected model run is unavailable.
# Retain the independent amount, ground and wind data but never interpret
# its unbound averaged categories as an instantaneous phase.
legacy=r.gfs_phase_fields_for_source({'model':'GFS'},f,0,[0,1,2,3]);assert isinstance(legacy,r.GFSPhaseFields)
assert (H,'ptype') not in legacy and (H,'gfsIntervalFlags') not in legacy and (H,'rainTotal') in legacy
assert not r.gfs_phase_occurrence(legacy,H,H,'snow').any() and np.isnan(r.hourly_snow(legacy,H)[0])
assert legacy.phase_basis=='legacy-risk-only' and (H,'gfsLegacyPtype') in legacy
assert r.gfs_legacy_risk_signal(legacy,H,H,'snow')[0] and r.gfs_snow_risk_level(legacy,H,H,np.full(r.N,255,np.uint8))[0]>=1
assert r.gfs_completed_freezing_risk(legacy,H)[6] and r.ice_series(legacy,[2*H],H,'GFS')[2*H][6]&32
assert np.isnan(r.freezing_amount(legacy,H,H)).all() and not r.gfs_phase_occurrence(legacy,H,H,'freezing').any()
legacy_models=[models[0],{'model':'GFS','fields':legacy,'step':.25}];legacy_verified=r.combine(r.gfs_family_verified(legacy_models,[v0,v1],H,H,'snow',snow_basis=basis),'snow');assert legacy_verified[0]==3 # never a confirming GFS vote

validmeta={'model':'GFS','run':'2027-01-01T00:00:00Z','generated':'2027-01-01T06:00:00Z','ptypeBasis':'gfs-category-legacy-unbound-v0','scales':{'ptype':1,'gfsInstantPtype':1,'gfsIntervalFlags':1,'gfsFrozenPercent':.1,'gfsPrecipRate':.1},'frames':{'1':['ptype','gfsInstantPtype','gfsIntervalFlags','gfsFrozenPercent','gfsPrecipRate']},'gfsPhaseSupport':{'schema':2,'product':'gfs-phase-support-v2','legacyPhaseField':'ptype','instantPtypeField':'gfsInstantPtype','run':'2027-01-01T00:00:00Z','generated':'2027-01-01T06:00:00Z','intervalFlags':{'1':[0,1]},'instantFields':['gfsInstantPtype','gfsFrozenPercent','gfsPrecipRate']}}
wire={**f,(H,'gfsInstantPtype'):fill(1),(H,'ptype'):fill(5)}
checked=r.gfs_phase_fields_for_source(validmeta,wire,0,[0,1,2,3]);assert checked.phase_windows=={H:0};assert (H,'ptype') in checked and (H,'gfsIntervalFlags') in checked and (3*H,'gfsIntervalFlags') not in checked
assert np.array_equal(checked[(H,'ptype')],fill(1)) and np.array_equal(wire[(H,'ptype')],fill(5))
assert (2*H,'ptype') not in checked # no legacy fallback for a missing alias
for key in ('schema','product','run','generated','legacyPhaseField','instantPtypeField'):
    import copy
    bad=copy.deepcopy(validmeta);bad['gfsPhaseSupport'][key]='wrong';assert (H,'ptype') not in r.gfs_phase_fields_for_source(bad,wire,0,[0,1,2,3])
print('GFS phase support: exact native window, overlapping risk, trace, no invented amount, independent occurrence cap and quantitative witness, malformed provenance: PASS')
