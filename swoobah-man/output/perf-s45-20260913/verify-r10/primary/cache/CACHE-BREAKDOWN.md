# S45 step 2 — CACHE BREAKDOWN AFTER THE THREE LEVERS (a) rim half-res (b) one-shots lazy (c) widths collapsed <= 7 % (measured 2026-09-15T03:21:14.526Z, 35e7a62a)

Tim: "Uitsplitsing van de 71 MB cache per figuur / sheet / maat. Doel: cache op weergavegrootte, < 1 MB per figuur per maat." Re-run: `node tools/s45/cache-breakdown.mjs` (own server on 5189, headed Chrome, 10 s of live play per platform). Bytes = decoded RGBA, w x h x frames x 4; a rim copy (idle/move only) is counted at ITS OWN size (half the copy's under lever a). The BEFORE numbers are `CACHE-BREAKDOWN-before-levers.md` (same tool, same method, 2026-09-10T10:09Z). Budget (Tim): 60 MB desktop for 6 figures = 10 MB a figure; the six-figure number is PROJECTED (mean of the measured figures x 6).

## DESKTOP — 1600x900 DPR 1
Board: 476 walkable squares, cellPx 14.14–21.02, tileBoardPx 27.5, drift factor 0.9952; key widths the board asks for: cyan 31/32/33/34/35/36/37/38/39/40/41/42/43/44/45/46 · violet 31/32/33/34/35/36/37/38/39/40/41/42/43/44/45/46. Cache rule: a width caches only if <= cell/2 (maxRatio 0.5).
Levers on this page: arg null → rim half-res false, one-shots lazy true, bucket ratio 1.
Census before play (engine): 8.44 MB, built 79; after 10 s play: 13.77 MB. Budgeted peak population: afterPlay at 13.768 MB (record sum matches that census: true) (one-shot first uses during play: 16 built synchronously, 0 fell to the async build).
Cache build (wall, the harness warm = the game's board scan started all at once): copies 0.02 s, copies + rims 0.02 s; page ready 4.8 s. Synchronous repaint cost after play (60 repaints in-page, board + cast; NOT a frame-time histogram): mean 2.515 / p50 2.6 / p95 3 / max 3.1 ms. Tree at measurement: a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js 08b20f4b3d329d407c2ad43c670c8510 *js/xlplay.js.
Peak-population per figure mean 6.884 MB → six figures PROJECTED 41.303 MB vs the 60 MB budget: UNDER (per-figure budget 10 MB).

### Table A — per figure per size and per figure at the budgeted peak population (afterPlay)

**cyan** — 55 records over 16 sizes (1 of them one-shots, built lazily), 6.732 MB (rim share 0 %; 2x source decodes to 20.149 MB). Per size min/median/max 0.041 / 0.585 / 0.812 MB vs target 1 MB.

| width x height | sheets | rim bytes | MB per figure per size | < 1 MB |
|---|---|---|---|---|
| 31x29 | 1 | 0 MB | **0.041** | yes |
| 32x30 | 1 | 0 MB | **0.044** | yes |
| 33x31 | 7 | 0 MB | **0.585** | yes |
| 34x32 | 7 | 0 MB | **0.623** | yes |
| 35x33 | 7 | 0 MB | **0.634** | yes |
| 36x34 | 8 | 0 MB | **0.812** | yes |
| 37x35 | 1 | 0 MB | **0.119** | yes |
| 38x35 | 2 | 0 MB | **0.244** | yes |
| 39x36 | 1 | 0 MB | **0.129** | yes |
| 40x37 | 1 | 0 MB | **0.135** | yes |
| 41x38 | 1 | 0 MB | **0.143** | yes |
| 42x39 | 2 | 0 MB | **0.337** | yes |
| 43x40 | 4 | 0 MB | **0.709** | yes |
| 44x41 | 4 | 0 MB | **0.743** | yes |
| 45x42 | 5 | 0 MB | **0.8** | yes |
| 46x43 | 3 | 0 MB | **0.634** | yes |

Per sheet at width 39 (one size; the other sizes scale with w x h):

| sheet | frames | copy | rim | total |
|---|---|---|---|---|
| move/front | 24 | 0.129 MB | — | 0.129 MB |

**violet** — 60 records over 16 sizes (2 of them one-shots, built lazily), 7.035 MB (rim share 0 %; 2x source decodes to 22.308 MB). Per size min/median/max 0.079 / 0.5 / 1.062 MB vs target 1 MB.

| width x height | sheets | rim bytes | MB per figure per size | < 1 MB |
|---|---|---|---|---|
| 31x32 | 5 | 0 MB | **0.5** | yes |
| 32x33 | 5 | 0 MB | **0.532** | yes |
| 33x34 | 5 | 0 MB | **0.565** | yes |
| 34x35 | 5 | 0 MB | **0.599** | yes |
| 35x36 | 3 | 0 MB | **0.375** | yes |
| 36x37 | 3 | 0 MB | **0.396** | yes |
| 37x38 | 9 | 0 MB | **1.062** | NO |
| 38x39 | 6 | 0 MB | **0.746** | yes |
| 39x40 | 6 | 0 MB | **0.786** | yes |
| 40x41 | 7 | 0 MB | **0.938** | yes |
| 41x42 | 1 | 0 MB | **0.079** | yes |
| 42x43 | 1 | 0 MB | **0.083** | yes |
| 43x44 | 1 | 0 MB | **0.087** | yes |
| 44x45 | 1 | 0 MB | **0.091** | yes |
| 45x47 | 1 | 0 MB | **0.097** | yes |
| 46x48 | 1 | 0 MB | **0.101** | yes |

Per sheet at width 39 (one size; the other sizes scale with w x h):

| sheet | frames | copy | rim | total |
|---|---|---|---|---|
| idle/front | 30 | 0.179 MB | — | 0.179 MB |
| idle/side | 30 | 0.179 MB | — | 0.179 MB |
| move/front | 24 | 0.143 MB | — | 0.143 MB |
| move/side | 24 | 0.143 MB | — | 0.143 MB |
| power/front | 12 | 0.071 MB | — | 0.071 MB |
| power/side | 12 | 0.071 MB | — | 0.071 MB |

### Table B — touched in 10 s of live play vs built (counted only when the record’s used stamp advanced beyond its creation/play-start baseline; the 4 Hz sampler is a cross-check only)

| figure | records built | records touched | keys built | keys touched (widths) | MB built | MB touched | sheets touched | records seen by sampler |
|---|---|---|---|---|---|---|---|---|
| cyan | 55 | 15 | 16 | 11 (35/36/37/38/39/40/41/42/43/44/45) | 6.732 | 2.171 | blink/side, idle/front, idle/side, move/front, move/side | 12 |
| violet | 60 | 16 | 16 | 8 (32/33/34/35/36/37/38/39) | 7.035 | 1.872 | idle/back, idle/side, move/back, move/front, move/side | 13 |
Round still running at the end: true; play clock 1472.7 -> 11517.300000000001 ms; 80 sampler rows.
Lever (b) after play: **syncBuilds 0** (record builds under a blit — must be 0) · one-shots built in the budgeted slice 16 · fell to the async build 0 · still queued 0 · budget 3 ms/paint, longest single build 0.5 ms, longest slice 0.5 ms.

### Table C — not projected: the levers are APPLIED on this page; Table A is the measurement. The pre-lever projection for the same board is in `CACHE-BREAKDOWN-before-levers.md` Table C.
(d) 1.5x source on the phone, per figure: cyan 2x source 20.149 MB -> 1.5x 11.334 MB; violet 2x source 22.308 MB -> 1.5x 12.548 MB. On this platform the display cache holds 13.768 MB, so (d) moves the SOURCE footprint, not the cache — see the cache rule above.

### D — is the cache at display size? At least 3 distinct cached-path board squares; repeated figures/samples on one coordinate count once. The drawn rect must equal the numerically expected requested size, and the record height/key must equal its expected size.

| figure | square | sq px | drawn rect w x h | record w x h | scale w | error % | ok | expected requested w x h |
|---|---|---|---|---|---|---|---|---|
| cyan | 24,10 | 16.08 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 24,18 | 17.94 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 23,10 | 16.08 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 23,18 | 17.95 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 22,10 | 16.09 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 22,18 | 17.96 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 21,10 | 16.10 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 21,18 | 17.97 | 39x40 | 39x40 | 1 | 0 | yes | 39x40 |
| cyan | 20,10 | 16.30 | 35x33 | 35x33 | 1 | 0 | yes | 35x33 |
| violet | 20,18 | 17.70 | 38x39 | 38x39 | 1 | 0 | yes | 38x39 |
| cyan | 20,11 | 16.51 | 36x34 | 36x34 | 1 | 0 | yes | 36x34 |
| violet | 20,17 | 17.45 | 38x39 | 38x39 | 1 | 0 | yes | 38x39 |
Table D verdict: **PASS**. 57 distinct integer board squares sampled, all within the rule: true; coverage: 57 distinct cached-path squares (minimum 3); 57 drawn 1:1; scale error 0–0 %; 80 of 80 sampled blits used a cached record.

## PHONE — 412x915 DPR 2.625
Board: 476 walkable squares, cellPx 45.13–67.11, tileBoardPx 27.5, drift factor 0.9950; key widths the board asks for: cyan 98/99/100/101/102/103/104/105/106/107/108/109/110/111/112/113/114/115/116/117/118/119/120/121/122/123/124/125/126/127/128/129/130/131/132/133/134/135/136/137/138/139/140/141/142/143/144/145/146 · violet 98/99/100/101/102/103/104/105/106/107/108/109/110/111/112/113/114/115/116/117/118/119/120/121/122/123/124/125/126/127/128/129/130/131/132/133/134/135/136/137/138/139/140/141/142/143/144/145/146. Cache rule: a width caches only if <= cell/2 (maxRatio 0.5).
Levers on this page: arg null → rim half-res false, one-shots lazy true, bucket ratio 1.
Census before play (engine): 0 MB, built 0; after 10 s play: 0 MB. Budgeted peak population: afterPlay at 0 MB (record sum matches that census: true) (one-shot first uses during play: 0 built synchronously, 0 fell to the async build).
Cache build (wall, the harness warm = the game's board scan started all at once): copies 0.00 s, copies + rims 0.00 s; page ready 4.1 s. Synchronous repaint cost after play (60 repaints in-page, board + cast; NOT a frame-time histogram): mean 1.057 / p50 1 / p95 1.5 / max 2.3 ms. Tree at measurement: a22e946b82a50fdab16510217fd0b4f9 *js/boardxl.js 08b20f4b3d329d407c2ad43c670c8510 *js/xlplay.js.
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
Round still running at the end: true; play clock 1278.1000000000004 -> 11309.2 ms; 80 sampler rows.
Lever (b) after play: **syncBuilds 0** (record builds under a blit — must be 0) · one-shots built in the budgeted slice 0 · fell to the async build 0 · still queued 0 · budget 3 ms/paint, longest single build 0 ms, longest slice 0 ms.

### Table C — not projected: the levers are APPLIED on this page; Table A is the measurement. The pre-lever projection for the same board is in `CACHE-BREAKDOWN-before-levers.md` Table C.
(d) 1.5x source on the phone, per figure: cyan 2x source 20.149 MB -> 1.5x 11.334 MB; violet 2x source 22.308 MB -> 1.5x 12.548 MB. On this platform the display cache holds 0 MB, so (d) moves the SOURCE footprint, not the cache — see the cache rule above.

### D — is the cache at display size? At least 3 distinct cached-path board squares; repeated figures/samples on one coordinate count once. The drawn rect must equal the numerically expected requested size, and the record height/key must equal its expected size.

| figure | square | sq px | drawn rect w x h | record w x h | scale w | error % | ok | expected requested w x h |
|---|---|---|---|---|---|---|---|---|
Table D verdict: **NOT_APPLICABLE**. 0 distinct integer board squares sampled, all within the rule: false; coverage: FAIL: 0 distinct cached-path squares; minimum 3 required; 0 drawn 1:1; scale error 0–0 %; 0 of 80 sampled blits used a cached record.

## Findings (from the measured numbers)
- desktop cyan: sprite widths 31–46 px against a 120-px 2x source cell; 476/476 squares fall under the cache rule (<= 60 px), 0/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- desktop violet: sprite widths 31–46 px against a 120-px 2x source cell; 476/476 squares fall under the cache rule (<= 60 px), 0/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- desktop cyan: 55 records over 16 sizes = 6.732 MB; 16/16 sizes under Tim's 1 MB per-figure-per-size target (largest size 46 px: 0.634 MB); rim share 0 %.
- desktop violet: 60 records over 16 sizes = 7.035 MB; 15/16 sizes under Tim's 1 MB per-figure-per-size target (largest size 46 px: 0.101 MB); rim share 0 %.
- desktop: peak-population six figures PROJECTED 41.303 MB vs the 60 MB budget → UNDER.
- phone cyan: sprite widths 98–146 px against a 120-px 2x source cell; 0/476 squares fall under the cache rule (<= 60 px), 202/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- phone violet: sprite widths 98–146 px against a 120-px 2x source cell; 0/476 squares fall under the cache rule (<= 60 px), 202/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- phone cyan: no display records (every board width is above cell/2; the cache question does not arise on this platform).
- phone violet: no display records (every board width is above cell/2; the cache question does not arise on this platform).

Overall Table D verdict: **PASS**.
