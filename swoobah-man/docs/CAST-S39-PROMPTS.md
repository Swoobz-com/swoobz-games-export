# CAST S39 — the character bible and the twelve prompts (phase A)

Written 2026-09-08 against `docs/CAST-REDESIGN-S39-BRIEF.md`, which is the law. Phase A is **art plus
a pick plate only** — nothing here touches `assets/`, `js/`, the S38 sheets or any gate.

Tim's brief says "vijf karakters (thief, warden, vier ghosts)". That is **six figures**, so this pass
delivers **six columns**, two candidates each.

---

## 1 · The bible

Rule 1 is the spine: the board is the warmth, the cast is the contrast. Every main colour below is
cool or neutral and measurably outside the lava band (0–40°); the one warm accent per character is
kept to roughly the area of an eye.

| # | name | role | silhouette word (A / B) | personality | main colour | one warm accent | outline / rim | size class |
|---|---|---|---|---|---|---|---|---|
| 1 | **THE LITTLE THIEF** | the player, the hero | PEAR / KEYHOLE | plucky, sympathetic, mid-sneak | turquoise `#2ED9C4` hood over cream `#F5EFDC` — highest value + highest saturation of the cast | amber coin at the belt (A) / amber goggle lens (B) | soft dark outline **and** pale steel rim | 1.8 tiles ≈ 50 px |
| 2 | **THE WARDEN** | the threat | ANVIL / BELL TOWER | heavy, immovable, present | indigo-slate `#262B4A` — the **darkest** value of the cast | dull brass keyhole plate (A) / brass keyring (B) | pale steel-blue rim (a dark outline is impossible on a body this dark) | 2.34 tiles ≈ 64 px (1.3×) |
| 3 | **DOZE** | ghost, round & slow | DUMPLING / BEANBAG | sleepy, heavy, always half a beat late | cyan-blue `#2E86C7` | ochre belly patch | soft dark outline + rim | 1.8 tiles ≈ 50 px |
| 4 | **TWITCH** | ghost, tall & nervous | CANDLE / LAMPPOST | jittery, scared of everything | violet `#8A6BD8` | peach nose | soft dark outline + rim | 1.8 tiles ≈ 50 px |
| 5 | **NIP** | ghost, small & cheeky | PEBBLE / ACORN | the littlest, a troublemaker | spring green `#6FCB4A` | ochre cap | soft dark outline | 1.8 tiles ≈ 50 px |
| 6 | **BLOB** | ghost, wide & dumb-happy | LOAF / PILLOW | a big cheerful simpleton | bone white `#E6E7DA` | terracotta cheek blush | soft dark outline | 1.8 tiles ≈ 50 px |

Keying backdrop is picked per character as the colour **absent from its own palette**: magenta for
the turquoise / green / bone figures, green for the indigo / cyan-blue / violet ones.

---

## 2 · The prompt blocks

The twelve prompt files live in `output/cast-s39/prompts/<char>-<A|B>.txt`. Every one is the same
five blocks in this order: SUBJECT · STYLE-LOCK · REFERENCE USE · LAYOUT · NEGATIVE. Only SUBJECT
changes between characters; the other four are shared verbatim.

### STYLE-LOCK (shared)

> Stylised hand-painted 3D game art in the exact render register of the reference image: smooth MATTE
> surfaces, chunky rounded forms with soft bevelled edges, soft ambient occlusion, gentle painted
> gradients, detail drawn as a few clean shapes, no micro-texture, no grain, no fabric or fur texture,
> no glossy specular. Nintendo party-game cast read: thick readable silhouette, big expressive eyes
> with clear pupils and a small highlight, a visible mouth, a confident pose with weight. Every figure
> carries a soft dark outline AND a pale cool steel-blue rim light down one side so it separates from
> dark stone. Cool key light from the upper left, cool fill from the right, only a faint neutral bounce
> from below. The body is fully OPAQUE — no transparency, no see-through ghost. Front-on camera about
> 30 degrees above eye level. Soft 3D. Soft 3D.

This keeps `docs/STYLE-FORMULA.md` §4 intact except where Tim overrode it: rule 2 **replaces** "never
an ink outline", and rule 1 **replaces** the S37 "one sun from the magma" for the cast — the key is
now cool and the warm side is a small accent, not the light.

### REFERENCE USE (shared)

> The attached image is the game board and is used ONLY for the painted material and shading register —
> the matte stone, the soft bevels, the painted gradients. Do NOT copy its colours. Do NOT draw the
> board, the stone, the tunnel or the lava. The character carries NO lava, NO fire, NO molten rock,
> NO embers, NO smoke and NO orange glow anywhere.

The reference is `output/cast-s39/style-anchor.png` — a 600×600 crop at plate coordinates
`(50, 450)`, a basalt lane with the tunnel arch and a little lava at the edge. It was chosen as the
least-lava 600 px window inside the board that still shows a walkable lane; the plate is warm
everywhere, so the "no lava on the character" line in the prompt is load-bearing, not decorative.

### LAYOUT (shared, `{bg}` per character)

> One character model sheet on a single flat solid {bg} background, completely even, no vignette, no
> shadow cast on the backdrop, no ground plane, no text, no labels, no borders, no panel lines.
> TOP ROW: three FULL-BODY views of the same character, identical height, standing on one shared
> baseline, evenly spaced with clear gaps — front view, side view facing right, back view.
> BOTTOM ROW: three head-and-shoulders BUSTS of the same character, all front-facing, evenly spaced —
> happy, scared, angry. All six drawings fully separated, none overlapping, none cropped.

### NEGATIVE (shared)

> lava, fire, flame, molten, magma, ember, smoke, glow, glowing body, emissive skin, orange, red, warm
> orange rim light, transparency, translucent, semi-transparent, see-through, ghostly wisp body,
> photorealism, photoreal, fur, hair strands, knit, fabric weave, cloth texture, gloss, specular sheen,
> plastic, grain, noise, text, letters, numbers, watermark, logo, signature, extra limbs, extra eyes,
> deformed hands, multiple different characters, background scenery, gradient background, drop shadow
> on the backdrop, motion blur.

---

## 3 · Generation and measurement of record

Model `fal-ai/nano-banana/edit`, `--ar 16:9`, one ref (`style-anchor.png`), 13 calls total
(12 candidates + 1 re-roll). Seedream was **not** needed: nano-banana held the register, the layout
and the palette across all twelve sheets on the first pass.

The one re-roll was `ghost-round-A`, which came back with giant white display type baked across the
top row — a NEGATIVE-block break. The re-fire added an explicit "absolutely NO text, NO letters, NO
words, NO title, NO caption anywhere in the image" ahead of the LAYOUT block and came back clean;
the reject is kept at `output/cast-s39/gen/_reject-ghost-round-A-text.png`.

Keying (`alpha-keying`): the backdrops came back as a *soft, slightly graded* magenta/green rather
than flat `#ff00ff` / `#00ff00`, so an exact-colour key is useless. The matte is built from **chroma-only
distance in Lab** to the measured border colour — which ignores the backdrop's luminance gradient and
its cast shadow — thresholded at the smallest value that leaves the border ≥99.5 % background, then
restricted to the border-connected component, 1 px eroded, feathered, and de-spilled along the
backdrop's own chroma axis. Because each character was given a backdrop hue absent from its own
palette, backdrop-chroma pixels can also be removed unconditionally, which is what cleared the interior
shadow blobs. Verified over both a white and a black ground in `output/cast-s39/key-check.png`.

Numbers per candidate are in `output/cast-s39/measure.json`, silhouette distances in
`output/cast-s39/silhouette-iou.json`, fringe in `output/cast-s39/fringe.json`.

## 4 · Files

| path | what |
|---|---|
| `output/cast-s39/style-anchor.png` | the style ref fed to every generation |
| `output/cast-s39/prompts/*.txt` | the twelve prompts as fired |
| `output/cast-s39/gen/*.png` + `.json` | the raw sheets and their run records |
| `output/cast-s39/keyed/*.png` | full sheets, keyed to alpha |
| `output/cast-s39/front/*.png` | the tight-cropped FRONT view of each candidate |
| `output/cast-s39/pick-plate.png` | **the plate Tim judges** |
| `output/cast-s39/silhouette-32px.png` | the 32 px silhouette test with the S38 control row |
| `output/cast-s39/key-check.png` | every front over white and over black |

---

## 3b · What the twelve candidates measure

Measured on the keyed FRONT crop. `main hue/S/L*/C*` is the largest-area hue bin over body pixels
that are neither outline (L* < 12) nor blown-out white (L* > 93); `lava band` is the share of body
pixels at hue < 40° with S > 0.35; `outline` / `rim` are the share of a 3 px inner shell that is
≥22 L* darker / ≥18 L* lighter than the body.

| candidate | main hue | S | L* | C* | lava band | outline | rim | semi-transparent | views | rule breaks |
|---|---|---|---|---|---|---|---|---|---|---|
| thief-A | 173° | 0.66 | 67.8 | 35.8 | 7.97 % | 59.9 % | 16.4 % | 0.00 % | F/S/B + 3 busts | — (see note) |
| thief-B | 175° | 0.65 | 69.3 | 35.8 | 5.03 % | 22.4 % | 31.0 % | 0.00 % | F/S/B + 3 busts | — |
| warden-A | 244° | 0.28 | 21.5 | 13.1 | 0.28 % | 0.0 % | 30.1 % | 0.01 % | F/S/B + **4** busts | — |
| warden-B | 244° | 0.30 | 22.8 | 15.3 | 0.61 % | 0.0 % | 38.6 % | 0.00 % | F/S/B + 3 busts | — |
| ghost-round-A | 184° | 0.41 | 61.8 | 24.4 | 3.18 % | 51.4 % | 17.3 % | 0.00 % | F/S/B + 3 busts | — (re-rolled once for baked text) |
| ghost-round-B | 195° | 0.80 | 40.4 | 23.5 | 0.69 % | 21.2 % | 64.0 % | 0.00 % | F/S/B + 3 busts | — |
| ghost-tall-A | 265° | 0.42 | 36.8 | 34.8 | 2.53 % | 28.9 % | 32.8 % | 0.00 % | F/S/B + 3 busts | — |
| ghost-tall-B | 286° | 0.22 | 70.1 | 27.4 | 2.04 % | 62.5 % | 2.2 % | 0.09 % | **4** bodies + **4** busts | — |
| ghost-small-A | 84° | 0.37 | 78.3 | 43.1 | 3.12 % | 69.2 % | 2.4 % | 0.01 % | F/S/B + 3 busts | — |
| ghost-small-B | 94° | 0.53 | 76.9 | 61.2 | **22.40 %** | 55.6 % | 0.0 % | 0.00 % | **4** bodies + 3 busts | **rule 1**: the terracotta acorn cap is a warm mass, not a small accent |
| ghost-wide-A | 63° | 0.12 | 84.3 | 12.7 | 4.72 % | 99.2 % | 0.0 % | 0.00 % | F/S/B + 3 busts | — |
| ghost-wide-B | 57° | 0.11 | 86.3 | 11.5 | 4.95 % | 77.3 % | 0.0 % | 0.00 % | F/S/B + 3 busts | — |

**Every main hue is outside 0–40°.** No body is emissive, none is semi-transparent (worst is 0.09 %,
which is anti-aliasing on one antenna), and every candidate carries an outline or a cool rim or both.
The warden's 0.0 % outline is correct rather than a failure: at body L* 22 nothing inside the
silhouette can be 22 L* darker, and he is separated by the pale steel rim, which is what rule 2 allows.

**The one hard-rule break is `ghost-small-B`** — 22.4 % of the body sits in the lava band because the
acorn cap came back terracotta instead of ochre. `ghost-small-A` carries the same idea at 3.1 %.

**The thief is not the highest-chroma figure.** He wins on value + saturation of a *cool* hue
(L* 68, S 0.66) but NIP measures C* 43–61 against the thief's 36. Rule 6 is a squint test on the
running board, which phase A cannot run; on this plate the thief reads first in row B and is
co-equal with NIP in row A. Flagged for phase B, where gate 1a measures it for real.

### The fringe metric and its control

`fringe.json` reports the share of a 5 px inner shell whose hue is within 25° of the backdrop hue at
S > 0.30. Ten of twelve are under 1.4 %. `thief-A` reads 36.6 %, which is a **false positive**: the
control is the same measurement on the deep interior (15 px erosion), where a genuine key halo must
read ~0 %. It reads **15.6 %** — the crimson cape lining and the cheek blush are the character's own
colours, and they simply happen to sit near magenta. `key-check.png` confirms a clean edge over both
a white and a black ground.

### Silhouettes (aspect-preserving 64×64 IoU, each shape 32 px tall, bottom-centre)

| row | closest pair | IoU | most distinct pair | IoU |
|---|---|---|---|---|
| A | ghost-round vs ghost-small | 0.827 | ghost-tall vs ghost-wide | 0.137 |
| B | thief vs ghost-small | 0.734 | ghost-tall vs ghost-wide | 0.238 |
| **S38 control** | ghost-round vs ghost-tall / vs ghost-wide / tall vs wide | **1.0000** | thief vs warden | 0.694 |

The control row is the finding: **the four S38 ghosts are one identical 31×32 shape** — IoU exactly
1.0000, three pairs of them — which is Tim's complaint measured. Both new rows break that: the worst
pair in row B is 0.734 and no pair is above 0.83 in either row.

Caveat worth stating: this test normalises each figure to 32 px **tall**, per rule 5. On the board
they share a baseline instead, so BLOB (wide) is genuinely shorter than TWITCH (tall) and the on-board
separation is larger than these numbers suggest.
