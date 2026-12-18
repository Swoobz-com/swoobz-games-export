# S45 step 2 — CACHE BREAKDOWN AFTER THE THREE LEVERS (a) rim half-res (b) one-shots lazy (c) widths collapsed <= 7 % (measured 2026-09-20T21:36:17.585Z, 7cef96ee)

Tim: "Uitsplitsing van de 71 MB cache per figuur / sheet / maat. Doel: cache op weergavegrootte, < 1 MB per figuur per maat." Re-run: `node tools/s45/cache-breakdown.mjs` (own server on 5189, headed Chrome, 10 s of live play per platform). Bytes = decoded RGBA, w x h x frames x 4; a rim copy (idle/move only) is counted at ITS OWN size (half the copy's under lever a). The BEFORE numbers are `CACHE-BREAKDOWN-before-levers.md` (same tool, same method, 2026-09-10T10:09Z). Budget (Tim): 60 MB desktop for 6 figures = 10 MB a figure; the six-figure number is PROJECTED (mean of the measured figures x 6).

## DESKTOP — 1600x900 DPR 1
Board: 476 walkable squares, cellPx 14.14–21.02, tileBoardPx 27.5, drift factor 0.9950; key widths the board asks for: cyan 31/32/33/34/35/36/37/38/39/40/41/42/43/44/45/46 · violet 31/32/33/34/35/36/37/38/39/40/41/42/43/44/45/46. Cache rule: a width caches only if <= cell/2 (maxRatio 0.5).
Levers on this page: arg null → rim half-res false, one-shots lazy true, bucket ratio 1.
Census before play (engine): 16.16 MB, built 101; after 10 s play: 20.84 MB. Budgeted peak population: beforePlay at 20.844 MB (record sum matches that census: false) (one-shot first uses during play: 8 built synchronously, 0 fell to the async build).
Cache build (wall, the harness warm = the game's board scan started all at once): copies 0.11 s, copies + rims 0.11 s; page ready 3.9 s. Synchronous repaint cost after play (60 repaints in-page, board + cast; NOT a frame-time histogram): mean 3.003 / p50 2.8 / p95 4.9 / max 10.9 ms. Tree at measurement: a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js 1436f50b4b7b49f5fc61e29429c2f5c2 *js/xlplay.js.
Peak-population per figure mean 10.422 MB → six figures PROJECTED 62.531 MB vs the 60 MB budget: OVER (per-figure budget 10 MB).

### Table A — per figure per size and per figure at the budgeted peak population (beforePlay)

**cyan** — 50 records over 14 sizes (1 of them one-shots, built lazily), 8.607 MB (rim share 37.3 %; 2x source decodes to 20.149 MB). Per size min/median/max 0.247 / 0.428 / 1.569 MB vs target 1 MB.

| width x height | sheets | rim bytes | MB per figure per size | < 1 MB |
|---|---|---|---|---|
| 31x29 | 2 | 0.082 MB | **0.247** | yes |
| 32x30 | 2 | 0.088 MB | **0.264** | yes |
| 33x31 | 2 | 0.094 MB | **0.281** | yes |
| 34x32 | 9 | 0.573 MB | **1.395** | NO |
| 35x33 | 10 | 0.608 MB | **1.494** | NO |
| 36x34 | 9 | 0.644 MB | **1.569** | NO |
| 37x35 | 2 | 0.119 MB | **0.356** | yes |
| 38x35 | 2 | 0.122 MB | **0.365** | yes |
| 39x36 | 2 | 0.129 MB | **0.386** | yes |
| 40x37 | 2 | 0.135 MB | **0.406** | yes |
| 41x38 | 2 | 0.143 MB | **0.428** | yes |
| 42x39 | 2 | 0.15 MB | **0.45** | yes |
| 43x40 | 2 | 0.157 MB | **0.472** | yes |
| 44x41 | 2 | 0.165 MB | **0.495** | yes |

Per sheet at width 38 (one size; the other sizes scale with w x h):

| sheet | frames | copy | rim | total |
|---|---|---|---|---|
| move/front | 24 | 0.122 MB | 0.122 MB | 0.244 MB |
| move/side | 24 | 0.122 MB | — | 0.122 MB |

**violet** — 51 records over 14 sizes (2 of them one-shots, built lazily), 12.236 MB (rim share 47.2 %; 2x source decodes to 22.308 MB). Per size min/median/max 0.363 / 0.631 / 2.252 MB vs target 1 MB.

| width x height | sheets | rim bytes | MB per figure per size | < 1 MB |
|---|---|---|---|---|
| 31x32 | 2 | 0.182 MB | **0.363** | yes |
| 32x33 | 2 | 0.193 MB | **0.387** | yes |
| 33x34 | 2 | 0.205 MB | **0.411** | yes |
| 34x35 | 2 | 0.218 MB | **0.436** | yes |
| 35x36 | 2 | 0.231 MB | **0.461** | yes |
| 36x37 | 2 | 0.244 MB | **0.488** | yes |
| 37x38 | 2 | 0.257 MB | **0.515** | yes |
| 38x39 | 9 | 0.916 MB | **2.035** | NO |
| 39x40 | 11 | 0.964 MB | **2.178** | NO |
| 40x41 | 9 | 1.013 MB | **2.252** | NO |
| 41x42 | 2 | 0.315 MB | **0.631** | yes |
| 42x43 | 2 | 0.331 MB | **0.661** | yes |
| 43x44 | 2 | 0.346 MB | **0.693** | yes |
| 44x45 | 2 | 0.363 MB | **0.725** | yes |

Per sheet at width 38 (one size; the other sizes scale with w x h):

| sheet | frames | copy | rim | total |
|---|---|---|---|---|
| idle/back | 30 | 0.17 MB | 0.17 MB | 0.339 MB |
| idle/front | 30 | 0.17 MB | 0.17 MB | 0.339 MB |
| idle/side | 30 | 0.17 MB | 0.17 MB | 0.339 MB |
| move/back | 24 | 0.136 MB | 0.136 MB | 0.271 MB |
| move/front | 24 | 0.136 MB | 0.136 MB | 0.271 MB |
| move/side | 24 | 0.136 MB | 0.136 MB | 0.271 MB |
| power/back | 12 | 0.068 MB | — | 0.068 MB |
| power/front | 12 | 0.068 MB | — | 0.068 MB |
| power/side | 12 | 0.068 MB | — | 0.068 MB |

### Table B — touched in 10 s of live play vs built (counted only when the record’s used stamp advanced beyond its creation/play-start baseline; the 4 Hz sampler is a cross-check only)

| figure | records built | records touched | keys built | keys touched (widths) | MB built | MB touched | sheets touched | records seen by sampler |
|---|---|---|---|---|---|---|---|---|
| cyan | 52 | 16 | 14 | 10 (35/36/37/38/39/40/41/42/43/44) | 8.636 | 3.053 | blink/front, blink/side, move/front, move/side, turn/side | 13 |
| violet | 49 | 11 | 14 | 8 (32/33/34/35/36/37/38/39) | 12.201 | 2.628 | move/back, move/side | 9 |
Round still running at the end: true; play clock 1350.1999999999998 -> 11392.499999999998 ms; 78 sampler rows.
Lever (b) after play: **syncBuilds 0** (record builds under a blit — must be 0) · one-shots built in the budgeted slice 8 · fell to the async build 0 · still queued 0 · budget 3 ms/paint, longest single build 0.2 ms, longest slice 0.2 ms.

### Table C — not projected: the levers are APPLIED on this page; Table A is the measurement. The pre-lever projection for the same board is in `CACHE-BREAKDOWN-before-levers.md` Table C.
(d) 1.5x source on the phone, per figure: cyan 2x source 20.149 MB -> 1.5x 11.334 MB; violet 2x source 22.308 MB -> 1.5x 12.548 MB. On this platform the display cache holds 20.844 MB, so (d) moves the SOURCE footprint, not the cache — see the cache rule above.

### D — is the cache at display size? At least 3 distinct cached-path board squares; repeated figures/samples on one coordinate count once. The drawn rect must equal the numerically expected requested size, and the record height/key must equal its expected size.

| figure | square | sq px | drawn rect w x h | record w x h | scale w | error % | ok | expected requested w x h |
|---|---|---|---|---|---|---|---|---|
| cyan | 24,10 | 16.08 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 24,18 | 17.95 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 23,10 | 16.09 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 23,18 | 17.96 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 22,10 | 16.10 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 22,18 | 17.97 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 21,10 | 16.11 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 21,18 | 17.98 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 20,10 | 16.32 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 20,18 | 17.72 | 38x39 | 38x39 | 1 | 0 | yes | 38x39 |
| cyan | 20,11 | 16.31 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 20,17 | 17.72 | 38x39 | 38x39 | 1 | 0 | yes | 38x39 |
Table D verdict: **PASS**. 42 distinct integer board squares sampled, all within the rule: true; coverage: 42 distinct cached-path squares (minimum 3); 42 drawn 1:1; scale error 0–0 %; 56 of 78 sampled blits used a cached record.

## Findings (from the measured numbers)
- desktop cyan: sprite widths 31–46 px against a 120-px 2x source cell; 476/476 squares fall under the cache rule (<= 60 px), 0/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- desktop violet: sprite widths 31–46 px against a 120-px 2x source cell; 476/476 squares fall under the cache rule (<= 60 px), 0/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- desktop cyan: 50 records over 14 sizes = 8.607 MB; 11/14 sizes under Tim's 1 MB per-figure-per-size target (largest size 44 px: 0.495 MB); rim share 37.3 %.
- desktop violet: 51 records over 14 sizes = 12.236 MB; 11/14 sizes under Tim's 1 MB per-figure-per-size target (largest size 44 px: 0.725 MB); rim share 47.2 %.
- desktop: peak-population six figures PROJECTED 62.531 MB vs the 60 MB budget → OVER.

Overall Table D verdict: **PASS**.
