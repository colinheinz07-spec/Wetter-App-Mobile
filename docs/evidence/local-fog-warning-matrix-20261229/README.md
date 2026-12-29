# P0: separate fog diagnosis from quantified local warning, 29 December 2026

**Inert review artifact only.** No active source, production, workflow, Push, thresholds, or lead-time changes have been committed. Base: Mobile `857056f45ea6ac94daef387ce3120a67c44bad76`, active guarded release #44.

## Actual source evidence

The immutable production **observed-surface** snapshot `6f7c9bce16049a49cb6dae78db0ef1ed05774e83` contained `surface-observations.json.gz`: 1,373,443 bytes, SHA-256 `52424c9142092c1013118630aa835785f3b9d687f963b5aacc99c980936ec340`. Generated 2026-12-29 03:31:25 UTC (epoch 1798515085). It included 27,996 rows and 661 latest station IDs. Seven of the last-per-ID rows within 60 minutes of generation reported explicit fog; all seven were measured at 03:00 UTC. The attached `actual-stations.json` contains those rows as inspected (JSON numeric formatting normalized), including exact station coordinates, heights, visibility and explicitly reported rime. It is not representative of nationwide hazard truth, and is not a forecast replay.

| DWD SYNOP station | Station height | Measured visibility | Old local warning | Candidate local warning |
|---|---:|---:|---|---|
| Kahler Asten 10427 | 839 m | 560 m | L1 | Fog diagnosed, no local visibility warning |
| Wasserkuppe 10544 | 920.4 m | 130 m | L2 | L2 |
| Grosser Arber 10791 | 1436 m | 80 m | L2 | L2, explicitly reported rime |
| Hohenpeissenberg 10962 | 977.2 m | 270 m | L1 | L1 |
| Hoherodskopf/Vogelsb 10534 | 739.8 m | 80 m | L2 | L2 |
| Schmuecke 10552 | 937.6 m | 270 m | L1 | L1 |
| Kleiner Feldberg/Tau 10635 | 822.1 m | 2530 m | Nebelpotenzial risk | Same, not confirmed local dense fog |

**Cause:** `assets/observations.js` stationFog diagnoses explicit fog at ≤1000 m or when visibility is unavailable. Before this correction, `assets/app.js` localWarnings assigned L1 to every observed diagnosis above the L2 threshold, including missing visibility and values 501–1000 m. National station markers separately used only <150 m → L2, otherwise L1, thus also warned at 560 m, missed L3 at <50 m and labeled missing values with L1. Local modeled fog already had ≤500 m L1, <150 m L2, <50 m L3, but the potential suppression check used the unrelated 250 m cutoff; modeled 251–500 m with high saturation created duplicate fog and fogpotential. All these faults are reproduced by direct execution of the old/candidate functions, not a claimed live browser reproduction.

## Scope of correction

- Introduce one explicit local measured-visibility severity helper exported by observations.js. The app and national map normally use it; exact old-asset compatibility fallbacks preserve local forecast decisions if the new helper has not loaded. For finite nonnegative visibility: local L1 ≤500 m (including 150 m), L2 <150 m (including 50 m), L3 <50 m. Anything >500 m, nonnumeric or unavailable has no local visibility warning level. This does not invalidate the broader weather classification or the fog report. Rime remains based on the input's explicit flag, never on a temperature heuristic.
- National station marker and its availability filter use the same local severity; a station observation is a point, not area extrapolation. Unquantified or >500 m fog is still visible as non-warning diagnosis in the selected detail, without a false level. Existing stage/eligibility remains.
- Local forecast keeps its existing 500/<150/<50 matrix. Exclude an identical interval's redundant Nebelpotenzial only when that interval already has a modeled visibility warning. Separate non-warning intervals retain potential.
- **Regional forecast producer untouched.** Existing `scripts/ingest-mobile-warnings.py` L1192 has `levels(-v,[-.25,-.05])`, with inclusive L1 ≤250 m and L2 ≤50 m at L838–842, no L3. This discrepancy between existing regional model and local matrices is documented, not silently harmonized. Existing regional signals, model families, official warnings, and Push remain unchanged. The user required all already established thresholds remain unchanged.
- Unchanged limitations: visibility in forecasts may also be reduced by rain/snow and cannot alone prove a fog cause. Spatial coverage remains the existing ≤1.5 km/height-compatible observation representativeness and point markers; no new independent topographic or satellite evidence. Hysteresis/lifecycle across 5-minute packets requires separately validated causal update evidence; no blanket hold or unsupported warning expansion included. Existing station fog classification, direct rime, risk annotation, current air/surface forecasts, and warning rules unchanged. No untested hazard classification from humidity alone.

## Reproduction on authorized exact base

Apply `fog-warning-local-matrix.patch` to the exact base in a test checkout and copy `test-fog-warning-local-matrix.cjs` to `scripts/test-fog-warning-local-matrix.cjs`. The test embeds precisely the necessary fields from the seven original rows; full extracted originals are available as `actual-stations.json`. Execute:
```sh
node --check assets/observations.js
node --check assets/app.js
node --check assets/national-warnings.js
node scripts/test-local-warning-signals.cjs
node scripts/test-live-fog-weather.cjs
node scripts/test-observations.cjs
node scripts/test-national-warnings.cjs
node scripts/test-fog-warning-local-matrix.cjs
```
The three syntax checks and five test programs completed **exit 0**, using read-only in-memory exact pinned repository sources plus the candidate edits, original repository test fixtures, and mocked weather sources. Separate direct V8 execution reproduced baseline/candidate local warning outputs for all seven actual rows and 11 forecast visibility controls; all passed. A browser/published candidate was **not tested**, so it is not production-ready or a completed user acceptance.

Candidate SHA-256:
- observations.js `b1034aafb18e1687a57ffca07c804a13e3c0372814f087c30990db41009313d0`
- app.js `52ecd4596106cb21f08aa430b8f18ce88d2e61ba5f0177f776957bb8ac4b81d8`
- national-warnings.js `e4e80c73a25096fd00e3c544c0433f3188c90a00087a21ce91a0f4e122b02be1`

The app.js hunks touch only original lines 4311 (new helper before localWarnings), 4322 (observed level), and 4340–4341 (forecast fog/potential). No snow, event-merging or Push implementation touched. The national-warnings hunks touch original lines 185 (helper), 733 (test export), 942 (station marker), 1053 (filter availability), and 1091 (point detail label); event grouping is not touched. Integrating other work requires exact patch rebase and full regression.
