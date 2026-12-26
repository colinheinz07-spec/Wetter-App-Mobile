# Radar-backed duration and dynamic symbol weighting

The existing local precipitation ledger had converted every completed hour with at least 0.1 mm precipitation into one wet hour. That is not equivalent to a wet duration at >=0.1 mm/h. It also treated the whole RW hour as a wet interval for symbol composition, even when existing RY archive evidence showed substantially fewer wet five-minute intervals. RW water remains authoritative for accumulation; the RY count determines only time support when all twelve pixels are valid.

## Exact source replay

- Producer: existing `scripts/history_phase.py`, 12 consecutive, co-timed RY/HymecNG inputs. Uniform phase confirms complete rate pixels; phase v2 evidence with valid total/flags and a consistent count can confirm complete rate pixels even if the phase itself is unknown. A missing pixel or legacy unknown phase does not establish duration. A complete wet count records 5-minute scan intervals, not exact onset within each interval.
- Immutable mobile-satellite-archive ref `f0927ff29dc091c4a1adb81c54cd2a29de004398`. `hourly-phase/<epoch>/<tile>.json.gz`: 26 Dec 01, 02, 07, 09 UTC; tiles 5-1, 5-2. Four originals are retained in `scripts/fixtures/wet-duration-20261226` for regression only.
- Original RADOLAN history packet from immutable ref `48ecf50d2ee3305e2c7225f176a495b77c460d6e` (generated 18:01:07 UTC) remains the source of RW water. Source checksums are in the earlier dry-history report.
- Of 524 actual positive RW cells with complete subhourly rate counts, 26 had unknown/mixed phase but valid rate evidence; 15 were wet in only one 5-minute scan. E.g. 13.46E/50.78N, 06–07 UTC: RW 0.1 mm, RY one wet scan = 5 minutes, not 60; exact RY phase drizzle. RW water is not replaced by the RY amount. Dry RW controls remain dry; missing rate pixels are not filled. No classification or warning threshold changes.
- For known RY/RV and model segments the threshold is evaluated from the rate and segment duration, not a whole-hour sum. Forecast interval support is approximate, not minute-exact rain onset. Unknown RW durations remain uncomputed rather than displayed as 60 min. All totals and phase data retained.

`node scripts/test-history-liquid-client.cjs` runs original archive replay, single-scan and missing cases; existing forecast/historical/graphic/warning checks remain required. No supplier, infrastructure, warning threshold, push policy or model refresh change.
