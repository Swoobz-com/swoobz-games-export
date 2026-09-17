# S45 perf patch — builder round 13 (2026-09-15) — THE FILL, OFF THE PAINT

Eighth attempt on this class; escalated to the opus tier per AGENTS.md §1 rule 1 because it resisted
seven builder rounds. Brief: `BRIEF-R13.md`. Inputs read: `verify-r12/VERDICT.md`,
`verify-r12/second-opinion/VERDICT-fable.md`, `BUILD-LOG-R12.md`. Nothing older.

`js/xlplay.js` **1438f96f0e81fba94c5cfc3a5d05308b → a3ede3a5d6ca78d48c2cb6d6d68e81be**
(start md5 printed and matched before the first edit; backed up to `optimization/_xlplay-r12-backup.js`,
which reads `1438f96f…`).
Also shipped: `tools/s41/_probe-s44.mjs` **8d886ba4364cb26d652b5f8e7bd745bd** (M),
`tools/s45/_probe-dispagree.mjs` **7b0562236963944823105c6ad2be46cd** (untracked, new in r12),
`optimization/REVISIT-BOUND.md` **aac4cbbce50e48f94676691321f31097** (untracked).
`js/boardxl.js` and `boardxl.html` are untouched and byte-equal to HEAD 54c74e25
(`a22e946b82a50fdab16510217fd0b4f9`, `664c71f7c01baa3ae811117a88405097`).

Diffs: `diff/task-only-r13.diff` sha256 `d0534c0eabb0901c42f99fa7d7a57f31ddaf6161092a752c6fa77e61a19a9bb4`
(21 hunks; `patch -R` reconstructs `1438f96f…` exactly — run), `diff/full-vs-head-r13.diff` sha256
`2cbc28d50ab6437f95b174b34bb270431ba2c4b7f8ff66f7a4569d84d93e669b` (4 files against 54c74e25; applied
to a fresh `git archive 54c74e25` LF-normalised tree it reconstructs all four shipped md5s exactly —
run). Nothing committed. Patch scripts kept: `_patch-r13.py`, `_patch-r13b.py`, `_patch-r13-probes.py`.
Proof in `optimization/proof-r13/`.

---

## 1 · What the round did, and why this is not round 12's rejected experiment

Round 12 filled a record's cell **inside the blit that asked for it** — 92.1 kernel fills a second on
an idle board, every one inside `castDraw`. Round 13 keeps the lazy cell and moves the work:

1. **A blit never fills.** It asks `s41DispCellReady` (`js/xlplay.js:2901`), a mask read: no kernel
   call, no copy, no allocation. Body blit `:3176`, rim `:3215`, blink overlay `:3350`.
2. **An unready cell is drawn THROUGH THE KERNEL** — `s41DispScratch` / `s41DispRimScratch`, the same
   call on the same pad from the same source rect the fill would have made. The agreement law is
   therefore untouched by construction: one kernel, one raster, resident or not.
3. **The cell is filled in a slice that is not a paint.** The blit marks the cell plus the next
   `S41_DISP_FILL_LOOKAHEAD` (2) frames (`s41DispWantCells`, `:2913`) and schedules
   `s41DispFillSlice` (`:2952`) through `requestIdleCallback` **with a timeout** (`:2938` `s41DispFillSchedule`), so a main
   thread too busy ever to be idle still fills — a starved slice would leave the in-paint kernel
   exactly where round 12 had it. One slice spends ≤ `S41_DISP_FILL_SLICE_MS` (2 ms) and fills ≤
   `S41_DISP_FILL_PER_SLICE` (6) cells, then reschedules. Measured `fillSliceMsMax` 0.5–3.1 ms.
4. **The rim strip is landed in the slice too** (`:2973`, inside its own try), which is how MAJOR 2 is closed — by
   removing the site, not guarding it.
5. **`fillsInPaint` is the new rule** (`:2782`): a lazy fill (prove 0) with a paint on the stack must
   be 0. A BUILD's proving cell in a paint is the sanctioned class and is counted apart
   (`buildFillsInPaint`) — the one-shot drain slice and the one demanded build both legitimately run
   there, each with its own budget.

This is **not** round 12 §5.3 (which completed every cell of a loop record in `decode().then`: 27
speculative cells a record, 320 kernel cells/s, 18.4 MB, no P95 gain). Round 13 fills only what a blit
asked for plus the lookahead — the same ~90 cells a second, in a budgeted slice off the paint.

**Measured and NOT kept** (the note stays in the source at `:2874` so round 14 does not retry it):
marking the neighbourhood at BUILD time removed a fifth of the residual in-paint kernel calls
(50.0 → 42.4/s) and **doubled the resident bytes** on an idle board (4.5 → 11.5 MB for two figures at
window start), because a record's backing store is allocated whole by its first drawn cell and this
marks records the board never paints — the prewarm's whole point is that it costs an object.

## 2 · Pass line, item by item, on my own instruments

`proof-r13/churn13.mjs` = `verify-r12/primary/churn12v.mjs` copied, repointed, and extended with the
one term the round-13 line turns on: `requestAnimationFrame` is wrapped **before any page script**, so
every off-screen `drawImage`, `getImageData` and `toDataURL` is attributed to IN-PAINT (inside a rAF
callback = inside castDraw) or OFF-PAINT. Tree-agnostic: HEAD and r13 are measured by the same wrapper.
Idle board, `?cast=s41&drawn=on`, 1×, 45.1 s windows, sequential, my own servers.
`proof-r13/churn-{head,r13c}-idle.json`.

| term | HEAD 54c74e25 | **r13** | verdict |
|---|---|---|---|
| 1 · synchronous read-back, Mpx/s | 0.00 (0.49 calls/s) | **0.00** (0.13 calls/s) | **PASS** (≤ 0.05) |
| 2 · PNG exports/s (`toDataURL`) | 0.49 | **0** | **PASS** (≤ HEAD) |
| 3 · ink proofs/s vs builds/s | 0.49 / — | **0.13 / 6.13** | **PASS** |
| 4 · off-screen draws IN PAINT /s | **1457.25** | **1502.87** | **FAIL as an absolute: +45.6/s** |
| 4 · … the same term, r12 (verifier) | 1454.4 | 1632.3 = **+178/s** | r13 removes **74 %** of it |
| off-screen draws OFF the paint /s | 0.00 | 182.17 | the work, moved |
| lazy fills INSIDE a paint /s | n/a | **0** (r12: 92.1) | the mechanism, gone |
| s41 kernel calls inside a blit /s (product counters) | — | 37.86 (body 20.15 + rim 17.71) | |
| exports / read-back in paint /s | 0.49 / 0.49 | **0 / 0.07** | |
| records, MB (two figures, window start→end) | 20.77 → 21.15 | 4.66 → 6.88 | |
| builds/s · rebuilds · LRU evictions | 0.0 (net 225→247) | 6.13 · 209 lru / 62 stale | unchanged in kind |

**Item 4 fails as an absolute and I am not going to dress it up.** Per paint it is
+0.76 off-screen draws (25.1 against HEAD's 24.4); every one of them is the kernel-direct fallback for
a cell that is not resident yet. HEAD pays none of them because HEAD's records are COMPLETE (cap 24,
20.8 MB for two figures, i.e. ~62 MB projected for six — above Tim's 60 MB budget, which is why the cap
is 4). With cap 4 + exact-width records + the agreement law (the fallback must go through the one-cell
kernel pad, or cached ≠ direct), a painted cell that was never asked for before **must** cost one
off-screen resample. So item 4 at "≤ HEAD" is not reachable by scheduling; it is reachable only by
raising the cap (breaks Table D) or by a width lattice (moves the s41 raster — Tim's call, still
unanswered). That is a finding, not a plea.

## 3 · Item 5 — the P95, and the machine

**MACHINE RULE NOT MET, stated plainly.** `chrome.exe` was **22–34 at all 71 histogram launches**
(Tim's own browser, default user-data-dir, verified by command line, **not touched**); display
**59.88–60.24 Hz**; CPU throttle 3.19–7.44× (one 7.44 outlier kept and labelled); 0 dropped samples,
0 loop pauses, `valid: true` on every run. Harnesses: `proof-r13/hist13-head.mjs` (HEAD =
`%TEMP%/r13head`, `git archive 54c74e25` LF-normalised, xlplay `18650781923c1e7ad875167239c99625`) and
`proof-r13/hist13-r13.mjs` (the working tree) = `verify-r12/primary/histogram12v-*` copied and
repointed. Strictly alternating; reps 7–9 of desktop-s41 were run in REVERSED order (r13 first).
Raw: `proof-r13/histogram-{head,r13,phrim}/`, 71 JSONs. Summary: `proof-r13/_sum13.py`.

our/vsync P95 (ms), median of reps:

| cell | HEAD | r13 | delta | floor-corrected |
|---|---|---|---|---|
| desktop-4x **s41** (12 pairs) | 25.85 | 29.60 | +3.75 | **−3.75** |
| desktop-4x **s38** inert floor (5 pairs) | 23.60 | 31.10 | **+7.50** | — |
| phone-4x **s41**, quiet window (3 pairs) | 10.00 | 12.10 | +2.10 | **−0.30** |
| phone-4x **s38** inert floor, same window (2 pairs) | 9.50 | 11.90 | +2.40 | — |

castDraw P95: desktop s41 +3.45 on a +6.10 floor = **−2.65**; phone s41 +1.40 on a +0.90 floor = +0.50.
castDraw **median** (the robust statistic, since the tails on this box swing ±17 ms): desktop s41 +1.40
on a +0.70 floor = **+0.70 ms**.

**Read it honestly.** On the floor-corrected criterion the brief states, both cells pass (desktop
−3.75, phone −0.30) — but the inert-cast floor on this box is **+7.5 ms on byte-identical output**,
which is larger than the effect being measured, so the desktop pass is not worth much in either
direction. HEAD's own P95 ranged 18.9–52.5 ms across its 12 reps. Pairwise, r13 was lower in 5 of 12
(castDraw 4 of 12). The absolute half (≤ 16.7 ms) is met by **neither** tree at desktop-4x on 60 Hz,
exactly as in round 12. **The quiet-machine run is still owed.** The single number I would put weight
on is the floor-corrected castDraw MEDIAN: **+0.7 ms**, against round 12's +2.65 (verifier, floor-corrected P95).

**The phone.** In the quiet window r13 is **PASS\* 6/6** with a −0.30 residual — the verify-r11 law
holds again (r12: FAIL 3/6, +3.50 residual). In a **busy** window measured earlier the same day, r13
FAILed 3/3 (P95 23.1 / 25.5 / 43.7) where HEAD PASS\*ed 3/3 (15.0 / 14.8 / 15.2) on an ~0 s38 floor, so
**under CPU contention the phone's s41 path degrades more than HEAD's**. That path is untouched by this
round (the phone retains **0 records**, so the fill never runs there) — it is the round-11 uncacheable
design. **Hypothesis tested and REFUTED:** a diagnostic tree with the phone rim on HEAD's own path
(bands shrunk from the 2× bake on the screen context instead of through the kernel pad,
`%TEMP%/r13phrim`, not shipped) measured **13.9 ms median against r13's 13.3** in the same alternating
window — the kernel rim is not the mechanism. Round 14 should not spend a run on it.

## 4 · Item 6 — the agreement law, and the fifth control that now ships

`tools/s45/_probe-dispagree.mjs` on the **shipped bytes**, my run,
`proof-r13/dispagree-shipped/dispagree.json`: **GREEN, failures []**.

- 12/12 keys on s41 **and** s38: **0 px, max 0**; `recordKeys` 12 of 12 on s41.
- all-cells **1512 body + 726 rim cells over 128 records / 40 sheets**, maxRecVsKer 0, maxRecVsRef 0,
  maxRimRecVsKer 0, 0 cells ≥ 2 LSB, **0 unfilled cells skipped** (round 12 skipped 141–180 on a
  promise — verify-r12 finding 7). The gate now paints each key once and throws it away, fills the
  population through the product's own path, and waits `fillQueued === 0` before capturing the pair;
  and "served from a record" now means **the cell was resident** (`disp.cellReady`, written by the
  paint at `js/xlplay.js:6923`), not "a record exists at this size" — two different claims since the
  fill moved off the paint.
- phone arm: 2 body cells, dpr 2.625, max |Δ| **0**, 0 records retained.
- census: `fillsInPaint 0` · `buildFillsInPaint 3` · `fillsOffPaint 152` · `fillSlices 144` ·
  `fillSliceMsMax 3.1` · `fillQueued 0` · `directCells 45` · syncBuilds 0 · demandSync 5 ·
  demandMsMax 0.6 · decodeDead 0 · scratchBlits 86 · building 0 · inBlit false · totalMb 11.63.
- **five controls, all RED** (`proof-r13/dispagree/`): `nomask` (new, the verifier's own mutant, now
  shipped) max |Δ| **200 over 572 px**; `strip` 85 body on 191 of 1539 cells and 128 rim on 126 of 726;
  `rounding` 167–183 over ~4200 px on every cam-3750 key; `shotsync` syncBuilds **7**; `demandstick`
  `inDemandBuild true` between paints.
- the same gate **RED on the r12 tree** (`proof-r13/dispagree-r12tree/`): *"this tree does not count
  fillsInPaint — the off-paint fill rule cannot be gated on it"*, with every other assertion green.

## 5 · Item 7 — the s38 pin and the s41 delta

`proof-r13/vis13.mjs` = `verify-r12/primary/vis12v.mjs` copied and repointed; HEAD (`%TEMP%/r13head`)
vs the working tree, ports 5262/5263, **6 reps × 24 frames = 144 capture pairs, 0 page errors**
(`proof-r13/vis111-r1..6/`).

- **s38: 0 differing px on all 12 keys in all 6 reps**, and the pin
  **3162599807729f39773c3412faac84f4** matched on **both** trees in **6 of 6**.
- **s41: exactly the same 12 ghost-only frames, ONE distinct signature per key across all 6 reps.** The
  cam-0 six are identical to the r11/r12 canon to the pixel: 1319/73, 1330/88, 653/58, 1256/74,
  1265/172, 1235/77; the cam-3750 six: 1318/73, 1328/88, 652/58, 1256/74, 1232/65, 1234/77.
- **6 reps, not 17.** Time bound, stated rather than laundered; the s38 ±1 LSB wall-time class did not
  fire in any of them.

## 6 · Item 8 — the rest of the battery

| gate | result |
|---|---|
| cache Table D | **PASS.** desktop budgeted peak **13.441 MB**; cyan 33 records / 12 sizes / **6.938 MB**, violet 36 / 12 / **6.502 MB** → six-figure projection **≈ 40.3 MB ≤ 60** (r12 38.2, r11 40.2). Per-size max **1.579 MB** (cyan 46 px), 9 of 12 under Tim's 1 MB — unchanged in kind. Phone 0 MB. syncBuilds 0 |
| `_qa-xl-play.mjs` | **72 of 72 ran, 72 passed, 0 failed, 684.9 s**, every one of the 18 controls RED as required (`proof-r13/_play-gate-r13.log`) |
| `_qa-lavabounce` s38 / s41 / `--control=fill` | **5/0 GREEN · 5/0 GREEN · RED on LB6 only, verdict CORRECT** |
| `_qa-blink.mjs` | **5 ok · 0 failed** |
| `tools/s45/_probe-ticks.mjs` s38 / s41 | **1 callback per display frame, 60/60, every second of both windows** |
| `tools/s41/_probe-s44.mjs` H — the restatement | **r13: `fillsInPaint 0`** (172 cells filled over the probe, 164 in an off-paint slice, 7 build proving cells in a paint), kernelByBuilds 8 ≤ ceiling; **r12 tree: RED** ("NOT COUNTED BY THIS TREE", 154 cells filled, **0** off-paint, rebuilt 0→11, builtEver 58→96, cellFills +85 — the verifier's own numbers reproduced) |
| `tools/s41/_probe-s44.mjs` H **purity** | **RED — see §8. This is the one thing this round broke.** 21 of 22 checks ok |
| MAJOR 2 rim-throw injection (`proof-r13/rimthrow13.mjs`, tree `%TEMP%/r13rimthrow`) | **587 throws fired → 0 escaped page errors** (r12: 315 → **298**), paintDepth 0/0, canvas state balanced after (alpha 1, identity transform), 301 paints advanced, 28 rim strips detached first. Control: 0 fired, 0 errors, rim records rebuilt **42 → 75** |

## 7 · Findings closed, with file:line

| finding | what changed |
|---|---|
| **BLOCKER** — the lazy fill inside the paint (`:2928`/`:2960`/`:3084` on the r12 tree) | the fill is off the paint: ready test `:2901`, want marking `:2913`, scheduling `:2938`, slice `:2952`, call sites `:3176` (body) `:3215` (rim) `:3350` (blink). `fillsInPaint` **0** on three independent instruments |
| **MAJOR 2** — a third unguarded `s41DispLandRim` inside the blit | the site is **removed**: the blit marks the want (`:3237`) and the slice lands the strip inside its own try (`:2973`). Injection 587 → 0 escaped |
| **MAJOR 3** — three docblocks said the paint no longer prewarms | rewritten at `:1632` (levers note), `:1778` (`S41_DISP_PREWARM_KEYS`), `:7307` (`__s41DispWarm`); the prewarm is KEPT and the measurement that keeps it (21.0 vs HEAD 18.6 without it) is quoted at all three, consistent with the housekeeping's own note at `:6963` |
| **MAJOR 4** — H did not gate what two comments claimed | H restated on in-paint fills (`tools/s41/_probe-s44.mjs:365-382`), with the accounting stated: the kernel-cost ceiling excludes blit fills BY CONSTRUCTION and bounds the round-11 shape only. The two source sentences fixed at `js/xlplay.js:1641` and `:2570` — `rebuilt` is now described as a diagnostic gated at nothing, which is the truth |
| MINOR — `willReadFrequently` contradiction | `:2688` rewritten: the export is gone, the flag stays, **the gate's max-0 is flag-dependent** and the load-bearing number (24 on-screen keys at 0 px) is not |
| MINOR — `_probe-dispagree.mjs:245` dead census reads | `rimQueued`/`rimBakeMsMax` dropped, the duplicate `building:` key removed, the round-13 fill fields read instead |
| MINOR — the `vr12nomask` mutant | ships as `?dispnomask=on` (`js/xlplay.js:1322`, parsed `:1351`, read in exactly one place `:2905`) + `--control=nomask`; RED at 200 LSB |
| MINOR — stale citations | `:1584` now names the functions and records why (`:2641`/`:2686` were stale for three rounds); `:3226` cites the frozen `proof-r11/histogram-padform-firstruns.txt` instead of the moving glob |
| MINOR — `REVISIT-BOUND.md` | the literal `md5 <MD5>` is gone (real md5 written); every line reference **grepped**, not transcribed: `:5016` TOUCH_PER_CADENCE, `:5078` batch, `:5085` windows, `:5094` warming, `:7486` census — and the paragraph now says to grep the symbol rather than trust the number |
| MINOR — the max \|Δ\| ≥ 2 floor | **written down** in `tools/s45/_probe-dispagree.mjs` as `S38_MAX_DELTA_FLOOR = 2` with the two classes named, and made live: a key at max 1 is recorded in a new `lsbNotes` channel (none fired this round) and a key at ≥ 2 fails, on either cast, in any rep |
| MINOR — LIT_RETRIES on an evicted record | early-out at `js/xlplay.js:3113`: an evicted record releases `building` and returns instead of spending three retry timers that every `building === 0` wait sits on |
| MINOR — `s41DispWantFrame` "never of wall time" | the claim is **withdrawn** at `:1732`: on the async path the proved cell is whichever frame the last blit published before the decode resolved, which is a wall-clock input to the ORDER and to nothing else |

## 8 · WHAT I COULD NOT CLOSE — `_probe-s44` H purity is RED, and it is mine

`H purity` paints 24 states forward, reversed, then forward again and requires identical whole-canvas
hashes. On r13 it fails **reproducibly and identically across three runs** (same hashes every time);
on the r12 tree the same probe reads **24/24 identical**.

- `0 idle+0`: fwd `3388649584` vs rev = fwd2 `2343949156`, and the warm-up paint differs from both —
  **821 315 px at max |Δ| 100, bbox [108,0,1345,746]**, i.e. the whole canvas. This is not a sprite
  cell; something board-wide lands differently on the first pinned paint of the sequence.
- `0 move_out+10`: rev vs fwd **81 px at max |Δ| 1 in a 27×28 box** — one sprite cell, the read-back
  class, inside the ≤ 1 LSB law but not inside an exact hash.
- The other **22 of 24** states are identical in all three passes.

What I know: the live instrument disagrees with it — `proof-r13/vis13.mjs` finds ONE signature per key
on both casts over 6 reps and the s38 pin exact on both trees, so nothing in ordinary play wobbles. The
effect is confined to the pinned forward/reverse sequence, where the forward pass can draw a cell
through the kernel that a later pass draws from a record. The two are 0 px apart on the gate's own
1512+726-cell walk, so the ±1 case is the read-back class — but the 100-delta whole-canvas case is
**not explained**, and I did not spend the round's remaining budget guessing.

For round 14, the decision is Tim's or the verifier's, not mine: either (a) the purity criterion takes
the same `max |Δ| ≥ 2` floor that was just written into the agreement gate, which converts the
`move_out+10` case into a recorded note and leaves `idle+0` a genuine failure to be found, or (b) the
first pinned paint of a state must be made fill-complete (the agreement gate now does exactly that and
is GREEN with 0 skipped cells, so the recipe exists), or (c) the whole-canvas case is isolated first —
my first suspicion is a wall-time-budgeted progressive layer outside this file reacting to a
differently-timed first paint, and `?layers=off` plus a per-layer census on that one state would settle
it in one run.

Also not closed, and stated as failures rather than as "within noise":

1. **Item 4 as an absolute** (§2): +0.76 off-screen draws per paint over HEAD, 74 % of round 12's term
   removed. Architecturally bounded by cap 4 + the agreement law; the levers are Tim's two open pixel
   decisions.
2. **The quiet-machine run** (§3): chrome.exe 22–34 at 71 of 71 launches, ≤ 16.7 ms met by neither tree.
3. **Cell-111 at 6 reps, not 17** (§5).
4. **The s41 12-frame delta** still awaits Tim's ruling (unchanged since r10, to the pixel).
5. **`tools/s45/_evict-cancel-r10.mjs`** still dies on this tree by construction (boundary 6 → `-r12`);
   outside this brief's file list, so untouched. I did not re-run the r12 successor — it is unaffected
   by this diff in its anchors but that is an argument, not a run.

## 9 · Hygiene

Ports 5199 and 5231–5271 only, one server (or one HEAD/NEW pair) at a time, every server killed by its
own harness or by command-line match; **0 listeners on 5xxx at the end**; the one `serve.mjs 5199` I
started by hand was killed by PID after verifying its command line. No PID belonging to another project
was touched, and the 22–34 `chrome.exe` processes are the user's own browser (checked by command line,
left alone). Temp trees `%TEMP%/r13head` (`git archive 54c74e25`, LF-normalised — xlplay
`18650781923c1e7ad875167239c99625`, boardxl.js and boardxl.html byte-equal to the working tree),
`r13r12` (the r12 backup + this round's two probes), `r13phrim` (the phone-rim diagnostic) and
`r13rimthrow` (the injection) were junction-based onto `r13head` so **no junction ever pointed at the
real game tree**; all four are deleted, junctions unlinked FIRST with `rmdir`, and the game tree was
verified intact afterwards (`assets` 22 entries, `output/live-s41` 147). Tracked artefacts written by
my gate runs were restored with `git checkout --`: `output/xlplay/*` (play gate, plus its untracked
`control-*.txt` / `rope-dead-sample-*.png` deleted — and the tracked
`rope-dead-sample-FLAKE-s34.png` restored after my glob caught it), `output/perf-s45/*`
(cache-breakdown) and `output/live-s41/s44-probe/s44-probe.json`. `git status` now shows exactly
`M js/xlplay.js`, `M tools/s41/_probe-s44.mjs`, `?? tools/s45/_probe-dispagree.mjs` plus this round's
own untracked artefacts under `output/perf-s45-20260913/optimization/`. **`output/blink-s38` and
`output/lanterns-s38` were already modified when this round started** (verify-r12's runs) and my blink
run rewrote `blink-s38` again; I left both as found rather than reverting somebody else's state.
`git add -N` was used to put the two untracked files into `full-vs-head-r13.diff` and then `git reset`,
so the index is as it was found. Nothing committed.
