# SWOOB KENO: theme bible + grammar (round 3, tropical pirate harbour) · 2026-09-18

Supersedes the night-time low-poly naval bible. Tim rejected that pack today:
"wordt niet echt een hele game, moet levendiger worden, samenkomen, de schepen zien er niet mooi uit,
je mag meer veranderen". He then picked, from thirteen direction mockups, the BLEND of
`art/directions/d01.jpg` (tropical harbour at midday: turquoise lagoon inside a timber fort, palms,
bronze cannons on wooden bastions, colourful sail boats on plank raft tiles) and
`art/directions/d02.jpg` (pirate cove at sunset: stone fortress, torches and lanterns, galleons,
treasure chest, barrel-lid tiles). The gameplay brief is unchanged: picks are boats, four corner
emplacements fire the moment a drawn ball hits one of YOUR picks, ship tier by bet band, emplacement
count by RANK, a NO-GRAPHICS toggle, both modes equally smooth.

Measured board rects (artotty, `art/gen/REVIEW-artotty.md` §1, and they are the only rects any
intrusion number may be quoted against):
desktop **(448,113)–(969,403)** of 1440×900, cells **58×51 CSS** ·
phone **(40,137)–(1042,1714)** of 1082×2402 @ DPR 2.625, cells **188×162 device**, top row at
**5.7 %** of height. Throughout this file **L = 8-bit luma (0–255)**, not CIE L*, same convention as
round 2. The DS cell face `--surface-3` `#1b2028` is **L 31** and fully opaque.

## 0. TIM'S RULINGS OF 2026-09-18 (evening) — these OVERRIDE anything below that contradicts them

Verbatim: "kunnen we anders naar D gaan ik vind de top down wat leuker en de game geeft mario party vibes af dus dit is
toch wel unique goeie topdown ik denk wel dat als we de boten op deze manier erin zetten dat het super vet is als de
dolfijn kan springen uit het water smooth tentacel kan bewegen echt een levendig omgeving geven".

1. **Style anchor = `art/directions/d14.jpg`** (blend D): MIDDAY, polished 3D-stylised render (Supercell / Playrix /
   Mario Party register), camera TOP-DOWN three-quarter, the board flat IN the lagoon as a raft deck, chunky boats.
   §2 "painted-stylised, NOT low-poly" is superseded: the register is *stylised 3D render*, soft global illumination,
   one sun, chunky proportions, NO hard low-poly facets (that is what he rejected in round 2) and NO photoreal.
   §4b is answered: MIDDAY. The band rule of §4 stands (board = darkest resting mass inside the band, mean L <= 58,
   max 120, std-dev <= 22, painted as the deep channel); at midday it is the hardest version to paint, so it is a GATE
   on every backdrop candidate, not a hope.
2. **Ambient life is a REQUIREMENT, not noise.** §6's "NEVER moves" list is overruled for the OUTER frame: a dolphin
   that arcs out of the water smoothly (Spine arc + procedural splash, clocked, period const), a kraken tentacle that
   sways (Spine chain, oscillate, never touching the board), palms that sway, flags that flutter, gulls that cross.
   Rules that still hold: all of it OUTSIDE the playfield band, every period a module const, nothing keyed to money or
   to the round outcome (RG-C5), nothing that reads as a celebration when nothing was won (anti-LDW), and the whole
   layer lives on the graphics canvases so the NO-GRAPHICS mode has none of it (§7). The "one named breathing element"
   becomes "one named breathing SET" with a fixed roster and a perf budget: P95 <= 16.7 ms at 4x throttle in both modes.
3. **The boats are placed the way d14 places them**: sitting on the raft tile, seen from the same top-down camera as
   the lagoon, one sun, with a cast shadow on the deck.
4b. **§4 band rule AMENDED after round 3 (Fable, on the montage):** "deep channel, mean L <= 58" produced a black
   rectangle under the board in a bright lagoon = the board does NOT come together. For the D look the board's
   substance is the RAFT DECK painted in the plate (timber L 80-115, low plank frequency), cells opaque coal on top;
   see `docs/ART-BUILD-SPEC-R3.md` section 7 for the amended gate. The old channel numbers are void.
4. §5 refusals of dolphin / kraken / parrots are withdrawn to the extent of ruling 2. The skull PLAY button, jolly-roger
   glyphs and baked-in chrome stay refused: the DS owns the chrome.

## 1. One sentence (escapism test, LAW 0b)

A working pirate harbour in a tropical lagoon: your picks are boats moored on a timber raft deck in
the middle of the water, and the bronze cannons on the fort's four bastions open fire the instant a
drawn ball hits one of yours. A PLACE to be in, with weather and a time of day, not a task and not a
joke.

Escapism test: the player is INSIDE a harbour that would still be there if they stopped playing.
Novelty: keno where the board is a raft deck in a real place and the celebration comes from OUTSIDE
the board (the fort shoots at it). No top-10 keno does this.
Discomfort census: toy-piracy at the fort-and-cannon level. No gore, no corpses, no skulls, no
slavery, no colonial framing, no politics, no religion, no people at all. Market-lock: none.

## 2. Register: painted-stylised, NOT low-poly

Hand-painted 2D illustration: soft-edged forms with real value modelling inside them, warm bounce
light in the shadows, brush texture on wood and stone. Evidence: both mockups Tim picked are
painted. d01's bastion planks have grain and a wet dark waterline; d02's stone has weathering
streaks and lantern bounce on the mortar. Neither has a single flat facet, and the low-poly pack he
rejected had nothing else.

To HOLD: one readable silhouette per object; three to five value steps per material plus a
warm bounce; real cast shadows (an object without a shadow does not float here, it looks pasted);
painted depth by ATMOSPHERE, not by fog wash (far fort desaturates and lifts toward the sky colour).
To REFUSE: flat-shaded facets and hard polygon edges; photoreal water and photoreal timber;
3D-render specular plastic; cartoon outlines (d01 has none and must not gain any); bloom, lens
flare, sparkle dust, confetti. Anything that reads as "a 3D asset rendered against a painting".

The DS chassis (coal glass, hairlines, volt, gold, Anton / Geist Mono) stays exactly as it is. The
art lives BEHIND and AROUND the board, plus ONE new layer: a painted raft deck registered under the
grid so the DS gutters show wet plank instead of coal (§5). The art never touches the chrome.

## 3. Palette: 8 families, one job each

| family | hex | the one job |
|---|---|---|
| coal | `#07090d` | DS ground and the cell face; stays the DS's, the art never repaints it |
| volt | `#00F0FF` | the player only: pick outline, YOUR boat's lantern, hit flash |
| gold | `#f0b542` | money only: THIS ROUND, win plate, the 10x+ rung |
| lagoon turquoise | `#2fb5b0` | open water in the OUTER frame; the colour the game is remembered by |
| deep channel | `#12494f` | the water UNDER and one cell around the board (§4); never used outside the band |
| sun-bleached timber | `#c69a62` | fort, bastions, raft deck, hulls; the dominant surface by area |
| bronze | `#7f8f5c` | the cannons and every metal fitting; the ONLY green-metal in the frame |
| sail cream | `#efe3c8` | canvas, surf foam, gull; the brightest painted value that is not the sun |
| torch orange | `#ff8a3d` | muzzle fire and lantern flame ONLY, always short-lived or tiny |
| sunset violet | `#6a5a8e` | far mountains and upper sky only; never touches water or wood |

Blood `#ff5d5d` stays receipt-only. Nothing else gets to be a colour. Torch orange and gold are the
two most load-bearing signals in the frame and they must not be adjacent at rest: a lantern never
sits inside the money strip's optical neighbourhood.

## 4. Luminance ladder (assembled, mean L per layer)

| layer | mean L | ceiling |
|---|---|---|
| upper sky / far mountains | 120–175 | max 210 outside the band |
| fort, bastions, palms (outer frame) | 85–130 | none |
| open lagoon (outer frame) | 100–150 | sun glitter allowed, max 235, OUTSIDE the band only |
| **playfield band** (board rect dilated one cell) | **≤ 58** | **max 120, std-dev ≤ 22** |
| raft deck visible in the DS gutters | 60–90 | max 130 |
| DS cell face (given) | 31 | opaque, contributes 0 % sea |
| boats at rest | 70–110 hull | volt lantern ≤ 148 brightest channel |
| muzzle flash | 190 peak, ≤ 3 frames | additive-capped |

**The daylight equivalent of the old L ≤ 30 rule.** Round 2's sea rule was written for a night
plate, where "the board cells stay the brightest resting objects" was literally achievable. It is
not achievable at midday: the cell face is L 31 and a real turquoise lagoon is L 140. Raising the
cell is not an option, the chassis stays. So the rule keeps its FUNCTION and flips its polarity:

> Inside the playfield band the board is the DARKEST resting mass and the brightest thing in the
> band is the player's own volt pick-glow and the gold ring. Outside the band the world may be as
> bright as it likes. The band's mean L ≤ 58, max L ≤ 120, std-dev ≤ 22, and no painted object may
> cover more than 10 % of any single cell.

Justification, three parts. (a) Physics, so it is not a scrim: the middle of a harbour is the
DEEP CHANNEL, and deep water at an oblique viewing angle reads two to three stops under the
shallows in every real reference and in d02 itself. The fort also casts across it. The darkening is
painted as a depth gradient with a visible shoal-to-channel transition, never as a vignette or an
overlay. (b) Figure-ground: at L 31 against a band at L 58 the board reads as a solid slate
object on water, separation 27; against a band at L 140 it reads as a hole punched through the
painting. (c) Frequency, not contrast, is the real threat. artotty measured worst-case text
contrast at **6.54** against a WCAG AA bar of 4.5 even over the worst intrusion, because the cell is
opaque: legibility is NOT the risk. The risk is sun glitter and torch flicker ticking at high
frequency a few pixels from a 44 px glyph. That is what `std-dev ≤ 22` and `max L ≤ 120` buy, and
it is why no specular highlight and no flame is permitted inside the band at any brightness.

## 4b. THE ONE OPEN QUESTION FOR TIM: the light

d01 is **midday**, d02 is **sunset**. They cannot both be true and the choice sets every number
above. One question, three answers:

- **MIDDAY (d01 as painted).** Cost: the band has to drop ~85 L below the surrounding lagoon, which
  is the hardest version of §4 to paint honestly and the one most likely to read as a dark rectangle
  laid over a bright picture. Torches and lanterns from d02 lose their motivation entirely. Gain:
  the most colour, the most "levendig", and the most distinct from every dark casino keno on the
  market.
- **GOLDEN HOUR (recommended, the true blend).** Low warm sun from screen-left. Cost: none
  structural. The ladder falls out of the physics for free: shallows stay turquoise, the channel
  under the board sits naturally at L 50–60 in the fort's long shadow, and there is one sun glitter
  path which we route to the OUTER frame. Gain: d02's torches and lanterns are motivated, bronze
  reads, sail cream pops, sunset violet lives in the upper sky where it cannot touch water or wood.
- **SUNSET (d02 as painted).** Cost: the whole sky goes gold-orange, so gold stops meaning money and
  torch orange stops meaning gunfire. That is two of our three signal colours losing their monopoly
  in one decision, and RG-C5's readability argument goes with them. Gain: the most atmosphere and
  the strongest silhouettes.

Nothing in §5 is generated before Tim answers this.

## 5. Inventory: what gets made, by which tool

| class | asset | tool | notes |
|---|---|---|---|
| backdrop 16:9 | harbour plate, desktop framing: fort left + right, lagoon centre, horizon at ~22 % | fal nano-banana-pro, style-lock §8 | 3 candidates; measure the band against the REAL desktop rect |
| backdrop 9:16 | **authored natively, not cropped.** Board occupies 5.7 %–71.4 % of the height, so the only free real estate is the bottom 28.6 % and a 5.7 % sky sliver | fal nano-banana-pro, 9:16 | 3 candidates; last round's cover-fit crop left the gun at mean alpha **0.019** |
| raft deck | one painted plank deck registered to the board rect, cells punched out, wet waterline + cast shadow, visible only in the DS gutters and the 4 px cell inset | fal, then registered + masked in Python | this is the "samenkomen" asset: it is what makes the board part of the harbour instead of a panel on top of it |
| emplacement | bronze cannon on a timber bastion, painted INTO the plate (one substance, one light). Desktop: four corners. **Phone: a foreground gun deck across the bottom, firing UP into the board**, because the phone has no side room | fal (in-plate) | a separately generated gun registers at IoU 0.77 and jumps on the first recoil |
| cut gun | the barrel + carriage CUT from the plate as its own layer, hole inpainted behind it | `art/gen/cut_gun.py` lineage | recoil moves the cut layer, never a new asset |
| boats, 3 tiers | T1 open dinghy, patched cream sail, bare timber (bet ≤ 1.00) · T2 two-masted sloop, striped sails, painted hull, swivel gun (≤ 10.00) · T3 three-masted galleon, dark sails with gold trim, lit stern lanterns (> 10.00) | fal, one camera, one sun, idle + lit sheet each | **tier reads as MAST COUNT first, hull length second**; a countable thing survives 58×51 px; size alone did not |
| FX atlas | muzzle flash (3 frames), shell (1), splash ring (4), wake (2) | procedural numpy/PIL in palette | a diffusion model cannot make an alpha shoulder; this stays procedural forever |
| fire beat | cannon recoil + barrel smoke | Spine, on the cut gun layer | frozen before any wiring (§9 LAW 0) |
| ceremony | none new. **The cannons ARE the ceremony.** | none | RG-C5: identical per hit, every time |
| radar | PARKED. It was a night-instrument idea and it does not exist in a daylight harbour | none | if a meter is wanted later it is a harbour-master's chalkboard, not a radar |

## 6. Motion doctrine (what moves, and what NEVER moves)

- Ball lands on YOUR boat → within one frame the nearest cannon fires: recoil (Spine, 6 frames,
  out-back), muzzle flash (3 frames additive), shell arc to the cell (Canvas2D tween, 240 ms
  out-expo), splash ring at the cell + volt lantern on. Ball lands on a non-pick → a small wake
  ripple only, no fire.
- Emplacement COUNT keys to RANK (steady lifetime accrual): rank 0–2 one cannon, 3–5 two, 6–8 three,
  9+ four. NOT to autoplay rounds: session-indexed escalation is the banned shape; rank gives the
  same "the harbour grows as I play" feel and is the sanctioned channel.
- Ship tier keys to the BET BAND: the boat changes, nothing else does. Same hit, same fire, same
  timing at every tier.
- RG-C5: every fire / flash / splash duration is a module const; a 100x round fires the same shots
  as a 0.98x round; the ONLY value-gated thing stays the existing named 10x+ shake.
- Anti-LDW holds: a sub-stake return gets its hits' fire (that is a factual "a ball hit your boat",
  not a celebration of the ROUND) but no plate, no sting, no flourish. Payout < wager is a loss and
  nothing lights.
- ONE named breathing element: the surf line along the near shore, period const ≈ 3.2 s, sail cream,
  additive-capped, and entirely OUTSIDE the playfield band.
- Backdrop drift: one slow translate ≤ 4 px/s, no per-frame allocation.
- NEVER moves: palm fronds, flags, torch flames, gulls, water inside the band. Anything that moves
  near the numbers is either a signal or noise, and none of those are signals.

## 7. The NO-GRAPHICS toggle (architecture, must be equally smooth)

- `graphics: 'full' | 'clean'` persisted in the store; a pill in the money-strip icon row.
- FULL: `<canvas id="harbour">` behind `.cabinet` (backdrop drift + surf), the raft deck as a
  registered layer under the grid, `<canvas id="fx">` above the board (shells, flashes, splashes),
  cannon `<div>`s running Spine-exported sheets, boat sprites drawn INTO the cells as a
  background-image on `.cell.picked` with the number always on top.
- CLEAN: both canvases `hidden`, deck `hidden`, cannons `hidden`, cells as today. Nothing else
  changes: same round.js, same motion.js tweens, same DS chrome. The toggle is a class on `<html>`;
  game code never branches on it except to skip the fx calls (one `if (gfx)` at the three sites).
- "Equally smooth" gate: 4× CPU throttle, P95 frame ≤ 16.7 ms in BOTH modes, at 412×915 and
  1440×900. The fx layer must never make clean mode slower; in clean mode it is not in the DOM.

## 8. Style-lock string (verbatim on every fal generation)

"hand-painted 2D game illustration, digital gouache, painterly brush texture on timber and stone,
soft-edged forms with real value modelling, warm bounce light in the shadows, tropical pirate
harbour, turquoise lagoon, sun-bleached timber fort and bastions, bronze cannons, cream canvas
sails, <LIGHT PER §4b>, clean readable silhouettes, no text, no UI, centred"

NEGATIVE: "low-poly, flat shaded, faceted, polygon, 3D render, octane, photoreal, glossy plastic,
cel outline, black outline, lens flare, bloom, god rays, confetti, particles, sparkles, dust motes,
text, numbers, letters, logo, watermark, signature, UI, buttons, HUD, health bar, skull, jolly
roger, kraken, tentacle, monster, dolphin, parrot, bird flock, person, face, hands, crowd, gore"

## 9. Order of work (LAW 0: freeze rigs before wiring)

0. **Tim answers §4b.** Nothing is generated before that.
1. Backdrop 16:9 + backdrop 9:16 (fal) → measure the band against the REAL rects → composite under
   the live board → look at it on a phone before anything else.
2. Raft deck → register to the board rect, punch the cells, measure the gutter L.
3. Emplacements in-plate → cut the gun → inpaint behind it → headroom + silhouette gates.
4. Three boat tiers → mast-count legibility test at 58×51 and at 188×162 device.
5. FX atlas (procedural) → Spine fire beat on the cut gun → gateotty verify → **FREEZE**.
6. Only now: wire the toggle and the three fx call sites → animotty against the frozen rig.
7. Perf gate both modes → artotty + swoobz-cohesion-gate + jesse ("do the cannons shoot when a ball
   hits my boat?") → swoobz-rg-c5-qa on the bet-tier and rank-cannon rules.

## 10. Budget (ask once)

fal nano-banana-pro: backdrop 3 cands × 2 aspects = 6 · raft deck 2 · emplacement variants 2 · boats
3 tiers × 2 cands = 6. ≈ 16 generations ≈ $4–6. Retakes ≈ +$3. Procedural FX, Python registration,
Spine: 0 credits. **Total ≈ $9.**
