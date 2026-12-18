# S45 perf patch — PRIMARY verification, round 8 (2026-09-14)

VERIFY `js/xlplay.js` (uncommitted working tree, md5 `08361acccca8fbdf52b8dd41af4fb515`)
vs `output/perf-s45-20260913/verify-r8/BRIEF-R8.md` + the diff-only addendum (items 11–14) — round 8.

**VERDICT: FAIL — 0 blockers, 2 majors.**

**The round-7 blocker is CLOSED, and it is closed properly — the property changed, not the rate.**
The eviction no longer reads wall time at all; I proved that with a construction that holds the paint
count fixed and varies real elapsed time by 98×, and with the r7 tree as a control that shows the
opposite dependence on my own run. The round-8 code delta (`task-only-r8.diff`) is green on every
claim it makes. What fails is not the delta:

1. **MAJOR** — the one-shot build BUDGET (`js/xlplay.js:1935-1967`) still reads `performance.now()`,
   and `BUILD-LOG-R8.md` residual 2 calls it "sizes work, not selection". That is false, and I
   constructed the counter-example: under wall-clock pressure the cyan `turn` copy at width 38 falls
   from the cached blit to the DIRECT blit at `cam3750-f88` — the round-7 blocker's exact frame and
   exact record, reached through a different door. Pre-r6 code, untouched by round 8, but the patch
   as a whole still makes one drawn raster a function of wall time.
2. **MAJOR** — `optimization/REVISIT-BOUND.md`, rewritten this round specifically to stop labelling a
   derived number as measured, does it again in §1 and carries a draw-count inconsistency and four
   stale line references. Second round in a row for the same document.

`js/boardxl.js` `a22e946b82a50fdab16510217fd0b4f9` and `boardxl.html` `664c71f7c01baa3ae811117a88405097`
are the round-4/6 bytes — nothing outside `js/xlplay.js` moved. Trees: `new` = the working tree
itself; `head` = `git archive 01c3068a` into `%TEMP%/vr8head` (10120/10120 files, xlplay
`6af86769a6d1f732cfdacc2c0967b4a8`), deleted in the finally; controls = the builder's
`optimization/trees-r7/{new,r6ctl,cell010}` trees, read-only, md5-checked before use.
Screen canvas 1568 × 746 = 1169728 px; every pixel count below is out of that.
Every number is from a command I ran. No builder figure was used as an input.

## Per item

| # | item | verdict | one line |
|---|---|---|---|
| 1 | ghostpath ≥24 loads, both casts, 1 raster + 1 disp on all 12 keys; HEAD control; RULE on the outlier | **PASS** | 24 loads s41, 24 s38, 24 HEAD: 1/1 on all 12 keys every time, 0 page errors — and the patched disp signature equals HEAD's on all 12 keys including the f88 md5. **The outlier is MEASURED, not inferred: I reproduced it bit-exactly** (all four of the builder's md5s) at max \|Δ\| **1** |
| 2 | cell 111 NEW vs HEAD ≥17 reps, s38 md5 every rep | **PASS** | 19 clean reps = **456 comparisons, 0 non-zero, no floor applied**; identical pair 17 reps = 408 comparisons, 0 non-zero; **s38 cam0 pin 76 of 76** = `3162599807729f39773c3412faac84f4`; 0 page errors in 38 reps |
| 3 | the eviction is free of wall time; rule on every clock reader | **PASS (eviction) / see MAJOR 1 (budget)** | 30 paints over 24 ms vs over 2358 ms give byte-identical bucket maps and 11 evictions either way; the r7 control evicts 11 on ONE paint after the same wall time and 0 in the next 120 paints. `.used` is write-only; `s41DispNow` has exactly 2 call sites, both writes |
| 4 | paint-ordinality drift; residual 3 (slow page, phone) | **PASS** | invariance proven over the **whole 15-paint lattice period** (K = 0..16) with the eviction LIVE: 1 raster on all 12 keys, 1 bucket map, 11 evictions at every K. Empirical spread 4 paints at 1×, 13 at 6×. Phone display cache = **0 records / 0 MB**; at 6× the retained population **fell** to 166 |
| 5 | `d.img` at the reader, own fabricated-state harness, r7 control | **PASS** | r8 keeps the painted bucket's one-shot family 11 → 11 in all three scenarios; the **r7 control destroys it, 11 → 0, and only in `demandedNull`** |
| 6 | positive control + cache ≤ 60 MiB, Table D | **PASS** | real round: paintSeq 190 → 2414, **evictedRecords 11 → 110**, builtEver 159 → 258, built steady 148. Census 19.39 → 19.48, budgeted peak 19.482, match true, Table D PASS, building/oneShotQueued/syncBuilds/queued/async all 0, projection 3 × 19.482 = **58.446 MiB** |
| 7 | closed laws re-measured | **PASS** | warm 12/12 distinct in one pinned slot; give-up refused 2 / sweeps 2 / covered 11; throws paintDepth 0 on all 7 trials, save + restore + touch drawImage 0 px and the after-control 0 px, with the **r6 control leaving 201486 px and never recovering**; touch on/off 0 px and the control bites; cell 010 24/24 |
| 8 | REVISIT-BOUND.md as rewritten; verify-r7 item 12 | **FAIL as written** | §2.2 matches `lru-new.json` exactly, but §1 calls 1.83 s "measured DIRECTLY" while §2.1 labels it derived; §3.1's 2176 draws cannot be reconciled with §3.2's 420 touched paints at §4's 4.02 draws/paint; §3.2 computes with a hard `windows = 3` that §3.1 itself says adapts; all four line refs are pre-r8. Item 12 **closed as NOT PROVEN** |
| 9 | gates, sequential | **PASS except the histogram, which is INCONCLUSIVE** | `_probe-s44` GREEN purity 24/24 · `_qa-blink` 5 ok 0 failed · `_probe-ticks` 1.00/frame for all 12 s on both casts · `_evict-cancel-test` GREEN with its control caught · `_qa-lavabounce` **5 assertions 0 failed GREEN** (LB3/LB4/LB5). Histogram: ticks 1.00, 0 pauses, 0 restarts, no gap > 250 ms, but the **display cadence measured 238.1 Hz** (r7: 60.24 Hz on the same cell), so the gate's allowance is 4.41 ms and the run is not comparable to r7 |
| 10 | CRLF, node --check, reverse-apply, one product file | **PASS (one MINOR)** | 0 CR bytes; both files parse; `patch -R` gives `27c284fe46fa193085ea5be633762eab` exactly; the full diff reconstructs all four files byte-exactly from HEAD. MINOR: the 4th entry's path lacks the `swoobah-man/` prefix |
| 11 | arrival-order determinism by construction (addendum) | **PASS** | see item 4 — the lattice sweep is the construction, and it is a proof over the period, not a sample |
| 12 | tombstone unit change (addendum) | **PASS** | `s41DispEvictedBuckets` has exactly 4 occurrences and **no reader compares its value to any clock** — `:1874` deletes unconditionally, `:2047` is a bare presence test. The ms → paint change is inert |
| 13 | the one-shot build budget (addendum) | **FAIL** | constructed, not reasoned: it IS selection. See MAJOR 1 |
| 14 | REVISIT-BOUND reconciliation (addendum) | **FAIL** | (a), (b), (c) and (d) all confirmed; (b) does not hide a wrong P95 |

## Item 1 — THE OUTLIER, MEASURED

The brief said measure it, do not infer its class. The builder could not: that run predates his
magnitude instrument and the pixels were never retained. Neither could I, directly — so I reproduced
the population instead, and then reproduced the load itself.

**First, the structural discriminator.** Grouping `optimization/ghostpath-r8/ghostpath-final-s41.json`
by md5 shows the outlier is load 5 on **four** keys — `cam0-f88`, `cam0-f89`, `cam3750-f88`,
`cam3750-f89`. The round-7 657 px cyan-ghost class was **one** key (`cam3750-f88`); the round-7 ±1 LSB
warden class was f88/f89 at both cams. Four keys is the warden pattern, not the disp pattern.

**Then the measurement.** `primary/paintshift.mjs` walks the paint ordinal K = 0..16 and diffs every
differing load pixel by pixel. At **K = 2** exactly four keys differ:

| key | px | max \|Δ\| | bbox | md5 of the differing raster |
|---|---|---|---|---|
| cam0-f88 | 357 | **1** | [1000,307,1037,345] | `20c6f40162b7de93a66bd23707428495` |
| cam0-f89 | 326 | **1** | [1002,307,1038,345] | `36a9c684a98a5cc9162e18bee8f99db7` |
| cam3750-f88 | 326 | **1** | [1000,307,1037,344] | `e592b244832962c71496f7774bd0308a` |
| cam3750-f89 | 339 | **1** | [1003,306,1039,344] | `7c708ee2818749c702da42ea31ebac2b` |

**Those four md5s are, byte for byte, the four md5s of the builder's load 5.** So the outlier is not
merely "probably" the pre-existing class — it is the same four rasters, and I measured them:
**326–357 px at max \|Δ\| 1, over the s38 warden at bbox ≈ [1000,307]–[1039,345]**, which is the
verify-r7 finding-5 class in px count, magnitude, bbox and key pattern. The retained population at
K = 2 was identical to every other K (181 records, 0 evicted, one bucket map), which matches the
builder's "display-cache state byte-identical" observation on his load 5.

**Ruling: the outlier is the PRE-EXISTING ±1 LSB resample class, measured, not inferred.** It is not
the patch, it is not the display cache, and it reproduces with HEAD byte-identical on both ports
(verify-r7 loop B). The honest cell-111 criterion still needs a `max |Δ| ≥ 2` floor stated in it —
though this round did not need one, because 912 comparisons came back 0.

One thing I will not let pass as a pass. **My 24-load ghostpath runs report `evictedRecords 0` on
every load** — the ghostpath scenario warms the cache and then captures, so the eviction sweep drops
nothing and the instrument never exercises the code under test. Its 1-raster result proves the
PAINT is stable; it does not prove the EVICTION is deterministic. That proof is items 3 and 4, and I
ran them separately for exactly this reason. `vis7.mjs`, the cell-111 instrument, calls
`__s41DispWarm` too (`:71`), so the same blind spot applies to the pixel loops.

## Item 3 — THE EVICTION CLOCK

### The greps, ruled one by one

`.used` is written at `:1887` and `:2007` and **read nowhere in `js/xlplay.js`** — the builder's claim
holds on my grep. `s41DispNow()` (`:1742`) has exactly those two call sites. Every test in
`s41DispEvictStale` (`:1781` gate, `:1796`/`:1797` protection, `:1801` cutoffs, `:1804`–`:1806`) and
the 24-cap victim choice (`:2013`) read `s41DispPaintSeq` / `usedPaint`. The remaining
`performance.now()` readers in the file:

| site | what it decides | ruling |
|---|---|---|
| `:1935` `:1942` `:1948` `:1958` `:1967` | the one-shot build budget's per-paint deadline | **SELECTION by effect — see MAJOR 1.** It cannot remove a built record, but it decides whether a record HAS an image at the next paint, and an image-less lookup returns null at `:1887` = the direct blit |
| `:4055` `:4085` | `touchLastMs` / `touchMaxMs`, the residency cost instrument | budget/telemetry only; writes no pixel and selects no sheet |

### The construction

`primary/evictclock.mjs` and `evictclock2.mjs`. Paint count held equal, real elapsed time varied:

| tree | trial | paints | wall | evictedRecords | records | bucket map |
|---|---|---|---|---|---|---|
| **r8** | 2 s stall, **0 paints** | 0 | 2002 ms | **+0** | 159 | — |
| **r8** | 1 paint after that stall | 1 | 2004 ms | **+0** | 159 | — |
| **r8** | 120 further paints | 120 | **101 ms** | **+11** | 148 | — |
| **r8** | 30 paints, back to back | 30 | **24 ms** | **11** | 148 | byte-identical |
| **r8** | 30 paints, 70 ms apart | 30 | **2358 ms** | **11** | 148 | **byte-identical** |
| **r7 control** | 1 paint after the same wall | 1 | 2008 ms | **+11** | 148 | — |
| **r7 control** | 120 further paints | 120 | 96 ms | **+0** | 148 | — |

Read the two trees against each other. On r8, **98× more wall time across the same 30 paints changes
nothing** — same 11 evictions, same 148 records, byte-identical retained bucket map. On r7 the entire
eviction lands on the FIRST paint after the wall has passed and the next 120 paints produce none.
That is the dependence flipping from seconds to work done, which is the property the round asked for.

The brief's literal control — "a 2 s wall stall with no paint must evict NOTHING" — is true on r8, but
I will not sell it as a discriminator: it is true on r7 as well, because `s41DispEvictStale` only ever
runs from inside a paint (`:5971`). The discriminating pair is the one above.

`evictclock2.mjs` on the r7 tree is a **retained failed attempt**: its 40-paint prime drains r7 to its
148-record floor before the measurement window opens, so neither arm can differ. Superseded, not hidden.

## Items 4 and 11 — PAINT ORDINALITY, over the whole period

The sweep lattice is `seq + 15` (`:1783`) and the cutoffs are `seq - 15` / `seq - 60` (`:1801`), so the
eviction state is **periodic in the paint ordinal with period 15**. A 24-load sample cannot settle
whether a spread crosses a boundary; walking the period can. `primary/paintshift.mjs` does K = 0..16
extra top-level paints between the warm and the capture, and runs it twice — once as the builder's
scenario, once with a 120-paint pre-ramp so the eviction is LIVE:

| run | population at the shift | distinct rasters over K = 0..16 | retained bucket maps | evictedRecords |
|---|---|---|---|---|
| eviction idle | 159 records, 0 evicted | 1 on 8 keys, 2 on the four f88/f89 keys (the ±1 warden class, K = 2) | **1** | **0 at every K** |
| **eviction LIVE** | 148 records, 11 already evicted | **1 on ALL 12 keys** | **1** | **11 at every K** |

So a shift of any size inside the lattice period — one paint or fifteen — changes neither the retained
population nor a single pixel of any captured frame. That answers addendum 11 by construction: the
nondeterminism was **removed, not moved to arrival order**. The LRU tie-break note folds in here: with
`usedPaint` ties broken by `<` at index 0, ties go to creation order, which is deterministic given the
creation sequence — and in any case the 24-cap is never reached (7 size keys per figure, from
`_probe-s44`: `31x29,33x31,36x34,38x35,41x38,44x41,47x44`).

Empirical side: paintSeq at the first capture spans **85..89 (spread 4)** over 24 loads at 1×, **spread
7** on s38, and **spread 13** at 6× CPU throttle. The largest spread I could produce is inside the
period I just proved invariant.

**Residual 3, measured.** The phone: `cache.mjs phone` reports **0 records and 0 MB** for cyan and
violet — the s41 display cache does not exist on the phone, so the retention change cannot cost phone
memory and none of this round's machinery runs there. The slow desktop: at 6× CPU throttle the
retained population **fell** to 166 (from 181 at 1×), so "a slow page holds records longer in wall
time" does not translate into more memory here. Projection stays ≤ 60 MiB on both.

## Item 5 — THE `d.img` GATE, with a control that fires

`primary/demand8.mjs` is the r6/r7 fabricated-state harness with one change I had to make: its lever
was the WALL clock, which r8 no longer reads, so on the r8 tree it fired nothing. Mine ages
`usedPaint` as well as `used` and drives 20 paints over 400 ms, so the lever works on **both** clocks.

| tree | baseline | undemanded | **demandedNull** |
|---|---|---|---|
| **r8** | one-shots at W1 11 → 11 | 11 → 11 | **11 → 11** |
| **r7 control** | 11 → 11 | 11 → 11 | **11 → 0** |

The control fires, it fires only in the scenario the finding names, and r8 is indistinguishable across
all three — which is exactly what `d.img` at `:1796` is for. Note for the record: the builder's own
table ("r8 evicts 0 vs r7 132") is an artifact of the wall-only lever, not evidence; with a lever that
works on both clocks r8 evicts 121 in the two insert scenarios. The assertion that carries is the
painted bucket's family surviving intact, and it does.

## MAJOR 1 — the build budget is selection, not sizing (`js/xlplay.js:1935-1967`)

`BUILD-LOG-R8.md` residual 2: *"It decides how much build work a paint may do, not which record is
drawn, and it can only make a record land LATER, never remove one."* The second clause is true and the
first does not follow from it. A record that lands later is a record with `img: null` at the paint that
asks for it, and `:1887` returns null for that, and `:2238` then takes the DIRECT blit. Landing later
IS selection, on that frame.

I constructed it rather than argued it (`primary/budgetstall.mjs`). Three arms, one tree, identical
pinned state, 250 ms of play:

| arm | `built` | `shotBuildMsMax` | cyan at `cam3750-f88` | raster |
|---|---|---|---|---|
| warm (what ghostpath does) | 148 | 0.9 ms | `disp [38,35]` — cached | reference |
| lazy, real clock | 159 | 0.9 ms | `disp [38,35]` — cached | = warm on that key |
| **lazy + a growing clock** | 159 | **1000.4 ms** | **`disp null` — DIRECT** | **differs on that key** |

That is the round-7 blocker's **exact frame and exact record** — the cyan `turn` copy at width 38 at
`cam3750-f88` falling to the direct blit — reached through the budget instead of the sweep. The r7
measurement of that shape was 657 px at max \|Δ\| 93.

**Severity, honestly bounded.** A constant clock offset does nothing (`:1936` shifts `t0` and the
deadline together — my first attempt, retained). It took a per-call ramp. And at 6× CPU throttle with
no warm, **10 loads agreed with each other** on all 12 keys — the budget's dependence is on sustained
machine speed, not per-load jitter, so it does not reproduce the round-7 symptom of two rasters on one
machine. But it does mean the patch's rendered output is still a function of the wall clock somewhere,
and it means the two pixel instruments in use cannot see it, because both call `__s41DispWarm` first.
Rank: MAJOR, not a blocker on the round-8 delta — this code is unchanged since r6.

**The smallest fix is not to remove the budget.** It is to make the fallback invisible: either build
the one-shot synchronously when a paint actually asks for a record it has queued, or state as a law
that the direct blit and the cached blit must agree to ≤ 1 LSB and gate that (they do not today — 657
px at max 93). Failing that, `BUILD-LOG-R8.md` residual 2 must be rewritten to say "selection".

## MAJOR 2 — REVISIT-BOUND.md (items 8 and 14)

What is right: **§2.2 matches `verify-r7/primary/lru-new.json` exactly** — 0.2/0.1, 0/0.1, 0/0, 0/0,
0/0, 0.1/0 at t = 2/5/8/10/12/15 — and §2.1 now labels the 9.5 s horizon DERIVED with its denominator's
omissions stated. That was the round-7 finding and it is fixed.

What is still wrong:

- **(a) §1 vs §2.1 contradict each other on 1.83 s.** §1 calls it *the only eviction threshold on this
  game ever measured DIRECTLY*; §2.1's own table calls it *derived; matched the observed 1.7 s*. It is
  arithmetic, 1.7 s was the observation. This is the same defect the rewrite existed to remove, one
  section above the removal.
- **(b) the draw arithmetic does not close.** §3.1 quotes 2176 draws; §4 says the steady state is 4.02
  draws per touched paint; 2176 / 4.02 is about 541 touched paints, but §3.2 computes over 419
  intervals / 420 touched paints, i.e. 5.18 draws per paint. The two come from different runs. **It
  does not hide a wrong P95** — 33.6 is computed over the right population — so this is a documentation
  defect, not a measurement one.
- **(b-prime), my own finding and the more interesting one:** §3.2 computes *3 × paintInterval* with
  `windows` hard-coded to 3, while §3.1 correctly says `windows` adapts. On my machine it adapted:
  **2178 draws over 255 touched paints = 8.54 draws per paint**, so windows fell to 2 — and although my
  touched-paint interval P50 was **34.2 ms** (double the bench machine's 16.7) the per-sheet revisit
  medians still came in at **45.9-50.0 ms game / 46.7-49.7 ms wall**. The adaptive mechanism did exactly
  what §3.1 claims, under a 2x worse cadence. §3.2 is therefore pessimistic as well as inconsistent
  with §3.1.
- **(c) the source comment overclaims.** `js/xlplay.js:3988-3989` states *no wall-clock cliff at 64 ms
  exists* without qualification, while §2.2 carefully hedges to one machine, one 15 s window, no phone.
  Put the hedge in the source or drop the absolute.
- **(d) every line reference in the note is pre-r8.** It cites `:3934`, `:3935` twice, `:3981`, `:3993`.
  On this tree `TOUCH_PER_CADENCE` is `:3982`, the new docblock is `:3983-3990`, `TOUCH_REVISIT_MS` is
  `:3991`, `touchWarmReset` is `:4005`, the batch/window arithmetic is `:4033-4034`. The source's own
  new comment at `:4001` cites `:4017` for `touchWarmReset`; it is `:4005`.

My own desktop-4x run, for the record and not to be mixed with the bench numbers: 12/12 sheets, 2178
draws, medians 45.9-50.0 / 46.7-49.7, **206 game and 242 wall gaps over 64 ms** (r7 on a 60 Hz display:
22 and 31). My machine reported a 238.1 Hz display this round, which is also why the histogram is not
comparable. I did not recompute the stall-vs-schedule attribution, so the note's load-bearing
attribution claim stands unchallenged but unreconfirmed.

### verify-r7 item 12 — coverage is not residency: CLOSED as NOT PROVEN

Closing it either way, as asked. The evidence has been asymmetric for two rounds:

- The cost is **proven**: 4 of the 12 first warm touch draws do 20-133.2 ms of real decode work at 4x
  (verify-r7 `touchcost-on.json`).
- The benefit is **not reachable with any harness in this round**: `lru-new.json` shows no eviction
  inside 15 s at 4x on a touched sheet **or on a never-touched control**, so there is no first-use cost
  for the residency to remove inside the window anyone has measured.

Verdict: the mechanism demonstrably pays and has never been shown to earn. That is not a defect — it is
a documented insurance premium — but it should stop being carried as an open question. Reopening it
needs a harness that **forces** a byte-pressure eviction and times the first blit after it; waiting will
not produce one. Close it in the source comment and the note with that sentence, and leave
`TOUCH_REVISIT_MS` at 64 as the batch-sizing target it now says it is.

## Item 9 — the gates, and one that is not comparable

| gate | result |
|---|---|
| `_probe-s44` | **GREEN**, H purity 24 states forward/reversed/forward, 24/24 identical whole-canvas hashes, pageerrors 0, builds during the probe one-shots only (148 to 159), oneShotAsync 0 |
| `_qa-blink` | **5 ok, 0 failed** |
| `_probe-ticks` | **1.00 tick per display frame for all 12 s** on s38 and on s41 |
| `_evict-cancel-test` | **GREEN**, all four rows lateDraws 0 / lateAssign false / lateRepaints 0, control caught |
| `_qa-lavabounce` | **5 assertions, 0 failed, GREEN**, LB3 / LB4 / LB5 all PASS (needed its own server, CAM_PORT=5207) |
| histogram desktop-4x-s38 | **INCONCLUSIVE.** Ticks 1.00, 0 pauses, 0 restarts, no unattributed gap over 250 ms. But the tool measured the **display cadence at 238.1 Hz** where round 7 measured 60.24 Hz on the same cell, so the one-vsync allowance is 4.41 ms and the gate cannot pass by construction. Spikes, which the brief keeps in scope: **3 then 4 frames over 33.4 ms of about 820**, max 49.9 / 83.3 ms, reproduced on a second run after a quiet pause |

`_probe-s44` produced an empty log on its first invocation inside `gates8a.sh` and was re-run
standalone. Retained as a failed attempt; no number was taken from it.

## Findings, ranked

1. **MAJOR — `js/xlplay.js:1935-1967`** (`s41DispDrainShots`; deadline `:1936`/`:1937`, loop check
   `:1942`), reached through `js/xlplay.js:1887` to `js/xlplay.js:2238`. The one-shot build budget reads
   `performance.now()` and so decides whether a queued record has an image at the paint that asks for
   it; when it does not, the paint takes the DIRECT blit. Constructed, not argued: cyan `turn` at width
   38, `cam3750-f88`, disp [38,35] becomes disp null — the round-7 blocker's own frame and own record,
   which r7 measured at 657 px, max delta 93. Fix, in order of preference: (i) build synchronously when
   a paint asks for a record it has already queued, so the fallback cannot be reached on a demanded
   frame; (ii) make direct-vs-cached agreement to 1 LSB a stated law and gate it; (iii) at minimum
   rewrite `BUILD-LOG-R8.md` residual 2, whose "sizes work not selection" is measurably false. Note
   also that **both pixel instruments are blind to this path** — `primary/ghostpath8.mjs` and
   `verify-r7/primary/vis7.mjs:71` both call `__s41DispWarm` first — so any gate for it must run a LAZY
   arm.
2. **MAJOR — `optimization/REVISIT-BOUND.md` §1, §3.2, §4, and `js/xlplay.js:3988-3989`.** A derived
   figure labelled "measured DIRECTLY" in §1 and contradicted by §2.1 in the same document; a
   draw-count inconsistency across §3.1/§3.2/§4; a hard `windows = 3` in §3.2 that §3.1 says adapts, and
   did adapt to 2 on my machine; an unqualified "no wall-clock cliff exists" in the source; four stale
   line references. Fixes are listed under MAJOR 2 above.
3. **MINOR — `optimization/diff/full-vs-head-r8.diff:681`.** The fourth file is
   `a/tools/s45/_evict-cancel-test.mjs`; the file lives at `swoobah-man/tools/s45/_evict-cancel-test.mjs`.
   `git apply` from the repo root would create it one directory too high. Regenerate from the repo root.
4. **MINOR (pre-existing, NOT this patch) — the paint does not recover its raster from a throw inside a
   visible actor draw**: 9312 px, max 252, bbox [594,222,870,562] on r8, against 9487 on r7 and 9407 at
   HEAD. Same defect, same magnitude. Its own ticket against HEAD.
5. **MINOR (pre-existing, NOT this patch) — the plus-or-minus-1 LSB resample scatter on the s38
   warden**, now fully characterised: 326-357 px, max delta **1**, bbox [1000,307] to [1039,345], on
   f88/f89 at both cameras, about 1 observation in 17. Any future cell-111 criterion should carry a
   `max delta >= 2` floor stated in the criterion — never a widened pixel count.
6. **MINOR — the harness, not the product.** A cell-111 rep died at startup with a 2-line log and no
   diagnostic (`primary/nvh-17.log`), the same shape as the builder's `onoff-17`. A 3-rep follow-on ran
   clean, so it is not "the last rep". 1 in 39 rep starts on my run, undiagnosed on both sides now. It
   deserves a stderr capture before round 9.

## Commit boundaries

The verdict is FAIL, so nothing is cleared to commit yet — but the two majors are one pre-r6 code path
and one markdown file, and the round-8 code delta itself is green. So here is the split I would draw
from `full-vs-head-r8.diff`, so the coordinator can queue it. Line numbers are hunk headers in that
diff; all hunks are HEAD 01c3068a to the working tree.

| # | commit | files and hunks | state |
|---|---|---|---|
| 1 | boardxl.html — rAF/paint ownership, one tick per vsync, unwrapped camera clock | `swoobah-man/boardxl.html`, the single hunk at diff:5 (`@@ -276,25 +276,29 @@`) | **ready** — s38 byte-identical, ticks 1.00 both casts |
| 2 | boardxl.js — pellet + shadow numeric hot cache and the lantern geometry | `swoobah-man/js/boardxl.js`, 5 hunks at diff:56, 70, 100, 112, 122 | **ready** — cell 010 24/24 at 0 px against HEAD |
| 3 | xlplay — the s41 display cache, levers a/b/c, geometry and blit | `swoobah-man/js/xlplay.js` hunks at diff:186, 313, 321, 341, 359, 367, 385, 393, 401, 414, 422, 434, 442 (file lines about 1734-2210) | **ready** — 912 cell-111 comparisons at 0 px, cache 19.482 MB, Table D PASS |
| 4 | xlplay — the eviction clock: paint ordinal, per-bucket protection, family-whole drops | `swoobah-man/js/xlplay.js` hunks at diff:137 (`@@ -1528,12 +1528,30 @@`), diff:170 (census export), diff:285 (the sweep), diff:639/647 (the paintSeq tick in `draw()`) | **ready** — this is the round-8 delta; items 1, 3, 4, 5, 11, 12 all green with controls |
| 5 | xlplay — the resident touch: partition fix, cursor, warm drain, give-up | `swoobah-man/js/xlplay.js` hunks at diff:455 (`@@ -3825,38 +3979,112 @@`), 590, 603, 621, 629 | **ready on code, BLOCKED on doc** — warm 12/12, give-up 2 sweeps / 11 covered, touch on/off 0 px; but the docblock at `:3983-3990` carries MAJOR 2(c) and must be hedged first |
| 6 | tools — the `_evict-cancel-test` gate | `tools/s45/_evict-cancel-test.mjs`, diff:681, new file | **ready, but regenerate the diff** — the path is missing the `swoobah-man/` prefix (finding 3) |
| — | `optimization/REVISIT-BOUND.md` | not in the diff | **BLOCKED** — MAJOR 2 |

Commit 4 is the one this round exists to clear, and it clears. Commit 5's code clears; its comment does
not. Commit 6 needs a regenerated diff. The build budget (MAJOR 1) lives inside commit 3 and is
unchanged from r6 — committing it is a decision to ship a known wall-clock-dependent blit fallback, and
that should be Tim's call with the sentence from MAJOR 1 in front of him, not a silent inclusion.

## Evidence, method and hygiene

Exact commands with their logs: `primary/commands.json`. Per-frame census with classification:
`primary/frame-census.json` — 38 reps, 912 whole-canvas comparisons, 0 non-zero, 0 page errors, s38
cam0 pin 76/76, plus the classified diffs of the instrumented multi-load runs.

Harnesses I wrote this round, all read-only against the artifact: `ghostpath8.mjs` (the round-7 PASS
instrument plus the `rim` draw-path channel it was blind to, pixel magnitude on every differing load,
`paintSeq` at capture, `GP_CAST`/`GP_NOWARM`/`GP_THROTTLE`/`GP_PLAYMS`), `evictclock.mjs` and
`evictclock2.mjs`, `paintshift.mjs`, `budgetstall.mjs`, `demand8.mjs`, `run-loop8.sh`, `gates8a.sh`,
`gates8b.sh`, `census8.mjs`. Round-7 harnesses reused with only paths and ports changed: `vis7.mjs`,
`warmpin.mjs`, `warm.mjs`, `warmgiveup.mjs`, `throw.mjs`, `touchoff-check.mjs`, `cache.mjs`,
`histogram.mjs`, `gaps.mjs`, `blink.mjs`, `s44.mjs`, `run-s44.mjs`, `demandreal.mjs`.

Dev-server hygiene: `netstat -ano | grep LISTENING` showed nothing of mine on 52xx/53xx, and
`Get-CimInstance Win32_Process -Filter "Name='node.exe'"` listed 8 node processes, all Adobe Creative
Cloud or spine-mcp in other projects — **none with a swoobah-man command line, so nothing was killed.**
Ports 5207 and 5282-5306, all at or above 5200 except `_qa-lavabounce`'s own default which I overrode to
5207; one server pair at a time; the gates ran strictly sequentially; every harness kills its own server
in a finally; the one server that outlived its harness (pid 7192 on 5207) was identified by command line
AND parent process before being killed. The HEAD tree was served from `%TEMP%/vr8head` (git archive) and
`%TEMP%/vr8rev` and `%TEMP%/vr8full` held the reverse-apply and full-apply checks; all three deleted.

**Deviation I have to declare.** Ten reused round-7 harnesses have their output path hardcoded to
`verify-r7/primary`. Their `.log` files went to `verify-r8/primary` as intended, but their own artifacts
**overwrote the round-7 copies**: `gaps-s38-4x.json`, `cache/CACHE-BREAKDOWN.json` and `.md`,
`blink/*.png` and `blink/REPORT.json`, `histogram/*`, `s44/s44-probe.json`, the `throw-*.json` files,
the `warm*.json` files and `demandreal-r8.json`. The round-7 numbers those files carried are quoted
verbatim in `verify-r7/VERDICT.md`, and `lru-new.json` (md5 `c975da69ff6e064e9fe3853548cc81f9`),
`ghostpath-*.json`, `frame-census.json` and `commands.json` of round 7 are untouched. I should have
copied the harnesses and repointed them first.

Failed attempts, retained: `evictclock2.mjs` on the r7 tree (the prime drains it below the measurement
floor); `budgetstall.mjs` with a constant clock offset (shifts `t0` and the deadline together and stalls
nothing); the first `_probe-s44` invocation inside `gates8a.sh` (empty log); `nvh-17` (silent startup
death, 2-line log); the first `_qa-lavabounce` invocation (its default port 5199 had no server).

## Next action

Close MAJOR 1 at `js/xlplay.js:1935-1967` — the smallest honest close is to build a queued one-shot
synchronously on the paint that actually asks for it, so the direct-blit fallback is unreachable on a
demanded frame — then re-run `primary/budgetstall.mjs` with `PLAYMS=250` and the growing offset, where
the pass condition is that `cam3750-f88` keeps `disp [38,35]` under the stall. In parallel, fix the five
documentation defects in MAJOR 2. Nothing else in the tree needs another round: items 1-7 and 9-12 are
green with controls that fire, and the round-7 blocker is closed on the property, not the rate.
