# Optional ICON-D2-RUC visibility and ceiling context

The existing mobile live ingest optionally reads the same run's two +0-hour model diagnostics:
[VIS](https://opendata.dwd.de/weather/nwp/v1/m/icon-d2-ruc/p/VIS/) and
[CEILING](https://opendata.dwd.de/weather/nwp/v1/m/icon-d2-ruc/p/CEILING/).
It does not pull the 15-minute forecast sequence or add another schedule. Each optional transfer is byte-limited to 8 MiB with a 15-second I/O timeout. A source outage or incomplete message leaves the optional item unpublished; core surface data still proceed. No old run, substitute, station interpolation or clamping is used for these fields.

## Meaning and transport

- VIS is modelled surface horizontal visibility, in metres; it is not measured visibility or proof of fog.
- CEILING is a modelled altitude **above mean sea level**, also in metres; it is neither cloud base above ground nor observed cloud contact. The [DWD output description](https://www.dwd.de/DWD/forschung/nwv/fepub/icon_database_main.pdf#page=57) identifies the first height where non-convective grid-scale/sub-grid large-scale cloud coverage exceeds 50%. Negative packed values occur in the published CEILING; this version leaves negative values unavailable rather than infer a zero or diagnose cloud contact from them.
- Inputs must be a complete single GRIB2 message for the exact instantaneous initial time, correct surface, metres, and same native grid UUID/count as the other fields. Source bitmap holes are retained as missing.
- If available, the manifest's separate `modelContext` advertises `edition=1`, `kind="model-analysis"`, `leadMinutes=0`, `unit="m"`, per-field vertical reference, grid UUID, base64 little-endian Float32 encoding and missing sentinel `-1`. Optional `context-<key>.json.gz` sidecars carry their own exact run, generated time, grid UUID, key and cell count. Their `modelContext` arrays are indexed identically to the matching core tile's native coordinates, including the halo. Core tile contents, analysis-map and default mobile downloads stay unchanged.
- The opt-in home weather panel “Modellkontext zu Sicht und Wolken” requests a sidecar only after the user presses its load button. It verifies the exact source run, generation, tile key/count, and grid UUID of the selected current core cell; it will not substitute another core source, stale snapshot, forecast lead or station measurement. The panel also calculates the vertical separation from the native model terrain in that exact cell (MSL ceiling minus modeled terrain MSL). Missing terrain and contradictory below-ground model ceilings remain unavailable; the result is not fog confirmation or observed height. Weather, fog severity, warnings and push are unchanged.

The 5 December 2026 19:00 and 20:00 UTC DWD VIS initial states each covered 199 SYNOP matches within ten minutes; each detected 3 of 6 observed ranges under 150 m, with 6 and 8 unconfirmed low-range signals and MAE of approximately 6.19 and 5.70 km respectively. This is diagnostic evidence, not a meteorological certification or a basis for a model-only active warning.
