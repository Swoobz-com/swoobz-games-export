# SWOOB KENO — ART BUILD SPEC R3 · "Tropical Pirate Harbour" (top-down, Mario Party register)

Written 2026-09-18 (late evening) by the Fable 5.1 orchestrator on Tim's order: "zet alles klaar voor de volgende
sessie, bedenk hoe alles moet werken, zodat ik dit in een sessie met OpenAI kan oppakken en jij het niet twee keer
hoeft te doen". This file is the complete plan. A new session in the OPENAI profile reads it top to bottom and
executes §9 in order. Nothing in it is built yet except what §2 lists as "on disk".

Companion files (read in this order): `HANDOFF.md` (⚡ START HERE + 🎨 SESSION 3), `art/THEME-AND-GRAMMAR.md` (the
bible; §0 = Tim's rulings, they override the rest), `art/directions/d14.jpg` (THE style anchor), `art/gen/REVIEW-artotty.md`
§1 (the real board rects), `framework/FRAMEWORK.md` (the framework contract).

---

## 0. How to run this in the OpenAI profile

1. Start through `~/CLIProxyAPI/claude-mix.cmd` (mandatory for any `gpt-` id). Run the startup check from
   `~/.claude/agents/AGENTS.md` § 1: mode (`ANTHROPIC_BASE_URL` set), validator
   `powershell -File ~/.claude/agents/.fleet-backup/check-agents.ps1` must print profile OPENAI, then the two probes.
2. Roles for this spec (one id each, no substitution, a 429/unavailable = STOP and report):
   - plateotty → `gpt-6-astra(high)` produces plates, keys, cuts, measures.
   - rigotty → `gpt-6-astra(high)` builds the Spine rigs (cannon fire, dolphin breach, tentacle sway).
   - codotty → `gpt-5.6-sol(high)` wires the graphics layer into the game.
   - artotty, gateotty, animotty, autisk, jesse, verotty, swoobz-rg-c5-qa, swoobz-mobile-touch-qa,
     swoobz-cohesion-gate → `claude-opus-5` (judges and gates; never move these off Claude).
   - second-opinion → `claude-fable-5-1` on every diff that touches `js/game.js`.
3. Before every dispatch: one Jev call (`node ~/.claude/scripts/jev.mjs req.json`, request shape in
   `~/.claude/memory/jev-request-shape.md`), log choice / probabilities / confidence in the dispatch line.
   Jev advises, AGENTS.md § 1 decides; confidence < 0.5 → policy default.
4. Dev server: `node serve.mjs 5330` (kill your own PID at the end, one server per game). Gates:
   `node math-check.mjs && node validate.mjs && node rtp.mjs 20000` must stay OK after every wiring step.
   Screens: `node _shot.mjs 5330 output/shots` (five viewports). Force a win: `?forceDraw=1,13,28,2,3,4,5,6,7,8`
   with picks 1,13,28 (localhost/file only; receipt reads MISMATCH by design).
5. Money, RNG, receipt, `js/math.js`, `js/round.js`, `framework/fair.js` are OFF LIMITS to every producer.

---

## 1. The idea (what the player experiences)

You are looking DOWN into a tropical pirate harbour at midday: a turquoise lagoon inside a wood-and-stone fort. In
the middle of the water floats a timber raft deck, and that deck IS the keno board (8×5 on desktop, 5×8 on phones).
Every number you pick moors a chunky little boat on that tile. When you press PLAY, ten balls drop; the moment a
ball lands on one of YOUR boats, the nearest bronze cannon on the fort's bastion fires at it: recoil, muzzle flash,
a shell arcs to the tile, a splash ring, and the boat's lantern lights up volt. A ball on an unpicked tile just
makes a wake ripple. Around the board the harbour is ALIVE on its own clock: a dolphin breaches in the outer lagoon,
a kraken tentacle sways at the far edge, palms sway, flags flutter, gulls cross. The more you play (RANK), the more
cannons the fort mans. The higher your bet band, the bigger the boat you moor (1, 2 or 3 masts). A "no graphics"
toggle returns the clean coal-glass board and must feel exactly as smooth.

Tim's words that define it: "levendig", "samenkomen", "mario party vibes", "top down", "dolfijn springt smooth uit
het water", "tentakel beweegt", "super vet als de boten op deze manier erin staan".

What it is NOT: not a night scene, not low-poly facets (rejected round 2), not painterly 2D (superseded by D), no
skull PLAY button, no jolly-roger glyphs on chrome, no confetti, no particle showers, no motion inside the board
band other than the game's own signals.

---

## 2. Where the game stands (facts, on disk)

- Engine done and gated: 40 numbers, pick 1-10, 10 drawn, exact RTP 96.17-96.55 % per pick count, commit-reveal
  receipt with the picks in the round key; verotty R4 PASS, rg-c5 ×2 PASS, jesse R5 PASS, mobile R4 closed.
- DOM: `index.html` → `<main class="cabinet">` → `header.marquee` · `section.stage-wrap > div.stage#stage >
  div.board#board` (40 `button.cell` with `i.rim`) · `section.controls` · `footer.money`. Styles in
  `framework/arcade.css` (chassis) + `styles.css` (one line).
- `js/game.js` (258 lines) is the only file that will gain calls. The round loop is the `btnPlay` click handler
  (lines ~171-236): per ball `dropBall(c, isHit ? 'hit' : '')` then `c.classList.add('hit')` + `burst(c)` for a hit,
  `c.classList.add('drawn')` for a non-pick; then `round.settle()`; anti-LDW `won = payout >= wager && payout > 0n`.
  Constants: `BALL_STEP_MS = 340`, `SETTLE_GAP_MS = 220`, `SHAKE_MIN_BPS = 100_000n` (10x+ shake, the ONLY value-gated
  motion). `burst()` respects `prefers-reduced-motion`.
- `framework/motion.js`: one rAF loop, `tween(ms, onUpdate, ease)`, `EASE.{outExpo,outCubic,outBack,inOut,linear}`,
  `dropBall` (320 ms), `countMoney` (420 ms). Reduced motion → one frame.
- `framework/store.js`: `makeStore('swoobkeno').get/set/del`, try/catch'd localStorage.
- `framework/rank.js`: `computeRank(points)` 0..11, thresholds 0/10/30/75/150/300/600/1200/2500/5000/10000/25000
  point-units; titles Newcomer … Swoobz Icon. Points are EV-neutral.
- `js/round.js`: `WAGER_LADDER` = 0.10 · 0.25 · 0.50 · 1.00 · 2.00 · 5.00 · 10.00 · 25.00 · 50.00 · 100.00 (micro-units).
- Real board rects (artotty on shipped screenshots): desktop (448,113)-(969,403) of 1440×900, cell 58×51 CSS px;
  phone (40,137)-(1042,1714) of 1082×2402 @ DPR 2.625 = board top 5.7 %, bottom 71.4 %, 92.6 % wide, cell 71.6×61.7 CSS.
  Every intrusion number is measured against THESE, never against an assumed rectangle.
- Art on disk: `art/directions/d01-d14.jpg` (the 10 directions + 4 blends; **d14 = anchor**), picker artifact
  fc4b4925-9187-4d7e-a5f9-0571d9754217; `art/gen/` = the rejected round-2 naval pack (keep as record; its Python
  instruments `lib_measure.py`, `cut_gun.py`, `cut_boats.py`, `make_qa.py` are reusable); `art/spine/turret/turret.json`
  = round-1 recoil rig (kick -13.3 px, spring 0.4 s) whose CURVE is still the reference for the fire beat.
- `art/r3/` = round 3 by plateotty, LANDED 2026-09-18 late under the CLAUDE profile: $1.50 spent, 10 generations, every
  class passed its own numeric gate (see `art/r3/PACK-LOG.md`, `REVIEW-plateotty.md`, `qa_montage.png`). ORCHESTRATOR'S
  LOOK (Fable, on the montage): **boats (3 tiers idle/lit/shadow), dolphin (3 poses), tentacle, cut cannons and the FX
  atlas are on-anchor and KEEP.** The **backdrops do NOT come together**: bible section 4's band rule (mean L <= 58
  painted as a "deep channel") produced a near-black rectangle under the board inside a bright turquoise lagoon, and
  the assembled frame shows the numbers over a black void with the harbour only in the outer frame; on desktop the two
  top cannons sit behind the pay-table and ranks panels; the phone plate is a flat black field (std 0.8). That is a
  BIBLE DEFECT, not a producer defect: in the D look the board's SUBSTANCE is the raft deck (warm timber, L 90-110,
  the `#c69a62` family) floating on turquoise water, with the opaque coal cells (L 31) sitting ON the planks. Cell vs
  plank contrast of 60-80 L is more than enough for 44 px numbers, so the "deep channel" is unnecessary and it kills
  the look. Section 7 below is amended accordingly; step 1 of section 9 REGENERATES ONLY the two backdrops (raft deck
  painted in) under the amended gate and keeps everything else. Also: the two blockers plateotty named stay true (the
  DS board panel is opaque at L 20-27 so any deck under it is inert until `--surface-3` / the board panel are made
  translucent, ONE token; and the side panels hide the top cannons on desktop, so the desktop plate must put the
  cannons INSIDE the visible column, x 380-1060 of 1440, or the cabinet must let the corners show). IF the
  folder exists with `qa_montage.png` + `PACK-LOG.md` + `REVIEW-plateotty.md`, read them first and skip the classes
  it PASSED in §9 step 1; if it is missing or partial, step 1 generates what is missing. Never regenerate a class
  that already passed its gate.

---

## 3. Layer architecture (what goes where on screen)

```
html.gfx (class present = FULL graphics; absent = CLEAN)      store key  swoobkeno:gfx  ('full' | 'clean', default 'full')
│
├─ <canvas id="sea">      position:fixed, z below .cabinet, full viewport, DPR-aware, drawn by js/gfx/sea.js
│     backdrop plate (desktop.png or phone.png, cover-fit to the viewport, then the REAL board rect is what we measure)
│     raft deck (registered to the live board rect, read from getBoundingClientRect at resize)
│     ambient life: dolphin breach, tentacle sway, palm sway, flag flutter, gull crossing, surf line (§6)
│     cannons at rest (4 corner sprites desktop / 1-2 bottom-deck sprites phone), count = rank tier (§5)
│
├─ .cabinet (DS chrome, UNCHANGED)   .cell.picked gets a boat via a CSS class per tier: .cell.picked.t1|.t2|.t3
│     boat = background-image (idle sheet) on the cell, the number stays on top; .cell.hit → lit sheet
│
└─ <canvas id="fx">       position:fixed, z ABOVE .cabinet, pointer-events:none, drawn by js/gfx/fx.js
      cannon recoil + muzzle flash (sprite sheets exported from the Spine rig), shell arc, splash ring, wake
```

- CLEAN mode: neither canvas exists in the DOM (created on toggle-on, removed on toggle-off), no rAF running, cells
  have no background-image. The game code branches on it ONLY at the three call sites in §4. Same `round.js`, same
  `motion.js`, same chrome.
- Both canvases draw from ONE rAF loop in `js/gfx/loop.js` that is separate from `motion.js` (which owns the money
  tweens); it pauses when `document.hidden` and when `prefers-reduced-motion: reduce` (then only the state-change
  frames draw: fire, splash, lantern, no ambient life).
- Toggle UI: a pill in the money-strip icon row next to the mute button (`🎨` / `▦`), 44 px target, aria-pressed.
  Persisted through `store.set('gfx', …)`.

---

## 4. The three call sites in `js/game.js` (the whole wiring surface)

```js
import * as G from './gfx/index.js';   // { init, setEnabled, onPick, onBall, onSettle, tier, resize }
```
1. **Pick / unpick** (cell click handler and `render()`): after `round.togglePick(i)`, the cell's tier class is set
   from the current wager: `cell.classList.toggle('t1'|'t2'|'t3')`. This is CSS-only; no call into gfx is needed
   except `G.onPick(i, picked)` for the mooring ripple (optional, ambient budget).
2. **Ball lands** (inside the drawn loop, right after `await dropBall(...)`):
   `if (G.enabled) G.onBall(cellIndex, isHit)` → hit: nearest cannon fires (§6.1) and the boat lantern lights
   (`.cell.hit` already carries the lit sheet); non-pick: wake ripple only (§6.4). This is a FACT signal ("a ball hit
   your boat"), so it also fires on a sub-stake round (anti-LDW allows it; the ROUND is still a loss and nothing else
   lights).
3. **Settle** (after `round.settle()` and the money count): `G.onSettle({ won, multBps })` → nothing new is added for a
   win; the cannons ARE the ceremony; the existing 10x+ `shake` stays the only value-gated motion. `won === false` →
   no call at all.
Plus: `G.setEnabled(store.get('gfx','full') === 'full')` at boot, `G.tier(wagerMicro)` on every wager change (§5),
`G.resize()` on `resize`/`orientationchange`, `G.rank(R.computeRank(points))` at boot and after every settle.

Anything else in `game.js` stays byte-identical. A verotty diff on `js/round.js`, `js/math.js`, `framework/fair.js`
must be EMPTY.

---

## 5. Rules that bind the art to the game (RG-C5 and anti-LDW, restated for this pack)

| rule | value | why |
|---|---|---|
| boat tier by bet band | t1 = wager ≤ 1.00 (ladder 0.10-1.00) · t2 = 2.00-10.00 · t3 = 25.00-100.00 | Tim's ask; only the SPRITE changes, never hit/fire/timing (rg-c5 audits it) |
| cannon count by rank | rank 0-2 → 1 cannon · 3-5 → 2 · 6-8 → 3 · 9-11 → 4 (desktop corners TL,TR,BL,BR in that order; phone deck shows 1 then 2, the count above 2 shows as extra crew/flags on the deck, never a third sprite) | rank is the sanctioned lifetime channel; NEVER key to autoplay/session rounds |
| which cannon fires | the manned cannon nearest (euclidean, in CSS px) to the hit cell's centre; ties → lowest index | deterministic, cheap |
| every timing | module const in `js/gfx/consts.js` | RG-C5: a 100x round fires the same shots as a 0.98x round |
| value-gated motion | only the existing `SHAKE_MIN_BPS` stage shake | unchanged |
| loss (payout < wager) | hits still fire (fact), no plate, no sting, no lantern flourish beyond the hit's own lantern, ambient life unchanged | anti-LDW; the class migrates, watch every new surface |
| ambient life | clock-driven, period consts, never reacts to money, outcome, rank, bet or streak; identical in a losing and a winning session | RG-C5; it is scenery, not reward |
| reduced motion | ambient life OFF; fire/splash/lantern collapse to their end frame | `prefers-reduced-motion` |
| phone | native 9:16 plate, bottom gun deck fires UP into the board; the board rect is 5.7-71.4 % of height | the corner cannon died at alpha 0.019 on a crop last round |

---

## 6. Motion spec (keyframes; the rigs reproduce these, gateotty measures them)

Notation: frame @ 60 fps · value · ease. Every number is a const in `js/gfx/consts.js` and in the Spine rig.

### 6.1 Cannon fire (per hit, Spine rig `art/spine/cannon/`, exported as a 24-frame sheet at 2×)
| beat | frames | value | ease |
|---|---|---|---|
| kick | 0→2 | barrel translate along its axis -13 px (plate px at 1×), carriage sink 4 % | stepped (keyed half a frame early) |
| muzzle flash | 0→3 | additive sprite at the muzzle, scale 1.0→1.35→0, peak L 190 | linear |
| smoke puff | 2→22 | procedural sprite drifts 18 px up-out, alpha .8→0 | outCubic |
| spring return | 2→24 | barrel back to 0 with two decaying overshoots (+3.5 px @ f8, -1.2 px @ f15, 0 @ f24) | outBack-like, keyed |
| shell | 0→14 (240 ms) | Canvas2D arc from muzzle to the cell centre, apex 40 px above the chord, trail 6 px | outExpo |
| splash ring | 14→38 | at the cell, 4-frame ring sheet scaled 0.4→1.6, alpha 1→0, sail-cream | outCubic |
| lantern | 14 | `.cell.hit` swaps idle→lit sheet (CSS), volt ≤ 148 brightest channel | instant |
Idle: barrel ±1.5° breathing, period 3.4 s, phase offset per corner (0, .25, .5, .75) so no two move in sync.

### 6.2 Dolphin breach (ambient, Spine `art/spine/dolphin/`, outer lagoon only, never inside the band)
| beat | frames | value |
|---|---|---|
| rise | 0→18 | pose A (rising), translate along a 96 px arc, scale .9→1.0, rotation -35°→0° |
| apex | 18→26 | pose B, hang, rotation 0→+25° |
| re-entry | 26→40 | pose C, rotation +25→+70°, scale 1.0→.85, alpha 1→0 over the last 4 frames |
| splash | 38→60 | procedural ring + 3 droplets, sail cream |
Period: one breach every 14 s ± a fixed 3-entry offset table (never random per frame; seeded once per page load
from the clock, not from the RNG). Position: one of 3 fixed spots in the outer lagoon per viewport.

### 6.3 Kraken tentacle (ambient, Spine chain `art/spine/tentacle/`, far edge, tip never nearer than 1 cell to the board)
6-8 bones from base to tip; base rotation oscillates ±4° period 5.2 s, each child adds +6° lag and ×1.15 amplitude
(a whip that reads at the tip), sucker side toward camera; every 41 s one "curl": tip rotates an extra 40° over
60 frames and back (outCubic in, inOut out). No splash, no reaction to anything.

### 6.4 The rest of the breathing set (all `sea` canvas, all consts)
- Wake on a non-pick landing: 2-frame ring, 320 ms, mist grey, alpha .5, inside the band ALLOWED because it is the
  game's own signal (the only ambient-looking thing permitted there).
- Palms: 2-3 fronds as Spine or a 3-frame sway sheet, period 4.8 s; flags: 4-frame flutter sheet, period 1.1 s;
  gulls: one 6-frame flap sheet crossing the sky every 23 s; surf line: alpha pulse period 3.2 s on the near shore.
- Backdrop drift: NONE on this pack (the top-down camera makes a translate read as the raft moving). Instead a
  very slow water shimmer: a 2-frame caustic overlay at 8 % alpha, 1.6 s crossfade, outer frame only.

### 6.5 Perf budget (gate, both modes, `_perf.mjs` to be written by codotty)
4× CPU throttle, 412×915 (Pixel 7) AND 1440×900, 20 s of autoplay-like clicking with `?forceDraw`: P95 frame
≤ 16.7 ms in FULL and in CLEAN; CLEAN must show ZERO canvas elements in the DOM and zero rAF callbacks from `gfx/`.
Sprite sheets are decoded once (`createImageBitmap`) and never re-decoded; no per-frame allocation in the loop;
ambient layer redraws only dirty rects (or at most the outer frame at 30 Hz, the fx canvas at 60 Hz).

---

## 7. Asset inventory (what `art/r3/` must contain, with the gate that accepts each)

| class | file(s) | gate (layer · window · denominator) |
|---|---|---|
| backdrop desktop (REGENERATE, gate amended 2026-09-18 late) | `r3/backdrop/desktop.png` 16:9 ≥ 2752×1536: turquoise lagoon; a TIMBER RAFT DECK painted IN the plate exactly on the board rect dilated by about half a cell (the board floats on it, like d14); no cells, no boats, no chrome; 4 cannons painted in INSIDE the column the cabinet leaves visible (x 380-1060 of 1440), two on bastions above the board, two below | band = the raft rect: mean L 80-115, max ≤ 160, std ≤ 28, no specular > 160, no flame; plank frequency low (no strand noise at 58 px); outer frame mean L 100-150; cell face vs adjacent timber ≥ 3.0:1 on ≥ 95 % of the gutter-ring pixels within 8 view px of a cell edge (WCAG 1.4.11 non-text; the old 4.5:1 line was arithmetically impossible against band mean ≤ 115 and is VOID, artotty ruling 2026-09-19); number glyph vs its own face ≥ 4.5:1; the cell carries a 1-px light bevel or 2-px contact shadow (codotty, CSS) |
| backdrop phone (REGENERATE, same amendment) | `r3/backdrop/phone.png` 9:16 native ≥ 1536×2752: the raft deck on the phone board rect (5.7-71.4 % of height, 92.6 % wide), turquoise water in the margins and above, bottom gun deck in the bottom 28.6 % with 2 cannons | raft-band gate as desktop; cannons 100 % inside the bottom 28.6 %; never a flat field (std of the whole plate ≥ 20) |
| raft deck | NOW PART OF THE BACKDROP PLATE (above). The separate punched deck in `r3/deck/` stays as a fallback for the gutters only if the board panel is made translucent | registration error ≤ 1 px vs the live rect (`r3/geom.py` detects the real cells; the quoted phone pitch was wrong, 181 px measured) |
| boats | `r3/boats/t{1,2,3}_{idle,lit}.png` on alpha, one camera (d14's), one sun (top-right), one scale | spill ≤ 0.5 %; lit brightest channel ≤ 148 & S ≥ 0.45; mast count readable at 58×51 (autisk eye + a 3-observer count); cast shadow as a separate soft layer |
| cannons at rest | `r3/gun/corner_{tl,tr,bl,br}_base.png` (inpainted hole) + `_gun.png` (cut barrel+carriage); phone `deck_gun_{1,2}.png` | cut IoU vs its own base ≥ 0.98 (it is cut, not generated); recoil headroom ≥ 8 plate px over the base patch |
| dolphin | `r3/life/dolphin_{rise,apex,entry}.png` on alpha | spill ≤ 0.5 %; register = d14 (edge density within ±25 % of the boats) |
| tentacle | `r3/life/tentacle_strip.png` straight segmented plate, ≥ 6 visible segments | as above; plus a `segments.json` with the bone pivots |
| palms / flags / gulls | `r3/life/palm_{a,b,c}.png`, `flag_{1..4}.png`, `gull_{1..6}.png` (may be procedural or generated) | spill ≤ 0.5 % |
| FX atlas | `r3/fx/atlas.png` + `atlas.json`: muzzle 3, shell 1, splash 4, wake 2, droplets 3, caustic 2 | procedural only (a diffusion model cannot make an alpha shoulder); palette §3 hexes only |
| montage + logs | `r3/qa_montage.png`, `r3/manifest.json`, `r3/PACK-LOG.md`, `r3/REVIEW-plateotty.md` | every generation logged with prompt, model, cost, numbers, accept/reject |

Style-lock (verbatim on every generation, amended from bible §8 for §0):
"stylised 3D game render, chunky proportions, soft global illumination, one sun from the top right, midday, tropical
pirate harbour, turquoise lagoon, sun-bleached timber, bronze fittings, sail cream canvas, no text, no watermark,
no outlines, no photoreal, no low-poly facets" + for keyed classes "isolated on #00B140 green screen, centred, full
object in frame, cast shadow on the ground plane" · NEGATIVE: "painterly brushwork, flat facets, photoreal, lens
flare, bloom, confetti, particles, cartoon outline, text, logo, brand, blurry, night, sunset".

---

## 8. Roster and gates for the session (who does what, what "done" means)

| step | agent (id) | produces | accepted by |
|---|---|---|---|
| plates | plateotty (astra) | `art/r3/` per §7 | artotty (opus): casino-AAA + the §7 numbers re-taken; viewed montage; band gate on the REAL rects |
| rigs | rigotty (astra) | `art/spine/cannon`, `dolphin`, `tentacle` + 60-frame renders + sheets + BUILD-LOG | gateotty (opus): re-measures §6 with its own instrument; second-opinion (fable) on the diff; FREEZE only when both agree |
| motion flow | animotty (opus) | verdict vs §6 tables (onset, ease, hit-stop, overshoot count, period) | orchestrator |
| wiring | codotty (sol) | `js/gfx/{index,loop,sea,fx,consts}.js`, `index.html` pill, `arcade.css` tier classes, `_perf.mjs` | verotty (opus) 4-axis: diff of `game.js` limited to §4; money files diff EMPTY; gates OK; `_shot.mjs` overflow 0; perf §6.5 |
| re-gate | mobile-touch, jesse ("do I get that the corners shoot when a ball hits MY boat?" and "what is the pill?"), swoobz-rg-c5-qa (bet-tier ships, rank cannons, ambient life is not reward), swoobz-cohesion-gate, autisk pixel pass | verdicts | orchestrator; then a verotty snapshot of record (md5 of every file) |

Stop rules: a verifier that finds the tree moving refuses (freeze before dispatch); a class that fails its gate twice
after a patched clause goes back to Tim with the two montages; an agent out of quota STOPS (no substitution).

---

## 9. Ordered run-book for the next session

1. Startup check (§0). Read `art/r3/` if it exists (§2 last bullet). Jev-route step 2.
2. plateotty: generate/complete `art/r3/` per §7 (skip passed classes). Budget: what is left of the $8; ask Tim once
   if more than $4 extra is needed.
3. artotty judges `art/r3/` (read-only). REVISE → back to plateotty for the failing class only, max 2 rounds.
4. rigotty builds the three rigs from §6 on the accepted plates; gateotty verifies; second-opinion on the diff;
   freeze each rig with a residual list. animotty motion-flow on the frozen renders.
5. codotty wires §3 + §4 + the toggle + `_perf.mjs`. Not before step 4 is frozen (LAW 0).
6. verotty on the build; then mobile-touch, jesse, rg-c5, cohesion gate, autisk. Fix loops go to codotty only.
7. Publish a preview artifact (desktop + phone captures, FULL and CLEAN, a 6 s capture of one hit with the cannon
   and one dolphin breach) and put its id in HANDOFF; verotty snapshot of record; HANDOFF close block; memory.

Deliverable of the session = the game playable in both modes with the pack wired, all gates green, or an honest
list of what is not.

---

## 10. Open decisions for Tim (ask at the start, in this order; defaults in brackets)

0. The board substance: raft deck under the cells (the d14 look, recommended) vs the bible's dark channel (what r3 shipped and what Fable rejected on sight). Tim looks at `art/r3/qa_montage.png`, bottom row, before deciding.
1. Phone bottom deck vs a single corner cannon [bottom deck, per bible].
2. Should a sub-stake return (e.g. 0.98x) still fire the cannons on its hits [yes: it is a fact, the round stays a
   loss with no plate; rg-c5 and jesse both accepted this framing in round 2].
3. Ambient life density: the full set (dolphin, tentacle, palms, flags, gulls, surf, caustics) or dolphin + tentacle +
   palms only [full set, but the perf gate decides what stays].
4. A harbour-master chalkboard as the meter in place of the parked radar [park it; not in this session].
5. Budget ceiling for the whole session [≈ $8 plates remaining + $4 retakes; rigs and wiring are $0].

---

## 11. Budget

fal nano-banana-pro 2K ≈ $0.15 per generation (4K more). Spent so far on this direction: 15 generations ≈ $2.25
(directions + blends) + the round-3 plateotty run (cap $8, see `art/r3/PACK-LOG.md` for the actual). Rigs (Spine via
MCP), FX (procedural), wiring: $0.
