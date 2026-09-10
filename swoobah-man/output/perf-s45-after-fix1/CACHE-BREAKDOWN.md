# S45 step 2 — CACHE BREAKDOWN (measured 2026-09-10T10:09:48.560Z, 02a4444f)

Tim: "Uitsplitsing van de 71 MB cache per figuur / sheet / maat. Doel: cache op weergavegrootte, < 1 MB per figuur per maat." Re-run: `node tools/s45/cache-breakdown.mjs` (own server on 5189, headed Chrome, 10 s of live play per platform). Bytes = decoded RGBA, w x h x frames x 4; a rim copy (idle/move only) costs the same again. Everything in Table C is PROJECTED arithmetic on the measured records; nothing was applied.

## DESKTOP — 1600x900 DPR 1
Board: 476 walkable squares, cellPx 14.14–21.02, tileBoardPx 27.5, drift factor 0.9951; key widths the scan derives: cyan 31/32/33/34/35/36/37/38/39/40/41/42/43/44/45/46 · violet 31/32/33/34/35/36/37/38/39/40/41/42/43/44/45/46. Cache rule: a width caches only if <= cell/2 (maxRatio 0.5).
Census (engine): 70.77 MB, built 640; summed from records: 70.775 MB (exact match: true). After 10 s play: 70.77 MB.

### Table A — per figure per size (Tim's unit) and per figure

**cyan** — 320 records over 16 sizes, 33.651 MB (rim share 41.2 %; 2x source decodes to 20.149 MB). Per size min/median/max 1.348 / 2.105 / 2.965 MB vs target 1 MB.

| width x height | sheets | rim bytes | MB per figure per size | < 1 MB |
|---|---|---|---|---|
| 31x29 | 20 | 0.556 MB | **1.348** | NO |
| 32x30 | 20 | 0.593 MB | **1.439** | NO |
| 33x31 | 20 | 0.632 MB | **1.534** | NO |
| 34x32 | 20 | 0.672 MB | **1.631** | NO |
| 35x33 | 20 | 0.714 MB | **1.732** | NO |
| 36x34 | 20 | 0.756 MB | **1.835** | NO |
| 37x35 | 20 | 0.8 MB | **1.941** | NO |
| 38x35 | 20 | 0.822 MB | **1.994** | NO |
| 39x36 | 20 | 0.868 MB | **2.105** | NO |
| 40x37 | 20 | 0.915 MB | **2.219** | NO |
| 41x38 | 20 | 0.963 MB | **2.336** | NO |
| 42x39 | 20 | 1.012 MB | **2.456** | NO |
| 43x40 | 20 | 1.063 MB | **2.579** | NO |
| 44x41 | 20 | 1.115 MB | **2.705** | NO |
| 45x42 | 20 | 1.168 MB | **2.833** | NO |
| 46x43 | 20 | 1.222 MB | **2.965** | NO |

Per sheet at width 39 (one size; the other sizes scale with w x h):

| sheet | frames | copy | rim | total |
|---|---|---|---|---|
| blink/front | 3 | 0.016 MB | — | 0.016 MB |
| blink/side | 3 | 0.016 MB | — | 0.016 MB |
| idle/back | 30 | 0.161 MB | 0.161 MB | 0.321 MB |
| idle/front | 30 | 0.161 MB | 0.161 MB | 0.321 MB |
| idle/side | 30 | 0.161 MB | 0.161 MB | 0.321 MB |
| move/back | 24 | 0.129 MB | 0.129 MB | 0.257 MB |
| move/front | 24 | 0.129 MB | 0.129 MB | 0.257 MB |
| move/side | 24 | 0.129 MB | 0.129 MB | 0.257 MB |
| move_in/back | 3 | 0.016 MB | — | 0.016 MB |
| move_in/front | 3 | 0.016 MB | — | 0.016 MB |
| move_in/side | 3 | 0.016 MB | — | 0.016 MB |
| move_out/back | 3 | 0.016 MB | — | 0.016 MB |
| move_out/front | 3 | 0.016 MB | — | 0.016 MB |
| move_out/side | 3 | 0.016 MB | — | 0.016 MB |
| power/back | 12 | 0.064 MB | — | 0.064 MB |
| power/front | 12 | 0.064 MB | — | 0.064 MB |
| power/side | 12 | 0.064 MB | — | 0.064 MB |
| turn/back | 3 | 0.016 MB | — | 0.016 MB |
| turn/front | 3 | 0.016 MB | — | 0.016 MB |
| turn/side | 3 | 0.016 MB | — | 0.016 MB |

**violet** — 320 records over 16 sizes, 37.124 MB (rim share 41.2 %; 2x source decodes to 22.308 MB). Per size min/median/max 1.487 / 2.339 / 3.31 MB vs target 1 MB.

| width x height | sheets | rim bytes | MB per figure per size | < 1 MB |
|---|---|---|---|---|
| 31x32 | 20 | 0.613 MB | **1.487** | NO |
| 32x33 | 20 | 0.653 MB | **1.583** | NO |
| 33x34 | 20 | 0.693 MB | **1.682** | NO |
| 34x35 | 20 | 0.735 MB | **1.784** | NO |
| 35x36 | 20 | 0.779 MB | **1.889** | NO |
| 36x37 | 20 | 0.823 MB | **1.997** | NO |
| 37x38 | 20 | 0.869 MB | **2.108** | NO |
| 38x39 | 20 | 0.916 MB | **2.222** | NO |
| 39x40 | 20 | 0.964 MB | **2.339** | NO |
| 40x41 | 20 | 1.013 MB | **2.459** | NO |
| 41x42 | 20 | 1.064 MB | **2.582** | NO |
| 42x43 | 20 | 1.116 MB | **2.708** | NO |
| 43x44 | 20 | 1.169 MB | **2.836** | NO |
| 44x45 | 20 | 1.224 MB | **2.968** | NO |
| 45x47 | 20 | 1.307 MB | **3.171** | NO |
| 46x48 | 20 | 1.365 MB | **3.31** | NO |

Per sheet at width 39 (one size; the other sizes scale with w x h):

| sheet | frames | copy | rim | total |
|---|---|---|---|---|
| blink/front | 3 | 0.018 MB | — | 0.018 MB |
| blink/side | 3 | 0.018 MB | — | 0.018 MB |
| idle/back | 30 | 0.179 MB | 0.179 MB | 0.357 MB |
| idle/front | 30 | 0.179 MB | 0.179 MB | 0.357 MB |
| idle/side | 30 | 0.179 MB | 0.179 MB | 0.357 MB |
| move/back | 24 | 0.143 MB | 0.143 MB | 0.286 MB |
| move/front | 24 | 0.143 MB | 0.143 MB | 0.286 MB |
| move/side | 24 | 0.143 MB | 0.143 MB | 0.286 MB |
| move_in/back | 3 | 0.018 MB | — | 0.018 MB |
| move_in/front | 3 | 0.018 MB | — | 0.018 MB |
| move_in/side | 3 | 0.018 MB | — | 0.018 MB |
| move_out/back | 3 | 0.018 MB | — | 0.018 MB |
| move_out/front | 3 | 0.018 MB | — | 0.018 MB |
| move_out/side | 3 | 0.018 MB | — | 0.018 MB |
| power/back | 12 | 0.071 MB | — | 0.071 MB |
| power/front | 12 | 0.071 MB | — | 0.071 MB |
| power/side | 12 | 0.071 MB | — | 0.071 MB |
| turn/back | 3 | 0.018 MB | — | 0.018 MB |
| turn/front | 3 | 0.018 MB | — | 0.018 MB |
| turn/side | 3 | 0.018 MB | — | 0.018 MB |

### Table B — touched in 10 s of live play vs built by the scan (LRU stamp `used` > clock at round start; sampler at 4 Hz as cross-check)

| figure | records built | records touched | keys built | keys touched (widths) | MB built | MB touched | sheets touched | records seen by sampler |
|---|---|---|---|---|---|---|---|---|
| cyan | 320 | 24 | 16 | 11 (35/36/37/38/39/40/41/42/43/44/45) | 33.651 | 5.079 | blink/front, blink/side, idle/front, idle/side, move/front, move/side, move_in/side, turn/front, turn/side | 16 |
| violet | 320 | 25 | 16 | 8 (32/33/34/35/36/37/38/39) | 37.124 | 4.145 | idle/back, idle/side, move/back, move/front, move/side, move_in/side, turn/back, turn/front, turn/side | 17 |
Round still running at the end: true; play clock 1516.1000000000008 -> 11532.69999999106 ms; 80 sampler rows.

### Table C — the levers, PROJECTED (nothing applied); MB per figure per size = min–max over sizes, then total

| figure | as built | (a) rim half-res | (b) one-shots lazy | (c) collapse keys <= 7 % | (a)+(b) | (a)+(b)+(c) |
|---|---|---|---|---|---|---|
| cyan | 1.348–2.965 / 16 keys / 33.651 MB | 0.941–2.056 / 16 keys / 23.345 MB | 1.235–2.716 / 16 keys / 30.825 MB (+0.123 MB if all 4 one-shots hit at one size) | 1.534–2.965 / 5 keys / 10.895 MB | 0.827–1.807 / 16 keys / 20.519 MB | 0.941–1.807 / 5 keys / 6.641 MB |
| violet | 1.487–3.31 / 16 keys / 37.124 MB | 1.032–2.287 / 16 keys / 25.743 MB | 1.362–3.032 / 16 keys / 34.007 MB (+0.15 MB if all 4 one-shots hit at one size) | 1.682–3.31 / 5 keys / 12.035 MB | 0.907–2.009 / 16 keys / 22.626 MB | 1.026–2.009 / 5 keys / 7.327 MB |

(d) 1.5x source on the phone, per figure: cyan 2x source 20.149 MB -> 1.5x 11.334 MB; violet 2x source 22.308 MB -> 1.5x 12.548 MB. On this platform the display cache holds 70.775 MB, so (d) moves the SOURCE footprint, not the cache — see the cache rule above.
Six-figure extrapolation (mean of the measured figures x 6, projected): as built 212.33 MB · (a) 147.26 · (b) 194.5 · (c) 68.79 · (a)+(b) 129.44 · (a)+(b)+(c) 41.9 MB.

### D — is the cache at display size? drawn rect (w x h) vs the record's cellW x cellH

| figure | square | sq px | drawn rect w x h | record w x h | match | direct (unrounded) w x h |
|---|---|---|---|---|---|---|
| cyan | 24,10 | 16.08 | 35x33 | 35x33 | yes | 35.09x32.75 |
| violet | 24,18 | 17.95 | 39x40 | 39x40 | yes | 39.16x40.46 |
| cyan | 23,10 | 16.09 | 35x33 | 35x33 | yes | 35.1x32.76 |
| violet | 23,18 | 17.96 | 39x40 | 39x40 | yes | 39.18x40.49 |
| cyan | 22,10 | 16.10 | 35x33 | 35x33 | yes | 35.12x32.78 |
| violet | 22,18 | 17.97 | 39x40 | 39x40 | yes | 39.2x40.51 |
| cyan | 21,10 | 16.10 | 35x33 | 35x33 | yes | 35.13x32.79 |
| violet | 21,18 | 17.97 | 39x40 | 39x40 | yes | 39.22x40.52 |
| cyan | 20,10 | 16.31 | 35x33 | 35x33 | yes | 35.58x33.21 |
| violet | 20,18 | 17.71 | 38x39 | 38x39 | yes | 38.64x39.93 |
| cyan | 20,11 | 16.30 | 35x33 | 35x33 | yes | 35.57x33.2 |
| violet | 20,17 | 17.70 | 38x39 | 38x39 | yes | 38.63x39.92 |
65 distinct squares sampled, all match: true; 80 of 80 sampled blits went through a cached record.

## PHONE — 412x915 DPR 2.625
Board: 476 walkable squares, cellPx 45.20–67.21, tileBoardPx 27.5, drift factor 0.9952; key widths the scan derives: cyan 98/99/100/101/102/103/104/105/106/107/108/109/110/111/112/113/114/115/116/117/118/119/120/121/122/123/124/125/126/127/128/129/130/131/132/133/134/135/136/137/138/139/140/141/142/143/144/145/146 · violet 98/99/100/101/102/103/104/105/106/107/108/109/110/111/112/113/114/115/116/117/118/119/120/121/122/123/124/125/126/127/128/129/130/131/132/133/134/135/136/137/138/139/140/141/142/143/144/145/146. Cache rule: a width caches only if <= cell/2 (maxRatio 0.5).
Census (engine): 0 MB, built 0; summed from records: 0 MB (exact match: true). After 10 s play: 0 MB.

### Table A — per figure per size (Tim's unit) and per figure

**cyan** — 0 records over 0 sizes, 0 MB (rim share 0 %; 2x source decodes to 20.149 MB). Per size min/median/max — MB vs target 1 MB.
No display records: every board width is above cell/2, the paint takes the direct 2x blit (cache 0 MB; the shrink is done per frame by the compositor).

**violet** — 0 records over 0 sizes, 0 MB (rim share 0 %; 2x source decodes to 22.308 MB). Per size min/median/max — MB vs target 1 MB.
No display records: every board width is above cell/2, the paint takes the direct 2x blit (cache 0 MB; the shrink is done per frame by the compositor).

### Table B — touched in 10 s of live play vs built by the scan (LRU stamp `used` > clock at round start; sampler at 4 Hz as cross-check)

| figure | records built | records touched | keys built | keys touched (widths) | MB built | MB touched | sheets touched | records seen by sampler |
|---|---|---|---|---|---|---|---|---|
| cyan | 0 | 0 | 0 | 0 () | 0 | 0 | — | 0 |
| violet | 0 | 0 | 0 | 0 () | 0 | 0 | — | 0 |
Round still running at the end: true; play clock 1199.4 -> 11215.30000000298 ms; 80 sampler rows.

### Table C — the levers, PROJECTED (nothing applied); MB per figure per size = min–max over sizes, then total

| figure | as built | (a) rim half-res | (b) one-shots lazy | (c) collapse keys <= 7 % | (a)+(b) | (a)+(b)+(c) |
|---|---|---|---|---|---|---|
| cyan | 0 MB (no records) | 0 MB (no records) | 0 MB (no records) (+0 MB if all 4 one-shots hit at one size) | 0 MB (no records) | 0 MB (no records) | 0 MB (no records) |
| violet | 0 MB (no records) | 0 MB (no records) | 0 MB (no records) (+0 MB if all 4 one-shots hit at one size) | 0 MB (no records) | 0 MB (no records) | 0 MB (no records) |

(d) 1.5x source on the phone, per figure: cyan 2x source 20.149 MB -> 1.5x 11.334 MB; violet 2x source 22.308 MB -> 1.5x 12.548 MB. On this platform the display cache holds 0 MB, so (d) moves the SOURCE footprint, not the cache — see the cache rule above.
Six-figure extrapolation (mean of the measured figures x 6, projected): as built 0 MB · (a) 0 · (b) 0 · (c) 0 · (a)+(b) 0 · (a)+(b)+(c) 0 MB.

### D — is the cache at display size? drawn rect (w x h) vs the record's cellW x cellH

| figure | square | sq px | drawn rect w x h | record w x h | match | direct (unrounded) w x h |
|---|---|---|---|---|---|---|
0 distinct squares sampled, all match: true; 0 of 80 sampled blits went through a cached record.

## Findings (from the measured numbers)
- desktop cyan: sprite widths 31–46 px against a 120-px 2x source cell; 476/476 squares fall under the cache rule (<= 60 px), 0/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- desktop violet: sprite widths 31–46 px against a 120-px 2x source cell; 476/476 squares fall under the cache rule (<= 60 px), 0/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- phone cyan: sprite widths 98–146 px against a 120-px 2x source cell; 0/476 squares fall under the cache rule (<= 60 px), 202/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- phone violet: sprite widths 98–146 px against a 120-px 2x source cell; 0/476 squares fall under the cache rule (<= 60 px), 202/476 squares are drawn LARGER than the 2x source (an upscale on the direct path).
- The desktop cache is exactly the census (70.775 MB summed = 70.77 MB census); every one of the 16 sizes is over the 1 MB target for both figures. No single lever gets a figure under 1 MB at every size; (a)+(b)+(c) gets cyan to 0.94–1.81 MB over 5 sizes and violet to 1.03–2.01 MB — the largest size is the one that breaks the target, so the per-size target is really a question about the 46-px squares (or about fewer frames per sheet: idle 30 + move 24 frames x 3 skins x 2 (rim) = 324 of the 372 cell-equivalents a size costs).
- The phone (412x915 DPR 2.625 follow-cam) has NO display cache: its sprites are 98–146 px wide against the 120-px 2x cell, above the 0.5 cache ratio, so every frame is a direct blit and about half the squares are an UPSCALE of the 2x sheet. Lever (d) (1.5x source = 90-px cell) would put the whole phone board on an upscale of 1.1–1.6x and buys no cache bytes; on the phone the lever is the SOURCE decode (20.1 -> 11.3 MB cyan, 22.3 -> 12.5 MB violet, projected), not the cache.
