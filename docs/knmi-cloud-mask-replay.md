# KNMI MTG-CPP cloud mask: validation and bounded acquisition

The candidate only acquires and validates data; it does not change the live weather classifier, map, warn/push paths, or any workflow. Keep DWD CTH untouched on errors or missing/stale KNMI coverage. KNMI reads belong in a serialized central producer, not in browsers or separately per user. Do not mix the binary mask with percent cover or convert it to ground fog. No geographic parallax correction is applied. Full group-level validation across distinct weather episodes, sparse sky classes, discontinuities at dawn/dusk, and freshness/outage tests are required before replacing a live product; the comparison below already justifies testing a nighttime supplement.

[KNMI product and CC BY 4.0](https://dataplatform.knmi.nl/dataset/mtg-cpp-products-1-0). Data from KNMI MTG-CPP 1.0, FCI on MTG, cloud mask repackaged from KNMI WCS. Attribution, license, real capture time, input checksum, output grid, and missing-cell semantics remain in the output. The 96 × 96 comparison grid and 384 × 384 candidate output grid are WCS sample locations, not sensor resolution.

## Paired cloud classification check

Dec 6–7, 2026 UTC, same capture timestamps for satellite products, closest independent SYNOP cloud observation per coordinate/elevation within ten minutes. Only ≤12.5% and ≥87.5% SYNOP statuses, on a common available subset; 1%, 50%, and 90% DWD CTH opacity settings gave equal scores. These are repeated reports from largely the same stations in a single weather episode; the denominators are not independent sample sizes. The DWD CTH result evaluates the operational representation, not a percent-cover or general meteorological accuracy benchmark.

| UTC capture | Lighting | KNMI | DWD CTH |
|---|---|---:|---:|
| Dec 6 18:00 | night | 158/175 | 94/175 |
| Dec 6 21:00 | night | 170/182 | 79/182 |
| Dec 7 02:00 | night | 161/177 | 98/177 |
| Dec 7 04:00 | night | 149/179 | 103/179 |
| Dec 7 05:00 | night | 152/179 | 119/179 |
| Dec 7 10:00 | day | 168/183 | 156/183 |
| Dec 7 13:00 | day | 160/177 | 159/177 |
| Dec 7 15:00 | low sun / dusk in the east | 155/181 | 154/181 |

The 01:00 and 07:00 pairs exist in the satellite archive but had no eligible SYNOP cloud reports, so they produced no score. The pooled night figure is 790/892 vs. 493/892. The 10:00 + 13:00 daytime counts are 328/360 vs. 315/360; the clear class was KNMI 9/15 vs DWD 12/15, so a blanket daytime replacement would not be justified even on this episode. At 04:00 UTC, the 384² output matched 150/179 vs 103/179; input 48,012 bytes, output approximately 7 KiB gzip, all 147,456 cells valid. The most recent direct query with the strict network timeout failed, leaving the output unchanged, so availability at production cadence has not been established. A time-matched historical request later succeeded; the adapter was tested end-to-end from that real input.

To reproduce, fetch the exact capture via the [KNMI WCS catalog](https://msgcpp.knmi.nl/data-access.html) (dataset `mtg_cpp_products_1.0`, coverage `cloud_area_fraction`, NetCDF4, EPSG:4326, bounds `5,47,16,56`). Use `scripts/audit-knmi-mtg.py CLOUD.nc SYNOP.json.gz --cth CTH.json.gz`. DWD comparisons came from the repository's `mobile-satellite-archive` data commit `2e5bd2647360a32f282137802ad944e483fde8b5` (files `<timestamp>.cth.json.gz`). The SYNOP packet was the observation snapshot generated 2026-12-07 16:26:05 UTC, SHA-256 `af77cdb1478a0dbf400e926f4f9fa32904d6a5926e391712e94920ffe13f6fe3`.

Local regression command: `python scripts/test-knmi-cloud-mask.py`. Coverage: coordinate axis checks, inversion of row order, preserve explicit missing cell, freshness/future checks, decode rejection on malformed provider response, and duplicate/out-of-order publication prevention. No new cloud resources or costs.
