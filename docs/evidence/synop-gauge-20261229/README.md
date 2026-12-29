# P0: Quantitative station precipitation — delayed evidence only (2026-12-29)

**Inert review artifact. Not production.** Baseline Mobile main `857056f45ea6ac94daef387ce3120a67c44bad76`. No workflow, Worker, warning threshold, lead time, Push, map, model or consumer changed. Do not apply without reviewing packet weight/retention, producer and legacy consumers, source QC and measured latency. This is not a real-time warning gate, calibrated detection score or claim of improved forecast lead time.

## Actual national DWD SYNOP GeoJSON audit

Source already downloaded by the surface producer: https://opendata.dwd.de/weather/weather_reports/synoptic/germany/geojson/ . Existing decoder `scripts/ingest-observed-surface.py` retains first value per short name and does not extract quantitative station precipitation. Rain-only subsets can disappear from its existing surface row output. DWD copyright/reuse information: https://www.wettergefahren.de/copyright.html . DWD binary code book 0 13 011: https://www.dwd.de/DE/leistungen/pbfb_verlag_vub/pdf_einzelbaende/vub_2_binaer_barrierefrei.pdf?__blob=publicationFile&v=4#page=199 . Source official/open-data; attribution required in any published new use.

All nine selected batches, compressed total 2,290,870 bytes. First pass inspected ordered descriptor groups; one bounded repeat quantified latency and extracted exact source slices. No other stations downloaded individually except one Montabaur CDC comparison.

| Filename timestamp UTC / MW sequence | Directory Last-Modified UTC (not measured station arrival) | bytes | compressed SHA256 |
| --- | --- | ---: | --- |
| 02:25 / 715 | 02:30:06 | 168766 | 58f0c0f8572219da8bf64e8b1c9c0c09d65a70577e36c73d412f006d7956765d |
| 02:31 / 716 | 02:36:08 | 342137 | e850dccb28b7fb81c95c8262bd24e59dbc2efdc4f60404c1beb6c31e68e21442 |
| 02:36 / 717 | 02:43:01 | 449749 | a3aafec9091ec12f6baec50f30e7b592ce6cc10c868dd18f90e35ad19563fd69 |
| 02:45 / 718 | 02:50:55 | 16502 | c05e46d77103e83810f029a2e26f27bfa86c877048d70891bba519844129f3a0 |
| 02:55 / 719 | 03:01:05 | 286062 | 14ce9764318e0f9a2a0295f57f2382a4e55ad6a7dd3771dedd13ceca1cb47c3d |
| 03:01 / 720 | 03:06:10 | 696778 | fe025538554555774de00296fecebc4d5781ab2abae1de840a070b7f711baef9 |
| 03:07 / 721 | 03:12:33 | 149232 | f44dbc5d6a157021c62eefdee965d2b0d43d9810624b50d1a9b11aed97528753 |
| 03:15 / 722 | 03:20:10 | 12407 | 3532754374b198a11b6ddac8edbf6f9dd962d6c1d4b999555ea484e777846a32 |
| 03:24 / 723 | 03:29:06 | 169237 | f597501363bc843735f122742ba7f80b61da8d4da076fe8ccd9728a3f2d9f332 |

Filename: `Z__C_EDZW_20261229HHMM00_bda01%2Csynop_bufr_GER_999999_999999__MW_NNN.geojson.gz`. The time above is filename/directory publication, not report validity. Aggregate exact sequence: native gauge height (unit m), timePeriod -10 min, totalPrecipitationOrTotalWaterEquivalent kg m-2, durationOfPrecipitation min, timeIncrement -10 min, timePeriod -1 min. Children of the replicated minute descriptors are not duplicate aggregate totals. 1 kg/m² water equivalent is 1 mm water-equivalent depth, not depth of snow or radar rate. Multiple sensor heights are preserved and must not be mixed.

6,657 observed aggregate descriptor occurrences: 5,716 zero, 384 positive, 557 missing. Group heights 1 m:5,007; 1.5 m:914; null:550; 2 m:174; 3.25 m:6; 3.7 m:6. No explicit quality/confidence/associatedField descriptor found in the decoded properties for this sample. No -60 min or -1 h adjacent amount group found in the nine tested batches; **not an absence claim for every DWD product/other hour**. Separate -30 min group 994 occurrences (648 zeros,141 positives,128 negatives,77 missing) is not accepted by this candidate. No 30-minute +10-minute arithmetic, no invented native hourly total.

Strict measured 1 m descriptor subset only: 5,000 unique nonnegative finite station-report windows across 753 distinct local identifiers (no conflicts on amounts in this audit). Lag = earliest observed selected batch's directory Last-Modified minus source report time, not first successful importer publication or exact earliest upstream data arrival. Denominator 5,000. Minimum 970 sec, median 1,570 sec, empirical p95 2,581 sec, max 5,770 sec. These are sample bounds only, not service guarantee or per-station lead times. A 5-minute app polling interval does not eliminate delayed source reports.

### Montabaur positive-protection context

The historical 13 Sep 19.03 mm CDC point vs 14.1 mm RW raster comparison is separate evidence; the sample here is dry/deferred, not a severe-event replay. SYNOP identifier 3340, Montabaur, coordinates [7.80612, 50.43826,265] closely match CDC station metadata for 03340 from previous audit (7.8061,50.4383,265). Name and coordinate match with co-located measurements strongly supports a candidate mapping, but no official WIGOS-to-CDC registry mapping was verified. Do not count as independent observations. Exact SYNOP aggregate totals 0 mm at report times 02:00,02:10,02:20,02:30,02:40,02:50,03:00,03:10 UTC. Six contiguous report times 02:10..03:00 span [02:00,03:00]; observed sum 0 mm (source QC not verified; not all-clear). Last needed batch directory availability 03:29:06 UTC; 03:10 report was also in that batch. Missing intervals are not zero.

CDC comparison:
https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/precipitation/now/10minutenwerte_nieder_03340_now.zip
One HTTP 200 pull at 03:37:06 UTC; 869 bytes, SHA256 8909345b7e6ce2917ce70cbc91d6bb6d2c72cdbe881c777339daad4b66e079ac, Last-Modified 03:10:04 UTC. Latest actual CDC report 02:50Z (47m06s old); six overlapping 02:00 through 02:50 UTC each RWS_10=0.00, QN=2, indicator -999 (unknown), duration -999 (unknown). SYNOP includes report 03:10 and thus more timely in this sample but still delayed. Same station and unknown QC/indicator; cannot establish independent dry verification/current safety.

## Candidate and offline regression

`synop-gauge.patch` adds provisional evidence extraction to the existing ingest code and one optional top-level `precipitationObservations` object, leaving existing observations/grid byte-equivalent at the function level; no extra fetch or workflow. Rain-only rows live in the separate *optional* evidence array, not the existing surface row list. Last 120 min only, sorted exact source descriptor indices and contiguous recognized group, valid explicit report UTC/time and sensor height, nonnegative finite amount; missing, negative/trace, wrong period/unit, missing/ambiguous height not accepted. Conflict per local station/time (including geometry/height) is excluded, exact duplicate not counted twice. `quality='unverified-national-SYNOP'`, `warningEligible=False`. `retrievedAt` is this retrieval time, not source arrival/publish history. An extraction exception must not suppress original rows.

`source-slices.json`: 11 actual descriptor slices selected in the audit, with sequence and validity UTC. It omits unrelated original report fields; not complete original GeoJSON or an independent event-truth dataset. Repeated minute child, malformed/invalid, duplicate, conflict and ordinary temperature probes are deliberately synthetic transforms of these fixtures. No weather data is fabricated to fill missing real intervals.

Run on independent scratch copies of baseline and patch-applied candidate:
```
python test-gauge.py.txt /scratch/base.py /scratch/candidate.py
```
Actual inline execution PASS: 11 fixture rows (three positive 0.1/0.4/0.1 mm, eight Montabaur zeros); six complete 10-min intervals; existing decoder rows equal, duplicate idempotency, conflicted values and heights, invalid span/unit/trace/missing, nested child ignored, sorted descriptor order, stale rejection, and no warning eligibility. Candidate SHA256 6ac8652dbcd48416a91ffb34c5ec004fae63c135088eef5cf48b08fbed94e2bb. 
- patch 6322 f43b47a020fff89c2c0a04b5bb77f76d2ad0aa2c3d31c9f4df598cdc5c2fe164
- fixtures 27151 e48458fca34ff1b4f47926badf2813c2868a24aa238971fba8c19c6ea7fe49de
- test 3638 df6e3d77b6424f8e164fa80cf3808b74710fc2890ac9fc1e70f33919a0fe1191

Still required: replay full raw batches and real independent severe/artefact controls with official mapping, actual consumer byte cap and row preservation, real ingest/publication and UI evidence, quality/availability and delayed provisional history, causal detection/false-alert metrics. This additive producer proposal must not silently promote warnings, suppress radar risks, treat 0 as all-clear, extend point values across a warned region, or gate urgent alerts while waiting for QC. No source/CI/PR/deploy performed beyond this evidence-only documentation.
