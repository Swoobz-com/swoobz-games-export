# PLAN — REBUILD SWOOBAH MAN AS THE DESERT RUIN

**Status: PLAN ONLY. Nothing is built. Waiting on Tim's GO.**
**Date:** 2026-08-12 · **Target:** `output/ruin/pov-A.png` (generated, 16cr) and Tim's `characterpacman/map.jpg`
**Instruction:** *"leave everything we build right now 2d top view outside"* — this plan does not retrofit the
current flat teal board. It replaces the board layer.

---

## 0. WHAT WE ARE COPYING — measured, not described

From `output/ruin/POV-MEASURE.jpg` (four crops of the 5504×3072 reference):

| property | measured | consequence for the build |
|---|---|---|
| wall height | **4–5 stacked block courses + a capstone** | on screen ≈ **1.2–1.5 × one tile width** |
| wall thickness | **1 block deep**, capstone slightly proud | the top face is a visible band, not a hairline |
| what a wall shows | **full lit TOP + full shadowed FRONT FACE** | the renderer must draw two surfaces per wall tile |
| corridor width | **≈ 4–6 coin diameters** | a coin is ~0.20 of the corridor width |
| open courts | **3–5 tiles wide** (the oasis court is the widest) | the current 1-tile lattice cannot express this |
| sun | **one low raking sun, upper left**, long soft shadows | one fixed light direction, no second source |
| ground | bright sand, wind ripples, worn paths, rubble, tufts | figure/ground: **sand is the walkable space** |

### The camera — and the one honest correction to my earlier advice

The reference has **both pitch and yaw** (tilted down *and* rotated ~45°), which is why the walls run
diagonally. I previously told you a tilt costs the controls. That is true of **yaw** and NOT of **pitch**,
and I conflated them. Pitch alone gives:

- walls showing a real top *and* a real front face — the entire 3D read
- horizontal corridors staying horizontal
- vertical corridors compressed but still running up–down
- **← still left, ↑ still up.** Controls survive.

**Proposal: pitch, no yaw.** Ground-plane vertical squash **0.68**, wall height **1.35 × tile**.
That is ~90% of the reference's dimensionality with none of the control cost. If you want the full 45°
rotation as well, it is buildable — it costs the d-pad mapping and it hides corridors behind walls, and I
would want that as an explicit separate decision, not smuggled in here.

---

## 1. THE GAME SIDE — the maze has to change, and this is what that touches

This is the part that is not art, and it is the reason this is a plan rather than a task.

**Today:** 28×31, one-tile walls, one-tile corridors, 868 tiles, 244 dots, two tunnel rows,
gate at row 1 col 13, spawn row 25.

**The ruin needs:** walls 2 tiles thick, corridors 2–3 tiles wide, one 5×4 oasis court. On a similar
footprint that is roughly **90–130 dots**, not 244.

### What a new dot count moves — and what it provably does not

| | effect |
|---|---|
| **RTP** | **UNCHANGED, exactly 96.000000%.** `P_n = M[0]/M[n]` makes `P_n · M[n] = 9600` an integer identity at every rung. Fewer dots does not touch it. |
| **max multiplier reachable** | unchanged — the ladder is 856 rungs (STEADY); the board never was the cap |
| **the walk-to-the-gate cost** | **MOVES.** It is 33 dots today = 1.39× on STEADY. A wider maze shortens it. Re-derive and re-pick the target with Tim. |
| **run-length distribution** | **MOVES.** Same RTP, different feel. Needs re-measuring, not re-deriving. |
| **hunter AI** | `targetFor()` patrol corners and `offsetAhead()` still work, but the **patrol targets are tile literals** (`maze.js`) and must be re-placed |
| **`maze.js` self-validation** | throws at load on connectivity / dead-end / spawn drift. A new topology **must pass it** — that gate is a feature here |
| **tunnels** | two wrap rows must exist in the new plan, or `TUNNEL_ROWS` and the speed table lose meaning |
| **the cornering fix (`932a0df`)** | topology-independent. Survives. |

**Nothing in this plan touches `js/math.js`.** The money engine is not involved.

---

## 2. BUILD ORDER — each step gated before the next

**R1 · Layout.** Draw 2–3 candidate ruin topologies on paper/Canvas: 2-tile walls, 2–3-tile corridors,
one oasis court, two tunnel rows, gate at top, spawn bottom. **No code.** Tim picks one.
*Gate: Tim's pick.*

**R2 · Topology into `maze.js`.** Encode the chosen layout, keep the self-validator, re-place the five
patrol targets, re-derive the dot count and the shortest gate route.
*Gate: `node validate.mjs` ALL GREEN (it already asserts connectivity, dead ends, spawns, no-4-hunters,
tunnel count), and a fresh measurement of the gate-rush cost + median run.*

**R3 · The money re-check.** Not a change — a re-measurement. `node rtp.mjs 2000000` must still print
exactly 96.000000% at every rung, and the new gate-rush multiplier and median-run numbers get recorded
in HANDOFF so the next session inherits them.
*Gate: RTP exact, 11/11 strategies. (NB the known pre-existing flaky-alarm issue is still open — see §6.)*

**R4 · The renderer.** New draw path: pitched ground plane (squash 0.68), per-wall top + front face,
rows painted back-to-front, one raking sun, long soft cast shadows.
Sliced material from `output/ruin/topdown-A.png` and `pov-A.png` — wall top, glyph panel, wall face,
sand, scarab coin. **Presentation only; engine byte-identical.**
*Gate: engine `git diff --stat` empty; `validate.mjs` render-path checks extended to the new draw
functions and **mutation-tested** (blank the wall face, flatten the shadow, kill the top band — each must
go red). The existing gate is blind to any draw code it was not written for; that lesson is already in
HANDOFF #11.*

**R5 · The cast, re-tuned.** Cast D (the plush animals) exists and is measured, but it was tuned against a
**mid-teal wall**. On light sandstone the white panda and the volt rabbit lose their edge and the dark
ones gain. This is a value pass over six sprites, not a redraw — and it must happen in the same round as
R4, never after.
*Gate: `_qa-cast-metric` / `_qa-cast-value` re-run against the NEW board colours; player-vs-hunter
separation must not regress from 0.104.*

**R6 · Real-render QA.** Device-truth captures at 1440×900 / 412×915 / 393×852 with rAF proven alive, a
real driven round, the death sequence, and the money legible at 14px.
*Gate: independent adversarial pass; nothing accepted on a maker's self-report.*

---

## 3. THE ART PIPELINE

**Already generated and on disk — reusable, no re-spend:**
`output/ruin/topdown-A.png`, `topdown-B.png` (4K, flat-lay material + the scarab coin),
`pov-A.png`, `pov-B.png` (4K 16:9, the full ruin at the target camera). **16 credits spent of 1014.68.**

**Procedural, zero credits:** the maze geometry, wall placement, the pitch projection, shadow casting,
coin placement, the GATE. *Geometry stays procedural — HANDOFF #4, learned the expensive way: fed the
real board back in with an explicit "preserve the maze wall for wall" and it returned a beautiful,
invented, unplayable layout.*

**Likely still to generate (estimate 8–24 credits):** a tileable sand-with-ripples plate, a wall-face
plate at the pitched angle, an oasis set piece, and the cabinet-resolution plush art for the attract /
select / settle screens (where the photoreal plush works and the orange beanie is free, because there
are no gold coins beside it).

---

## 4. WHAT MUST NOT BREAK — the laws, with their numbers

These are not preferences. Each one has a measurement behind it and each has already cost a round.

1. **MONEY MUST READ.** Gold on the corridor floor ≥ 3:1, target ~9:1. On the reference's bright sand
   flat gold measures **1.10:1** — invisible. *Resolution: the generated scarab already solves this — it
   is a bright gold ring around a dark centre, so it carries its own contrast and does not need a dark
   floor. That is what lets the corridors stay sand-coloured.*
2. **THE GATE MUST WIN AGAINST ITS OWN MAZE.** Volt (L 0.695) ≥ 2.0× the lit wall value. The reference's
   sunlit wall tops sit at L 0.507 → only 1.37×. **Wall tops must stay at or below L ≈ 0.34.** This is
   PROTECT #2 and it is documented as fragile.
3. **STRUCTURE:** wall face vs floor ≥ 3:1.
4. **FIGURE/GROUND:** the sand is the walkable space. My first composite darkened the floor to save the
   gold and inverted the board — corridors read as trenches. Do not repeat it.
5. **NO IDLE LOOP.** The settled board is byte-identical frame to frame. Now gated.
6. **Volt is the player and the GATE only.** The oasis pool is turquoise and sits near volt — it must be
   pushed off-hue or it competes for the one colour that means "you" and "the exit".
7. **RG-C5:** presentation must not vary with stake or streak.

---

## 5. RISKS, NAMED

- **The maze redesign is the real work.** The art is mostly solved; the layout is not. If the new
  topology is wrong the game feels wrong, and that is much harder to see than a wrong colour.
- **Pitch without yaw may not satisfy you.** It gets the dimensionality, not the exact camera of the
  photo. If after R4 you still want the 45° rotation, that is a second, larger decision.
- **Mobile.** Wall height eats vertical space. At 412px the board is already the tight case; a 1.35×
  wall height needs re-measuring against the viewport, not assumed.
- **The gate is blind to new draw code by default.** Every new render function needs its own assertion,
  mutation-tested. Proven necessary this session: eight mutations that destroyed protected properties
  all left the gate ALL GREEN.

---

## 6. STILL OPEN, CARRIED IN

- **`js/math.js` is modified and uncommitted** — the STEADY default (gate rush 1.39×, median 66 dots).
  Approved, working, `validate.mjs` 57/57. Held because `rtp.mjs` reports one red.
- **That red is a pre-existing flaky alarm**, not a math fault: eleven strategies each judged against its
  own 95% CI fails at least once ~43% of the time by construction. It fires on **5 of 14 seeds under the
  OLD STANDARD default** too. The fix (family-wise correction, z 2.84) is tested: passes 11/11 on both
  profiles at full 2M and still catches an injected +1% bias on 10 of 11. **Needs Tim's call.**
- **Cast D is unwired**, and wiring it needs two gate constants re-derived: `seize - rest >= 130` encodes
  a solid-block player and no eared animal can reach it (the rabbit lights 84 of 144); and the
  "only the mouth rotates" trick assumes 4-fold symmetry, which a rabbit does not have.

---

## 7. THE DECISIONS I NEED FROM TIM BEFORE R1

1. **Pitch-only (controls safe) or full pitch+yaw (the exact photo camera, costs the d-pad mapping)?**
2. **How close to the photo does the LAYOUT go** — a ruin that still reads as a Pac-Man maze, or a proper
   sparse ruin with courts, accepting that it stops looking like Pac-Man?
3. **The gate-rush target.** It is 1.39× today on 33 dots. A wider maze shortens the route; what should
   the walk to the gate be worth in the new board?
4. **The oasis** — real set piece in a court, or dropped? It collides with volt and it costs tiles.
5. **The `rtp.mjs` alarm** — fix, revert STEADY, or ship with the red documented.
