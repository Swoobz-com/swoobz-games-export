# MOTION-SPEC-CHEST — pick boat → treasure chest (SWOOB KENO, d14 rafts)

Spec only. No code in this pass. Notation: `t ms` relative to the beat's own t0 · property · value · ease · hold. Eases are the
existing tokens: `--ease` = `cubic-bezier(.16,1,.3,1)` (arrivals), `--leave` = `ease-in`, `step` = `steps(1,end)`. Cell geometry of
record (codotty 2026-09-20, arcade.css 507-620): cell aspect 352:252, boat element width **72 %** of cell (alpha ≈ 50 % visible),
contact anchor **75.5 % x / 50 % y**, transform-origin 50.9259 %/78.0738 %, numeral badge at **left 29 % / top 66 %**. Existing
durations kept: pop 220 · unpick 120 · sink 280; ball step `BALL_STEP_MS` 340, landing tween 320. **Named win tiers: none found** in
`docs/` — the only value-keyed threshold is `SHAKE_MIN_BPS = 10.00×` (WILD stage shake, js/game.js:17).

## 1 · PICK — boat pop-in / unpick

t0 = `togglePick` → cell gains `.picked`. Anchor is the boat's **bottom-centre contact point** at 75.5 %/50 % of the cell (= the
raft's deck line), so the hull sits on the plank, not on the water. Overhang is **upward only**: at scale 1.04 the element top
reaches −8.6 % of cell height above the cell box; horizontally it ends at 75.5 % + 36 % = 111.5 %, and the neighbour's numeral sits
at its own 29 %/66 %, i.e. ≥ 17.5 % of a cell clear. No sideways overhang past 115 % is permitted at any t.

| t ms | property | value | ease | hold |
|---|---|---|---|---|
| 0 | opacity / scale | 0 / 0.60 | — | — |
| 0 | `.cell-number` | move to badge 29 %/66 %, font .82em, bg rgba(25,7,4,.9) | step | until boat removed |
| 158 (72 %) | opacity / scale | 1 / 1.04 | --ease | — |
| 220 | scale | 1.00 | --ease | idle, no loop |
| unpick 0 | opacity / translateY / scale | 1 / 0 / 1.00 | — | — |
| unpick 120 | opacity / translateY / scale | 0 / +4 px / 0.94 | --leave | node removed on `animationend` |

## 2 · HIT — ball lands, boat becomes chest (total 430 ms ≤ 450)

t0 = the 320 ms `dropBall` tween ends and `.hit` is added (js/game.js:241). Reads as a transformation, not a swap, because the boat
**leaves the deck first** (lift + squash), the raft **answers** (dip + lit swap), and the chest **arrives heavier** than the boat
left. The numeral never moves: it holds the lower-left badge (29 %/66 %) for the whole beat, above the chest in z (§6);
`chest_closed` uses the same 75.5 %/50 % contact anchor at **62 % cell width** (10 pts narrower than the boat), so the measured
70.7–72.1 % uncovered dark face only grows.

| t ms | property | value | ease | hold |
|---|---|---|---|---|
| 0 | boat translateY / scale | 0 / 1.00,1.00 | — | — |
| 60 | boat scaleX/scaleY (squash) | 1.10 / 0.88 | --ease | — |
| 100 | boat translateY / scale | −14 % / 0.96,1.06 (stretch) | --ease | lift peak |
| 100 | white flash overlay opacity | 0 → 0.85 | step | — |
| 142 | white flash overlay opacity | 0 | --leave | **42 ms = 1 frame @24fps, cap** |
| 110 | boat node | removed | step | — |
| 110 | cell background | `raft_cell` → `raft_cell_lit` | step | held for the round |
| 110 | chest_closed opacity / translateY / scale | 1 / −26 % / 0.72 | step | — |
| 240 | chest translateY / scale | 0 / 1.06 | --ease | overshoot |
| 240 | raft translateY (dip) | +3 % | --ease | — |
| 330 | chest scale | 1.00 | --ease | settle, static |
| 360 | raft translateY | 0 | --ease | — |
| 430 | beat end | chest_closed + chest_shadow static | — | until settle |

`chest_shadow` fades 0→1 over 110→330 (--ease) so the chest gains weight as it lands. No sparkle particles here: the one-frame white **is** the cue (Vespertine — one-frame detonation, never a dissolve).

## 3 · MISS — sink, then a terminal SPENT raft

t0 = `.miss` added after the last ball (js/game.js:250). Sink is the existing 280 ms `gfx-boat-sink`
(translateY 0→+38 %, scale 1→0.96, opacity 1→0, `--leave`). At **t+280 the raft enters `spent` and stays there until
`round.next()`** — never animated again, never looping.

| t ms | property | value | ease | hold |
|---|---|---|---|---|
| 0–280 | boat (existing sink) | translateY +38 %, scale .96, opacity 0 | --leave | node removed |
| 280 | raft filter | `brightness(.58) saturate(.45)` | step | rest of round |
| 280 | foam mark `raft_cell_shadow`-tinted crescent | opacity .80, 30 % cell width, centred 75.5 %/52 %, **crescent, not a ring** | step | rest of round |
| 280 | numeral badge | stays 29 %/66 %, colour #F3E6C8 at opacity .72 | step | rest of round |
| 280 | cell z-index | back to 0 | step | — |

Measured on the shipped plate (`art/r3/deck/raft_cell.png`, alpha coverage 0.835): `brightness(.58) saturate(.45)` alone gives
**mean-abs diff 21.9 vs idle** over the full cell — above artotty's ≥ 20 target before the foam mark is added (.62/.55 = 19.7 and
.60/.50 = 20.8 both miss; do not use them). Must **not** read as "drawn, not mine", which keeps the undimmed `raft_cell` plus the
centred circular `.cell.drawn::after` (inset 22 %, 2 px `--muted`). Spent = **dim + off-centre crescent, never a circle**; drawn =
**full brightness + centred circle** — separable on hue (drawn ring is grey `--muted`), brightness (Δ ≥ 20 vs ≤ 4) and shape.

## 4 · WIN ceremony — chests spring open (total 1470 ms ≤ 1600)

Fires **only when `won` is true** (`payout >= wager && payout > 0`, js/game.js:261 — the anti-LDW law; "some payout" is not a win).
t0 = the settle beat, after `SETTLE_GAP_MS`. One shared **hit-stop of 80 ms** (all cell transitions paused, no easing) opens it,
then chests open in **board reading order (ascending cell index, row-major), interval 70 ms** — at the maximum 10 picks,
80 + 9×70 + 760 = **1470 ms**.

Per chest, t0 = 80 + 70×k:

| t ms | property | value | ease | hold |
|---|---|---|---|---|
| 0 | `chest_closed` | visible | — | — |
| 90 | sprite | `chest_mid` | step | — |
| 180 | sprite | `chest_open` | step | held |
| 180 | chest scale | 1.12 | --ease | overshoot |
| 300 | chest scale | 1.00 | --ease | static, no loop |
| 180 | `chest_coins` opacity / translateY / scale | 1 / 0 / 0.90 | step | **12 coins, fixed** |
| 420 | coins translateY / scale | −30 % / 1.00 | --ease | apex |
| 700 | coins opacity / translateY | 0 / −34 % | --leave | node removed, 520 ms total ≤ 700 |
| 180 | `raft_cell_glow` ring opacity | 0 → 0.85 | --ease | — |
| 480 | glow ring opacity | 0.55 | --ease | trough (two humps, never one flash) |
| 620 | glow ring opacity | 0.75 | --ease | — |
| 760 | glow ring opacity | 0 | --leave | ring removed, chest_open stays |

**RG-C5 law:** every number above is a zero-argument module constant. Interval, amplitude, coin count (12), glow peak and hit-stop are **identical for every win** regardless of payout, bet, streak, session or playcount; the only permitted tiering is the pre-existing value-keyed `SHAKE_MIN_BPS ≥ 10.00×` stage shake, untouched here (no named win tiers exist). Nothing loops — every timeline is forwards/`both` with a terminal static state. `prefers-reduced-motion: reduce` = **stepped states only**: hit-stop 0, stagger 0, all chests swap `chest_closed → chest_open` in one step at t0, glow ring static 0.55 for 400 ms then removed, coins never spawn, durations forced to 1 ms as the existing media block already does.

## 5 · NO-WIN end (hits below the paying rung)

Chests stay `chest_closed` and dim **with** the misses at settle: `brightness(.72) saturate(.60)` on the chest +
`brightness(.58) saturate(.45)` on its raft, stepped at t0, held to `round.next()`. The two terminal states stay legible because
**a spent raft has no object on the deck and carries the off-centre foam crescent; a dim closed chest is a solid silhouette on the
deck and has no crescent** — and the chest's raft keeps `raft_cell_lit` underneath (it was hit), so its face reads ~1 stop
brighter than a spent raft at the same filter. Silhouette present = my number came up, the round did not pay.

## 6 · Draw order (z within a cell) and overdraw rights

| z | layer | overdraw neighbours? |
|---|---|---|
| 0 | `raft_cell_shadow` | no |
| 0 | cell background (`raft_cell` / `_lit`) | no |
| 1 | `raft_cell_glow` ring · spent foam crescent | glow only, ≤ 6 % of cell, §4 window |
| 2 | `.cell-number` (4 when `.has-pick-boat`) | never |
| 3 | `pick_boat` / chest + its shadow | **upward only**, never sideways, never over a numeral |
| 4 | `.cell.drawn::after` ring | no |
| 5 | `.cell .ball` | no |
| 6 | `.burst` · `chest_coins` | coins may overdraw the cell above, §4 180–700 ms only |

Cell `z-index` is raised to 3 only while that cell owns a boat/chest transform: §2 t 0–430 (one cell at a time, the ball's own
cell) and §4 t 0–1470 (winning cells only). Every other beat leaves cells at z 0, so no cell can hide a neighbour's numeral.

## 7 · Verification table (verotty probes)

| # | beat | probe | pass |
|---|---|---|---|
| V1 | pick | `animationend.elapsedTime` on `.boat-pop` | 220 ms ± 16 |
| V2 | pick | neighbour numeral pixels at its 29 %/66 % badge, boat cell vs idle cell | mean-abs diff = 0 |
| V3 | pick | dark raft face uncovered, exact A/B with numeral hidden | ≥ 70.7 % |
| V4 | hit | white flash overlay opacity > 0 window | ≤ 42 ms |
| V5 | hit | `chest_closed` opacity = 1 | at t0+110 ms ± 16 |
| V6 | hit | chest scale peak / settle | 1.06 ± .01 at 240 ± 16; 1.00 at 430 ± 16 |
| V7 | hit | cell background URL | `raft_cell_lit` from t0+110 to round end |
| V8 | hit | numeral glyph contrast vs revealed background, composite sample | ≥ 7:1 (idle measured 15.84:1) |
| V9 | hit | beat end | ≤ 450 ms total |
| V10 | miss | `.boat-sink` elapsedTime | 280 ms ± 16 |
| V11 | miss | spent cell vs idle cell, mean-abs over full cell | **≥ 20** (spec measures 21.9) |
| V12 | miss | spent cell vs `.drawn` cell, mean-abs | ≥ 18, and no circular ring detected in the spent cell |
| V13 | miss | spent state pixel-stable | no change t0+280 → `round.next()` |
| V14 | win | hit-stop window | ≤ 80 ms, exactly one per round |
| V15 | win | `chest_open` opacity 1 on chest k | at 80 + 70k + 180 ms ± 16 |
| V16 | win | coin nodes per chest | = 12, for a 1.5× and a 50× win alike |
| V17 | win | coin lifetime | ≤ 700 ms, opacity 0 at end |
| V18 | win | glow ring opacity samples | two humps, trough > 0 (0.55 ± .05 at 480 ms) |
| V19 | win | total ceremony | ≤ 1600 ms; identical frame-hash sequence across 3 different payouts |
| V20 | win | RG-C5 static audit | zero-argument timing constants; no `streak`/`session`/`payout` identifier inside the ceremony module |
| V21 | no-win | chest sprite at settle | `chest_closed`, filter brightness .72; no coins, no glow node created |
| V22 | reduced-motion | all of §1-§4 | every animation-duration ≤ 1 ms, no coin node, no hit-stop |
| V23 | perf | ceremony at 4× CPU throttle, 10 chests | ≥ 55 fps, no layout thrash (transform/opacity only) |
