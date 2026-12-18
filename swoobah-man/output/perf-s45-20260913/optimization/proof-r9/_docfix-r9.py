import io, os
p = os.path.join(os.path.dirname(__file__), '..', 'REVISIT-BOUND.md')
s = io.open(p, encoding='utf-8', newline='').read()
subs = []

subs.append((
"""before being written down (`node` over `verify-r7/primary/gaps-s38-4x.json` and `lru-new.json`).
""",
"""before being written down (`node` over `verify-r7/primary/gaps-s38-4x.json` and `lru-new.json`).

Corrected again in **round 9 (2026-09-14)** against `verify-r8/VERDICT.md` MAJOR 2, which found five
defects in the round-8 version: §1 called a DERIVED figure "measured DIRECTLY" one section above the
correction that existed to remove exactly that; §3.1, §3.2 and §4 quoted draw counts from three
different runs without saying so; §3.2 computed with a hard `windows = 3` that §3.1 itself says
adapts, and which DID adapt on the verifier's machine; and every line reference into `js/xlplay.js`
was stale. **WHICH RUN EVERY NUMBER COMES FROM IS NOW NAMED IN THE SENTENCE THAT USES IT**, and every
line reference below was re-read off the round-9 tree (`js/xlplay.js`
md5 `7a121a8ef1437e04c408b7e9e49d510a`) — they move on every patch, so treat them as of that md5.

**One warning about the raw files.** Round 8's verifier reused ten round-7 harnesses whose output
paths were hardcoded, so `verify-r7/primary/gaps-s38-4x.json` on disk today holds the **round-8** run,
not round 7's. Round 7's figures survive only as quoted in `verify-r7/VERDICT.md`, and they are
labelled as quotes below. (Round 9 copied every harness it reused into `optimization/proof-r9/` and
repointed its output first, which is why this note can still be checked against both.)
"""))

subs.append((
"""93 MB/s) that is 170 / 93 = **1.83 s**, which is what the game showed. That 1.83 s is the only
eviction threshold on this game ever measured DIRECTLY — and it was measured on the pre-r2 light
layer, which no longer exists.""",
"""93 MB/s) that is 170 / 93 = **1.83 s**, which is what the game showed.

**1.83 s is DERIVED, not measured** (verify-r8 MAJOR 2a). It is `BUDGET / trafficRate` on the same
census arithmetic as §2.1, and §2.1's own table has always labelled it that way; this section used to
call it "the only eviction threshold ever measured DIRECTLY", which contradicted §2.1 one section
later. **The OBSERVATION was 1.7 s** — the in-game consequence in the table above, "evicts the 7.5 MB
rope sheets within the first 1.7 s", seen on the pre-r2 light layer, which no longer exists. So what
this game has ever directly observed is one eviction at about 1.7 s on a code path that is gone, and
1.83 s is the arithmetic that matched it."""))

subs.append((
"""game-clock gap. Checkable without a clock at all. The verifier's own 9 s run at desktop-4× confirms
it: 12 of 12 sheets, 2176 draws, **game median 50.0 ms and wall median 50.0 ms on every one of the
12 sheets**, 3 windows, 3 touched paints (`verify-r7/primary/gaps-s38-4x.json`). Round 6 measured
66.6 ms medians on 8 of 12 sheets, 933 game / 832 wall gaps over 64 ms; round 7 leaves 22 game and
31 wall, a fall of about 96 %.""",
"""game-clock gap. Checkable without a clock at all.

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
point of §3.1."""))

subs.append((
"""`3 × paintInterval ≤ 64 ms` needs a paint interval of **21.3 ms**. Measured touched-paint interval at
desktop-4× on the bench machine, re-derived by me from the verifier's raw frame stamps
(`gaps-s38-4x.json`, n = 419 intervals over 420 touched paints):""",
"""**`windows` IS NOT 3. It is `ceil(sheets / batch)`, and `batch` adapts** (verify-r8 MAJOR 2c) — §3.1
says so and the code does it: `js/xlplay.js:4116-4117` sizes `batch` from the measured inter-touch
game gap, `:4124` derives `windows` from the batch actually drawn. The arithmetic below therefore
computes `windows × paintInterval` **at windows = 3, which is the shipped roster's value at a 16 ms
cadence and the WORST case of the adaptation**, not a constant: when frames get slower `batch` grows,
`windows` falls to 2 or 1, and the product shrinks back. Run B is the demonstration — 8.54 draws per
touched paint is a batch well above 4 for much of that run — and the round-8 verifier's reading of it
is right: **§3.2 as written was pessimistic as well as inconsistent with §3.1.**

`3 × paintInterval ≤ 64 ms` needs a paint interval of **21.3 ms**. Touched-paint interval at
desktop-4×, **run A** (round 7, 60.24 Hz display), re-derived from that run's raw frame stamps as they
stood then, n = 419 intervals over 420 touched paints. Run A's own draw density is 2176 / 420 =
**5.18 draws per touched paint**, which is NOT the 4.02 in §4 — that is run C, a different and shorter
run, and a steady-state counter that excludes the warm-up window:"""))

subs.append((
"""So: **the bound holds to roughly P73 of real cadence at desktop-4×, not through P95.** At P95 the
revisit is 3 × 33.6 = **100.8 ms**; at the median it is 50.1 ms, which is the median the table in
§3.1 shows.""",
"""Run B for comparison, and deliberately NOT mixed into the table above: P50 touched-paint interval
**34.2 ms**, double run A's, with per-sheet revisit medians still **45.9–50.0 ms game / 46.7–49.7 ms
wall** — because `windows` fell as the cadence fell.

So: **the bound holds to roughly P73 of real cadence at desktop-4× on run A, not through P95.** At
run A's P95 the revisit is 3 × 33.6 = **100.8 ms** if `windows` stays 3; at the median it is 50.1 ms,
which is the median the run-A table in §3.1 shows. On run B, where `windows` did adapt, the measured
revisit medians did not degrade with the cadence at all."""))

subs.append((
"""- `js/xlplay.js:3934` `TOUCH_PER_CADENCE` 3 → 4, and `:3981` the window count is now DERIVED from the
  batch actually drawn (`ceil(12/4) = 3` disjoint windows). Round 6 drew a batch of 4 on a stride of
  3, so indices 0/3/6/9 were touched twice a cycle and the other eight once every four paints — the
  66.6 ms median. The steady-state draw count per paint is UNCHANGED at 4 (r6: 498 draws / 123 touched
  paints = 4.05; r7: 486 / 121 = 4.02). A partition bug, not a budget increase.
- `js/xlplay.js:3993` the window advances on a CURSOR, one step per touched paint, instead of
  `slot % windows`.""",
"""- `js/xlplay.js:4055` `TOUCH_PER_CADENCE` 3 → 4, and `:4124` the window count is now DERIVED from the
  batch actually drawn (`ceil(12/4) = 3` disjoint windows at the shipped batch). Round 6 drew a batch
  of 4 on a stride of 3, so indices 0/3/6/9 were touched twice a cycle and the other eight once every
  four paints — the 66.6 ms median. The steady-state draw count per paint is UNCHANGED at 4 — and that
  pair of numbers is **RUN C, the round-6-against-round-7 counters over a shorter window**, neither run
  A nor run B: r6 498 draws / 123 touched paints = 4.05; r7 486 / 121 = **4.02**. A partition bug, not
  a budget increase. Run C's 4.02, run A's 5.18 and run B's 8.54 do not contradict each other — they
  are three cadences on two displays, and the batch adapts to the cadence by design (verify-r8
  MAJOR 2b: the three figures were being quoted as if they were one run).
- `js/xlplay.js:4136` the window advances on a CURSOR, one step per touched paint, instead of
  `slot % windows`."""))

subs.append((
"""else — it is now labelled as one in `js/xlplay.js:3935` —""",
"""else — it is now labelled as one in the docblock at `js/xlplay.js:4056-4073`, over the constant at
`:4074` —"""))

subs.append((
"""**Keep `TOUCH_REVISIT_MS = 64` and call it what it is.** The source now says so
(`js/xlplay.js:3935`): a batch-sizing target that keeps the roster covered every ~3 touched paints,
with no wall-clock cliff at 64 ms and no measured eviction anywhere near it.""",
"""**Keep `TOUCH_REVISIT_MS = 64` and call it what it is.** The source now says so
(`js/xlplay.js:4056-4073`, over the constant at `:4074`): a batch-sizing target that keeps the roster
covered every `windows` touched paints, with **no wall-clock cliff at 64 ms OBSERVED — inside 15 s, on
one desktop machine, at 4× — and no measured eviction anywhere near it**. Unmeasured is not absent: a
longer horizon, another machine and the phone are all unmeasured, and the source comment now carries
that hedge instead of the absolute it used to state (verify-r8 MAJOR 2d)."""))

subs.append((
"""- **Coverage is not residency.** `warmCovered 12` proves 12 distinct touch DRAWS, and the verifier
  measured that 4 of those 12 first draws really do 20–133 ms of decode work — so the warm-up is not
  free — but whether it removes a later first-use cost in play is still unmeasured
  (verify-r7 item 12: the game drew no rope or hit sheet in 9 s, so the on-vs-off first-use
  comparison had an empty population on both sides).""",
"""- **Coverage is not residency — CLOSED AS NOT PROVEN** (verify-r8's ruling on verify-r7 item 12; the
  source docblock at `js/xlplay.js:4056-4073` now says the same thing). The evidence has been
  asymmetric for three rounds and waiting will not change it. The COST is proven: 4 of the 12 first
  warm touch draws do 20–133.2 ms of real decode work at 4× (`verify-r7/touchcost-on.json`). The
  BENEFIT is not reachable by any harness run so far, because no eviction happens inside the 15 s
  window anyone has measured — on a touched sheet or on a never-touched control (§2.2). The mechanism
  demonstrably pays and has never been shown to earn. That is a documented insurance premium, not an
  open question. Reopening it needs a harness that FORCES a byte-pressure eviction and times the first
  blit after it; until someone writes one, `TOUCH_REVISIT_MS` stays at 64 as the batch-sizing target
  it now says it is."""))

for a, b in subs:
    if s.count(a) != 1:
        raise SystemExit('MISS %d: %r' % (s.count(a), a[:70]))
    s = s.replace(a, b)
io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('REVISIT-BOUND.md updated, %d substitutions' % len(subs))
