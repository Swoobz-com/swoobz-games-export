# S45 perf patch — builder round 9 (2026-09-14, opus tier, fourth attempt on the one-shot display-cache class)

Input `js/xlplay.js` md5 `08361acccca8fbdf52b8dd41af4fb515` (gate matched, run continued).
**Final `js/xlplay.js` md5 `7a121a8ef1437e04c408b7e9e49d510a`.** `js/boardxl.js`
`a22e946b82a50fdab16510217fd0b4f9` and `boardxl.html` `664c71f7c01baa3ae811117a88405097` — untouched,
still the round-4/6 bytes. Files edited this round: `js/xlplay.js` and
`optimization/REVISIT-BOUND.md`, nothing else. Nothing committed.

- `diff/task-only-r9.diff` (r8 → r9, 175 lines) sha256
  `af43d3f4f2be58e9838332150623e8c1382bed3a6e6cb56a872e1a850d4058c8`. `patch -R -p1` on a copy of the
  final file gives md5 **`08361acccca8fbdf52b8dd41af4fb515`** exactly — no undeclared change — and the
  reversed copy passes `node --check`.
- `diff/full-vs-head-r9.diff` (HEAD 01c3068a → working tree, 987 lines) sha256
  `513b7017b2294bc764944ba2a01e51a284d500a224c588b3742c4668e9512981`. **Generated FROM THE REPO ROOT**
  (`C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export`), so all four paths now
  carry the `swoobah-man/` prefix — that is verify-r8 finding 3 / MAJOR 2(e). Proven, not asserted:
  `git archive 01c3068a` into a temp tree, `git apply --check -p1` OK, then `git apply -p1` applied and
  reconstructed `js/xlplay.js`, `js/boardxl.js`, `boardxl.html` and created
  `swoobah-man/tools/s45/_evict-cancel-test.mjs` at the right path. The applied checkout is CRLF
  (`git archive` honours the repo's text attributes): stripping the 6513 CRs gives
  `7a121a8ef1437e04c408b7e9e49d510a`, i.e. byte-exact. The untracked 4th file was included with
  `git add -N` + `git reset` (index restored to `??`, verified); **nothing was committed**.
  As in r6/r7/r8 the diff deliberately excludes the working-tree instrument edits to
  `tools/s45/{histogram,cache-breakdown,_spike-hunt,_visual-diff}.mjs` and the pre-existing
  `_qa-lavabounce.mjs` change (27/27 lines, not part of this patch).
- 0 carriage-return bytes in `js/xlplay.js`, `js/boardxl.js`, `boardxl.html` and in both diffs;
  `node --check` clean on `js/xlplay.js` and `js/boardxl.js`.
- Trees: **NEW = the working tree itself.** The r8 control is the same tree with
  `optimization/_xlplay-r8-backup.js` swapped in for one run and restored immediately (md5 checked
  before and after, both times). No 4 GB tree copy was made this round.
- Dev-server hygiene: before the run, nothing of mine listening on 52xx/53xx and no `node.exe`
  command line pointed at `swoobah-man` (the machine's node processes were Adobe CC and two other
  projects' `spine-mcp`, left alone). **Nothing was killed at the start because nothing of mine was
  running.** Ports used: 5211-5224, all ≥ 5200, one server at a time, gates sequential, every harness
  kills its own server in a `finally`. One stray: a `serve.mjs 5222` I started by hand for the
  lavabounce gate survived a shell quoting error; it was identified by command line and killed
  (pid 40680), and the gate was re-run from `proof-r9/lavabounce9.sh`, which traps and kills its own
  pid. After the run: nothing listening on 52xx.
- Harness discipline (BRIEF-R9 rule): every reused verifier harness was **copied into
  `optimization/proof-r9/` and its output path repointed there before running** — `budgetstall9.mjs`,
  `ghostpath9.mjs`, `throw9.mjs`, `cache9.mjs`, `blink9.mjs`, `histogram9.mjs`, `s449.mjs`,
  `run-s449.mjs`. Nothing was written into `verify-r7/` or `verify-r8/`.

---

## MAJOR 1 — the one-shot build budget is no longer selection

### What changed, by line (`js/xlplay.js`)

| line | change |
|---|---|
| `:1535-1538` | four new counters: `s41DispDemandSync`, `s41DispDemandMsMax`, `s41DispDemandFailed`, and the `s41DispInDemandBuild` flag |
| `:1631-1633` | census exports `demandSync` / `demandFailed` / `demandMsMax` (the demanded-build class, kept apart from `syncBuilds`) |
| `:1902-1909` | **the demand path**: `s41Display` now calls `s41DispBuildDemanded(rec, d)` when the record it found has no image, before deciding what to return |
| `:1949-2001` | **the new function** `s41DispBuildDemanded` + its docblock: build a QUEUED one-shot on the paint that asks for it |
| `:2050` | `syncBuilds` accounting: every build under a blit or nested paint still trips it **except** the demanded build |
| `:1492-1503` | the lever-(b) note rewritten: the budget sizes PREWARM only; the demanded build is the one sanctioned exception to the `syncBuilds` rule |

### The shape of the fix

The budget at `:2003-2041` still reads `performance.now()` and still sizes prewarm work — which is
legitimate, because prewarm cannot change which record a paint gets. What was illegitimate is that the
same clock answered a DEMANDED lookup: when the deadline expired the queued record still held
`img: null`, `s41Display` returned null, and the blit took the direct path. `s41DispBuildDemanded`
removes wall time from that answer: the record is already queued, so it is going to be built; all the
clock ever decided was which frame saw it.

Three properties the fix keeps, deliberately:

1. **The 60-180 ms class stays shut.** The build runs only when `d.ready` is true — the decode armed
   when the record was queued, which is the drain's own gate (`:2015`). The banned first cut built
   from an UNDECODED 2x sheet and the decode ran inside `drawImage`. An unready record is still left
   alone and the frame still takes the direct blit: that is a property of the sheet's decode, not of
   elapsed time.
2. **Non-throwing, inside the paint's try/finally.** Guarded exactly as `touchResident` is: the queue
   pair is restored at its own index on a throw, the record keeps its `building` claim for a later
   drain, and the frame falls back to the direct blit. `demandFailed` counts both the throw case and
   the unproved-ink case.
3. **It cannot re-enter.** It refuses while `s41DispDraining` is true (the drain holds an index into
   `s41DispShotQueue`), and it only ever claims a pair that is actually on the queue.

### PASS CONDITION — met, with a control that fires

`node output/perf-s45-20260913/optimization/proof-r9/budgetstall9.mjs <tree> <tag> <port>` with
`PLAYMS=250` (the verifier's `verify-r8/primary/budgetstall.mjs`, copied verbatim, output repointed):

| tree | arm | `cam3750-f88` cyan `turn` | DIRECT-path draws over the 12 keys | keys differing stall-vs-lazy | disp signature identical warm-vs-stall |
|---|---|---|---|---|---|
| **r9 (this build)** | warm | `disp [38,35]` | 0/24 | — | — |
| **r9** | lazy | `disp [38,35]` | 0/24 | — | — |
| **r9** | **lazystall** | **`disp [38,35]`** | **0/24** | **0/12** | **true** |
| r8 control | warm | `disp [38,35]` | 1/24 | — | — |
| r8 control | lazy | `disp [38,35]` | 1/24 | — | — |
| **r8 control** | **lazystall** | **`disp null` — DIRECT** | **2/24** | **1/12** | **false** |

`shotBuildMsMax` read 1000.5 ms in the r9 stall arm and 1000.3 ms in the r8 stall arm, which is the
proof the growing clock was actually biting in both. Files: `proof-r9/budgetstall-new-r9.json`,
`proof-r9/budgetstall-ctl-r8.json`, logs beside them.

### The cost of the synchronous build, measured

| run | platform | `demandSync` | **`demandMsMax`** | `demandFailed` | `syncBuilds` | folder |
|---|---|---|---|---|---|---|
| 12 s round | **desktop 4x** | 1 | **1.6 ms** | 0 | 0 | `proof-r9/demandcost-r9-4x.json` |
| 20 s round | **desktop 4x** | 2 | **1.7 ms** | 0 | 0 | `proof-r9/demandcost-r9-4x-rep2.json` |
| 10 s round | desktop 1x | 1 and 2 | 0.5 / 0.6 ms | 0 | 0 | `proof-r9/cache/CACHE-BREAKDOWN.json` |
| warm + 12 captures | desktop 1x | 2 | 0.8 ms | 0 | 0 | `proof-r9/raster-r9.json` |
| 6 s round | desktop 1x | 2 | 0.5 ms | 0 | 0 | `proof-r9/shotsync-mustfail.json` |

**Max observed 1.7 ms**, under the brief's 2 ms bar, so it is not sliced. **But say it plainly:** the
demanded build is the SAME work as a prewarm build, and in those same 4x sessions the prewarm path's
`shotBuildMsMax` reached **2.8-2.9 ms**. So the demanded path's worst case is bounded by the
single-copy cost (~3 ms at 4x for a 3-cell sheet), not by the 1.7 ms I happened to observe. It cannot
be sliced without putting "which frame gets the record" back into a budget, which is the defect being
closed. If a future round wants that cost gone, the lever is the SIZE of a one-shot copy, not the
schedule.

### The must-fail control is still a must-fail

`proof-r9/shotsync-mustfail.mjs`, two loads on one tree, 6 s of play each:
`?shotsync=on` → **`syncBuilds` 99**; no query → **`syncBuilds` 0, `demandSync` 2**. The exemption is
scoped to the demand path only, and the dev control that proves the rule still fires.

### THE ONE THING THIS FIX CHANGES ON SCREEN — measured, not argued

Making a demanded lookup always return its record means a frame that used to take the DIRECT blit now
takes the CACHED one. Those two paths do not agree pixel for pixel (round 7 measured that disagreement
at 657 px, max |Δ| 93), so the patch's raster moves on the keys where that happens.

`proof-r9/rasterab.mjs` dumps the raw RGBA of all 12 keys in the WARM arm — the arm every pixel
instrument in this project uses — on the r9 tree and on the r8 bytes, and `rasterab-r8-vs-r9.json`
diffs them:

| key | px | max \|Δ\| | bbox | r8 | r9 |
|---|---|---|---|---|---|
| **cam0-f88** | **675** | **173** | [532,281,560,311] | cyan `turn` **disp null** (direct) | cyan `turn` **disp [38,35]** (cached) |
| the other 11 keys | **0** | 0 | — | identical | identical |

Cache bytes are unaffected: r8 control and r9 both report `built 181`, `totalMb 19.95` in that
scenario.

**Read it as what it is.** Under the instruments, `requestAnimationFrame` is disabled for the capture,
so on r8 a record queued during the capture could never be built and the direct blit persisted
artificially; in live play r8's own drain builds it a paint or two later and converges to exactly the
r9 raster. So r9 makes the frozen capture agree with the steady state instead of with a transient.
That is the intended consequence of the verifier's preferred fix (i). It is still a change against
HEAD on one key, it is the verifier's own "direct and cached do not agree" class, and their
alternative (ii) — make the two paths agree to ≤ 1 LSB and gate it — is NOT done and is out of scope
for this round. **Whoever signs the commit should know that verify-r8 item 1's observation "the
patched disp signature equals HEAD's on all 12 keys" is no longer true at `cam0-f88`: the signature
there is now `[38,35]` where HEAD and r8 had `null`.**

---

## MAJOR 2 — the five documentation defects

All five in `optimization/REVISIT-BOUND.md` and the `js/xlplay.js` docblock:

| defect | fix |
|---|---|
| **(a)** §1 called 1.83 s "measured DIRECTLY" while §2.1 labels it derived | §1 now says 1.83 s is DERIVED (`BUDGET / trafficRate`, the same arithmetic as §2.1) and that **the observation was 1.7 s**, on a pre-r2 light layer that no longer exists |
| **(b)** 2176 draws (§3.1) ÷ 4.02 draws/paint (§4) ≈ 541 touched paints vs §3.2's 420 | the three figures are now labelled **run A** (round-7 verifier, 60.24 Hz, 2176 draws / 420 touched paints = 5.18/paint), **run B** (round-8 verifier, 238 Hz, 2178 draws / 255 touched paints = **8.54**/paint, P50 cadence 34.2 ms, revisit medians 45.9–50.0 game / 46.7–49.7 wall, `windows` 3 in the end-of-run snapshot) and **run C** (the r6-vs-r7 counters, 498/123 = 4.05 and 486/121 = **4.02**). Each number now names its run in the sentence that uses it. Run B's figures re-derived by me from `verify-r7/primary/gaps-s38-4x.json` as it stands today (`frames` 255, `rows` 2178, `gapsOver64` game 206 / wall 242) — **that file holds the ROUND-8 run**, because round 8 reused round-7 harnesses with hardcoded output paths; the note now warns about this explicitly |
| **(c)** §3.2 hard-coded `windows = 3` while §3.1 says it adapts | §3.2 now states `windows = ceil(sheets/batch)` with `batch` adapting (`js/xlplay.js:4116-4117` → `:4124`), that 3 is the shipped-roster value at a 16 ms cadence and the WORST case of the adaptation, and that the section as written was **pessimistic as well as inconsistent** |
| **(d)** `js/xlplay.js` docblock stated "no wall-clock cliff at 64 ms exists" absolutely; four stale line refs | the docblock (now `:4056-4073`) says **no cliff was OBSERVED — within 15 s, on one desktop machine, at 4x — and that a longer horizon, other machines and THE PHONE are unmeasured**; it also now carries the verify-r8 ruling that coverage-is-not-residency is CLOSED AS NOT PROVEN. Every line ref re-read off this tree: `TOUCH_PER_CADENCE` `:4055`, the docblock `:4056-4073`, `TOUCH_REVISIT_MS` `:4074`, the batch/window arithmetic `:4116-4117` / `:4124`, the cursor `:4136`, and the source's own stale `(:4017)` → **`(:4088)`**, the real `touchWarmReset` |
| **(e)** `full-vs-head-r8.diff:681` missing the `swoobah-man/` prefix | regenerated from the repo root as `full-vs-head-r9.diff`; `git apply` proven, see the header |

§6's "coverage is not residency" residual is now written as CLOSED AS NOT PROVEN with the cost/benefit
asymmetry stated (cost proven at 20–133.2 ms for 4 of 12 first warm draws; benefit unreachable by any
harness run so far) and the sentence naming what would reopen it.

---

## Every closed item, re-measured on this build

| item | result | folder |
|---|---|---|
| **ghostpath, 24 loads, s41** | **1 distinct disp signature on all 12 keys.** Rasters: 8 keys 1/1; the four f88/f89 keys 2, from ONE outlier load (load 7 of 24) | `proof-r9/ghostpath-r9-s41.json`, `gp-r9-s41.log` |
| **ghostpath, 24 loads, s38** | **1 distinct disp signature on all 12 keys** (all `null` — s38 has no display cache, `built 0`). Rasters: 8 keys 1/1; the same four keys 2, from ONE outlier load (load 21 of 24) | `proof-r9/ghostpath-r9-s38.json`, `gp-r9-s38.log` |
| the outlier, ruled | the pre-existing ±1 LSB warden class, **357 / 326 / 326 / 339 px, max \|Δ\| 1, bbox [1000,306]–[1039,345]** — identical numbers on both casts, and **3 of the 4 outlier rasters are byte-identical to the round-8 verifier's own md5s of that class** (`36a9c684…`, `e592b244…`, `7c708ee2…`). The 4th, `cam0-f88`, cannot match by construction: that is the key this patch moved (see MAJOR 1). **It reproduces on s38, where no display cache exists at all** — which is a stronger control than round 8's reproduction | both logs above |
| **s38 byte pin, 24 fresh loads** | **24/24 `3162599807729f39773c3412faac84f4`**, 0 page errors | `proof-r9/s38pin-r9.json` |
| **paintDepth 0 on forced throws** | **7/7 sites, `paintDepthSeries [0,0,0]` on every one**, 0 page errors. Pixels: 0 px on `controlNoThrow`, `touchSave`, `touchRestore`, `touchDrawImage`, `controlNoThrow2`; 9480 px / max 253 / bbox [560,223,881,562] on both `visibleDraw` trials = the pre-existing MINOR (r8 9312, r7 9487, HEAD 9407) | `proof-r9/throw-r9.json` |
| **cache ≤ 60 MiB** | census before/after **19.39 / 19.48 MB**, budgeted peak **19.482 MB**, match true, **Table D PASS**, `syncBuilds 0` — *identical to the round-8 numbers*. Projection 3 × 19.482 = **58.446 MiB** | `proof-r9/cache/CACHE-BREAKDOWN.{json,md}` |
| `_probe-s44` | **GREEN**, H purity 24/24 identical whole-canvas hashes, builds during the probe one-shots only (148 → 159), `oneShotAsync 0`, page errors 0 | `proof-r9/s44.log`, `proof-r9/s44/` |
| `_qa-blink` | **5 ok · 0 failed** | `proof-r9/blink.log`, `proof-r9/blink/` |
| `_probe-ticks` | **1.00 callback per display frame for all 12 s**, both casts (display running 214–240 Hz) | `proof-r9/ticks-s38.log`, `ticks-s41.log` |
| `_evict-cancel-test` | **GREEN**, all four rows `lateDraws 0 / lateAssign false / lateRepaints 0`, **control caught** | `proof-r9/evict-cancel.log` |
| `_qa-lavabounce` | **5 assertions · 0 failed · GREEN** (LB3/LB4/LB5) | `proof-r9/lavabounce.log` |
| **histogram desktop-4x-s38, 1 cell** | **GATE PASS.** FRAME P95 **12.7 ms** (limit 16.7), mean 10.12, P99 20.7, max 54.3; **display 238.1 Hz**; ticks **1.00** per display frame all 12 s; 0 pauses, 0 restarts, no unattributed gap > 250 ms. **Spikes, in scope: 20 frames over 16.7 ms and 1 over 33.4 ms of 988** | `proof-r9/histogram/`, `histogram.log` |

`paintSeq` at the first ghostpath capture spread **55** over 24 loads on s41 and **64** on s38 — far
wider than round 8's spread of 4, because this machine was noisier — and the disp signature was still
1/1 on all 12 keys at every one of them. That is the round-8 lattice-invariance claim holding under a
much rougher sample.

---

## Residuals, stated plainly

1. **One key of twelve now draws from the cache where HEAD and r8 drew direct: `cam0-f88`, 675 px,
   max |Δ| 173.** This is the intended effect of the fix, it is measured, and it means the direct and
   cached paths still disagree. The verifier's alternative (ii) — state direct-vs-cached agreement to
   ≤ 1 LSB as a law and gate it — is NOT done. Until it is, every future move of a record from one
   path to the other will move pixels.
2. **The demanded build's worst case is ~3 ms at 4x, not the 1.7 ms observed.** Same work as a prewarm
   build, and the prewarm path measured 2.8-2.9 ms in the same sessions. Only 1 to 2 demanded builds
   happened per session in every run I made, so the total is small — but a single paint can pay ~3 ms.
3. **A record whose source has not decoded yet still returns null and still takes the direct blit.**
   That is not wall time (it is the sheet's own decode, and a harness can hold it still), and the first
   ask for a never-seen bucket still queues-and-returns-null by design (`:1909-1915`). So "a demanded
   lookup never returns null" is true only for a record that is QUEUED AND DECODED; it is not true for
   the frame that creates the record. Nobody has measured how often the second case shows up in play.
4. **`demandFailed` has never been non-zero in any run here**, so the throw path and the unproved-ink
   path of `s41DispBuildDemanded` are **untested by execution** — they are read-and-reasoned only.
   A fabricated-state harness that forces an unproved copy on the demand path would close that.
5. **The phone is untested for this change**, as for everything else in this patch: round 8 measured
   the phone display cache at 0 records / 0 MB, so the demand path should never run there — but that
   is an inference from round 8's census, not a phone measurement of round 9.
6. `_qa-lavabounce` needs a server it does not start. Round 8 hit this too. `proof-r9/lavabounce9.sh`
   now starts one on 5223 and traps its own pid; a first hand-run of the same gate leaked a server on
   5222 that I had to kill by pid. Retained as a failed attempt.
7. The round-8 verifier's MINOR 6 (a rep dying at startup with a 2-line log and no stderr capture) was
   **not addressed** — no rep died in my runs, so there was nothing to diagnose, and I did not add the
   stderr capture they asked for.
8. **I did NOT run the cell-111 NEW-vs-HEAD pixel loop** — it is not in the round-9 proof list, and it
   is expensive (it needs a served HEAD tree). Given residual 1, that is the FIRST thing the next
   verifier should re-run: if its capture population contains `cam0-f88` with the cyan `turn` record
   queued-but-unbuilt, its NEW-vs-HEAD comparison will now be **non-zero on that key by 675 px at
   max |Δ| 173**, and that will be this patch, not a flake. Whether it does contain that state is
   **unmeasured** — `vis7.mjs` warms and pins differently from `budgetstall.mjs`, and round 8's own
   ghostpath run reported the patched disp signature EQUAL to HEAD's on all 12 keys, which implies
   HEAD had `null` there too. The honest position: I measured r9-against-r8 in the budgetstall /
   rasterab capture and found exactly one key moved; I did not measure r9-against-HEAD in the cell-111
   capture, and a cell-111 criterion of "0 px, no floor" may no longer be the right criterion for that
   key.
