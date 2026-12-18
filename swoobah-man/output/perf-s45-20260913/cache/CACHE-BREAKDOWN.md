# S45 step 2 — CACHE BREAKDOWN AFTER THE THREE LEVERS (a) rim half-res (b) one-shots lazy (c) widths collapsed <= 7 % (measured 2026-09-13T16:59:07.922Z, 01c3068a)

Tim: "Uitsplitsing van de 71 MB cache per figuur / sheet / maat. Doel: cache op weergavegrootte, < 1 MB per figuur per maat." Re-run: `node tools/s45/cache-breakdown.mjs` (own server on 5189, headed Chrome, 10 s of live play per platform). Bytes = decoded RGBA, w x h x frames x 4; a rim copy (idle/move only) is counted at ITS OWN size (half the copy's under lever a). The BEFORE numbers are `CACHE-BREAKDOWN-before-levers.md` (same tool, same method, 2026-09-10T10:09Z). Budget (Tim): 60 MB desktop for 6 figures = 10 MB a figure; the six-figure number is PROJECTED (mean of the measured figures x 6).

## DESKTOP — 1600x900 DPR 1
Board: 476 walkable squares, cellPx 14.14–21.02, tileBoardPx 27.5, drift factor 0.9951; key widths the board asks for: cyan 31/32/33/34/35/36/37/38/39/40/41/42/43/44/45/46 · violet 31/32/33/34/35/36/37/38/39/40/41/42/43/44/45/46. Cache rule: a width caches only if <= cell/2 (maxRatio 0.5).
Levers on this page: arg null → rim half-res true, one-shots lazy true, bucket ratio 1.07 (record widths = the buckets' reference widths; a blit shrinks by < 6.54 %, see D).
Census before play (engine): 19.61 MB, built 159; after 10 s play: 20.77 MB. Budgeted peak population: afterPlay at 20.771 MB (record sum matches that census: true) (one-shot first uses during play: 99 built synchronously, 0 fell to the async build).
Cache build (wall, the harness warm = the game's board scan started all at once): copies 0.01 s, copies + rims 0.01 s; page ready 4.6 s. Synchronous repaint cost after play (60 repaints in-page, board + cast; NOT a frame-time histogram): mean 2.62 / p50 2.7 / p95 4.3 / max 5.4 ms. Tree at measurement: 2794c9e5cc6b1e88540739c7e7005cb1 *js/boardxl.js 18650781923c1e7ad875167239c99625 *js/xlplay.js.
Peak-population per figure mean 10.386 MB → six figures PROJECTED 62.314 MB vs the 60 MB budget: OVER (per-figure budget 10 MB).

### Table A — per figure per size and per figure at the budgeted peak population (afterPlay)

**cyan** — 118 records over 7 sizes (11 of them one-shots, built lazily), 10.062 MB (rim share 15.7 %; 2x source decodes to 20.149 MB). Per size min/median/max 0.827 / 1.383 / 2.149 MB vs target 1 MB.

| width x height | sheets | rim bytes | MB per figure per size | < 1 MB |
|---|---|---|---|---|
| 31x29 | 9 | 0.148 MB | **0.827** | yes |
| 33x31 | 9 | 0.168 MB | **0.941** | yes |
| 36x34 | 20 | 0.189 MB | **1.268** | NO |
| 38x35 | 20 | 0.211 MB | **1.383** | NO |
| 41x38 | 20 | 0.247 MB | **1.619** | NO |
| 44x41 | 20 | 0.286 MB | **1.875** | NO |
| 47x44 | 20 | 0.326 MB | **2.149** | NO |

Per sheet at width 38 (one size; the other sizes scale with w x h):

| sheet | frames | copy | rim | total |
|---|---|---|---|---|
| blink/front | 3 | 0.015 MB | — | 0.015 MB |
| blink/side | 3 | 0.015 MB | — | 0.015 MB |
| idle/back | 30 | 0.152 MB | 0.039 MB | 0.191 MB |
| idle/front | 30 | 0.152 MB | 0.039 MB | 0.191 MB |
| idle/side | 30 | 0.152 MB | 0.039 MB | 0.191 MB |
| move/back | 24 | 0.122 MB | 0.031 MB | 0.153 MB |
| move/front | 24 | 0.122 MB | 0.031 MB | 0.153 MB |
| move/side | 24 | 0.122 MB | 0.031 MB | 0.153 MB |
| move_in/back | 3 | 0.015 MB | — | 0.015 MB |
| move_in/front | 3 | 0.015 MB | — | 0.015 MB |
| move_in/side | 3 | 0.015 MB | — | 0.015 MB |
| move_out/back | 3 | 0.015 MB | — | 0.015 MB |
| move_out/front | 3 | 0.015 MB | — | 0.015 MB |
| move_out/side | 3 | 0.015 MB | — | 0.015 MB |
| power/back | 12 | 0.061 MB | — | 0.061 MB |
| power/front | 12 | 0.061 MB | — | 0.061 MB |
| power/side | 12 | 0.061 MB | — | 0.061 MB |
| turn/back | 3 | 0.015 MB | — | 0.015 MB |
| turn/front | 3 | 0.015 MB | — | 0.015 MB |
| turn/side | 3 | 0.015 MB | — | 0.015 MB |

**violet** — 107 records over 7 sizes (22 of them one-shots, built lazily), 10.709 MB (rim share 16.2 %; 2x source decodes to 22.308 MB). Per size min/median/max 0.907 / 1.541 / 2.11 MB vs target 1 MB.

| width x height | sheets | rim bytes | MB per figure per size | < 1 MB |
|---|---|---|---|---|
| 31x32 | 9 | 0.158 MB | **0.907** | yes |
| 33x34 | 20 | 0.179 MB | **1.167** | NO |
| 36x37 | 20 | 0.211 MB | **1.385** | NO |
| 38x39 | 20 | 0.235 MB | **1.541** | NO |
| 41x42 | 20 | 0.273 MB | **1.79** | NO |
| 44x45 | 9 | 0.313 MB | **1.808** | NO |
| 47x49 | 9 | 0.371 MB | **2.11** | NO |

Per sheet at width 38 (one size; the other sizes scale with w x h):

| sheet | frames | copy | rim | total |
|---|---|---|---|---|
| blink/front | 3 | 0.017 MB | — | 0.017 MB |
| blink/side | 3 | 0.017 MB | — | 0.017 MB |
| idle/back | 30 | 0.17 MB | 0.043 MB | 0.213 MB |
| idle/front | 30 | 0.17 MB | 0.043 MB | 0.213 MB |
| idle/side | 30 | 0.17 MB | 0.043 MB | 0.213 MB |
| move/back | 24 | 0.136 MB | 0.035 MB | 0.17 MB |
| move/front | 24 | 0.136 MB | 0.035 MB | 0.17 MB |
| move/side | 24 | 0.136 MB | 0.035 MB | 0.17 MB |
| move_in/back | 3 | 0.017 MB | — | 0.017 MB |
| move_in/front | 3 | 0.017 MB | — | 0.017 MB |
| move_in/side | 3 | 0.017 MB | — | 0.017 MB |
| move_out/back | 3 | 0.017 MB | — | 0.017 MB |
| move_out/front | 3 | 0.017 MB | — | 0.017 MB |
| move_out/side | 3 | 0.017 MB | — | 0.017 MB |
| power/back | 12 | 0.068 MB | — | 0.068 MB |
| power/front | 12 | 0.068 MB | — | 0.068 MB |
| power/side | 12 | 0.068 MB | — | 0.068 MB |
| turn/back | 3 | 0.017 MB | — | 0.017 MB |
| turn/front | 3 | 0.017 MB | — | 0.017 MB |
| turn/side | 3 | 0.017 MB | — | 0.017 MB |

### Table B — touched in 10 s of live play vs built (counted only when the record’s used stamp advanced beyond its creation/play-start baseline; the 4 Hz sampler is a cross-check only)

| figure | records built | records touched | keys built | keys touched (widths) | MB built | MB touched | sheets touched | records seen by sampler |
|---|---|---|---|---|---|---|---|---|
| cyan | 118 | 17 | 7 | 5 (36/38/41/44/47) | 10.062 | 2.174 | blink/front, blink/side, idle/front, idle/side, move/front, move/side, move_in/side, turn/front, turn/side | 10 |
| violet | 107 | 20 | 7 | 4 (33/36/38/41) | 10.709 | 2.05 | blink/side, idle/back, idle/side, move/back, move/front, move/side, move_in/side, turn/back, turn/front, turn/side | 13 |
Round still running at the end: true; play clock 1854.3999999999994 -> 11879.9 ms; 80 sampler rows.
Lever (b) after play: **syncBuilds 0** (record builds under a blit — must be 0) · one-shots built in the budgeted slice 99 · fell to the async build 0 · still queued 0 · budget 3 ms/paint, longest single build 0.9 ms, longest slice 3.6 ms.

### Table C — not projected: the levers are APPLIED on this page; Table A is the measurement. The pre-lever projection for the same board is in `CACHE-BREAKDOWN-before-levers.md` Table C.
(d) 1.5x source on the phone, per figure: cyan 2x source 20.149 MB -> 1.5x 11.334 MB; violet 2x source 22.308 MB -> 1.5x 12.548 MB. On this platform the display cache holds 20.771 MB, so (d) moves the SOURCE footprint, not the cache — see the cache rule above.

### D — is the cache at display size? At least 3 distinct cached-path board squares; repeated figures/samples on one coordinate count once. The drawn rect must equal the numerically expected requested size, and the record height/key must equal its expected size; under lever (c) the record is the bucket's reference width and the blit SHRINKS it by < 6.54 %.

| figure | square | sq px | drawn rect w x h | record w x h | scale w | error % | ok | expected requested w x h |
|---|---|---|---|---|---|---|---|---|
| cyan | 24,10 | 16.08 | 35x33 | 36x34 | 0.9722 | 2.78 | yes | 35x33 |
| violet | 24,18 | 17.95 | 39x40 | 41x42 | 0.9512 | 4.88 | yes | 39x40 |
| cyan | 23,10 | 16.09 | 35x33 | 36x34 | 0.9722 | 2.78 | yes | 35x33 |
| violet | 23,18 | 17.96 | 39x40 | 41x42 | 0.9512 | 4.88 | yes | 39x40 |
| cyan | 22,10 | 16.09 | 35x33 | 36x34 | 0.9722 | 2.78 | yes | 35x33 |
| violet | 22,18 | 17.96 | 39x40 | 41x42 | 0.9512 | 4.88 | yes | 39x40 |
| cyan | 21,10 | 16.10 | 35x33 | 36x34 | 0.9722 | 2.78 | yes | 35x33 |
| violet | 21,18 | 17.97 | 39x40 | 41x42 | 0.9512 | 4.88 | yes | 39x40 |
| cyan | 20,10 | 16.31 | 35x33 | 36x34 | 0.9722 | 2.78 | yes | 35x33 |
| violet | 20,18 | 17.71 | 38x39 | 38x39 | 1 | 0 | yes | 38x39 |
| cyan | 20,11 | 16.30 | 35x33 | 36x34 | 0.9722 | 2.78 | yes | 35x33 |
| violet | 20,17 | 17.70 | 38x39 | 38x39 | 1 | 0 | yes | 38x39 |
Table D verdict: **PASS**. 57 distinct integer board squares sampled, all within the rule: true; coverage: 57 distinct cached-path squares (minimum 3); 18 drawn 1:1; scale error 0–5.56 %; 80 of 80 sampled blits used a cached record.

## PHONE — 412x915 DPR 2.625
Board: 476 walkable squares, cellPx 45.21–67.22, tileBoardPx 27.5, drift factor 0.9951; key widths the board asks for: cyan 98/99/100/101/102/103/104/105/106/107/108/109/110/111/112/113/114/115/116/117/118/119/120/121/122/123/124/125/126/127/128/129/130/131/132/133/134/135/136/137/138/139/140/141/142/143/144/145/146 · violet 98/99/100/101/102/103/104/105/106/107/108/109/110/111/112/113/114/115/116/117/118/119/120/121/122/123/124/125/126/127/128/129/130/131/132/133/134/135/136/137/138/139/140/141/142/143/144/145/146. Cache rule: a width caches only if <= cell/2 (maxRatio 0.5).
Levers on this page: arg null → rim half-res true, one-shots lazy true, bucket ratio 1.07 (record widths = the buckets' reference widths; a blit shrinks by < 6.54 %, see D).
Census before play (engine): 0 MB, built 0; after 10 s play: 0 MB. Budgeted peak population: afterPlay at 0 MB (record sum matches that census: true) (one-shot first uses during play: 0 built synchronously, 0 fell to the async build).
Cache build (wall, the harness warm = the game's board scan started all at once): copies 0.01 s, copies + rims 0.01 s; page ready 3.7 s. Synchronous repaint cost after play (60 repaints in-page, board + cast; NOT a frame-time histogram): mean 1.605 / p50 1.6 / p95 2 / max 2 ms. Tree at measurement: 2794c9e5cc6b1e88540739c7e7005cb1 *js/boardxl.js 18650781923c1e7ad875167239c99625 *js/xlplay.js.
Peak-population per figure mean 0 MB → six figures PROJECTED 0 MB vs the 60 MB budget: UNDER (per-figure budget 10 MB).

### Table A — per figure per size and per figure at the budgeted peak population (afterPlay)

**cyan** — 0 records over 0 sizes (0 of them one-shots, built lazily), 0 MB (rim share 0 %; 2x source decodes to 20.149 MB). Per size min/median/max — MB vs target 1 MB.
No display records: every board width is above cell/2, the paint takes the direct 2x blit (cache 0 MB; the shrink is done per frame by the compositor).

**violet** — 0 records over 0 sizes (0 of them one-shots, built lazily), 0 MB (rim share 0 %; 2x source decodes to 22.308 MB). Per size min/median/max — MB vs target 1 MB.
No display records: every board width is above cell/2, the paint takes the direct 2x blit (cache 0 MB; the shrink is done per frame by the compositor).

### Table B — touched in 10 s of live play vs built (counted only when the record’s used stamp advanced beyond its creation/play-start baseline; the 4 Hz sampler is a cross-check only)

| figure | records built | records touched | keys built | keys touched (widths) | MB built | MB touched | sheets touched | records seen by sampler |
|---|---|---|---|---|---|---|---|---|
| cyan | 0 | 0 | 0 | 0 () | 0 | 0 | — | 0 |
| violet | 0 | 0 | 0 | 0 () | 0 | 0 | — | 0 |
Round still running at the end: true; play clock 1337.5999999999997 -> 11367.3 ms; 80 sampler rows.
Lever (b) after play: **syncBuilds 0** (record builds under a blit — must be 0) · one-shots built in the budgeted slice 0 · fell to the async build 0 · still queued 0 · budget 3 ms/paint, longest single build 0 ms, longest slice 0 ms.

### Table C — not projected: the levers are APPLIED on this page; Table A is the measurement. The pre-lever projection for the same board is in `CACHE-BREAKDOWN-before-levers.md` Table C.
(d) 1.5x source on the phone, per figure: cyan 2x source 20.149 MB -> 1.5x 11.334 MB; violet 2x source 22.308 MB -> 1.5x 12.548 MB. On this platform the display cache holds 0 MB, so (d) moves the SOURCE footprint, not the cache — see the cache rule above.

### D — is the cache at display size? At least 3 distinct cached-path board squares; repeated figures/samples on one coordinate count once. The drawn rect must equal the numerically expected requested size, and the record height/key must equal its expected size; under lever (c) the record is the bucket's reference width and the blit SHRINKS it by < 6.54 %.

| figure | square | sq px | drawn rect w x h | record w x h | scale w | error % | ok | expected requested w x h |
|---|---|---|---|---|---|---|---|---|
Table D verdict: **NOT_APPLICABLE**. 0 distinct integer board squares sampled, all within the rule: false; coverage: FAIL: 0 distinct cached-path squares; minimum 3 required; 0 drawn 1:1; scale error 0–0 %; 0 of 80 sampled blits used a cached record.

## Findings (from the measured numbers)
- desktop cyan: sprite widths 31–46 px against a 120-px 2x source cell; 476/476 squares fall under the cache rule (<= 60 px), 0/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- desktop violet: sprite widths 31–46 px against a 120-px 2x source cell; 476/476 squares fall under the cache rule (<= 60 px), 0/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- desktop cyan: 118 records over 7 sizes = 10.062 MB; 2/7 sizes under Tim's 1 MB per-figure-per-size target (largest size 47 px: 2.149 MB); rim share 15.7 %.
- desktop violet: 107 records over 7 sizes = 10.709 MB; 1/7 sizes under Tim's 1 MB per-figure-per-size target (largest size 47 px: 2.11 MB); rim share 16.2 %.
- desktop: peak-population six figures PROJECTED 62.314 MB vs the 60 MB budget → OVER.
- phone cyan: sprite widths 98–146 px against a 120-px 2x source cell; 0/476 squares fall under the cache rule (<= 60 px), 202/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- phone violet: sprite widths 98–146 px against a 120-px 2x source cell; 0/476 squares fall under the cache rule (<= 60 px), 202/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- phone cyan: no display records (every board width is above cell/2; the cache question does not arise on this platform).
- phone violet: no display records (every board width is above cell/2; the cache question does not arise on this platform).

Overall Table D verdict: **PASS**.
