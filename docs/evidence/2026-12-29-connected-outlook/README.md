# P0: connected long-risk cards (inert evidence, 29 December 2026)

Base commit: `857056f45ea6ac94daef387ce3120a67c44bad76`. This branch only adds evidence under `docs/evidence`; no active source, CI, deployment or warning policy changes. Do not treat this as a release.

## Root cause and scope

The regional `groupWarnings` intentionally keeps separate confidence stages for actual warnings. In the 24–96h watch view, all of these are already presented as risks, but a change in underlying model confidence still fragments the displayed cards. The candidate groups adjacent same-kind risk **display windows for one selected cell** only after existing grouping; each original component retains time, confidence code, level, summary and exact quantitative basis. It never bridges a gap or overlaps. A displayed risk header is not a continuous confirmed hazard; the original separate phases and highest levels are retained. The candidate does not merge active/upcoming warning events, forecast/risk in the near-term view, frost, or existing Dauerregen logic. No thresholds, lead times, warning generation, or push changes.

Candidate display ID depends on hazard, grid origin/resolution, cell and earliest start; stable when end/level changes, not a persistent event lifecycle ID when the onset itself moves. No such persistence is claimed. Coarse 3h data form risk coverage, not independently verified exact meteorological event boundaries.

## Reproduce

From this evidence branch, with Node.js:

```sh
git show 857056f45ea6ac94daef387ce3120a67c44bad76:assets/national-warnings.js >/tmp/weather-nw-base.js
# Fetch the immutable original *public data snapshot*, not whichever branch is latest.
curl -fL 'https://raw.githubusercontent.com/colinheinz07-spec/Wetter-App-Mobile/277bb12924144d64a3573dee608615de6a1056dc/details/watch-1-0.json.gz' -o /tmp/weather-watch-1-0.json.gz
node docs/evidence/2026-12-29-connected-outlook/test-connected-outlook.cjs /tmp/weather-nw-base.js /tmp/weather-watch-1-0.json.gz
```

The test reconstructs the candidate **in memory**, verifies exact SHA256 of base, patch and reconstructed asset, then runs 11 synthetic event grouping assertions and six actual source replays. If network is restricted, use the authorized GitHub connector to fetch immutable snapshot/path; the test verifies the gzip Git blob SHA1. Omitting the gzip executes only synthetic tests and explicitly reports skip of actual replay. To integrate after review in a separate source change, the four-hunk patch can be applied against the exact base using `git apply docs/evidence/2026-12-29-connected-outlook/connected-outlook.patch`.

- Base asset SHA256: `50660b505a41ed484befd87e9a53cd4366870f5f732bcd0795094b53afa0a041`
- Patch SHA256: `c73068c1ab41fd31b214fb3a831ef15118837ed382af3ddd9652a2bb08bb4346`
- Candidate asset SHA256: `e3cf8777553b4eb6bc5947b93871d526cb591a10d0ff294fc62f985df15e6f5a`
- Original watch snapshot: `277bb12924144d64a3573dee608615de6a1056dc`, generated UNIX seconds `1798515108`, file `details/watch-1-0.json.gz`; Git blob SHA1 `aac681f2800a78742180afc2af381d7f4148f238`.
- Actual watch grid: west 8.06, south 47.0, step 0.04°, nx=64, ny=64.

## Verified actual source replay (Node 24.24.0)

```
PASS 11 synthetic event grouping assertions; exact patch/source SHA256 verified
PASS actual cell 53 snow 8→2 (original quantities and intervals preserved)
PASS actual cell 58 snow 8→3 (original quantities and intervals preserved)
PASS actual cell 58 ice 3→1 (original quantities and intervals preserved)
PASS actual cell 1728 wind 11→1 (original quantities and intervals preserved)
PASS actual cell 819 snow 4→1 (original quantities and intervals preserved)
PASS actual cell 819 ice 6→2 (original quantities and intervals preserved)
```

Actual scan of this tile counted 10,705 adjacent snow confidence changes, 3,357 ice and 8,868 wind. No active warnings promoted or altered. Unverified: production browser after integration, full CI, and all-location behavior. No release or operational acceptance claimed.
