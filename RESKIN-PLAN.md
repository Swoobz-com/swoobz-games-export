# TRAP CASTLE reskin plan (working title) — approved 2026-07-21, build NOT started

Tim approved this direction 2026-07-21; treatment A locked; intro storyboard v3 approved via
mockup iteration. STILL OPEN before any code: Tim's pick from the 10x ideas (bottom section)
and per-item GO on the Higgsfield batch. Rollback point: git tag `build-2026-07-16b-preskin`.

## Vision (Tim's brief, 2026-07-21)

Keep the Maze Runner idea; re-theme as an Infinity-Castle-style shifting castle owned by the
**Trap Commander** (`input/trapcommander.png`) — the new antagonist this game INTRODUCES
(distinct from Season 0's boss Ronin Zero, beta.swoobz.com/season). The game also introduces
future **commanders** (roster in `../input/vending/NOT  FINAL MKOMBAT/`, marked NOT FINAL).
Art style refs: `input/style*.jpg` (Street Fighter 1/2 arcade presentation, style1 = fighters
before a giant temple door). Platform chrome: the Swoobz design system
(swoobz-player staging /ds — tokens, cyan economy, motion discipline).
Castle visual research: `art-ref/infinity-castle/REFERENCE.md`.

## Locked decisions (Tim, 2026-07-21)

1. **Reskin IN PLACE** in this folder (tag above is the safety net).
2. **Roster: 4 playable fighters** + NPCs/WTA seats drawn from the wider roster.
3. **Higgsfield credits: YES, small batch** — exact list must be approved before generating
   (proposal below).
4. **Art treatment: A LOCKED (Tim, 2026-07-21)** — arcade layout + full-res 3D characters
   (preview: claude.ai/code/artifact/415e10d1-f7d9-4230-bece-d27477f63808, local copy in
   art-ref/treatment-preview/).

## Intro cinematic storyboard (Tim's brief 2026-07-21 + refinement)

Beats — v3 after Tim's mockup notes 2026-07-21 ("the fall IS the opening"; full version
plays on FIRST entry + replayable from help; per-round uses only the ~1.2s hatch beat):
1. (0-3s) Serene Japanese temple-castle EXTERIOR at dusk; fighters walk in side-view toward
   the great door. Warm, calm — deliberately cozy.
2. (3-4.2s) Biwa-style PLUCK; the gate stays SHUT — instead a glowing trap outline appears
   under the party's feet (amber → warning rose).
3. (4.2-7s) THE FLOOR DROPS THEM (he never opens the gate; the floor was his door): party
   plunges out of frame; falling-shaft sequence — floor lines rushing upward, fighters
   tumbling.
4. (7-8.5s) THEY LAND in the first layer of the abyss (drop-in + settle bounce). No sky, no
   way back. This teaches the core verb (fall, land) before the first bet.
5. (8.6-15s) BOSS DIALOGUE on the heartbeat (~72bpm luminance pulse, red veil): arcade
   dialogue box TYPES his intro — nameplate "???" flips to "TRAP COMMANDER · First of the
   Commanders" on line 2 (middot divider, NO em-dash). Lines: "So. New blood drops in." /
   "I am the TRAP COMMANDER. First of the Commanders. This castle is mine." / "Every floor
   below is mine to open. Land true, or fall forever." NO LIP-SYNC ever (clips act —
   breathe/glow/gesture — text carries the words).
6. (15.2s) The floor of trap-door hatches fades in (perspective floor); play begins.
Skippable at any time (tap/Escape). prefers-reduced-motion: static final frame, full
dialogue text, no pulse.

**FALLING MECHANIC (Tim 2026-07-21, replaces bomb metaphor):** every board pick is a floor
HATCH. Safe pick = hatch opens, runner DROPS and LANDS in the next room down (descent is
literal; existing camera-descent re-dressed). Trap pick = floor gives way, runner FALLS out
of frame and keeps falling — death beat = the fall + heartbeat cut to silence (no bombs, no
explosion). Bombs-per-row counter re-labels as traps-per-row. Math/rows unchanged.

SAFETY RAILS (non-negotiable):
- Epilepsy: pulse stays ≤1.5Hz, dim→amber luminance ramps, NEVER hard white strobes, no
  >3Hz component anywhere (same law as the G1 torch-flicker fix).
- RG-C5: heartbeat/dread escalation keys ONLY on the fixed depth-section table (like
  TIER_*), never on wagered/win value; audio cues zero-param; timings module-const.
- Escalation motif: per section advance, boss silhouette steps closer/larger and heartbeat
  gains one intensity step — TABLE-DRIVEN per section index, capped. Death beat = heartbeat
  stops dead (silence sells it). Cash-out = walk back OUT through the door into daylight.

## The iron rule

**SUPERSEDED 2026-07-22 (R11)**: math.js was unfrozen ONCE on Tim's explicit GO to add real
difficulty modes (easy/normal/hard bombCountFor ramps; NORMAL == legacy bit-identical;
RTP 96.5% proven per mode; verotty PASS) and is RE-FROZEN at sha256
`c2ded1417ef1a2bf05b10e618b3647cecdb4cc660fafe689cac7eeb22bcca235` — HANDOFF.md carries the
live contract. The original rule below stands for everything else, with the old hash
(c0892ee0…) replaced by the new one.

`js/math.js` stays BYTE-IDENTICAL (current sha256 above; historical pre-R11 hash
c0892ee0d5bc81a589f9c783eff3fbe38a2bc76e7a47ed4a1f244e3c4b772f11).
RTP 96.5%, solo + WTA, deferred credit + all four winbeat guards, RG-C5 (zero-param audio,
module-const timings, tier lookup tables). Character choice is COSMETIC ONLY — identical
odds for every fighter, UI must never imply stats. smoke.mjs + sim.mjs must pass unchanged
after every batch.

## Experience flow

(v3 — supersedes the earlier wall-door metaphor everywhere)
1. **Character select** — arcade grid (SF2/MK register), 4 playable PFPs; solo NPCs + WTA
   seats sample the rest of the roster. Skin over the existing seat system. COSMETIC ONLY.
2. **Intro** — the v3 fall-as-opening cinematic (storyboard above): approach, trapline,
   floor drops them, falling shaft, land in first layer, boss dialogue, hatch floor.
3. **Descent = rooms of floor hatches** — pioneer picks a hatch → fighter THROWS their
   signature weapon at it → pluck → safe: hatch opens, runner DROPS and LANDS in the next
   room (mult step) · trap: floor gives way, runner falls out of frame, heartbeat stops.
   Follow = drop through the proven hatch. CASH OUT = walk out, facade reassembles in
   daylight.
4. **Commander introductions** — every section advance: castle shifts (existing overshoot
   beat re-dressed) + new commander card (color-coded round lattice moon-window, name +
   title + one typed line). Deeper = higher rank. Max-win takeover = the glow-core throne
   room. Ronin Zero stays OUT of this game.
5. **WTA** — six fighters in one shared room; first-pioneer spinner = the Trap Commander's
   pointing gesture; eliminations = the floor gives way under seats one by one.

## Build phases (each gated: node --check, smoke, sim identical)

1. Theme bible + naming + 4-fighter pick + commander lore map (themotty). Original name
   required — "Infinity Castle" is ufotable's film title; homage in composition only, no DS
   iconography (no biwa demon, no checkered haori, no cloned compositions).
2. Asset pass per chosen treatment (keying/processing pipeline for the roster subset).
3. Board re-dress: doors, throw action, reveal choreography, castle-shift beat.
4. Intro scene + character select + manifest-driven commander cards (art must stay swappable
   — roster is NOT FINAL).
5. Backdrop/audio re-palette: abyss parallax planes, glow core, embers (have these from G1,
   re-dress), plucked-string + koto audio primitives (zero-param).
6. Full verify fleet: verotty (math freeze + gates), jesse fresh-player, artotty, animotty,
   autisk, mobile → snapshot + HANDOFF rewrite.

## Higgsfield batch proposal (NEEDS TIM'S GO, per-item)

1. Temple-castle gate EXTERIOR at dusk (wide, serene, giant shut door) — intro beat 1-2.
2. Castle interior HATCH ROOM (wooden room, lattice glow, floor of 4-6 trap-door hatches in
   perspective) — board backdrop base.
3. Abyss vista (stacked facades receding up+down, glow core) — parallax far plane + reveal.
4. Trap Commander LOOM/gesture clip (breathe + glow + slow hand-raise, anchor-locked, NO
   talking/lip-sync) — OR puppet the existing PNG procedurally (free fallback).
5. (stretch) Deep-floor variant of #2 in colder indigo grade (depth regime shift).

## Gotchas carried over

- Read HANDOFF.md first — all its gotchas still apply (smoke ctx stubs, Escape-on-load
  drivers, no debug hook ships, ambient audio gating, serve.mjs :8178 hygiene).
- Preview compositing recipe (ffmpeg colorkey/despill/pixelate) is in the session scratchpad
  `preview/` — reusable for the real keying pass; roster renders key cleanly at
  colorkey=0x00FF00:0.28:0.08 + despill.
- Reference backdrop stills are COPYRIGHTED — mood/preview only, never ship, and crop out
  the falling Tanjiro figure (left third of ic-env-motionbgs.jpg) in any internal comp.

## 10x ideas proposed to Tim 2026-07-21 (AWAITING HIS PICK — do not build until he chooses)

Core four (all presentation-only, math byte-identical):
1. **Castle shuffle**: every new row, the Commander plucks and the hatches visibly REARRANGE
   (shell-game slide into place). The seeded layout gets performed by the villain. Best
   moment-to-moment juice.
2. **Boss is the HUD**: no abstract tension meters — HE is the display. Eyes track hovered
   hatch, leans in as multiplier climbs, heartbeat rate = danger, withdraws disappointed on
   cash-out, leans over the hole on a death. Table-driven off phase + section index only
   (RG-C5). Highest identity gain.
3. **Commander ladder**: each section band = a floor OWNED by a roster commander (card + one
   line + floor color accent on arrival). Deep floors = silhouetted "???" commanders (next
   season's cast) unmasked only by descending. Persistent "Commanders met x/56 + deepest
   floor" via existing descent-log. EV-neutral collection grind + the lore engine for all
   future commanders. Highest product/strategic gain.
4. **One verb everywhere — fall**: near-miss = unpicked trap hatches swing open at row-end
   showing the void (reveal order untouched); WTA elimination = floor gives way under seats
   in a shared room; cash-out = walk out, temple facade reassembles in daylight; max win =
   the glow-core throne room. One physical language.

Supporting (cheap): per-fighter signature weapon-THROW as the pick action · biwa as the RNG
voice (safe = resolving note, trap = string SNAPS, death = all strings stop) · cruel intro
demo (Commander drops a dummy-runner through a trap hatch — teaches both outcomes pre-bet) ·
depth regime shifts (amber → indigo → crimson floor bands, boss closer per band, fixed table).

Platform-level (Tim's call, not code here): Ownership Points → /season raid bridge; deepest
"???" silhouette = next season's boss announcement surface.

Recommendation on record: #2 + #3 are the signature-product movers; #1 best juice; #4 is
cohesion discipline. Mockup of #1/#2 offered before commit.
