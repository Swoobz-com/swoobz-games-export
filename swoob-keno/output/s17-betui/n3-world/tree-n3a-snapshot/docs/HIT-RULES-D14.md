# HIT-RULES-D14 — what the fix round implements (SWOOB KENO, d14)

**Written** 2026-09-22 by game-designer (claude-opus-5), S6 Phase 0.
**Inputs:** `docs/RESEARCH-HIT-SATISFACTION.md` (12 ranked techniques), `docs/MOTION-SPEC-CHEST.md`,
`docs/AUDIO-SPEC-D14.md`, `docs/PLAN-S6-RETENTION-ALIVENESS.md` §Phase 0. Presentation-only; money files pinned.
**Status:** rules for codotty to implement. This doc does not edit the motion or audio specs — §4 lists the
amendments they need, by line.
**Amended 2026-09-22** with Tim's second ruling of the day: the cannon becomes a real Spine rig (§1 T13, beat sheet
in §2.1) and TURBO / autoplay-100 is wanted (§1 T14, spec in §2.2).

## Design verdict

The build is underwhelming for one structural reason, not twelve: **the round waits**. A 10-hit round takes 9.3 s
because each chest transform is awaited before the next shot, so the cannon stops being the cause of anything and
the player's dopamine beat arrives late and blurred. Everything below is one decision applied in eleven places —
*the shot clock is sovereign; every consequence runs beside it, never in front of it*. The hit keeps its full
430 ms of weight, the flash moves onto the impact frame where the cause is, a 60 ms local hit-stop is paid for out
of dead time that already existed, and the win ceremony is trimmed 1470 → 1350 ms. A 10-hit round lands at
**≤ 5380 ms**, inside the 5.5 s ceiling with 120 ms of headroom. MDA reading: the mechanic (10 draws, fixed
paytable) is untouched — we are changing the **dynamics** (when information arrives relative to its cause) to buy
the **aesthetic** Tim asked for ("zoals de foto": weight, cause, life). SDT: the axis this serves is **competence**
— not skill (keno has none) but *comprehension*: "I understand exactly what just happened to my boat." Bartle:
Achiever, unchanged. Flow: keno has no skill curve, so the only flow lever is **legibility per unit time**; every
number below is set so one shot = one unambiguous fact, ten times, at a rhythm the player can predict.

One thing to say plainly, because it is the whole point of Tim's ruling (a): **the hit is information and the
settlement is the reward.** In-draw feedback tells the truth about a drawn number and is therefore identical in a
round that pays 50× and a round that pays nothing. The reward channel — chime, coins, glow, count-up, brightness —
lives entirely at settlement and is gated on `payout >= wager && payout > 0`. That split is what lets us be
generous with the hit without being dishonest at the end.

## 1 · Decisions on the 12 techniques (+ T13, T14 from Tim's 2026-09-22 ruling)

Jev (`jev-1.13.0`, one batched `choice` call over shared state, 14 questions) is logged per row.
Raw response: `output/jev/s6-phase0b-hit-rules.json`. **Jev advises, I decide**; overrides are marked and reasoned.
Where Jev confidence < 0.50 the policy default applies (my own read + RG-C5), and that is stated.

**Tally (14 rows): ADOPT 6 · ADOPT-WITH-CONSTRAINT 7 · REFUSE 1.** (Of the 12 research techniques alone:
ADOPT 6 · ADOPT-WITH-CONSTRAINT 5 · REFUSE 1; T13 and T14 are Tim's additions, both adopt-with-constraint.)

---

### T1 · Immediate PLAY acknowledgement on pointerdown — **ADOPT**
> Jev: `adopt` p=0.82 (constraint 0.18 / refuse 0.00), confidence **0.72**. Followed.

- Visual ack begins on the **pointerdown frame**, target ≤ 16 ms, hard ceiling 100 ms; end-to-first-painted-frame ≤ 200 ms.
- PLAY disc: compress to 0.94 over **90 ms** (`--ease`), release to 1.00 over **120 ms**. Disc becomes `disabled` on the same frame.
- Round-start audio (#12, 180 ms) fires on the same event. If `ctx.state !== 'running'` the **visual ack still happens** — the ack must never be gated on audio unlock.
- Ack is identical for every wager, pick count, streak and session position, and discloses nothing about the outcome.
- `click` is not used to start a round. Ack → first cannon fire = **60 ms** (`--first-shot-delay-ms`).

### T2 · Cause-to-effect hit transformation (not a sprite swap) — **ADOPT-WITH-CONSTRAINT**
> Jev: `adopt_with_constraint` p=0.49 vs `adopt` 0.48, confidence **0.23** → below 0.50, **policy default: my own read**. Same landing point, different reasoning: Jev is split because the technique is unobjectionable as written; the constraints below come from the round budget and the flash ruling (§3.2), which Jev could not see as a single system.

Keep the 430 ms beat and its shape (leave the deck → the raft answers → the chest arrives heavier). Three constraints:

1. **Non-blocking.** The beat is fire-and-forget. The shot clock never awaits it. Up to three hit beats may be in flight at once (340 ms spacing vs a 430 ms beat) — that is legal and expected; each is scoped to its own cell.
2. **Flash at t0**, not t+100 (§3.2). Window unchanged at **≤ 42 ms**.
3. **The 0–60 ms segment is the hit-stop** (T3), not empty time. Squash still starts at 60 ms — the number does not change, its meaning does.

Beat of record, t0 = shell contact: `0` flash on + impact thud + local freeze · `42` flash off · `60` squash 1.10/0.88 ·
`100` lift −14 %, scale 0.96/1.06 · `110` boat removed, raft → `raft_cell_lit`, `chest_closed` in at −26 %/0.72 ·
`240` chest overshoot 1.06 + raft dip +3 % · `330` chest 1.00 (**settle point — this is the anchor §4 reads**) ·
`360` raft 0 · `430` static.
*(S8 2026-09-24: the 110-360 keys (boat removed, `raft_cell_lit`, chest drop-in at −26 %/0.72, overshoot 1.06, raft dip)
are superseded by § S8.5 (wreck strip + tile-filling chest surfacing from the water). Keys 0, 42, 60, 330 and 430 and
the non-blocking rule stand.)*

### T3 · Short hit-stop at the information boundary — **ADOPT-WITH-CONSTRAINT**
> Jev: `adopt_with_constraint` p=0.63 (adopt 0.36 / refuse 0.01), confidence **0.45** → below 0.50, policy default applies; my own read agrees with Jev's direction, so the constraint is mine to write.

- Duration **60 ms**, fixed module const `--hit-stop-ms: 60`.
- **Local, never global.** It freezes the struck cell's own transform layer and the cannon recoil only. It does **not** pause the draw clock, the shot scheduler, the ambient bed, the music or any other cell. Ten hit-stops therefore cost **0 ms** of round time.
- 60 ms (not the cited 117/167 ms fighting-game figures) because at a 340 ms cadence a 117 ms global freeze eats a third of the beat and the 10-hit round cannot pay for it. The frozen frame is doing one job — holding the white flash and the shell-contact pose long enough to register — and 60 ms covers the flash window (42 ms) plus one frame.
- Never on a miss. Never tiered by wager, payout, streak, running hit count or session. Never longer on the last shot.
- `prefers-reduced-motion: reduce` → hit-stop 0.

### T4 · Identical shell travel for hit and miss; outcome only at landing — **ADOPT**
> Jev: `adopt` p=0.69 (constraint 0.27 / refuse 0.04), confidence **0.54**. Followed.

- Flight **320 ms** inside a **340 ms** cadence (ratio 0.94), parabolic, single arc. Whistle from t0+40 ending **exactly** at impact t0+320.
- Muzzle flash, puff (420 ms, directional, dissipating) and shell sprite are byte-identical for hit and miss. Same arc shape, same colour, same audio, same duration.
- The gun chosen is `f(cell index)` (nearest corner) — a **geometric** function of the target cell, never of the outcome, the pick set or the payout.
- Nothing about the shell may be read backwards to predict the landing. This is the load-bearing anti-near-miss rule and it is verified, not asserted (see §5, V27).

### T5 · One clean repeatable cadence — **ADOPT**
> Jev: `adopt` p=0.81 (constraint 0.19 / refuse 0.00), confidence **0.71**. Followed.

- `--shot-step-ms: 340`, 10 shots, **no** final-shot slowdown, **no** acceleration, **no** pause on a hit.
- Shot *k* is scheduled as `origin + k × 340` from **one** time origin (`performance.now()` at commit), never as a chain of `setTimeout`s — chained timeouts accumulate drift and make shot 10 arrive late (see §3.1).
- Cadence may not lengthen or shorten based on wager, prior rounds, hit count, balance or session length.
- 88 BPM music puts an 8th note at 340.9 ms so shots land on 8ths for free. **The draw clock is never slaved to the audio clock** — the coincidence is the design (AUDIO-SPEC §2b).

### T6 · Layered, semantically specific multimodal feedback — **ADOPT-WITH-CONSTRAINT**
> Jev: `adopt` p=0.57 (constraint 0.42 / refuse 0.01), confidence **0.36** → below 0.50, policy default. **I override Jev's nominal choice to adopt-with-constraint**: the cue map as written places the flash tick at +100 ms, which contradicts the flash ruling in §3.2. Adopting it unchanged would ship a 100 ms audio/visual desync on the single most important cue in the game.

- Cue #6 becomes **two parts, not three**: `t0` impact thud 120 Hz **+ flash tick 3.1 kHz tri 40 ms** (the tick *is* the flash, so it moves with it); `t+240` chest weight 96 Hz + rope creak. Total length stays 430 ms, peak stays −13 dBFS.
- One cue per event, one meaning per cue: cannon ≠ impact ≠ chest-weight ≠ lid ≠ coins. No cue may be added to the miss beat beyond splash (#5). No "round over" tone.
- Cue count, amplitude, envelope, length and pitch are module consts. The only permitted variation stays the fixed ±25 cent jitter on ‡ rows.
- Ducking is applied **by event type, never by count** — ten cannon shots duck exactly as deep as one.

### T7 · Visible information gain on every hit, including sub-wager rounds — **ADOPT**
> Jev: `adopt` p=0.50 (constraint 0.49 / refuse 0.01), confidence **0.25** → below 0.50, policy default. Tim's ruling (a) is binding here regardless of the reading, and I agree with it: Dixon's LDW evidence is about **settlement** framing (win sounds and win language attached to a sub-wager *outcome*), not about telling the truth mid-draw.

- Every hit produces: hit-stop, flash, boat → chest, `raft_cell_lit`, chest shadow. In every round, at every hit index, regardless of what the round will pay. *(S8: `raft_cell_lit` and the chest shadow are superseded by the boat wreck, the tile-filling chest, the surfacing foam and the water shadow, § S8.5.)*
- The chest and the lit raft **persist to round end** as factual board state.
- The line is drawn at the settle boundary: nothing in the in-draw channel may use win language, win colour (gold glow ring), coins, the win chime, or a count-up. Those five things are settlement-only and win-gated.
- Consequence to be verified, not assumed: the in-draw cue and frame sequence must be **identical** between a round ending `payout < wager` and one ending `payout >= wager` (§5, V28 / P13).

### T8 · Staggered chest ceremony, win-gated, arithmetically capped — **ADOPT-WITH-CONSTRAINT**
> Jev: `adopt_with_constraint` p=0.73 (adopt 0.22 / refuse 0.05), confidence **0.60**. Followed; the constraint is the budget trim.

- Gate unchanged and absolute: fires **only** when `payout >= wager && payout > 0` (Tim's ruling (b): exact 1.00× **is** a win).
- Shared hit-stop **80 ms**, then row-major, interval **70 ms** (kept — at 10 chests, 55 ms would stop reading as a sequence, and 70 ms keeps the 130 ms lid cue at ≤ 2 overlapping instances).
- **Per-chest window 760 → 640 ms** to fit the round budget. Coins 180 spawn / 380 apex / 620 out (440 ms lifetime). Glow ring 180 → 0.85, 400 → 0.55 trough, 520 → 0.75, 640 → 0. Both humps survive; the chest is already open and static at 300 ms, so the trim comes out of the tail nobody is looking at.
- Total at 10 chests: `80 + 9×70 + 640` = **1350 ms** (was 1470).
- Coins fire **once per round** (12, fixed) and the sink fires once per round, whatever the hit count — that is the device that stops hit count, which in keno *is* payout, from scaling loudness.
- Interval, amplitude, coin count, glow peak and hit-stop are identical for a 1.00× and a 50× win.

### T9 · Restrained count-up that never fakes value — **ADOPT-WITH-CONSTRAINT**
> Jev: `adopt_with_constraint` p=0.85 (adopt 0.11 / refuse 0.04), confidence **0.77**. Followed, and tightened: the research proposes 800–1000 ms; I set **600 ms inside the ceremony window** so it costs the round nothing.

- Count-up exists **only on a win**. Duration fixed **600 ms**, monotonic, from 0 to the exact payout, linear, starting at ceremony t0+80 (with the first lid) and finishing at 680 — entirely inside the 1350 ms ceremony, so it never extends the round and never delays re-arm.
- Duration does not scale with payout magnitude, bet, hit count, streak or session. A 1.00× and a 50× count for the same 600 ms.
- **Never counts from wager to payout** (that hides the net result). Never counts a sub-wager return.
- `payout < wager` (including `payout > 0`): the settlement number appears **stepped, silent, unlit, no count, no plate, no colour change** — the factual figure, nothing else. This is Tim's ruling (d) in the numeric channel.

### T10 · Prompt re-arm after the last truthful beat — **ADOPT**
> Jev: `adopt` p=0.56 (constraint 0.43 / refuse 0.01), confidence **0.35** → below 0.50, policy default. My own read lands in the same place; RG-C5 supplies the constraint anyway.

- PLAY re-enables **≤ 60 ms** after the terminal beat signal (`--re-arm-ms: 0` authored; 60 ms is the measurement ceiling for one frame plus state flush).
- Re-arm latency is **identical for a win and a loss** (±16 ms). No hidden lock, no unexplained disabled interval, no forced dwell, no autoplay-shaped continuation.
- Loss rounds end sooner than wins (there is no ceremony). That asymmetry is allowed in exactly one direction: **a losing round may never be made longer than a winning one.** Post-reinforcement-pause research describes what players do; it is not a licence to do it to them.
- If PLAY is ever disabled for a reason other than a round in progress, the reason must be visible.

### T11 · Ambient life independent of the reward channel — **ADOPT**
> Jev: `adopt` p=0.75 (constraint 0.24 / refuse 0.01), confidence **0.63**. Followed.

- **[Visual accents outside the board CAPPED at two → S8.32; the backdrop plate stays still]** Bed, music, gulls, rope creak, sails, campfire, 25 s board swell, 3.4 s ±1.6° boat rock (phase = cell index) all run from a **bed-only PRNG seeded at unlock from `Date.now()`** — never from the server seed, nonce, picks, drawn numbers, payout, balance, streak or playcount.
- Ambient motion and sound continue **unchanged** through hits, misses, sub-wager settlement and the ceremony (ducking by event type excepted).
- No ambient event may be scheduled near a landing, and none may be placed so it reads as a comment on an outcome. Verified statistically (AUDIO-SPEC P5), not by inspection.
- Music never learns the outcome: no stinger, no key change, no tempo change.

### T12 · Manufactured near-miss / LDW celebration / outcome-scaled juice — **REFUSE**
> Jev: `refuse` p=1.00, confidence **1.00**. Followed. The one unanimous row.

Banned outright, no exceptions, no flags, no debug path:

1. **Near-miss manufacturing** — no shell redirected, slowed, arced wider, or landed "next to" a picked boat; no cell highlighted because it is adjacent to a pick; no "so close" copy, colour or sound; no reordering of drawn numbers so hits cluster late.
2. **LDW celebration** — no chime, plate, glow, coins, colour shift, count-up, haptic or win language at settlement when `payout < wager`, including `payout > 0`. Silence and no light. AUDIO-SPEC rows 11 and 14 are this law in the audio channel.
3. **Outcome-scaled juice** — no cue, animation, brightness, duration, particle count or camera move that varies with bet, payout, hit count, streak, session length or balance. The only value-keyed threshold in the codebase stays the pre-existing `SHAKE_MIN_BPS ≥ 10.00×` stage shake, untouched by this round.

   > **rev 4.5 note (S11, 2026-09-29; the rule in item 3 is unchanged).** The ≥ 10.00× stage shake the sentence above names is **removed** (Tim 2026-09-29; gate `_s11-t2-shake-check.mjs`), so no MOTION is value-keyed any more. Value-keyed **COLOUR** is still in the build, in full: (a) the status line turns gold (`.marquee .status.hot`, `framework/arcade.css:192`) when a round pays ≥ 10.00× (`js/game.js`, `WILD_TIER_BPS`); (b) the round history chip turns gold (`.history .chip.big`, `framework/arcade.css:356`) for a win ≥ 10.00× (`framework/cabinet.js:151`, `multBps >= 100_000n`; a money file, byte-identical, not changed here); (c) the pay ladder's rungs worth ≥ 10.00× carry a gold multiplier (`.ladder .rung.tier-wild .x`, `framework/arcade.css:237-238`), a static property of the pay table shown before the draw, and the rung the round reaches is lit by the ordinary won-rung style. (a) and (b) vary with the payout, which item 3 forbids for "brightness"; this note does not exempt them. **OPEN RG-C5 QUESTION FOR TIM:** keep the ≥ 10.00× gold on the status line and the history chip, or remove it (the history chip is in `framework/cabinet.js`, a money file: removing it needs its own ruling).

Also refused under the same heading, because they are the same mechanism in new clothing: a fake "almost" on the
final shot, a slow-motion last draw, a variable re-arm delay after a big win, and any escalation of ambient life
during a winning round.

### T13 · Cannon as a real Spine rig, with an impact beat — **ADOPT-WITH-CONSTRAINT**
> Jev (call 2): `adopt_with_constraint` p=0.98 (adopt 0.02 / refuse 0.00), confidence **0.97**. Followed — the highest-confidence non-unanimous row in either call, and it lands on the reshaping I was going to argue for anyway.

Tim's ruling: the cannon gets anticipation, recoil, muzzle fire, recovery, and a distinct beat when the shell hits a
ship. Adopted with one reshaping of **ownership**, because a cannon that reacts differently to a hit than to a miss
is outcome-dependent feedback on a rig that may already be mid-anticipation for the next shot — and the same gun
serves several cells, so the reaction would sometimes be cancelled and sometimes not. That is per-hit feedback that
is not identical, i.e. an RG-C5 failure, and it would arrive as a *guess* about what the player just got.

1. **The cannon beat is identical for every shot, always.** It fires 320 ms before anyone knows the outcome; nothing about it may vary by hit/miss, wager, hit count or payout. One rig, one animation, ten identical plays per round.
2. **The hit-versus-splash distinction is owned by a separate cell-mounted impact rig** at the target cell, played 1:1 at every landing, in two variants (HIT, SPLASH), each identical to itself every time. This is what Tim means by "a distinct beat when it hits a ship" — it just lives on the ship, not on the gun.
3. Both rigs are **non-blocking** and fit inside the existing budget: the cannon beat is 60 + 260 = 320 ms inside the 340 ms spacing; the impact rig rides the existing 430 ms hit beat / 300 ms miss beat and adds **0 ms** to the round.
4. Gun selection stays `f(cell index)` (nearest corner) — geometry, never outcome.
5. Beat sheet with frames and ms for rigotty: **§2.1**.

*The arithmetic that settles it:* spacing is 340 ms and flight is 320 ms, so a shell lands **40 ms after the next
shot's anticipation has already started** on the gun. The gun is physically busy at every landing except the last
one. A gun reaction to a landing would therefore play nine times out of ten in a collision and once cleanly — which
is the definition of non-identical per-hit feedback. The reaction has to live on the ship.

*Tim call if he disagrees:* he asked for the impact variant on the cannon. I moved it to the cell for the reason
above. The only compliant gun-side version would be a barrel settle-back on the **last** shot only, which would
make shot 10 special — a fixed rule, but one that reads as a flourish at exactly the moment the round resolves.
I am not recommending it; it needs Tim.

### T14 · TURBO + autoplay-100 — **ADOPT-WITH-CONSTRAINT**
> Jev (call 2): `adopt_with_constraint` p=0.87 (refuse 0.11 / adopt 0.02), confidence **0.81**. Followed. Note Jev put 11 % on outright refusal — the only non-trivial refusal weight in either call outside T12. That weight is real: autoplay and speed-up are the two structural characteristics regulators name most often, and shipping them naked would be the single riskiest thing in this build.

Tim: *"als ze op turbo zetten met 100 spins zal t hele dopamine hit zijn."* He is right about the feel and the
feature is adopted — but a 100-round unattended run is the one place where "the hit is information" stops being
self-evidently true, because the player is no longer making a decision per round. The constraints are not garnish;
they are the condition of adoption:

- **Compression is a mode, never a reward.** One alternate const set, selected by the user's turbo flag before the run, frozen for the whole run. No value may change because of a win, a streak, a hit count, a balance or the round index.
- **Per-hit feedback stays identical in kind and in the beats that carry meaning**: flash window 42 ms, hit-stop 60 ms, one chest per hit, one cue set per hit, sub-wager settlement silent and unlit. Turbo compresses *dwell*, not *information*.
- **Per-round floor** so the dopamine beat stays legible instead of becoming a strobe (§2.2).
- **No acceleration or escalation over the run**: round 100 is byte-identical in timing, amplitude and brightness to round 1. No "heating up", no counter that gets louder, no running-total celebration.
- **Stop, limits and visibility**: always-visible one-tap stop, mandatory pre-set loss limit, optional stop-on-win, live `n / 100` counter and running net, factual non-celebratory end-of-run summary (silent if net < 0), auto-stop on insufficient balance or any error.
- Full spec: **§2.2**. Hand to `igaming-compliance` before ship — this is the one item in S6 that is not purely presentational in its consequences.

---

## 2 · The cadence, end to end

All values are module consts held in CSS custom properties (`--*-ms`) and read by JS — never literals in two places.
`t` is measured from **pointerdown**. The 10-hit round is the worst case (10 picks, 10 hits ⇒ necessarily a top win,
so it carries the full ceremony).

| # | beat | t (ms) | duration | const | rule |
|---|---|---|---|---|---|
| 1 | **PLAY pointerdown ack** | 0 | disc 90 in / 120 out | `--play-ack-in-ms: 90` `--play-ack-out-ms: 120` | visible ≤ 16 ms (ceiling 100); audio #12 same event; never gated on audio unlock |
| 2 | **first shot** | 60 | — | `--first-shot-delay-ms: 60` | cannon recoil + muzzle + boom #3 |
| 3 | **shot spacing** | 60 + k×340 | 10 shots | `--shot-step-ms: 340` | scheduled off one origin, not chained; shot 10 fires at **3120** **[server-fed rounds → S8.29: result queue, ≥ 150 ms between starts, re-anchor after a late result, no catch-up]** |
| 4 | shell flight | +320 per shot | 320 | `--shell-flight-ms: 320` | identical hit/miss; whistle +40 → +320; last landing at **3440** |
| 5 | **hit beat** — anticipation : impact : recovery | landing + 0 | **430**, non-blocking | `--hit-beat-ms: 430` | **320 : 100 : 330** (3.2 : 1 : 3.3). Anticipation = the flight. Impact = 0–100 (flash 0–42, hit-stop 0–60, squash 60, lift 100). Recovery = 100–430 (chest in 110, overshoot 240, settle **330**, raft 360, static 430). *S8: recovery = wreck 60–210, chest rises 110–330, no raft (§ S8.5); settle 330 unchanged* |
| 5a | **hit-stop** | landing + 0 | **60** | `--hit-stop-ms: 60` | local to the struck cell + cannon; draw clock unaffected; never on miss; 0 under reduced-motion |
| 6 | **miss beat** | landing + 0 | **300**, non-blocking | `--miss-beat-ms: 300` | splash #5 at 0; `.drawn` ring in 0 → 120; no hit-stop, no flash, no freeze. Picked boats that were never drawn sink at settle (280 ms, once per round) |
| 7 | **settle anchor** | last landing + 330 + 200 = **3970** | — | `--settle-gap-ms: 200` (was 220) | anchored on the last hit's **settle point** (chest scale 1.00 at +330), not on its static end at +430 — the 100 ms tail runs under the gap |
| 8 | **settle — win** (`payout >= wager && payout > 0`) | 3970 | **1350** | `--ceremony-hitstop-ms: 80` `--chest-stagger-ms: 70` `--chest-window-ms: 640` | 80 + 9×70 + 640; chime #13 at +80 (800 ms); coins once at +180 (620 ms); count-up +80 → +680 (600 ms) |
| 8b | settle — sub-wager / zero | 3970 | ≤ 280 | — | **silent, unlit, stepped.** Unhit boats sink 280; chests stay shut (§4 amendment: brightness .94); no glow node, no coin node, no cue, no count |
| 9 | **re-arm** | ceremony end + ≤ 60 | — | `--re-arm-ms: 0` | identical win vs loss ±16 ms; no hidden lock |
| — | **10-hit round total** | **≤ 5380 ms** | | | 60 + 3060 + 320 + 330 + 200 + 1350 + 60 → **120 ms under the 5.5 s ceiling** |
| — | 0-hit round total (reference) | ≤ 4280 ms | | | 60 + 3060 + 320 + 300 + 200 + 280 + 60; must never exceed the win-round total |

Perceptual read of the row 5 ratio: the player spends **320 ms wondering**, **100 ms knowing**, and **330 ms watching
the consequence land**. Anticipation is the longest segment and it is *identical for a miss* — which is exactly why
this build can be generous with the hit without manufacturing anything.

### 2.1 · Cannon rig beat sheet (for rigotty)

**Rig contract.** Spine, **30 fps** (frame = 33.3 ms), recoil translation along the measured axis in
`art/r3/gun/measure.json`, amplitudes expressed as % of barrel length so the rig is resolution-independent.
**Two animations only, no loops, no blend by state:** `fire` (below) and `idle` (ambient rope/crew sway, phase seeded
from the bed PRNG, never from game state). Every animation ends in a **terminal static pose**. Under
`prefers-reduced-motion: reduce`: ~~`fire` collapses to muzzle-on/muzzle-off stepped, no recoil translation~~ **[SUPERSEDED → S8.42: the cannon is fully static under reduced motion, no muzzle attachment at all; the stepped muzzle was a repeated bright flash]**.

`fire` — **identical for every shot in the game.** t0 = the fire frame = `60 + k × 340` from commit.

| t (ms) | frame @30 | bone / element | value | ease |
|---|---|---|---|---|
| −60 | f −2 | carriage + barrel | **anticipation**: carriage dips 2 % forward along axis, barrel rises 1.5°, crew brace | ease-in |
| **0** | **f 0** | — | **FIRE** — muzzle_0 on, boom #3 fires, shell spawns, recoil begins | step |
| 0 → 100 | f 0–3 | muzzle | `fx/muzzle_0` at 0, `_1` at 33, `_2` at 66, off at 100 | step |
| +16 | f 0–1 | puff | directional puff spawns, 420 ms dissipate (drifts along axis, never a fog bank) | — |
| 80 | f 2–3 | carriage | **recoil peak**: −18 % of barrel length along axis, barrel +4° | ease-out |
| 200 | f 6 | carriage | return with **+4 % overshoot** past rest | `--ease` |
| 260 | f 8 | carriage + barrel | **settle to rest, static** | `--ease` |
| 260 → 340 | f 8–10 | — | hold. Next shot's anticipation begins at 280. | — |

Total **320 ms** inside the 340 ms spacing — 60 ms of anticipation borrowed from `--first-shot-delay-ms`, which is
why that const is exactly 60. No row in this table may differ by outcome, wager, hit count or payout.

**Impact rig** — cell-mounted at the target cell, two variants, played 1:1 at every landing. t0 = the landing frame
(fire + 320). Rides the existing hit/miss beats and adds **0 ms** to the round.

| variant | t (ms) | frame @30 | event |
|---|---|---|---|
| **HIT** | 0 | f 0 | contact pose + white flash on (≤ 42 ms, z 1 under the numeral) + impact thud; local hit-stop holds to 60 |
| | 60 | f 2 | shock ring expands 0 → 90 % of cell width, opacity 0.90; **5 fixed debris shards** arc out (const count) |
| | 180 | f 5 | ring at 100 % width, opacity 0 — removed |
| | 240 | f 7 | shards removed |
| | 430 | f 13 | variant ends with the boat→chest beat; terminal static |
| **SPLASH** | 0 / 60 / 120 / 180 | f 0 / 2 / 4 / 5 | `fx/splash_0…_3`; water column peaks at 120 |
| | 0 → 200 | f 0–6 | foam ring out from the contact point |
| | 300 | f 9 | splash removed, `.drawn` ring static; terminal state |

Both variants are byte-identical to themselves at every occurrence. The HIT variant never plays before the landing
frame and never varies with payout, bet, pick count or running hit count. Turbo timings: §2.2.

**gateotty verification:** V30 — `fire` trace identical across all 10 shots of a round and across 3 rounds with
different outcomes (same bone keys, same durations). V31 — impact rig HIT trace identical across hit #1 and hit #10
of a round and across a 1.00× and a 50× round. V32 — no rig animation loops; every clip ends on a static pose.

### 2.2 · TURBO / autoplay-100

Turbo is **one alternate const set**, chosen by the player before the run and frozen for the whole run. Nothing in
it is selected by, or varies with, an outcome.

**FIXED — identical to normal play, never compressed (this is the RG-C5 core):**
white flash window **42 ms** · hit-stop **60 ms** · one chest + `raft_cell_lit` per hit · the cue set per hit
(#3 boom, #4 whistle, #5 splash, #6 impact) with identical amplitude, envelope and count · the win gate
`payout >= wager && payout > 0` · **sub-wager settlement silent and unlit** · coins once per round, 12 fixed ·
ceremony hit-stop 80 ms · ambient bed and music (untouched; they never learn that turbo is on) · reduced-motion behaviour.

**COMPRESSED — module consts, turbo set:**

| const | normal | turbo |
|---|---|---|
| `--first-shot-delay-ms` | 60 | **40** |
| `--shot-step-ms` | 340 | **150** |
| `--shell-flight-ms` | 320 | **140** (ratio 0.93 preserved; whistle +20 → +140) |
| `--hit-beat-ms` | 430 | **260** — 0 flash · 42 off · 60 squash · 80 lift · 90 chest in · 160 overshoot 1.06 · **220 settle** · 240 raft 0 · 260 static. *S8: wreck 60–150, chest rises 90–220, breach −4 % S at 160, no raft (§ S8.5)* |
| `--miss-beat-ms` | 300 | **180** |
| `--settle-gap-ms` | 200 | **120** |
| `--chest-stagger-ms` | 70 | **40** |
| `--chest-window-ms` | 640 | **420** (coins 120/250/400, glow 120/260/340/420) |
| ceremony total (10 chests) | 1350 | **860** = 80 + 9×40 + 420 |
| count-up | 600 | **400** (ceremony t0+80 → +480) |
| `--re-arm-ms` | 0 (≤ 60 measured) | 0 (≤ 60 measured) |
| `--autoplay-gap-ms` | — | **450** between re-arm and the next auto-commit, visible (the stop button is reachable in it) |

Audio in turbo: the lid cue #7 drops 130 → **75 ms** so that at a 40 ms stagger at most two lids still overlap;
every other cue keeps its normal length and amplitude. Cue #8 (coins) and #9 (sink) stay **once per round**.

**Turbo round budgets:** 10-hit round = 40 + 1350 + 140 + 220 + 120 + 860 + 60 = **2790 ms**; 0-hit round =
40 + 1350 + 140 + 180 + 120 + 280 + 60 = **2170 ms**. With the 450 ms gap, a 100-round run is **≈ 4.4–5.4 minutes**.

**Per-round floor (hard, non-negotiable):**
1. No round may complete in **under 1800 ms** commit → re-arm, whatever future speed lever is added.
2. The per-hit visible window (flash on → chest static) may never fall below **260 ms**.
3. `--shot-step-ms` may never go below **150 ms**, and `--shell-flight-ms` must stay ≥ 0.9 × spacing so anticipation survives.
4. Any proposal that breaches 1–3 is rejected at review, not negotiated: below this floor the hit stops being an event the player can read and becomes a strobe, which is both bad craft and the exact failure mode regulators mean by "speed".

**RG constraints an autoplay-100 must carry (all mandatory, all pre-run):**

| # | constraint |
|---|---|
| A1 | **Always-visible STOP**, one tap, large hit target, never covered by the ceremony; stops before the next commit and the stopped round still settles truthfully. |
| A2 | **Mandatory pre-set loss limit** — the run cannot start without one; hitting it stops the run and says so plainly. |
| A3 | **Optional stop-on-single-win** threshold and stop-on-balance-increase; both off by default, both user-set. |
| A4 | **Visible `n / 100` counter and running net** at all times during the run — time and money awareness is the thing autoplay erodes. |
| A5 | **No acceleration, no escalation, ever**: round 100 is identical in timing, amplitude, brightness and cue count to round 1. No progress bar that celebrates, no cumulative-win tally that grows louder, no "streak" language, no music change. |
| A6 | **Sub-wager settlements stay silent and unlit every round** — an autoplay run must not become a 100-chime carousel. The win chime fires only on `payout >= wager && payout > 0`, at fixed amplitude. |
| A7 | **Auto-stop** on insufficient balance, on any error, on tab hidden (the context suspends anyway), and on loss-limit reach. |
| A8 | **End-of-run summary is factual, not celebratory**: rounds played, total wagered, total returned, net. Silent and unlit when net < 0. No plate, no coins, no colour. |
| A9 | **Off by default and never self-enabling**: turbo and autoplay reset to off on load; no round, win or setting may turn them on; the run count is chosen explicitly each time. |
| A10 | Turbo changes **presentation only** — no paytable, RTP, RNG or wager behaviour differs by one bit. Stated in the UI next to the toggle. |

**New probes:** V33 — turbo 10-hit round ≤ 2900 ms and ≥ 1800 ms, 0-hit round ≥ 1800 ms. V34 — per-hit frame and
cue trace identical between round 1 and round 100 of a 100-run (the anti-escalation probe). V35 — the fixed list
above is byte-identical between normal and turbo. V36 — STOP hit at a random point in each of 20 runs stops before
the next commit, 20/20, and the in-flight round settles correctly. V37 — a 100-run whose net is negative produces
**zero** cues at the summary and no lit element. **Handoff: `igaming-compliance` signs A1–A10 before ship.**

---

## 3 · The two open rulings

### 3.1 · V9 / V14 overshoot — **bounded measurement tolerance, granted only with the CSS clock fix**
> Jev: `adopt_with_constraint` p=0.72 (refuse 0.28 / adopt 0.00), confidence **0.58**. Followed.

Measured 82.5 ms against `V14 ≤ 80` and 453 ms against `V9 ≤ 450`. Both overshoots are `setTimeout` drift, not
authored error. A blanket tolerance would hide real regressions; demanding a clock that "provably cannot overshoot"
is not achievable on the web — `animationend` still lands on a compositor frame boundary. So:

1. **Authored values do not move.** Hit beat stays 430 (spec ceiling 450), ceremony hit-stop stays 80. Nobody absorbs drift by editing a number down.
2. **Structural fix (mandatory, this is the price of the tolerance):** every beat's terminal state is driven by a CSS animation/transition whose duration comes from its `--*-ms` custom property, and JS learns the beat is over from `animationend` / `transitionend` — not from a `setTimeout` that re-implements the same duration. The shot clock is the one exception and it is scheduled as `origin + k×340` from a **single** `performance.now()` origin, never chained.
3. **Probe tolerance: +16 ms (one 60 fps frame), one-sided, on the measured value only.** V9 passes at ≤ 466 ms measured, V14 at ≤ 96 ms measured. 82.5 and 453 both pass.
4. **No cumulative drift allowed:** shot 10 must fire within ±16 ms of `origin + 3060` (new probe V26). A tolerance per beat is not a tolerance per round.

Reasoning: the tolerance is granted to the *instrument*, not to the *design*. A frame is the smallest thing the
platform can express; a probe that fails on sub-frame quantisation is measuring the browser, not the build. But a
probe that passes on a beat still hand-clocked by `setTimeout` would let real drift in later, so the two ship together.

### 3.2 · `--hit-flash-delay-ms` — **0 is right; the spec's 100 is wrong. Amend the spec.**
> Jev: `adopt` (flash at 0, amend the spec) p=0.72 (constraint 0.25 / refuse 0.03), confidence **0.59**. Followed, with two constraints attached — a partial override, since Jev's `adopt` was unconditional.

The build's 0 is correct:

- **The flash is the impact, not the transformation.** The causal event the player is tracking for 320 ms is the shell touching the deck. Feedback for a causal event belongs on the causal frame; 100 ms later the boat has already squashed and reached its lift peak, so the flash reads as *the chest lighting up* — decoration arriving after the fact, and uncomfortably close to a reward cue.
- **Response-time evidence agrees:** ≤ 100 ms is the instantaneous band *relative to the cause*. At +100 the flash sits on the edge of that band for no gain.
- **Cause-then-effect is not lost.** The transformation still runs 430 ms after the flash; the sequence reads impact → the boat gives way → the chest arrives heavy. Putting the flash first makes it *more* causal, not less.
- It also removes a 100 ms desync between the flash and its audio tick (AUDIO-SPEC #6 part 2), which §1 T6 now moves to t0 with it.

Two constraints on adopting 0:

1. **Window stays ≤ 42 ms** (one frame at 24 fps — Vespertine's one-frame detonation, never a dissolve). V4 unchanged.
2. **The flash renders below the numeral in z** (z 1, under `.cell-number` z 2) so the number stays readable through the brightest frame of the game — this is an existing open defect and it closes here.

`--hit-flash-delay-ms: 0` is the value of record. MOTION-SPEC-CHEST.md:39-40 is amended, not the code.

---

## 4 · Amendments to the specs (do not apply here — for the fix round)

### `docs/MOTION-SPEC-CHEST.md`

| line | change |
|---|---|
| 7-8 | Add to "Existing durations kept": `--first-shot-delay-ms 60`, `--settle-gap-ms 200` (was 220), `--hit-stop-ms 60`, `--re-arm-ms 0`. Add the law: **every duration in this document is a CSS custom property named `--*-ms`, read by JS; no duration may exist as a literal in two files.** |
| 26 | Heading → "§2 · HIT — ball lands, boat becomes chest (total 430 ms ≤ 450, **non-blocking**)". Add: the shot clock never awaits this beat; up to three may run concurrently at the 340 ms cadence, each scoped to its own cell. |
| 34-35 | Insert a first row: `0 · struck cell transform + cannon recoil · **local freeze 60 ms** · step · resumes at 60`. Note: local only — the draw clock, other cells, bed and music are unaffected; 0 ms under `prefers-reduced-motion`. |
| **39** | `100 | white flash overlay opacity 0 → 0.85` → **`0 |`** (`--hit-flash-delay-ms: 0`). Ruling §3.2. |
| **40** | `142 | white flash overlay opacity 0` → **`42 |`**; keep the "42 ms = 1 frame @24 fps, cap" note. |
| 41-47 | Unchanged (110 boat removed / `raft_cell_lit` / chest in; 240 overshoot + raft dip; 330 settle; 360 raft 0). |
| 48 | Add after "beat end": **"Settle anchor for §4 = landing + 330 ms (chest scale 1.00), not 430 — the 100 ms static tail runs under `--settle-gap-ms`."** |
| 50 | Add: the white flash renders at **z 1, below `.cell-number` (z 2)** — see the §6 amendment. |
| 54 | Clarify the two different "miss" events: (i) a drawn cell that holds no pick → **splash at landing, `.drawn` ring in over 0–120 ms, 300 ms total, no hit-stop, non-blocking**; (ii) a picked boat never drawn → sinks at the **settle** beat (existing 280 ms `gfx-boat-sink`, once per round). §3's t0 is (ii). |
| 72 | Heading → "§4 · WIN ceremony — chests spring open (**total 1350 ms ≤ 1400**)". |
| 74 | Add Tim's ruling (b) verbatim: an exact **1.00× return is a WIN** and satisfies `payout >= wager && payout > 0`. |
| 77 | `80 + 9×70 + 760 = 1470` → **`80 + 9×70 + 640 = 1350`**; per-chest window **760 → 640**; stagger stays 70. |
| 88-90 | Coins: `180 spawn / 420 apex / 700 out` → **`180 / 380 / 620`** (440 ms lifetime). |
| 91-94 | Glow ring: `180 → 0.85 / 480 → 0.55 / 620 → 0.75 / 760 → 0` → **`180 → 0.85 / 400 → 0.55 / 520 → 0.75 / 640 → 0`** (two humps preserved). |
| 96 | Add to the RG-C5 law paragraph: the **count-up** (win only, fixed **600 ms**, ceremony t0+80 → +680, linear, 0 → exact payout, never wager → payout) is subject to the same invariance; and re-arm is **≤ 60 ms after the terminal beat, identical win vs loss**. |
| 100-104 | §5 NO-WIN end — Tim's ruling (c): chest filter `brightness(.72) saturate(.60)` → **`brightness(.94) saturate(.88)`**, stepped, *conditional on*: zero glow node, zero coin node, zero cue, zero animation, zero count-up. Re-measure the spent-vs-no-win separation with the brighter chest; if it drops below the V12 bar (≥ 18 mean-abs), the chest keeps .94 and its raft drops back to `brightness(.58) saturate(.45)` rather than the chest being dimmed. The silhouette rule is unchanged: spent = empty deck + off-centre foam crescent; no-win = solid chest silhouette, no crescent. |
| 108-117 | §6 draw order — insert the **white flash overlay at z 1** (with the glow ring and foam crescent), explicitly **below `.cell-number` (z 2)**. Closes the "hit-flash z" defect. |
| 119 | Cell `z-index` raise window: §2 is now `t 0–430` **for up to three cells concurrently** (non-blocking beats); the rule "never over a neighbour's numeral" is unchanged and becomes the binding constraint. |
| **134** | V9 → "beat end ≤ 450 ms authored; **≤ 466 ms measured (+16 ms one-frame instrument tolerance)**; measurement taken from `animationend`, not a `setTimeout`." |
| **139** | V14 → "hit-stop window ≤ 80 ms authored, **≤ 96 ms measured**, exactly one per round." |
| 142 | V17 coin lifetime `≤ 700` → **`≤ 520 measured` (440 authored)**. |
| 144 | V19 total ceremony `≤ 1600` → **`≤ 1400`**; identical frame-hash sequence across 3 payouts (unchanged). |
| new §8 | Add **"§8 · Cannon + impact rigs"** pointing at HIT-RULES-D14 §2.1 (Spine, 30 fps, `fire` + `idle`, two impact variants, no loops, terminal static poses) and add the muzzle/puff/shock-ring/debris layers to the §6 z table: muzzle + puff at the gun layer (outside the cell grid), shock ring **z 1**, debris shards **z 6** with the same "coins may overdraw the cell above" right, both removed by 240 ms. |
| new §9 | Add **"§9 · Turbo const set"** = the HIT-RULES-D14 §2.2 table, as a second column of the same custom properties (one set, selected pre-run, frozen for the run), plus the per-round floor and probes V33–V37. |
| after 148 | **New probes:** V24 10-hit round, pointerdown → PLAY enabled, **≤ 5500 ms** (target 5380). V25 loss round ≤ win round, and re-arm latency identical ±16 ms. V26 shot 10 fires within **±16 ms of origin + 3060** (no chained-timeout drift). V27 shell trace (path samples, duration, sprite, audio trace) **identical on hit and miss** for the same target cell. V28 full in-draw frame + cue sequence **identical** between a round ending `payout < wager` and one ending `payout >= wager`. V29 in-draw hit-stop is local: with a hit in flight, the next shot still fires on schedule (±16 ms) and the ambient/music clocks show no discontinuity. |

### `docs/AUDIO-SPEC-D14.md`

| line | change |
|---|---|
| 3-5 | Anchors of record → add `--first-shot-delay-ms 60`, `--hit-stop-ms 60`; `SETTLE_GAP_MS 220` → **200**; ceremony `80 + 70 + 760` → **`80 + 70 + 640` = 1350**; add "flash at t0 (HIT-RULES-D14 §3.2)". |
| 66 | #3 cannon fire — add: fires at **t0+60** on shot 1 and every 340 ms after, from the same single time origin as the visual; never re-timed by outcome. |
| 67 | #4 shell whistle — unchanged (t0+40 → t0+320, ends on the landing frame). Add: **identical on hit and miss** (V27/P6 pair). |
| **69** | #6 → **two parts, not three**: `t0` thud 120 Hz **+ flash tick 3.1 kHz tri 40 ms` (moved from +100 to follow the flash); `t+240` chest weight 96 Hz + rope creak. Length stays 430 ms, peak stays −13 dBFS. |
| 70 | #7 lid 130 ms — **unchanged**; with the stagger still 70 ms, 2×70 = 140 > 130 so at most two lids overlap. Note the per-chest *visual* window is now 640 ms. |
| 71 | #8 coin burst — unchanged (620 ms, once per round, ceremony t0+180); ends at +800, inside the 1350 ms ceremony. |
| 75 | #12 round start — add: fires on **pointerdown**, not `click`; if `ctx.state !== 'running'` the visual ack still happens and no cue is queued for later playback. |
| 76 | #13 win chime — add: starts at **ceremony t0+80** (with the first lid, after the silent 80 ms hit-stop); 800 ms; ends at +880, inside 1350. |
| 77 | #14 — add Tim's rulings verbatim: **exact 1.00× = WIN** (so #13 fires at 1.00×); `payout < wager` including `payout > 0` = **silent**; a no-win chest at **94 % brightness** is permitted **because** the audio channel is silent and no glow/coins/count accompany it. |
| 81-86 | "Why N chests never become mush" — add the third device: **the in-draw channel is capped by construction** (one boom + one whistle + one impact cue per shot at a fixed 340 ms spacing), so ten hits are exactly ten times one hit, never louder per hit [S11 note, 2026-09-30: true at the designed cadence; when landings bunch (stall, turbo 4x) the module chokes an older same-cue voice only after its per-cue floor, so two same-cue voices can overlap and a burst can be up to +3.4 dB above one voice, within the -1.0 dBTP budget; it depends on onset times only, never on hit count or payout: RG-C5; `audio-concept-s9/MODULE.md` §7.9]. And add explicitly, so no future reviewer "fixes" it: **cues #3–#6 fire normally in rounds that will settle below wager** — in-draw audio reports a drawn number, it does not celebrate a payout (HIT-RULES §1 T7, Tim's ruling (a)). |
| 95-99 | Ducking — restate the release anchor as "**400 ms after the last landing**" = t 3840, which lands before the settle anchor (3970) so the duck never bleeds into the ceremony; win-chime and coin ducks are measured from **ceremony t0**. |
| 101 | Unchanged and reinforced: duck depth by event type, never by count. |
| 135 | P4 — define the boundary precisely: **from the last landing to `round.next()`**, zero cues scheduled on a `payout < wager` round; peak = bed level ±0.5 dB. |
| new §8 | Add **"§8 · Turbo"**: the FIXED / COMPRESSED split from HIT-RULES-D14 §2.2 — only the lid cue #7 changes length in turbo (130 → **75 ms**, so two lids still overlap at a 40 ms stagger); every other cue keeps its normal length, amplitude and envelope; #8 and #9 stay once per round; the bed and music never learn that turbo is on; A6 (no chime carousel) and A8 (silent summary when net < 0) are audio law. |
| after 142 | **New probes:** P13 — in-draw cue trace **identical** between a sub-wager round and a winning round with the same drawn set (the audio half of V28). P14 — **zero** cues scheduled between the settle anchor and re-arm on a loss, and re-arm latency identical win vs loss ±16 ms. P15 — #6's two parts land at t0 and t0+240 ±8 ms, and the flash tick is within **±8 ms of the visual flash frame**. |

---

## 5 · Handoffs

- **codotty (gpt-5.6-sol)** — Phase 1 build: §2 cadence table, the CSS-custom-prop single-source rule (§3.1.2), the non-blocking hit beat (A1), flash delay 0 + flash z below numeral, ceremony trim, count-up, re-arm.
- **motion-director (opus)** — gate on the ban list (§1 T12) and the §4 motion amendments before build.
- **rg-c5 reviewer (opus)** — sign the constraint list: T3 (local hit-stop), T6 (cue map), T7 (in-draw parity), T8 (win gate + invariance), T9 (count-up), T10 (re-arm parity), T12 (the three bans), plus new probes V25/V27/V28 and P13/P14.
- **verotty (opus)** — V24–V29 are new and are the ones that can fail; V9/V14 now carry a +16 ms one-sided instrument tolerance and must be measured from animation events.
- **audio-design-director** — the §4 AUDIO amendments, chiefly #6 becoming two parts, plus the turbo lid-cue length (§2.2).
- **rigotty (gpt-6-astra)** — build the cannon `fire` + `idle` and the two impact-rig variants from the §2.1 beat sheet; axis from `art/r3/gun/measure.json`; 30 fps; no loops; terminal static poses.
- **gateotty** — independent rig verification: V30–V32.
- **igaming-compliance** — sign A1–A10 (§2.2) before turbo/autoplay-100 ships. This is the only item in S6 whose consequences are not purely presentational.
- **No money, RNG, paytable or RTP file is touched by anything in this document.**

## 6 · Jev log (raw: `output/jev/s6-phase0b-hit-rules.json`)

**Call 1** — one batched `choice` call, `jev-1.13.0`, 14 questions over one shared state (the 12 techniques + the 2
open items; state = technique text + Tim's rulings + RG-C5 law), 3411 input / 654 output tokens.
**Call 2** — one batched `choice` call, `jev-1.13.0`, 2 questions (T13 cannon rig, T14 turbo/autoplay-100; state =
the ruled cadence + RG-C5 law + Tim's 2026-09-22 ruling + the RG context on autoplay/speed features),
1378 input / 107 output tokens.

| question | Jev choice | probabilities (adopt / constraint / refuse) | confidence | my ruling |
|---|---|---|---|---|
| t1_play_ack | adopt | 0.82 / 0.18 / 0.00 | 0.72 | ADOPT — followed |
| t2_cause_to_effect | adopt_with_constraint | 0.48 / 0.49 / 0.03 | **0.23** | ADOPT-WITH-CONSTRAINT — below 0.50, policy default (own read); same landing point |
| t3_hit_stop | adopt_with_constraint | 0.36 / 0.63 / 0.01 | **0.45** | ADOPT-WITH-CONSTRAINT — below 0.50, policy default; constraint = 60 ms, local |
| t4_identical_flight | adopt | 0.69 / 0.27 / 0.04 | 0.54 | ADOPT — followed |
| t5_clean_cadence | adopt | 0.81 / 0.19 / 0.00 | 0.71 | ADOPT — followed |
| t6_multimodal | adopt | 0.57 / 0.42 / 0.01 | **0.36** | **OVERRIDE → ADOPT-WITH-CONSTRAINT** — below 0.50; the cue map as written desyncs the flash tick by 100 ms |
| t7_information_gain | adopt | 0.50 / 0.49 / 0.01 | **0.25** | ADOPT — below 0.50, policy default; Tim's ruling (a) is binding and I agree with it |
| t8_stagger_ceremony | adopt_with_constraint | 0.22 / 0.73 / 0.05 | 0.60 | ADOPT-WITH-CONSTRAINT — followed; constraint = per-chest 760 → 640 |
| t9_count_up | adopt_with_constraint | 0.11 / 0.85 / 0.04 | 0.77 | ADOPT-WITH-CONSTRAINT — followed, tightened to 600 ms inside the ceremony |
| t10_prompt_rearm | adopt | 0.56 / 0.43 / 0.01 | **0.35** | ADOPT — below 0.50, policy default; own read agrees |
| t11_ambient_independent | adopt | 0.75 / 0.24 / 0.01 | 0.63 | ADOPT — followed |
| t12_refuse_dark_patterns | refuse | 0.00 / 0.00 / 1.00 | **1.00** | REFUSE — followed |
| open1_timing_tolerance | adopt_with_constraint | 0.00 / 0.72 / 0.28 | 0.58 | Followed — +16 ms one-sided tolerance **and** the CSS-clocked structural fix |
| open2_flash_delay | adopt (0 ms) | 0.72 / 0.25 / 0.03 | 0.59 | **Partial override** — adopt 0 ms, but with two constraints (≤ 42 ms window, z below numeral) |
| **t13_cannon_rig** (call 2) | adopt_with_constraint | 0.02 / 0.98 / 0.00 | **0.97** | ADOPT-WITH-CONSTRAINT — followed; identical cannon beat + separate cell-owned impact rig |
| **t14_turbo_autoplay100** (call 2) | adopt_with_constraint | 0.02 / 0.87 / **refuse 0.11** | 0.81 | ADOPT-WITH-CONSTRAINT — followed; the 11 % refusal weight is answered by the §2.2 floor + A1–A10 |

Guards applied per the standing rule: no money, RNG, payout, verification or QA decision was routed to Jev; every
`< 0.50` confidence row fell back to the policy default and says so; Jev never moved a judgement call off Claude.


---

## § S8 Pick-sink and chest-tile rules

**Written** 2026-09-24 by game-designer (claude-opus-5-5), session 8. **Inputs:** Tim's ruling of 2026-09-24
(verbatim in HANDOFF § SESSION 8 OPEN), §§ 1-3 above, `output/rgc5-s7/SIGNOFF.md`, `docs/MOTION-SPEC-CHEST.md` §§ 1-6.
Scratch reasoning, measurements and the Jev log: `docs/S8-PICK-SINK-SPEC-NOTES.md`. Presentation only: no money,
RNG, paytable or RTP file changes, and `js/math.js`, `js/round.js`, `framework/fair.js`, `store.js`, `rank.js` stay
pinned.

> **Rev 2 (2026-09-24, Tim's rulings on the S8 questions and his art brief v2):** see **§ S8 rev 2** (S8.16-S8.27)
> at the end of this section. Where rev 2 and S8.0-S8.15 disagree, rev 2 wins. Every superseded line below is marked
> **[SUPERSEDED → S8.x]**.
>
> **Rev 3 (2026-09-24, Tim's rulings on Q3, Q6, touch, layout, ambient and water):** see **§ S8 rev 3** (S8.28-S8.39)
> after rev 2. Rev 3 wins over rev 2 and everything above where they disagree.

### S8.0 · Design verdict

Tim changed what the board says. A raft now means **free number**, open water with your boat means **my claim**, and
a chest that fills the tile means **my claim was drawn**. The spec below keeps that grammar strict: the raft only
breaks under the player's own pick, and never because of a shell. Only a hit wrecks a boat, only a miss sinks one
quietly, and no tile shows two of these meanings on the same frame.

- **MDA:** the mechanic is unchanged (pick 1-10, 10 draws, fixed paytable). The dynamics change in the pick phase:
  picking becomes a small physical event, taking a spot, where it used to be a toggle. The aesthetic Tim wants is
  *ownership before the draw*.
- **SDT:** this serves **autonomy**. The pick is the only decision keno gives the player, and it now looks like one.
  Competence (in the sense of reading what happened) is served by the strict grammar.
- **Flow:** keno has no skill curve. The only flow lever is still legibility per unit of time, so UNPICK is kept
  faster than PICK, and TURBO compresses dwell time but never the information.
- **Bartle:** Achiever, unchanged. The drop adds a small collection feel ("my ten boats") without any
  achievement-shaped reward.

The in-draw hit beat keeps its 430 / 260 ms budget and its settle anchor at +330 / +220, so the §2 cadence table,
the 10-hit round total (≤ 5380 ms) and the turbo budgets (§2.2) do not move.

### S8.1 · Conventions and new module consts

- **S** = tile height (cell height). **W** = tile width = 1.1 S. **Tile frame** = 352 × 320 px, so 1 px = S/320.
- **[SUPERSEDED for the v2 layers → S8.23: the v2 clip sits at canvas y 444 = 86.25 % S, gateotty re-measures]**
  **WL (waterline)** = **88 % S** = tile-frame y **282 px**: the point where the front-centre of a floating hull or
  chest meets the water. Everything that floats is registered to (176, 282) in the tile frame.
- **Clip rule:** any layer that moves below WL is clipped at WL by a non-moving wrapper. Nothing ever shows under the
  water surface, and the clip replaces opacity fades.
- **Z inside a cell** **[water_cell RETIRED → S8.23; raft shadow takes z 0, boat foam z 3 above the hull]:** water_cell 0 · raft / raft strips 1 · occupant water-shadow 2 · wreck strip 2 · boat / chest 3 ·
  splash and foam strips 4 · white flash 4 (existing, above the occupant) · numeral + badge 5 · coins 6 (existing).
- **Strip playback:** every rendered sequence plays as a sprite strip with `steps(n, end)` over its `--*-ms` const.
  Step it with a compositor-only `transform` on the strip inside an `overflow: clip` box, not with `background-position`
  (that forces a paint per step on up to 20 tiles). Turbo shortens the duration and **never drops a strip frame**.
  Hard rule: **ms per strip frame ≥ 16.7 in every mode** (probe V41).
- **Const home:** every duration below is a CSS custom property on `:root`, read by JS; turbo overrides live only in
  `html.turbo`. No duration is written as a literal in two places (§3.1.2 law).

| new const | normal | turbo | note |
|---|---|---|---|
| `--pick-beat-ms` | 340 | 340 | not in the turbo set (S8.8) |
| `--pick-numeral-out-ms` | 60 | 60 | numeral leaves before the planks open |
| `--pick-raft-break-ms` | 240 | 240 | raft_break, 8 f |
| `--pick-drop-ms` | 140 | 140 | boat contact at +140 |
| `--pick-splash-ms` | 200 | 200 | +140 → +340, 6 f |
| `--pick-stagger-ms` | 30 | 30 | quick pick / same numbers only |
| `--unpick-beat-ms` | ~~120~~ **220** | ~~120~~ **220** | **[SUPERSEDED → S8.17]** `--boat-unpick-ms` retires; this is the one home |
| `--unpick-under-ms` | ~~70~~ **110** | ~~70~~ **110** | **[SUPERSEDED → S8.17]** occupant goes under |
| `--unpick-raft-delay-ms` | ~~20~~ **40** | ~~20~~ **40** | **[SUPERSEDED → S8.17]** |
| `--unpick-raft-ms` | ~~100~~ **180** | ~~100~~ **180** | **[SUPERSEDED → S8.17]** raft_return, 5 f |
| `--unpick-numeral-delay-ms` | ~~80~~ **140** | ~~80~~ **140** | **[SUPERSEDED → S8.17]** see the V39 note there |
| `--unpick-numeral-fade-ms` | ~~40~~ **80** | ~~40~~ **80** | **[SUPERSEDED → S8.17]** |
| `--reset-beat-ms` | 160 | 160 | must stay ≤ first landing − 20 in the active set (S8.7) |
| `--hit-wreck-ms` | 150 | 90 | boat_wreck, 5 f, starts at `--hit-stop-ms` |
| `--hit-boat-remove-ms` (existing) | 110 | 90 | **meaning changes:** chest starts rising (the wreck keeps sinking until 210 / 150) |
| `--chest-land-ms` (existing) | 220 | 130 | now the chest's rise, 110 → 330 / 90 → 220 |
| `--chest-breach-ms` (rev 4.4, named at S10 M3) | 240 | 160 | the moment the rising chest breaks the water surface, from the landing (S8.5: breach at 240 / 160); the thin contact foam starts here (`draw.js` `CHEST_UP`) |
| `--coin-delay-ms` (rev 4.4, named at S10 M3) | 180 | 120 | coin burst start after its chest's lid start in the win ceremony (§1 row 71: ceremony t0 + 180; §2.2 chest window: coins at 120 in turbo) |
| `--shot-floor-ms` (rev 4.4, used by the game since S10) | 150 | 150 | the minimum visual gap between two shot starts; the frozen step never goes below it (S8.29 / §2.2 floor rule 3) |
| `--round-floor-ms` (rev 4.4, used by the game since S10) | 1800 | 1800 | the minimum round time, the same in every mode (normal, turbo, reduced motion); after re-arm conditions are met the round still waits until 1800 ms since its start |
| `--boat-sink-ms` (existing) | 280 | 280 | **[no sink any more → S8.19: becomes a silent settle hold of the same length]** turbo v2 candidate 180, TO DECIDE after the Stake measurement (S8.8) |
| `--bob-y` (not a duration) | 1.2 % S | 1.2 % S | **[idle motion → S8.21]** vertical float added to the existing ±1.6° rock, same `--rock-period` 3.4 s and phase |

### S8.2 · PICK: the raft breaks away, the boat drops in (340 ms, non-blocking)

t0 = `togglePick` succeeds and the cell gains `.picked` (the pointerdown press ack, scale .985 over 80 ms, is
unchanged and comes first). The beat never blocks input: the next tap on any tile is handled at once.

| t (ms) | layer | property: from → to | easing | end / hold |
|---|---|---|---|---|
| 0 | cell | `.picked`; pick cue #1 (`A.playPick`, unchanged) | step | — |
| 0 | raft | static raft hidden, `raft_break` f0 shown (f0 ≡ `raft_idle`, so the swap is invisible) **[+ tap dip 0-50 and tap ripple 0-240 → S8.30]** | step | — |
| 0 → 60 | numeral | opacity 1 → 0 | `--leave` | hidden while the tile has no raft |
| 0 → 120 | badge | opacity 0 → 1, scale .6 → 1 (existing `--badge-fade-ms`) | `--ease` | held |
| ~~0 → 90~~ | ~~water_cell~~ | **[RETIRED → S8.23]** ~~opacity 0 → 1~~ | — | — |
| 0 → 240 | raft_break | f0 → f7, `steps(8, end)`; gravity is baked into the render (planks crack at f1, drift out ≤ 6 % W, tilt ≤ 15°, pass through WL) | baked | layer removed at 240 (f7 is fully below WL) |
| 0 | boat_idle | translateY −28 % S, opacity 0 (z raised above the upper neighbour for 0-140 only; it never covers a neighbour's numeral or badge) | — | — |
| 0 → 40 | boat | opacity 0 → 1 | linear | — |
| 0 → 140 | boat | translateY −28 % S → 0 (**contact**) | `cubic-bezier(.55,0,1,.45)` (gravity) | — |
| 140 → 190 | boat | 0 → +6 % S (hull goes under, clipped at WL) | `cubic-bezier(.2,.8,.4,1)` | — |
| 190 → 250 | boat | +6 % → −1.5 % S | `--ease` | — |
| 250 → 300 | boat | −1.5 % → 0 | `--ease` | **rest pose at 300** |
| 140 → 340 | pick_splash | f0 → f5, `steps(6, end)` | baked | removed at 340 |
| 340 → | boat + boat_water_shadow | **[SUPERSEDED → S8.18 rig tail + ramp, S8.21 idle]** idle float: existing rock ±1.6° plus `--bob-y`, period `--rock-period`, phase = cell index (existing) | linear loop | until the next beat |

**Tile at rest (picked):** ~~water_cell (z0)~~ **[RETIRED → S8.23]** · boat_water_shadow + ripples (z2) · boat hull + rig (z3) · boat_foam (z3, after) · badge top-left (z5). No numeral.
- **Numeral contrast:** the badge is an opaque plate, text `#F4E6C4` on `#3A2416` = **11.75:1** whatever is behind it.
  A centred numeral on bare lagoon measures **1.36-1.77:1** (and 4.13-4.29:1 on the darker water in front of the top-row
  ships), so it fails 4.5:1. **Law: no numeral on an open deck, not even for one frame** (probe V39); raft_break f0-f1
  (hairline cracks) still count as a closed deck.
- **Badge position** is the artotty S7 P1 box (top 4 % S, left 4 % S, 36 × 28 % S), identical on boat, water and
  chest tiles.
- **The boat silhouette** may overlap the badge rect (tile frame x 0-128 px, y 0-102 px) by at most 10 % of the badge
  area. The badge sits above it in z.
- **RG-C5:** PICK has no inputs. The same 340 ms, the same 14 strip frames and the same one cue play for the 1st and
  the 10th pick, at any bet, manual or quick. No outcome exists at pick time, and nothing may read the committed seed
  hash. The 10th pick has no "card full" flourish; a refused 11th tap gets only the existing press ack and status text.

### S8.3 · UNPICK: the occupant goes under, the raft comes back up (120 ms) **[SUPERSEDED → S8.17: 220 ms]**

> The table and the "Why 120 ms" reasons below are kept for the record only. Tim ruled 220 ms.

Tim's question "als je tegel uitzet komt de raft weer op?" is ruled **yes**. The raft comes back up.

| t (ms) | layer | property: from → to | easing | end / hold |
|---|---|---|---|---|
| 0 | cell | `.picked` removed; unpick cue #2 (`A.playUnpick`, unchanged) | step | — |
| 0 → 70 | occupant (boat, or the chest on a held-result tile, or nothing on a spent tile) | translateY 0 → +45 % S, clipped at WL | `cubic-bezier(.55,0,1,.45)` | removed at 70 |
| 20 → 120 | raft_return | f0 → f4, `steps(5, end)` (the frames are raft_break [6, 4, 2, 1, 0]: planks rise and close) | baked | at 120 the static `raft_idle` shows and the strip is removed |
| 120 | water_cell | opacity → 0 | step | under the raft by then |
| 80 → 120 | badge | opacity 1 → 0, scale 1 → .6 | `--leave` | — |
| 80 → 120 | numeral | opacity 0 → 1 | `--ease` | centred on the raft again |

**[SUPERSEDED → S8.17]** **Why 120 ms and not the suggested ~200:**
1. Undo must feel cheaper than commit. 120 against a 340 ms pick tells the player the pick is the event and the undo
   is a correction.
2. 120 is the current unpick length, so nothing the player already knows gets slower.
3. The raft still visibly rises: 5 strip frames of 20 ms each, every one of them shown for at least one 60 Hz frame.
   That is enough to answer Tim's "komt de raft weer op".
4. Jev put 1.00 on 120 ms with confidence 1.00.

**[SUPERSEDED → S8.17, numeral now at +140]** The numeral waits until +80 because raft_return frame 3 (≈ raft_break f1, planks almost closed) is on screen from
+80; before that the numeral would sit on water at 1.4:1.

**RG-C5:** no inputs, identical for every unpick, one cue per gesture. **[restated for 220 ms → S8.24]**

### S8.4 · CLEAR, QUICK / SAME NUMBERS, interrupts, locked board

**CLEAR:** every picked tile plays UNPICK at the **same t0**, with no stagger. **One** cue #2 per gesture. Total
~~120 ms~~ **220 ms [SUPERSEDED → S8.17]** whatever the count.

**QUICK and SAME NUMBERS:** the new set is diffed against the old one. **[sharpened → S8.20: only changed tiles move; V42 window → +700]**
- Tiles leaving the set play UNPICK at t0, all at once.
- Tiles entering the set play PICK at `t0 + rank × --pick-stagger-ms`, where rank = 0..9 is the tile's position in
  **ascending tile index** among the entering tiles. The order is reading order: a geometric fact, never anything else.
- Tiles that stay in the set play nothing; their boat keeps floating.
- **One** cue #1 per gesture, at t0.
- Worst case, 10 in and 10 out: 9 × 30 + 340 = **610 ms** **[SUPERSEDED → S8.20: 690 ms incl. the rig tail]**.
- Every layer of an entering tile's PICK table, including the numeral → badge swap, is delayed by the same rank
  offset. Until its offset runs out the tile shows f0 (the intact raft) and its numeral, because the fill-mode is
  `backwards`.

Why a stagger and not ten drops at once: ten simultaneous splashes read as one blob, while a 30 ms ripple reads as
ten spots being taken, which is Tim's "positie taking". It also spreads the paint over about 17 frames. (Jev:
stagger_index .61, confidence .41, below .50, so this is my own read.)

**Perf budget (quick pick):**
- All class writes happen in **one frame**. The stagger is `animation-delay: calc(var(--pick-rank) * var(--pick-stagger-ms))`,
  with no timers.
- At most 20 tiles animate at once.
- All S8 strips are preloaded and `decode()`d at load, never on the first pick.
- **Gate V42** **[window SUPERSEDED → S8.20: +700 ms]**: no long task > 50 ms from the QUICK pointerdown to +650 ms, at 4× CPU throttle, under the S7 CPU
  gate (CPU < 60 % before AND after the run).

**Interrupt rules (deterministic, so every pick stays identical and testable):**
- **I1 · A tap on a tile whose beat is in flight:** the running beat is cancelled on that frame and the new beat
  starts from its **canonical t0 pose**. For PICK that is the intact raft with its numeral. For UNPICK it is the
  occupant at rest with the badge. There is no mid-frame reversal and no queue; each tile has at most one beat in
  flight. Cost: a pose snap of at most one frame. I accept that in exchange for identical, verifiable beats.
- **I2 · The 11th pick is refused:** no beat. Only the existing press ack and the "card full" status text.
- **I3 · PLAY or an auto-commit while a pick, unpick or quick stagger is in flight:** on the PLAY pointerdown frame
  every tile snaps to the terminal pose of its current intent (picked = water + boat at rest; not picked = raft +
  numeral), and any pending stagger offsets are cancelled. That lands long before the first shell (+380 normal,
  +180 turbo).
- **I4 · Locked board during a draw:** unchanged. `.lock` (pointer-events none) runs from commit to re-arm, so no pick
  beat can start. Autoplay keeps the board disabled for the whole run.
- **I5 · A tap on a held result** (the board still shows the last round): the tap triggers RESET (S8.7) on every
  tile **except** the tapped one. The tapped tile plays only its own beat from its current state:
  - picked + hit: the chest goes under and the raft rises;
  - picked + missed: nothing goes under and the raft rises;
  - raft, with or without the drawn ring: the ring clears at 0 and PICK plays.

**RG-C5:** the stagger is ordering, not amplitude. No tile's beat changes in duration, frames, amplitude or cue with
the pick count, and the cue fires once per gesture, never once per tile.

### S8.5 · HIT: the shell wrecks the boat, a tile-filling chest surfaces

t0 = shell contact (landing). Keys marked **unchanged** are §1 T2/T3 and §2.1 law. The settle anchor stays at
**+330 / +220** (turbo), so §2 row 7 and the round budgets do not move.

| t normal | t turbo | layer | property: from → to | easing |
|---|---|---|---|---|
| 0 | 0 | flash (≤ 42 ms, z4 under the badge) + local hit-stop 60 ms + impact rig HIT (painted fire, shock ring, 5 shards) + cue #6 part 1 | **unchanged** | step |
| 0 → 60 | 0 → 60 | boat | frozen in its current float pose (bob and rock paused, existing `.impact-hit-stop`) | step |
| 60 → 210 | 60 → 150 | boat_wreck | f0 → f4, `steps(5, end)`. The boat_idle layer is removed at 60 (f0 ≡ the boat_idle rest pose); the wreck layer inherits the boat's frozen rock/bob transform, so nothing snaps. The hull splits amidships, the halves tilt ±12° and sink through WL | baked |
| 110 | 90 | chest_closed | appears at translateY +45 % S, fully below WL (clipped) | step |
| 110 → 240 | 90 → 160 | chest | +45 % S → −4 % S (breaks the surface) | `cubic-bezier(.2,.8,.4,1)` |
| 240 → **330** | 160 → **220** | chest | −4 % S → 0 = **settle point** (the anchor §2 row 7 reads) | `--ease` |
| 110 → 330 | 90 → 220 | chest_surface_foam | f0 → f5, `steps(6, end)` | baked; removed at the end |
| 110 → 330 | 90 → 220 | chest_water_shadow | opacity 0 → 0.6 | linear |
| 240 | 240 | cue #6 part 2 (chest weight + creak), **unchanged** | lands on the surface breach in normal mode | — |
| 330 → 430 | 220 → 260 | static tail, then the chest floats (the same rock + `--bob-y` as the boat) | — | loop |
| all | all | ~~water_cell and~~ badge stays; it never leaves a raft-less tile **[water_cell RETIRED → S8.23]** | — | — |

**What sits under the chest: open water, no raft.** A raft means "free number", so a raft under the chest would mix
two states on one tile. Tim also said the chest replaces the tile. (Jev: water .87, confidence .74, followed.)

**Chest size ("fills the tile"):**
- The closed chest body is 88 % W wide (310 px in the tile frame), top at 34 % S, sitting in the water at WL. Its
  scale is fixed at 1.00: the overshoot is carried by position (−4 % S), because a 1.06 scale on a tile-filling chest
  would close the gap to its neighbours.
- ~~The open chest (win ceremony only) keeps Tim's 2026-09-23 ruling: the lid top is ≥ 6 % S at rest, and at the
  existing 1.066 open overshoot around the WL anchor the lid top stays at ≥ 0.6 % S, inside the tile.~~
  **[SUPERSEDED → S8.41 (Tim 2026-09-24): the lid may use the row gap; ≥ 6 CSS px clearance to the row above, lid capped per layout, chest never shrunk]**

**Numeral on the chest: the badge stays; the number is NOT covered.** Tim allowed covering it. I recommend against it
(Tim Q1), for three reasons:
1. The board is the player's record of *which* numbers were drawn. The provably-fair receipt lists drawn numbers, and
   a board of anonymous chests cannot be checked against it at a glance.
2. The number keeps one position through every state: boat, then wreck, then chest, then reset (artotty S7 P1).
3. The closed chest's top at 34 % S already clears the badge (bottom 32 % S), so the badge costs the chest no area.

(Jev: covered .48 vs badge .44, confidence .21, below .50, so this is my policy-default read.)

**Superseded here:** the §1 T2 beat of record and T7's "`raft_cell_lit`" (see the pointers in those rows). A hit no
longer lights a raft, because there is no raft on a picked tile. T7's persistent factual board state is now the chest
itself plus its badge.

**Win ceremony (settle, `payout >= wager && payout > 0`) is unchanged in timing:**
- The lid opens through the `chest_lid_open` strip: f0 → f5, `steps(6, end)` over `--win-chest-open-ms` (180 / 120).
  This replaces the three stills closed / mid / open. `--win-chest-mid-ms` is retired.
- Hit-stop, stagger, window, coins, glow and count-up are exactly §1 T8/T9. The coins layer is re-rendered for the
  new chest mouth.
- **No-win settle:** the chest stays shut at the existing `brightness(.94) saturate(.92)`, with no glow, no coin node,
  no cue and no count.

**RG-C5:**
- The beat is identical for hit #1 and hit #10, at 1.00× and at 50×, at any bet or pick count. There is one wreck
  strip, one chest rise and one cue set per hit.
- It never starts before the landing frame: the wreck strip can only be triggered by a landing on a picked tile.
- Turbo compresses only the dwell keys, as in §2.2. Flash 42, hit-stop 60 and the cue set are on the FIXED list,
  unchanged.
- The chest carries no gold, glow or light in the draw; the lid only opens behind the win gate.

### S8.6 · MISS on a picked tile, and a drawn number that was not picked

**[SUPERSEDED → S8.19: an unhit boat does nothing at settle; it stays on the water. The table and the three bullets below are kept for the record only.]**

**Picked, never drawn (settle, existing `markMissSpent` moment, once per round):**

| t (ms) | layer | property: from → to | easing | end / hold |
|---|---|---|---|---|
| 0 → 280 | boat | translateY 0 → +45 % S, clipped at WL (`--boat-sink-ms`) | `cubic-bezier(.55,0,1,.45)` | removed at 280 |
| 200 → 280 | boat | opacity 1 → 0 (a safety net only, in case clip-path fails) | linear | — |
| 280 | cell | `.spent`: water_cell stays; the existing spent-foam wake band moves to WL (centre 88 % S, 56 % S wide, 8 % S tall, opacity .8); badge stays at opacity 1 | step | until RESET |

- **No wreck frames on a miss.** A wreck means a hit and a quiet sink means a miss; the two never share a frame
  (probe V43).
- **No raft returns at settle.** Until the next round the board keeps showing what you claimed.
- Sink cue #9 plays once per round (existing). This supersedes MOTION-SPEC-CHEST § 3's "dim raft + crescent": there
  is no raft left on a picked tile to dim.

**Drawn but not picked:** unchanged. The SPLASH impact rig plays on the raft, the grey `.drawn` ring (inset 22 %,
2 px `--muted`) appears, and the numeral stays centred on the raft. **The raft never breaks from a shell.** Breaking is
reserved for the player's own pick, so nothing that lands next to your boat can look like "almost yours" (probe V44).

**[SUPERSEDED → S8.19: four states at settle]** **The board at settle has five states, separable by silhouette alone (not by colour):**

| tile | meaning |
|---|---|
| raft + centred numeral | not picked, not drawn |
| raft + centred numeral + grey ring | not picked, drawn |
| water + chest + badge | picked and drawn (hit) |
| water + wake band + badge, no occupant | picked, not drawn |
| water + boat + badge | exists only during the draw; at settle every picked tile is either a chest or a wake |

**RG-C5** **[SUPERSEDED → S8.19 / S8.24: there is no sink]**: the sink is identical on every missed tile and in every round, and it fires once per round whatever the
count. Settlement lighting and sound are untouched by S8: `payout < wager` stays silent and unlit, and nothing here
adds a node to the settlement channel.

### S8.7 · RESET: the next round (160 ms, identical in both modes)

t0 = the first interaction on a held result, or the PLAY / auto-commit pointerdown. Picks persist across rounds
(`round.next()` keeps `state.picks`), so a picked tile goes back to **water + boat**, not to a raft. Rafts come back
only through UNPICK, CLEAR or QUICK.

| tile | t (ms) | property: from → to | easing |
|---|---|---|---|
| chest | 0 | settled-win / settled-nowin filters, glow and coins removed | step |
| chest | 0 → 120 | chest translateY 0 → +45 % S, clipped at WL; removed at 120 | `cubic-bezier(.55,0,1,.45)` |
| ~~chest, spent~~ | 0 | ~~spent wake band off~~ **[SUPERSEDED → S8.19: no wake band exists; missed boats never left]** | step |
| chest **[→ S8.19: hit tiles only]** | 40 → 160 | boat_idle **resurfaces**: translateY +45 % S → 0, clipped at WL; then idle float | `cubic-bezier(.2,.8,.4,1)` |
| drawn (raft) | 0 → 120 | ring opacity .7 → 0 | linear |
| all others | — | nothing | — |

- No splash and no cue: reset is housekeeping, not an event. The boat **resurfaces** instead of dropping, because a
  drop means a new claim.
- **Constraint (probe V40):** `--reset-beat-ms` ≤ `--first-shot-delay-ms` + `--shell-flight-ms` − 20 in the active
  const set. Normal: 160 ≤ 360. Turbo: 160 ≤ 160, exactly at the limit. If a turbo v2 lowers the first shot or the
  flight, the reset must shrink with it. The round never waits for the reset.

**RG-C5:** the same frame for every tile class, independent of the last round's outcome; it plays identically after a
50× win and after a 0-hit round.

### S8.8 · TURBO: "as fast as Stake"

**The Stake reference is TO MEASURE.** No Stake number appears in this document as fact. The orchestrator measures
it; this section fixes what gets measured, how the result maps onto our consts, and what can never move.

**What turbo touches in S8:**
- **Pick-phase beats (PICK, UNPICK, CLEAR, QUICK, RESET) are not in the turbo set.** The pick phase runs at the
  player's pace and never blocks input, so there is no speed to gain. (Jev: no .90, confidence .80, followed.)
- **Draw-phase beats compress with the existing turbo keys** (the S8.5 table, right-hand column). Strips play all
  their frames over the shorter const. The slowest step is 18.0 ms per frame (boat_wreck, 5 f in 90 ms), above one
  60 Hz frame.
- **Per-hit feedback is identical in kind in both modes** (RG-C5 sign-off, `output/rgc5-s7/SIGNOFF.md`,
  "COMPLIANT-WITH-CONDITION"): the same strips, the same cue set, flash 42 and hit-stop 60 on the FIXED list, and
  sub-wager settlement silent and unlit. Only dwell compresses.

**Measurement protocol for the Stake reference (orchestrator):**
- **m1** Capture a screen recording at **60 fps** of Stake Keno with **turbo ON and OFF**: 10 picks, ≥ 5 rounds each,
  same device class as our verotty runs. Record device, browser and date.
- **m2** Frame-count these segments per round:
  - **T_first:** bet press → first number revealed;
  - **T_ball:** reveal-to-reveal interval (median + max);
  - **T_last:** last reveal → result or amount shown;
  - **T_rearm:** result → bet control usable again;
  - **T_round:** bet press → bet control usable again.
- **m3** Note whether Stake has any travel or anticipation phase before a reveal. Unknown until measured.
- **m4** Measure our build with the same protocol (verotty) so the comparison is like for like.

**Parameter set** (the turbo S7 column is the build; the v2 column is a *proposal*, applied only where the measured
Stake segment is faster than turbo S7):

| const | normal | turbo S7 (built; 10-hit measured 2741-2750) | floor (§2.2, hard) | turbo v2 proposal |
|---|---|---|---|---|
| `--first-shot-delay-ms` | 60 | 40 | — (must still let the ack paint first) | 40 |
| `--shot-step-ms` | 340 | 150 | **150** | 150 |
| `--shell-flight-ms` | 320 | 140 | ≥ 0.9 × step | 140 |
| `--hit-beat-ms` | 430 | 260 | **260** | 260 |
| `--miss-beat-ms` | 300 | 180 | — | 150 |
| `--settle-gap-ms` | 200 | 120 | — | 80 |
| `--boat-sink-ms` **[→ S8.19: silent hold, same value]** | 280 | 280 | — | 180 |
| `--chest-stagger-ms` / `--chest-window-ms` | 70 / 640 | 40 / 420 | ≥ 2 lids overlap max | 40 / 420 |
| `--autoplay-gap-ms` | — | 450 | STOP must be reachable (A1) | 450 |
| round floor | — | — | **1800 commit → re-arm** | — |
| **0-hit round (authored)** | 4280 | 2170 | ≥ 1800 | **2000** = 40 + 1350 + 140 + 150 + 80 + 180 + 60 |
| **10-hit round (authored)** | 5380 | 2790 | ≥ 1800 | **2750** = 40 + 1350 + 140 + 220 + 80 + 860 + 60 |

**Mapping rule:**
1. For each segment, turbo = **max(measured Stake segment, our floor)**.
2. If Stake is faster than a floor on any segment (most likely `T_ball` < 150 ms), **do not lower the floor**. It goes
   to Tim (Q3). **[Q3 ANSWERED 2026-09-24 → S8.29: keep ≥ 150 ms between shot starts and queue faster results]** The floors exist because below them a hit becomes a strobe, and §2.2 says they are rejected at review,
   not negotiated.
3. Parity with Stake may only be claimed once m1-m4 are measured on both builds.

**RG-C5:** turbo stays one const set, chosen before the run and frozen for it (§2.2, A5, A9). Nothing in it depends
on an outcome. The v2 candidates only shorten dwell (miss beat, settle gap, sink). None of them touches the FIXED
list.

### S8.9 · RG-C5: how every new beat complies (summary)

| beat | identical regardless of bet / pick count / running hits / payout | module-const timing | sub-wager settle silent + unlit |
|---|---|---|---|
| PICK | no inputs; one strip set, one cue per gesture; the 10th pick = the 1st | `--pick-*` on `:root`, not in turbo | n/a (before commit) |
| UNPICK / CLEAR **[→ S8.24, 220 ms]** | no inputs; one cue per gesture | `--unpick-*` | n/a |
| QUICK | per-tile beat identical; offset = index rank (ordering, not amplitude); one cue | `--pick-stagger-ms` | n/a |
| HIT | one wreck + one chest rise + one cue set per hit, hit #1 = hit #10, 1.00× = 50× | existing hit keys + `--hit-wreck-ms` | the chest carries no light; the lid opens only behind the win gate |
| ~~MISS (sink)~~ **[SUPERSEDED → S8.19 / S8.24: no sink]** | identical on every missed tile, once per round | `--boat-sink-ms` | the existing sink cue #9 only; no glow, no count |
| RESET | identical for every tile class, whatever the last outcome | `--reset-beat-ms` | no cue, no light |
| TURBO | one pre-run set, frozen; FIXED list untouched | `html.turbo` block only | unchanged (A6) |

**Also binding:**
- No S8 animation may read the server seed, the nonce, the drawn set before its landing, the balance or the payout.
- The float phase is the cell index; no randomness is used in any pick or hit beat.
- No raft adjacent to a pick reacts to anything.
- The §1 T12 bans apply in full: no near-miss, no LDW celebration, no outcome-scaled juice.

### S8.10 · Reduced motion (`prefers-reduced-motion: reduce`)

| beat | behaviour |
|---|---|
| PICK **[water_cell RETIRED → S8.23; no idle loops → S8.21]** | at 0: raft → water_cell step, boat at its rest pose, badge swap (opacity only); no splash, no bob |
| UNPICK / CLEAR / QUICK | a step at 0 (occupant removed, raft_idle and numeral shown); no stagger |
| HIT | ~~existing (§1 T3: hit-stop 0; the boat is removed and the chest is at rest at 0); no wreck strip, no foam~~ **[SUPERSEDED → S8.42: calm local highlight + crossfade to the closed chest, beat table there]** |
| MISS | ~~boat removed at 0 → `.spent`~~ **[SUPERSEDED → S8.19: the boat stays, nothing changes]** |
| RESET | a step at 0 |

### S8.11 · Asset list for the Blender render (Tripo models → sprite strips)

**Global render contract (applies to every row):**
- **[SUPERSEDED → S8.23: one perspective camera `S8_cam`, 40°]** **One camera for all tile layers.** Match it by registering a 352 × 320 test deck to the shipped
  `art/r3/deck/raft_cell.png`. Acceptance: the four deck corners of `raft_idle` land within **2 px** of the plate's
  corners. Use orthographic if the plate shows no measurable taper, otherwise a perspective camera whose front/back
  deck-width ratio matches the plate within 1 %.
- **Water:** a **holdout** plane at the world water surface. Every pixel below it renders alpha 0. In the tile frame
  the hull or chest front-centre contact point sits at **(176, 282)** = WL.
- **Light and look:** key light direction, stylisation and palette as in the shipped `raft_cell.png` /
  `pick_boat.png` and the Tripo brief (§1 style). No text, letters, digits or glyphs anywhere: the boat v1 hull plates
  that read "O X 5" / "V D" must be removed before the first render. artotty gates the look.
- **Output:**
  - PNG, RGBA 8-bit, straight (unassociated) alpha, sRGB, view transform Standard, motion blur off.
  - Frames named `<name>_<NNN>.png` from `000`, into `art/s8/<name>/`.
  - codotty packs each sequence into a horizontal strip (frames left → right, no padding).
- **Frame rate:** frames are authored at **30 fps against the normal duration** (≈ 30-37 ms per frame). The ms column
  is the source of truth; turbo replays the same frames faster.
- **Registration per canvas size** **[SUPERSEDED → S8.23: every tile layer on 432 × 488, tile frame at (40, 168); the 352 × 320 and 352 × 352 classes retire]:**
  - **352 × 320:** the tile frame fills the canvas (offset 0, 0). CSS: `inset: 0`.
  - **352 × 352:** the tile frame sits at (0, 32), which leaves 32 px of headroom on top. WL is at canvas y 314.
    CSS: width 100 %, top −10 % S, height 110 % S.
  - **432 × 488:** the tile frame sits at (40, 168). WL is at canvas (216, 450). CSS: left −11.364 % W,
    width 122.727 % W, top −52.5 % S, height 152.5 % S.
  - This replaces the S7 `--boat-*` / `--chest-*` anchor vars for S8 assets: every canvas is at tile scale 1:1.
- **Decoded memory budget for the whole list ≤ 24 MiB.** It computes to **22.17 MiB** **[SUPERSEDED → S8.23: 36.99 MiB on 432 × 488 uncropped; Q6 ANSWERED → S8.35: ship cropped to content with offsets]**. Retired assets free memory:
  `raft_cell.png`, `raft_cell_lit.png`, `pick_boat.png`, `pick_boat_shadow.png`, `chest_closed/mid/open.png`,
  `chest_shadow.png`.

| # | name | frames @30 (normal ms → turbo ms) | canvas px | loop / one-shot | alpha | content and hard checks | Tripo source |
|---|---|---|---|---|---|---|---|
| 1 | `raft_idle` | 1 (static) | 352 × 320 | static | yes | Whole raft seen from the top, the replacement for `raft_cell.png`. Alpha coverage 0.80-0.86 of the canvas (shipped plate: 0.835). No digits (the numeral is DOM). | raft (planks separable) |
| 2 | `raft_shadow` | 1 | 352 × 320 | static | yes | Soft contact shadow on water for the raft; replaces `raft_cell_shadow.png` only if artotty says the old one no longer matches. | raft |
| 3 | `raft_break` | **8** (240 → 240) | 352 × 320 | one-shot | yes | **f0 must be pixel-identical to `raft_idle`.** f1: cracks, gaps 2-3 px, deck dips 2 % S. f2-f6: planks drift out ≤ 6 % W, tilt ≤ 15°, fall with gravity ease-in through WL (holdout). **f7: max alpha ≤ 0.05** (everything under). No foam in this layer. | raft, planks as separate objects (5-7 planks + 2 beams + lashings) |
| 4 | `raft_return` | **5** (100 → 100) | 352 × 320 | one-shot | yes | **No render:** raft_break frames **[6, 4, 2, 1, 0]** packed as their own strip. Last frame ≡ `raft_idle`. | — |
| 5 | ~~`water_cell`~~ **[RETIRED → S8.23]** | 1 | 352 × 320 | static | yes | The water in the hole where the raft was. Inner 80 % alpha ≥ 0.95, 10 % feather to 0 on all 4 sides, 3-4 px foam rim. Deeper teal than the lagoon: **target mean relative luminance 0.15-0.25** in the inner area (lagoon measured 0.43-0.57). Luma std ≤ 0.04 so the boat reads. It must hide the ships behind the top row. | none (Blender water shader) |
| 6 | `pick_splash` | **6** (200 → 200, starts at +140) | 352 × 320 | one-shot | yes | Contact splash at the hull's WL: a crown peaking at f2 (top ≥ 40 % S = y 128), a ring widening to ≤ 100 % W by f5, alpha baked to fade. Stays inside the canvas. | none (particles or hand-animated mesh) |
| 7 | `boat_idle` | 1 | 432 × 488 | static (CSS float) | yes | Boat afloat, hull below WL cut by the holdout. Visible top (pennant) at ≥ 6 % S (canvas y ≥ 187); width 72-76 % W, centred on canvas x 216. Skull sail readable at 44 px tile height. Overlaps the badge rect (tile frame x 0-128, y 0-102) by ≤ 10 % of the badge area. | boat v1 (hull glyphs removed) |
| 8 | `boat_water_shadow` | 1 | 432 × 488 | static | yes | Dark underwater tint around the hull below WL, max alpha 0.6. Replaces `pick_boat_shadow.png`. | boat |
| 9 | `boat_wreck` | **5** (150 → 90) | 432 × 488 | one-shot | yes | **f0 must be pixel-identical to `boat_idle`.** f1: a jagged crack amidships, halves apart ≤ 8 % W, 3 plank chips. f2-f3: halves tilt ±12° and sink through WL. f4: only the mast tip is left, ≤ 5 % S above WL. **No fire in this layer** (fire belongs to the impact rig). Debris may rise to canvas y ≥ 0. | boat, split in Blender with a jagged bisect (not a Tripo job) |
| 10 | `chest_closed` | 1 | 352 × 352 | static (CSS float) | yes | Floating closed chest that **fills the tile**: body width 88 % W (310 px, x 21-331), top at 34 % S (canvas y 141), WL contact at canvas (176, 314), part below WL cut. Wood + silver bands, **no text or digits**. No gold showing. | chest (lid separate) |
| 11 | `chest_lid_open` | **6** (180 → 120) | 352 × 352 | one-shot | yes | f0 ≡ `chest_closed`. The lid hinges back: f1 20°, f2 50°, f3 85°, f4 110°, f5 100° (rest). ~~**f5 lid top ≥ 6 % S (canvas y ≥ 51)**~~ **[SUPERSEDED → S8.41: ≥ 6 CSS px to the row above, per-layout cap]**. ~~The gold pile inside is visible from f3.~~ **[CORRECTED → S8.41 amendment: the rendered strip shows gold from f1]** f5 is also the static open chest; there is no separate file. | chest, lid pivot on the back edge |
| 12 | `chest_coins` | 1 | 352 × 352 | static (CSS flight, existing keys 180 / 380 / 620) | yes | Coin spray rising out of the new chest mouth, inside x 10-90 % W. Replaces `chest_coins.png`. | coins (Blender) |
| 13 | `chest_surface_foam` | **6** (220 → 130, starts at +110 / +90) | 352 × 352 | one-shot | yes | A water sheet sliding off the chest plus a foam ring at WL: ring 60 % W at f0, 100 % W at f5, alpha baked to fade. Must not look like the pick splash (no crown): a pick splash means "claimed", this foam means "surfaced". | none |
| 14 | `chest_water_shadow` | 1 | 352 × 352 | static | yes | Underwater silhouette under the chest, footprint 92 % W, max alpha 0.6 (CSS takes it 0 → .6). | chest |

**Not in this list, on purpose:** the pick drop, the unpick sink, the miss sink, the reset resurface and the chest rise
are CSS translates of rows 7 and 10 behind the WL clip. Known artefact: the clip is a straight line while a 3/4 hull
meets the water on an ellipse, so for ≈ 50 ms the stern can show "under" the water. Fallback if artotty rejects that:
a baked `boat_sink` strip, 6 f, 432 × 488, +4.8 MiB (the list would then be 26.97 MiB, so the budget line would need
Tim's ok). The cannon (separate barrel) is outside the tile layers and outside this list.

### S8.12 · Superseded lines and amendments needed elsewhere (not applied here)

- **This doc:** §1 T2 beat of record, §1 T7 bullet 1, §2 row 5 and the §2.2 `--hit-beat-ms` turbo row now point to
  S8.5.
- **MOTION-SPEC-CHEST.md:** § 1 (pop / unpick) → S8.2 / S8.3. § 2 rows for "boat removed / raft_cell_lit / chest in
  at −26 % / 0.72 / overshoot 1.06 / raft dip" → S8.5. § 3 spent = water + wake + badge (S8.6). § 5 no-win chest
  filter unchanged. § 6 z table → S8.1. **[§ 3 spent → S8.19: no spent state; the missed boat stays]**
- **AUDIO-SPEC-D14.md** (audio-design-director):
  - cue #1 / #2 stay at t0, once per gesture (CLEAR and QUICK included).
  - Optional new water "plop" at pick contact +140: one per gesture, a fixed module const, never per tile. It is
    only added if the audition gate passes.
  - No new hit cue: #6 part 2 at +240 now lands on the chest's surface breach.
- **framework/arcade.css / js** (codotty, after the renders land): the const list in S8.1; the WL clip wrappers;
  strip stepping by transform; the badge shown on every raft-less tile; `.picked` no longer implying a raft.

### S8.13 · New probes (verotty; gateotty for the strips)

- **V38:** the PICK frame + cue trace is identical for pick 1 and pick 10, manual vs QUICK (start offset excluded),
  at bets 0.10 and max.
- **V39:** on every frame of every beat, the centred numeral has opacity 0 whenever the deck is open: raft_break
  f ≥ 2, raft_return frame index ≤ 2 (= raft_break f ≥ 2), or no raft at all. f0 and f1 (hairline cracks only) are
  the only raft frames a numeral may sit on.
- **V40:** the reset completes before the first landing in both modes (`--reset-beat-ms` ≤ first shot + flight − 20).
- **V41:** every strip shows every frame for ≥ 16.7 ms in both modes.
- **V42** **[→ S8.25: +700 ms]:** a 10-out / 10-in QUICK causes no long task > 50 ms up to +650 ms (4× throttle, CPU-gated before and after).
- **V43** **[SUPERSEDED → S8.25]:** `boat_wreck` is shown only on hit tiles and the quiet sink only on picked-missed tiles; they are never
  shown together.
- **V44:** over 200 rounds, a raft on a not-picked tile never shows `raft_break` / `raft_return` except through
  PICK / UNPICK / QUICK / CLEAR.
- **Strip gates (gateotty):**
  - raft_break f0 ≡ raft_idle and boat_wreck f0 ≡ boat_idle, byte-identical after packing;
  - raft_break f7 max alpha ≤ 0.05;
  - ~~chest_lid_open f5 lid top ≥ canvas y 51~~ **[SUPERSEDED → V58]**;
  - no alpha below the WL row except the water/shadow rows.
  - Must-fail control for each gate: the previous export, or an off-by-one frame.

### S8.14 · Open questions for Tim (my recommendation first) **[ANSWERED 2026-09-24 → S8.16: Q1 yes, Q2 both at once, Q3 re-asked in S8.26 and ANSWERED in rev 3 → S8.29, Q4 no]**

1. **The number on a chest.** You allowed covering it. **Recommendation: keep the small top-left badge.** It sits in
   the same place as on the boat, it lets the player check the board against the drawn numbers, and the closed chest
   does not reach it anyway.
2. **Pick order.** **Recommendation: the raft breaks and the boat falls in from above into the gap** (340 ms; the fall
   is 28 % of the tile, so it reads on a phone). The literal alternative, where the boat lands on the raft first and
   the raft then gives way, drops only ~8 % of the tile (4-6 px on a phone) and takes ~120 ms longer.
3. **Turbo vs our speed floor.** If Stake turns out to reveal balls faster than one per 150 ms, **recommendation:
   keep the 150 ms floor** and match Stake only on the segments above the floor. Below 150 ms a hit becomes a flicker
   you cannot read.
4. **A picked number that does not come in.** **Recommendation: the boat sinks at the end of the round and the open
   water stays until the next round**, so you still see what you picked. The raft does not come back until you unpick.

### S8.15 · Jev log (one batched `choice` call, `jev-1.13.0`, 1065 in / 225 out)

| question | Jev | probabilities | conf | ruling |
|---|---|---|---|---|
| chest_base | water | .87 / raft_returns .13 | 0.74 | followed |
| numeral_on_chest | covered | covered .48 / badge .44 / centred .08 | **0.21** | < .50, policy default → **badge** (S8.5), asked as Tim Q1 |
| quick_pick_timing | stagger_index | .61 / simultaneous .34 / random .05 | **0.41** | < .50, policy default → stagger_index (same) |
| unpick_ms | ms120 | 1.00 / 0 / 0 | 1.00 | followed (overrides the orchestrator's ~200 suggestion, reasons in S8.3) **[OVERRIDDEN by Tim → 220 ms, S8.17]** |
| turbo_pick_beats | no | .90 / .10 | 0.80 | followed |
| judgement (noul) | 0.68 | — | — | human judgement needed → S8.14 |

Guards: no money, RNG, payout or verification decision went to Jev. Every row below 0.50 fell back to the policy
default and says so.

---

## § S8 rev 2 · Tim's rulings of 2026-09-24

**Written** 2026-09-24 by game-designer (claude-opus-5-5), session 8, rev 2. **Inputs:** HANDOFF § SESSION 8 OPEN
(Tim's answers to S8.14, his art brief v2, the v2 Blender camera, the v2 preview wiring) and the live timing table in
`preview-s8/preview.js` (`T`, lines 9-44). Where rev 2 and S8.0-S8.15 disagree, rev 2 wins, and each superseded line
above carries a pointer here. Presentation only: no code, money, RNG or paytable file was touched for this revision.
**Rev 3 (S8.28-S8.39) follows this section and wins where the two disagree.**

### S8.16 · Index of the rulings

| # | Tim ruled | replaces | text |
|---|---|---|---|
| R1 | UNPICK takes 220 ms. CLEAR plays the same beat on every picked tile at one t0 | S8.3 (120 ms), S8.4 CLEAR total, S8.1 unpick consts | S8.17 |
| R2 | PICK stays ≈ 340 ms. The raft breaks while the boat falls (S8.14 Q2 "beide"). Rig follow-through after contact; foam at contact | S8.2 boat rows and last row | S8.18 |
| R3 | Picks and their boats persist between rounds. Only the last draw's outcomes and effects reset (S8.14 Q4 "nee, de boot blijft gewoon liggen") | S8.6 miss sink, S8.7 spent rows, S8.10 MISS row, V43 | S8.19 |
| R4 | QUICK replaces the selection and moves only the tiles whose selection state changes | S8.4 QUICK (sharpened), V42 window | S8.20 |
| R5 | Idle: boat bob with phase per tile and a lagging rig; raft micro-float; the raft's water contact breathes; hidden layers stay still | S8.1 `--bob-y` row, S8.2 last row | S8.21 |
| R6 | Numerals: Lilita One, warm cream, smaller, half the extrusion, optically centred, in raft perspective. The badge on boats stays (S8.14 Q1 = yes) | S8.14 Q1 | S8.22 |
| R7 | Every tile layer sits on the 432 × 488 canvas with the tile frame at (40, 168). Raft and boat share one perspective camera. The square water_cell is retired | S8.1 WL + z, S8.11 contract and rows 1-6, 10-14 canvas | S8.23 |

### S8.17 · UNPICK and CLEAR: 220 ms

t0 = `.picked` removed and unpick cue #2 plays (once per gesture, unchanged).

| t (ms) | layer | property: from → to | easing | end |
|---|---|---|---|---|
| 0 → 110 | boat, all layers together (hull, rig, water shadow, ripples) | hull + rig translateY 0 → +45 % S, clipped at WL, still rocking as they go; water shadow + ripples opacity 1 → 0 | gravity `cubic-bezier(.55,0,1,.45)`; opacities linear | removed at 110 |
| 0 → 60 | boat_foam | opacity 1 → 0 | linear | removed at 60 |
| 40 → 220 | raft_return | f0 → f4, `steps(5, end)`, 36 ms per frame (raft_break frames [6, 4, 2, 1, 0]) | baked | static `raft_idle` from 220 |
| 40 → 220 | raft_shadow (once it is re-registered, S8.23) | opacity 0 → 1 | linear | — |
| 140 → 220 | badge | opacity 1 → 0, scale 1 → .6 | `--leave` | — |
| 140 → 220 | numeral | opacity 0 → 1 | `--ease` | on the raft, locked to its float (S8.21) |

**CLEAR** plays this table on every picked tile at the same t0: no stagger, one cue #2, **220 ms whatever the count**.
Interrupt rules I1-I5 (S8.4) are unchanged; I1's canonical UNPICK t0 pose is the boat at rest with its badge.

**Why 220, and undo still costs less than commit.** Tim chose 220 ms from his 180-250 range so the sink and the raft
coming back up can be read. Undo still costs less than commit: 220 < 340 ms (420 counting the rig tail), a ratio of
0.65 where S8.3 had 0.35. Three of the four S8.3 reasons no longer hold. 120 ms was the old unpick length, and the
player now waits 100 ms longer for an undo, which Tim accepted in exchange for legibility. Jev's 1.00 on 120 ms is
overridden by the owner. Strip frames are 36 ms each, more than twice the 16.7 ms floor (V41).

**V39 note (open, Tim Q5 in S8.26).** Return frame 2 is raft_break f2 (open deck) and is on screen from 112 to 148 ms.
The numeral starts at 140 with an ease-out, so for up to 8 ms (at most one 60 Hz frame) a partly visible numeral sits
over an open deck. This is computed from the const table, not measured on a capture. Recommendation: start the numeral
at **148** (the next strip frame) and keep its end at 220. Until Tim rules, the build uses his 140 and V39 carries this
one known exception, 140-148 ms on UNPICK only.

**Consts (all on `:root`, same values in turbo, the pick phase is not in the turbo set per S8.8):**
`--unpick-beat-ms` 220 · `--unpick-under-ms` 110 · `--unpick-foam-out-ms` 60 (new) · `--unpick-raft-delay-ms` 40 ·
`--unpick-raft-ms` 180 · `--unpick-numeral-delay-ms` 140 · `--unpick-numeral-fade-ms` 80. `--boat-unpick-ms` retires;
`--unpick-beat-ms` is the one home (§3.1.2 law). Preview source: `preview.js` `UNDER`, `RAFT_RET_AT`, `RAFT_RET`,
`NUM_BACK_AT`, `UNPICK_BEAT`, `FOAM_OUT`.

### S8.18 · PICK: ≈ 340 ms, the raft breaks during the fall, rig follow-through, contact foam

Tim's Q2 answer ("terwijl de boot valt breekt het vlot") is what S8.2 already specifies: raft_break (0-240) runs
under the drop (0-140). The S8.2 table stands, with these amendments:

- **Two boat layers since v2:** `boat_hull` and `boat_rig` (split at local z 0.335; rig pivot at the mast base =
  canvas (276.5, 260.8)). Both run the S8.2 drop, dip, overshoot and rest rows together.
- **Rig follow-through** on its own transform layer, composed with the idle sway so nothing snaps. Rotation about the
  mast-base pivot, `ease-in-out` between keys:

  | t (ms) | 140 (contact) | 190 | 260 | 330 | 420 |
  |---|---|---|---|---|---|
  | rig rotate | 0° | −4° | +2° | −0.8° | 0° |

- **Contact foam:** `boat_foam` opacity 0 → 1 and scale .92 → 1 over **140 → 190 ms**, then held. It lies on the water
  only (pre-occluded by hull and rig), rides the hull's bob and never the drop.
- **Water shadow + ripples:** opacity 0 → 1 over 140 → 240 ms. This was a builder addition and is adopted here.
- **Idle start:** at 340 ms the idle amplitude ramps 0 → 1 over 400 ms (ease-out), so the rest pose never snaps into
  a phase-offset loop. This was a builder deviation (HANDOFF) and is adopted here.
- **water_cell row retired** (S8.23).
- **Beat end:** the visual beat ends at 340 ms and the rig tail at 420 ms. Anything that measures "pick finished"
  (V42's window, I3's terminal pose) uses 420.

New consts, same in turbo: `--pick-rig-keys-ms` 140 / 190 / 260 / 330 / 420 with `--pick-rig-deg`
0 / −4 / +2 / −0.8 / 0 · `--pick-foam-in-ms` 50 (starts at `--pick-drop-ms`) · `--pick-shadow-in-ms` 100 ·
`--float-ramp-ms` 400.

### S8.19 · NEW ROUND: picks and boats persist

Tim: "de boot blijft gewoon liggen, volgende ronde reset". The rules of record:

- Picks and their boats persist between rounds (`round.next()` keeps `state.picks`, as S8.7 already said).
- Only the previous draw's outcomes and effects reset: hit chests, the grey drawn rings on rafts, and every
  highlight, glow, coin and settle filter.
- **A boat becomes a raft again only through UNPICK, CLEAR or QUICK** (S8.17, S8.20). No other path brings a raft
  back.

**MISS at settle (replaces the S8.6 miss table and its bullets):** an unhit boat does nothing at settle. It keeps
floating with its badge, into the next round and beyond. There is no sink, no wake band and no visible `.spent`
state. A miss shows as the absence of a hit, which is also the strictest reading of RG-C5: nothing on the board
marks a loss. Sink cue #9 now has no motion to sit on (hand-off to audio-design-director below).

**Round length must not move.** `settleAfterPresentation` in `js/game.js` awaits the miss sinks (`markMissSpent`)
alongside `round.settle()`, so the sink sits on the round's critical path, and the authored round totals in S8.8
include it. Deleting the sink would shorten every round that has a miss and would bring turbo closer to the §2.2
1800 ms floor. Rule: keep the same dwell as a **silent, motionless hold** of `--boat-sink-ms` (280 normal and turbo,
the S8.8 v2 candidate 180 still to decide), so round totals, the verified cadence and V40 stay as signed off. The
builder must not just drop the await.

**RESET (replaces the "chest, spent" rows of S8.7; `--reset-beat-ms` 160 and V40 are unchanged):**

| tile | t (ms) | property: from → to | easing |
|---|---|---|---|
| hit (chest) | 0 | settle filters, glow and coins removed | step |
| hit (chest) | 0 → 120 | chest translateY 0 → +45 % S, clipped at WL; removed at 120 | gravity |
| hit (chest) | 40 → 160 | the boat (hull + rig + water shadow + ripples) resurfaces +45 % S → 0, clipped at WL, then the idle ramp (S8.18) | `cubic-bezier(.2,.8,.4,1)` |
| hit (chest) | 120 → 160 | boat_foam opacity 0 → 1 (my proposal, not ruled) | linear |
| picked, not hit | — | nothing; the boat never left | — |
| raft, drawn | 0 → 120 | ring opacity .7 → 0 | linear |
| raft, not drawn | — | nothing | — |

No splash and no cue: a drop means a new claim, and this boat was yours all along.

**The board at settle now has four states, told apart by silhouette alone:**

| tile | meaning |
|---|---|
| raft + centred numeral | not picked, not drawn |
| raft + centred numeral + grey ring | not picked, drawn |
| water + chest + badge | picked and drawn (hit) |
| water + boat + badge | picked, not drawn; this is also every picked tile before and during the draw |

Reduced motion: MISS changes nothing; RESET is a step at 0 on hit tiles only.

### S8.20 · QUICK and SAME NUMBERS: only changed tiles move

- **Entering tile** (raft → boat): PICK at t0 + rank × 30 ms, where rank = ascending tile index among the **entering
  tiles only**.
- **Leaving tile** (boat → raft): UNPICK (S8.17) at t0, all together, no stagger, as in CLEAR. My reading of "30 ms
  stagger on changed tiles only" is that the stagger never counts or delays an unchanged tile; the preview does the
  same (`quick()` in `preview.js`).
- **Kept tile:** nothing. Its boat keeps floating and its idle phase is not reset.
- One cue #1 per gesture.
- **Worst case, 10 out / 10 in:** the last pick starts at 270 ms, its visual beat ends at 610 and its rig tail at
  **690**. The V42 window therefore moves from +650 to **+700 ms** (S8.4's window closed before the last rig key).
- The preview picks its QUICK numbers with `Math.random`. That is preview scaffolding only; in the game the set comes
  from the existing quick-pick code, which this spec does not touch.

### S8.21 · Idle motion

**Boat (picked tile at rest):**
- Bob and rock share one period, `--rock-period` **3.4 s**, with ease-in-out sine on every segment
  (`cubic-bezier(.37,0,.63,1)`).
- Phase per tile = cell index × **370 ms** (mod the period).
- The rig runs the same loop **140 ms late**, plus its own sway about the mast-base pivot, a quarter period behind.
- ~~Ripples: two copies on a 2.6 s loop, the second half a period later (builder addition, adopted).~~ **[SUPERSEDED →
  S8.33: small irregular ripples around rafts and boats, 3 shape variants, period and phase from the cell index]**
- Amplitude: Tim did not rule it. The spec value stays S8.1 (bob 1.2 % S, rock ±1.6°). The preview runs bob ≈ 2.5 % S,
  roll 1.4° and sway 0.8° (`preview.css` `--bob`, `--roll`, `--sway`). artotty picks one on the live preview and that
  becomes the const.

**Raft (free tile):**
- Float **±1 to 1.5 CSS px** vertically and **±0.4 to 0.6°** of roll **at the real tile size**. Write the amplitude
  as a pixel clamp (`clamp(1px, …, 1.5px)`), not as % S, so it neither balloons on desktop nor disappears on a phone.
  The middle term comes from the tile heights measured in the `_shot.mjs` renders (not measured in this revision).
  The preview's roll of 0.25° (`--raft-roll`) is below Tim's range and must go up.
- Period **5 to 7 s** per raft, and each raft has its own phase. Period and phase are derived from the cell index only.
  The preview's rule (5.5 s + (index × 433 mod 1.5 s), phase −(index × 611 mod period)) falls inside the range and is
  acceptable. Roll runs a quarter period behind bob.
- **The numeral is locked to its raft**: it lives in the same transform wrapper and never slides across the planks.
- **The water contact breathes** **[boats get the same, synced to the hull bob → S8.33]:** the raft's contact shading and foam line vary with the raft's own float, at the same
  period and phase. My proposed bound is ≤ ±10 % of that layer's opacity; artotty confirms. `raft_shadow.png` is empty
  today (disabled for misregistration), so this item waits for a correctly registered contact layer.

**Hidden layers do not animate.** A tile runs only the loops of what it shows: boat loops on picked tiles, raft loops
on raft tiles. A loop starts when its layer appears (boat: with the 400 ms ramp) and stops when the layer is removed.
The preview starts every loop on every tile at load and multiplies the hidden ones by `--amp` 0 (`startIdle` in
`preview.js`). That is where the builder's "284 endless animations at idle" comes from, and the build must not copy it.

**Reduced motion:** no idle loops at all.

### S8.22 · Numerals

**Raft numeral:**
- Font: **Lilita One** (OFL, `art/s8/font/LilitaOne-Regular.ttf`; the OFL text ships next to it).
- Colour: warm cream (the preview uses `#F6E8C6`).
- Size: **about 10 % smaller** than the v2 preview. The preview's digit ink is 44 % S, so the new target is ≈ 40 % S.
- Extrusion: **about half** the v2 depth. The preview uses 4.8 cqh, so the target is ≈ 2.4 cqh.
- A **compact, soft contact shadow** under the glyph.
- **Optical centring** on the raft's **top face**, not on the canvas box, measured by glyph ink bounds and not by
  advance width. "1", "7", "11" and "40" must sit on the same visual centre.
- **Perspective matching the raft.** The glyph's foreshortening follows `S8_cam` (40° elevation), not a free CSS angle
  (the preview uses `rotateX(28deg)`). The builder derives the CSS transform from a test glyph rendered on the raft top
  face in Blender, and gateotty checks the match.
- Legibility: V39 applies unchanged. The fill must also hold ≥ 4.5:1 against the raft wood under it, measured on the
  shipped raft (new V45).

**Badge on boats and chests stays** (Tim Q1 = yes). Plate, position and contrast are unchanged from S8.2.

### S8.23 · Art registration

- **One canvas** **[under test → S8.31: at play scale 1.15 the sails may need more headroom]**. Every tile layer is authored on **432 × 488** with the 352 × 320 tile frame at **(40, 168)**. CSS is
  the 432 × 488 row of S8.11 (left −11.364 % W, width 122.727 % W, top −52.5 % S, height 152.5 % S). The
  352 × 320 and 352 × 352 classes retire, including chest rows 10-14 when those are rendered.
- **One camera.** Raft and boat both use Blender `S8_cam`: perspective, 85 mm, elevation 40°, target (0, 0, 0.05),
  distance 3.542, shift_y 125/488 (HANDOFF "v2 DONE in Blender"). The raft lands at canvas 42-391 × 242-467 (h/w 0.75,
  the d14 ratio). This replaces the S8.11 rule "register to `raft_cell.png`, ortho if no taper" and ends the
  `S8_cam_boat` deviation that HANDOFF logged.
- **Water.** A holdout plane at z 0.07. The preview's straight WL clip sits at canvas y 444 (`.bB` clip 90.98 %), which
  is tile-frame y 276 = 86.25 % S, not S8.1's 282 px / 88 % S. gateotty re-measures the WL from the holdout pass; the
  S8.1 figure no longer applies to v2 layers.
- **water_cell is retired** (row 5). Tim's brief v2 replaces it with a soft local shadow, thin irregular foam and
  subtle ripples: `boat_water_shadow`, `boat_foam`, `boat_ripple`, plus `raft_shadow` once it is re-registered.
- **v2 layers of record** (`art/s8/v2/out/`, all 432 × 488): raft_idle · raft_break_strip (8) · raft_return_strip (5) ·
  pick_splash_strip (6) · boat_hull · boat_rig · boat_water_shadow · boat_ripple · boat_foam · raft_shadow (empty
  today) · boat_idle (the hull + rig composite; the reference for boat_wreck f0, not loaded at runtime).
- **Memory** **[Q6 ANSWERED 2026-09-24 → S8.35: crop to content, offsets, anchors and WL kept]**. A decoded 432 × 488 RGBA frame costs 0.804 MiB. The v2 preview set is 26 frames =
  **20.91 MiB**. With the planned boat_wreck (5 frames) and chest rows (15 frames) it becomes 46 frames = **36.99 MiB**,
  over the 24 MiB budget. I measured the alternative on the v2 files: ship each layer cropped to its alpha bounding box
  (the union over a strip's frames) with a recorded canvas offset, and play raft_return from the raft_break strip. That
  brings the v2 set to **5.46 MiB**. Recommendation: crop with offsets. Authoring and registration stay on the
  432 × 488 canvas; only the shipped files are trimmed. The chest rows are not rendered yet, so their cropped size is
  unmeasured.

### S8.24 · RG-C5: one line per changed beat

| beat | identical regardless of bet / pick count / running hits / payout | module-const timing | settlement channel |
|---|---|---|---|
| UNPICK / CLEAR (220 ms) | no inputs; every CLEAR tile at one t0; one cue #2 per gesture; the 1st unpick = the 10th | the seven `--unpick-*` consts on `:root`, not in turbo | n/a (before commit) |
| PICK rig + foam | fixed keys and angles; the same for pick 1 and pick 10, manual or QUICK | `--pick-rig-keys-ms`, `--pick-rig-deg`, `--pick-foam-in-ms`, `--pick-shadow-in-ms`, `--float-ramp-ms` | n/a |
| MISS at settle (none) | nothing moves and nothing sounds, on every missed tile, every round; the round keeps a silent hold of the same length | `--boat-sink-ms` (now a hold) | adds nothing; sub-wager settle stays silent and unlit, now with no motion at all |
| RESET | only hit tiles move; the same frames after a 50× win and after a 0-hit round | `--reset-beat-ms` 160 | no cue, no light |
| QUICK (changed tiles only) | per-tile beat unchanged; offset = ascending index rank among entering tiles (ordering, not amplitude); unchanged tiles untouched; one cue | `--pick-stagger-ms` 30 | n/a |
| Idle (boat, rig, raft, contact) | period, phase and amplitude from consts and the cell index only; no randomness; never faster, larger or different after a hit, a win, a pick count or a balance change | `--rock-period` 3400, `--bob-phase-ms` 370, `--rig-lag-ms` 140, `--raft-float-*` | not tied to the draw |
| Numerals | one style const set for every tile; only the raft ↔ badge swap changes with pick state | CSS consts | n/a |

None of these beats may read the server seed, the nonce, the drawn set before its landing, the balance or the payout.

### S8.25 · Probes, amended and new

- **V39:** unchanged, with the one known UNPICK exception at 140-148 ms until Tim Q5 is ruled (S8.17).
- **V42:** window +700 ms (S8.20).
- **V43 (rewritten):** `boat_wreck` is shown only on hit tiles. A picked-missed tile shows its boat at rest-float
  through settle and reset, and never a sink frame.
- **V45 (new):** the raft numeral fill is ≥ 4.5:1 against the wood under it; "1", "11" and "40" share one optical
  centre on the raft top face (gateotty sets the tolerance).
- **V46 (new):** at idle, with 10 boats and 14 rafts on the board, hidden layers run zero animations
  (`getAnimations()` on hidden layers = 0), and there is no long task > 50 ms over 10 s at 4× throttle under the S7
  CPU gate.
- **V47 (new):** raft float measured on the three `_shot.mjs` devices is 1-1.5 CSS px and 0.4-0.6°.
- **V48 (new):** over 50 rounds a raft appears on a picked tile only after UNPICK, CLEAR or QUICK, and a picked-missed
  tile's boat is present on every settle frame.

### S8.26 · Open for Tim (recommendation first)

- **[Q3 ANSWERED 2026-09-24 → S8.29]** **Q3, asked again in plain words.** Dutch for relay: *"Als Stake bij turbo sneller dan één bal per 0,15 seconde
  schiet, gaan wij dan net zo snel, of houden we 0,15 seconde zodat je elke treffer nog ziet? Advies: 0,15 seconde
  houden, en op de rest wel zo snel als Stake."*
- **Q5.** Should the numeral start at 148 ms instead of 140 on UNPICK, so it never shows over an open deck? You would
  not see the difference. Recommendation: yes, 148.
- **[Q6 ANSWERED 2026-09-24 → S8.35]** **Q6.** The 432 × 488 layers take 37 MiB of memory when uncropped. Can we trim the shipped files to their content
  (5.5 MiB for today's set) and keep the canvas for alignment? Recommendation: yes.

**Hand-offs:** audio-design-director retires or reassigns sink cue #9 (recommendation: retire it; sub-wager settle
stays silent anyway). artotty rules the boat idle amplitude and the contact-breath bound, and re-registers
`raft_shadow`. gateotty re-measures WL on the v2 holdout and runs V45 and V47. game-feel-engineer / codotty build
S8.17-S8.22 into the preview first (148 ms waits for Q5), then into `framework/arcade.*`. swoobz-rg-c5-qa signs
S8.24.

### S8.27 · Jev log, rev 2 (one batched call, `jev-1.13.0`, 882 in / 121 out)

Request and answer: `output/jev/s8-tim-rulings-route.req.json` / `.json`. Tim's rulings themselves were not routed.
They are owner decisions and were written in as given.

| question | Jev | probabilities | conf | ruling |
|---|---|---|---|---|
| v39_fix | numeral_at_148 | .96 / linear_ease .03 / accept_one_frame .01 | 0.94 | followed, as a recommendation (Q5) |
| memory_fix | crop_with_offsets | .95 / raise_budget .04 / fewer_frames .01 | 0.92 | followed, as a recommendation (Q6) |
| judgement (noul) | 0.86 | — | — | human judgement needed, so both go to Tim |

Guards: no money, RNG, payout or verification decision went to Jev.

---

## § S8 rev 3 · Tim's rulings of 2026-09-24 (queue, touch, layout, ambient, water, memory)

**Written** 2026-09-24 by game-designer (claude-opus-5-5), session 8, rev 3. **Input:** Tim's message "Werk verder
vanaf de huidige v3…" (Dutch), relayed by the orchestrator. Rev 2 still stands. Where rev 3 and rev 2 (or anything
above) disagree, rev 3 wins, and every superseded or answered line above now carries a pointer here. Presentation
only: no code, money, RNG or paytable file was touched for this revision. `js/math.js`, `js/round.js`,
`framework/fair.js`, `store.js` and `rank.js` stay pinned.

### S8.28 · Index of the rulings

| # | Tim ruled | answers / replaces | text |
|---|---|---|---|
| R8 | ≥ 150 ms between shot **start** moments, even when the server is faster. Results go into a queue, play in received order, and are never skipped or changed. The visual round finishes before the next round starts. Receipt (data) and queue (presentation) are separate | **Q3 (S8.14, S8.26) answered**; S8.8 mapping rule 2; §2 row 3 for server-fed rounds | S8.29 |
| R9 | A tapped raft dips briefly and throws a small ripple, inside the ~340 ms pick beat. Desktop may add a soft warm hover highlight. Strong gold light and big effects are reserved for real hits | S8.2 t0 rows (amended) | S8.30 |
| R10 | Test ~15 % larger play objects, with vertical room for the sails. 24 numbers. Numerals and badges are never covered by boats | S8.23 canvas (under test) | S8.31 |
| R11 | At most two calm ambient accents outside the board, as separate elements. The backdrop's fixed parts stay still | T11 ambient list (capped) | S8.32 |
| R12 | Slow soft light patterns on the water, small irregular ripples around rafts and boats, foam and contact shadow synced to the bob | S8.21 ripples (superseded), contact rows (extended) | S8.33 |
| R13 | Standing agreements hold: pick ~340 ms + mast follow-through; UNPICK and CLEAR 220 ms; picks and boats persist, only outcomes and hit effects reset; QUICK moves only changed tiles | nothing (confirms S8.17-S8.20) | S8.34 |
| R14 | Crop every layer to its visible content for the real build, keeping offsets, anchors and waterlines | **Q6 (S8.23, S8.26) answered** | S8.35 |

### S8.29 · The shot queue: receipt is data, the queue is presentation

**Rule.** A visual shot never starts less than **150 ms** after the previous shot started. This holds whatever the
server's delivery rate. Every received result is shown once, in the order it was received, with its outcome
unchanged. The next round does not start until this round's presentation has finished.

**Two channels, one direction.**

- **Receipt (data).** Each result is appended, as received, to the round record. The round record feeds settlement,
  the balance, the provably-fair receipt and the Glass Box. Receipt never waits for presentation, and nothing in it
  reads the queue.
- **Presentation queue.** Receipt pushes a read-only copy of each result (cell index, hit flag, arrival time) onto
  the queue. The queue drives the cannon, the shell, the landing and the hit or miss beat. Presentation never writes
  to the round record, never reorders or drops an entry, and never fills a gap with a result it did not receive.
- The queue belongs to the presentation code (today's shot scheduler). The pinned money and RNG files do not change.

**Step.** `step = max(cadence, 150)`. `cadence` is `--shot-step-ms`: 340 normal, 150 turbo, or a slower measured
Stake segment under S8.8 rule 1. `step` is frozen at commit for the whole round (A9; a mid-round turbo toggle applies
to the next round).

**State machine (one round):**

| state | enters when | does | leaves when |
|---|---|---|---|
| ARMED | re-arm | PLAY enabled; the queue is empty | PLAY pointerdown (or auto-commit) |
| COMMITTED | pointerdown | ack paints in ≤ 16 ms (§2 row 1); request sent; `step` frozen | the first result is received |
| RECEIVE + ENQUEUE (data side) | each result arrives | append to the round record, push a copy onto the queue | all 10 results are received |
| DEQUEUE (presentation side, overlaps RECEIVE) | queue non-empty and the slot is due | start shot k at `start_k` (below), then run the unchanged §2 flight + hit/miss beat | the queue is empty and all 10 results are received |
| DRAIN | last shot started | wait for the last landing's settle point (330 normal / 220 turbo) | settle anchor = last landing + settle point + `--settle-gap-ms` (§2 row 7, unchanged) |
| SETTLE | settle anchor | ceremony or silent settle. All displayed values come from the round record | settle presentation ends |
| RE-ARM | settle ends | PLAY enabled again; autoplay commits after `--autoplay-gap-ms` | → ARMED |

**Start times:**

- `start_1 = max(t_commit + --first-shot-delay-ms, receive_1)`
- `start_k = max(start_(k−1) + step, receive_k)` for k = 2…10

Consequences:

1. **All results known at commit** (today's client-side build): `start_k = origin + (k−1) × step`, which is the
   §2 table exactly. The current build's timing does not move, and V26 stands.
2. **Server faster than `step`** (burst or streamed): the queue fills and shots still leave at `step`. A backlog
   never shortens the interval.
3. **Result arrives late:** that shot starts on receipt. Every later shot is re-anchored to it and never fires sooner
   than `step` after the shot before it. There is **no catch-up**: a delay never produces a faster run afterwards
   (Jev 0.89, S8.39).
4. **Queue depth ≤ 10.** The next commit cannot happen before RE-ARM, so the queue never holds two rounds. If a host
   ever delivers round n+1 early, those results wait in receipt and are not queued until round n reaches RE-ARM.

**Interruptions:**

- **Tab hidden:** the presentation clock pauses. On return the queue resumes at its head with
  `start = max(now, previous start + step)`. No entry is dropped and none is shown out of order. Autoplay stops under
  A7, and the round already in progress still presents in full.
- **STOP (A1):** takes effect before the next commit. The queue in flight drains normally.
- **Error after some results arrived:** presentation shows only what was received. The recovery path and its
  settlement stay as built (not changed by this spec).
- **Reduced motion:** same queue, same `step`. Only the per-shot visuals are reduced. **[Per-shot RM visuals → S8.42]**

The queue is also how §2.2 floor rule 3 (`--shot-step-ms` ≥ 150) survives a fast server. Floor rules 1-4 are
unchanged.

### S8.30 · Touch and hover: small on the pick, big only on a hit

**Tap on a raft (inside PICK, S8.2 + S8.18; no time added):**

| t (ms) | layer | property: from → to | easing | note |
|---|---|---|---|---|
| 0 → 50 | raft wrapper (raft_break strip + numeral, which are locked together) | translateY 0 → `--tap-dip`, held until the strip is removed at 240 | ease-out | proposed `--tap-dip: clamp(2px, 1.5 % S, 3px)`, tuned on the preview |
| 0 → 240 | `tap_ripple` (one static ring on the 432 × 488 canvas, centred on the raft WL; below every object and label) | scale .90 → 1.20, opacity .45 → 0 | ease-out | proposed values; ends before the beat's 340 ms |

The dip composes with the baked sink of the break strip, so the planks crack from a pressed raft rather than a
still one. The existing press ack (cell scale .985 over 80 ms) and pick cue #1 are unchanged. The boat's pick_splash
(140 → 340) follows the tap ripple as the second, larger water event. The pick still ends visually at 340 ms, the rig
tail at 420 ms and the V42 window at +700 ms. Reduced motion: no dip, no ripple.

UNPICK is a tap on a boat, not on a raft. R9 does not touch it.

**Hover (desktop only):** `@media (hover: hover) and (pointer: fine)`, never while `.lock` is on. The top object of
the hovered tile (raft or boat) gets a soft warm lift of warm cream (`#F6E8C6` family), 120 ms in and 160 ms out, with
no motion, no scale, no glow radius and no sound. One style const serves every tile. Hover never replaces the keyboard
focus ring. Values are artotty's to set, under one ceiling: the hover's peak luminance gain on a tile must stay below
that of every hit frame on the same tile (gateotty measures it).

**Reserved for real hits only** (hit beat and win settle): the gold role (`#FFC83D`), glow and bloom, the white flash,
hit-stop, coins, sparks and particles, and any scale above 1.0 on a play object. No tap, hover, pick, unpick, QUICK,
CLEAR or idle frame may use any of them.

### S8.31 · Layout test: play objects +15 %, and labels on top

**Reading of "24 numbers".** The S8 preview board is 8 × 3 = 24 tiles. The live game is keno 40 (pick 1-10,
10 drawn; `js/math.js` pinned). I read R10 as a layout test on the 24-tile preview board, and the game stays at 40.
Jev agrees (1.00, S8.39). If Tim means a 24-number game, that is a math change (pool, paytable, RTP), outside this
spec. It goes to solana-blueteam / game-balance-analyst and needs Tim's explicit go (Q7).

**Test set-up (preview first, A/B):** `--play-scale` 1.00 vs **1.15** on the raft, boat (hull + rig + water layers)
and chest layers. Each scales about its WL anchor on the canvas (the waterline stays put and the sails grow upward).
The numeral stays locked to the raft top face and scales with it (S8.22's size is relative to the raft). The badge
does not scale. The rig pivot scales with the boat. Row pitch is the variable that buys vertical room for the sails.

**Pass criteria (all measured, both scales, desktop 1440 × 900 + Pixel 7 + iPhone 14 Pro via `_shot.mjs`):**

1. **Labels are never covered.** Numerals and badges live in a board-level label plane above every boat, rig, chest
   and impact of every tile, including the PICK drop's raised z (S8.2 already forbids covering during 0-140).
   Geometry backs this up: in the worst-case board (every picked tile directly below an unpicked tile), 0 boat, rig or
   chest pixels fall inside any numeral ink box or badge box dilated by 2 px.
2. **The sails fit.** The top of the scaled `boat_rig` alpha stays inside its 432 × 488 canvas. If it does not, the
   canvas height grows and S8.23's CSS row is re-derived. The same holds for the 168 px headroom.
3. **The board fits.** Board plus controls fit each device without scrolling (mobile-portrait-ui checklist).
4. **Legibility holds.** V45 (≥ 4.5:1) is re-measured at 1.15, including over any sail behind a numeral.

Deliverable for Tim: side-by-side 1.00 / 1.15 captures on the real backdrop, 1-digit and 2-digit tiles, with and
without boats. If he picks 1.15, the assets are re-rendered at 1.15 resolution, which costs 1.15² ≈ 1.32× the pixels
per frame (feeds S8.35).

### S8.32 · Ambient: at most two accents outside the board

- **At most two** ambient accents may animate outside the board, for example Tim's waving pirate flag and a crab that
  now and then walks along the beach. Each is its own element on its own layer. Neither is baked into the backdrop.
- **The backdrop plate does not move.** No warp, relight, parallax or animated region on its fixed parts. Only the
  two accent layers and the water layers (S8.33) change over time.
- **Placement:** every frame of an accent stays outside the board rect, the controls/HUD rects and the cannon/bastion
  rects. **[Phones: flag and crab hidden below 480 CSS px width → S8.43]** The crab's path is on the beach only.
- **Calm:** a slow flag loop at small amplitude. The crab walks rarely: its interval comes from the bed-only PRNG (T11)
  and it walks at a steady pace without darting. artotty sets both on the live preview.
- **Independent of the reward channel (T11 stands):** schedules come from the bed PRNG. The accents never react to a
  hit, a win, a settle, turbo or autoplay, and they never pause for one. No accent event may be scheduled so it reads as
  a comment on an outcome (T11 P5 method).
- Reduced motion: the flag shows a static frame and the crab is absent. Tab hidden: both pause.
- T11's list (gulls, sails, campfire) and the PLAN-S6 Phase 4 candidates (dolphin, gulls, campfire, sails,
  caustics) become a menu, and only two may run. Caustics now belong to the water (S8.33) and use no accent slot.
  I did not check what T11's 25 s board swell touches: if it relights or moves the backdrop plate, it conflicts
  with R11, and artotty rules on it.

### S8.33 · Water

- **Light patterns:** one board-wide water-light layer. It is not per tile, it covers water pixels only, and it sits
  below every raft, boat, chest and label. It is slow and soft (proposed drift period ≥ 12 s, peak opacity ≤ 0.12;
  artotty tunes). It runs on its own const clock and never brightens, speeds up or changes on a hit, a win or turbo.
  Reduced motion: a static frame.
- **Ripples (replaces S8.21 "two copies on a 2.6 s loop"):** small irregular ripples around **rafts and boats**. The
  irregularity is deterministic: 3 ripple shape variants, and a per-tile period and phase derived from the cell index
  only (proposed 2.2-3.0 s), never `Math.random`, never an outcome. They sit below the object, clipped to water. A tile
  runs the ripples of what it shows (hidden-layer rule, S8.21).
- **Foam and contact shadow synced to the bob:** `boat_foam` and `boat_water_shadow` run on the **hull's** bob
  timeline (same period, phase and start, including the 400 ms ramp; not the rig's 140 ms lag). When the hull dips,
  the foam thickens and the shadow tightens and darkens; when it rises, both relax. Bound ≤ ±10 % of each layer's
  opacity/scale, the same bound as the raft's contact breath (S8.21), which already follows the raft float.
- **Perf:** the light layer is 1 animation; ripples, foam and shadow follow the hidden-layer rule. The V46 idle counts
  are re-baselined with these in.

### S8.34 · Standing agreements (unchanged, confirmed)

PICK ≈ 340 ms with mast follow-through to 420 (S8.18). UNPICK and CLEAR 220 ms, CLEAR at one t0 (S8.17). Picks and
boats persist between rounds, and only outcomes and hit effects reset (S8.19). QUICK animates only the tiles whose
selection changes (S8.20). Rev 3 adds the tap dip and ripple inside PICK (S8.30) and nothing else to these beats.

### S8.35 · Memory: crop to content (Q6 answered yes)

- **Authoring and registration stay on 432 × 488** with the tile frame at (40, 168) (S8.23).
- **Shipped files are cropped to their visible content.** A strip uses the union alpha bbox over its frames, so every
  frame keeps one size. Each file gets a manifest row: source canvas (432, 488), crop offset (x, y), anchors in canvas
  coordinates (raft top-face centre / numeral anchor, rig pivot (276.5, 260.8), WL y), unchanged from the uncropped
  file. The runtime places each cropped image at its offset, so every pixel lands where the uncropped one did.
- **Measured so far:** the v2 set drops from 20.91 MiB to **5.46 MiB** (S8.23; that figure also plays raft_return
  from the raft_break strip). The v3 raft variants a/b/c (idle, break 8, return 5, foam each), the chest rows and a
  possible 1.15 re-render (≈ 1.32× pixels, S8.31) are **not measured**. The 24 MiB budget stands. **[Scope: tile art only → S8.44 memory]**
- **raft_return reuse is still a recommendation, not a ruling.** If gateotty finds v3's return frames equal to the
  break frames in reverse, the return files are dropped. Otherwise they ship cropped.

### S8.36 · RG-C5: one line per rev 3 beat

| beat | identical regardless of bet / pick count / running hits / payout | module-const timing | settlement channel |
|---|---|---|---|
| Shot queue | every shot starts ≥ `step` after the previous one; `step` is one const frozen at commit; the interval never shortens with streak, hit count, value, queue depth, a delay (no catch-up) or the autoplay round number; the queue holds each outcome before its shot, and nothing in a shot's flight, sound or timing may read it (V27 extended) | `--shot-step-ms` + the 150 floor | receipt writes the record, presentation reads it; the displayed result = the record |
| Tap dip + ripple | same dip, ripple and timing on every pick, 1st = 10th, manual or QUICK | `--tap-dip`, ripple consts | n/a (before commit) |
| Hover | one style const, the same on every tile; no gold, glow, motion or sound | hover in/out consts | n/a |
| Ambient accents (≤ 2) | bed-PRNG schedules; never react to outcomes, turbo or autoplay | accent consts | not tied to the draw |
| Water light, ripples, foam/shadow sync | const clocks and cell-index phases only; never faster, brighter or larger after a hit or win | water consts, `--rock-period` | not tied to the draw |
| Cropped assets | pixel-identical placement, so every beat looks the same as before cropping | manifest offsets | n/a |

### S8.37 · Probes, new

- **V49 · Burst:** a stub delivers all 10 results within 1 ms (turbo and normal). Every start-to-start ≥ `step`
  (one-sided, from animation start events). Order = received order, 10/10 shown, cell index + hit flag byte-equal to
  the round record.
- **V50 · Late result:** result 5 is held back 500 ms. Shot 5 starts within 16 ms of its receipt, shots 6-10 each
  start ≥ `step` after the previous one, and no interval in the round is < `step`.
- **V51 · Drain before next round:** the settle anchor is never earlier than last landing + settle point + gap. The
  autoplay next commit is never earlier than re-arm + `--autoplay-gap-ms`. Queue depth never > 10.
- **V52 · Channel separation:** the round record, settlement, receipt and final displayed net are byte-identical with
  presentation running normally, paused (hidden tab mid-round) and under reduced motion.
- **V53 · Touch budget:** tap dip ends ≤ 50 ms, ripple ≤ 240 ms, pick end 340 / rig 420 unchanged (V42 +700 holds).
  0 gold-role pixels, 0 glow, 0 particles in any tap, hover, pick, unpick, QUICK or CLEAR frame. Hover appears only
  under `(hover: hover) and (pointer: fine)` and never under `.lock`. Hover peak luminance gain < every hit frame on the
  same tile.
- **V54 · Labels uncovered:** the worst-case board at 1.00 and 1.15 on the three devices: 0 boat/rig/chest pixels in any
  numeral ink box or badge box (+2 px), sail top inside the canvas, V45 ≥ 4.5:1.
- **V55 · Ambient:** ≤ 2 accent elements. Every accent frame lies outside the board, controls and gun rects. Backdrop
  plate pixels outside the accent and water rects: frame diff 0 over 30 s. Accent start times are independent of
  landings and settles (T11 P5).
- **V56 · Water:** foam and shadow phase vs hull bob ≤ 1 frame. Ripples present on rafts and boats, with per-tile
  period from the index. The light layer is 1 element. V46 re-baselined.
- **V57 · Crop parity:** for every layer and frame, cropped composite vs uncropped composite max |Δ| ≤ 1/255. Decoded
  total measured ≤ 24 MiB **[tile art only → S8.44 memory]**.

### S8.38 · Open for Tim (recommendation first)

- **Q3 ANSWERED 2026-09-24 → S8.29** (150 ms between shot starts, queue, received order, nothing skipped or changed).
- **Q6 ANSWERED 2026-09-24 → S8.35** (crop to content, offsets and anchors kept).
- **Q5 (still open).** Numeral-in at 148 ms instead of 140 on UNPICK. The v3 preview already runs 148 (HANDOFF);
  the spec keeps 140 until Tim says yes. Recommendation: yes, 148.
- **Q7 (new).** Dutch for relay: *"Bedoel je met 24 getallen het testbord van de preview (8 × 3), terwijl het echte
  spel 40 getallen houdt? Of wil je het spel zelf naar 24 getallen brengen? Advies: 24 alleen als testbord; het spel
  blijft 40, want 24 verandert de uitbetalingstabel en de RTP."*

**Hand-offs:**
- **game-feel-engineer / codotty:** build S8.29 as a separate queue module fed by receipt events, plus S8.30, S8.31
  (A/B toggle), S8.33 and the crop manifest S8.35, preview first, then `framework/arcade.*`.
- **artotty:** hover values, tap-dip and ripple tuning, the two accents (pick from the S8.32 menu with Tim), water-light
  values, the 25 s swell check, the 1.15 verdict captures.
- **gateotty:** V54, V57, the raft_return reuse check, the WL anchor per cropped file.
- **verotty:** V49-V53, V55, V56 on a quiet box (CPU < 60 %).
- **swoobz-rg-c5-qa:** sign S8.36.
- **igaming-compliance:** confirm that the S8.29 queue (a fast server never speeds the presentation) meets the §2.2
  speed reading.
- **solana-blueteam / game-balance-analyst:** only if Tim answers Q7 with "the game goes to 24".

### S8.39 · Jev log, rev 3 (one batched call, `jev-1.13.0`, 870 in / 117 out)

Request and answer: `output/jev/s8-rev3-route.req.json` / `.json`. Tim's rulings were not routed. They are owner
decisions and are written in as given.

| question | Jev | probabilities | conf | ruling |
|---|---|---|---|---|
| late_result | re_anchor_no_catch_up | .89 / catch_up_at_floor .09 / hold_until_all_received .02 | 0.82 | followed (S8.29 consequence 3) |
| pool_reading | preview_board_24 | 1.00 / game_pool_24 .00 | 0.99 | followed as the working default, confirmed via Q7 |
| judgement (noul) | 0.87 | — | — | human judgement needed → Q7 to Tim |

Guards: no money, RNG, payout or verification decision went to Jev.

---

## § S8 rev 4 · Tim's answers of 2026-09-24 (lid, Tripo, phone test, Spine licence, reduced motion, phone layout)

**Written** 2026-09-24 by game-designer (claude-opus-5-5), session 9, rev 4. **Input:** Tim's five answers plus his
phone constraints (Dutch, relayed by the orchestrator). Rev 2 and rev 3 still stand. Where rev 4 disagrees, rev 4 wins,
and each changed line above carries a pointer here (S8.5 lid, S8.10 HIT, S8.11 row 11, S8.13 lid gate, §2.1 reduced
motion, S8.29 reduced motion, S8.32 placement). Presentation only. No timing, selection rule, game rule, draw logic,
paytable or RTP changes. `js/math.js`, `js/round.js`, `framework/fair.js`, `store.js` and `rank.js` stay pinned.

**Rev 4.1 (2026-09-26, game-designer):** V61 now implements the official WCAG 2.2 flash count, and the old
opposing-pair metric continues unchanged as V61h, labelled house margin (not WCAG).
Reason: the 333 ms per-pair window is a house margin derived from "3 per second", not the WCAG definition
(orchestrator check against w3.org/TR/WCAG22, 2026-09-26). Also added: integration requirement INT-C1 in S8.48
(proposed, not ruled). No other timing, rule or threshold changed.

**Rev 4.2 (2026-09-26, game-designer):** Tim confirmed his decisions (Dutch, relayed by the orchestrator). INT-C2 is
decided with his wording and one extra assert; INT-C3 (a softer normal muzzle flash at integration) is new and
decided; V61h becomes a diagnostic measurement, not a standalone blocker (V61 is the formal flash check); the sound
decision D-S10-SOUND is recorded (nothing changes). Still **NO GO** for integration or publication. INT-C1 keeps its
proposed status.

**Rev 4.3 (2026-09-26, game-designer):** Tim's final decisions (Dutch, relayed by the orchestrator). INT-C1 is decided:
first lid start = max(actual last landing + designed gap, end of the relevant effects), never the sum. A fault in a
measuring instrument fails its check (V61-INSTR); a correctly measured V61h overrun stays a warning. Wording: WCAG
counts every flash from the first one, and "more than three in one second" is the pass/fail judgement. **Technical
design decisions S10 are complete** (recorded as final). Sound: the current setting is kept (cannon C at its current
level, impact without a boost; final levels belong to the definitive mix, see D-S10-SOUND). Still open: music, final mix, Spine licence (G-LIC) and the test device. Still **NO GO** for integration or
publication.

**Rev 4.4 (2026-09-28, game-designer):** integration M1-M3 has landed (Tim: GO for integration only, no
publication). Four timing tokens the game now uses are recorded in the S8.1 const table: `--chest-breach-ms`
240 / 160, `--coin-delay-ms` 180 / 120, `--shot-floor-ms` 150, `--round-floor-ms` 1800. No value changed.

**Rev 4.5 (2026-09-29, S11 technical round + fix round, codotty; Tim's decisions of 2026-09-29):** (1) the payout-gated
≥ 10.00× stage shake is removed; the chest, light and sound beat is unchanged and the same for every win (gate
`_s11-t2-shake-check.mjs`). Value-keyed COLOUR remains and is listed in the note under §1 item 3, with an open RG-C5 question
for Tim. (2) The reduced-motion button reads **CALM** with a visible "Reduced motion" line (≥ 11 px, no hover needed). (3) Sound
hand-over for the landing contact (HIT / DRAWN), chest-in (CHEST) and wreck (SINK) cues, `js/game.js` HAND-OVER POLICY. Default
**`committed`** (orchestrator, S11 round 3): a cue is given only after the FIRST FRAME THAT SHOWS its event has been committed (the
rig's first visible impact draw for the landing, the chest's first frame with opacity > 0.01, the wreck strip's frame 3), and it
is timed at that commit + `PRESENT_MS` = 50 ms, never from a frame count or the output latency. Measured presentation: 17.8-18.8 ms
after the frame start at ≈ 180 Hz (p95 26-33 ms), 43 ms at 60 Hz. "Never before the picture" HOLDS ONLY while the device presents
a committed frame within 50 ms: **phone-test item** (measure the presentation delay; if it is longer, raise `PRESENT_MS`). A stall
that begins after that commit and before the hand-over makes the sound late by that stall (late by design). `adaptive` (a
switchable const) = the M3g just-in-time hand-over while the main thread is healthy and the committed one for 2 s after any sign
of a stall; known limit: the first stall after a calm period is not predictable and can make that one sound early (gate
`_s11-t3-stall-check.mjs`). Chest and sink cues are timed from the actual landing picture + one frame (a Web Animation starts on
the frame after the one that creates it), never a prediction. `DISPLAY_FRAMES` 1 → 2 applies ONLY to the just-in-time
cues (cannon, lid, win, and every cue of the `adaptive` variant); the committed cues above never use a frame count (round 4: this
sentence contradicted the one above). Round 4 also: a committed cue whose event never shows falls back only after 30 checked frames
AND 500 ms from its own first check (a pre-computed event time let a stall inside the landing task release it early), and reduced
motion is confirmed on its own pictures (the tile highlight `.rmhl`, the chest crossfade `.swp > .grpC`). (4) The pay-ladder hint is 11 px. No draw, order, result,
visual timing or token value changed.

### S8.40 · Index of the rulings

| # | Tim ruled | replaces | text |
|---|---|---|---|
| R15 | The lid may use the row gap. The chest size stays. ≥ 6 CSS px free space to the row above's objects, numerals and badges, also while bobbing and opening. If the margin is short, the lid opens less far | S8.5 lid rule, S8.11 row 11, S8.13 lid gate | S8.41 |
| R16 | Tripo: only the open chest with gold. No Tripo cannon: keep the Spine cannon, subject to the licence. Procedural gold and the old coin rain stay TEMPORARY | HANDOFF §E2 | S8.44 |
| R17 | Real-phone test: a short procedure, with the manual judgement kept apart from measured performance | — | S8.45, `docs/TELEFOONTEST-S9.md` |
| R18 | Spine licence not confirmed. Open item for the final build: the right licence, or a build without the Spine runtime | — | S8.44 (G-LIC) |
| R19 | Reduced motion: a calm local highlight and a short transition to the result. No shells, splinters, coin rain, shaking, break or sink. Chest and number clear. Same outcome and order. No bright or repeated flashes as a stand-in | S8.10 HIT, §2.1 reduced `fire` | S8.42 |
| R20 | Phones: shots may come from the left edge when the cannon does not fit, if the direction stays clear. The flag may go on narrow screens. Readability > room for 40 tiles > scenery | S8.32 placement (phones) | S8.43 |

### S8.41 · Lid clearance: a measured gate, a per-layout cap, never a smaller chest

**Measured so far** (HANDOFF round 8): the open lid reaches 35.6-37.5 % S above its tile in a 40 % S row gap; clearance
to the row above's *objects* is unmeasured. On phones (S 42-46 px) 2.5 % S is about 1 px, so expect the cap there.

**Definitions** (CSS px, screen y grows downward):
- **Chest box C(f):** the α ≥ 0.1 bounding box of chest body + lid at strip frame f, at the chest's highest bob and
  rock pose.
- **Neighbour boxes B:** for the tiles in the row above in columns c−1, c and c+1: raft (lowest float pose), boat
  hull + rig (lowest bob, worst rock), chest body + lid (its own frame f, because lids in the row above open in the same
  ceremony), numeral ink box, badge box. The top row's neighbours are the HUD and control rects. Worst pose = the
  extreme over one full bob or float period, sampled at ≥ 60 samples per period.
- **Clearance(f, B):** if C and B overlap in x, `C.top − B.bottom`. Else, if they overlap in y, the horizontal gap.
  Else, the corner-to-corner distance. Gate value = the minimum over every frame played, every tile, every neighbour
  box and every neighbour state (raft, boat, chest).

**Rule L1.** Gate value **≥ 6 CSS px** on every viewport, board (40 everywhere, 24 as the desktop preview) and scale
(1.00, plus 1.15 on desktop).

**Rule L2 · Cap ladder.** The lid opens less far; the chest is never scaled or moved. The strip keeps 6 slots,
`steps(6, end)` and `--win-chest-open-ms` 180 / 120, so no timing moves:

| cap | frames played | rest pose |
|---|---|---|
| A (authored) | f0 f1 f2 f3 f4 f5 | f5 100°, via the f4 110° overshoot |
| B | f0 f1 f2 f3 f5 f5 | f5 100°, no overshoot |
| C | f0 f1 f2 f3 f3 f3 | f3 85° |
| D (floor) | f0 f1 f2 f2 f2 f2 | f2 50°, no overshoot (gold already shows from f1) |

The layout takes the highest cap that passes L1, in the order A → B → C → D. The ladder is nested (D's frames ⊂ C's ⊂
B's ⊂ A's), so a lower cap can never measure worse than a higher one. **Below D the layout FAILS** and the measured px
go to Tim. His options: more row gap for that layout, or a new strip frame between 50° and 85° (art, same chest size).
On phones the first option costs room for the 40 tiles (S8.43 P5). The chest never shrinks.
**Amendment 2026-09-24 (orchestrator ruling, measured by the round 9 builder, `_s9-lid-check.mjs`):** V58 min clearance
A / B / C in CSS px: desktop 40 @1.00 and @1.15 0.93 / 1.58 / 3.12 · desktop 24 @1.15 1.18 / 2.07 / 4.16 · desktop 24
@1.00 1.02 / 1.79 / 3.58 · phones 360 and 393 0.18 / 0.57 / 1.49 · phone 412 0.28 / 0.71 / 1.71. Every layout fails at C,
and f2 50° clears everywhere at ≥ 7.0 px, so step D was added and today every layout runs D. The old line calling f3
"the first frame that shows gold" was wrong: gold shows from f1 (checked on `art/s8/v4/out/chest_lid_open_strip.png`).

**Rule L3 · Deterministic, per layout, never per win.** `lidCap = f(S, row gap, scale, board)` is a pure function of
the layout consts and the manifest boxes. It runs at layout time (load, resize, orientation change) and does not
measure live bob poses in the DOM. The value in force is frozen at commit, like `step`. One cap serves every chest on
the board for the whole round: hit #1 = hit #10, and a 1.00× win = a 50× win (RG-C5). A resize during a round takes
effect at the next commit.

### S8.42 · Reduced motion: the impact becomes a calm local highlight

**Clock.** Landing `L = start_k + --shell-flight-ms`. The queue, `step`, the 150 ms floor, the received order, the
settle anchor and re-arm stay exactly as in S8.29 and §2. The flight time still passes; there is just no shell to see.
The beat is **identical for a hit and for a drawn number that was not picked**. Only the swap row shows the outcome.

| t from L, normal | turbo | layer | what | const |
|---|---|---|---|---|
| −flight → 0 | same | cannon, sky | nothing visible: no shell, no muzzle, no recoil. Boom and whistle audio unchanged | — |
| 0 → 100 | 0 → 60 | `rm_highlight` | opacity 0 → peak, one rise, ease-out | `--rm-hl-in-ms` 100 / 60 |
| 60 → 180 | 40 → 120 | result swap (opacity only, no transform) | hit (round 14): ONE linear per-pixel crossfade of the WHOLE boat group (every boat layer) at 1 − a into the WHOLE chest group (every chest layer: `chest_closed` at rest, `chest_water_shadow`, …) at a, `plus-lighter` inside an isolated wrapper. Not picked: drawn ring 0 → .7 | `--rm-swap-at-ms` 60 / 40, `--rm-swap-ms` 120 / 80 |
| 180 → 300 | 120 → 180 | `rm_highlight` | peak → 0, one fall | `--rm-hl-out-ms` 120 / 60 |
| 300 | 180 | tile | static result (= `--miss-beat-ms`, inside the 330 / 220 settle point) | — |

- **The highlight** (amended per artotty `output/artotty-s9/RULING-S9.md`: a water-only glow was invisible on
  drawn-not-picked tiles, where the raft covers it and only 0.8 % of pixels changed): two cream (`#F6E8C6`, not gold)
  ellipses, the same shape and timing, opacity-only. (i) **Water glow** below every object. (ii) **Object glow** above
  the raft, boat or chest but below the numeral, ring and badge, **clipped to the object silhouette**, so the two never
  stack on open water (never > 0.20, where the raft turns milky). **Round 12:** each peak is ONE module-const:
  **≤ 0.30 water / ≤ 0.18 object; the final values are the measured build consts (see the round-12 log).** 0.30
  replaces the 0.35 above (round-11 value, lowered for flash safety). Both stay inside the tile frame (≤ 100 % W × 60 % S,
  centred on the WL), fixed scale 1.00, feather ≤ 6 px. Combined: tile-mean rise ≤ 0.08; no pixel pair ≥ 0.10, and the
  build must hit ≤ 0.09 on all 40 tiles; a drawn-not-picked tile stays noticeable at tile-mean ΔY ≥ 0.012.
  **Round 14 as built:** peaks water **0.22** / object **0.14**. On hit tiles the water glow lies outside boat + chest.
  Under RM both glow layers rest at opacity **0.002**, never 0, so the compositor never skips them; "0" in the rows
  above reads 0.002. That
  is below the 0.10 change that WCAG 2.3.1 counts as a flash, so no repetition rate can turn it into one. It appears
  once per landing, never pulses, and never repeats on a tile within a round (well under WCAG's "more than three
  times in any one second period"; rev 4.1 wording, see V61).
- **Badge and numeral:** opacity 1 throughout. The badge never fades and the chest never covers it (S8.5).
- **Removed under reduced motion:** shell, muzzle, recoil and its anticipation dip, white flash, hit-stop (already 0),
  impact rig HIT and SPLASH (fire, additive core, shock ring, shards, splash, spray), wreck strip, chest rise and
  breach, surface foam, bob and rock, coin spray, glow humps.
- **"Chest open" belongs to the ceremony, not the landing.** During the draw a hit shows the closed chest. The lid
  opens only behind the win gate (S8.5 RG-C5). Win ceremony under reduced motion: at the existing stagger slots
  (70 / 40 ms) the lid crossfades from f0 to the cap's rest frame (S8.41) over `--rm-swap-ms`. No coins. Glow is one
  rise and one fall under the same ≤ 0.08 bound, or no glow at all (artotty picks). Count-up and chime are unchanged.
  Ceremony and round totals equal normal play.
- **Cannon under reduced motion: fully static** (supersedes §2.1). The old `fire_reduced` clip showed
  `muzzle_flash_0` for 100 ms on every shot: 10 bright flashes a round, at ~2.9 Hz normal and ~6.7 Hz turbo. That is
  the repeated bright flash Tim ruled out. The build queues no `fire` clip under reduced motion.
- **Hover under reduced motion:** peak luminance gain below this highlight's (the S8.30 ceiling points here).

### S8.43 · Phones: shot origin, flag, priority

- **P1 · Gun first.** The phone gun is shown when its box clears the board and the bar by ≥ 6 px (today's clearance
  test in `rig.js`, plus that margin). Otherwise it is hidden and P2 applies.
- **P2 · Left-edge origin.** Every shot starts from one fixed point **5 px in from** the left viewport edge (x = 5; replaces x = 0, verotty finding 5). Its y is fixed
  per layout: below the centre of the bottom row and above the top of the bar. The preview's 0.88 H qualifies if it
  meets that. The point is the same for every shot, round and outcome (T4: geometry, never outcome).
- **P3 · Direction without new clutter.** The shell itself is the cue. ≥ **60 %** of its sprite (measured 64.7 %) is on screen on the first
  flight frame, it stays on screen for ≥ 80 % of the flight, it follows the desktop arc, and the bar never hides it.
  No trail, no edge marker, no arrow, no extra flash. Under reduced motion there is no shell (S8.42).
- **P4 · Accents.** Flag and crab are hidden below **480 CSS px** width, which covers every phone in portrait. At any
  width they are also hidden when no anchor clears the board, HUD, bar and gun rects by ≥ 6 px. Tim named only the
  flag; applying the same rule to the crab is my call.
- **P5 · Priority.** (1) Readability: V45 ≥ 4.5:1, V54 labels uncovered, touch targets ≥ 44 px, V58 lid clearance.
  (2) 40 tiles without scrolling (phones always 40). (3) Scenery: gun, flag, crab, beach band. The layout gives up (3)
  before it touches (2), and (2) before (1). It never trades a higher item for a lower one.

### S8.44 · Asset scope and the licence gate

- **The Tripo list has one item:** the open chest with gold (task 56b6c389). It replaces the procedural gold heap and
  the r3 coin spray. chest_body and chest_lid stay. Cannon carriage (488a0886) and barrel (99ec1e4e) are struck.
- **TEMPORARY labels stay** on the procedural gold heap and the coin spray (coin rain). They come off once that model
  is imported, the lid strip and the spray are re-rendered at the same angles (so the S8.41 ladder holds) and V58 is
  green again. The tap-ripple reuse and the preview win gate keep their TEMPORARY labels as well (HANDOFF).
- **Cannon = the existing Spine rig** (d14's painted guns, `js/cannon-rig.js`).
- **Memory budget scope (orchestrator ruling).** The 24 MiB decoded-image budget covers the **tile art only**: rafts,
  boats, chest, wreck, foam, shadows and ambient strips (the round-6 definition, 20.83 MiB then, about 21.9 MiB now).
  The d14 backdrop (16.1 MiB) and the Spine cannon atlas (8.0 MiB) are existing game assets, budgeted separately.
  Whole page today: 46.0 MiB.
- **Gate G-LIC (open; blocks the final build only, not the preview).** Pass = a written finding that the Spine Editor
  licence in hand covers integrating and further developing the runtime, signed off by Tim. If it fails, Tim chooses:
  (a) buy the licence that covers it, or (b) a build without the Spine runtime, with cannon and impact as
  pre-rendered sprite strips on the same keys and timings (§2.1, S8.5) and a static frame under reduced motion. A
  separate research agent owns the finding. This spec only records the gate.

### S8.45 · Real-phone test

Procedure, fields and the `?perf=1` overlay spec (presentation only, off by default): `docs/TELEFOONTEST-S9.md`. The
manual score and the measured numbers are reported side by side, never merged. "Feels smooth" is not a measurement.
Rev 4.1: the procedure is split into three separately recorded tracks, each with its own result block: 1 LUISTEREN
(sound), 2 KIJKEN (by feel, no numbers), 3 METEN (the former part B, `?perf=1`). It runs on the frozen reference
`output/REFERENCE-r15/`.

### S8.46 · RG-C5: one line per rev 4 beat

| beat | identical regardless of bet / pick count / hits / payout | module-const | settlement channel |
|---|---|---|---|
| Lid cap | one cap per layout, frozen at commit, the same for every chest | ladder + `--win-chest-open-ms` | the lid still opens only behind the win gate |
| RM landing | the same highlight and timing for a hit and a drawn-not-picked tile; the swap shows the outcome, never its value | `--rm-*` | settle anchor and re-arm unchanged |
| RM ceremony | the same crossfade per chest; no coins | `--rm-swap-ms`, stagger | sub-wager settle stays silent and unlit |
| Phone origin | one fixed point, never a function of cell, outcome or payout | layout const | n/a |

### S8.47 · Probes, new (V58-V64)

- **V58 · Lid clearance** (gateotty, headless Chrome over the layout and the manifest boxes). Desktop 1440 × 900 at
  board 40 and 24, scale 1.00 and 1.15; 360 × 800, iPhone 14 Pro 393 × 852 and Pixel 7 412 × 915 at board 40. Every
  frame played, the worst bob pose, every neighbour state. **Pass: min ≥ 6.0 CSS px per layout**; report the cap chosen
  and the min px. **Must-fail controls:** raise the lid layer by (measured min − 5) px on one layout → 5 px, FAIL;
  and force cap C on the tightest layout (phones 360/393) → FAIL (measured 1.49 px).
- **V59 · Cap determinism.** 20 seeded rounds with 1-10 hits and wins from 1.00× to 50×. Every chest in a layout
  plays the same frame list, the cap never drops below D, the chest bbox equals the uncapped chest bbox, and the cap
  changes only on a layout change, never mid-round. **Must-fail control:** a stub that picks the cap from the payout
  → FAIL.
- **V60 · No motion effects under reduced motion** (emulated `prefers-reduced-motion`, a full 10-shot round, normal
  and turbo): 0 shell elements, 0 muzzle, impact or splash attachments, 0 `hitflash` nodes, 0 wreck, break or sink
  strip frames, 0 coin nodes, 0 transform animations on tiles or the cannon. **Must-fail control:** the same probe
  without reduced motion counts > 0 for each item.
- **V61 · Flash safety under reduced motion: the WCAG count** (rev 4.1; a **virtual-clock** full-round capture at
  60 fps with **reduced motion on**, from the round start through the end of the ceremony, normal and turbo speed,
  the time series of **all 40 tiles**: hit, drawn, picked-unhit, ring end included). **Definition, quoted from WCAG 2.2** (https://www.w3.org/TR/WCAG22/, SC 2.3.1 and the glossary entries
  "flash" and "general flash and red flash thresholds"):
  - SC 2.3.1 (AA): "Web pages do not contain anything that flashes more than three times in any one second period,
    or the flash is below the general flash and red flash thresholds." SC 2.3.2 (AAA): "Web pages do not contain
    anything that flashes more than three times in any one second period."
  - Flash: "A pair of opposing changes in relative luminance that can cause seizures in some people if it is large
    enough and in the right frequency range."
  - Thresholds: content passes if "there are no more than three general flashes and / or no more than three red
    flashes within any one-second period; or the combined area of flashes occurring concurrently occupies no more than
    a total of .006 steradians within any 10 degree visual field on the screen (25% of any 10 degree visual field on
    the screen) at typical viewing distance", where "A general flash is defined as a pair of opposing changes in
    relative luminance of 10% or more of the maximum relative luminance (1.0) where the relative luminance of the
    darker image is below 0.80". Note 1: a 341 × 256 px rectangle at 1024 × 768 approximates the 10° field. Note 2:
    "A transition is the change in relative luminance (or relative luminance/color for red flashing) between adjacent
    peaks and valleys in a plot of relative luminance ... against time. A flash consists of two opposing
    transitions." Note 3: a red flash is a pair of opposing transitions where one transition is to or from a state
    with R/(R + G + B) ≥ 0.8 and the difference between states is more than 0.2 in the CIE 1976 UCS (u'v') diagram.

  **Gate (strict, per pixel):** per pixel, reduce the relative-luminance time series to its adjacent peaks and
  valleys; a **general transition** is a peak-to-valley or valley-to-peak change of ≥ 0.10 whose darker state is
  < 0.80. **Red transitions have their own detector** on the chromaticity path, independent of ΔL: a transition
  between adjacent opposing extrema is red when one of its two states has R/(R + G + B) ≥ 0.8, computed on the
  gamma-coded OR the linear values (either one suffices; the conservative choice), and the u'v' (CIE 1976 UCS)
  distance between the two states is > 0.2. A red transition counts toward the ≥ 7 limit on its own. The red
  detector arms on the colour range seen so far (the running u'v' extremum), not on the first sample. Slide a
  half-open 1000 ms window [t, t + 1000) over the whole capture, round start through ceremony end. **Window
  membership (conservative reading):** a transition counts in a window if any part of it overlaps [t, t + 1000).
  **FAIL:** ≥ 7 general transitions, or ≥ 7 red transitions, at any pixel inside any
  window (7 transitions = more than three flashes). No area escape in the pass line (that is the 2.3.2 reading, and
  it also satisfies 2.3.1). **Area:** only when the strict count fails, the gate also reports the concurrent flashing
  area against 25 % of the area field; that number is information for a ruling, not a pass. **Area field** (also for
  the normal-path info measurement): the smaller of 341 × 256 CSS px and 1/3 × 1/3 of the viewport. **Must-fail
  controls** (in-page, through the same virtual-clock capture pipeline as the round): (a) the highlight pulsed four times inside one second at a
  pixel amplitude ≥ 0.10 relative luminance (e.g. opaque white) → FAIL on the general count; (b) the same pulse in
  saturated red (R/(R + G + B) ≥ 0.8) → FAIL on the red count.
  **F-S10-1 (finding, rev 4.1, 2026-09-26; CONFIRMED by verotty):** the strict V61 gate is red on the frozen r15
  preview. Cause: `rig.js:222` checks reduced motion only at shot start; the tick and `applyIdleRM` never stop a
  running clip, so after an OS switch into reduced motion the fire clip already running plays on. Measured: a flip
  at +0 / +100 / +200 / +300 ms into the first shot → 12 transitions per window over 340 px at the right cannon's
  muzzle (desktop 24 and desktop 40); a flip after the second shot fires (about +400 ms) → 22 transitions over
  6,277 px, and the red count fails too (8). The preview stays frozen and the V61 line stays strict, so r15 stays
  red on V61; the fix belongs to the integration (INT-C2, S8.48).
- **V61h · HOUSE-MARGIN (not WCAG) · DIAGNOSTIC** (rev 4.2, Tim 2026-09-26: V61h is a diagnostic measurement, not a
  standalone blocker; the formal flash check is V61. A correctly measured V61h overrun does not block by itself: it
  is reported and judged (rev 4.3; an instrument fault is a FAIL, see V61-INSTR). What it adds to V61: the amplitude
  of a single rise-and-fall per pixel within the 333 ms house margin, so it flags even ONE brief light bump of
  ≥ 0.09. WCAG counts that bump as a flash too, from the first one, but judges content as failing only when more
  than three flashes fall within one second (rev 4.3 wording). V61h is therefore the early warning
  for Tim's reduced-motion promise, "no bright or repeated flashes" (R19). Rev 4.1: the pre-4.1 V61, metric and
  thresholds unchanged, printed by the gate as `HOUSE-MARGIN (not WCAG)`; same capture and the same 40 tiles as
  V61): per tile, 0 opposing tile-mean pairs
  ≥ 0.10; per pixel, max OPPOSING pair (a rise then a fall, or the reverse) ≤ 0.09 (the line is 0.10). A single
  one-way change to the result state (e.g. a sail giving way to open water) is Tim's "korte overgang naar de
  resultaattoestand" and does not count; drawn-not-picked tile-mean ΔY ≥ 0.012. Highlight peak ΔY ≤ 0.08, one rise
  and one fall per landing. **Window (orchestrator ruling after verotty r14; a stricter house margin derived from
  "3 per second", NOT the WCAG definition):** an opposing pair counts only when the rise and the opposing fall both
  fall inside one sliding **333 ms** house-margin window. The gate scans the whole round, landing through ceremony,
  with that window; the pass line is ≤ 0.09 inside any window (limit 0.10).
  Under this house margin, state changes > 333 ms apart are separate one-way transitions: e.g. the chest top
  rising at the landing and falling as the lid opens at the ceremony (0.38-0.65, ≥ ~0.45 s apart; each phase alone
  ≤ 0.077 / ≤ 0.072). **Must-fail control:** set the highlight peak to opaque white → the probe reports a pair above
  the house margin.
- **V61-INSTR · The measuring instrument (rev 4.3, Tim 2026-09-26; applies to V61 AND to V61h's own instrument).**
  A fault in the instrument makes the check **FAIL**: a crash, invalid measurement data, or a must-fail control that
  does not fire. A CORRECTLY measured V61h overrun of the 333 ms house margin stays a warning only. A measurement
  that was skipped is reported as **"niet uitgevoerd"**, never as PASS.
- **V62 · Order and timing parity under reduced motion.** The same seeded draw with reduced motion on and off:
  highlight starts within 16 ms of the normal landing times, received order, start-to-start ≥ `step` (the V49 and V50
  stubs rerun under reduced motion), settle anchor within ±16 ms at 60 Hz, round record byte-equal (V52).
  **Re-arm (orchestrator ruling after verotty r12; one 32 ms tail cannot match win and no-win rounds; replaces the
  round-12 "settle anchor + tail" line):** normal mode re-arms as before S9, when all effects are done, with no fixed
  floor, and matches pre-S9 within ±16 ms. Reduced motion re-arms at the ceremony end (the settle anchor on a no-win
  round) + ONE module-const tail = the build's measured median normal drain, rounded to 5 ms. RM vs normal re-arm
  parity: ±50 ms. Final frame:
  every hit shows the closed chest with a fully visible badge ink box, and every drawn-not-picked tile shows its drawn
  ring. **Must-fail control:** reduced motion with `step` 100 → FAIL.
- **V63 · Phone origin and accents** (360, 393 and 412 wide, board 40, gun hidden): one origin across 10 shots and 5
  rounds, ≥ 60 % of the sprite on screen on the first flight frame, ≥ 80 % of the flight on screen, flag and crab
  absent below 480 px, V45, V54 and touch ≥ 44 px still pass. **Must-fail control:** origin at x = −200 px → the
  first-frame check FAILS.
- **V64 · Real-phone performance** (`?perf=1` on Tim's phone, the steps in TELEFOONTEST-S9 track 3 METEN,
  formerly part B). Pass lines per step: tap-to-first-frame p50 ≤ 80 ms (HANDOFF §D) and p95 ≤ 120 ms, ≤ 1 long task and none > 100 ms, frame-time p95
  ≤ 25 ms, dropped frames ≤ 5 %. The p50 and long-task lines come from HANDOFF §D; the other three are my proposal, to
  be re-set after the first real run. A PASS needs the device fields filled in. A missing field makes the step "not tested".

### S8.48 · Open items and hand-offs

- **For Tim to confirm (my calls, stated as such):** the crab follows the flag's 480 px rule; the cannon is fully
  static under reduced motion (Jev .65 at confidence .47, below .5, so this is the policy default). The cap floor is
  now D = 50° by orchestrator ruling (S8.41 amendment). Below D, Tim picks: more row gap or a new frame.
- **Preview findings (code read, not run; verify):** under reduced motion `draw.js` still plays `hitflash`, the
  impact rig and the chest rise on a hit (HIT path ~:62-92, no guard), and skips the drawn ring (`:126`), so a
  drawn-not-picked number gets no mark (breaks T7). S8.42 fixes both. G-LIC (S8.44) stays open.
- **Integration (rg-c5 condition, `output/rgc5-s9/SIGNOFF.md`):** the probe hooks `__s8ProbeStep`, `__s8ProbeOriginX`,
  `__s8ProbeNoGuard`, `probeLanding` and `lidReport({apply})` are preview-only and are stripped before integration. The preview has no turbo, so V60-V62
  and the S8.46 turbo items are re-run once turbo is wired.
- **INT-C1 · Ceremony anchored on the ACTUAL last landing (integration requirement, rev 4.1; decided rev 4.3).**
  Status: **besloten door Tim 2026-09-26** (built only at integration; still no GO for integration). Requirement: the
  ceremony clock (the first chest's lid start and every stagger slot keyed on it) is anchored on the time the last
  landing ACTUALLY happens, measured in the landing handler when it really runs, never on the scheduled
  `L = start_k + --shell-flight-ms`. A late landing therefore moves the ceremony later by the same lateness, and the
  designed landing→first-lid gap (**610 ms** from code, `draw.js:16-17` / `:295` / `:378`, per verotty r15) survives
  any lateness (orchestrator ruling 2026-09-26). 430 ms stays only as the historical lower bound that r15 broke
  (402 game-ms). The integration overview `docs/INBOUW-OVERZICHT-S10.md` calls this same requirement "A1"; its
  author is renaming it to INT-C1. Only the anchor's source changes (scheduled → measured);
  the shot schedule, the received order, the chest stagger order, every authored const and the outcome stay as they
  are. **Rev 4.3 (Tim): wait for the longest, never the sum.** The first lid opens at least 593 ms after the actual
  last landing. If other relevant effects run longer (the landing/hit effects the ceremony waits for), it waits for
  those too, but the margin is never added a second time on top of a wait that already contains it:
  **first lid start = max(actual last landing + designed gap, end of the relevant effects)**, not the sum of the two.
  **What r15 does today (read from the frozen `output/REFERENCE-r15/draw.js`):** the lid start waits for NO effect. It is
  pure clock on the SCHEDULED landing: `lastLanding = start + FLIGHT` (`:364-365`) → anchor + 530 (`:378`) → first
  lid at anchor + `CEREMONY_STOP` 80 (`:295`) = 610 ms. The actual landing is the `setTimeout` handler at `:368-372`
  (it emits `land` with `at: now()` and calls `hit()` / `drawn()`); INT-C1 takes the actual time from there.
  `effectsDone()` (`:316-325`) is awaited only AFTER the ceremony, for re-arm (`:385-386`), not before the lid.
  **Membership rule (rev 4.3):** an effect belongs to the relevant set only if it visually overlaps the chest or lid
  area or would otherwise run into the ceremony. **The relevant effects** (those started by the last landing):
  - **R-E1 · normal hit beat** `hit()` `draw.js:77-111`: `hitflash` `:82`, wreck strip and boat fade `:90-100`
    (to +210 ms), chest rise, water shadow and foam `:101-107` (to `CHEST_SET` +330 ms).
  - **R-E2 · HIT impact rig** `draw.js:80` → `rig.js:161-182` (pooled canvas on the struck tile, above the occupant),
    end = the rig's `busy()` (`rig.js:182`); its length is not in draw.js (te bevestigen bij inbouw).
  - **R-E3 · reduced-motion landing** `landRM()` `draw.js:249` ff.: highlight glows `:197` / `:213` via `glowKF`
    `:245-255` (`MISS_BEAT` 300 ms) and the group crossfade `:266-280`.
  - **R-E4 · drawn-not-picked landing on a neighbour tile** `drawn()` `draw.js:187-191` (ring `RING_IN` 120 ms) and
    its SPLASH rig `:189`: in the set only if its area overlaps a chest or lid (te bevestigen bij inbouw).
  **Not in the set:** the coin burst `draw.js:303-310` (part of the ceremony, starts `COINS_AT` 180 ms after its
  lid); the chest bob loop `:108-109` (infinite by design, runs under the lid); the shell `flyShell` `:62` (ends at
  the landing); the cannon fire clip (`rig.js`, cannon area, ends before the landing; the reduced-motion switch is
  INT-C2's); ambient accents (S8.32). `effectsDone()` covers every finite board effect, so it is broader than this
  set; reusing it for the lid wait is allowed only if it is narrowed to R-E1-R-E4 (te bevestigen bij inbouw).
  Re-arm follows the ceremony end, so V62's re-arm parity is measured from the actual anchor. Evidence: verotty
  r15 minor 1 (HANDOFF S9: 97 ms of lateness is enough to break the 430 ms separation); with an injected block the
  last landing ran 147.6 / 147.7 game-ms late and last landing → its lid start measured **402 game-ms**
  (`output/verotty-s9r15/window-late.out.txt`, `window-late412.out.txt`). **Acceptance test INT-C1-T:** a seeded
  round, board 40, 10 shots, normal and reduced motion (turbo once wired); inject a synchronous main-thread block of
  **150 ms**, and in a separate run **300 ms**, immediately before the last landing, plus one run without a block as
  the control; **plus (rev 4.3) one case where a relevant effect runs past the gap** (its end lies later than actual
  last landing + 610 ms). Pass, per run: (1) actual last landing → first lid start ≥ **593 ms** (610 minus one 60 Hz
  frame), in normal and in reduced motion; (1b, rev 4.3) first lid start ≤ max(actual last landing + designed gap,
  end of the relevant effects) + one frame, so there is no double wait; in the effect-past-the-gap case the lid
  starts at that effect's end (within one frame), NOT at effect end + 593 ms; (2) the ceremony order (the chest
  stagger order) equals the control run; (3) the round record is byte-equal to the control (outcome unchanged,
  V52); report the measured lateness and separation. **Must-fail control:** the same injections with the
  anchor on the scheduled time → at 150 ms the separation drops below 593 ms and below 430 ms (402 game-ms
  measured in r15) → FAIL.
- **INT-C2 · A switch into reduced motion stops running flashes (integration requirement, rev 4.1; decided rev
  4.2).** Status: **besloten door Tim 2026-09-26** (built only at integration; still no GO for integration).
  Requirement: on any switch into reduced motion (the OS setting or RUSTIG), a running muzzle flash stops
  IMMEDIATELY, and flash effects that are already scheduled are prevented from still starting. This covers EVERY
  running fire, muzzle or flash clip, on every cannon and every shot still in flight, not only the current shot's.
  The draw, the shot order, the landing times and the result handling stay unchanged. The separately agreed sound
  settings stay unchanged (the S9 RUSTIG audio ruling: tick on pick, boom, impact + chest, hinge + one jingle per
  round). Source: F-S10-1 (V61). **Acceptance test INT-C2-T:** flip into reduced motion at +0, +100, +200, +300 and
  +400 ms into a shot, and once after the last shot, each in its own run; every run must then give a strict V61
  PASS. **Assert (rev 4.2):** a flash effect scheduled before the flip never starts after it. **Must-fail
  control:** the r15 rig (it checks reduced motion only when a shot starts) → V61 FAIL.
- **INT-C3 · A softer normal muzzle flash (integration requirement, rev 4.2).** Status: **besloten door Tim
  2026-09-26** (built only at integration). Requirement: at integration the NORMAL (not reduced-motion) muzzle flash
  becomes one compact light pulse per shot with a smooth decay. The sense of power stays, carried by recoil, smoke
  and sound. **Acceptance test INT-C3-T:** check the FINAL frames at normal speed, at turbo, and when switching into
  RUSTIG, with the V61 WCAG counter plus the area measurement; report SC 2.3.1 (with the area escape) and SC 2.3.2
  (count only) SEPARATELY. **r15 reference numbers (before the change):** normal up to 12 flashes/s per pixel; at
  150 ms spacing up to 17/s; area 8.5 % / 18.9 % (desktop).
- **D-S10-SOUND · Sound (decision recorded, rev 4.2; corrected rev 4.3; nothing changes).** Current setting kept
  (Tim 2026-09-26): cannon C at its current level, the impact without a boost. Not raised automatically, never to
  make up for the difference with the old cannon. Final levels belong to the definitive mix, which is still open;
  the final choice follows after listening. This is NOT a final level decision.
- **Hand-offs:** game-feel-engineer: S8.41 L3 `lidCap`, the S8.42 beats, S8.43 P1-P4 and the `?perf=1` overlay, preview
  first. gateotty: V58, V59. verotty: V60-V63 on a quiet box. swoobz-rg-c5-qa: sign S8.46. artotty: the highlight look
  within its bounds, glow or no glow in the reduced-motion ceremony. rigotty: nothing now (no clip is queued under
  reduced motion); the sprite-strip fallback is theirs if G-LIC fails. igaming-compliance: confirm that S8.42 meets
  the photosensitivity reading.

**Jev log, rev 4** (one batched call, `jev-1.13.0`, 933 in / 171 out; `output/jev/s9-rev4-design.req.json` / `.json`):
cap_floor → f3_gold_visible .93 (conf .89; followed, then OVERRULED by the S8.41 amendment: the gold premise was wrong) · rm_highlight_start → at_landing 1.00 (conf .99, followed) ·
rm_cannon → static_no_muzzle .65 / dim_muzzle .32 (conf .47 < .5 → policy default, same answer) · judgement noul .88
→ the three calls above go to Tim to confirm. Tim's answers were not routed (owner decisions). No money, RNG, payout
or verification decision went to Jev.
