# PLAN S6 — "zoals de foto": satisfying hits, living harbour, sound (written 2026-09-21 by the S5 orchestrator)

Tim's brief (2026-09-21): the d14 build works but feels UNDERWHELMING. He wants a smooth effect, livelier boats, a living
environment, music and cannon shots — "echt zoals in de foto als ref" (art/directions/d14.jpg) — and, above that, RESEARCH into
the most satisfying hit animation so short-session players keep hitting PLAY (dopamine on hit, max short-term retention), with
sound and effects in service of that. This plan orders everything after that brief. Every step names its owner id, its Jev
routing, its cost, and what proves it. Money files stay hash-pinned; RG-C5 and anti-LDW are law (no cue scales with bet /
streak / payout; payout < wager = silent).

## Inputs of record (all exist)
- docs/MOTION-SPEC-CHEST.md — boat→chest→open beat tables (animotty).
- docs/ALIVENESS-PLAN-D14.md — score 10/30, ranked A1-A5 backlog, 3 sprints (aliveness-director).
- docs/AUDIO-SPEC-D14.md — synth-only harbour bed + music + 16 event cues + 12 probes (audio-design-director).
- docs/RESEARCH-HIT-SATISFACTION.md — IN FLIGHT at write time (wotty, luna): game-feel numbers, Stake/Hacksaw hit choreography,
  retention science, sound psychology, 12 ranked techniques with RG-C5 status. If missing next session: re-dispatch wotty with
  the brief in HANDOFF S5 block.
- Verification backlog: artotty r2 (12 items), verotty r2 (M1 numeral-on-lit, M2 coin count), second-opinion (4: shot harness
  timing, hit-flash z, inverted miss-settle guard, duplicate timings) — in HANDOFF S5 block.

## Phase 0 — Distil the research into rules (opus, $0)
game-designer (claude-opus-5) reads RESEARCH-HIT-SATISFACTION.md + MOTION-SPEC-CHEST.md + AUDIO-SPEC-D14.md and writes
docs/HIT-RULES-D14.md: the 8-12 techniques we ADOPT with numbers (hit-stop, anticipation:impact ratio, count-up style, cadence
PLAY→first shot→shot spacing→settle→re-arm), the ones we REFUSE (near-miss manufacturing, LDW celebration, bet-scaled juice) and
why, and the amendments to the motion + audio specs. Jev: one `choice` per contested technique (adopt / adopt-with-constraint /
refuse) logged in the doc. Gate: motion-director (opus) reads HIT-RULES for bans; rg-c5 reviewer (opus) signs the constraint list.

## Phase 1 — Sprint 1 build (codotty gpt-5.6-sol, $0) — "the cannon is the cause"
From ALIVENESS-PLAN A1-A5 + HIT-RULES + the open defects, one codotty run, presentation-only:
1. A1 overlap the awaited chest transform (game.js:253): 10-hit round 9.3 s → ≤ 5.5 s. Cadence per HIT-RULES.
2. A5 CANNON BEAT: gun = f(cell index) (nearest corner), recoil along art/r3/gun/measure.json axis → muzzle (fx/muzzle_0-2) →
   directional 420 ms puff (dissipates, no fog) → 260 ms parabolic shell (fx/shell_0) → landing: splash (fx/splash_0-3) on miss,
   hit-flash + chest on hit. Flight IDENTICAL for hit and miss; outcome only at landing. Hit-stop per HIT-RULES.
3. A3 one 25 s swell on board (±3 px) + ground (±6 px) = depth; A4 boats/chests rock 3.4 s ±1.6°, phase = cell index;
   raft-face will-change scoped (40 layers → ≤ 2).
4. A2 harbour on the phone NOW: split the min-width-1024 media query (arcade.css:767), portrait uses desktop-d14.png at
   50% 34% + scrim. phone-d14.png stays UNWIRED (rejected).
5. Easing language: one family for every transition (status pill, PLAY disc bounce on pointerdown, drawer, pick pop, sink,
   ceremony) per ALIVENESS-PLAN §4 + HIT-RULES; ack on pointerdown, not click.
6. Defect closure: inverted guard chest-ceremony.js:95-99; _shot.mjs waits for a settle signal + asserts + non-zero exit; hit-flash
   z below numeral; timings single-source (CSS custom props read by JS); spent vs no-win separated (warm waterlogged spent, no
   grey; no-win = chest visible + shut, dim ≤ 15 L); board-wide teal bloom OFF; boat contained in-cell, ≥ 55 % hull.
7. Numeral: TIM'S CALL (see HANDOFF §Open). Default if unanswered = artotty's d14 treatment (cream, top bevel, warm cast shadow,
   55-60 % of face, no contour, never shrunk/moved on pick) — measured cream-vs-lit-plank via the shadow region ≥ 4.5:1.
Gates: math-check · validate · rtp 20000 · _shot (fixed) · money SHA-256 · spec probes V1-V23 + the aliveness probes per sprint.
Then FROZEN TREE → verotty (opus) 4-axis + second-opinion (fable, diff-only) + artotty r3. Disagreement → Tim.

## Phase 2 — Sound (codotty gpt-5.6-sol from AUDIO-SPEC-D14.md, $0)
Audition gate FIRST: codotty renders the 16 cues + bed + music loop as OfflineAudioContext WAVs into output/audition/ and a
one-page player; Tim listens (nobody has heard anything yet). Then wire: bed + music (88 BPM, shots on 8ths), ducking matrix,
mute kills beds, LITE profile on Pixel 7. Verify: rg-c5 QA (opus) runs the 12 trace probes (identical peak/length across 0.10 /
1.00 / max bet; one coin + one sink cue per round; loss silent). Splash cue: if the synth audition fails, the 3-file contingency
brief in the spec (samples in audio/) — Tim credit call.

## Phase 3 — Art residuals (plateotty gpt-6-astra, ≈ $0.60-0.90)
From artotty r2, in this order, each with its numeric target: lit raft register (face L ≥ 200, sat ≥ 140, sat_lit > sat_idle,
rim ≥ 170) · raft body (sat ≥ 145, 3 horizontal plank seams, logs ≥ 12 L darker than face) · chest re-key to d14's beach chest
(cream/bone wood, silver bands, ΔE ≤ 15 vs the d14 crop) · coins as an arc with 3 size tiers + rotation variance, 12 coins ·
numeral bevel/shadow assets if the CSS treatment can't reach it. Then re-shoot the state montage with the installed files.
Phone plate: ONE more attempt from attempt 2 (art/r3/backdrop/revision-20260921-phone/), brief rewritten as WHERE props go in
frame-% ("open water y 8-58 %, harbour strip above y 8 %, jetty below y 62 %"), $0.30; two-strike rule still applies.

## Phase 4 — Ambient life (rigotty gpt-6-astra for rigs, codotty for wiring, $0)
Dolphin breach (life/dolphin_rise/apex/reentry + fx/dolphin_splash_0-3, mesh deform via rigotty), tentacle sway, gulls (one
sprite + procedural), campfire flicker, sail flutter, water caustics layer. Never reads as reward; never fires on state change.
gateotty verifies the rigs; aliveness-director re-scores (target ≥ 22/30, D2 ≥ 3, D6 ≥ 4, real fps measured headed).

## Phase 5 — Gates before Tim sees "done"
jesse (opus): "do I get that the cannon fires at MY boat and a hit makes a chest?" · mobile-touch QA · rg-c5 structural sweep ·
cohesion gate · autisk pixel pass · snapshot of record. Anything red goes back to its owner; no gate = no ship.

## Budget
r3 spend ≈ $4.56 / 8 at write time. Planned: Phase 3 ≈ $0.90, phone $0.30, reserve ≈ $2.2. Phases 0/1/2/4/5 = $0.
