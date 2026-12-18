# S45 perf patch — PRIMARY verification, round 9 (2026-09-14)

VERIFY `js/xlplay.js` (uncommitted working tree, md5 `7a121a8ef1437e04c408b7e9e49d510a`, printed at start
AND at end, unchanged) vs `verify-r9/BRIEF-R9.md` + the coordinator's items 11–15 — round 9.

**VERDICT: FAIL — 1 blocker, 3 majors.**

**Round 9 closes verify-r8 MAJOR 1, and it closes it properly — and in closing it, it breaks the s41
pixel law against HEAD on one frame.** The budget no longer selects: on my own run the r8 control falls
to the direct blit under a growing clock and r9 does not. But the fix buys that by building the record
one paint EARLIER than HEAD does, and at `s41-cam0-f88` HEAD has not built it yet. The resulting raster
moves by **675 px at max |Δ| 173**, deterministically, in every instrument I own.

`js/boardxl.js` `a22e946b82a50fdab16510217fd0b4f9` and `boardxl.html` `664c71f7c01baa3ae811117a88405097`
are unchanged. Screen canvas 1568 × 746 = 1169728 px; every pixel count is out of that. Every number
below is from a command I ran (`primary/commands.json`). No builder figure was used as an input.

---

## ITEM 1 — THE RULING, WITH THE THREE PAIRWISE NUMBERS

`primary/rasterab9v.mjs` dumped the raw RGBA of all 12 keys on three trees in the identical warm,
state-pinned, clock-pinned, rAF-off capture; `primary/binab.mjs` diffed them pixel by pixel.

| pair | `cam0-f88` | the other 11 keys |
|---|---|---|
| **HEAD vs r8** | **0 px** | 0 px |
| **HEAD vs r9** | **675 px · max \|Δ\| 173 · bbox [532,281,560,311] (29×31)** | 0 px |
| **r8 vs r9** | **675 px · max \|Δ\| 173 · bbox [532,281,560,311] (29×31)** | 0 px |

**HEAD matches r8, byte for byte, on all twelve keys. r9 is the odd one out.**

The disp signature says why, and it is not ambiguous:

| tree | `cam0-f88` cyan `turn` | `cam3750-f88` cyan `turn` |
|---|---|---|
| HEAD | `disp null` — **DIRECT blit** | `disp [38,35,false]` — cached |
| r8 | `disp null` — **DIRECT blit** | `disp [38,35,false]` — cached |
| **r9** | **`disp [38,35,false]` — CACHED** | `disp [38,35,false]` — cached |

**HEAD draws that frame DIRECT. r9 draws it CACHED. 675 px at max |Δ| 173 in a 29×31 box is not a
resample lever** — the accepted lever on this project is the ±1 LSB warden class (verify-r8 finding 5,
reproduced by me below at max |Δ| **1**). So round 9 breaks the s41 pixel law at that frame. **FAIL, and
the frame is `s41-cam0-f88`** (trace frame 88, camera clock 0, cyan ghost `turn` at reference width 38).

### It is not a flake, and it is not instrument-specific

| instrument | reps | comparisons | non-zero | what |
|---|---|---|---|---|
| `vis9.mjs` cell 111, **WARM** arm | 17 | 408 | **17** | every one `s41-cam0-f88`, 675 px, max \|Δ\| 173, bbox [532,281,560,311] |
| `vis9.mjs` cell 111, **LAZY** arm (`VIS_NOWARM=1`) | 3 | 72 | **3** | identical numbers |
| `rasterab9v.mjs` raw dumps | 1 | 12 | 1 | identical numbers |
| **cell 010** (boardxl.js alone vs HEAD) | 1 | 24 | **0** | commit 2 still clean |

504 comparisons, 484 at 0 px, **20 at the same frame with the same 675 / 173 / bbox**, 0 elsewhere,
**0 page errors in 21 reps**, **0 stderr lines** (the capture verify-r8 MINOR 6 asked for), and the s38
cam0 byte pin **42 of 42** = `3162599807729f39773c3412faac84f4`. Classified in `primary/frame-census.json`.

### The fix, ruled (brief item 10)

**(ii) — gate direct-vs-cached agreement to ≤ 1 LSB. NOT a re-recorded s41 reference.** Three reasons,
all measured this round, not argued:

1. The disagreement is the defect. HEAD itself draws the SAME record (cyan `turn`, width 38) DIRECT at
   `cam0-f88` and CACHED at `cam3750-f88` in ONE capture. So on the shipped tree today the raster
   already depends on cache state, and r9 only moved where the boundary falls. Re-recording the
   reference blesses a raster that is still a function of which path won that paint.
2. `primary/dready.mjs` proves the boundary is not stable even at a pinned clock and a fixed paint
   ordinal: delaying ONE sheet's decode by 4000 ms flips `cam0-f88` between exactly those two rasters —
   **on r9 AND on HEAD**. A re-recorded reference would be a reference to one decode schedule.
3. The two paths disagree by **173 of 255** over 675 of the ~900 px of the sprite. That is not
   resampling noise on either side; one of them is wrong, and nothing in the tree says which.

Until (ii) exists as a law with a gate, every future change that moves a record between the two paths
moves pixels, and the cell-111 criterion cannot tell a patch from a regression.

---

## Per item

| # | item | verdict | one line |
|---|---|---|---|
| 1 | cell 111 NEW vs HEAD ≥17 reps + the cam0-f88 three-way ruling | **FAIL** | 17 warm + 3 lazy reps, 480 comparisons, **20 non-zero, all `s41-cam0-f88` at 675 px / max \|Δ\| 173**; HEAD == r8 at 0 px on all 12 keys; s38 pin 42/42; 0 page errors |
| 2 | ghostpath ≥24 loads s41 + s38 | **PASS** | 24 + 24 loads: **1 disp signature on all 12 keys on both casts**; s41 raster variance = ONE outlier load (23 of 24) on the four f88/f89 keys at **357/326/326/339 px, max \|Δ\| 1**, bbox [1000,306]–[1039,345] = the pre-existing ±1 warden class; **s38 1/1 on all 12 keys, no outlier at all**; paintSeq spread 14 (s41) / 50 (s38); 0 page errors |
| 3 | budgetstall PLAYMS=250 + the LAZY arm | **PASS** | **r9: 0/24 direct-path draws in all three arms, 0/12 keys differ stall-vs-lazy, disp identical warm-vs-stall TRUE. r8 control: 1/24, 1/24, 2/24, 1/12 differs, identical FALSE.** `shotBuildMsMax` 1000.4 in both stall arms = the clock really bit. The lazy cell-111 arm found the same one defect as the warm arm and no other |
| 4 | the unexecuted demandFailed / unproved-ink paths; cost at 4x | **PASS on the paths / FAIL on the cost claim** | Both executed for the first time (`primary/demandforce.mjs`): **throw** → `demandFailed` 0→2, console.error fired, **0 page errors escaped**, `paintDepth` [0,0,0], record restored, NEXT paint recovered to cached. **unproved ink** → `demandFailed` 0→2→4→6→8 with `d.attempt` 0→2→4→6→8, the frame stays DIRECT every time, recovery on the first unforced paint. Cost at desktop-4x over 20 s: **`demandMsMax` 2.5 ms**, not the 1.7 ms BUILD-LOG-R9 calls "under the brief's 2 ms bar" — MAJOR 2 |
| 5 / 11 | no wall time in the image-or-null answer; rule on `d.ready` | **PASS (no wall clock) / the load-timing dependence is REAL but PRE-EXISTING** | The demand path reads `performance.now()` only at `:1980`/`:1990`, and only into `demandMsMax` — no decision. But `d.ready` IS load-timing: at a pinned clock and an identical paint ordinal, a 4000 ms decode delay flips the captured raster between the two md5s. **It flips identically at HEAD**, so this is not r9's defect; what r9 changes is that r9 converges on paint 1 where HEAD converges on paint 2 |
| 6 | closed laws | **PASS** | cell 010 **24/24 at 0 px**; touch on/off control bites (512 draws vs **0**); warm **12/12 distinct** labels in 12 draws over 6 paints; give-up **refused 2 / sweeps 2 / covered 11**; cache before/after **19.39 / 19.48 MB**, budgeted peak **19.482**, match true, **Table D PASS**, `syncBuilds`/`oneShotQueued`/`building` **0**, projection 3 × 19.482 = **58.446 MiB ≤ 60**; `?shotsync=on` → **`syncBuilds` 99**, clean arm **0** with `demandSync` 2 |
| 7 | gates, sequential | **PASS except the histogram, which is MARGINAL and NOT reproducible** | `_probe-s44` **GREEN**, H purity **24/24**, builds 148→159 one-shots only, `oneShotAsync` 0 · `_qa-blink` **5 ok 0 failed** · `_probe-ticks` **1.00 per display frame for all 12 s on both casts** (215–240 Hz) · `_evict-cancel-test` **GREEN, control caught** · `_qa-lavabounce` **5 assertions 0 failed GREEN**. Histogram desktop-4x-s38 at 238.1 Hz: rep 1 **FAIL** (P95 **16.7**, 56 frames > 16.7, 2 > 33.4, max 37.5), rep 2 **PASS** (P95 **16.6**, 41 > 16.7, 0 > 33.4, max 29.1). Same bytes, opposite verdicts |
| 8 | REVISIT-BOUND (a)–(e), the docblock, line refs | **PASS on (a)–(e) / FAIL on a new relapse** | (a) §1 now says 1.83 s is DERIVED and the observation was 1.7 s ✓ · (b) run A/B/C labelled, and **run B re-derived by me from the raw JSON: frames 255, rows 2178 = 8.54/paint, gapsOver64 game 206 / wall 242, medians 45.9–50.0 game / 46.7–49.7 wall, `windows` 3, `batch` 4** — every figure as written ✓ · (c) `windows = ceil(sheets/batch)` matches `:4116-4117`/`:4124` ✓ · (d) the docblock at `:4056-4073` now hedges to one machine / 15 s / 4x and closes coverage-is-not-residency ✓, and **every line ref re-read off this tree is correct** (`:4055`, `:4074`, `:4088`, `:4116-4117`, `:4124`, `:4136`) ✓ · (e) all four diff paths carry `swoobah-man/` and `git apply` is proven ✓. **But §5 relapses into "the only directly measured cliff (1.83 s)" — defect (a) again** |
| 9 | CRLF, node --check, reverse-apply, scope | **PASS** | 0 CR bytes in `js/xlplay.js`, `js/boardxl.js`, `boardxl.html` and both diffs; both files parse; sha256 of both diffs matches the brief exactly; `patch -R -p1 task-only-r9.diff` gives **`08361acccca8fbdf52b8dd41af4fb515`** exactly and the reversed copy parses; the task-only diff touches **`js/xlplay.js` only**, 9 hunks |
| 10 | commit boundaries | **N/A — FAIL** | Nothing is READY. See "Commit boundaries" |
| 12 | the unproved-ink retry | **MINOR** | It converges, but expensively: **2 attempts and 2 full copies per demanding paint**, and the frame takes the DIRECT blit every one of them. `LIT_RETRIES` is **60** (`:3987`), so at 2/paint a record can go direct for ~30 consecutive demanding paints before it is drawn unproved. Measured: attempts 0→2→4→6→8 over 5 paints, `demandFailed` 0→8, raster md5 unchanged (direct) throughout |
| 13 | cost bound | **MAJOR 2 + one MINOR, one NOT CONSTRUCTED** | `demandMsMax` **2.5 ms** at desktop-4x, above the 2 ms bar. There is **no cap, no slice and no late-paint bail-out** in the diff: the per-paint worst case is (one-shot lookups that hit a queued+ready record) × one full copy — up to 4 on the shipped board (2 ghosts × `s41Blit` + `s41BlinkOverlay`), i.e. ~10 ms at the builder's own ~3 ms single-copy figure. **I did NOT construct a ≥3-demand paint**: in the trace state the harnesses drive, only one one-shot is demanded per paint (the other ghost is in a LOOP clip, never on the shot queue) |
| 14 | the syncBuilds exemption | **MINOR ×2 + MAJOR 3** | The flag is a boolean and its `finally` always clears it, so a nested demanded build gives a false POSITIVE, never a hidden pass — confirmed at `:1981`/`:1989`. But `(inBlit \|\| paintDepth > 1) && !inDemandBuild` also exempts a demanded build inside a RE-ENTRANT paint; the narrow form is `(paintDepth > 1) \|\| (inBlit && !inDemandBuild)`. And **no gate anywhere reads `demandSync`, `demandFailed` or `demandMsMax`** |
| 15 | direct-vs-cached on one record | **measured — see ITEM 1** | HEAD's `cam0-f88` and r9's `cam0-f88` differ ONLY in that one record's path (the other 11 keys and the other three drawn slots are byte-identical), so the 675 px / max \|Δ\| 173 IS the direct-vs-cached disagreement for cyan `turn` at width 38 — 675 of ~900 sprite px, at up to 68 % of full range |

---

## MAJOR 1 — the direct blit and the cached blit disagree by 173 LSB, and nothing gates it

`js/xlplay.js:1905` → `:1907` → `:2297` (cached) vs `:2310`ff (direct). Round 7 measured this class at
657 px / max 93; I measure it at **675 px / max |Δ| 173** on `cyan turn 38x35`. It is the root cause of
the blocker: as long as the two paths disagree, WHICH paint builds a record is a visible decision, and
r9 changed which paint builds it. The builder names alternative (ii) and says it is out of scope. It is
the only fix that makes this class of finding stop recurring.

## MAJOR 2 — the measured cost is above the bar the build log says it is under

`BUILD-LOG-R9.md` "The cost of the synchronous build, measured": *"Max observed 1.7 ms, under the
brief's 2 ms bar, so it is not sliced."* On my desktop-4x 20 s round (`primary/demandcost9.mjs`,
per-rAF-frame, lazy, drift free) `demandMsMax` reached **2.5 ms** — and `shotBuildMsMax` reached the
same 2.5 ms, which is the builder's own point that the demanded build is the same work as a prewarm
build. Both demanding frames in that run were over 16.7 ms (worst **24.4 ms**), though that run's P95
was already 22.3 ms at 4x, so the 2.5 ms is an addition to an over-budget frame, not the cause of it.
The sentence "under the bar, so it is not sliced" does not survive a second machine.

## MAJOR 3 — the sanctioned exception to the syncBuilds must-fail is ungated

`js/xlplay.js:2050` carves `!s41DispInDemandBuild` out of the one instrumented rule this subsystem has,
and `demandSync` / `demandFailed` / `demandMsMax` (`:1631-1633`) are read by **no gate in the tree**.
`?shotsync=on` still bites (99 vs 0, measured), but it cannot see the demand path at all — by
construction, since the exemption is exactly what it does not exercise. A regression that leaves
`s41DispInDemandBuild` set, or that routes an ordinary build through the demand flag, disables
`syncBuilds` silently and every green gate stays green.

---

## Findings, ranked

1. **BLOCKER — `js/xlplay.js:1902-1907` (the demand call) + `:1973-1997` (`s41DispBuildDemanded`).**
   The patched tree draws `s41-cam0-f88` from the display cache where HEAD and r8 draw it DIRECT:
   **675 px, max |Δ| 173, bbox [532,281,560,311]**, cyan `turn` `disp null` → `disp [38,35,false]`.
   HEAD == r8 at **0 px** on all 12 keys, so HEAD's raster is the direct one and r9 is the deviation.
   Deterministic: 20 of 20 reps across three instruments and both the warm and the lazy arm.
   **Fix: (ii) — state direct-vs-cached agreement to ≤ 1 LSB as a law and gate it.** Do NOT re-record
   the s41 reference: HEAD itself draws that record both ways in one capture, and a 4 s decode delay
   flips it on HEAD too.
2. **MAJOR — `js/xlplay.js:2297` vs `:2310`.** Direct and cached disagree by **173 of 255** over 675 of
   ~900 sprite px on one record. Ungated, and not stated as a law. This is finding 1's cause.
3. **MAJOR — `optimization/BUILD-LOG-R9.md` "The cost of the synchronous build, measured".**
   `demandMsMax` **2.5 ms** at desktop-4x on my run, not 1.7 ms; the "under the 2 ms bar" conclusion is
   not reproducible. Fix: restate the cost as bounded by the single-copy cost (~3 ms at 4x, the
   builder's own number) and drop the bar claim, or add the slice.
4. **MAJOR — `js/xlplay.js:2050` + `:1631-1633`.** No gate reads `demandSync`/`demandFailed`/`demandMsMax`.
   Fix: assert `demandFailed == 0` and a `demandMsMax` ceiling in `cache-breakdown.mjs`'s Table D, and
   add a must-fail that forces a build with `s41DispInDemandBuild` left set.
5. **MINOR — `js/xlplay.js:1938-1939` and the docblock at `:1960-1966`.** `rec.img.decode().then(arm, arm)`
   arms `d.ready` on **rejection as well as fulfilment**, so "builds only a record whose own decode has
   already resolved … so it can never be the 60-180 ms decode-inside-drawImage class" is not guaranteed
   by the gate it names. Constructed: `primary/decodereject.mjs` forces 4 decode rejections for
   `cyan turn`; **the record is built anyway** — on r9 inside the demanding paint (`demandSync` 1→2 on
   paint 1), on HEAD in the budgeted prewarm slice (paint 2). The arming line is identical at HEAD, so
   the hole is pre-existing; **what r9 adds is that the wrongly-armed build now runs in an unbudgeted
   paint instead of a budgeted slice.** Same unqualified-absolute class as MAJOR 2(d), newly introduced
   in the round that fixed 2(d). Fix: pass a distinct reject handler that marks the record, and refuse
   the DEMANDED build (not the prewarm one) on a failed decode — or hedge the sentence.
6. **MINOR — `js/xlplay.js:1994-1996` with `:3987` `LIT_RETRIES = 60`.** The unproved-ink retry costs 2
   attempts and 2 full copies per demanding paint and keeps the frame on the direct blit for up to ~30
   consecutive demanding paints. Fix: count attempts per PAINT, or cap the demanded retries separately.
7. **MINOR — `js/xlplay.js:2050`.** The exemption also covers `paintDepth > 1`. Narrow form:
   `(s41DispPaintDepth > 1) || (s41DispInBlit && !s41DispInDemandBuild)`.
8. **MINOR (pre-existing, but r9 put throwing code inside it) — `js/xlplay.js:2293-2295` and `:2385-2387`.**
   `s41DispInBlit = true; … = false` is not a try/finally, and `s41Display` now calls
   `s41DispBuildDemanded`, whose `catch` body itself calls `s41DispLabel` + `console.error`. Anything
   escaping there strands `s41DispInBlit` true for the life of the page. Fix: wrap both pairs.
9. **MINOR — `optimization/REVISIT-BOUND.md` §5.** *"A target derived from the only directly measured
   cliff (1.83 s …)"* — the (a) relapse, in the document whose §1 exists to correct that sentence.
   Third round running for this file. Fix: "the only observed cliff (1.7 s), whose arithmetic is 1.83 s".
10. **MINOR — `optimization/REVISIT-BOUND.md` §3.2.** It asserts run B's `windows` adapted below 3
    ("a batch well above 4 for much of that run"), but the only evidence it cites —
    `verify-r7/primary/gaps-s38-4x.json`, which I re-read — records `touchAfter.windows` **3** and
    `touchAfter.batch` **4**. Fix: say `windows` was 3 at the end of run B and that the adaptation is
    inferred from the draw density, not observed.
11. **MINOR — the histogram gate is marginal on this machine.** desktop-4x-s38 at 238.1 Hz: FAIL
    (P95 16.7) then PASS (P95 16.6) on identical bytes. It cannot be attributed to the r9 delta — the
    demand path never runs on s38 (my 24-load s38 ghostpath: `disp null` on all 12 keys).
12. **MINOR (pre-existing, NOT this patch) — the ±1 LSB warden resample class**, reproduced at
    **357 / 326 / 326 / 339 px, max |Δ| 1**, bbox [1000,306]–[1039,345], on one load of 24 on s41 and
    zero of 24 on s38. Any cell-111 criterion should carry a stated `max |Δ| ≥ 2` floor.
13. **MINOR — `BUILD-LOG-R9.md` line range.** It calls the new function `:1949-2001`; the docblock
    starts at `:1949` and the function ends at `:1997` (`:1998` opens the next docblock).

---

## Commit boundaries

**FAIL — nothing is READY.** For the coordinator's queue, against `full-vs-head-r9.diff` (`git apply
--check` OK, applied on a fresh `git archive 01c3068a`, all four files byte-exact after the CRLF that
git's own text attributes impose):

| # | commit | files and hunks | state |
|---|---|---|---|
| 1 | boardxl.html — rAF/paint ownership, one tick per vsync | `swoobah-man/boardxl.html`, 1 hunk | **ready** — s38 pin 42/42, ticks 1.00 both casts |
| 2 | boardxl.js — pellet/shadow hot cache, lantern geometry | `swoobah-man/js/boardxl.js`, 5 hunks | **ready** — cell 010 24/24 at 0 px vs HEAD, measured this round |
| 3 | xlplay — the s41 display cache, levers a/b/c, geometry and blit | `swoobah-man/js/xlplay.js`, file lines ~1734-2210 | **BLOCKED** — MAJOR 1 lives here (direct ≠ cached by 173 LSB) |
| 4 | xlplay — the eviction clock (paint ordinal, per-bucket protection, family-whole drops) | `swoobah-man/js/xlplay.js`, the r8 delta | **ready** — unchanged this round; verify-r8 cleared it with controls that fire |
| 5 | xlplay — the resident touch (partition, cursor, warm drain, give-up) | `swoobah-man/js/xlplay.js` | **ready on code AND on doc now** — warm 12/12, give-up 2/2/11, touch on/off bites, and the `:4056-4073` docblock is honest (MAJOR 2(d) closed) |
| 6 | tools — the `_evict-cancel-test` gate | `swoobah-man/tools/s45/_evict-cancel-test.mjs`, new file | **ready** — the path now carries `swoobah-man/`, proven by `git apply` |
| — | **the round-9 delta itself** (`:1902-1907`, `:1949-1997`, counters `:1535-1538`, census `:1631-1633`, `:2050`, the `:1492-1503` note) | inside commit 3 | **BLOCKED — the blocker** |
| — | `optimization/REVISIT-BOUND.md` | not in the diff | **BLOCKED** — findings 9 and 10 |

Note for whoever queues this: the working tree also carries `swoobah-man/HANDOFF.md`,
`swoobah-man/_qa-lavabounce.mjs`, four modified `tools/s45/*.mjs` instruments and two untracked
additions (`tools/s45/_resume-tools-regression.mjs`, `tools/s46/`) that are NOT in
`full-vs-head-r9.diff` and NOT part of this patch. The builder declares the instrument edits; the
HANDOFF and the two untracked additions are undeclared.

---

## Evidence, method and hygiene

`primary/commands.json` — every command, tree, port and md5.
`primary/frame-census.json` — 21 reps, 504 whole-canvas comparisons, each classified
(ZERO 484 / PATCH 20 / LEVER 0 / OTHER 0), s38 cam0 pin 42/42, 0 page errors.
Raw rasters: `primary/raster-{head,r8,r9}/*.bin` + `primary/rasterab-head-r8-r9.json`.

**Harness discipline (the round-8 deviation, avoided).** Every reused harness was copied into
`verify-r9/primary/` and its output repointed BEFORE running — including the ten round-7 tools whose
output paths were hardcoded (`s449v`, `run-s449v`, `blink9v`, `warmpin9v`, `warm9v`, `warmgiveup9v`,
`throw9v`, `touchoff-check9v`, `cache9v`, `histogram9v`, `demandreal9v`), plus `vis9` (from `vis7`,
with a `VIS_NOWARM` lazy arm and a per-frame disp signature added), `ghostpath9v`, `budgetstall9v`,
`rasterab9v` and `shotsync9v`. Verified afterwards: **0 files under `swoobah-man/` outside
`verify-r9/` have an mtime later than my first write**, so no `verify-r7/`, `verify-r8/`, `proof-r9/`
or game-tree gate artifact was overwritten, and `js/xlplay.js` still reads
`7a121a8ef1437e04c408b7e9e49d510a`.

**Dev-server hygiene.** Before the run nothing of mine was listening on 52xx/53xx and no `node.exe`
command line pointed at `swoobah-man` (the machine's node processes were Adobe Creative Cloud and four
`spine-mcp` instances in other projects) — **nothing was killed.** Ports 5231-5282, all ≥ 5200, one
server pair at a time, gates strictly sequential, every harness kills its own server in a `finally`;
`_qa-lavabounce` got its own server on 5273 under a shell trap. After the run: nothing listening on
52xx/53xx, no swoobah-man node process, and all four `%TEMP%` trees (`vr9head`, `vr9r8`, `vr9rev`,
`vr9full`) deleted. No game-tree copy was made under `primary/`.

**Failed attempts, retained.** Two harness files were truncated by the shell on their first write and
re-written in two appends; both were `node --check`ed before any measurement was taken from them. The
histogram was run twice and **both results are reported** — the FAIL is not discarded because the
second rep passed. I did NOT construct a paint that demands ≥ 3 one-shots (item 13) and say so.

## Next action

Close the blocker at `js/xlplay.js:1902-1907`. The smallest honest close is **(ii)**: make the direct
blit and the cached blit agree to ≤ 1 LSB for the same record at the same requested width, state that
as a law beside `s41Blit`, and gate it with a harness that captures one record both ways in one load
(`?disp=off` versus default) and asserts `max |Δ| ≤ 1`. Then re-run cell 111: `s41-cam0-f88` should
return to 0 px whichever path wins. In parallel, fix findings 3, 4, 5, 9 and 10 — one build-log
sentence, one gate, one `.then` handler and two REVISIT-BOUND sentences.
