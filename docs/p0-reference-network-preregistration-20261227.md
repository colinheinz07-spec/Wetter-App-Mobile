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

## Actual audit of all 17 geographic anchors, 51/51 instrument files

All instrument epoch ends are 20261226 in Dec27-generated metadata. No exact coverage for 20261227; absent current date must remain unresolved until actual next metadata. On Dec26 sensor-height-only eligibility: T 14/17; FF 7/17; FX 7/17. This is not weather measurement availability, geographic epoch verification or accepted forecast score. The full remaining 133-site instrument audit must use bounded requests, retain failed/ambiguous records, before any scoring. FF/FX identical source sensor metadata text hashes for these anchors.

Station | T sensor m, starting date | Wind/gust sensor m, starting date | strict Dec26 sensor-only eligibility
---|---|---|---
Arkona00183 | 2,20060811 |24,20210601 | T only
Berlin-Tempelhof00433 |2,20220913 |10,20220913 | all
Brocken00722 |22.8,19971016 |27,20260601 | none
Cuxhaven00891 |2,20240904 |10,20260826 |all
Dresden-Klotzsche01048 |2,20190814 |10,20260713 |all
Frankfurt/Main01420 |2,20141022 |10,20250829 |all
Freiburg01443 |2,20061123 |12,20231002 |T only
Garmisch-Partenkirchen01550 |2,20060607 |15,20250717 |T only
Hamburg-Fuhlsbüttel01975 |2,20080601 |10,20250409 |all
Helgoland02115 |2,20060731 |10,20260209 |all
List auf Sylt03032 |2,19951201 |10,20221129 |all
München-Stadt03379 |2,19970710 |29.28,20210510 |T only
Norderney03631 |2,19930915 |11.8,20201021 |T only
Oberstdorf03730 |2,20070606 and 1,20260615 |10,20250722 AND 10,20260615 |ambiguous concurrent epochs; no strict assignment until instrument/parameter mapping confirms
Rostock-Warnemünde04271 |2,20080424 |22,20240528 |T only
Trier-Petrisberg05100 |2,20071017 |18.8,20240930 |T only
Zugspitze05792 |10.13,20071017 |15.45,20230519 |none

Original source instrument TXT SHA256 (T, FF=FX):
- 00183 f4fc28602da3e3ba20c0716b8f02a6d6843cb0f3167856f846c710e629b6f45f, dcba07dd8d3e51051616e66b6bccc532507808c6554d4356853376e85fbc2512
- 00433 079a1c36be8441d047be8652691a13f18328eec5eeb8113864afbe6ce38abd0e, 6ba8d475ba030b4de37d851feacbc3eae81791253b72315dd67e9761a4b2d440
- 00722 cc60e773480b2919b0c291527d051122ac5328c7d8d7a387d8988de58b6b60c9, 9ac8f2dc695b6a6b1bf01cc301590571aa0412d79e148583f9251be6c73f149a
- 00891 dd50977fb5b404587bdcd6b339c9f9f724156244f9a13c8a5fcea441d76f7030, 95898f87426527178d0187fa06f2744fb343f093ef7ec93de1cd74b7ff7f14ea
- 01048 3b44919026730e6ecbf606e521513882e2abe5d01bed66cc55232266bac1f009, da0d03807e36c28be9276208081f56702764098089a4f2082690f19358e442f6
- 01420 4c6a46ab3560588ac7bd24046fdb74cdbdcb3c817fef3f7bb2bf0bcce57c2bdf, 8dc8ba3990c39f4d173cd95e64c349d70c1ed49b1019bdbc19b22ef925724aa7
- 01443 a4bcef57445d870ee819f73a915b874fe02171b7bc7cfe7583955838e5168dae, 24e1d4526b741709fce3a750b8f142e92bcef7be95d6634aff47d3ea34b9a28b
- 01550 dc477d276c708eff1c786e5be3b47e62d1df421f70e09461d43cead07bb0b623, c10940df6e644531ca6de183e65712eca0119e021e23824fee07a220ba4e3fd1
- 01975 77b5885bc66ce6d3133b39fdcc0b6b436d4dd8568e3dbf821982879e5b51ee92, 0d620536cf677bf6b375304cb47176e4a21983d53cfb041bba11678e369dd2b3
- 02115 856f889ee39425db832e691db2e5e3953452660ceb010aa0282bb47aa6df474e, 08ca92a7ea02dcd32c37651dd551d7d0e61ff45bceec645c3d7d38576bfee9cb
- 03032 56e4f48497f371a44baebe2a6183817d59767a8a6e6964c0c00b250e73298225, 9c4a7af8e7ba8eafde739c90b465ebfe707082bfca468cf955007679cce25f05
- 03379 8bcaad683ece07bdbb48fed541d4737bf4f6a44571765fd3dcdc0c99e89e7b34, e379413a5ddcf805776cce77f7b7f06897c840a88cd74cfdca68cf082057cca5
- 03631 21bc103c2d797fcd60c584191459cd4d5fa5936d1deff39bc477fd667f3970be, c957b815513196ef0d9f6d059c966a41da9758de6aca82ab9818bbd9b5c13ca8
- 03730 b0038abb25b3dab361de7908301e4395aaf47921c35db5d5b3805f287287925c, bfef776329d776069b5bce6a8e56edfb615b2d2e1d7adf5f85d90f3b343ddb58
- 04271 1f801982c1de7e5daad0ee9ce3fc896eae920c7256ad91f291f773619d9bc95b, e5653a849b922a1c56616fc96603f68ab2903376c6a9c378e48dd2aed7df9ca0
- 05100 58b966ad83447de71dfdb4e16c5f1f17bc8d6ddd902e1a46a0a34601a91e6bd8, 1ca68cb8f911c7b06a2c820788e10bd88897749887c0a18a0a007e99f99a8441
- 05792 64ae48e5a89281b4c1e596d627475b4679f229d515098b8c0e09838a88c1d8a2, f028aeac4450c858365d50d0da1d18f705b1702a549af0fac59bbadf632c6eb5

## Existing archive overlap and budget (parallel QA reader repair kept separate)
Data repo Wetter-App scripts/archive-point-qa.py and score-qa-station-forecasts.py. Existing 17 sites are SYNOP WIGOS identifiers, not CDC IDs; exact official ID/location match needed, no numeric equality assumed. Producer extracts 10 fields from native D2/EU +1…+48 point forecasts, same-run hash, cap2MiB compressed/32MiB decoded, max14d/112 snapshots; scorer temp2, visibility, snowdepth only. Independent sibling actual archive D2 immutable 407cfe2543b5bffa1c838cdf5a36bf51fe2bc48c 555490B compressed,3345618B decoded,93 snapshots×17; EU 95973886e0801f0620b8f57f94affc92986f2c8d 537132B compressed,3227307B decoded,86×17; 176 temperature pairs actual separate scorer, 0 visibility pairs. Keep existing archive and independent reader fix, do not displace retention. Pure approximate record-count ratio 150×3/(17×10)=2.647; at112 D2 snapshots ~1.77MB lean compressed if same compression, ~2.44MB combined with old archive, exceeding existing 2MiB. NOT measured 150-site compression; need actual lean extraction sizing from real original point tiles before expansion. Existing producer only; no new worker or schedule. Forecast verification differs from shared IST (including model-only 10m temporal estimates); instantaneous vs averaged wind semantics must be aligned separately.
