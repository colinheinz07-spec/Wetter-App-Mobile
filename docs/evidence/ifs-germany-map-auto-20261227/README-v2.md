# Independent IFS Germany map review, 27 Dec 2026
Review of immutable draft `5c91e3ed99d1ae9014429314c30600251b63494c` over Mobile base `857056f45ea6ac94daef387ce3120a67c44bad76`. Original app.js SHA256 51507236c61ccf4068e9bb711c2a90b6220637605403040fffdadf9a33243a97. The initial proposed candidate 84be7cdde65854ecbe6fe7d4d7eeed3309b9e0072980121cc0644e626d083d9f was independently reproduced, passed the 4 dedicated groups and 55 existing local static/unit CJS tests, but review identified new scope/selection regressions.

## Findings and correction
1. Metadata-only control using the original manifest validator: a spatially limited 0.1° global IFS map (west 9°, nx10) plus valid same-cycle regional 0.25° map. An exclusive global parameter had 37 declared future leads in the baseline. V1 automatic filter excluded that source (0 selectable leads) yet realModelSupported(anyHour) still advertised availability. V2 shares the exact eligible-source selection in realData and the parameter availability label; unavailable stays unavailable. No new meteorological values used.
2. Same-cycle explicit run formerly selected 0.1° (baseline), but initial candidate selected 0.25° regional after excluding limited global grid from preliminary ordering. V2 preserves exact #44 legacy explicit ordering, including resolution priority and existing named-run selector ordering/horizon label. Explicit remains an intentional inspection option, not proof of full Germany coverage.
3. Default mapModelRuns is used by fetchPointProfile, nativeAreaFrame, radarPhaseModels and expert availability. New ordering must be forecast-map automatic opt-in only. V2 keeps default legacy ordering, new coverage/target selection only in futureMapRuns/realData automatic German IFS forecast map. No warning logic, point import, radar logic, source scheduling, data, or model weights modified. The three actual nonforecast consumer functions were byte-identical to base and executed on the pinned original metadata with deterministic local decode-presence/request stubs. Same selected regional06Z, lead/validity and stubbed request order.
4. Actual original four immutable index manifests remain unchanged, verified Git blob IDs in V1 fixture. Existing target/resolution/cadence/phase and GFS parity controls preserved. No artificial fields or altered weather values.

## Exact V2 artifacts
- `ifs-map-auto-v2.patch`: SHA256 a2fe3028b25750543ebcf1272bd35d3e9379216dc7d8e7dcdcbd72d4187fa96e. Apply to exact original base, not on top of V1.
- Candidate app.js SHA256 90a1c0a28696de627cf6d836799e16e14a7aa96324d3993e6048df7d0953eb55.
- `test-ifs-map-auto-v2.cjs` SHA256 e27d31d8ae693f357fa07419456ab4824bab0316262d6e4c2b1f189679e2cef8. Run with original and V2 paths: same 4 original groups, new coverage/availability/explicit controls and actual three-consumer execution PASS.

## Existing local regression
V2 node --check passes. 55/55 existing CJS static/unit commands in the first job of exact .github/workflows/mobile-ui.yml all exit 0. The independent V1 also passed the same 55 before corrections. Results for V2, listed by exact command:
- PASS node scripts/check-mobile.cjs
- PASS node scripts/test-ifs-fallback-app.cjs
- PASS node scripts/test-data-performance-unit.cjs
- PASS node scripts/test-weather-audit.cjs
- PASS node scripts/test-weather-state.cjs
- PASS node scripts/test-hazard-data.cjs
- PASS node scripts/test-station-history.cjs
- PASS node scripts/test-cache-revisit.cjs assets/observations.js
- PASS node scripts/test-nowcast-worker.cjs
- PASS node scripts/test-rv-split.cjs
- PASS node scripts/test-doppler-volume-ui.cjs
- PASS node scripts/test-ui-responsiveness.cjs
- PASS node scripts/test-live-observations.cjs
- PASS node scripts/test-native-gust-fallback.cjs
- PASS node scripts/test-live-fog-weather.cjs
- PASS node scripts/test-freilingen-cloud-conflict.cjs
- PASS node scripts/test-freilingen-real-cloud-20261227.cjs
- PASS node scripts/test-local-warning-signals.cjs
- PASS node scripts/test-national-warnings.cjs
- PASS node scripts/test-warning-detail-retry.cjs assets/national-warnings.js
- PASS node scripts/test-warning-snapshot-pin.cjs
- PASS node scripts/test-daypart-history.cjs
- PASS node scripts/test-history-map.cjs
- PASS node scripts/test-today-extremes.cjs
- PASS node scripts/test-closed-radar-sections.cjs
- PASS node scripts/test-retained-hour-phase.cjs
- PASS node scripts/test-weather-provenance-contract.cjs
- PASS node scripts/test-civil-time-format.cjs
- PASS node scripts/test-single-location-render.cjs
- PASS node scripts/test-observations.cjs
- PASS node scripts/test-station-residual-provenance.cjs
- PASS node scripts/test-observation-cache-order.cjs
- PASS node scripts/test-live-gust-map.cjs
- PASS node scripts/test-station-freezing-observations.cjs
- PASS node scripts/test-radar-phase.cjs
- PASS node scripts/test-radar-destination.cjs
- PASS node scripts/test-forecast-period-details.cjs
- PASS node scripts/test-precip-consistency.cjs
- PASS node scripts/test-precip-phase-consistency.cjs
- PASS node scripts/test-live-ry-ledger.cjs
- PASS node scripts/test-phase-interval-mix.cjs
- PASS node scripts/test-model-map-phase.cjs
- PASS node scripts/test-ice-warning-quantity.cjs
- PASS node scripts/test-freezing-quantitative-bound.cjs
- PASS node scripts/test-short-provenance-ui.cjs
- PASS node scripts/test-history-phase-client.cjs
- PASS node scripts/test-history-liquid-client.cjs
- PASS node scripts/test-snow-basis-ui.cjs
- PASS node scripts/test-snow-timing-packet.cjs
- PASS node scripts/test-durationrain-provenance-ui.cjs
- PASS node scripts/test-local-profile-ground.cjs
- PASS node scripts/test-storm-tracking.cjs
- PASS node scripts/test-unified-hourly.cjs
- PASS node scripts/test-home-outlook.cjs
- PASS node scripts/test-durationrain-home-risk.cjs

### Unverified
Actual production browser not exercised for new candidate. Existing local test-mobile-overview.cjs failed launching before assertions (missing Playwright Chromium headless shell), test-ifs-fallback-browser.cjs failed launching system Chromium before assertions (/usr/lib/chromium/chromium missing). No browser installation, source download or remote run. V2 not rerun in unavailable browser. This is an environment limitation, not a meteorological/test-pass claim. HTTP manifest-declared but unavailable/failed field packet recovery is not solved or validated by this selection change. Geometry checks nominal viewport extent, not cell-level validity everywhere. Neither new IFS data availability nor common IST/warnings/operational acceptance is established by this draft.

Review status: inert evidence only. No PR, active source write, CI/import dispatch, deployment, paid service or public release. Full existing browser QA and live operational proof remain release gates.
