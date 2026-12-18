# VERDICT M1 (envworld engine v7, multi-zone, F1-F7): verotty, 2026-11-07

VERDICT: **PASS**. 0 BLOCKER, 0 MAJOR, 3 MINOR, 5 INFO.

Artifact, re-hashed at the start and at the end of my runs:
- `js/envworld.js` 1de0a4b9;
- `zone1/manifest.json` 6af6c764;
- `zones.json` 6a6a251e.

Protected files, unchanged: boardxl.html 486401e3, boardxl.js a22e946b, xlplay.js 546b89d6. boardxl.html and boardxl.js are byte-equal to git HEAD a03c4249. xlplay.js differs from HEAD only by the S45 track.

Method:
- My own server ran on 127.0.0.1:5476 as a child process, killed in a finally block; no LISTENING socket was left.
- I used my own headless Chrome: ANGLE D3D11 on an RTX 4070 SUPER, plus `--disable-gpu` for the CPU arm.
- All harness code is mine, in `tools/`.
- The baseline is v6 = `zone1/engine/source-snapshot/envworld.v6-9ddd9ab0.js` plus `git show a03c4249:.../zone1/manifest.json` (`baseline/manifest.v6.json`), served by request interception.
- Every pixel gate has a must-fail control that fired.
- I did not use the BUILD-LOG numbers.

## Acceptance

| # | line | verdict | evidence (this folder) |
|---|---|---|---|
| 1 | Zone-1 frames at fixed pins are 0 px from v6, desktop and phone | PASS | **Desktop:** `v1-frames-desktop.json`, 38 pins (17 fixed, plus 21 inside 3 E1 events). v7 vs v6 is 38/38 identical, 0 px. The v6 reload noise floor is 38/38 identical. The must-fail control (v6 with HALO_ALPHA 0.26) is 0/38 identical, 461,936 px. **Phone:** `v1-frames-phone-camfix.json` (camera fixed, because separate loads otherwise differ in zoom, see `v1-frames-phone-nocamfix.json`). v7 is 35/38 identical; 3 pins show 12 px at max 1 level, always in the same strip (canvas 688-733 x 502-506). The same strip flips in v6 itself: `v1c-flake.json` gives v6 2/20 and v7 2/20 wrong-state paints at identical env clocks, and the draw-source census per paint is identical (`v1b-phone-strip.json`). It is a pre-existing stale-strip flake, not M1 (INFO 1). The phone control is 0/38 identical, 6.09 M px. Extra proof: `v-history.json` shows v6-slow vs v7-slow at 0 px on 4 pins. |
| 2 | 22 behaviour checks green | PASS | `checks-raw-v7.json` (md5 07fbb93e), recorded on my port, judged in `checks-judged-v7.json`: 22/22. Values: census 6.899 MiB, 0 rAF when pinned, 222 rAF and 921 ms of clock when unpinned, 60 eruptions with 7 signatures and a minimum gap of 7,881 ms, 5 malformed cases all old/not ready, only 404 = favicon. The recorder is the maker's `checks.cjs`. My own instruments re-cover its load-bearing items: fail-closed (row 6), reduce/hold (row 7e), default URL (row 4), reload determinism (row 1). |
| 3 | F1-F5 and F7 each have a passing gate | PASS | See the F table. |
| 4 | Default URL unchanged vs git HEAD | PASS | `v-default.json`, desktop and phone. There are 0 requests to env-world or envworld, `SwoobahEnvWorld` is undefined, and the E key is inert ('old'). Pixels at drift pins 0, 1234 and 2000 are identical between the worktree and the HEAD M1 files (v6 engine, v6 manifest, zones.json 404). They are also identical to a second load, on phone too (camera fixed). This closes the maker's open item 1. The script set is xlmath, xlround, boardxl-map, boardxl, xlplay, xlmobile. Only xlplay differs from HEAD, and that is S45, not M1 (INFO 5). |
| 5 | 1,500-step gameplay trace identical | PASS | `v-play.json`: my own seed and key schedule. The step diffs: off vs on(v7) 0, on(v6) vs on(v7) 0, off vs off2 0. The must-fail control (two keys changed) gives 1,179 diffs. 50 distinct cells were visited, 49 eaten, the hunter was seen, and 0 env requests on the default URL. |
| 6 | Multi-zone load and per-zone fail-closed with a test zone that is not shipped | PASS | `v-multizone-held.json`. The test zone "ztest" is zone-1 art shifted by (-1400,+400), served by interception, with no file added. Env is held until the board is pinned. **Two zones:** zone-1 ROI 0 px vs zone1-only on 4 pins, and the ztest ROI is drawn (about 28k px). **Seven ztest faults** (manifest 404, malformed JSON, layer PNG 404, mask 404, bad event field, bad vent clamp, SN1 frame 404): in each, zone1 is ready with a 0 px ROI, ztest is not ready, and the ztest ROI is 0 px vs zone1-only, so no half state. **Zone 1 404 with ztest valid:** ztest runs, and zone 1 equals the ztest-only index at 0 px (`v-mz-z1fail.json`). **Both zones fail, or the index is 404:** mode 'old', ztest ROI 0 px vs env-off. **Lazy caches on phone:** see 7b. |
| 7a | v6 tables → manifest identical | PASS | `v7a-constdiff.json`: 42 mechanical comparisons. 40 are equal. The deep diff of the v6 manifest against the v7 manifest minus the added keys finds 0 paths. The two unequal ones are `POOLS.P03/P10.box`. They fed only the `?envtemp=1` stencil-mask fallback (v6:557), which v7 removed, so they were not moved. That is disclosed and is not on the shipped path (INFO 4). |
| 7b | Lazy caches inside the plan 1.4 phone budget | PASS | `v-mem-phone.json`. v7 zone 1 on phone is 21.595 MiB against 21.645 MiB for v6, so it stays inside plan 1.4's 22 MiB. With a second zone: the far zone has no cache (27.03 MiB); the cache is built when the camera nears that zone (42.93 MiB while both are held by hysteresis) and zone 1 is evicted when the camera is far from it (27.03 MiB, evictions 1). The cross-zone budget number is not set by the plan (MINOR 2). |
| 7c | No new 0.5-3 Hz frequency | PASS | `v7c-literals.json`: 12 numeric literals are new in v7's code. They are margins (160/640 px), the planner stagger (1700 ms, an offset), the scan count, the guard grid (65 ms, analysis only), and box/clamp geometry. None is a period or a rate. |
| 7d | RG-C5: timings and amplitudes are const or manifest, never game-driven | PASS | `v7c-literals.json`: Math.random 0, and the only wall clock is `nowMs` (draw-time logs). v7 reads no play, round, eaten, banner or score state. |
| 7e | Ruling A (no loop cross-fade) and B4 (reduce = hold) | PASS | `v7e-step.json`: the same deterministic stepped clock was run on v6 and v7 (720 steps of 16.7 ms, crossing an E1 event and the SN1 wrap), with reduce ON at step 240 and OFF at step 480. All 61 frames are identical v6 vs v7, 0 px, and the clock tuples are identical. The 15 frames in the held span are 1 distinct frame, and the 20 motion frames are 20 distinct. |

## F gates

| F | gate | verdict | evidence |
|---|---|---|---|
| F1 | 0 pending bitmaps at the first env paint, and E0 vs E0b = 0 px | PASS | `v-f1-desktop-phone.json`. The load is held, the board pinned and the env pinned at 5000, then E0 is captured in a microtask after the first env paint. **v7:** the first env paint draws 28/28 'lighter' sprites (23 from canvas until their bitmaps land); E0 vs E0b is 0 px over 171,167 px desktop and 399,387 px phone. **v6 control:** 5/28 sprites; 90,884 px desktop and 139,631 px phone. |
| F2 | Reduce flipped before env-ready: step ≤ 2 levels | PASS | `v-f23-desktop-phone.json`. The manifest is held, reduce is flipped both ways, and the last HEAD paint is compared with the env paint at 21 matched lanterns. v7: 0.000 levels in both directions, desktop and phone, on the first and second env paint. The v6 control shows 11.694 levels on the second env paint (its first paint has no lanterns, which is F1). |
| F3 | LANTERN_MEAN vs HEAD under reduce: ≤ 1 level | PASS | Same file: 0.000 levels at 21 lanterns over 3-4 pins, desktop and phone. HEAD alpha is 0.1 and the census mean is 0.1, derived from B. The guard stays 'pending (the board is reduced)', as designed. |
| F4 | Comment-only change | PASS | `v-f4.json`: the CAP_WN statement and the restartMotion body are code-identical v6 vs v7 with comments stripped. The control (one character changed) is caught. |
| F5 | AFFINE_EPS, first move ≤ 2 levels on GPU Chrome | PASS (GPU) | `v-f5-gpu.json` (RTX 4070 SUPER via ANGLE D3D11, 2 motion phases). The step from amplitude 0 to 1/64: FN1 max 2 with 0 px over 2; FB max 2 with 0 px over 2. The eps-0 control: 326-329 / 158-160 px over 2, max 19. v6 is equal to v7 in every cell. |
| F7 | Transient window derived | PASS | `v-multizone-held.json`: transientMaxMs is 14000 for zone 1 (the v6 constant) and 20200 when the test zone has a 20 s bubble period. |

## Rulings

**F5 partial on forced CPU raster: acceptable (MINOR 3).**
- `v-f5-cpu.json` (Microsoft Basic Render Driver): v7 FN1 has 6-8 px over 2 levels, max 10; FB has 0-1 px, max 3. The next step (1/64 to 2/64) is ≤ 3 levels. v6 is identical, and the eps-0 control gives 352-362 / 111-115 px, max 16-18.
- So it is pre-existing, the epsilon removes about 98 % of it, and it is a single frame once per load. The plan's gate names GPU Chrome, which passes.
- Open: WebKit and real phones are not measured. The plan's fallback "raise epsilon and re-measure" was not tried for CPU.

**S15, 19 px at the first move on GPU: present in v6 identically. Not a defect of the AFFINE_EPS class.**
- `v-f5-gpu.json`, with v6, v6-eps0, v7 and v7-eps0 all equal:
  - mt200: 0→1/64 gives 19 px over 2, max 24; the next step 1/64→2/64 gives 29 px, max 14.
  - mt4321: 19 px, max 10; then 22 px, max 13.
- The first move is not larger than an ordinary motion step, and the epsilon changes nothing. It is the high-contrast S15 rim moving under GPU resampling. On CPU the same steps are max 4-5.
- Not an M1 regression, and no load pop. INFO 2.

## Findings (ranked)

1. **MINOR** `js/envworld.js:355-363` (planAudit). The "global planner" is advisory: two zones' event starts under 1000 ms apart only produce `console.warn` and a census note. Plan 2.2 item 3 asks that two zones never pop in the same second. Fix: in B2/V2, gate `census().planner.minGapMs >= 1000` for the shipped zone set, or make the engine fail closed or auto-offset. This run's measurement: two zones, minGap 3500 ms.
2. **MINOR** Plan 1.4 / `v-mem-phone.json`. Only the per-zone *cache* is lazy. Decoded layers, masks and patches of a far zone stay resident: +5.4 MiB on phone for a zone-1-size zone, and 42.9 MiB at the moment two caches overlap. Plan 1.4 leaves the budget number unset. Fix: set the phone budget (user + S45) before Z2, and consider releasing a far zone's decoded bitmaps or using half resolution on phone.
3. **MINOR** F5 on CPU raster (see the ruling above): FN1 one-frame step at max 10 levels on 6-8 px. It is pre-existing and unmeasured on WebKit. Fix: add a real-device or WebKit check to the M2/V2 brief, and try a higher AFFINE_EPS on CPU only if a GPU-less target appears.
4. INFO 1: the phone stale-strip flake (12 px, max 1 level, about 1 in 10-20 paints) exists in v6 too. It is not M1, and it is a harness caveat for 0-px phone proofs; repeat a pin before calling a diff.
5. INFO 2: S15's GPU raster step is the same on every 1/64 step, in v6 too (see the ruling above).
6. INFO 3: a pinned frame is not a pure function of the pin time in v6 or v7. The FB/FN1/steam region differs by 299-712 px (max 9-11) between a fast pin and one after 6 s live (`v-history.json`, `v-mz-z1diff.json`). Any two-load pixel proof must hold the env load until the board is pinned, which I did in rows 6 and F1.
7. INFO 4: v7 removed the `?envtemp=1` debug mode and its POOLS boxes. This is disclosed, it is off the shipped path, and it means the old faults-matrix envtemp cases are gone. My per-zone fault matrix (row 6) replaces them.
8. INFO 5: the env path outside every zone differs from env-off by 60,334 px (max 26) in v6 and v7 alike (`v-mz-z1fail.json`). "A failed zone stays on the old board" therefore means "the env path without that zone", and that is what v7 does. A literal default URL equal to HEAD also needs the S45 xlplay.js commit; the M1 files are never requested there.

Performance (indicative, headless, about 180 Hz): `v-perf.json`, ABAB.
- Desktop: back pass mean 0.55/0.59 ms (v7) vs 0.53/0.56 ms (v6); frame p95 6.4/6.5 ms vs 6.3/6.5 ms.
- Phone: back 0.22/0.25 ms vs 0.20/0.27 ms.
- No regression. Real-device and headed perf were not run.

NEXT: commit M1 after the diff-only second opinion. Before B2, put the planner gate (MINOR 1) and the phone budget number (MINOR 2) into the Z2 brief.
