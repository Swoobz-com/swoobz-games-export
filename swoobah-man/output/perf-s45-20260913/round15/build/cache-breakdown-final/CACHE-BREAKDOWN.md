# S45 step 2 — CACHE BREAKDOWN AFTER THE THREE LEVERS (a) rim half-res (b) one-shots lazy (c) widths collapsed <= 7 % (measured 2026-09-20T21:21:45.206Z, 7cef96ee)

Tim: "Uitsplitsing van de 71 MB cache per figuur / sheet / maat. Doel: cache op weergavegrootte, < 1 MB per figuur per maat." Re-run: `node tools/s45/cache-breakdown.mjs` (own server on 5189, headed Chrome, 2 s of live play per platform). Bytes = decoded RGBA, w x h x frames x 4; a rim copy (idle/move only) is counted at ITS OWN size (half the copy's under lever a). The BEFORE numbers are `CACHE-BREAKDOWN-before-levers.md` (same tool, same method, 2026-09-10T10:09Z). Budget (Tim): 60 MB desktop for 6 figures = 10 MB a figure; the six-figure number is PROJECTED (mean of the measured figures x 6).

## DESKTOP — 1600x900 DPR 1
Board: 476 walkable squares, cellPx 14.14–21.02, tileBoardPx 27.5, drift factor 0.9952; key widths the board asks for: cyan 31/32/33/34/35/36/37/38/39/40/41/42/43/44/45/46 · violet 31/32/33/34/35/36/37/38/39/40/41/42/43/44/45/46. Cache rule: a width caches only if <= cell/2 (maxRatio 0.5).
Levers on this page: arg null → rim half-res false, one-shots lazy true, bucket ratio 1.
Census before play (engine): 9.22 MB, built 59; after 2 s play: 10.37 MB. Budgeted peak population: afterPlay at 10.371 MB (record sum matches that census: true) (one-shot first uses during play: 6 built synchronously, 0 fell to the async build).
Cache build (wall, the harness warm = the game's board scan started all at once): copies 0.01 s, copies + rims 0.01 s; page ready 3.4 s. Synchronous repaint cost after play (60 repaints in-page, board + cast; NOT a frame-time histogram): mean 1.798 / p50 0.8 / p95 5 / max 7.5 ms. Tree at measurement: a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js 90d01d6975b70f15d09702b68ce3ed1b *js/xlplay.js.
Peak-population per figure mean 5.185 MB → six figures PROJECTED 31.112 MB vs the 60 MB budget: UNDER (per-figure budget 10 MB).

### Table A — per figure per size and per figure at the budgeted peak population (afterPlay)

**cyan** — 31 records over 6 sizes (1 of them one-shots, built lazily), 3.278 MB (rim share 13.3 %; 2x source decodes to 20.149 MB). Per size min/median/max 0.044 / 0.921 / 1.051 MB vs target 1 MB.

| width x height | sheets | rim bytes | MB per figure per size | < 1 MB |
|---|---|---|---|---|
| 32x30 | 1 | 0 MB | **0.044** | yes |
| 33x31 | 1 | 0 MB | **0.047** | yes |
| 34x32 | 9 | 0.1 MB | **0.921** | yes |
| 35x33 | 9 | 0.106 MB | **0.978** | yes |
| 36x34 | 10 | 0.112 MB | **1.051** | NO |
| 37x35 | 1 | 0.119 MB | **0.237** | yes |

Per sheet at width 35 (one size; the other sizes scale with w x h):

| sheet | frames | copy | rim | total |
|---|---|---|---|---|
| idle/back | 30 | 0.132 MB | — | 0.132 MB |
| idle/front | 30 | 0.132 MB | — | 0.132 MB |
| idle/side | 30 | 0.132 MB | — | 0.132 MB |
| move/back | 24 | 0.106 MB | — | 0.106 MB |
| move/front | 24 | 0.106 MB | 0.106 MB | 0.211 MB |
| move/side | 24 | 0.106 MB | — | 0.106 MB |
| power/back | 12 | 0.053 MB | — | 0.053 MB |
| power/front | 12 | 0.053 MB | — | 0.053 MB |
| power/side | 12 | 0.053 MB | — | 0.053 MB |

**violet** — 31 records over 7 sizes (2 of them one-shots, built lazily), 7.093 MB (rim share 44.3 %; 2x source decodes to 22.308 MB). Per size min/median/max 0.079 / 0.257 / 2.252 MB vs target 1 MB.

| width x height | sheets | rim bytes | MB per figure per size | < 1 MB |
|---|---|---|---|---|
| 36x37 | 1 | 0.122 MB | **0.244** | yes |
| 37x38 | 1 | 0.129 MB | **0.257** | yes |
| 38x39 | 9 | 0.916 MB | **2.035** | NO |
| 39x40 | 9 | 0.964 MB | **2.142** | NO |
| 40x41 | 9 | 1.013 MB | **2.252** | NO |
| 41x42 | 1 | 0 MB | **0.079** | yes |
| 42x43 | 1 | 0 MB | **0.083** | yes |

Per sheet at width 39 (one size; the other sizes scale with w x h):

| sheet | frames | copy | rim | total |
|---|---|---|---|---|
| idle/back | 30 | 0.179 MB | 0.179 MB | 0.357 MB |
| idle/front | 30 | 0.179 MB | 0.179 MB | 0.357 MB |
| idle/side | 30 | 0.179 MB | 0.179 MB | 0.357 MB |
| move/back | 24 | 0.143 MB | 0.143 MB | 0.286 MB |
| move/front | 24 | 0.143 MB | 0.143 MB | 0.286 MB |
| move/side | 24 | 0.143 MB | 0.143 MB | 0.286 MB |
| power/back | 12 | 0.071 MB | — | 0.071 MB |
| power/front | 12 | 0.071 MB | — | 0.071 MB |
| power/side | 12 | 0.071 MB | — | 0.071 MB |

### Table B — touched in 2 s of live play vs built (counted only when the record’s used stamp advanced beyond its creation/play-start baseline; the 4 Hz sampler is a cross-check only)

| figure | records built | records touched | keys built | keys touched (widths) | MB built | MB touched | sheets touched | records seen by sampler |
|---|---|---|---|---|---|---|---|---|
| cyan | 31 | 5 | 6 | 2 (35/36) | 3.278 | 0.667 | move/front, move/side, turn/side | 4 |
| violet | 31 | 4 | 7 | 3 (37/38/39) | 7.093 | 1.1 | move/back, move/side | 3 |
Round still running at the end: true; play clock 1233.4 -> 3258.4999999999995 ms; 16 sampler rows.
Lever (b) after play: **syncBuilds 0** (record builds under a blit — must be 0) · one-shots built in the budgeted slice 6 · fell to the async build 0 · still queued 0 · budget 3 ms/paint, longest single build 0.1 ms, longest slice 0.1 ms.

### Table C — not projected: the levers are APPLIED on this page; Table A is the measurement. The pre-lever projection for the same board is in `CACHE-BREAKDOWN-before-levers.md` Table C.
(d) 1.5x source on the phone, per figure: cyan 2x source 20.149 MB -> 1.5x 11.334 MB; violet 2x source 22.308 MB -> 1.5x 12.548 MB. On this platform the display cache holds 10.371 MB, so (d) moves the SOURCE footprint, not the cache — see the cache rule above.

### D — is the cache at display size? At least 3 distinct cached-path board squares; repeated figures/samples on one coordinate count once. The drawn rect must equal the numerically expected requested size, and the record height/key must equal its expected size.

| figure | square | sq px | drawn rect w x h | record w x h | scale w | error % | ok | expected requested w x h |
|---|---|---|---|---|---|---|---|---|
| cyan | 24,10 | 16.08 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 24,18 | 17.95 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 23,10 | 16.09 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 23,18 | 17.96 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 22,10 | 16.11 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 22,18 | 17.98 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 21,10 | 16.11 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 21,18 | 17.99 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 20,10 | 16.33 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 20,18 | 17.73 | 38x39 | 38x39 | 1 | 0 | yes | 38x39 |
| cyan | 20,11 | 16.32 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 20,17 | 17.73 | 38x39 | 38x39 | 1 | 0 | yes | 38x39 |
Table D verdict: **PASS**. 16 distinct integer board squares sampled, all within the rule: true; coverage: 16 distinct cached-path squares (minimum 3); 16 drawn 1:1; scale error 0–0 %; 16 of 16 sampled blits used a cached record.

## Findings (from the measured numbers)
- desktop cyan: sprite widths 31–46 px against a 120-px 2x source cell; 476/476 squares fall under the cache rule (<= 60 px), 0/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- desktop violet: sprite widths 31–46 px against a 120-px 2x source cell; 476/476 squares fall under the cache rule (<= 60 px), 0/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- desktop cyan: 31 records over 6 sizes = 3.278 MB; 5/6 sizes under Tim's 1 MB per-figure-per-size target (largest size 37 px: 0.237 MB); rim share 13.3 %.
- desktop violet: 31 records over 7 sizes = 7.093 MB; 4/7 sizes under Tim's 1 MB per-figure-per-size target (largest size 42 px: 0.083 MB); rim share 44.3 %.
- desktop: peak-population six figures PROJECTED 31.112 MB vs the 60 MB budget → UNDER.

Overall Table D verdict: **PASS**.
