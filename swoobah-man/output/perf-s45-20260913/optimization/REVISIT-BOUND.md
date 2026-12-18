# The resident-touch REVISIT BOUND — what is derived, what is measured, and what 64 ms actually is

Rewritten in round 8 (2026-09-14) against `verify-r7/VERDICT.md` item 5 and item 15, which found two
false claims in the round-7 version of this note: the 9.5 s LRU horizon of §2 was **derived, not
measured**, and the touched-paint cadence of §3.2 was wrong on the bench machine. Both are corrected
here from the verifier's own runs, and both numbers below were re-derived from its raw JSON by me
before being written down (`node` over `verify-r7/primary/gaps-s38-4x.json` and `lru-new.json`).

Corrected again in **round 9 (2026-09-14)** against `verify-r8/VERDICT.md` MAJOR 2, which found five
defects in the round-8 version: §1 called a DERIVED figure "measured DIRECTLY" one section above the
correction that existed to remove exactly that; §3.1, §3.2 and §4 quoted draw counts from three
different runs without saying so; §3.2 computed with a hard `windows = 3` that §3.1 itself says
adapts, and which DID adapt on the verifier's machine; and every line reference into `js/xlplay.js`
was stale. **WHICH RUN EVERY NUMBER COMES FROM IS NOW NAMED IN THE SENTENCE THAT USES IT**, and every
line reference below was re-read off the round-9 tree (`js/xlplay.js`
md5 `7a121a8ef1437e04c408b7e9e49d510a` at the time) — they move on every patch, so treat them as of that md5.

Re-read in **round 11 (2026-09-15)** against `verify-r10/VERDICT.md` finding 8, which is the third
round this note has sat OUTSIDE the deliverable: it was untracked and therefore not in
`full-vs-head-r10.diff`, so that diff did not reconstruct the working tree. It is in
`diff/full-vs-head-r11.diff` this round (`git add -N`, nothing committed), and that is the fix to
finding 8. Nothing in the substance below changed — round 11 did not touch the resident touch
(`TOUCH_PER_CADENCE`, `TOUCH_MAX_PER_PAINT`, `TOUCH_CADENCE_MS`, `TOUCH_REVISIT_MS`, `touchResident`
and its window cursor are byte-identical in `diff/task-only-r11.diff`) — but every `js/xlplay.js`
line reference below was **stale again**, because round 10 and round 11 both added lines above them.
They are re-read off the round-11 tree, `js/xlplay.js` md5 `eaabec481f08fa5dd58f853121325ef9`, and
they will move again on the next patch; treat them as of that md5. The old numbers are unchanged and
still come from the runs named in each sentence.

Re-read in **round 13 (2026-09-15)** against `verify-r12/VERDICT.md` finding 9, which found that the
round-12 paragraph here CLAIMED the line references had been re-read and they had not (the
`TOUCH_PER_CADENCE`, batch-sizing, window-count and warming references all pointed at other code),
and that line 35 shipped the literal placeholder `md5 <MD5>` for the fourth
round running. Round 13 does not touch the resident touch either — `TOUCH_PER_CADENCE`,
`TOUCH_MAX_PER_PAINT`, `TOUCH_CADENCE_MS`, `TOUCH_REVISIT_MS`, `touchResident` and its window cursor
do not appear in `diff/task-only-r13.diff` at all. **Every reference below is now GREPPED, not
transcribed**, off `js/xlplay.js` md5 `a3ede3a5d6ca78d48c2cb6d6d68e81be`: `TOUCH_PER_CADENCE` is at `:5016`, the batch sizing at
`:5078`, the derived window count at `:5085`, the warming flag at `:5094`, and the census's touch block
at `:7486`. They will move on the next patch that adds a line above them — that is the defect this
paragraph keeps re-learning, so the numbers below are given WITH the symbol name and the md5 they were
read at, and a reader should grep the symbol rather than trust the number. The old numbers are unchanged and still come from the runs named
in each sentence. Round 12 also removes one thing this note does NOT depend on but which used to
share its pipe: the display cache no longer calls `exportSprite`, so no display record passes
through `TOUCH_LABEL` any more — it never matched one (`^(dead|live) rope |^player (hot )?hit `),
so the resident-touch roster is the same 12 sheets it has always been.

ONE round-11 measurement belongs here, because it is the same class of claim this note exists to
police. §2 says the decode LRU could not be made to evict inside any 15 s window anyone has measured,
and that the touch's BENEFIT has never been shown. Round 11 measured a different population aging in
the same tree and it is not slow at all: with exact-width display records (round 10's design) the
DISPLAY cache churns continuously on an idle board — `builtEver` climbs about **7 records a second**
at 1x with no round running (`proof-r11/netidle-new.log`: 63 → 262 over 27.6 s), because a walking
figure crosses more integer widths than the per-sheet cap holds. That is a cost finding about the
display cache, not about the touch, and it is stated here only so the two aging stories are not
confused: the DECODE LRU is the one that could not be made to evict; the DISPLAY LRU evicts all day.

**One warning about the raw files.** Round 8's verifier reused ten round-7 harnesses whose output
paths were hardcoded, so `verify-r7/primary/gaps-s38-4x.json` on disk today holds the **round-8** run,
not round 7's. Round 7's figures survive only as quoted in `verify-r7/VERDICT.md`, and they are
labelled as quotes below. (Round 9 copied every harness it reused into `optimization/proof-r9/` and
repointed its output first, which is why this note can still be checked against both.)

**The one-line answer.** `TOUCH_REVISIT_MS = 64` stays, as a **BATCH-SIZING TARGET** and nothing
else — it is now labelled as one in the `TOUCH_REVISIT_MS` docblock — because the eviction horizon it was
nominally protecting against could not be reached at all in 15 s at 4×, while the wall-clock
periodicity it appears to promise does not exist by construction.

## 1 · What the decode cache actually ages on: BYTES, not time

`output/perf-s45/spike/SPIKE-HUNT.md` §2 measured the per-canvas decoded-image cache on the bench
(`tools/s45/_decode-budget.mjs`, 4×):

| measured | value |
|---|---|
| budget | 24 sheets × 7.5 MB drawn once, the oldest 2 re-decode = the canvas keeps **~170 MB** decoded |
| persistence with NO traffic | a warm 64×64 touch "survives **3 s idle**, a canvas resize, **150 MB** of other sheets, 60 frames of a 16 MB plate" |
| pressure that DID evict | 100 frames with the light layer re-uploaded every 3rd frame = 33 × 4.68 = **155 MB** → the warmed sheet is gone (71 / 62 ms again) |
| in-game consequence (pre-r2) | "evicts the 7.5 MB rope sheets **within the first 1.7 s**" |

So eviction is an LRU over a byte budget, and elapsed time only matters through the traffic it
carries: `horizon = BUDGET / trafficRate`. At the pre-r2 rate (155 MB / 100 frames at 60 Hz =
93 MB/s) that is 170 / 93 = **1.83 s**, which is what the game showed.

**1.83 s is DERIVED, not measured** (verify-r8 MAJOR 2a). It is `BUDGET / trafficRate` on the same
census arithmetic as §2.1, and §2.1's own table has always labelled it that way; this section used to
call it "the only eviction threshold ever measured DIRECTLY", which contradicted §2.1 one section
later. **The OBSERVATION was 1.7 s** — the in-game consequence in the table above, "evicts the 7.5 MB
rope sheets within the first 1.7 s", seen on the pre-r2 light layer, which no longer exists. So what
this game has ever directly observed is one eviction at about 1.7 s on a code path that is gone, and
1.83 s is the arithmetic that matched it.

## 2 · The horizon on the current tree: DERIVED 9.5 s, MEASURED > 15 s

### 2.1 The derivation, labelled as one

`proof-r7/traffic-r7.mjs` (own server, headed Chrome, real round, 10 s, layer census × surface bytes;
`proof-r7/traffic-new-r7.json`) divides the ~170 MB budget by the measured light-layer traffic:

| run | layer surface | uploads/s | traffic | horizon = 170 MB / traffic |
|---|---|---|---|---|
| 1× | 1568×746 = 4.46 MB | 0.7 | 3.12 MB/s | 54.5 s **(DERIVED)** |
| 4× | 1568×746 = 4.46 MB | 4.0 | 17.83 MB/s | 9.5 s **(DERIVED)** |
| SPIKE-HUNT reference (pre-r2) | 4.68 MB | 19.8 | 93 MB/s | 1.83 s (derived; matched the observed 1.7 s) |

This is arithmetic on a census, not an observation of an eviction, and **its denominator counts the
path-light layer only** — the plate, the ghost clip sheets and the one-shot display copies also
occupy the same budget. Round 7 printed the 9.5 s figure as "measured". It was not. Both verifiers
were right to reject that, and the sentence is gone.

### 2.2 The direct measurement (verify-r7 item 15, `primary/lru.mjs` → `lru-new.json`)

`?touch=off`, one hand-made 64×64 destination-over touch of `player hit U` at t0, then a real 256×256
draw of that sheet **and of a never-touched control sheet** at t = 2/5/8/10/12/15 s, with a live round
at CPU rate 4:

| t (s) | touched sheet draw | never-touched control draw |
|---|---|---|
| 2 | 0.2 ms | 0.1 ms |
| 5 | 0 ms | 0.1 ms |
| 8 | 0 ms | 0 ms |
| 10 | 0 ms | 0 ms |
| 12 | 0 ms | 0 ms |
| 15 | 0.1 ms | 0 ms |

**No eviction was reachable at all inside 15 s, on either sheet.** A re-decode of one of these sheets
costs 55–85 ms at 4× (measured in `SPIKE-HUNT.md` and again in round 7's warm-up), so a 0–0.2 ms draw
is proof the pixels were still resident. Consequences, stated plainly:

- On this machine the horizon is **> 15 s**, so the 64 ms constant is **> 200× conservative**, not the
  148× round 7 claimed from its own derived figure.
- The never-touched control was no worse than the touched sheet, so **this run measured no benefit
  from the residency either**. It bounds the downside (the touch cannot be load-bearing against an
  eviction that does not happen in 15 s); it does not prove the mechanism is useless on a machine
  with real memory pressure, and it does not measure the phone.
- 15 s is the window the harness covers, not a ceiling on the horizon. Anyone who needs the real
  number must force the eviction (byte pressure), not wait for it.

## 3 · The bound that is checkable, and the cadence that is not

The touch cannot promise wall-clock periodicity, because it only runs when the page paints:

    revisitGap = windows × paintInterval          windows = ceil(sheets / batch)

That is the whole design in one line. A schedule cannot close a gap the paint cadence does not offer —
if the main thread does not paint for 87 ms, NO schedule touches anything for 87 ms.

### 3.1 Structural — this part holds, and it is what round 7 fixed

Every sheet is revisited within `windows` TOUCHED PAINTS (3 at the shipped roster), and `windows`
shrinks automatically when frames get slower, because `batch` is sized from the measured inter-touch
game-clock gap. Checkable without a clock at all.

**RUN A — the round-7 verifier, desktop-4×, 9 s, on a 60.24 Hz display** (quoted from
`verify-r7/VERDICT.md` items 5 and 15; that run's raw JSON has since been overwritten): 12 of 12
sheets, **2176 draws**, game median 50.0 ms and wall median 50.0 ms on every one of the 12 sheets,
`windows` 3, 3 touched paints. Round 6 measured 66.6 ms medians on 8 of 12 sheets, 933 game / 832
wall gaps over 64 ms; run A leaves 22 game and 31 wall, a fall of about 96 %.

**RUN B — the round-8 verifier, desktop-4×, 9 s, on a 238 Hz display**
(`verify-r7/primary/gaps-s38-4x.json` as it stands today, re-derived by me: `frames` 255, `rows` 2178,
`touchAfter.totalDraws` 2190, `touchAfter.windows` 3 at the end of the run): 12 of 12 sheets again,
**2178 draws over 255 touched paints = 8.54 draws per touched paint**, per-sheet game medians 50.0 /
wall 49.5–49.7, 206 game and 242 wall gaps over 64 ms. Same structural claim, a very different
machine: run B's touched-paint cadence is twice as slow and its batch is correspondingly bigger, and
the revisit medians land in the same place anyway. That is the adaptation working, and it is the
point of §3.1.

### 3.2 Wall-clock — the honest version of the sentence round 7 got wrong

**`windows` IS NOT 3. It is `ceil(sheets / batch)`, and `batch` adapts** (verify-r8 MAJOR 2c) — §3.1
says so and the code does it: `js/xlplay.js:5078` (`var batch = Math.min(TOUCH_MAX_PER_PAINT, ...)`) sizes `batch` from the measured inter-touch
game gap, `:5085` derives `windows` from the batch actually drawn. The arithmetic below therefore
computes `windows × paintInterval` **at windows = 3, which is the shipped roster's value at a 16 ms
cadence and the WORST case of the adaptation**, not a constant: when frames get slower `batch` grows,
`windows` falls to 2 or 1, and the product shrinks back. **What run B actually RECORDS is
`touchAfter.windows` 3 and `touchAfter.batch` 4** (`verify-r7/primary/gaps-s38-4x.json`, the only
evidence §3.2 cites — verify-r9 finding 10): those are the values at the END of run B, and the
adaptation during it is INFERRED from the draw density (8.54 draws per touched paint against a batch
of 4), not observed. With that correction the round-8 verifier's reading still stands: **§3.2 as
written was pessimistic as well as inconsistent with §3.1** — but the inference is labelled as one.
Observing the adaptation needs `windows`/`batch` sampled DURING a run, which no harness does yet.

`3 × paintInterval ≤ 64 ms` needs a paint interval of **21.3 ms**. Touched-paint interval at
desktop-4×, **run A** (round 7, 60.24 Hz display), re-derived from that run's raw frame stamps as they
stood then, n = 419 intervals over 420 touched paints. Run A's own draw density is 2176 / 420 =
**5.18 draws per touched paint**, which is NOT the 4.02 in §4 — that is run C, a different and shorter
run, and a steady-state counter that excludes the warm-up window:

| clock | P50 | P73 | P95 | P99 | max | intervals over 21.3 ms |
|---|---|---|---|---|---|---|
| wall | 16.7 | 17.2 | **33.6** | 33.8 | 83.2 | **113 of 419 (27 %)** |
| game | 17.2 | 17.7 | 35.8 | 36.0 | 81.0 | 126 of 419 (30 %) |

Run B for comparison, and deliberately NOT mixed into the table above: P50 touched-paint interval
**34.2 ms**, double run A's, with per-sheet revisit medians still **45.9–50.0 ms game / 46.7–49.7 ms
wall** — because `windows` fell as the cadence fell.

So: **the bound holds to roughly P73 of real cadence at desktop-4× on run A, not through P95.** At
run A's P95 the revisit is 3 × 33.6 = **100.8 ms** if `windows` stays 3; at the median it is 50.1 ms,
which is the median the run-A table in §3.1 shows. On run B, where `windows` did adapt, the measured
revisit medians did not degrade with the cadence at all. Round 7's note claimed "P50 15.2, P95 20.3, max 30.6 ms … the bound holds through P95 of
real cadence" from its own earlier run; on the verifier's machine that is false by 13 ms at P95, and
the claim is withdrawn.

What survives the correction is the attribution, which is the load-bearing part: of the 31 wall gaps
over 64 ms, **22 exceed 64 ms in the game clock, and 22 of 22 carry a paint interval above 21.3 ms
inside them — 0 are schedule-attributed, `worstSchedule: null`.** Every miss is a cadence stall, and
no schedule can remove a stall.

## 4 · What round 7 changed to earn §3.1

- `js/xlplay.js:5016` `TOUCH_PER_CADENCE` 3 → 4, and `:5085` the window count is now DERIVED from the
  batch actually drawn (`ceil(12/4) = 3` disjoint windows at the shipped batch). Round 6 drew a batch
  of 4 on a stride of 3, so indices 0/3/6/9 were touched twice a cycle and the other eight once every
  four paints — the 66.6 ms median. The steady-state draw count per paint is UNCHANGED at 4 — and that
  pair of numbers is **RUN C, the round-6-against-round-7 counters over a shorter window**, neither run
  A nor run B: r6 498 draws / 123 touched paints = 4.05; r7 486 / 121 = **4.02**. A partition bug, not
  a budget increase. Run C's 4.02, run A's 5.18 and run B's 8.54 do not contradict each other — they
  are three cadences on two displays, and the batch adapts to the cadence by design (verify-r8
  MAJOR 2b: the three figures were being quoted as if they were one run).
- `js/xlplay.js:5094` (`var warming = touchWarmRemaining > 0`, the head of that block) the window advances on a CURSOR, one step per touched paint, instead of
  `slot % windows`. A frame longer than `TOUCH_CADENCE_MS` skipped a slot index and with it a whole
  window. The cursor is game-clock-driven state and reads no wall time, so a pinned or replayed clock
  produces the identical sequence.

## 5 · The constant, and the trade if anyone wants to move it

**Keep `TOUCH_REVISIT_MS = 64` and call it what it is.** The source now says so in the `TOUCH_REVISIT_MS` docblock: a batch-sizing target that keeps the roster
covered every `windows` touched paints, with **no wall-clock cliff at 64 ms OBSERVED — inside 15 s, on
one desktop machine, at 4× — and no measured eviction anywhere near it**. Unmeasured is not absent: a
longer horizon, another machine and the phone are all unmeasured, and the source comment now carries
that hedge instead of the absolute it used to state (verify-r8 MAJOR 2d). Nothing is gained by
tightening it, and tightening costs draws per paint at load time, where the draws are first decodes.

If a future round wants to spend LESS on residency, the headroom is large but it is now bounded by
what we do NOT know:

- A target derived from the only OBSERVED cliff (1.7 s, on a light layer that no longer exists —
  1.83 s is that observation's arithmetic, `BUDGET / trafficRate`, never a stopwatch reading; §1)
  with a 4× safety factor would be ~450 ms, i.e. one 64×64 draw a paint instead of four.
- A target derived from the > 15 s non-observation would be looser still — and that is exactly why it
  should not be derived from it. "No eviction in 15 s" on one machine is not a budget on every
  machine; the phone was not measured, and §2.2's control also failed to show the mechanism paying
  for itself.
- So: the cheap change is available, the evidence to justify it is not. Re-deriving the constant
  needs a harness that can FORCE an eviction and time the first blit after it — the same harness
  verify-r7 item 12 asks for.

## 6 · Residuals, stated plainly

- **No hard wall-clock bound exists and this note claims none.** What is claimed: 0
  schedule-attributed misses, and every remaining miss carries a paint interval above `bound /
  windows` inside it.
- 4 of the 74 over-64 gaps in round 7's middle run were schedule-attributed from a transient
  re-partition: when `batch` adapts (4 → 6 → 4) a label changes window and can be skipped once.
  0 of 2140 in the final run and 0 of 2176 in the verifier's. Fixable only by pinning the partition,
  which would cost the adaptive degradation that protects the stall case.
- The touch's worst single paint at 4× is a LOAD-time cost, not a round cost: 12 first decodes of
  1536×1280 sheets at 55–85 ms each, drawn 3 a paint (`touch.maxMs` 133.4–165.7 ms measured by the
  verifier, both before the round starts; HEAD pays the same decodes at first use).
- **Coverage is not residency — CLOSED AS NOT PROVEN** (verify-r8's ruling on verify-r7 item 12; the
  source `TOUCH_REVISIT_MS` docblock now says the same thing). The evidence has been
  asymmetric for three rounds and waiting will not change it. The COST is proven: 4 of the 12 first
  warm touch draws do 20–133.2 ms of real decode work at 4× (`verify-r7/touchcost-on.json`). The
  BENEFIT is not reachable by any harness run so far, because no eviction happens inside the 15 s
  window anyone has measured — on a touched sheet or on a never-touched control (§2.2). The mechanism
  demonstrably pays and has never been shown to earn. That is a documented insurance premium, not an
  open question. Reopening it needs a harness that FORCES a byte-pressure eviction and times the first
  blit after it; until someone writes one, `TOUCH_REVISIT_MS` stays at 64 as the batch-sizing target
  it now says it is.
