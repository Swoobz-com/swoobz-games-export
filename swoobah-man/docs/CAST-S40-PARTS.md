# CAST S40 · PHASE 0 + PHASE 1 — the art input for the Spine rigs

Written 2026-09-09 against `docs/RIG-S40-BRIEF.md`. Phase 0 and Phase 1 only; rigging is another
agent's job. Nothing was written to `assets/` or `js/`.

---

## PHASE 0 · route 1 on the thief

Tim's decision: cape +10 L\*, chroma ×1.10, Nip unchanged. Applied as one post op on the KEYED
thief-A sheet, restricted to the teal band (hue 150–200°, S > 0.25) so only the hood and cape move
and the cream face, the dark boots and the amber coin stay exactly as picked. The teal band is
53.1 % of his body.

| | main hue | S | L\* | C\* | body L\* | lava band |
|---|---|---|---|---|---|---|
| thief-A (before) | 173.0 | 0.66 | 67.8 | 35.8 | 63.4 | 7.97 % |
| **thief-A-r1 (after)** | 172.7 | 0.64 | **78.5** | **40.3** | 69.8 | 8.01 % |

Files: `output/cast-s39/keyed/thief-A-r1.png`, `output/cast-s39/front/thief-A-r1.png`.

### The squint composite, re-run — `output/cast-s39/squint-final-r1.png`

| measured on the r14 disc | before | **after route 1** |
|---|---|---|
| thief L\*90 | 74.7 | **80.5** |
| thief vs BLOB on L\* | Blob wins by 1.3 | **THIEF wins by 4.5** |
| thief L\* percentile on the board | 99.9 % | **100.0 %** |
| thief vs NIP on C\* | Nip by 24.8 | Nip by 21.2 |
| gate-1a proxy (ink vs lane rgb(58,25,54)) | 4.09:1 | **4.60:1** (body mean 4.91:1) |

The thief is now the brightest figure on the board and the top row of the disc table. He is still
out-saturated by Nip, which route 1 was never meant to fix. Same caveat as before: this is a
composite on the bare plate — no pellets, no engine pre-light, no lava bounce, no contact shadow —
so only a real gate run settles rule 6.

---

## PHASE 1 · views and parts

### Views — no generation needed, and that is the point

The S39 sheets were generated with **front / side-facing-right / back on one baseline in one
canvas**, so all three views already exist in the exact style, canvas and baseline the rig needs,
and they are pixel-for-pixel the art Tim approved. Regenerating them would have risked drift from
the picked figures for no gain, so the views are **sliced from the approved sheets**:

| figure | sheet | front | side | back | note |
|---|---|---|---|---|---|
| thief | `thief-A-r1` | [0] | [1] | [2] | |
| warden | `warden-A` | [0] | [1] | [2] | |
| doze | `ghost-round-A3` | [0] | [1] | [2] | side **mirrored** — it faced left |
| twitch | `ghost-tall-B` | [0] | [2] | [3] | 4-body row; [1] faces left, [2] faces right |
| nip | `ghost-small-B2` | [0] | [2] | [3] | 4-body row; [1] faces left, [2] faces right |
| blob | `ghost-wide-B2` | [0] | [1] | [2] | |

Twitch's row arrived welded into one blob by the drawn ground line and was split on empty columns,
the same defect and the same fix as in S39.

### Parts — the exploded-sheet test, and why segmentation won

One exploded parts sheet was generated as the brief required
(`output/cast-s40/_test/thief-front-parts.png`). **The model can draw exploded parts** — it returned
body, head, eyes-open, eyes-closed, mouth, mittens, boots, pouch, hood and cape, and it drew closed
lids unprompted. It fails on two counts that disqualify it for a rig:

1. **the parts are REDRAWN, not cut** — the returned body is a cream tunic with a sash, which is not
   the garment the assembled thief wears, so the parts do not reassemble into the approved figure;
2. **no position** — an exploded sheet carries no information about where each part sits on the
   figure, which is exactly what `parts.json` has to record.

It also baked in text labels ("body", "mouth", "arm-L") despite the negative block, and mislabelled
them. So: **every figure took the SEGMENTED route**, cut from the assembled art, and the generation
budget is essentially untouched — **1 generation of the 44 cap (~$0.04)**.

`eyes-closed` does not exist anywhere in the art and cannot be segmented. It is **synthesised** from
the measured eye footprint: filled with the mean colour of the skin ring around the eye, then a lid
arc stroked in the figure's own darkest 2 % ink. That guarantees it matches the palette and sits at
the eye's exact position.

### Method

Pixels are assigned to coarse **material groups** (a group is a list of hexes; a pixel joins the
group whose nearest hex is nearest) rather than fine colour classes — v1 used fine classes and a
hood's highlight and its shadow landed in different parts, so "hood" came out as a thin shell.
Parts then come from group ∩ region, from connected components below the headline (limbs), or from
the group-and-box extras. The face is found by a **pair test**: eyes are two small dark blobs at
nearly the same height in the upper part of the head, the mouth is the largest dark blob below that
line. Ranking dark blobs by size alone let Blob's wide open mouth win the eye slot; the pair test is
what separates them, so it is the test.

### Output layout

```
output/cast-s40/<figure>/<view>/assembled.png
output/cast-s40/<figure>/<view>/parts.json
output/cast-s40/<figure>/<view>/parts/<part>.png
output/cast-s40/<figure>/eyes.json
output/cast-s40/contact-<figure>.png
output/cast-s40/key-check.png
```

`parts.json` per view: canvas 256×256, `rig_height_px` (100, warden 128) = 2× board scale, root at
canvas (128, 224). Every part carries `x, y, w, h` where **x,y is the part's top-left in ROOT
coordinates, x right-positive and y UP-positive from the ground line**, plus `pivot` (the part's own
centre in the same frame). Root = the ground centre: the figure's horizontal centre at the baseline
under the feet.

### What actually came out

| figure | views | route | parts F/S/B | state |
|---|---|---|---|---|
| **blob** | 3 | segmented | 6 / 6 / 1 | **complete** — body, cheeks, eyes-open, eyes-closed, mouth all correct; back is body only, which is right |
| **doze** | 3 | segmented | 9 / 5 / 3 | **front complete** (body, belly, arms, legs, face); side/back missing the face (correct for back) and the belly |
| **warden** | 3 | segmented | 13 / 8 / 8 | **front complete**; helmet, lock and lantern are clean on every view; the armour plates and limbs are chunks rather than clean limbs |
| **nip** | 3 | segmented | 7 / 6 / 3 | cap and head clean on all three; **arms missing everywhere**, legs partly merged, eyes wrong |
| **twitch** | 3 | segmented | 11 / 4 / 6 | head, nose and feet clean; **arms missing everywhere**, antennae carry head chunks, eyes wrong |
| **thief** | 3 | segmented | 9 / 8 / 6 | head, hood and pouch clean; **arms missing**, cape under-cut, legs merged, eyes wrong |

Three rounds were spent on the segmenter (fine classes → material groups → the face pair test) and
the instruction is to stop there and report what exists, so that is what this is.

**The honest split: blob, doze-front and warden-front are rig-ready. The other twelve views need a
hand pass on the limbs and the eyes.** The blocker on the four small figures is the same one:
their arms are the same colour as their body and touch it, so neither a colour rule nor a
connected-component rule separates them — they need a hand-drawn mask, which is the one thing this
pass deliberately did not fake.

### Key check

No new keying was performed — every part inherits its alpha from the S39 sheets, which already
passed the fringe check. `output/cast-s40/key-check.png` shows all 18 assembled views over white and
over black: **no halo on any of them.** The automated per-part fringe metric reads 70–90 % on the
thief, nip and twitch; the interior control says that is a false positive — Nip's cap reads **100 %
in the deep core**, i.e. the metric is seeing the character's own berry colour (317°, near the
magenta backdrop hue), not a key edge. A real halo reads ~0 % in the core.

### Eye boxes (`output/cast-s40/<figure>/eyes.json`, root coordinates)

| figure | front | side |
|---|---|---|
| thief | x −24, y +87, 15×17 | x +38, y +81, 18×26 |
| warden | x −20, y +104, 38×17 | x −1, y +110, 8×4 |
| doze | x −16, y +72, 32×6 | — |
| twitch | x −9, y +93, 18×4 | — |
| nip | x −18, y +73, 29×5 | x −32, y +82, 57×9 |
| blob | x −19, y +77, 37×12 | x −36, y +66, 72×13 |

Only **blob**'s boxes are trustworthy; the rest inherit whatever the eye finder picked, and on the
thief, nip, twitch and warden that is not the eyes. They must be re-measured after the hand pass
before the hit-visible and camera gates are re-run.

---

## PHASE 1b · closing the twelve views (2026-09-09)

No hand masks. Two automated routes, ROUTE A first.

### ROUTE A — SAM 3 text-prompted segmentation

`fal-ai/sam-3/image` (found via the fal catalog; EVF-SAM2 exists too but SAM 3 takes a text prompt
AND returns multiple scored masks with boxes in one call, which is what a two-armed figure needs).

Two things make it work:

1. **SAM sees a HIGH-RES opaque copy.** The rig-scale view is 50–128 px tall; SAM is useless on
   that. Each call uploads the raw crop composited on flat grey and scaled to 1024 px tall, and the
   returned mask is downscaled to the rig frame and intersected with the figure's own alpha.
2. **SAM's LABEL is not trusted.** The very first test — prompt "arm" on the thief — came back with
   his two *legs*. Every returned mask is instead assigned to a part by **geometry**: centroid height
   picks arm vs leg vs eye, centroid x picks left vs right. Acceptance is a gate, not a preference:
   one connected blob (largest component ≥ 60 % of the mask), a plausible fraction of body area
   (arm 1.5–16 %, leg 1.2–20 %, eye 0.2–5 %), a plausible centroid height, and inside the alpha.
   Eyes additionally need a **pair** at nearly the same height.

29 SAM calls over 14 views. Every call is cached on disk by tag, so a re-run costs nothing.

### ROUTE B — edit-model diff (blob eyes-closed, 1 generation)

nano-banana/edit was asked for the same blob with both eyes closed, then keyed, aligned by the alpha
bbox and subtracted. The diff moved **14.4 % of the body** — under the 40 % reject threshold, so the
model did not redraw the figure. The raw diff also caught the mouth and cheek shading, so it is
constrained to the dilated eye box from the existing `eyes-open` part; what survives is the **real
painted lids**, 50×20 at rig scale. They composite over the assembled blob as a convincing happy
blink and are strictly better than the synthesised arcs, which are still what the other five use.

### The reassembly proof

Every view's parts were stacked back at their recorded root coordinates and diffed against the
assembled art. **Mean diff 0.00 and 0.00 % bad pixels on all 18 views, with 0.0 % spill outside the
figure** (twitch/side 0.1 %). That is the check that matters: it proves `parts.json`'s coordinates
and the root convention are right, not merely plausible. Coverage — the share of the figure that
belongs to some part — runs 50–96 %; the uncovered remainder is shading between parts, which the rig
does not need but which is why a couple of views still lack a clean `body`.

### Where it landed

**13 of 18 views are rig-ready**, counting a part as correctly absent when it is genuinely not
visible from that angle (blob has no cheeks from behind; the warden's face and chest lock do not
appear on his back; an arm on the far side of a side view is occluded).

| view | state |
|---|---|
| thief/front · warden/front · warden/back · doze/front · doze/back · twitch/front · twitch/back · nip/front · nip/side · nip/back · blob/front · blob/side · blob/back | **rig-ready** |
| thief/side | missing arm-L, body |
| thief/back | missing body |
| warden/side | missing body |
| doze/side | missing mouth |
| twitch/side | missing mouth |

Route A closed every arm and every eye it was asked for except the thief's back (SAM found no arm —
correct, they are behind the cape), the thief's side arm-L, and the warden's side arm-R. **Twitch and
Nip went from "arms missing everywhere, eyes wrong" to complete on all three views.** The five
remaining gaps are four `body` residuals and two side-view mouths.

Totals: **145 part PNGs, 18 parts.json, 6 eyes.json**. Route provenance is recorded per part in
`parts.json` (`A/sam`, `A/sam+synth`, `B/edit-diff`, or absent = phase-1 segmentation).

### Eye boxes — now from ACCEPTED masks (root coords)

| figure | front | side |
|---|---|---|
| thief | x +19, y +67, 26×14 | x +40, y +67, 8×14 |
| doze | x −26, y +73, 50×14 | x +22, y +79, 12×17 |
| twitch | x −14, y +83, 28×10 | x +9, y +82, 5×11 |
| nip | x −22, y +65, 39×17 | x +18, y +72, 9×17 |
| blob | x −19, y +77, 37×12 | x −36, y +66, 72×13 |
| **warden** | **none** | **none** |

Five of six are now real eye masks that passed the pair test, not the phase-1 guesses. **The warden
has no eye box**: his eyes are two small cold glints deep in a helmet shadow and neither the pair
test nor SAM's "eye" prompt found them. His blink must either be authored by hand in Spine or left
out — which is consistent with the S40 brief, since the thief and warden get no blink animation.

### Budget

29 SAM calls + 1 nano-banana generation = **30 of the 30 cap**, ≈ $1.50.

---

## PHASE 1c · the last five views — 18/18

**1 · `body` = the residual.** Figure alpha minus the union of every accepted part, each part dilated
1 px first so no seam pixel is orphaned; components under 1.5 % of the figure are dropped. Added to
thief/side, warden/side, nip/front, nip/side, nip/back (route `C/residual`).

`thief/back` needs no body and now records it: `absent (no residual)` — hood, cape, head and legs
already cover the whole figure.

On thief/side the residual came back as **two** components, and the upper-outer one (6.6 % of the
figure, centroid at 0.53 height, on the left) is the missing **arm-L**. It was split out
(`C/residual-split`) and the remaining component kept as body — which is the last gap closed without
a single generation.

**2 · The side mouths.** Looked at the 4×/5× crops first, and the two figures are not the same case:

* **doze/side — the mouth IS painted** (a smile curve with two teeth, low on the body, well below and
  left of the eye). One SAM 3 **box prompt** placed there, mirrored into the unmirrored source frame
  because doze's side view is flipped. Accepted at score 0.84, 2.11 % of the body, 19×15 — the cut
  lands exactly on the curve and its teeth (`A/sam-box`).
* **twitch/side — no mouth is painted at all.** The side face carries only the eye and the orange
  nose. Recorded as `absent (not visible)` in `parts.json`; the rig animates twitch's mouth on the
  front skin only.

**3 · Warden eyes.** `output/cast-s40/warden/eyes.json` now records explicitly:
`eyes: none — two cold glints deep in the helmet shadow; neither the pair test nor SAM's eye prompt
found them. No blink for the warden`, which is consistent with the S40 brief giving the thief and
warden no blink animation.

### Final table — 18/18 rig-ready

| figure | front | side | back |
|---|---|---|---|
| **thief** | 12 parts ✓ | 11 parts ✓ | 6 parts ✓ *(body absent: no residual)* |
| **warden** | 13 ✓ | 9 ✓ | 8 ✓ |
| **doze** | 9 ✓ | 8 ✓ | 5 ✓ |
| **twitch** | 14 ✓ | 9 ✓ *(mouth absent: not painted)* | 10 ✓ |
| **nip** | 10 ✓ | 8 ✓ | 7 ✓ |
| **blob** | 6 ✓ | 6 ✓ | 1 ✓ |

A part counts as correctly absent when it is genuinely not visible from that angle (no cheeks on
blob's back, no face or chest lock on the warden's back, the far arm and leg of a side view), or when
`parts.json` records a deliberate `absent` note.

**Reassembly diff after every 1c change: mean 0.00, 0.00 % bad pixels, 0.0 % spill on all 18 views**
(twitch/side 0.1 %). Coverage rose where the residuals landed — thief/side 77.8 → 89.8 %,
warden/side 81.8 → 86.0 %, nip/front 68.2 → 83.4 %.

### Totals

**152 part PNGs · 18 parts.json · 6 eyes.json.** By route:
`B/seg` 100 (phase-1 segmentation) · `A/sam` 36 · `A/sam+synth` 8 (SAM eyes + synthesised lids) ·
`C/residual` 5 · `A/sam-box` 1 · `B/edit-diff` 1 (blob's real painted lids) · `C/residual-split` 1.

**30 SAM calls and 1 nano-banana generation across 1b + 1c**, ≈ $1.50. Phase 1c added one SAM box
call and no generations; every other 1c fix was arithmetic on parts that already existed.

---

## PHASE 1d · the side-view face audit

The rigger was right about Blob, and checking the other five turned up two more mis-cuts. Phase 1's
mouth rule — "the biggest dark blob below the eyes" — is sound on a front view and wrong on a side
view, where the biggest dark thing below the eye is a cape, a cap brim or a shoulder plate.

### Per-figure verdict on the SIDE view

| figure | verdict |
|---|---|
| **thief** | face visible and correct — eye ✓. **Mouth was mis-cut onto the cape**; re-cut with a SAM "mouth" prompt to the actual 5×2 smile at the edge of the face. |
| **warden** | **no readable face.** His jaw sits deep in the hat-brim shadow; SAM returned *zero* masks for "mouth", and phase 1's 8×4 "eye" was the brim highlight, not an eye. Both eye slots and the mouth removed and recorded absent. |
| **doze** | face visible and correct — eye ✓, mouth ✓ (the smile with two teeth, cut in phase 1c). No change. |
| **twitch** | eye ✓ correct. **No mouth is painted** on his side view at all — only eye and nose. Already recorded absent. No change. |
| **nip** | eye ✓ correct. **Mouth was mis-cut onto the cap brim**; re-cut with SAM to the 6×2 lip line. |
| **blob** | **no face at all** — `eyes-open` was the two cheeks and `mouth` a shadow arc. Regenerated. |

### Blob's side view, regenerated

One nano-banana/edit generation off `ghost-wide-B2` as the identity ref plus the style anchor: a true
3/4 view turned to the right with both eyes, the wide open smiling mouth and both cheek blushes,
same canvas, same magenta backdrop, same baseline. It came back on-model on the first take.

Keyed with the same chroma-distance matte, then segmented with blob's own material groups and the
face pair test — no SAM needed, because the palette is unchanged. `output/cast-s40/blob/side/` was
rebuilt from scratch: **6 parts** (body, cheek-L, cheek-R, eyes-open, eyes-closed, mouth), routes
`D/seg`, `D/seg-pair`, `D/seg+synth`, `C/residual`. `parts.json` records
`source: REGENERATED 3/4-side view — the S39 sheet side view showed no face`.
The raw keyed plate is kept at `output/cast-s40/_rawviews/blob-side-new.png`; the S39 sheet is
untouched.

**Blob side eye box: x +5.5, y +78.0, 31 × 11** (root coords, x right-positive, y up from the ground
line). Front stays x −19, y +77, 37 × 12.

### After 1d

| figure | front | side | back |
|---|---|---|---|
| thief | 12 | 11 · face ✓ | 6 |
| warden | 13 | 6 · **no face (recorded absent)** | 8 |
| doze | 9 | 8 · face ✓ | 5 |
| twitch | 14 | 9 · face ✓, mouth absent (not painted) | 10 |
| nip | 10 | 8 · face ✓ | 7 |
| blob | 6 | 6 · face ✓ **(regenerated)** | 1 |

**Reassembly diff unchanged: mean 0.00, 0.00 % bad pixels, 0.0 % spill on all 18 views**
(twitch/side 0.1 %). Five of six side views now carry eyes; the warden is the one that does not, and
he is also the one figure the S40 brief gives no blink, so nothing downstream needs him to.

**150 part PNGs · 18 parts.json · 6 eyes.json.** 1d cost **1 generation and 3 SAM calls**
(thief, nip, warden mouths — the warden's returned nothing, which is the finding). Running totals:
33 SAM calls, 2 nano-banana generations for phase 1, ≈ $1.60.
`output/cast-s40/side-faces.png` is the audit picture — all six side views at 4× with the accepted
eye box in green and mouth box in magenta.
