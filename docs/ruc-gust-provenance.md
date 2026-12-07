# ICON-D2-RUC wind and gust provenance

On 7 December 2026, the DWD original VMAX_10M 18:00 UTC +0 GRIB had 525,072 defined cells and **every defined value was 0 m/s** (17:00 UTC +1 used the same grid and instead had 525,072 positive values, 0.084688–24.802950 m/s). ecCodes reported a zero-duration maximum for +0, and a completed 0–1 h maximum for the preceding run. Original unstructured grid UUID: `c6b12daa91ad64045b26c1b6452a2a20`.

| Original GRIB | SHA-256 |
| --- | --- |
| [18 UTC +0](https://opendata.dwd.de/weather/nwp/v1/m/icon-d2-ruc/p/VMAX_10M/r/2026-12-07T18%3A00/s/PT000H00M.grib2) | `2186ddf99beeb95efafc7ffdaf3e49632bc1e1a3fd1879f9661522c174ef00e2` |
| [17 UTC +1](https://opendata.dwd.de/weather/nwp/v1/m/icon-d2-ruc/p/VMAX_10M/r/2026-12-07T17%3A00/s/PT001H00M.grib2) | `7e327ab8971182988524be9a843490e78722af2e855024fc750e0d2a4afbfdaa` |

The packed published 18 UTC snapshot reproduced the defect in Westerwald cell 7.97215°E / 50.77232°N: 3.6 km/h wind and 0 km/h gust. All 7,720 gust entries in the three sampled published tiles (`7_50`, `10_47`, `13_52`, including halo) were zero, and 7,719 corresponding winds were positive. The separate contemporary SYNOP packet (30,889 station-window rows) did not contain any co-reported maximum gust below mean wind. This evidence is not a trace of a specific user's browser cache and does not imply a general SYNOP failure.

The importer rejects an all-zero VMAX field on a non-calm grid. Isolated zeros in the same model cell's +0 gust are masked if the mean wind would already round to a visibly positive value. A valid preceding-run maximum is explicitly historical and keeps its provenance. Otherwise the gust is absent; the average wind is neither changed nor substituted for gust. The client also rejects contradictory zero gusts in older cached +0 RUC snapshots. This does not suppress valid station observations or genuine calm zeros from non-degenerate fields.
