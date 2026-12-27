# P0 radar quality: completed-hour endpoint blind spot (draft, not production)

Evidence collected 27 Dec 2026 after 19:21Z. Current public `mobile-radar-history/radar-history.json.gz` generated 19:21:01Z compressed 2,086,332 bytes SHA256 `ce2f3f98960f778baa7248b8205e5874555b5a2fd2268e8c0a0cf822639b8e0a`. It published four preceding 18:00Z matched-hour suspect history display cells (three native pixels), but not Segeberg; current quality cells empty. Existing producer replaces overlapping RY with RW for actual observed amounts, separately retains raw intervals for cross-check. This proposal changes only qualification of a historical case where the last isolated high echo falls at the completed-hour endpoint, not raw rates/amounts, warn matrix, or actual published warnings.

Original direct DWD HDF5 URL template: `https://opendata.dwd.de/weather/radar/radolan/ry/raa01-ry_10000-261227HHMM-dwd---bin.hdf5`; for RW use `rw/raa01-rw_10000-2612271800-dwd---bin.hdf5`. HDF5 quantity and start/end timestamps checked; native geometry projected via CRS metadata. Source hashes and native Segeberg x247,y552 (10.13E54.05N), all 24 neighbors of qualifying high-rate pulses below 2mm/h. Rates are actual source data rounded here to 0.01 mm/h.

| RY valid UTC | Native rate mm/h | SHA256 |
|---|---:|---|
|17:05|17.65|7aa7567592a7bfeb163e8c3210d05202af72cd754139be9a4f3ac47e9ec117e2|
|17:10|0|557ab39cedadbd27dba4f5e5d7985c31b2d612665e5e4f457dc0e597046dbc3b|
|17:15|93.99|c2d8985a022680bdb99afd90017535bf4f59bb92e4d418661b16d4560fbb8fc5|
|17:20|0|0284a3b3b370f91a912f7cd250d735d71e39499c953228444f7711599b0a49eb|
|17:25|111.37|40418800685e0abd04f99269acf09dfd64650dcce25fca700291221dd0f10eec|
|17:30|0|492ffbb6345eccf420b323f2750643307516619d2d09fc544389e59914662e4e|
|17:35|0|faa3b483e470d65712de828086ef18accaa21e5ab4f7eadbbd96e4e6f02ecb9c|
|17:40|7.44|fa25363274510a4e794d1327d542ceb17952dad8ee073997ff273a7beaafd498|
|17:45|0|647b214b3296107b530db367f9ee0fea3a6f63fd0efd55935105b6401797d783|
|17:50|17.65|0c21084497c9b2b0d45c777f2c5b1829d4cc94e6ae72d39930e9b0e44c76cb0f|
|17:55|0|5a64a0681545ecd71f76dc2ba5bead26fe7f16a8ab811ebaf6949140b57654da|
|18:00|147.18|5f030e1d2e567881a420305f23fa9c740dc80e9a9b14d6a5f692e65bcfc81f6b|

Matched gauge-adjusted RW 17:00–18:00Z exact center/neighbor 0mm, SHA256 f0837a83c0c11771456adc25c1ffb2c74ddadf59b6bccda49194cf6e9c280372. Sum original RY rates /12 = 32.94mm (published per-scan packed sum 32.93mm), five high isolated pulses with multiple actual dry separations. RW is independent correction evidence, **not proof no precipitation**.

Other native cells in same exact matched hour: x461,y648 11.3033mm vs0, x272,y534 14.4542mm vs0 (two geographic display cells), x265,y533 11.1508mm vs0; corresponding published history 11.30,14.46,11.15mm. Endpoint flaw: old code required a dry scan after final pulse inside matched hour; impossible when pulse equals hour end. New case requires zero RW, ≥3 isolated highs, ≥2 known dry separations between pulses, exact matched full RW hour/RY scans/geometry. Old rule otherwise unchanged. A later exact current isolated pulse remains required, independent corroboration protects the warning. No values set to zero.

Actual original 18:05–18:30Z all same native center and 24 neighbors zero:
- 18:05 a27d38eb06989f396618f141a7ff8530950933d33752e12dbf267c4fcccce67b
- 18:10 823824e7cc4b70211abf3e904c31b8e7c3776c46ef1cdf097efd7ee4c18cfb38
- 18:15 4d5ba8bee987941f635fd23c3a2ac13e1150efa6a1d15ef12f165ab6ec92fa4c
- 18:20 76c24264f5623cb7f6b4540bdb8bf6f8f71a9920f1898133cc38424d57c9ca81
- 18:25 55a2bad21f68eb1ffc5442f71f4ee85a6ffe30d780322c0e6da678f49272497f
- 18:30 d66f23d888a754d1ca3b80cea5435c8cf61dfe9c7f3b966121bc5b75ab92d84d

Therefore candidate records matched historical evidence, does not create an active quality decision in the observed dry period. Synthetic later current same-pixel recurrence verifies behavior, not a real observed recurrence.

## Regression
Existing nonpublishing radar history regression ran via exact source in local module: all existing checks PASS (retention, no overlap, RW priority, retries, atomic failure, raw rolling hour, old quality criteria). New endpoint exact packed fixture, synthetic single localized endpoint, matched nonzero RW, continuous wet/dry-gap absence, missing endpoint, changed geometry, and no later same-cell recurrence PASS. Client exact validation Node extraction PASS; age/time/rate match, reject invalid endpoint count/RW/time. Historic positive-control 1,152 YW scans were passed for prior rule only; exact historic dates and locally cached files not recovered following cloud reset, so **new endpoint branch historical true-positive acceptance remains unverified**. No production deployment. No threshold or push change.

Separate confirmed current UI semantic issue 19:15Z at 9.93/9.94E48.66N: both coordinates same native x538 y875; RY original 76.46 mm/h with all neighbors zero, raw 6.3717mm/5min; SHA256 8bd21ba1a04a6b5ca76483393ae748740fde0a567c962819a1bac0430ef1a068. At 19:20Z center and neighbors all zero, SHA256 3770ad4b4a2367550213e3de7c69f47b182e9aa7a503595e0e069aab9c99f441. No independently corroborating weather warning evidence shown by parallel audit; do not infer actual matched RW until 20Z available. Rate-only L3 semantic correction is separate from this endpoint candidate, not changed here.

## 27 December 2026 compatibility review against exact productive #44
Reviewed active #44 pin `scripts/rollout-reviewed-daypart.py` current main `857056f45ea6ac94daef387ce3120a67c44bad76`, UI commit `7526719261f1f87cd8f9344cf5e49ba8d4525659`. Old live observations.js Git blob `6bc63ec0095592be2cb941597503b149ee3930fc`, national-warnings.js blob `393710495041f4a83ab274fdb6caf2f730c809a3` SHA256 `50660b505a41ed484befd87e9a53cd4366870f5f732bcd0795094b53afa0a041`. Prior draft8401 client blob `f683bd12edfef752c7068c0ce1ec233abaea4fc9`; producer baseline blob `9d776ffd3a1182592b894ab3868f1611c8fb439a`. All 4 changed baseline file SHAs verified against exact #44 main.
 
### Backward compatibility limitation in initial draft8401
Old #44 client validates original intervals first, then optional rolling and quality packets independently. Quality validator requires strict `lastPulse<hourEnd` for every `cells` row; client never reads producer-only history. Actual 18:30 case (endpoint historical, no active recurrence) passes in old and new, no active quality. In a **synthetic** later-current recurrence with both endpoint and old ordinary quality row, initial draft8401 combined list caused old client to drop the *entire optional quality list*, including valid established legacy row; observed RW/RY intervals and rolling quantities unaffected. #44 warning decision correctly keeps the intense observation neutral even when optional quality absent, not a standalone L or entwarnung. Still avoid loss of prior annotations.

### Additive revision
Original schema1 `cells` list remains unchanged and contains only strict legacy rows. Strong endpoint current rows (after a later exact actual same-cell pulse) are emitted in optional `endpointCells` only. Old clients ignore the additional key, retain valid legacy quality, preserve original raw intervals and rolling data. Revised client validates each list independently; endpoint row requires lastPulse exactly matched hour end, RW=0 and >=3 isolated highs (producer additionally verified >=2 observed dry separations, exact full matching RY/RW/native geometry and later exact current pulse). Each array and combined size capped at4096; sorted native-grid display IDs; conflicting duplicate across lists discards endpoint extension only. Invalid old list may be omitted while a separately valid endpoint list is accepted; unknown shared schema/time rejects optional metadata only. Index preserves an exact match of current point/time/rate. No source or timestamp fabricated.

### Exact saved-data/module tests
- Actual Segeberg compact replay at18:30Z: RW0 in prior matched hour, six later original zero RY scans, rolling RY14.35mm (17:30–18:30), all original interval timing preserved, no active quality, current0. Secondary compact fixture explicitly missing remained NaN (not an actual claim about an adjacent station). Both #44 current module and additive module pass.
- Synthetic later recurrence: RY33.46mm complete rolling, RW0 prior exact hour, current amount2mm/5min/rate24mm/h; original legacy history 11.30, endpoint history32.93. Old #44 on revised additive packet retained legacy quality, new retained both; both raw and rolling identical. No leveled warning (neutral rate displayed); not a real later recurrence.
- Old packets, endpoint-only, empty lists and omitted legacy safe. Malformed endpoint RW>0, count<3, wrong lastPulse, cross duplicate, >4096 array rejected independently without dropping valid legacy. Malformed legacy RW100 does not discard valid endpoint in revised client. Unknown schema/future q.end discard optional only. Wrong scan/rate rejected. All raw intervals, rolling, actual missing value preserved, no standalone rate warning or false all-clear.
- Producer full nonpublishing regression exact code executed with unused HDF/CRS imports stubbed (decoder itself mocked in tests; originals independently decoded earlier, not re-fetched): existing all checks PASS; additive split mixed synthetic ordinary/endpoint and actual later six dry scans PASS. Old producer rollback with mixed history filters unsupported endpoint only, retains ordinary row; new keeps both. No raw-data changes.
- Full original Node observation regression test (same complete module and saved original fog replay fixture; exact #44 warning decision functions supplied for new neutral-rate assertion) and new additive assertions all PASS exit0. No new source queries. Prior Sept13 historical 288 quasi-gauge-adjusted YW controls are documented separately in #219; positive independent current endpoint warning skill not established. No claim of broad endpoint false-alarm reduction or new warning detection.

### Deployment recommendation — NOT activated
Guard and deploy the backwards-compatible consumer first, verify old-packet and existing live radar history/rolling quantities in exact browser version; only then consider activation of producer extension in existing workflow once the remaining positive endpoint controls/QA are validated. Even if cached legacy clients remain, separate list prevents loss of current legacy quality. Keep #44 warning semantics unchanged, existing schedules/workers preserved. No new source download, PR, merge or deployment in this additive-only draft.
