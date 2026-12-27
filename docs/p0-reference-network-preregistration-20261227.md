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

## Batch 1 of remaining reference stations — 12 lowest not-yet-audited IDs

Preselection independent of weather/forecast errors: 00096 00102 00161 00164 00198 00232 00282 00298 00303 00591 00656 00662, first 12 sorted IDs after excluding original 17 anchors. 36/36 official instrument ZIPs retrieved, at most three simultaneous requests, no retries, 4MiB ZIP and 2MiB instrument text bounds. No observation download. Dec26 sensor-only eligibility T9/12 (two ambiguous, one wrong height), wind4/12 and gust4/12 (three ambiguous, five wrong height). Dec27 exact sensor epoch coverage 0/36, no current inference. Total 29/150 sites audited (=87/450 instrument files); Dec26 provisional strict height-only eligibility T23/29, wind11/29, gust11/29. Remaining121 sites entirely unqualified. Instrument metadata eligibility alone is insufficient to score: still need matching geographic epoch, actual measured observation, complete exact time window, QN and model semantics. Concurrent overlaps remain excluded until source mapping resolves. 00102 actual air-temperature sensor 31m and winds42.6m; 00232 wind9m; 00096 wind12m/10m overlapping; 00164 T2m/1m and wind15m/10m overlapping; 00198 T1m/2m and wind10m/12m overlapping, no arbitrary selection.

Machine-readable original file provenance: records are [station, parameter, status, Dec26 matching epoch rows, Dec27 matching epoch rows, SHA256 original instrument text, SHA256 original ZIP]; each epoch row [station altitude m, instrument height m, from UTC calendar date, to calendar date]. Source path pattern as above.
```json
[
  [
    "00096",
    "T",
    "ok",
    [
      [
        "49.84",
        "2",
        "20190409",
        "20261226"
      ]
    ],
    [],
    "dcba242111e0d90b7e91481016f3f8795f9abe2363afdc314bc47a5172fac1da",
    "9c24b896bb052364dd145772544a646e2f3bf34202e8f5db7f4ea43818efa9ac"
  ],
  [
    "00096",
    "wind",
    "ambiguous_or_absent",
    [
      [
        "49.84",
        "12",
        "20240820",
        "20261226"
      ],
      [
        "49.84",
        "10",
        "20260720",
        "20261226"
      ]
    ],
    [],
    "83f03699787fadd5247f3ef05f38b3f1ed113dfdf7d06b3e081648f77ec05611",
    "cc619e4dee0a1c96abf0bb1a3499197c72b8da3c1e75909751ad3f858c0480df"
  ],
  [
    "00096",
    "gust",
    "ambiguous_or_absent",
    [
      [
        "49.84",
        "12",
        "20240820",
        "20261226"
      ],
      [
        "49.84",
        "10",
        "20260720",
        "20261226"
      ]
    ],
    [],
    "83f03699787fadd5247f3ef05f38b3f1ed113dfdf7d06b3e081648f77ec05611",
    "fd4fb25151e244cf703e2634af23ce4aa5bc95e72ff3a01f16fc9f8f2deff3f1"
  ],
  [
    "00102",
    "T",
    "ok",
    [
      [
        "0",
        "31",
        "20250409",
        "20261226"
      ]
    ],
    [],
    "7e2406a2bbf02c9a1cc1701319f567dc16d6079162602d0ceef4d26b7b9b9e57",
    "3c3acb07350cf48c612ebf1de8e4f1bc3f11c5c6e70bc6b5d3819f766796c886"
  ],
  [
    "00102",
    "wind",
    "ok",
    [
      [
        "0",
        "42.6",
        "20250409",
        "20261226"
      ]
    ],
    [],
    "200edae64d2646fd654ce7a5c8612d473a324124ea14bea79c10195e897100b8",
    "e86a298624f42e6d18c65f821831223efaa38cf4ecba05a21fe452a9f9751f57"
  ],
  [
    "00102",
    "gust",
    "ok",
    [
      [
        "0",
        "42.6",
        "20250409",
        "20261226"
      ]
    ],
    [],
    "200edae64d2646fd654ce7a5c8612d473a324124ea14bea79c10195e897100b8",
    "986aa94e98dfa24ddc361e81a6444c851d28cd6dbbd207da54a8d27137085b25"
  ],
  [
    "00161",
    "T",
    "ok",
    [
      [
        "75.01",
        "2",
        "20110901",
        "20261226"
      ]
    ],
    [],
    "418c7836c17367b6b6e2e4c51d8a05207667ff52aa5afb35aa2484a6998cf9ee",
    "95198ebb82805e91b6dd379228949a847a7b7709fcac1c4abd09acffc4b9daf5"
  ],
  [
    "00161",
    "wind",
    "ok",
    [
      [
        "75.01",
        "10",
        "20210812",
        "20261226"
      ]
    ],
    [],
    "71ec79d35a161302985aaf4636dee15cd7fa1e78faa1e1428669df8c92273499",
    "a8e416eebb9af50fbd30e225ed6d91c848c5276597350658ea82153d17a9964d"
  ],
  [
    "00161",
    "gust",
    "ok",
    [
      [
        "75.01",
        "10",
        "20210812",
        "20261226"
      ]
    ],
    [],
    "71ec79d35a161302985aaf4636dee15cd7fa1e78faa1e1428669df8c92273499",
    "a25f4cfa81a4ffd67ee94be25e70545ad1dc3ed978930b4f80dff7dceb57715d"
  ],
  [
    "00164",
    "T",
    "ambiguous_or_absent",
    [
      [
        "53.91",
        "2",
        "19911031",
        "20261226"
      ],
      [
        "53.91",
        "1",
        "20260518",
        "20261226"
      ]
    ],
    [],
    "c8cfa476dce358d2335893e268e08134a5f5cea96f9daf3d51c431378b12b599",
    "c462ab6da80ea4f078515ae0852f6025649818df3bc4d6c83379491ea6ff3441"
  ],
  [
    "00164",
    "wind",
    "ambiguous_or_absent",
    [
      [
        "53.91",
        "15",
        "20230711",
        "20261226"
      ],
      [
        "53.91",
        "10",
        "20260518",
        "20261226"
      ]
    ],
    [],
    "bdc7a8753cec28aa0c6822a196e64b054f32b1b7102cfc959ed3808093d485be",
    "87c3e4ac4339b6c04d7a216d5d4e528f797a2f76b6a2e596803aaed817cbe66e"
  ],
  [
    "00164",
    "gust",
    "ambiguous_or_absent",
    [
      [
        "53.91",
        "15",
        "20230711",
        "20261226"
      ],
      [
        "53.91",
        "10",
        "20260518",
        "20261226"
      ]
    ],
    [],
    "bdc7a8753cec28aa0c6822a196e64b054f32b1b7102cfc959ed3808093d485be",
    "f87bc91dfb563a28323d76680d9b7c05daeb3774932290802fdb7ef950c6ae6d"
  ],
  [
    "00198",
    "T",
    "ambiguous_or_absent",
    [
      [
        "163.84",
        "1",
        "20260803",
        "20261226"
      ],
      [
        "163.84",
        "2",
        "20260806",
        "20261226"
      ]
    ],
    [],
    "160446107fa86177ef4e14207985528d086353e38f21cd8edaa77d425955d3e1",
    "65fb1592d9445e2f1ba0dd12fdf8ddb5cc880c8886a28452eced4fa3065681ad"
  ],
  [
    "00198",
    "wind",
    "ambiguous_or_absent",
    [
      [
        "163.84",
        "10",
        "20260803",
        "20261226"
      ],
      [
        "163.84",
        "12",
        "20260806",
        "20261226"
      ]
    ],
    [],
    "786aff9efcaff1add8be50155221e61edf029a3c2b49eeb4adc002cd514d2b3a",
    "08ab41d47ad145a6e3b61e7cb9b7cc00f2f9a1e7b2ed5c49d1cf37076ae221fe"
  ],
  [
    "00198",
    "gust",
    "ambiguous_or_absent",
    [
      [
        "163.84",
        "10",
        "20260803",
        "20261226"
      ],
      [
        "163.84",
        "12",
        "20260806",
        "20261226"
      ]
    ],
    [],
    "ef3fb725594dfab706b0651e261fa056544df5b5dc17bd8e7c5d70e73e639aea",
    "8b486b572da6cc28c7b7d77ebb443fecf08b6fa19dbdcfc7d3239309196af2a6"
  ],
  [
    "00232",
    "T",
    "ok",
    [
      [
        "461.53",
        "2",
        "20061215",
        "20261226"
      ]
    ],
    [],
    "8608ee55208161ce3aeea47b6d8719930d0b94a527dbf280682ac91324a92f25",
    "c5e74a494852ce9cede9799901cea3f5c9f915d3351391b1a93040528e124875"
  ],
  [
    "00232",
    "wind",
    "ok",
    [
      [
        "461.53",
        "9",
        "20201027",
        "20261226"
      ]
    ],
    [],
    "45af193f4f6a44fa0a99662be107e9b49d272dfc907a4f7de5284ffcde27fcba",
    "be9024cf91117def9d2dff92d79742b0f9ae9a04a89fb5a5002aa5dc1aec7013"
  ],
  [
    "00232",
    "gust",
    "ok",
    [
      [
        "461.53",
        "9",
        "20201027",
        "20261226"
      ]
    ],
    [],
    "45af193f4f6a44fa0a99662be107e9b49d272dfc907a4f7de5284ffcde27fcba",
    "300e074db4edd439d97d3c0c1ca633464423ad8d97249d840cb2aaa4b6d4848e"
  ],
  [
    "00282",
    "T",
    "ok",
    [
      [
        "239.96",
        "2",
        "20081126",
        "20261226"
      ]
    ],
    [],
    "66ae36a24d9e0fa5ecce9713101291fc0dd7dc733d15e92de7ac3113b5568ff5",
    "b787201e8435a3c29b8036c9d8f03bc94a86ed47c6ef7511270854140a9b3a0a"
  ],
  [
    "00282",
    "wind",
    "ok",
    [
      [
        "239.96",
        "10",
        "20201020",
        "20261226"
      ]
    ],
    [],
    "7a0c91fd85316440ff932b03f693f7d53d5ed6aa618b8f5ef3fa989372ed0ec9",
    "a278038074c3fe058e2c0a187da68d70b0b0b5d965fba93a003ddb168c22f845"
  ],
  [
    "00282",
    "gust",
    "ok",
    [
      [
        "239.96",
        "10",
        "20201020",
        "20261226"
      ]
    ],
    [],
    "7a0c91fd85316440ff932b03f693f7d53d5ed6aa618b8f5ef3fa989372ed0ec9",
    "5ad1286ed04c7fbf1562bd69bb3a1cbe3d624363d1782313251891e2d474843b"
  ],
  [
    "00298",
    "T",
    "ok",
    [
      [
        "2.67",
        "2",
        "20070511",
        "20261226"
      ]
    ],
    [],
    "da54d77af088a782d5f2d0f9d14b54f9e394f09560642535882075553ea19827",
    "e8b01a64603d6b573f8b91888990a8292ad9fafe5dfa9ebc49296370ba64896d"
  ],
  [
    "00298",
    "wind",
    "ok",
    [
      [
        "2.67",
        "10",
        "20240213",
        "20261226"
      ]
    ],
    [],
    "b7c3dbe1fe40781bc367cb5835fea41e4af68eb01d0a09065d841b9768436ff0",
    "49a8c7cff52aee89dd4a735d62ecc5f5c61cf5da32fcf36e14ef09f2d39b6a3a"
  ],
  [
    "00298",
    "gust",
    "ok",
    [
      [
        "2.67",
        "10",
        "20240213",
        "20261226"
      ]
    ],
    [],
    "b7c3dbe1fe40781bc367cb5835fea41e4af68eb01d0a09065d841b9768436ff0",
    "c0c96a1e348febd5a5eb31cf1acda98fe97a53146b39009aa401ee2ad34be3b7"
  ],
  [
    "00303",
    "T",
    "ok",
    [
      [
        "54.81",
        "2",
        "20200818",
        "20261226"
      ]
    ],
    [],
    "6fa46ce12db564c4ff68cef175a1a9065cfdd84feb314c122e21b9eb019d7d33",
    "0d5eefd57983875f906f12896421425f2d163bf89377e3e857ab0376a27d3eff"
  ],
  [
    "00303",
    "wind",
    "ok",
    [
      [
        "54.81",
        "18",
        "20221107",
        "20261226"
      ]
    ],
    [],
    "ce8821ea9b09b815dd933b026b12260f131bfcc620ca4893961e5dac488d359f",
    "cab95394729626f66534aaceed823ba7c7fb72dcc38b6acf65650774f33a9a7c"
  ],
  [
    "00303",
    "gust",
    "ok",
    [
      [
        "54.81",
        "18",
        "20221107",
        "20261226"
      ]
    ],
    [],
    "ce8821ea9b09b815dd933b026b12260f131bfcc620ca4893961e5dac488d359f",
    "ee57f16a2b7750cd50a9298a37735222a43bd8a52eb056137b2cdbc1b6afe8c4"
  ],
  [
    "00591",
    "T",
    "ok",
    [
      [
        "44.72",
        "2",
        "19911031",
        "20261226"
      ]
    ],
    [],
    "0e4b6dbc703a53dad03de235c6e908527f0f513f18c98d877e5204896603a6aa",
    "70e6bdbd054cb94d4801f9e83393da679ae3ecb599a8902d3df4c1eec4d6b298"
  ],
  [
    "00591",
    "wind",
    "ok",
    [
      [
        "44.72",
        "15",
        "20210427",
        "20261226"
      ]
    ],
    [],
    "23d72fe5a815c01f3a760e0dada4f5c147cee314fb48743f169967542fb6b401",
    "b32971f324ddad975607f8f1d8b173294df2a47ec003d16a3c09929d35587480"
  ],
  [
    "00591",
    "gust",
    "ok",
    [
      [
        "44.72",
        "15",
        "20210427",
        "20261226"
      ]
    ],
    [],
    "23d72fe5a815c01f3a760e0dada4f5c147cee314fb48743f169967542fb6b401",
    "99a9601c8ac4ef7164d00215c48f89cc7598e4338c4b6505ec4f1ec137901af0"
  ],
  [
    "00656",
    "T",
    "ok",
    [
      [
        "607.3",
        "2",
        "20000831",
        "20261226"
      ]
    ],
    [],
    "a7869f9b49c63c01206cc1a2c1a14263b39e14b0b25cf94524889ab8f47dcde4",
    "28bfc465da24850795aaa5350815a27a8c4b4b4dd22e657f090b9963f7d6a83f"
  ],
  [
    "00656",
    "wind",
    "ok",
    [
      [
        "607.3",
        "15",
        "20260402",
        "20261226"
      ]
    ],
    [],
    "739e91d2b7771e51f07bbc6014a0be5b3a3c403f804d5e9f0518c6ea143cdc16",
    "d9edda60c1672e5854cc410363f8e020cc49f23ec2a4f17c5df21c40d655b3b3"
  ],
  [
    "00656",
    "gust",
    "ok",
    [
      [
        "607.3",
        "15",
        "20260402",
        "20261226"
      ]
    ],
    [],
    "739e91d2b7771e51f07bbc6014a0be5b3a3c403f804d5e9f0518c6ea143cdc16",
    "52e05ff388b03cb2e5c52bbc1d7f7f31cc21f2a2269c1d73c926e673e59236d9"
  ],
  [
    "00662",
    "T",
    "ok",
    [
      [
        "81.44",
        "2",
        "20060601",
        "20261226"
      ]
    ],
    [],
    "452acfe3486f2857df53076415e1671d8aee9ff58f7b4b128928724fe93dda8a",
    "638aaf89e08e35e85512fb62bae2a6f8c3b2d1d4510dbbf578a6150f90cf4d21"
  ],
  [
    "00662",
    "wind",
    "ok",
    [
      [
        "81.44",
        "10",
        "20230906",
        "20261226"
      ]
    ],
    [],
    "c8b8ccf8526592855f2d5c61d4f4251c622f4fd9e9054e62da841811e43a2d32",
    "8a79eff1a6e818c1bccd9faa9f1ae7f7c93ad999e512445f59085b3c449e46da"
  ],
  [
    "00662",
    "gust",
    "ok",
    [
      [
        "81.44",
        "10",
        "20230906",
        "20261226"
      ]
    ],
    [],
    "c8b8ccf8526592855f2d5c61d4f4251c622f4fd9e9054e62da841811e43a2d32",
    "350aa06c717baa9c3cd5bb8eb77d8db9e8b86660c15d3329d2b5580ba2034971"
  ]
]
```
