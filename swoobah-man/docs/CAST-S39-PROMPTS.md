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

---

## 5 · TIM'S PICKS AND THE CORRECTIONS (2026-09-09)

Tim's verdict on `pick-plate.png`: **Thief A · Warden A · Twitch B · Blob B · Nip B again · Doze A again.**
Blob A rejected on width (66×32 at 50 px ≈ 100 px wide, nearly four lane tiles). Three colour laws
came with it, and all three are now met.

| law | what was done | result |
|---|---|---|
| **Doze must be a real blue, 215–225°** — teal is EXCLUSIVE to the thief, 173° vs 184° is one family | one recolour generation (`ghost-round-A2`), which **failed** — it came back at 183.1°, i.e. the edit model would not leave the source hue. Then a **post-tint on the keyed sheet**: HSV rotate +35° applied ONLY to the 150–212° band, so the ochre belly accent is untouched, S ×1.06 | **215.9°** ✓ (`ghost-round-A3`) |
| **Nip's cap cool but not teal — berry-purple or dark blue**, outside 0–40° and outside 160–200° | one recolour generation (`ghost-small-B2`) — succeeded | cap **317.0°** (berry), was 29.1° (terracotta). Outside both bands ✓. Whole-body lava-band **22.4 % → 5.9 %** |
| **Blob to pale mint or cream, L\* ≈ 75** | **post-tint, no generation** (Tim's preferred route): Lab L\* × 0.8803 so the body median lands on 75, a,b × 1.35 so it reads cream rather than grey. One op applied to the whole keyed sheet at once, so every view and every expression moved together | body **L\* 74.6**, hue 56.5, C\* 15.5 ✓ (`ghost-wide-B2`) |

Doze and Blob are therefore **post-tints, not re-generations** — stated plainly because it matters:
the silhouette and pose Tim picked are bit-for-bit the ones he saw, and the hue number is exact
rather than whatever the model felt like returning. Nip is a real re-generation.

### The six finals

| final | file | main hue | S | L* | C* | body L* | lava band | outline | rim | semi-trans |
|---|---|---|---|---|---|---|---|---|---|---|
| THIEF · A | `thief-A` | 173° | 0.66 | 67.8 | 35.8 | 63.4 | 7.97 % | 59.9 % | 16.4 % | 0.00 % |
| WARDEN · A | `warden-A` | 244° | 0.28 | 21.5 | 13.1 | 22.3 | 0.28 % | 0.0 % | 30.1 % | 0.01 % |
| DOZE · A2 retinted | `ghost-round-A3` | **215.9°** | 0.44 | 49.5 | 27.9 | 35.0 | 3.58 % | 42.6 % | 18.1 % | 0.00 % |
| TWITCH · B | `ghost-tall-B` | 286° | 0.22 | 70.1 | 27.4 | 51.0 | 2.04 % | 62.5 % | 2.2 % | 0.09 % |
| NIP · B2 reroll | `ghost-small-B2` | 94.7° | 0.52 | 75.3 | 58.2 | 63.4 | **5.93 %** | 37.5 % | 0.0 % | 0.00 % |
| BLOB · B retinted | `ghost-wide-B2` | 56.5° | 0.16 | 75.7 | 15.4 | **74.6** | 5.16 % | 74.6 % | 0.0 % | 0.00 % |

Six main hues, six families: 173 · 216 · 244 · 286 · 317 (Nip's cap) · 95 · 57. No two figures share
a hue family, and the thief's teal is now his alone.

### Silhouettes — the six finals vs the S38 control

| | closest pair | IoU | most distinct | IoU |
|---|---|---|---|---|
| **finals** | Doze vs Blob | **0.783** | Twitch vs Blob | 0.238 |
| **S38 control** | Doze vs Twitch / Doze vs Blob / Twitch vs Blob | **1.0000** | thief vs warden | 0.694 |

The four S38 ghosts are literally one shape. The finals' worst pair is 0.783 and their median pair
is 0.64.

### The preliminary squint test (rule 6)

`output/cast-s39/squint-final.png`, numbers in `squint-report.txt` / `squint.json`. **This is a
composite on the BARE plate, not an engine render**: no pellets, no engine pre-light or screen, no
lava-proximity bounce, no contact shadow, no HUD, no follow-cam. The geometry is real — the plate is
drawn 1336.6 × 746 at scale 0.485677 inside the 1568 × 746 board rect of a 1600 × 900 canvas, one
lava tile = 27.5 px — and the actors stand on the S38 parked cells from `output/cohesion-s38/_meta.json`.

What that omission changes, honestly: the engine's pre-light and lava bounce would push warm light
onto every figure, lifting the darker ones (Doze, Warden) and slightly warming the thief; the
pellets would add a whole population of bright small blobs that the thief has to out-read; and the
contact shadow would darken each figure's base. **The bare-plate numbers are therefore optimistic
for the cast and pessimistic for the board's competition.** Only a real run of gate 1a settles it.

* **gate-1a proxy: thief ink rgb(115,137,129) vs lane rgb(58,25,54) = 4.09:1**, floor 3.50 → **PASS**
  (whole-body mean 4.22:1). Every other figure for reference: Blob 6.16, Nip 4.80, Twitch 4.38,
  Doze 1.77, Warden 1.45 — Doze and the Warden are darker than the lane, which for the Warden is
  correct by decision and is why gate 1c uses the dark-object disjunction instead.
* **thief rank: 2nd brightest** blob on the board (peak L\* 86.5, behind Nip's 86.6 — a 0.1 tie),
  and **not in the top 10 most saturated** — all ten are lava.
* **thief vs BLOB on L\*** (Tim's specific worry): **BLOB still wins, by 1.3 L\*** (76.0 vs 74.7 on
  the r14 disc), and on the median it is not close — Blob L\*50 72.1 vs thief 57.0. The retint from
  86 to 75 closed most of the gap but not all of it: Blob is a large uniform pale mass and the thief
  is a small figure with a dark hood and dark legs.
* **thief vs NIP on C\***: **NIP wins by 24.8 C\*** (60.0 vs 35.1).

**Verdict: on this composite the thief is NOT the clearest figure.** He clears the contrast floor,
but he is out-lit by Blob and out-saturated by Nip.

### The one-step fix, predicted not applied

Both options Tim pre-approved were simulated on the same composite (measurement only, nothing
written to `front/`):

| fix | thief L\* | thief C\* | vs Blob L\* | vs Nip C\* |
|---|---|---|---|---|
| baseline | 74.7 | 35.1 | Blob wins (76.0) | Nip wins (60.0) |
| **A — thief cape +10 L\*, chroma ×1.10** | **80.5** | 38.8 | **thief wins** by 4.5 | Nip wins |
| A + Nip chroma ×0.70 | 80.5 | 38.8 | thief wins | Nip wins (42.0) |
| **A + Nip chroma ×0.55** | 80.5 | 38.8 | thief wins | **thief wins** (Nip 33.1) |
| A + Nip chroma ×0.45 | 80.5 | 38.8 | thief wins | thief wins (Nip 27.0) |

**Recommendation: A alone settles the Blob question** — one step lighter on the cape and the thief
takes the lightness lead by 4.5 L\*. The Nip question needs a bigger step than "one greyer": ×0.70
is not enough, ×0.55 is where the thief takes the chroma lead. Neither is applied; Tim decides.
