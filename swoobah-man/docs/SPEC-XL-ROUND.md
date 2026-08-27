# SPEC — `js/xlround.js`, the XL round module

Written by the orchestrator, session 22 (2026-08-24), after Tim closed the three open calls
from HANDOFF SESSION 21 §9. This spec is the acceptance contract: the maker builds to it, the
verifier judges against it, and nothing in it may be softened by the maker.

It sits on top of `js/xlmath.js` (`window.SwoobahXL`) — which is settled, gated and NOT to be
edited — and mirrors the sealed-at-accept shape of `js/round.js`.

---

## 0 · Tim's three rulings, 2026-08-24

| call | ruling |
|---|---|
| **THE RELIGHT** | **The board lights up again and you KEEP your multiplier.** A cleared board refills; the meter carries straight on. This is the only remaining source of ceiling, so the 5000x cap at rung 2438 (~5.7 boards) becomes genuinely reachable and stays in the lobby. |
| **THE ROPE** | **It falls on dot 10 and stays, but it does not take you until the meter reads at least 1.00x.** Exactly Tim's spec — you see it early and can position yourself — with the crash property that the earliest cash-out is your stake back, never a loss. The dot-10 0.23x trap is closed. |
| **THE ROPE POSITION** | Tim: *"het touw moet random spawnen"*. Uniform over the legal ring positions, drawn from the sealed tape. |

## 0b · A correction to HANDOFF §7 — measured, not assumed

The handoff says 158 legal rope positions (55/55/24/24) of which four are tunnel mouths that
should be excluded down to 154. **Both halves are wrong, and the correction removes a decision.**

Measured directly from `characterpacman/route-xl-tim-57x29.json` — a legal rope cell is a border
cell of the 57x29 movement grid that is NOT itself a lane and touches EXACTLY ONE lane cell:

```
legal rope positions: 154
by edge {"top":55,"bottom":55,"left":22,"right":22}
grab cells WITHOUT a dot: (none)
BORDER LANE CELLS (tunnel mouths in 57x29): [[0,13],[56,13],[0,14],[56,14],[0,15],[56,15]]
```

- The number is **154**, not 158 — the columns carry 22 each, not 24.
- The tunnel mouths are **six** cells, not four, and they are **lanes**, so they were never
  candidates. The "free escape from inside the tunnel" cannot occur and needs no exclusion rule.
- All 154 grab cells carry a dot or a power pellet, so the rope is always reachable from a cell
  the player has a reason to stand on.

WARNING: **`tunnel_cells` in that JSON is in the 40x22 STONE space (`[[0,10],[39,10],[0,11],[39,11]]`),
not the 57x29 movement space.** Do not read tunnel coordinates from that key. Derive them as the
border lane cells, as above.

## 0c · The board's real edible count

`counts` says `dots: 466, power: 4`. The dot layer holds **466 `o` plus 4 `O` = 470 edible
squares**. SESSION 21's arithmetic ("board = 466 dots", "426 game dots") counts the 466 only.
**Ruling for this module: a power pellet is NOT a rung.** Eating one fires the bonus (still
unspecified — HANDOFF §9.3) and does not advance the ladder, so the money arithmetic in SESSION 21
stands unchanged: 466 rungs a board, 40 of them the run-up on board one.

---

## 1 · What this module is

`window.SwoobahXLRound` — a classic script, no build, works from `file://`, BigInt only in the
money path, self-contained. It owns the round state machine and NOTHING else: it does not draw,
it does not know where the player is standing, it does not own the maze. It is handed "a dot was
eaten" and it answers what that dot did.

Load order in `boardxl.html`: `js/xlmath.js` then `js/xlround.js` then the board scripts.

## 2 · THE SEALED TAPE — the load-bearing requirement

> **At bet acceptance the entire round is decided. Nothing after that may consult the player's
> position, direction, speed, or any input other than "eat" and "grab the rope".**

The round can run to rung 2438 through thousands of dots, so the tape cannot be a pre-generated
array. It is a **counter-based deterministic stream**:

```
u(i) = PRF(serverSeed, DOMAIN, i)   ->  a BigInt in [0, 2^32)
```

- `serverSeed` is 32 bytes minted at accept; its SHA-256 is published at accept and the seed
  itself is revealed at settle, exactly as `round.js` does it.
- `i` is the **dot counter** — 1 for the first dot eaten, 2 for the second — and it advances
  **only** when a dot is consumed. Never on a frame, never on a step, never on a turn.
- `DOMAIN` is a domain-separation tag so that separate streams cannot alias. Four tags exist:
  - `"seal"` — the run-up coin and the run-up death dot (drawn once each at accept)
  - `"dot"` — the game-phase per-dot outcome
  - `"rope"` — the rope position
  - `"fake"` — the fake-bust schedule (**presentation only**)
- Implement the PRF with `crypto.subtle.digest('SHA-256', <input>)` and take the first four bytes
  big-endian. It is async; **pre-derive in blocks** (e.g. 256 draws at a time, refilled ahead of
  need) so `eatDot` itself stays synchronous. A synchronous `eatDot` is required — the caller is a
  frame loop.

  **THE INPUT LAYOUT — 52 bytes, and every width is load-bearing:**

  ```
  serverSeed(32) ‖ clientSeed(8) ‖ tag(8) ‖ counter(4)
  offset 0         offset 32       offset 40  offset 48
  ```

  ⚠️ **SESSION 22b correction — this said `seed ‖ tag ‖ counter`, 44 bytes, and the CLIENT SEED
  WAS MISSING.** The module published `clientSeedHex` while no derivation read it: three different
  client seeds on one server seed produced three byte-identical rounds. The client seed exists in
  every commit-reveal scheme for exactly one reason — to stop the operator grinding `serverSeed`
  candidates *before* publishing the hash — so **publishing a decorative one is worse than omitting
  it**, because it looks like the protection is there. It is now mixed in, and one server seed with
  three client seeds gives rung 10 / 12 / 17 at three different rope cells.

  **The client-seed field is fixed-width and ALWAYS PRESENT, and a seed of any other length is
  REFUSED, never padded.** That is what holds the tag at a constant offset, which is what stops
  `prf("do", 11)` aliasing `prf("do1", 1)`. A variable-length field re-opens that collision.

  ⚠️ **A published derivation that is not the implemented one is not provably fair, however correct
  the code is** — an outside verifier building from this text lays out 44 bytes, reproduces nothing,
  and concludes the receipts are forged. `_vero-xlround-probe.mjs` transcribes its expectations from
  THIS DOCUMENT by hand and never off the module, and it held this line RED until the text was
  fixed rather than adopting the module's answer. That is the correct behaviour and the reason the
  drift was caught at all: a verifier that reads the implementation cannot check the specification.

**The fake-bust stream must be provably unable to touch the money.** It has its own tag and its
own counter, and the gate proves it: the same `serverSeed` played with fake busts on and with
fake busts off must produce a byte-identical outcome.

## 3 · State

```js
{
  phase: {kind:'bet-entry'} | {kind:'runup'} | {kind:'game'} | {kind:'settled', outcome},
  balanceLamports, wagerLamports,          // BigInt, mirroring round.js
  dotsEaten,                                // total dots consumed this round
  runupRung,                                // 0..40, meaningful in 'runup'
  rung,                                     // ladder rung, meaningful in 'game'; 0 IS 1.00x
  boardsCleared,                            // relight counter, starts 0
  dotsLeftOnBoard,                          // 466 at accept, refilled to 466 on relight
  sealed: { survivesRunup, deathDot, ropeCell },   // decided at accept, never re-read from input
  rope: { dropped:bool, cell:[x,y]|null, live:bool },
  audit: { serverSeedHashHex, serverSeedHex, ... },
  history, outcome
}
```

## 4 · The round, step by step

**`commit(s)` — accept the bet.**
1. Reject unless `phase==='bet-entry'`, wager within `[MIN_WAGER, balance]`.
2. Mint `serverSeed`, publish its hash. Debit the stake **now**.
3. `sealed.survivesRunup = SwoobahXL.runupSurvives(u_seal_1)`.
4. `sealed.deathDot = SwoobahXL.runupDeathDot(u_seal_2)` — drawn **always**, so the draw count
   does not leak the outcome through timing; used only if `survivesRunup` is false.
5. `sealed.ropeCell = LEGAL_ROPE[ Number(u_rope_1 * 154n / 2^32) ]` — uniform over the 154.
6. `phase = 'runup'`, `runupRung = 0`, `dotsEaten = 0`, `boardsCleared = 0`, `dotsLeftOnBoard = 466`.

**`eatDot(s)` — one dot. Synchronous. Returns a small verb.**

⚠️ **SESSION 22 addition — `'stall'`.** A synchronous `eatDot` over an async PRF necessarily admits
"the draw has not landed yet", and this spec was silent on it. The maker chose to **fail closed**:
return `'stall'`, consume nothing, advance no counter, retry next frame — a dot half-eaten because a
digest was late would be a dot the player paid for and did not get. That is now the rule. The gate
must prove a stall cannot lose a dot, double-count one, desynchronise `dotsEaten` from
`dotsLeftOnBoard`, skip a relight, skip the rope drop, or move the sealed death onto another dot.

*In `runup`:*
1. `dotsEaten++`, `dotsLeftOnBoard--`.
2. If `!sealed.survivesRunup && dotsEaten === sealed.deathDot` then `settle(lost)`. Return `'bust'`.
   **This fires before any climb for that dot** — the death dot is the dot you die on, not the
   dot after.
3. Otherwise the monsters: with probability `RUNUP_GHOST_NUM/RUNUP_GHOST_DEN` (2%) drawn from
   the `"dot"` stream, `runupRung = SwoobahXL.runupCutTarget(runupRung)`; else
   `runupRung = min(runupRung + 1, 40)`. These cost nothing — the death is already sealed — so
   they are pure drama. Return `'runup-climb'` or `'runup-tik'`.
4. When `dotsEaten === ROPE_DROP_DOT (10)` then `rope.dropped = true`, `rope.cell = sealed.ropeCell`,
   `rope.live = false`. Emit `'rope-drop'`.
5. When `runupRung === 40` then `phase = 'game'`, `rung = 0` (which IS 1.00x), `rope.live = true`.
   Emit `'whole'`.

*In `game`:*
1. `dotsEaten++`, `dotsLeftOnBoard--`.
2. `o = SwoobahXL.outcomeFor(u_dot_i, rung)`.
3. `bust` then `settle(lost)`, return `'bust'`. `climb`/`cut` then `rung = SwoobahXL.rungAfter(rung, o)`.
4. If `rung >= SwoobahXL.capRung()` then `settle(won, cappedOut)`, return `'cap'`.
5. **RELIGHT:** if `dotsLeftOnBoard === 0` then `boardsCleared++`, `dotsLeftOnBoard = 466`,
   emit `'relight'`. **The rung is untouched.** The round does not end.

**`grabRope(s)` — the cash-out.**
- Rejected unless `phase === 'game'` (i.e. the meter is at 1.00x or better) **and**
  `rope.dropped`. In `runup` it returns `false` and emits `'rope-not-live'` — the visible-but-
  dead state Tim asked for.
- Settles at `SwoobahXL.multiplierBps(rung)` through `SwoobahXL.settleLamports`.

**`settle`** mirrors `round.js`: sets `outcome`, pushes history, reveals `serverSeedHex`,
`phase = {kind:'settled', outcome}`.

**`settle` IS SINGLE-SHOT, AND THAT IS A STRUCTURAL GUARANTEE (added 2026-08-27 after the
security audit).** Its first act is to refuse: a call on a state whose `phase.kind` is neither
`'runup'` nor `'game'` returns `false` and changes NOTHING — no second `outcome`, no second
history row, no second credit. Every public mutator that can settle (`grabRope`, `forfeitRound`)
propagates that real return value instead of assuming success.

**Why it exists.** Announcements are public: `subscribe()` hands every event to any listener, and
a listener may call any public mutator from inside the callback. Before this guarantee the round
announced a fatal Buster *before* it settled, so during that announcement the phase was still
`'game'` and `ropeIsLive()` was still true — a listener could call `grabRope()` inside the
announcement of its own death and be paid for a lost round, with the balance and the outcome
record then disagreeing. **Two independent defences now close it, deliberately overlapping:**
1. **ORDER:** every fatal path settles BEFORE it announces. A listener therefore observes
   `'buster'` with `phase.kind === 'settled'` and `outcome` already populated — presentation
   layers must not assume otherwise.
2. **THE GUARD:** the refusal above, which closes the whole class rather than the one instance —
   including the 5000x cap's forced settle, which had the same shape and was never named in the
   audit.
Neither defence alone is sufficient in the ledger sense: removing either one leaves a
self-consistent-but-wrong single settlement; removing both reproduces the original defect.

**What this means for `ropeIsLive`'s phase term.** That term is still correct and still load-
bearing for the DOT-10 TRAP (a cash-out in the run-up must not pay below the stake). It is no
longer the only thing standing between the game and a double settle: weakening `ropeIsLive` to
`rope.dropped` alone can no longer produce one, because the guard refuses the second call.
An assertion that expects a weakened `ropeIsLive` to yield a double settle is testing the OLD
contract and must be re-transcribed against this one.

## 5 · The fake busts — presentation only

⚠️ **SESSION 22 resolution.** The module emits real and fake as the **same** event one boolean apart
(`{type:'buster', fake, dot}`) rather than a separate `'fake-bust'` type — which is what this
section's hard rule actually requires, and a separate type would be incompatible with it. But the
boolean is in the payload, so **the presentation layer knows from frame one.**
**Indistinguishability can only be gated where the pixels are, and that gate does not exist yet.**
It is the single most important thing to carry into the render work.

Own stream, own counter, own tag. Proposed rate one per ~50 dots (about 9 scares a round against
0.6 real ones). The module exposes `fakeBustDue(s)` or emits a `'fake-bust'` event; it does not
change one bit of state that reaches `settle`. **Hard rule, from HANDOFF §6: indistinguishable
from a real one until the last moment** — the module must therefore expose the *same* event
shape for a fake as the presentation layer would build for a real approach, and it is the
presentation layer's job to keep them identical.

## 6 · RG-C5

Every timing, rate and threshold in this file is a **module constant**. No function that touches
the money takes a parameter derived from balance, stake, streak, session length or time of day.
`_qa-rgc5.mjs` exists in this repo and must stay green.

## 7 · THE GATE — `_qa-xl-round.mjs`

`node _qa-xl-round.mjs [rounds]`. It must prove, quoting real numbers:

1. **RTP is 96.000%** end-to-end through the ROUND MODULE — and **read off the LEDGER, not the
   outcome record.** For at least 8 strategies including at least three that react to what they see
   (cash after the second tik, cash on the first relight, cash at a target multiplier).
   **Every interval must state its width and the width must exclude 95% and 97%** — the
   `MAX_CI = 0.8pp` rule from SESSION 21 §5②. A wide interval is a gate measuring nothing.

   ⚠️ **SESSION 22 correction — "at least 300k rounds" was wrong and is withdrawn.** Round counts
   must be **sized per strategy from a pilot's variance**, because 300k and the 0.8pp width cap are
   not simultaneously satisfiable: the "ride to rung 300" rule has a measured per-round SD of
   **1.3430**, so a 99.9% half-width of 0.8pp needs **305,029** rounds and 0.4pp needs 1,220,115.
   300k is a floor, not a specification. And **"never cash" is unmeasurable in the relight world** —
   it pays 0 or the 5000x cap, SD ≈ 69, ±41pp at 300k — so the battery takes **bounded stopping
   rules only**.

   ⚠️ **AND THE LEDGER INVARIANT.** Reading `payoutLamports / wagerLamports` back off the outcome
   object is the module reporting on itself. A mutant that made `settle()` double-credit the balance
   on a rope cash-out left **all 51 assertions green**: record RTP 0.967005, real balance RTP
   **1.934010**. Assert `balanceAfter − balanceBefore === payout − wager` on **every round**, for
   every settle kind, and compute at least one RTP row from the balance.
2. **The tape is sealed.** Replay the same `serverSeed` with a completely different walking
   order / speed / pause pattern and get a byte-identical outcome. Then replay it with fake
   busts on and off and get a byte-identical outcome.
3. **The rope cannot pay below 1.00x.** Sweep every dot from 1 to 60 attempting a grab; assert
   that every grab before the meter reads 1.00x is REFUSED and every successful grab returns at
   least the stake. This is the direct test of Tim's ruling.
4. **The rope falls on dot 10 and stays**, at one of exactly the 154 legal cells, uniformly —
   chi-square over at least 100k rounds against 154 buckets — and never at a tunnel mouth.

   ⚠️ **SESSION 22 correction — the buckets are NOT exactly equal, and the first correction to this
   was also wrong.** Enumerated: `2^32 = 154 × 27,889,398 + 4`, so **four** cells are one draw wider
   (not 64, and the quotient is 27,889,398, not 27,889,296). Relative excess **1/27,889,398 =
   3.59e-8**. It is house-neutral **by construction** — the rope cell is a *position*, not a payout,
   and no money term reads it — so the scaled bucket stays. Do not "fix" it with a modulo, which
   would bias the low cells by far more.
5. **The relight keeps the multiplier.** A run that clears a board has, on the dot after the
   relight, the same rung it had on the dot before. Assert over many clears.
6. **The cap is reachable and terminal.** Force a run to rung 2438 and assert it auto-cashes at
   exactly 5000.00x and cannot go further.
7. **The run-up death fires on its sealed dot**, exactly, over at least 100k dead rounds, and the
   distribution of death dots is linear w(k)=k — chi-square against the exact weights.
8. **At least 4 MUST-FAIL CONTROLS**, each injecting a real defect that must turn the gate red:
   let the rope pay in the run-up; make the relight reset the rung; advance the dot counter on a
   fake bust; make the death dot fire one dot late. **A control that does not go red is a gate
   defect, not a control defect.**
9. **No tautologies.** Every assertion must link two things derived SEPARATELY. This repo has
   shipped the same tautological-identity defect three times (HANDOFF §5①). State, for each
   assertion, what could make it fail.

## 8 · Byte-identity fence

`js/xlmath.js`, `js/math.js`, `js/round.js`, `js/tables.js`, `js/entities.js` must be
byte-identical when this work lands. Proven with `git hash-object`, not asserted. `boardxl.html`
may gain exactly the two `<script>` tags and nothing else.

## 9 · Out of scope — do not build, do not guess

- **The spawn point and the ghost gate are still `null` / `[]`** in the route JSON. The money
  module does not need them; the renderer does. Leave them alone and flag them.
- **The bonus** — 4 power pellets + 6 monsters eaten — is unspecified (HANDOFF §9.3). Eating a
  power pellet must be a no-op in the ladder and emit a `'power-pellet'` event for later.
- **Assets.** Tim: *"laten we eerst de engine doen daarna gaan we alle assets maken"*.
