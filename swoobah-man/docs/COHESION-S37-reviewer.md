# COHESION REVIEW — S37 · Swoobah Man · the cast vs the map (end-to-end-cohesion-reviewer, 2026-09-07)

*Persisted by the orchestrator verbatim in substance (the reviewer agent has a read-only toolset). Verdict: **REVISE.***

## 0 · What was looked at
`output/cohesion-s37/`: board-full, cast-vs-plate-detail-4x (the key sheet), cast-lineup-2x, ghosts-1x, ghost-cyan/white-2x,
ghost-taunt-2x, detail-thief-4x, warden-approach/caught-2x, warden-context-1x, rope-dead/live-2x, detail-rope-live-4x,
rope-context-1x, reference-map-crops; INDEX.md. Docs: STYLE-FORMULA, ART-QC-S35 §1/§C1/§C4/§C5, HANDOFF 181–260. Code read to route:
js/xlplay.js 333–336, 359–360, 477–498, 554–564, 587–588, 629–650, 700–702, 794–809, 2260–2307, 3210–3212.
Capture gap: desktop only; no 412×915 (item 8).

## 1 · Channel by channel
**(1) LIGHT — FAIL. Four rigs, no single key.** The map is lit FROM INSIDE: every cobble carries a hot orange line on the edge facing
a magma seam, no external key. The cast is lit by a Blender key at (−3,−4.5,5), the opposite hemisphere. Who carries the lava:
thief YES (b* +40, shadow side goes orange-brown); ghosts NO by construction — `under_warm` is E 110 for ghosts vs 650 for everyone
else (17 % of the world's bounce) and pale peach (1,0.75,0.55) instead of orange (1,0.52,0.22); `ghost-white-2x.png` is a white ghost
one square from open lava with not one warm pixel on its underside. Warden NO, and the ENGINE cools him a second time:
`xlplay.js:701-702` screens every warden sheet with `HUNTER_ART_LIGHT #8e9ab4` at alpha 0.55 — the sheet is brown-gold `#775e4a`,
the board shows pale grey-lilac. A 55 % cool screen added to pass a contrast gate is the single largest cohesion break in the
product, and it is one constant. Rope NO: `xlplay.js:587` lights the dead rope with the same moon at 0.40. There is no moon in this
game. Rims are applied evenly so they read as halo, not lava catching an edge. Four engine tint treatments across five actor classes.

**(2) MATERIAL — FAIL. The gloss landed on the wrong two characters.** Plate = smooth matte painted stone with crisp dark grout on
every cobble. Ghosts are the inverse: soft rubbery volumes fading into the plate, centres paper-white — `hiBody` violet 0.222 / pink
0.239 vs S35's own band 0.006–0.020 (11–12× over), `blobB` 2653/2812 px vs "exactly one blob ≥ 150". Not a specular: a quarter of the
ghost is one blown highlight. Tim's "de kleuren" is mechanically OVER-EXPOSURE. White ghost L 0.775 S 0.305. Thief and warden, the
ones that should be glossy toys, have hiBody 0.000. `warden-caught-2x.png` has a hard white contour down hood and brim (STYLE-FORMULA
bans exactly this).

**(3) PALETTE — FAIL. Three registers.** Lane `#612c41` S 0.385 · lava `#cf2b06` S 0.93 · thief `#b9814f` S 0.63 on-world · warden
`#775e4a` → grey-lilac on board · ghosts S 0.52/0.48/0.61/0.31. After the lava, the four brightest objects on the board are the four
ghosts, fifth the warden, and the hero is the dimmest character; Mario Party puts the player token at the top of that list.
Violet–pink ΔE00 15.9 at 40 px (< 20). Rope `ROPE_LIVE_FILL #ffd166` / core `#fffbe8` is a UI gold, the only yellow in the world.

**(4) SCALE OK, GROUNDING BROKEN.** 27.5 px/cell; thief 29×39, warden 31×44, ghosts ≈31 px, all 106–113 % of a lane — correct.
Shadows: thief alpha 0.42 / size 1.0 / drop 1.18 cells; warden 0.42 / 1.2 / 0.97; **ghost 0.22 / 0.8 / 0.30** while lifted 0.42 cells,
so its shadow sits under its own body and vanishes; rope: none. That table is why the thief stands on the board and the ghosts hover.

**(5) THE ROPE — FAIL, the largest single-object gap.** The cash-out is the least authored thing on screen: at 4× a squarish plate,
a round hole, four studs, a stub — a PADLOCK icon, ≈17 px on a 1568 px board (`ROPE_ART_COIL_CELLS` 1.35, draws ≈0.6). Screen-space,
axis-aligned, a perfect circle on a 60° board. No shadow. Dead state lit by a moon. CASHOUT is HUD chrome: rounded rect, hairline
stroke, Geist webfont, `ctx.shadowBlur`, floating 2.15 cells out at a fixed screen angle, the only typography inside the board.
`xlplay.js:502` records Tim's brief: "style C, basalt+ember, it should be a hanging rope." What shipped is a gold padlock and a UI pill.

**(6) PERSONALITY — FAIL for three of four.** Thief yes. Ghosts: at true size pink and white have no readable eyes; taunt frame 5
is indistinguishable from walking. Warden: specced obsidian, ships pale grey at 1.79:1 vs the lane; the caught frame reads as a grey
envelope; the red visor is the one thing working. Rope: no character at all.

## 2 · The one question: SEPARATE NICE PIECES.
Authored against four light rigs, three colour registers, two edge languages, four engine tint treatments. Against Mario Party: one
warm key, one crisp specular, saturated coloured darks, a hard contact shadow under everything — here the cast is explicitly shielded
from the one warm source (E 110 vs 650).

## 3 · Ranked fix backlog (1, 3, 4b are constants)
1. **Delete the warden's moon screen** → engine: `HUNTER_ART_LIGHT_ALPHA 0.55 → 0` (or re-point at ember `#ff9a52`); he must pass
   1c from the DARK side. Acceptance: 1c green AND drawn warden L ≤ 0.18 (≥ 3:1 vs lane 0.276), b* ≥ 0, rim ≥ +0.10 ember; darkest
   object in `warden-context-1x.png`.
2. **Un-blow the ghosts, let the lava reach them** → Blender: ghost `under_warm` E 110 → 650, colour → (1,0.52,0.22); exposure/key_spec
   back inside S35's band; white off `#cac6c2`. Acceptance: hiBody 0.006–0.020 all four, exactly one blob ≥ 150, white L ≤ 0.75
   S ≥ 0.55, bottom-third b* ≥ +8 with top-third ≤ 0 on every ghost; `ghost-white-2x` underside orange.
3. **One shadow rule** → engine: `GHOST_SHADOW_ALPHA 0.22 → 0.42`, size 0.8 → 1.0, drop 0.30 → 0.90; rope gets a contact shadow.
   Acceptance: every actor on a visible ellipse with identical constants; 13/13 + 68/68.
4. **The rope**: 4a prop builder — basalt+ember HANGING rope with length, matte basalt body, ember seam, no yellow; 4b engine — kill
   `ROPE_DEAD_LIGHT`, re-point `ROPE_LIVE_FILL` at the ember family, draw the coil through the board's projection, CASHOUT as a carved
   basalt plate with an ember-lit engraved word skewed into the board plane. Acceptance: 17 px silhouette reads "rope"; plaque edges
   non-parallel to the canvas; plaque b* within ±8 of the ember family; 7a/7b pass with `deadrope` red.
5. **Violet vs pink ΔE00 ≥ 20** at 40 px, all six pairs.
6. **Faces and a readable taunt at 31 px** → eye scale (≥ 6 % of body, sclera L ≥ 0.90 at 40 px) + taunt amplitude (clip only, never the walk).
7. **The hero camouflages into the lava** (thief H 30 b* +40 inside lava H 10 b* +55): enlarge the cyan glasses (≥ 4 % of body) or
   thief vs lava ≥ 2.5:1.
8. **Re-shoot at 412×915** and re-run 1–7 there.

## 4 · Keep: the thief's material (the family reference), the S35 map grade (do not re-grade), the warden's red visor, S36's glide.
