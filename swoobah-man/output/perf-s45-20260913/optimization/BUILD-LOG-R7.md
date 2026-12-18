# S45 perf patch — BUILD LOG, round 7 (2026-09-14)

Engine HEAD `01c3068a`. Edited file: **`js/xlplay.js` only.**
Start md5 `637af74f7e7abf5421b352bbc7ba8a30` (r6, as the brief requires) -> **final md5
`27c284fe46fa193085ea5be633762eab`**. `js/boardxl.js` `a22e946b82a50fdab16510217fd0b4f9` and
`boardxl.html` `664c71f7c01baa3ae811117a88405097` are byte-identical to what round 6 recorded — not
touched. 0 carriage-return bytes in all three; `node --check` clean on both js files.

- `diff/task-only-r7.diff` (r6 -> r7, 138 lines) sha256
  `b01848698d9abb9e8d850044cfd65b84f94b1e0f44cd12a0a900d2d4af6d6828`.
  `patch -R -p1` of it on a copy of the final file gives md5 `637af74f7e7abf5421b352bbc7ba8a30`
  exactly — no undeclared change — and the reversed copy parses.
- `diff/full-vs-head-r7.diff` (HEAD -> working tree, same 4-file shape as r6: `boardxl.html`,
  `js/boardxl.js`, `js/xlplay.js`, the new `tools/s45/_evict-cancel-test.mjs`; 796 lines) sha256
  `c9c01e05fcec6f2399b28744eff33d6e63a57f12db9ea8494a255952dcd59c4b`. As in round 6 it deliberately
  excludes the working-tree edits to `tools/s45/{histogram,cache-breakdown,_spike-hunt,_visual-diff}.mjs`
  (instrument path/port changes, not patch content).
- Trees used for every comparison, built once: `trees-r7/head` (`git archive HEAD`, xlplay
  `6af86769…`), `trees-r7/new` (head + the three working-tree files), `trees-r7/r6ctl` (new with the
  r6 xlplay `637af74f…` — the must-fail control), `trees-r7/cell010` (head + working `boardxl.js`).

## Item 1 — BLOCKER, demanded-before-null (`:1835` -> now `js/xlplay.js:1842`)

`if (d) { d.used = s41DispNow(); if (d.img) d.demanded = true; return d.img ? d : null; }`
plus a 7-line note. `used` is still refreshed on every lookup (that is what keeps a building record
off the LRU chop at `:1965`); only a record handed back WITH an image is marked demanded.

Every reader of `.demanded` re-checked:
- `:1756` the active-bucket gate (loops only) — the defect site. Now unreachable by an unbuilt record.
- `:1778` the longer retain window for a one-shot. Unchanged on purpose: a one-shot marked at `:1847`
  (`s41DispQueueShot` -> `demanded.demanded = true`) has been genuinely requested, and `demanded`
  there only makes eviction LESS likely (1000 ms instead of 250 ms). The drop loop skips `building`
  records anyway, so the only record that loses the longer window is a non-building img-less one —
  a failed build, which should not hold retention.
- written at `:1842` (gated now), `:1847` (one-shot request, unchanged), `:1962` (`demanded: false`
  at creation, unchanged).

**Proof (`proof-r7/demand-r7.mjs`, folder `proof-r7/`, jsons `demand-new-r7-final.json`,
`demand-r6ctl-control.json`).** The state is reached THROUGH the real lookup — nothing about
`demanded` is fabricated. Native paint establishes the painted bucket W1 = 36 and re-arms the sweep;
the 11 one-shot records at W1 are aged 5000 ms past both cutoffs (otherwise retention, not the
bucket rule, is what saves them); one paint at a canvas size whose bucket is not W1 creates the
record through `s41DispStart` (`demanded:false, building:true, img:null`); then a SYNCHRONOUS
270 ms busy wait — no microtask can run, so `decode().then(build)` cannot land the copy, and the
250 ms sweep gate arms; then a second paint at that size, where the lookup finds the still-unbuilt
record and returns null.

| tree | demanded loop widths after | demanded-but-unbuilt loop records | one-shots at W1 before -> after |
|---|---|---|---|
| **r7 final** | {36} | **0** | 11 -> **11 (SURVIVED)** |
| r6 control | {29, 36} | 1 | 11 -> **0 (EVICTED)** |

The must-fail control fires on the r6 tree through the same ordinary path, 0 page errors on both.

## Item 2 — BLOCKER, warm drain counted draws (`:3968`/`:3976`)

- `js/xlplay.js:3938-3945` new state: `TOUCH_WARM_PER_PAINT = 3`, `TOUCH_WARM_MAX_SWEEPS = 2`,
  `touchWarmCovered/{Count,Next,Sweeps}`, `touchWindow`, and `touchWarmReset()`.
- `:3960` (image replacement) and `:3967` (round-start edge) call `touchWarmReset()` instead of
  re-seeding a count.
- `:3992` while warm, the start index comes from `touchWarmNext` — the roster cursor — not the slot,
  and the batch is clamped to 3.
- `:4009` a completed draw adds its LABEL to the covered set.
- `:4019-4023` in the `finally`: the cursor advances by the number of roster slots actually visited
  (at least 1, even if the loop threw), `touchWarmRemaining = sheets - covered`, and after
  `TOUCH_WARM_MAX_SWEEPS` full passes warm-up gives up so an undrawable sheet cannot hold it open
  for the session (that was the one behaviour the old count guaranteed).
- `:6327-6328` diagnostics gained `windows`, `warmCovered`, `warmSweeps`, `warmLabels`.

**Proof, deterministic control (`proof-r7/warmpin-r7.mjs`, `warmpin-new-r7.json` vs
`warmpin-r6ctl-control.json`).** Clock pinned at 8000 so all paints share slot 500, rAF stubbed,
warm reset on the not-active -> active edge:

| paint | r7: warmRemaining / labels | r6 control: warmRemaining / labels |
|---|---|---|
| 1 | 9 — dead rope drop, dead rope hang, live rope drop | 9 — dead rope drop, dead rope hang, live rope drop |
| 2 | 6 — live rope hang, player hit D, player hit L | 6 — **the same three again** |
| 3 | 3 — player hit R, player hit U, player hot hit D | 3 — **the same three again** |
| 4 | **0 — player hot hit L/R/U · 12 of 12 distinct covered** | **0 — 3 of 12 distinct covered** |
| 5-8 | 0 draws | 0 draws |

**Proof, real play at 1x (`proof-r7/warm-r7.mjs`, `warm-s38-1x.json`).** The engine's own coverage
counter after warm: `warmCovered 12`, `warmLabels` = all twelve, `warmSweeps 1` — exactly one pass
over the roster, no repeats (round 6 measured 10 of 12 here). The harness's own window only caught
the last three warm paints (it wraps rAF after the first), so its `distinctLabelsTouched 9` plus the
three rope labels it missed is the same 12. At 4x, `_spike-hunt`'s census reads
`warmCovered 12, warmSweeps 1, warmLabels` all twelve in both loads.

## Item 3 — MAJOR, the revisit bound

Sizing fix + measured design note. Full derivation, the decode-LRU measurement it is derived from
(~170 MB budget; horizon 9.5 s at 4x / 54 s at 1x on this tree, 1.83 s under the worst traffic ever
measured), the proposal for the constant and the residual are in **`optimization/REVISIT-BOUND.md`**.

Code: `:3934` `TOUCH_PER_CADENCE` 3 -> 4; `:3981` `windows = ceil(sheets/batch)` — the partition now
derives from the batch actually drawn; `:3993` the window advances on a per-touched-paint CURSOR
instead of `slot % windows` (a frame longer than 16 ms skipped a slot index and starved a whole
window). No wall time enters either cursor: the slot gate is `play.clockMs`, so a pinned or replayed
clock reproduces the sequence exactly — and under a pinned clock the steady state never touches at
all (the slot guard returns first, which the warmpin table above shows as `draws 0`).

Measured at desktop-4x, 9 s of steered play, every `destination-over` drawImage intercepted and
stamped in BOTH clocks (`proof-r7/gaps-r7.mjs`, the verifier's own harness + percentiles):

| tree | game median | game gaps >64 | wall median | wall gaps >64 | wall P95 / P99 | schedule-attributed misses |
|---|---|---|---|---|---|---|
| r6 (verifier) | 66.6 (8 of 12 sheets) | 933 | 66.5 | 832 | — | — |
| r7 intermediate | 50.0 (all 12) | 112 | 49.9 | 136 | 68.8 / 87.4 | 68 of 136 |
| **r7 final** | **50.0 (all 12)** | **13** | **50.0** | **15** | **56.4 / 63.0** | **0 of 15** |

`proof-r7/gap-attribution.mjs` on the final run: 15 of 15 residual over-64 gaps carry a paint
interval above `64/3 = 21.3 ms` inside them, i.e. no 3-window schedule could have closed them;
`worstSchedule: null`. Steady-state cost is unchanged: 4 draws per touched paint before and after
(r6 498/123, r7 486/121 in the same 2 s control).

## Item 4 — MINOR, the restore-failure composite leak (`:3981` -> now `js/xlplay.js:4017`)

The swallowed `ctx.restore()` failure now re-asserts `globalCompositeOperation = 'source-over'` and
`globalAlpha = 1` inside a nested try.

**Proof (`proof-r7/throw-r7.mjs` — the verifier's harness, output folder and port only;
`throw-new-r7-seq.json`, `throw-r6ctl-restoreonly.json`, `throw-head-visibleonly.json`,
`throw-new-r7-visibleonly.json`).** Pinned clock stepped one 16 ms slot per paint so the touch runs
on the throwing paint; each trial takes its own reference and a no-throw control runs first and last:

| tree | trial | fired | escaped paint() | paintDepth at/+1/+2 | px vs reference |
|---|---|---|---|---|---|
| r7 | controlNoThrow | 0 | none | 0/0/0 | 0 |
| r7 | visible actor drawImage | 1 | verifier-visible-once | 0/0/0 | 9475 (pre-existing, below) |
| r7 | ctx.save in touchResident | 1 | none | 0/0/0 | 0 |
| r7 | **ctx.restore in touchResident** | 1 | none | 0/0/0 | **0** |
| r7 | touch drawImage | 1 | none | 0/0/0 | 0 |
| r7 | controlNoThrow2 (after all four) | 0 | none | 0/0/0 | **0 — the context recovered** |
| r6 control | ctx.restore, isolated | 1 | none | 0/0/0 | **201675** |
| r6 control | controlNoThrow2 after it | 0 | none | 0/0/0 | **200337 — never recovers** |

Not fixed on that path, deliberately: `imageSmoothingEnabled/Quality` are left as the touch set them
(true / 'high'). Their pre-save value is unknowable from inside the function, and resetting them to
the canvas default could itself change a resample. They cannot produce the 200k-px class the
composite did.

## Item 5 — MINOR, the dead max-used (`js/xlplay.js:1757`)

**Removed the dead value, kept the key set** (it IS read — `for (key in buckets)` at `:1761`
iterates it): `} else if (buckets[key] === undefined) buckets[key] = 1;`. Behaviour-identical by
inspection (the value was never read) and by measurement (the three demand scenarios and every gate
below are unchanged). The comment states the other half of the finding explicitly: one-shot ranking
keeps NO demanded gate on purpose — for a one-shot `demanded` only buys the longer retain window at
`:1778`, and the bucket-level decision is the loop's, which is where the gate belongs.

## Everything that had to stay closed

| law | result | evidence |
|---|---|---|
| cell 010, 24/24 | **24/24 zero px** | `visual-r7-010.log` |
| s38 byte-pinned | cam0 md5 **`3162599807729f39773c3412faac84f4`**; all 4 cast/camera pairs 0 px; NEW vs `output/live-s41/px-HEAD.bin` 0 px | `visual-r7-pinned.log`, `visual-r7-pinned/` |
| touch ON vs `?touch=off` | 24/24 zero px in 2 of 3 runs; run 1 hit the instrument flake below | `visual-r7-touchoff{,-2,-3}.log` |
| the `?touch=off` control bites | off: `off true, 0 draws, 0 paints`; on: 486 draws / 121 touched paints in 2 s | `proof-r7/touchoff-check-r7.log` |
| paintDepth 0/0/0 on forced throws | 0/0/0 on all four throws + both controls; nothing escapes `touchResident` | item 4 table |
| cache <= 60 MiB | census 19.41 -> 19.49 MB, budgeted peak 19.495, match true, **six-figure projection 58.485 MiB**, Table D **PASS**, after-census building/oneShotQueued/syncBuilds/paintDepth all 0 | `proof-r7/cache-r7.log`, `proof-r7/cache/CACHE-BREAKDOWN.json` |
| `_probe-s44` | **GREEN**, purity 24/24 identical whole-canvas hashes, pageerrors 0 | `proof-r7/probe-s44-r7.log` |
| `_qa-blink` | **5 ok, 0 failed** | `proof-r7/qa-blink-r7.log` |
| `_probe-ticks` | perFrame **1** for all 12 s on s38 and on s41 | `proof-r7/ticks-s38-r7.log`, `ticks-s41-r7.log` |
| `_evict-cancel-test` | **GREEN** with its must-fail control caught | `proof-r7/evict-cancel-r7.log` |
| frame time | desktop-4x-s38 r1: FRAME P95 **17.1**, P99 33.3, max 50, ticks 1.00/frame all 12 s, **GATE PASS\*** at the measured 60.24 Hz | `proof-r7/histogram-r7.log` |
| no first-draw spike returned | `_spike-hunt` 2 loads: attribution firstDraw **0 of 1** and **0 of 5**; every spike SLOW-REDRAW | `proof-r7/spike-r7-s38.log` |
| no wall time in sheet selection | `performance.now()` in `touchResident` is only `t0`/`touchLastMs` (a cost report). Both cursors and the slot gate read `play.clockMs`. | `js/xlplay.js:3964, 3972, 3985, 3992-3994` |

## RESIDUALS — honestly

1. **The 17-rep cell-111 law is NOT clean, and it is not the patch.** 17 fresh-load reps: 406 of 408
   frames 0 px, 2 non-zero — both the same frame, `s41-cam3750-f88`, 657 px, max delta 93. I then ran
   the instrument against an **IDENTICAL PAIR** (the r7 tree served on both ports, byte-identical
   xlplay.js on both sides) and it reproduced BOTH flake shapes: 12 reps, 283 of 288 zero, one
   657-px `s41-cam3750-f88` and four ±1-LSB frames (357/326 px at max delta 1 — the round-5
   "blocker 1" shape the round-6 verdict declared CLOSED). The same identical-pair loop on the **r6**
   tree flaked too: 12 reps, 284 of 288 zero, 4 ±1-LSB frames, this time on **s38** as well as s41.
   So this instrument compares two independent Chrome loads and has a per-rep flake rate of roughly
   1 in 6 regardless of the code under test; round 6's 18/18 was luck, not closure. The 657-px region
   is a 29x31 px box at [530,281]-[558,311], outside both actor crops, on frames where the
   path-light layer census varies load to load (builds 8-14, blits 72-76, direct 22-25 across reps
   with and without the diff) — a `boardxl.js` layer adopt-state property, reachable with my file
   byte-identical on both sides. Folders: `visual-r7-fresh17/` (rep-*.status, rep-*.log, live.json),
   `flake-identical-new-r7/`, `flake-identical-r6ctl/`. **I did not chase it further: it is not
   attributable to this patch and it is not in this brief.** It does mean the "0 px over >=17 reps"
   criterion cannot be met by ANY tree with this harness as written, which the verifier should rule on.
2. **The visible-actor throw residue stays**, as the brief says: 9417 px / max 253 / bbox
   [566,223,880,562] on r7 in the isolated trial, against 9422 px / [569,223,879,562] at HEAD in the
   same trial position (verifier's r6 figure: 9419). Same defect, same magnitude, ±5 px of actor
   sub-frame state. Pre-existing, worth its own ticket against HEAD.
3. **No hard wall-clock revisit bound exists** and REVISIT-BOUND.md does not claim one. 15 of 2140
   wall gaps exceed 64 ms in the final run; all 15 are paint-cadence stalls. The choice between
   keeping 64 ms as a batch-sizing target and re-deriving it (~450 ms) from the measured eviction
   horizon is written up for the verifier and then Tim.
4. **The traffic denominator in REVISIT-BOUND.md counts the light layer only** (the pressure
   SPIKE-HUNT identified as dominant), cross-checked against `_spike-hunt`'s independent bitmap
   count. A total-traffic figure needs a CDP tracing pass; I did not run one.
5. **The warm give-up after 2 sweeps is a new behaviour** with no natural trigger: it only fires if a
   sheet never becomes drawable, which I could not produce on a real page. Its purpose is to keep the
   old guarantee (warm-up terminates); it is the one line in this patch with no positive test, only
   the reasoning in the comment.
6. **`proof-r7/run-s44-r7.mjs`'s readiness poll still pings 5282** (my sed only rewrote the quoted
   port), so it waits out 50 failed probes before launching the real probe on 5214. Cosmetic; the
   probe itself ran on 5214 and reported GREEN.
7. **`touch.maxMs` at 4x is a load-time first-decode cost, not a round cost**: 136-142 ms on this
   tree (r6: 206.6 / 215.0). It moved DOWN because the warm batch is clamped to 3; without that clamp
   I measured 260.8 ms, which is why the clamp is in.

## Hygiene

Before starting, `netstat -ano | grep LISTENING` on 51xx/52xx was empty and the seven live node
processes were Adobe + spine-mcp — **nothing serving swoobah-man, so nothing was killed**. Ports used:
5201 warmpin, 5202 demand, 5203/5204 gaps+traffic, 5205 throw, 5206/5207 the 17-rep pair, 5208/5209
the flake loops, 5210/5211 cell010+pinned+touchoff, 5212 touchoff-check, 5213 cache, 5214 s44,
5215 blink, 5216 ticks, 5217 histogram, 5218 spike-hunt, 5219 warm — all >= 5200, every harness
starts its own server and kills it in a `finally`, and they ran strictly one at a time. Nothing was
committed. The only file changed outside `output/perf-s45-20260913/optimization/` is `js/xlplay.js`.
