# S45 perf patch — builder round 8 (2026-09-14, opus tier, third attempt on the one-shot eviction class)

Input `js/xlplay.js` md5 `27c284fe46fa193085ea5be633762eab` (gate matched, run continued).
**Final `js/xlplay.js` md5 `08361acccca8fbdf52b8dd41af4fb515`.** `js/boardxl.js`
`a22e946b82a50fdab16510217fd0b4f9` and `boardxl.html` `664c71f7c01baa3ae811117a88405097` — untouched,
still the round-4/6 bytes. Files edited this round: `js/xlplay.js` and
`optimization/REVISIT-BOUND.md`, nothing else. Nothing committed.

- `diff/task-only-r8.diff` (r7 → r8, 197 lines) sha256
  `bca96a076c0ea57a18b98f7d087f378bb75265ec469196af5ce9156a4c8a107d`.
  `patch -R -p1` on a copy of the final file gives md5 **`27c284fe46fa193085ea5be633762eab`** exactly —
  no undeclared change — and the reversed copy passes `node --check`.
- `diff/full-vs-head-r8.diff` (HEAD 01c3068a → working tree, same 4-file shape as r6/r7:
  `boardxl.html`, `js/boardxl.js`, `js/xlplay.js`, the untracked `tools/s45/_evict-cancel-test.mjs`;
  860 lines) sha256 `38d68ca75614581e7833cf3daec40540d4e6d73a226eaa1734dee6758326c7b9`. As in r6/r7 it
  deliberately excludes the working-tree instrument edits to
  `tools/s45/{histogram,cache-breakdown,_spike-hunt,_visual-diff}.mjs`.
- 0 carriage-return bytes in all three files; `node --check` clean on `js/xlplay.js` and
  `js/boardxl.js`.
- Trees: **NEW = the working tree itself** (so nothing can drift between what I patched and what was
  served); HEAD = `optimization/trees-r7/head/swoobah-man` (`git archive 01c3068a`, xlplay
  `6af86769…`); the r7 must-fail control = `optimization/trees-r7/new/swoobah-man` (`27c284fe…`);
  cell-010 = `optimization/trees-r7/cell010/swoobah-man`.
- Dev-server hygiene: before the run, `netstat -ano | grep LISTENING` had nothing of mine on 52xx/53xx
  and no `node.exe` command line pointed at `swoobah-man` (the only node servers on the machine were
  two other projects' `spine-mcp`, left alone). Ports used: 5282, 5284, 5288, 5290, 5292/5293. Every
  harness kills its own server in a `finally`; after the run, 0 of my node processes and nothing
  listening on 52xx/53xx. One server at a time, gates sequential, all from the game dir.
- Mid-run discipline note: I edited two comments in `js/xlplay.js` after starting the first
  cell-111 chain. I killed that chain (3 reps), deleted its output, locked the source, and re-ran
  **every** browser proof against the single final md5. No number below comes from a mixed tree.

## Item 1 — BLOCKER: the wall-clock-gated one-shot eviction (verify-r7 finding 1)

### What the defect actually was, measured before touching anything

`ghostpath-head.json`/`ghostpath-new24.json` from round 7 say it in one row: at `cam3750-f88` ghost 0
paints its **`turn` one-shot from the width-38 display record**, while its `move` loop is painted at
36 at that trace frame (f88/f89) and at 38 at others (f59) — the ghosts walk squares of different
`cellPx`, so a figure's loop and its reactions sit in **different 1.07 buckets from frame to frame**.
The old protection set (`active[fig]`, `js/xlplay.js:1756` r7) could only be written by a LOOP record,
so the width the loop was not currently drawn at was unprotected, and the one-shot family there aged
out on `performance.now()` between two captures ~1 s apart — right at
`S41_DISP_DEMAND_RETAIN_MS = 1000`. Hence 3 loads in 36, and hence the 657 px / max |Δ| 93 residue.

### The fix, in two parts (both in `s41DispEvictStale`, `js/xlplay.js:1761-1826`)

1. **The protection set is keyed by the record's OWN `cellW`, one-shots included** (`:1796-1797`).
   Two per-bucket maxima replace the single per-figure `active`:
   `served[fig/rw]` = the last paint a real blit was handed a record of that (figure, width) — loop or
   one-shot, `d.img` required; `touched[fig/rw]` = the last paint any record of it was looked up or
   created. A bucket is skipped if it is the figure's live one-shot family
   (`s41DispShotBucket[fig] === rw`, `:1804`), if it served a blit inside the demand window
   (`:1805`), or if anything in it was touched inside the retain window (`:1806`). The per-record
   cutoff in the drop loop is **gone** (`:1819-1821`): a family now survives whole or goes whole, so
   there is no half-resident family and no per-record race either.
2. **The eviction clock is the PAINT ORDINAL, not the wall clock.** `s41DispPaintSeq` (`:1553`) ticks
   once per top-level paint — one line, in `draw()` at `paintDepth === 1` (`:5985`). Records carry
   `usedPaint` (`:1887` on every lookup, `:2006` at creation), the sweep gate is
   `s41DispEvictNextPaint` (`:1781-1783`), and the two windows are paint counts derived from the
   unchanged ms constants at a nominal 60 Hz (`:1535-1546`): `S41_DISP_EVICT_SWEEP_PAINTS` 15,
   `S41_DISP_RETAIN_PAINTS` 15, `S41_DISP_DEMAND_RETAIN_PAINTS` 60. The per-sheet hard cap's victim
   is now also chosen by `usedPaint` (`:2010-2012`), so **no drop decision in the file reads wall
   time at all**. `S41_DISP_RETAIN_MS` was NOT lengthened — the brief forbade it and it would have
   moved the rate, not the property.
   `used` survives as the instrument stamp only (`:1739-1742` says so): it is written at the two
   sites above and **read nowhere in `js/xlplay.js`** — its reader is
   `tools/s45/cache-breakdown.mjs`'s TOUCHED/BUILT tracker, which keeps working unchanged.
   The census exports the new clock (`:1610-1613`: `paintSeq`, `sweepPaints`, `retainPaints`,
   `demandRetainPaints`) so a verifier can read the retained population against it.

Grep evidence: `proof-r8/wallclock-grep-r8.txt` — `s41DispNow()` has exactly two call sites (the two
stamp writers), `.used` has exactly two occurrences (both writes), the eviction body reads only
`seq`/`usedPaint`, and `s41DispPaintSeq += 1` appears once.

### Proof — the verifier's own PASS instrument, my run

`ghostpath-r8/ghostpath.mjs` is the verifier's `verify-r7/primary/ghostpath.mjs` with three changes
only, all visible in a `diff`: the output folder, the default port (5290), and a `GP_CAST` env var
because the PASS condition is "both casts" and the original hard-codes `?cast=s41` (on s38 the two
s41-only waits and the s41 warm are skipped; s38 has no display cache, so the measure there is the
raster alone). After the first outlier below I added one more thing, and it is an addition not a
change: any load whose raster hashes differently from load 0 is now **diffed pixel by pixel** against
it, so a 1-LSB scatter cannot hide behind a changed md5 and a real draw-path change cannot hide
behind "1 distinct raster".

| run | tree | loads | distinct rasters | distinct disp signatures | census |
|---|---|---|---|---|---|
| `ghostpath-r8-s41` (pre-comment-fix file `3cc9e719`) | working tree | 24 | **1 on all 12 frame keys** | **1 on all 12** | built 181, evicted 0 |
| `ghostpath-final-s41` | working tree `08361acc` | 24 | 1 on 8 keys, **2 on 4 keys** (one load, #5) | **1 on all 12** | built 181, evicted 0, identical on every load |
| `ghostpath-mag-s41` | working tree `08361acc` | 24 | **1 on all 12** | **1 on all 12** | built 181, evicted 0 |
| `ghostpath-mag-s41-b` | working tree `08361acc` | 24 | **1 on all 12** | **1 on all 12** | built 181, evicted 0 |
| `ghostpath-mag-head` (control) | HEAD `6af86769` | 24 | **1 on all 12** | **1 on all 12** | built 181 |
| `ghostpath-r8-s38` | working tree | 24 | **1 on all 12** | n/a (no display cache: built 0) | — |

0 page errors in all 144 loads. **The patched tree's disp signature is identical to HEAD's on all
12 frame keys** — `[36,41]`, `[36,38]`, `[38,36]`, `[null,36]` — i.e. the paint takes exactly HEAD's
draw path, including HEAD's own DIRECT blit at `cam0-f88`, on every observation (288 of 288).
The blocker's shape is gone: the record that used to vanish (`turn` at 38, `cam3750-f88`) is present
on **96 of 96** loads of the patched tree.

The one outlier, stated plainly: load 5 of `ghostpath-final-s41` differs on `cam0/cam3750-f88/f89`
with the display-cache state **byte-identical** (built 181, builtEver 181, evicted 0, same clip, same
frame, same `sq`, same disp widths). That run predates the magnitude instrument, so **I cannot quote
its max |Δ|** — that is the honest gap. What it is not: the disp path, which is what this round
changed, and which the instrument recorded as identical on that load. What it very probably is: the
pre-existing ±1 LSB resample scatter of verify-r7 finding 5, because the cell-111 loop below
reproduces exactly that class at exactly those frames, at max |Δ| 1, on an identical pair — and 48
instrumented loads of the same tree plus 24 of HEAD produced no difference at all.

### Proof — the cell-111 instrument, 17 reps per loop, `proof-r8/`

`vis7.mjs`/`run-loop.sh` as the verifier wrote them (only the output folder and the port pair, 5292/5293,
changed), driven by `chain-r8.sh`; every artifact of these loops is in `visual-r8-fresh17/` (the harness copies are in both folders). A rep is four fresh Chrome launches (two builds × two casts)
replaying the 90-frame live trace frame-exact = 6 frames × 2 camera clocks × 2 casts = 24 whole-canvas
comparisons, plus the s38 cam-0 pinned dump on both builds against the law.

| loop | what | reps | comparisons | non-zero | worst max \|Δ\| | s38 cam0 pin | page errors |
|---|---|---|---|---|---|---|---|
| **C `nvh`** cell 111, HEAD vs r8 | the criterion | 17 | **408** | **0** | **0** | 34/34 | 0 |
| **A `idNEW`** identical pair, r8 both ports | the instrument's floor | 17 | 408 | 8 | **1** | 34/34 | 0 |
| **E `onoff`** r8 vs r8 `?touch=off` | the touch writes nothing | 17 | 408 | **0** | **0** | 34/34 | 0 |
| **F `cell010`** HEAD vs head+working boardxl.js | regression | 1 | **24** | **0** | **0** | 2/2 | 0 |

- **Cell 111 NEW vs HEAD is 0 px on all 408 comparisons, with NO floor applied** — the `max |Δ| ≥ 2`
  amendment the verifier offered was not needed on this tree.
- The 8 non-zero frames in the identical-pair loop are all the **pre-existing s38 warden ±1 LSB
  class**: 2 of 17 reps, 326–357 px, **max |Δ| 1**, bbox [1000,307,1037,345] — the same rate, shape,
  bbox and magnitude the verifier measured with HEAD byte-identical on both ports (verify-r7 finding
  5). They are on the **s38 cast**, where none of this round's code runs (`s41DispEvictStale` is
  behind `if (s41())` at `:5978`). The 657 px / max 93 cyan-ghost shape appears **0 times in 408
  comparisons** of an identical pair of my tree.
- `onoff-17` died before its first capture with no diagnostic (2 lines of log, `REP 17 EXITED
  NONZERO`) and was re-run as `onoff17-1`; 17 good reps either way. Cause not diagnosed — it never
  reached a comparison, and 16+1 reps are all 0 px.

### Proof — the machinery still evicts (the positive control the new clock needs)

The paint clock means the r6/r7 fabricated-age harnesses can no longer provoke ageing (their lever IS
the wall clock), so the honest control is real play: `proof-r8/cache/CACHE-BREAKDOWN.json` desktop,
one 10 s round, `paintSeq` 74 → 675: **`evictedRecords` 0 → 88, `builtEver` 159 → 247, `built`
steady at 159.** The memory lever works; it now tracks work done, not seconds elapsed.

## Item 2 — MAJOR: the `d.img` gate at the reader (`js/xlplay.js:1796`)

`if (d.demanded && d.img && …)` — a record marked demanded while still unbuilt can now neither
protect nor condemn a family. Proof, `proof-r8/demand-r8.log` vs `demand-r7ctl.log` (the round-6
fabricated-state harness, all three scenarios, same port, same path):

| tree | scenario | one-shots at W1 before → after | evicted after | figure's one-shot records |
|---|---|---|---|---|
| **r8** | baseline / undemanded / **demandedNull** | 11 → 11 (all three) | **0** | 77 → 77 |
| r7 control | baseline / undemanded / demandedNull | 11 → 11 | **132** | **77 → 11** |

The must-fail control fires hard on my own run (the r7 tree destroys 66 of the figure's one-shot
records in the same fabricated state), 0 page errors on both. Caveat I will not paper over: part of
why r8 evicts 0 here is that this harness ages the WALL clock, which r8 no longer reads — the
assertion that carries is the painted bucket's family surviving intact, and the positive eviction
control is the 88 records above.

## Item 3 — MAJOR: `optimization/REVISIT-BOUND.md` rewritten to the measured numbers

Rewritten in full (`optimization/REVISIT-BOUND.md`, 0 CR bytes). Both corrected numbers were
re-derived by me from the verifier's raw JSON before being written down:

- **§2 — the 9.5 s horizon is now labelled DERIVED**, with its denominator's omissions stated, and
  §2.2 carries the direct measurement from `verify-r7/primary/lru-new.json`: at 4× with `?touch=off`,
  the touched sheet and a never-touched control both read **0–0.2 ms at t = 2/5/8/10/12/15 s** — no
  eviction reachable inside 15 s, so the horizon is > 15 s here and the constant is > 200×
  conservative (not 148×). The note also says what that measurement does NOT prove: the control was
  no worse than the touched sheet, so this run shows no benefit from the residency either.
- **§3.2 — the false cadence sentence is withdrawn.** From `gaps-s38-4x.json`, n = 419 intervals:
  wall P50 **16.7**, P95 **33.6**, max **83.2** ms, **113 of 419 (27 %) above the 21.3 ms the bound
  needs** → the bound holds to about **P73**, not through P95, and at P95 the revisit is 100.8 ms.
  (Game clock, same run: P50 17.2, P95 35.8, max 81.0, 126 of 419.) What survives is the attribution:
  22 of 22 over-64 game gaps carry a paint interval above 21.3 ms inside them, 0 schedule-attributed.
- **The constant stays 64 ms and is labelled a BATCH-SIZING TARGET in the source**, `js/xlplay.js:3982-3990`,
  a docblock above the declaration at `:3991` that states there is no wall-clock cliff at 64 ms, cites
  `lru-new.json`, and points at this note.
- My own re-measurement on the final tree (`proof-r8/gaps-s38-4x-r8.log`) agrees with §3.1: 12 of 12
  sheets at **50.0 ms game / ~50.0 ms wall medians**, 2160 draws, 6 game and 14 wall gaps over 64
  (the verifier's run on r7: 22 and 31), `warmCovered 12, warmSweeps 1, windows 3`, 0 page errors.

## Item 4 — MINOR: the `:3944` comment (now `js/xlplay.js:3996-4000`)

"No wall time, no arrival order" → "No wall time, no arrival **ORDER**; membership at a pinned clock
still follows image arrival — `touchSheet`'s `touchWarmReset` (`:4017`) clears the covered set and
sends the cursor back to index 0 on every image replacement, so WHICH sheets are in the covered set,
and where the sweep starts, are arrival-driven. Harmless (warm-up writes no pixel) but it is
membership, not order (verify-r7 finding 6)." The cross-reference is the post-patch line number.

## Everything that had to stay closed, re-measured on the final file

| item | harness (in `proof-r8/`) | result |
|---|---|---|
| 3 · demanded-before-null, real lookup | `demandreal-r8.log` | demanded `{36}` after the miss AND after the second paint, **demandedUnbuilt 0**, one-shots at W1 11 → 11, builtEver 280 → 280, 0 page errors |
| 4 · warm drain, pinned clock | `warmpin-r8.log` / `warmpin.json` | warmRemaining 9 → 6 → 3 → 0 over 4 paints in ONE pinned slot, **12 of 12 distinct labels**, paints 5–6 draw nothing, 0 page errors |
| 4 · the 2-sweep give-up | `warmgiveup-r8.json` | victim `player hot hit U` refused twice, **2 sweeps = 8 paints, covered 11 of 12**, then warmRemaining forced to 0 and the drain stops |
| 5 · revisit gaps desktop-4× | `gaps-s38-4x-r8.log` | see item 3 above — medians 50.0/50.0 on all 12 |
| 6 · forced throws | `throw-r8.json` | **paintDepth 0/0/0 on all seven trials**; `ctx.save`, `ctx.restore` and the touch `drawImage` throws each leave **0 px** and the after-control is **0 px** (the context recovers); `touchDrawsOnThrowPaint` 3–4 so no trial is vacuous; the only residue is the **pre-existing** visible-actor throw, 9434 px max 253 bbox [569,223,879,562] (r7: 9487, HEAD: 9407, same bbox class) |
| 7 · touch on vs off | `touchoff-check-r8.log` + loop E | control bites: `?touch=off` → off true, **0 draws, 0 paints**; on → **491 draws / 125 touched paints**. Pixels: 408 comparisons, 0 px |
| 8 · cache + Table D | `cache-final-r8.log`, `cache/CACHE-BREAKDOWN.json` | census 19.61 → **19.62 MB**, budgeted peak **19.623**, match true, **Table D PASS** (every square `match:true`, err ≤ 4.88 % — inside the 6.54 % bucket shrink), **building 0 / oneShotQueued 0 / syncBuilds 0 / oneShotAsync 0 / queued 0**. Six-figure projection **3 × 19.623 = 58.869 MiB ≤ 60** (r7: 58.485; the extra retention costs **+0.128 MB** for two figures, violet 75 → 85 records, cyan 74 → 74) |
| 9 · `_probe-s44` | `s44-r8b.log` | **GREEN**, "H purity: 24 states forward / reversed / forward — identical whole-canvas hashes 24/24", pageerrors 0, builds during the probe one-shots only (148 → 159), `oneShotAsync 0`. Its informational "warm-up vs first measured pass: 2 of 24 differ, 821779 px / maxDelta 100 / bbox [108,0,1345,746]" is **byte-identical to round 7's** — pre-existing, not an assertion |
| 9 · `_qa-blink` | `blink-r8.log` | **5 ok · 0 failed** |
| 9 · `_probe-ticks` | `ticks-s38-r8.log`, `ticks-s41-r8.log` | **1.00 tick per display frame for all 12 s on both casts** |
| 9 · `_evict-cancel-test` | `evict-cancel-r8.log` | **GREEN**; all four rows `lateDraws 0, lateAssign false, lateRepaints 0, building 0, built 0, evictedRecords 1`, and the control caught (`lateDraws 1` / `lateRepaints 1`) |
| perf | `histogram-r8.log` | desktop-4×-s38, 599 frames: FRAME P95 **17.1**, P99 17.2, max 17.6, `>33.4 ms` 0, cb/vsync 1, 60.24 Hz, verdict **PASS\*** — the same numbers as the verifier's r7 run (17.1/17.2/17.6), so the paint clock costs nothing measurable |

## Residuals, honestly

1. **One unquantified outlier.** Load 5 of 24 in `ghostpath-final-s41` differs on 4 frame keys with
   the display-cache state byte-identical; I have no max |Δ| for it because that run predates my
   magnitude instrument. 48 instrumented loads of the same tree, 24 of HEAD and 408 identical-pair
   comparisons all say the only load-to-load variation left is the pre-existing ±1 LSB warden class,
   but that inference is mine, not a measurement of that load. A verifier should re-run
   `ghostpath-r8/ghostpath.mjs . 24 <tag>` a few times; every difference now reports px/max/bbox.
2. **The one-shot build BUDGET still reads `performance.now()`** (`js/xlplay.js:1935-1967`, the S44
   budgeted slice, unchanged since r6). It decides how much build work a paint may do, not which
   record is drawn, and it can only make a record land LATER, never remove one — measured `built 181`
   on 96 of 96 loads with 1 distinct raster. Named here because it is the only wall-clock read left
   anywhere near this path.
3. **Ageing is now in paints, so a slow page holds records longer in wall time.** At 60 Hz the windows
   are the old 250 ms / 1 s; at 30 fps they are 500 ms / 2 s. The cache measurement bounds the
   consequence (19.623 MB, projection 58.869 MiB), but it was measured at ~60 Hz on this machine only;
   the phone was not measured this round.
4. **Paint ordinality is not perfectly load-invariant.** `exportSprite`'s onload repaints, so a load
   that decodes faster can reach a given trace frame at a slightly different `paintSeq`. That is why
   the windows matter: the observed drift over the ghostpath capture sequence is a handful of paints
   against a 60-paint demand window, and the protection set (live family + served bucket) does not
   expire inside it. A pathologically slow load could still age a family out mid-sequence.
5. **Pre-existing, not this patch** (both unchanged in magnitude): the visible-actor throw residue
   (9434 px, max 253) and the ±1 LSB s38 warden resample scatter (2 of 17 identical-pair reps,
   max |Δ| 1). Each deserves its own ticket against HEAD.
6. **`onoff-17` crashed before its first capture** and was re-run; no diagnosis, no output to inspect.
   If it recurs it is in the harness's server/Chrome startup, not in a comparison.
7. Item 12 of verify-r7 (does the residency remove a first-draw cost in play?) is untouched by this
   round and still open; it needs a harness that forces a rope drop and a player hit inside the window.
