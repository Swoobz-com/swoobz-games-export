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
