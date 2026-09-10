# VERDICT S45 — independent verifier (2026-09-10 16:44–17:22). Tree: HEAD 9b55681a + uncommitted js/boardxl.js md5 7edce2dd… / js/xlplay.js md5 53b211af… (stable since 16:32, before every run). Logs: output/verify-s45/*.log
OVERALL: **FAIL** — Tim's acceptance "histogram groen op alle cellen" is not met on desktop-4x, and one shipped gate (_qa-blink.mjs K5) is red because of the path-light layer.

## A · FRAME-TIME MATRIX — FAIL (own runs: 12 cells r1 + r22, desktop-4x r23; ticks/vsync 1.00 in all 27 runs; chrome.exe at launch 0 in all; 4x throttle ratios 4.04–4.58 valid)
| cell | r1 P95 (cadence) >33.4 | r22 P95 (cadence) >33.4 | r23 | our/frame mean/P95 (4x r1) | verdict |
|---|---|---|---|---|---|
| desktop-1x-s38 | 18.2 (57 Hz) 2 | 18.3 (57) 0 | | 2.9/4.7 | one vsync; no 60 Hz reading |
| desktop-1x-s41 | **17.1** (60) 0 | 18.3 (57) 0 | | 2.8/4.4 | PASS* |
| desktop-1x-s41-dispoff | **17.1** (60) 1 | 18.2 (57) 0 | | 2.8/4.3 | PASS* |
| desktop-4x-s38 | **33.2** (60) 18 | 18.4 (57) 3 | **34.3** (56/57) 27 | 12.8/22.3 | **FAIL** |
| desktop-4x-s41 | **33.2** (60) 16 | 18.4 (57) 7 | 18.6 (56) **19** | 13.3/21.6 | **FAIL** (flaps) |
| desktop-4x-s41-dispoff | **33.3** (60) 20 | 18.4 (57) 8 | **34.5** (57) 27 | 12.4/22.7 | **FAIL** |
| phone-1x-s38 | **17.1** (60) 2 | 18.2 (57) 0 | | 2.1/2.8 | PASS* |
| phone-1x-s41 | **17.1** (60) 2 | 18.2 (57) 0 | | 2.0/2.7 | PASS* |
| phone-1x-s41-dispoff | **17.1** (60) 0 | 18.3 (57) 0 | | 1.8/2.7 | PASS* |
| phone-4x-s38 | **17.0** (60) 1 | 18.2 (57) 2 | | 8.3/10.6 | PASS* |
| phone-4x-s41 | **17.1** (60) 1 | 18.3 (57) 5 | | 6.8/8.5 | PASS* |
| phone-4x-s41-dispoff | 18.4 (flipped to 57 in-run: 566/566 >16.7, 0 >33.4) | 18.2 (57) 3 | | 6.1/7.8 | one vsync |
Attribution of frames >25 ms in the 60 Hz desktop-4x fails (own script, raw arrays): s38 36 = 2 board / 5 cast / **27 both** / 2 not-ours; s41 42 = 2/7/**29**/4; dispoff 49 = 3/5/**36**/5. Medians board 4.3–5.1 + cast 5.6–6.5 ms ≈ 11–12 ms/frame at 4x (~70 % of 16.7): headroom, not a spike class; `-dispoff` fails identically → not cache work.
CAVEAT (instrument): the page's rAF cadence flipped from 16.6 ms (60 Hz) to 17.6 ms (~57 Hz) at 16:47 and stayed there (Parsec Virtual Display Adapter present beside the NVIDIA 239 Hz); every later run reads one vsync = 18.1–18.4, which the tool's literal 17.5 threshold calls FAIL. Re-run on a 60 Hz display for a clean literal PASS*.

## B · PIXEL LAW — PASS (s38), with an s41 finding
`_probe-s41.mjs dump s38 s45verify` md5 **3162599807729f39773c3412faac84f4** = px-HEAD.bin; `_cmp-bin`: "IDENTICAL: 0 differing pixels". `_visual-diff all` (HEAD_DIR = scratchpad/head ≡ 840a1010 mod CRLF, NEW_DIR = working tree): pinned s38/s41 cam0 0 px, cam3750 1 px |Δ|1 (candidate A seam, accepted); "s38 cam0: NEW vs px-HEAD.bin (law) -> 0 differing"; uploadInFrame 0 everywhere; drift 37 rebuilds/cycle, signed error −0.4918..+0.4944 px, centroid max 0.4397. Live s38 12/12 frames 0 px. **Live s41: 655–1331 differing px per frame, max |Δ| up to 172, all inside ghost boxes (inThief 0)** — with `NEW_QUERY='&levers=off'` s41 is 24/24 0 px, so the difference is entirely cache levers (a) half-res rims + (c) width buckets. The builders' "24/24 0 px" used a NEW copy without the levers.

## C · CACHE — PASS vs ruling 5 (60 MB / six figures)
Desktop 19.61 MB (census = sum, match true), cyan 9.211 MB / violet 10.4 MB, six figures PROJECTED 58.835 MB; `syncBuilds 0` after 10 s (99 one-shots in the ≤3 ms slice, 0 async, 0 queued); phone 0 records (direct 2x blit). Per-size < 1 MB only on 2/7 (cyan) and 1/7 (violet) sizes (largest 1.888 / 2.11 MB).

## D · REGRESSION GATES — FAIL (one red gate)
`_qa-xl-play.mjs`: "72 of 72 assertions ran / 72 passed · 0 failed · 598.8s" · `_qa-ghost-trace.mjs`: "6/6  GREEN" · `_probe-s44.mjs`: "GREEN - S44 engine evidence complete · pageerrors 0" · `_probe-rim-flip.mjs`: "GREEN - the rim lands on the lava-facing screen side in every facing" · `_qa-player-art.mjs`: "VERDICT  13 of 13 passed · GREEN" · `_qa-lavabounce.mjs`: "5 assertions · 0 failed · GREEN"; `--cast=s41`: "5 assertions · 0 failed · GREEN  [cast=s41, cyan]"; controls: s38 `--control` "CORRECT … failures [LB3,LB4,LB5]", `--control=flat` "CORRECT … [LB5]"; s41 `--control` "CORRECT … [LB4,LB5]", `--control=flat` "CORRECT … [LB5]", `--control=fill` "CORRECT … [LB6]" · `_qa-breath-phase.mjs`: "5 ok · 0 failed" · `_qa-hit-visible.mjs`: "VERDICT  5 of 5 passed · GREEN".
**`_qa-blink.mjs`: "4 ok · 1 failed" — FAIL K5 "the whole picture is a pure function of the clock — same clock twice, byte-identical … identical at the same clock: false".** Bisect (own runs): 840a1010 copy 5/5; round-3 NEW copy (this boardxl.js, no touch, no levers) FAIL; tree twice FAIL; tree with `?lights=direct` 5/5; tree with `?touch=off` FAIL → the path-light layer. Likely mechanism (unproven by me): the gate's readbacks demote the screen canvas to software raster, where direct vs bitmap-blit differ (ROUND3 §2). The gate must be restated on the GPU raster or the layer must paint identically at a repeated clock — builders' call; a red shipped gate is not the verifier's to wave.

## E · SPIKES — PASS on the rope class (`_spike-hunt.mjs --cast s41 --loads 2`, throttle 4.31 / 4.01)
cast frames >25 ms: load 0 **0** (cast max 23.8 ms), load 1 **3 slowRedraw** (cast max 34.1; t=2380/24647/25019 ms, our 61–62 with board 28–30 in those frames), **firstDraw 0** in both — the 60–200 ms first-draw class is gone. Whole-frame P95 35.4 / 35.7, frames >25 ms 207/2041 and 352/1891 (40 s incl. round starts) — the axis-A headroom problem. Layer traffic (hunter's metric): 99–100 distinct bitmaps = 21.6–23.6 MB/100 frames = one upload per rebuild of the `bitmap` kind.

## Findings, ranked
1. BLOCKING — desktop-4x-s38/s41/s41-dispoff not green: 33.2/33.2/33.3 at 60 Hz, 34.3/18.6(19 >33.4)/34.5 on re-run; our/frame P95 21–23 ms vs 16.7 budget; BOTH-class dominated (board+cast), not cache. Tim's "P95 ≤ 16,7 with A + this layer" is NOT proven.
2. BLOCKING — `_qa-blink.mjs` K5 red on the tree, caused by the light layer (bisect above). Restate or fix before commit.
3. s41 ghost pixels changed by levers a+c (≤172/255, ~1300 px/frame); law-neutral (s38) but never shown to Tim — put before/after in the artifact.
4. Display-cadence caveat (57 Hz from 16:47): literal PASS* unreadable after that; all 1x/phone cells are one vsync in every run.
5. Non-blocking — per-size < 1 MB met on 2/7 and 1/7 sizes; ruling 5 (60 MB) met at 58.8 projected.
6. Open — r1 frames of 83/66/133 ms with only 14–36 ms "our" at t≈2.4–3.2 s (rope timing): 50–100 ms outside the callback; not separable with the cast-draw instrument (firstDraw 0). For the spike hunter.
7. Context — the spike hunter's session ran the full play gate twice during my wait (first EXIT 1: six control children threw under contention; second 72/72); my own run 72/72.
Hygiene: every server (5188/5189/5190/5191/5199, gate ephemeral ports) and every puppeteer Chrome I started is gone (netstat: only System 54235 + TeamViewer 5939; no gate node.exe). The user's own Chrome (PID 16824, no debug flags) opened at 17:17:57 during my play gate (functional gate, unaffected). Two stale bash poll loops of mine ended before the matrix's Chrome launched. No file under js/, boardxl.html or any gate was edited; nothing committed.
