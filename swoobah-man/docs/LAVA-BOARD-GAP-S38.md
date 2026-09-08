# Gap analysis — Tim's "Lava Board — Characters, Look & Animatie" brief vs the Swoobah Man build (2026-09-08, read-only opus, orchestrator-persisted)

Brief verbatim: `docs/LAVA-BOARD-CHARACTERS-BRIEF.md`. Build read at `js/xlplay.js`, `js/boardxl.js`, `js/xlmobile.js`, `boardxl.html`, `tools/blender-cast.py`;
docs `ALIVENESS-MARIO-PARTY.md`, `MOTION-QC-S35.md`, `STYLE-FORMULA.md`, `REF-MOTION-AND-ART.md`.

## Verdict in one line
§1 (four chibi egg PLAYERS with accessories) and §3.3–§3.5 (hop per field, dice, reactions to other players, "gestolen", "winst") describe a
NEW multiplayer dice board game on the same lava plate — not this cast. §2, §3.1, §3.2, §3.6 and §4 are a re-standard that mostly applies to
what we have and is largely already built. §3.3 (0.45 s hop per field, 15/12/20 % squash) is the bouncy gait Tim himself rejected in S36
("te derpy, te veel bounce" → the GLIDE, 3.2 px, ALIVE_SQUASH 0.06; squash 0.12 is RED on the camera gate, `js/xlplay.js:417-419`).
Nothing off §1/§3.3–3.5 is buildable until Tim answers new-game vs re-standard.

## §1 Prompts
| item | build | status |
|---|---|---|
| four chibi egg players green/purple/red/white | cast DECIDED S31: thief + warden + 4 ghosts (green-teal/violet/magenta/bone) — same four colours, but as ENEMIES | CONFLICTS |
| egg body, stubby legs, no arms, accessory | thief = cloaked hovering ball, visor, no feet; no accessory bone on any rig | CONFLICTS |
| thin dark outline | banned by `docs/STYLE-FORMULA.md` §2 ("never an ink outline") | CONFLICTS |
| negative prompt (no flat/cold light, no floating) | the standing S37 law: one sun from the magma, bounce, one shadow rule | DONE |

## §2 Integration checklist
| item | build | status |
|---|---|---|
| warm bounce from below ±30 % | `LAVA_BOUNCE_RGB #ff6a2a`, `LAVA_BOUNCE_ALPHA 0.45`, `PLAYER_LAVA_BOUNCE_MUL 0.40` (`js/xlplay.js:1226-1272`) | DONE |
| rim toward nearest lava | distance-driven bands `[1.0,0.45,0.0]`, reach 2.2 cells; shader rim in Blender | DONE |
| contact shadow darker than ground | one shadow rule, S38 derived per facing (`shadowDrop()` :1192) | DONE |
| silhouette: outline or contrast | gate 1a 2.25:1; outline refused by the style law | PARTIAL |
| scale ≈ 1.2× path width | player radius 0.91 squares, Tim-gated in S30b | DONE-ish |
| local emissive eyes/accessory | glossy eye shader; warden visor loom by distance; no accessory | PARTIAL |
| heat shimmer / embers in front of the cast | NOTHING in the XL build (no particle or distortion layer anywhere) | MISSING |

## §3.1 Idle
| item | build | status |
|---|---|---|
| breath 2–3 % Y, period 2.4 s | `ALIVE_BREATH 0.03` at `ALIVE_BREATH_HZ 0.9` (1.11 s); warden 0.55 Hz | amplitude DONE, period CONFLICTS (2.2× faster) |
| counter-scale X/Z | E1/E3 scale beats | DONE |
| weight shift, hip tilt | no feet, no hip (rig has one root sinusoid) | MISSING |
| head micro-rotation ±4°/±2° noise | only a whole-body walk lean 5° | MISSING |
| blink 3–5 s, per-character offset | NO character blink exists (only the CASHOUT sign blinks) | MISSING |
| accessory 1-frame lag | cloak hem baked, "does not react to movement" (ALIVENESS §1 row 5) | PARTIAL |
| heat reaction near lava (accessory lifts, eyes narrow) | proximity computed per square but drives COLOUR only | MISSING (hookable) |

## §3.2 Idle variations
| item | build | status |
|---|---|---|
| timer 8–15 s | `IDLE_BREAK_EVERY_MS 4800`; ghost taunt off a (ghost, step) hash ~23 squares; spook on near-miss, 5.2 s cooldown | DONE (cadence differs) |
| kijk om (toward a neighbour player / lava) | thief `idle_break` IS a look-left/right hop; no neighbour player exists | PARTIAL |
| stamp | no feet | MISSING |
| stretch + overshoot | `ALIVE_STOP_MS 240` overshoot on stop, not as idle | PARTIAL |
| schrik at a lava bubble | ghost `spook` is exactly this shape, but no lava bubbles exist | PARTIAL |

## §3.3 Hop per field — CONFLICTS with S36 (the glide) on every row; the airborne phase also moves WHEN the player arrives on a square, which
is a money-gate surface, not presentation; "each hop higher than the last" is an RG-C5 escalation hazard. Nearest existing numbers:
`ALIVE_START_MS 140` at 6 % squash, `GHOST_JUNCTION_SQUASH 0.12` / `STRETCH 0.08`, `ALIVE_HIT_SQUASH 0.20` (the tik, not a landing),
`PLAYER_SHADOW_RISE_SHRINK 0.35`. Dust puff = particle, banned.

## §3.4 Dice — no die exists. `celebrate` (R3) has the jump + follow-through; ghost `taunt` has the 360° spin + squash land. Value-scaled
celebration (high vs low number) and juice on a loss state are RG-C5 hard vetoes. Camera shake = reduced-motion hazard.

## §3.5 Reactions to other players — no co-present players. "Gestolen/geraakt" is fully built as the tik (recoil 420 ms, 20 % squash,
white-hot flash, ghost `strike` dive-slam, shockwave ring). "Winst" = single `celebrate` at cashout; "repeterende hop" conflicts with the
one-celebration rule. Stars = particles, banned.

## §3.6 Map-ambient
| item | build | status |
|---|---|---|
| four characters on different idle phases | `GHOST_PHASE_OFFSET_FRAMES 3` per ghost (:1333, :3973); thief/warden not deliberately spaced | DONE (ghosts) / PARTIAL (cast) |
| one variation per 10–20 s, never two at once | taunt hash is staggered; no mutual-exclusion lock | PARTIAL |
| rim flicker 1–2 Hz on lava-adjacent characters | bounce is STATIC per square (:1215) — the time term is missing | MISSING (cheapest real gap) |
| look at a lava bubble | no bubbles | MISSING |

## §4 Map ambience
| item | build | status |
|---|---|---|
| lava scroll + bloom 4–6 s + bubbles | `drawLavaBreath()` `js/boardxl.js:569`, period 4200 ms, alpha 0.03→0.11, all cells in phase; no scroll (painted plate), no bubbles | PARTIAL |
| embers | nothing | MISSING — particle ban, Tim decision |
| heat haze | nothing; per-frame screen-space read-back on a 1568 px canvas vs the 7.9 ms budget | MISSING — Tim decision |
| lantern flicker ±10 % own seed | nothing; lanterns are painted into the plate (positions must be stencilled like lava/ghost house in `tools/map-grade.py`) | MISSING — cheapest |
| smoke/ash veils | painted plume only, static | MISSING |
| falling pebble 1× per 15–30 s | nothing; survives the ban only as ONE sprite on a deterministic clock path, not a spawner | MISSING |
| sound | the XL build has NO audio subsystem at all (zero hits for AudioContext/Audio/.mp3/.ogg/sfx) | MISSING — a project, RG-C5 from line one |
| camera 0.5 % zoom sine 15 s + hand-shake | `CAM {on,zoom,fx,fy}` `js/boardxl.js:203`, `camera()` :228 — one multiplier away; reduced-motion hook at `js/xlmobile.js:81`; `window.pinDrift` must park it for the gates. Skip the shake. | MISSING |

## §5 Cheatsheet: breath period ~half of asked; blink missing; hop CONFLICTS; landing bounce ≈ (240 ms/6 % vs 150 ms/5 %); dice n/a;
schrik = ghost spook 24 f; accessory n/a.

## (B) What lands under EITHER answer — all must be a pure function of the clock (13k byte-identity gate), copy `drawLavaBreath()`
1. Lantern flicker as ONE named layer with fixed per-lantern phase constants (stencil positions first).
2. Deliberate idle phase offsets for thief + warden (one constant each).
3. Blink (0.12 s every 3–5 s, per-character constant offset): one sheet row per character or an engine lid ellipse.
4. Rim/bounce flicker 1–2 Hz phase-locked to `LAVA_BREATH_PERIOD_MS` — one line on `LAVA_BOUNCE_ALPHA`; re-run 7a/1c (thief is at 84 % of the ember).
5. Camera idle drift (0.5 %, 15 s) under `prefers-reduced-motion` + `pinDrift`. No hand-shake.
6. Pebble only as a single deterministic sprite.
7. Embers / heat haze / sound: DECISIONS for Tim (particle ban, "AI slop for igaming" on record, fps budget, no audio subsystem).

## (C) Already shipped that the brief re-asks
bounce + rim (S37), one shadow rule (S37/S38), environment light not studio light (S37), breath with squash (E1/E3), anticipation→overshoot→settle
(E1/E6), idle variations on a timer with staggered phases (R7), tik = "geraakt" (D1/D2), celebrate = "winst" (R3), spook = "schrik", spotlight
ring (E5), lava pulse 4.2 s, warden loom (R5). Look: `output/cohesion-s38/cast-vs-plate-detail-4x.png`, `output/motion-qc/glide-*.gif`,
`docs/ALIVENESS-MARIO-PARTY.md`.
