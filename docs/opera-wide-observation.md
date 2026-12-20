# OPERA RATE supplement for the Europe radar view

The existing OPERA RATE file, DWD radar, Swiss source, warning lookup and current schedule remain unchanged. The same validated native ODIM input is also converted to a supplemental 0.02° display grid between 3° W and 26° E, 43–58° N. This is a nearest-cell remap of a 2 km source, not a higher-resolution measurement. The optional packet is published independently within the existing OPERA job.

The Europe map uses this only for the current observation, outside the existing radar raster. In overlap, the core retains its rates, observed zeros and missing values. Comparison and point queries enforce a maximum five-minute timestamp difference and a 20-minute data-age limit. No precipitation type, forecast or history is inferred for the supplemental area. Temporal, calibration and source-edge differences remain possible.

## Original data test
[OPERA NIMBUS RATE](https://eumetnet.github.io/openradardata-documentation/1-ORD-API-overview/), observation 20 December 2026 16:00 UTC, [provider object](https://s3.r1.cloud.eumetsat.int/openradar-24h/2026/12/20/OPERA/COMP/OPERA@20261220T1600@0@RATE.h5). Native x/y spacing 2,000 m, ODIM HDF5. The remapped display cells contained 0 mm/h at Norwich, Copenhagen, Kraków and Bologna, 0.82 at Bordeaux, 2.17 at Ljubljana, and 1.03 at Innsbruck. These are sample cells from one observation, not an areawide accuracy assessment. The compressed amount was approximately 242 kB.

Source: EUMETNET OPERA / GeoSphere Austria, CC BY 4.0, [EUMETNET data policy](https://www.eumetnet.eu/data-access/data-policy/). No additional purchases, services, schedules or Cloudflare workers.
