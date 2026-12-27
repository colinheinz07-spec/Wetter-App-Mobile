# P0 reference-network preregistration — 27 Dec 2026 19:xx UTC

This is a candidate inventory and draft evaluation protocol ONLY. No calibration, production logic, deployment or forecast scores for this 150-site cohort have been applied. Read the separate temporal IST evidence `docs/p0-temporal-ist-evidence-20261227.md`. The earlier 53-station independent CDC cohort and Dec28 prospective repeat remain frozen independently. This new cohort must not be used to adjust parameters after seeing validation results.

## Actual source inventory
DWD CDC v24.03 official descriptions, CC BY 4.0, source attribution Deutscher Wetterdienst, Climate Data Center, dataset version, derived calculations clearly marked. https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/
- air_temperature/recent/zehn_min_tu_Beschreibung_Stationen.txt SHA256 df6303955f61f346245cae4a71aa7141aa9b83361819ef8d629f615a3efc8aff, 463 IDs with catalog end >=20261226.
- wind/recent/zehn_min_ff_Beschreibung_Stationen.txt SHA256 faa7919f9b2bf6f044b73e2a22ad2f172ce40b7c85847c190bb4ebddad48211c,275 IDs.
- extreme_wind/recent/zehn_min_fx_Beschreibung_Stationen.txt SHA256 1980c24d7c830952663fd88a9b1051d0a323cc878d51b88c6bea6c96afd51430,274 IDs.
- 206 shared IDs (all identical catalog geometry; this is NOT proof sensor height or measurement status), elevation bands 99/63/39/5 (<200/200–499/500–999/≥1000m).
- 150 frozen candidate IDs: below. Selection: retain all ≥500 m (44); force 17 fixed named anchors, select 65 lowland and 40 midland sites by maximin distance to already selected sites (tie smallest station ID; distance² = (111.2Δlat)²+(111.2Δlon cos(mean latitude))²); complete all strata then add one lowland maximizing distance to existing 149. 66/40/39/5 bands; canonical SHA256 of compact JSON list sorted by ID containing [id,height,lat,lon] = 3ba8c26bd3b9bbc978e92dc0b5bd69ad7dce099c13b363473fcecf6419394b75.
- Anchors: Arkona00183, Berlin-Tempelhof00433, Brocken00722, Cuxhaven00891, Dresden-Klotzsche01048, Frankfurt/Main01420, Freiburg01443, Garmisch-Partenkirchen01550, Hamburg-Fuhlsbüttel01975, Helgoland02115, List auf Sylt03032, München-Stadt03379, Norderney03631, Oberstdorf03730, Rostock-Warnemünde04271, Trier-Petrisberg05100, Zugspitze05792.
- Freilingen, Balderschwang, Hornisgrinde, Bad Marienberg absent from active TU catalog. No direct station evidence there; nearest qualified location may be reported only as separate station with distance, station elevation and mismatch. Trier-Zewen05099 and Frankfurt-Westend01424 T-only outside this common network. Altitude is not proof of valley/mountain exposure or urban/rural siting.

IDs:
00096 00102 00161 00164 00183 00198 00232 00282 00298 00303 00433 00591 00656 00662 00691 00701 00704 00722 00840 00853 00856 00867 00880 00891 00963 01001 01048 01270 01303 01346 01357 01358 01420 01443 01468 01503 01544 01550 01580 01587 01612 01684 01691 01757 01759 01766 01832 01886 01975 02014 02023 02115 02171 02261 02290 02429 02483 02497 02559 02597 02601 02638 02667 02712 02812 02907 02932 03015 03028 03032 03093 03098 03126 03158 03166 03167 03196 03231 03244 03268 03287 03321 03362 03366 03379 03402 03513 03631 03660 03730 03761 03811 03897 03946 04094 04104 04177 04271 04280 04336 04393 04464 04501 04625 04642 04745 04887 04931 05100 05142 05349 05371 05397 05426 05480 05516 05538 05546 05705 05779 05792 05800 05856 05871 05906 05930 06159 06344 07351 07367 07368 07369 07370 07374 07394 07395 07396 07403 07410 07412 13711 13965 15000 15207 15444 15555 15813 19207 19856 19912

## Qualification and independence
Each parameter must retrieve actual metadata zip `Meta_Daten_zehn_min_{tu,ff,fx}_{id}.zip`; match geographic epoch, instrument epoch inclusive, and matching station/parameter/UTC timestamp. Exact sensor metadata files are Lufttemperatur, Windgeschwindigkeit_Mittel, Windgeschwindigkeit_Maxwind. Current-date epoch may be absent until next daily metadata; do not extend silently. Brocken actual CDC TT_10 instrument height 22.8 m from 1997-10-16 to 2026-12-26; FF/FX 27 m from 2026-06-01 to 2026-12-26. Exclude from standard 2m/10m metrics (and require independent new sensor epoch for later dates). Earlier SYNOP nominal T2m flags do not prove physical height; preserve nominal prospective pilot as already scored, qualify the distinction in future.
TT_10 instantaneous °C, FF_10 10min mean m/s, FX_10 10min max m/s; convert winds ×3.6 exactly. For 60min completed gust windows require six unique adjacent 10min FX_10 reports and take actual maximum; no interpolation of maxima. Instantaneous model wind is not exact 10min mean; separate semantic mismatch diagnostic, not silently counted as matching. Model snapshots validity, interval start/end, generation, HTTP Last-Modified, fetched/frozen before valid target, original content SHA256. Quality level QN>=2, -999 and nonfinite invalid, now/recent QA incomplete; historical quality controlled data separate. Never carry reports to new time. Every expected station/parameter/time row must be enumerated first; log absent records, incomplete window, epoch/height mismatch, stale model, no donor-support and all exclusions.
Fixed reference IDs forbidden as fitting/calibration or online station-correction donors, also co-sited duplicates; use blocked geography with 20km exclusion buffer around held-out tiles (and report support loss); train on disjoint prior weather dates, freeze model method and training/donor IDs before target. Model prior may assimilate public observations — distinguish model-only independent future valid observations from fully independent raw source. No fitting or tuning against reserved cohort. Separate truly prospective, model assimilation-time compromised, retrospective, and observation-driven tests. Separate operational unavailable-at-decision counts and later verified truth. No verification claim for an unsupported parameter.
Terrain: retain site elevation bands, separately establish objective DGM200 valley/exposed terrain position, station surroundings/exposure, coastal distance (actual coastline polygon), urban land cover before scores; now only elevation and anchor names verified. Weather regime objectively selected before scoring from independent diagnosed weather dates/observations; dry/frost/inversion/foehn/snow/high wind etc, never infer from errors. For continuous variables predeclare observation bins (T ≤0,0–10,10–25,>25 °C; FF ≥0–10,10–25,25–50,≥50 km/h; gust ≥0–40,40–75,75–100,≥100 km/h); retain separate extreme and low-sample strata. Pair same rows between methods baseline and candidate; no dropping unfavorable rows; unsupported candidate fallback baseline explicitly and coverage separately. Group by parameter, station, local/UTC hour, forecast lead/time horizon, terrain, weather stratum and instrument/window. Metrics MAE, RMSE, signed bias (forecast-observation), medianAE, p90/p95, max, sample count, expected/eligible/support coverage; report station and weather-day macro means and clustered uncertainty, not independent samples assumption. Development goals T MAE≤0.7K, wind≤4km/h, gust≤7km/h are proposed goals only, not verified or guarantees. No release without multiple independent prospective weather days, no severe/regional degradation or extreme failures. If sample insufficient, mark unproven.

## Draft metric evaluator
Standalone pure evaluation draft below, embedded in docs only. Fixture tests use fabricated arithmetic values solely to test code; no synthetic weather observation, no results from this network. Adapters still required to prove exact timestamps, unique interval completeness, frozen source manifests, spatial buffers, metadata and forecast semantics. No production import or workflow.
```python
import math, statistics as st
from collections import Counter, defaultdict
from datetime import datetime
def utc(s):
    t=datetime.fromisoformat(s.replace("Z","+00:00"))
    if t.utcoffset() is None or t.utcoffset().total_seconds()!=0: raise ValueError("UTC required")
    return t
def quantile(v,p):
    x=sorted(v); k=(len(x)-1)*p; i=int(k); return x[i]+(x[min(i+1,len(x)-1)]-x[i])*(k-i)
def scores(e):
    if not e:return None
    a=[abs(x) for x in e]
    return {"n":len(e),"MAE":st.mean(a),"RMSE":math.sqrt(st.mean(x*x for x in e)),
            "bias":st.mean(e),"medianAE":st.median(a),"p90AE":quantile(a,.90),
            "p95AE":quantile(a,.95),"maxAE":max(a)}
def evaluate(expected, rows, reserved):
    # expected is independent frozen station/param/time/interval ledger; no missing dropped silently
    if len(set(expected))!=len(expected): raise ValueError("duplicate expected key")
    E=set(expected); seen={}; rejects=Counter(); groups=defaultdict(list)
    for r in rows:
        k=(r["station"],r["parameter"],r["start"],r["end"])
        if k not in E:raise ValueError("unexpected row "+str(k))
        if k in seen:raise ValueError("duplicate row "+str(k))
        seen[k]=r
        p=r["parameter"]; start,end=utc(r["start"]),utc(r["end"])
        height={"T":2,"wind":10,"gust":10}[p]
        window=(end-start).total_seconds()
        if r["station"] not in reserved or set(r["donor_ids"]) & reserved:rejects["calibration_leak"]+=1;continue
        if not r["sensor_epoch_ok"] or r["sensor_height_m"]!=height:rejects["sensor_epoch_or_height"]+=1;continue
        if r["quality"]<2 or r["observation_count"]!=({"T":1,"wind":1,"gust":int(window/600)}[p]):rejects["incomplete_or_QN"]+=1;continue
        if (p=="T" and window!=0) or (p=="wind" and window!=600) or (p=="gust" and window not in (600,3600)):rejects["wrong_interval"]+=1;continue
        if utc(r["prediction_frozen"])>=start:rejects["not_prospective"]+=1;continue
        if not all(isinstance(r[x],(int,float)) and math.isfinite(r[x]) and r[x]!=-999 for x in ("obs","baseline","candidate")):rejects["nonfinite_or_missing"]+=1;continue
        if p!="T" and min(r["obs"],r["baseline"],r["candidate"])<0:rejects["negative_speed"]+=1;continue
        if r["unit"]!=("C" if p=="T" else "km/h"):rejects["unit"]+=1;continue
        e=(r["baseline"]-r["obs"],r["candidate"]-r["obs"])
        # Explicit categories precomputed from observation/time and validated station metadata, not errors.
        for key in [(p,"all",str(window)),(p,"station",r["station"],str(window)),
          (p,"terrain",r["terrain"],str(window)),(p,"regime",r["regime"],str(window)),
          (p,"lead",r["lead"],str(window)),(p,"hour_utc",str(end.hour),str(window)),
          (p,"temp_or_wind_bin",r["observed_bin"],str(window))]:groups[key].append(e)
    rejects["absent_row"]=len(E-set(seen))
    return {"expected":len(E),"received":len(seen),"rejects":dict(rejects),
      "groups":{"|".join(k):{"baseline":scores([x[0] for x in v]),"candidate":scores([x[1] for x in v])} for k,v in sorted(groups.items())}}


# Pure algorithm fixtures only, not meteorological observations or evidence.
def row(s,p='T',**kw):
 r=dict(station=s,parameter=p,start='2026-12-28T17:10:00Z',end='2026-12-28T17:10:00Z',donor_ids=['other'], sensor_epoch_ok=True,sensor_height_m=2,quality=2,observation_count=1,prediction_frozen='2026-12-28T17:00:00Z',obs=1.,baseline=3.,candidate=2.,unit='C',terrain='low',regime='cold',lead='70min',observed_bin='1')
 r.update(kw);return r
r=[row('A'),row('B',sensor_height_m=22.8),row('C',donor_ids=['A']),row('D',prediction_frozen='2026-12-28T17:10:00Z')]
e=[(x['station'],x['parameter'],x['start'],x['end']) for x in r]+[('E','T','2026-12-28T17:10:00Z','2026-12-28T17:10:00Z')]
q=evaluate(e,r,set('ABCDE'))
assert q['groups']['T|all|0.0']['candidate']['MAE']==1
assert q['rejects']=={'sensor_epoch_or_height':1,'calibration_leak':1,'not_prospective':1,'absent_row':1}
try:evaluate(e,r+[r[0]],set('ABCDE'));raise AssertionError('duplicate accepted')
except ValueError:pass
print('fixture assertions passed',q['rejects'])
```
Fixture assertions: correct MAE, sensor-height mismatch, reserved-donor leak, post-target freeze, missing row and duplicate row rejection passed. 

## Brocken original source bytes (metadata generated 2026-12-27)
- TU metadata ZIP 8182c96759b844d2efb688d3b89b2d6fe77db395c0da8992883ba6e63136e6e7; `Metadaten_Geraete_Lufttemperatur_00722.txt` cc60e773480b2919b0c291527d051122ac5328c7d8d7a387d8988de58b6b60c9; raw last row: `722;Brocken;10.62;51.8;1134.68;22.8;19971016;20261226;PT 100 (Luft);Temperaturmessung, elektr.;eor;`.
- FF metadata ZIP b79d97d5df29bfeb44d9ae3e95a695d861e42d136d840d90cdf4c7fef6d5384c and FX ZIP b0fd36b9f4e1712b723fbe0014454dfe20ebdf745c7f99b645160fa09fc18389. Both exact instrument text files (Mittel, Maxwind) SHA 9ac8f2dc695b6a6b1bf01cc301590571aa0412d79e148583f9251be6c73f149a; raw last row `722;Brocken;10.62;51.8;1134.68;27;20260601;20261226;Ultrasonic Anemometer 3D;Windmessung, elektr.;eor;`. Instrument-specific station altitude 1134.68 m distinct from sensor height above ground. Strict physical-height validation excludes these instrument epochs; separate exposure diagnostics only.
