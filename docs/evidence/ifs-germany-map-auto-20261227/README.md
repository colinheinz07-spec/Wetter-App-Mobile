# IFS German-map automatic replacement selection — inert P0 QA draft (27 Dec 2026)

No application source path is modified on this evidence-only branch. No PR, production release, workflow dispatch, import, worker or warning changes. This draft must still be reviewed and fully regression-tested before adoption.

## Confirmed live case
At 22:02–03 MEZ the actual #44 Live-App displayed Freilingen expert IFS row 27 Dec13:00 MEZ (12Z), +36 h, 6°C, 16 km/h and <0.1 mm/h. One IFS row. Exact data repo global fallback `2a7c9cda320010b2ff6007edad60cd76bcc56231/point-index.json` blob176549ec02141433a55fc89f8566955468e619c5, point-5-2.json.gz SHA256 709d94076008f86b18f46325bc2876264ca25466a9a5d44cd15247c6a3d70b8b, cell443 7.75E/50.5N, +36 T5.7°C/W15.5 km/h, +30/+36 cumulative9.2→9.5mm = 0.05mm/h. Germany auto map still selected regional06Z 0.1°, even though global12Z 0.25° already available as selectable alternative. Explicit 12Z rendered genuine 0.25° Originalraster, 6 h cadence, IFS-Ersatzlauf, validity 28 Dec01:00 MEZ. Source geometry [-25,42] × [34,71] covers nominal German map bounds [3.8,16.7] × [46.3,55.8]. Actual +12T/+36T/+36wind/+30rainTotal/+36rainTotal fields from source commit each had 2067/2067 nonmissing cells inside enclosing German map viewport and 40,081 total values. Exact SHA256 respectively a406cfb6893137420dbd9e55e6da031510ed4334c651f1b6d922c18c45f34989, 88a5d79eae264d0fe90bd2b3433a4c9780e7fda10f4ade2c4ad3ce8ba48ede04, 44b3aa4579388ed40e6351b20facb42825f52f848f41d4a0eb769e13a2be8481, 54a8f7c1313ffd22e9a93a553cc44c4b9a63efc9845cba8c5fe666c547e126ce, 78fd721c97826dada5866f6840bf8aa23b997b23af2bcb1e2e40477959074d2a. Map +36/precip fields match point tile; not a meteorological validity or hazard score.

Latest inspected warning snapshot ad968a76da49854f2d6297017436791ca1d4defa generated21:01:49Z, SHA256 869787a5ac50671f3d9e019252b3341a211d5f557b56bbfc991cc7e36ff60d5d, still regional IFS-short06Z0.1°, 1 family. This proposal changes neither warnings nor model importer. Regional import was still ongoing in run52170974697 job161325788323 during the last requested check.

## Patch scope
Base main `857056f45ea6ac94daef387ce3120a67c44bad76`, unchanged actual live app.js SHA256 51507236c61ccf4068e9bb711c2a90b6220637605403040fffdadf9a33243a97. The tested local candidate SHA256 was 84be7cdde65854ecbe6fe7d4d7eeed3309b9e0072980121cc0644e626d083d9f. `ifs-map-auto.patch` touches only IFS German map selection: combine available validated regional/global map manifests by initialization time if global covers nominal Germany, same-cycle finest resolution first, equal-resolution regional first; preserve existing explicit old-run selection. Auto target-time selection uses actual published parameter-required future leads and prefers a model with a valid lead at/after target when available, preserving the old long-horizon run for targets beyond the newer capped run. If every model expires before target, existing behavior still shows its actual available final lead (not a fake time step). Other regions/models unchanged. No artificial 1-hour or 3-hour fields from 6-hour data, no synthetic weather. Invalid/unknown field stays unknown. Spatial check is geometric nominal-viewport coverage, not proof every field cell is valid. Fullscreen padding beyond nominal viewport can be outside product coverage; missing cells remain missing. The existing actual field packet validation (schema/run/generated/hour/field/length) remains. Newly declared but actually unavailable/failed HTTP field packet recovery is **not addressed or validated by this selection patch**; no assertion of fully robust automatic fallback for transport failure.

## Original manifests (unmodified, bytes checked against Git object IDs)
All source paths `index.json` in Wetter-App immutable refs:
- global.json: 2a7c9cda320010b2ff6007edad60cd76bcc56231, blob 0f273b67370248b464ee7417375748a2e12dc8bd. 12Z, generated20:15:26.633338, actual publication reported20:55:30Z; 41 core6h frames through+240.
- regional-short.json: d55706e560f5b88e3e4650dc123fb38e5fdcc232, blob85497eef8833fddf7dcfccf82b832ceb611a0922. 06Z, generated14:44:44.897622, 49 core3h frames through+144, 0.1°.
- regional-main.json: cfcc790518d9fb2066578d6f9219562c6508873c, blob70ab9587d85092acbd929c3525a3b963b2f1d4c3. 00Z, generated10:06:04, 85 core frames through+360, 0.1°.
- regional-fallback.json: 0ee76721fe884e97dee68e88d5b292c614c31d58, blob21ddd9e11170bf8c6009af477e3d8803f6644f77. 00Z, generated08:24:39, 85 core frames through+360, 0.25°.

The original index manifests are included as metadata only, not meteorological values. Source code is not duplicated as an active file. Test uses actual app functions extracted in VM, freezes wall time after confirmed publication, keeps observation/model data immutable. Same-cycle replacement and later short-cycle controls are deliberately synthetic metadata-only tests; no generated weather data.

## Reproduce isolated test
Fetch the exact base app.js from the reviewed commit into a scratch directory, then apply patch **in that isolated directory only**:
```sh
mkdir -p scratch/assets
git show 857056f45ea6ac94daef387ce3120a67c44bad76:assets/app.js > scratch/assets/app.js
cp scratch/assets/app.js scratch/baseline-app.js
(cd scratch && patch -p1 < ../ifs-map-auto.patch)
sha256sum scratch/assets/app.js
node --check scratch/assets/app.js
node test-ifs-map-auto.cjs scratch/baseline-app.js scratch/assets/app.js
```
The initial local run passed node syntax check and all four groups:
1. Actual 06Z regional → 12Z global 0.25°, exact 41 six-hour steps to +240; first real future +12; +36 matches point-run.
2. Actual old explicit run, 3h field falls back to actual 3h regional, 6h global works, unknown field has no lead, target Jan8 selects actual old main +288 instead of truncating newer global.
3. Synthetic same-cycle 0.1/native upgrade, equal-resolution regional priority, partial global coverage exclusion, no valid map→null, later short/older main target, no Europe behavior change.
4. Synthetic non-IFS GFS ordering parity.

Subsequent unchanged existing test-ifs-fallback-app.cjs rerun was interrupted by executor disconnect before results, so no additional existing-regression pass claim. Full browser regression and actual production deployment were **not** performed for this draft. No CI or release run initiated.
