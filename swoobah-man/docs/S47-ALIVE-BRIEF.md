# S47 — "HET MOET ECHT LEVEND WORDEN" (Tim, 2026-09-14, verbatim)

> kan je zorgen dat alle motions net zo smooth zijn als mario party kwa rigging motion etc en dat de art er
> ook bij past kwa kleuren contrast ik wil ook dat je de mat levendig maakt met lava vonken etc maar geen
> motion sickness het moet echt levend worden

Three tracks, ONE order. Nothing in this brief starts before S45 round 8 is PASS on both verification passes and
committed (Tim's own S45 rule: a bake before the perf gate is green is thrown-away work). Every track keeps
the standing laws below. Pointers are to the state on 2026-09-14; verify before relying.

## 0 · Standing laws that every track must keep (with the gate that pins each)

| Law | Where it is stated | Gate |
|---|---|---|
| s38 cast byte-pinned: cam0 md5 `3162599807729f39773c3412faac84f4` on a pinned clock | HANDOFF 🟥 S45 | `tools/s41/_probe-s41.mjs dump s38` |
| Presentation is stake/outcome invariant (RG-C5): no ambient or celebration layer scales with wager, balance, multiplier or outcome | docs/REF-MOTION-AND-ART.md:349-355 | `_qa-rgc5.mjs` |
| Particle/fps budget law: no particle system; embers and heat haze were REJECTED as a separate layer; fixed authored rays allowed, independent twinkle dots not | HANDOFF S38c (~789-802); docs/LAVA-BOARD-GAP-S38.md:57-82; docs/REF-MOTION-AND-ART.md:274-347 | play gate + `tools/s45/_probe-calls.mjs` |
| Camera: ±0.5 % zoom over 15 s only; no translation, rotation, shake; cover clamp; reduced-motion = static mean | js/boardxl.js:208-290 | `_qa-followcam.mjs`, `_probe-lightlayer.mjs` |
| Reduced motion renders the mean/static state of every clock layer (lanterns, rim flicker, blink, drift, mobile cam) | js/boardxl.js:240-255, :1056-1108; js/xlplay.js:2388-2408, :5523 | `_qa-lanterns.mjs`, `_qa-blink.mjs`, `_qa-lavabounce.mjs` |
| Lava bounce = proximity over 2.2 cells, bands [1.0, 0.45, 0.0], base alpha 0.45, ±15 % rim flicker at 700 ms | docs/LAVA-BOARD-GAP-S38.md:21-30; js/xlplay.js:2355-2430, :4471-4505 | `_qa-lavabounce.mjs` (LB3/LB4 were RED after S37h; restate them, do not delete) |
| Ghost separation dE00 ≥ 20 at 12 px and 40 px; thief brightest + most saturated figure; no pure-white sprite; three DOM accent families (volt / gold / blood), volt never touches gold | docs/PALETTE.md:43-160, :269-288 | `_qa-player-art.mjs` (13/13), cohesion gate |
| Breath phases: worst-case peak separation ≥ 47 ms across the six actors | js/xlplay.js:440-478, :6245-6260 | `_qa-breath-phase.mjs` |
| Ghost blink: 120 ms closed, 3.2/4.0/4.8/3.6 s, never two closed together (≥ 80 ms clear air) | js/xlplay.js:5493-5527 | `_qa-blink.mjs` |
| P95 ≤ 16.7 ms at 4x on the platform Tim rules the gate (desktop-4x A/B/C still his decision); cache ≤ 60 MiB | HANDOFF 🟥 S45 | `tools/s45/histogram.mjs`, `cache-breakdown.mjs` |
| Flash safety: nothing on screen pulses above 3 Hz (WCAG 2.3.1) | swoobz-accessibility-qa rubric | new gate in track C |
| PELLETS (Tim 2026-09-14, verbatim: "als onze character erover heen gaat dat de dots verdwijnen" — "ik vond dat beter"): the dots sit on their square with the per-square sine levitation and VANISH when the thief passes over them. That is the current behaviour and it is LOCKED. No pickup animation, no dots flying to the character, no magnet, no trail. Track C may not touch pellet behaviour; only its own layers. | js/boardxl.js:527-588, :945-957 (`drawBoardMarks`/`pellet`) | play gate 72/72, `_probe-calls` |

## 1 · MOTION-SICKNESS LAW (new, this brief — Tim: "geen motion sickness")

The project has no vestibular rule yet (inventory 2026-09-14). This is it, and track C's gate pins it:
1. The CAMERA never moves for ambience. The ±0.5 %/15 s zoom is the ceiling and stays as-is. No parallax on
   the board plate, no sway, no bob of the whole frame.
2. Ambient motion is LOCAL and SMALL: any ambient element moves < 1.5 % of the viewport height per second and
   covers < 4 % of the viewport area at any instant, and no two ambient layers share a phase.
3. Ambient motion never crosses a walkable lane at eye-catching contrast: on the lane ink, ambient ΔL* ≤ 3.
4. No full-field luminance breathing above 6.8 % peak-to-peak (the lantern law already sets this).
5. No frequency between 0.5 Hz and 3 Hz anywhere on more than 4 % of the screen (the vestibular band); slow
   drift (< 0.3 Hz) or brief one-shot events (< 400 ms, local) only.
6. `prefers-reduced-motion` renders the static mean of every new layer. The gate proves it byte-identical
   across two clocks.

## 2 · TRACK A — cast motion to Mario Party rigging quality ("net zo smooth als mario party")

> **THIEF WALK (user, 2026-09-23): read `docs/S47-A-THIEF-WALK-BRIEF.md` before touching the thief's motion.** Verbatim brief: left-right step rhythm, counter-swinging arms, delayed hood, trailing cloak, no legs, calm idle, seamless loop, before/after GIF front/side/back. Contains a CONFLICT with Tim's earlier one-pulse glide direction: ask which wins before building.

What "Mario Party smooth" measures as, from the reference (docs/REF-MOTION-AND-ART.md) and the S46 cyan idle
(HANDOFF "S46 cyan idle", output/spine-s46/cyan/): slow, big, one body, follow-through outward, matte.
Period 1.7 s; hips lead 2.6–2.7 % of figure height; head 1.5 % and 100–150 ms later; hem/cape as a chain of
≥ 6 segments with damping; per-frame step < 0.5 % figure height; exact repeat 0/255. Not framerate: build of
the motion. The reference walks at 2.5 spaces/s with 7.1 % bob; ours runs 9.47 tiles/s, so the walk stays the
S36 glide (2.5–3.5 px vertical, one pulse per cycle) — copying the stride reproduces the documented
"37.9 bobs" failure.

Build order (each item = maker on `opus` alias for rig/geometry (rigotty) → gateotty verify → engine wiring on
`sonnet` (codotty) → verotty; one figure at a time; Tim sees a preview per figure):
A0. TIM'S TWO STANDING LAWS FOR THE WHOLE CAST (2026-09-21, verbatim: "zorg ook dat de verhouding van alle
    characters kloppen dat elke character zelf motions hebben natuurlijk"):
    (i) PROPORTION LAW: the relative sizes of all figures (violet, pink, white, cyan, thief, warden) must be RIGHT
        on the board and against each other: one shared figure-height scale per role class, measured (bbox at
        rest, in board tiles) and pinned in a table before any rig is accepted; a figure that reads bigger or
        smaller than its role (the warden looms, the four ghosts are peers, the thief is the player's size class)
        is a FAIL regardless of how good its motion is. Gate: a rest-pose line-up render of all six at board scale,
        heights in a table, verified by gateotty/verotty, shown to Tim as one preview.
    (ii) OWN-MOTION LAW: every character gets its OWN motions, not a copy of the cyan clip with a recolour. The
        cyan recipe is the QUALITY spec (bands, period, follow-through), not the animation: each figure's idle,
        idle-break, move, hit, celebrate and specials are authored per character from that character's own
        silhouette, weight and role (the warden slower and heavier, the thief lighter, each ghost with a
        distinguishing tic). Gate: no two figures may share a clip md5 or a keyframe table; the per-figure
        measure-idle bands may match ±10 % in QUALITY, the motion itself must differ (gateotty checks phase,
        amplitude signature and at least one unique beat per figure).
A1. CYAN IDLE APPROVED by Tim 2026-09-15 ("de nieuwe cyan idle is goed"). MATTE APPROVED 2026-09-15 ("mate is goed"): every
    figure gets the images-matte-v2 treatment (tools/s46/matte-grade.py); the S43 gloss is retired. The cyan
    recipe (cyan.json md5 57e08ebb21b6fb83c622c5e2b8c37ee1) is the spec for every next figure.
A2. Violet → pink → white idle on the cyan recipe (same tools/s46/measure-idle.py bands; same numbers ±10 %;
    per-skin lean if Tim chose it). Then thief, then warden (warden period slower, 0.55 Hz breath stays).
A3. Engine: crossfade 100–150 ms idle ↔ move ↔ power, no hard cuts (HANDOFF S46 brief). Idle-break, hit,
    celebrate, ghost turn-lean/taunt/sprint/strike/spook, warden loom stay as clips; their in/out gets the same
    crossfade. Anchor frame byte-identical (s38 pin applies to s38 only; the new cast lives behind `?cast=s41`
    until Tim approves the swap, then a NEW s41 reference is recorded with his visual check).
A4. Second-order follow-through in the engine for what the sheets cannot carry: the S36 ALIVE_SQUASH 0.06 start
    squash, E1 140/240 ms, ease-out-back settle — re-tune against the reference numbers (anticipation 150–200 ms,
    action 100 ms, settle 250 ms, secondary lag 80–160 ms; docs/ALIVENESS-MARIO-PARTY.md:9-30). Measured by
    animotty (pinned Claude) on real 60 fps captures, not sheets.
Gates: `_qa-player-art` 13/13, `_qa-ghost-trace`, `_qa-hit-visible`, `_qa-breath-phase`, `_qa-blink`,
`_probe-s44` purity, play 72/72, s38 md5, cache, histogram cell. Acceptance = animotty PASS + gateotty numbers
inside the S46 bands + verotty PASS + fable diff-only PASS.

## 3 · TRACK B — art cohesion, colours and contrast ("dat de art er ook bij past")

The measured gap (docs/REF-MOTION-AND-ART.md:57-140): the reference gives the WALKABLE surface the light
(causeway 3.80× the wall); ours gives the lava/wall the light (15.43× the floor), and cast-vs-surface contrast
is 1.36:1 against the reference's 2.78:1. That is the one art decision in this track and it is TIM'S, because it
changes the approved look (docs/REF-MOTION-AND-ART.md:359-398):
B0. DECISION FOR TIM, with two rendered options side by side on the real board: (i) keep the approved dark-lane
    look and lift only the cast (thief L ≥ 0.64 stays brightest, ghost dE00 ≥ 20, lava bounce restated); or
    (ii) re-grade the mat so the lane carries the light and the lava/crust is the darker mass, cast unchanged.
    Both measured on the 7-rung ladder (1.95× per rung) and the cast-vs-surface ratio; target ≥ 2.5:1.
B1. After the pick: game-art-director + color-palette-curator (pinned) write the delta to docs/PALETTE.md;
    tools/map-grade.py re-grades the plate in place (as S35 did); lava bounce bands and LB floors re-derived on
    the new alpha (S45 answer 2: LB floors at alpha 0.45); warden bronze-vs-obsidian closed in the same pass.
B2. Gate: swoobz-cohesion-gate (pinned) on real renders, `_qa-player-art` 13/13, `_qa-lavabounce` LB1–LB5 ALL
    green (restated, with `--control`), ghost dE00 table, s38 pin (if the plate changes, the s38 reference is
    re-recorded ONLY after Tim's visual check — S45 answer 2 already allows exactly this).

## 4 · TRACK C — the living mat ("lava vonken etc, geen motion sickness")

Embers as a particle layer are rejected by law (S38c). What IS allowed and what the reference actually does:
the board stays 92–95 % frozen at rest, life is local, authored, clock-driven, and 13k-safe. So:
C1. LAVA VONKEN as AUTHORED ONE-SHOTS, not particles: a fixed set of ≤ 24 spark sites on the lava grid
    (from the PLAN-LAVA-TILES stencil), each a pre-baked 3-frame sprite (rise → peak → fade, ≤ 400 ms, ≤ 6 px at
    board scale), fired by a pure clock function `sparkAt(site, clockMs)` with golden-ratio phases so no two
    fire within 250 ms and never more than 3 visible at once (< 1 % viewport area). Alpha additive ≤ 0.35,
    warm hue from the lava palette, never over a lane. Reduced motion: none.
C2. LAVA SURFACE: the single shared 4200 ms breath (js/boardxl.js:980-1013) gets a second, out-of-phase
    slow term per lava region (period 6–9 s, golden-ratio phase per region) so the lava reads as several pools
    breathing, not one. Amplitude stays inside 0.03–0.11 additive; full-field luminance swing stays < 6.8 %.
C3. HEAT SHIMMER: NOT a haze layer (rejected). Instead a per-lantern and per-spark-site glow radius wobble
    < 0.3 Hz, ≤ 1 px, in the existing lantern function. Local, tiny, slow.
C4. RIM LIFE on the crust edge: the ±15 % 700 ms rim flicker already exists for the cast; add the same flicker
    to the lava-side crust edge glow (not the lane), same clock, opposite phase to the cast so they never pulse
    together.
C5. NEW GATE `_qa-alive-mat.mjs`: (a) same-clock byte identity (13k-safe) for every new layer; (b) reduced-motion
    = static mean, byte-identical across two clocks; (c) ≤ 3 sparks visible in any frame, ≤ 4 % viewport area
    in ambient motion, no ambient ΔL* > 3 on lane ink; (d) spectral check: no layer pulses in 0.5–3 Hz on > 4 %
    of the screen; (e) `_probe-calls` cost delta ≤ 6 Canvas2D calls/frame and histogram cell unchanged
    within noise; (f) must-fail controls for (c) and (d).
C6. Reviewers: motion-director (pinned) for the philosophy (no particle slop, drift ban), aliveness-director
    (pinned) for the score, swoobz-accessibility-qa (`sonnet`) for the 3 Hz flash law, verotty for the gates.

## 5 · Order and ownership

1. S45 round 8 → PASS on both passes → commit (one per item) → HANDOFF. (Running now.)
2. Tim's answers: A1 (cyan idle, matte vs gloss), B0 (who carries the light), desktop-4x A/B/C.
3. Track C first (smallest blast radius, pure clock layers, no cast change, one new gate) — because it is
   independent of A1/B0 and gives Tim a living board to look at while he answers.
4. Track B after B0. 5. Track A after A1, one figure at a time.
Makers: codotty (`sonnet`; escalate one task to `opus` per the AGENTS.md rule if it resists), rigotty (`opus`
alias). Verifiers: verotty + fable diff-only, always both. Judges: animotty, motion-director,
aliveness-director, game-art-director, color-palette-curator, swoobz-cohesion-gate (all pinned Claude).
