# Taste Guardian Review · swoobah-man cohesion S37 · 2026-09-07

*Persisted by the orchestrator verbatim (the taste-guardian agent has a read-only toolset). Orchestrator's corrections are
marked ⚠ ORCH at the bottom — read them before acting on REJECT-2 and REJECT-3.*

## Artifact reviewed
- Real-render captures of the running game (`boardxl.html`, headed Chrome, 1600×900 DPR 1, board canvas 1568×746, seed 70,
  `__artReady().all === true`) in `output/cohesion-s37/`: `board-full.png`, `cast-vs-plate-detail-4x.png`, `cast-lineup-2x.png`,
  `rope-dead-2x.png`, `rope-live-2x.png`, `rope-context-1x.png`, `ghosts-1x.png`, `ghost-*-2x.png`, `ghost-taunt-2x.png`,
  `detail-*-4x.png`, `warden-*-2x.png`, `warden-context-1x.png`, `reference-map-crops.png`, `INDEX.md`, `_meta.json`.
- Law read: `docs/STYLE-FORMULA.md`, `docs/ART-QC-S35.md` §0–§A8.
- Viewports: 1600×900 only. No 412×915 capture exists (REJECT-6).

## The one question
> Is this one authored world, or a generic 3D-toy cast dropped onto a painted lava plate?

It is the second one, and the captures prove it at 4×. The map is authored by someone with an eye. The cast was rendered in a
different room, under different lights, and pasted on. `cast-vs-plate-detail-4x.png` is a picture of two art departments that have
never met: read left to right and the light direction flips, the temperature flips, the edge treatment flips, and the material
response flips, all inside one strip taken off one canvas at one magnification.

## Slop taxonomy
| Category | Verdict | Evidence |
|---|---|---|
| 1 Particle slop | CLEAR | No motes, no twinkle, no sparkle field. The only glows are the lava (baked) and the pellets (state). |
| 2 Generic theme labels | CLEAR | "A thief running the lanes of a magma quarry while the Obsidian Warden hunts him" is specific. STYLE-FORMULA is a real art law. |
| 3 Clip-art plops | REJECT | The rope (`rope-live-2x`, `rope-context-1x`) is a flat lifebuoy ring + a UI pill; the ghost house (`board-full` centre) is an untextured pale slab. |
| 4 "Add atmosphere" lazy | CLEAR | Nobody reached for fog or bloom. The problem is under-authoring, not decoration. |
| 5 Rainbow chaos | CLEAR (inverted) | The cast is UNDER-saturated dusty pastel against a saturated stage. Anaemic, not infantile. |
| 6 Generic-AI telltales | REJECT | Studio-lit toy render on a hand-painted plate; soft AA edges; the CASHOUT HUD pill in a UI font composited into the world; the white ghost is a Blender default-scene product shot. |
| 7 Fifth cyan | FLAG | Cyan/blue does three jobs: ghost 0's hue, the pellet halo, the cool cast key. The pellets' cool halo belongs to nothing. |
| 8 Mobile | REJECT (untested = failed) | Not one 412×915 frame. At 57 columns a cell is ~7 px on a Pixel 7; two ghosts already merge at 40 px. |

## Rejections
### REJECT-1 · The cast is lit by a different sun than the world it stands in
`detail-ghost-white-4x.png`: molten lava hard left in the same crop and not one photon of it lands on the ghost. Its brightest point
is a cool crown highlight top-left; its underside, the side facing the magma, is its darkest value. The plate one crop away does the
right thing: every cobble carries a hot red bounce along its lower lip. The stage models the light law the cast breaks. Route:
lighting + the Blender cast builder. Acceptance: every cast member lit from BELOW like the cobbles, warm rim on the underside.

### REJECT-2 · The ghosts are pastel jelly, not Mario Party toys
Milky, semi-translucent, low-saturation pastel blobs with a soft AA silhouette. Violet and pink merge at 40 px. Route: palette +
Blender builder. ⚠ ORCH: the hem-emissive comment bug this review cites is ALREADY FIXED (S35 part 2, `blender-cast.py:344`); the
pastel read is the S35 render rig (broad key from above, under-light ×0.75 on ghosts) and L p50 0.72 on violet/pink.

### REJECT-3 · The warden reads as a fifth ghost, a translucent grey ghost of himself
Pale grey-white wedge with a light matte fringe, lighter than his prey on a dark board (1.26:1 against the lane). His visor is the
only element doing its job. ⚠ ORCH: the Blender sheet is dark brown `#775e4a`; the pale grey-lilac on screen is the ENGINE's
`HUNTER_ART_LIGHT #8e9ab4` screened at `HUNTER_ART_LIGHT_ALPHA 0.55` (S31, from before the sheets were lit in Blender). Fix in the
engine first, then judge the material.

### REJECT-4 · The rope is a UI widget wearing a HUD plaque
A flat ring drawn face-on at 0° on a 60° board, beside a rounded rectangle with a gold stroke and CASHOUT in the HUD font; no
perspective, no anchor, no shadow, no warm bounce. Dead→live is a swap of two clip-art icons. ⚠ ORCH: the ring is a Blender
basalt+ember prop; the flat yellow is the ENGINE's `ROPE_LIVE_FILL #ffd166` painted `source-atop` at `ROPE_LIVE_IGNITE_ALPHA 0.90`,
and the grey-lilac dead ring is `ROPE_DEAD_LIGHT` screened at 0.40. Fix in the engine first; the plaque is a real prop problem.

### REJECT-5 · No contact. The cast floats
Not one ghost has a contact shadow; the thief has one and is the only member who reads as standing on the board. Route: engine.

### REJECT-6 · No mobile evidence exists
Re-run the camera at 412×915.

## What is NOT slop and must survive
1. The plate: matte basalt, hand-painted cracks with their own glow, magma grout, warm bounce on every lower lip, coloured darks.
   Geometry frozen, art untouched except the §B grade. It is the standard the rest has to meet.
2. The thief: warm, saturated, matte, reads at 40 px, has a contact shadow, one accent. He must not shift hue.
3. The four-channel ghost system: values wrong, system right. Not three, not five.
4. The absence of particles. 5. The 60° camera lock. 6. The pellet as a levitating object (only its temperature is wrong).

## Verdict: REJECTED, REVISE_AND_RESUBMIT (4 of 8 categories)

## The five changes that make it one world
1. **One sun, from the magma.** Dominant light = the world's under-light (warm 1.00/0.52/0.22, below and camera-front, same energy
   for every character); dim warm key top-left; warm rim from behind AND below; one soft cool fill camera-right. Acceptance: every
   cast member's top-minus-bottom lightness goes NEGATIVE (lit from below like the cobbles) and rim ≥ +0.10 in a colour clearing 3:1.
2. **The plate's material response on the cast**: one crisp warm specular on the upper camera-facing surface, hard 1-px alpha, no
   keying fringe, emissive hem at strength ~1.6 tying the ghosts to the magma.
3. **Saturated toy hues with coloured darks**: body S 0.55–0.80, L 0.50–0.75, min pairwise ΔE00 ≥ 20 at the drawn size; if violet
   and pink still merge at phone size they separate by VALUE.
4. **The warden becomes the darkest, hardest, broadest object on the board**: plum-basalt family (`#2A2230`/`#4a3a4a`), L ≈ 0.29,
   glass roughness 0.28, hard warm rim `#ff9a52` on his left and underside, square shoulders ~1.25× a ghost's width, strip the fringe.
5. **The rope as a prop in the board's perspective**: loop lying on the cobble as a foreshortened ellipse, anchored, real cast shadow,
   ≤5 clean strands; dead = inert desaturated `#5A4A48`; live = the SAME geometry with an emissive magma-gold core `#FFC83D` and a warm
   pool of light thrown onto the cobble. CASHOUT chiselled into a scorched basalt plaque in perspective, in the game's display face,
   never a UI pill.
Bonus: the ghost house slab (largest material break on screen) repainted in the plate's language; pellet halo cool → warm gold.

## Re-review trigger
Re-run the camera at 1600×900 AND 412×915; the single sheet judged is `cast-vs-plate-detail-4x.png`: cast and plate tiles must share
a light direction, a temperature and an edge treatment with no visible seam between "character" and "world".

## Durable lesson (taste-guardian): on this project the art diagnosis keeps being correct and unbuilt; check whether the last spec
was executed before commissioning a new analysis. ⚠ ORCH: S35 §A WAS executed; the residual is (a) the S35 rig's light DIRECTION
(top key, weak under-light) and (b) three engine-side pre-light passes from S31/S32 that now double-light and desaturate the
Blender-lit sheets (hunter screen 0.55, rope dead screen 0.40, rope live source-atop 0.90).
