# THIEF cutout parts: spend and generation log

Hard cap $10, stop line $8. All calls went to fal.ai `fal-ai/nano-banana-pro/edit` at $0.15 per image (get_pricing,
2026-09-24), resolution 1K, 1 image each. No Higgsfield, no other models, no quota errors or 429s.

| # | id | request_id | input | seed | cost | running total | result | accepted? |
|---|---|---|---|---|---|---|---|---|
| 1 | E1 front | 01a0d0bf-214a-7ba1-8591-ddd49bf55c3f | front_512 on grey 128, padded 40, 2× (`_fal/E1_front_input.png`) | 4711 | $0.15 | $0.15 | glossy near-black body under the flaps, eyeless face; hood rims redrawn (template ncc 0.578) | YES, body texture only (dark low-chroma px, Lab offset pinned to the visible core). Its face was NOT used: the face under the visor is harmonic. |
| 2 | E2 left | 01a0d0bf-29e4-7583-af5f-f51ff5fdfe18 | left_512, same prep (`_fal/E2_left_input.png`) | 4711 | $0.15 | $0.30 | nub and eyes removed; ECC anchor mean abs diff 2.57 | REPLACED by #3: a faint cast-shadow crescent was left (ghost dip −1.94 L*) |
| 3 | E2b left | 01a0d0da-606a-72b2-8a49-47a8cff44739 | same URL as #2; one constraint changed: "no bump, no outline, no crease, no leftover shadow or darker patch where it was or below it" | 4712 | $0.15 | **$0.45** | clean; ECC 2.61; ghost −1.06 L* | YES (the source of record: `THIEF_E2` defaults to `_fal/E2b_left_reg.png`) |

**Total: $0.45 of $10.**

Prompt blocks, verbatim:
- **E1:** "Edit this image of a small hooded character. Remove the two orange cloak flaps that hang below the hood (the whole
  lower orange cloak from the shoulders down) and remove the two small rounded arm nubs on the sides. Underneath, show the
  character's body: one smooth, rounded, glossy near-black body made of the same dark material as the face, filling the
  same outline where the cloak was, with the same soft warm cream glow at the very bottom edge. Also remove the two glowing
  cyan eyes and the glowing smile, so the face is a smooth, empty, glossy black surface with the same soft highlight. Keep
  the orange hood exactly as it is: same shape, same folds, same position, same size, same colours, same lighting, same
  camera. Plain flat mid-grey background. No text, no new objects, no cast shadow."
- **E2:** "Edit this side view of a small hooded character. Remove the small teardrop-shaped arm nub on the side of the
  orange cloak, together with the dark shadow it casts, so that spot is smooth, continuous orange cloak fabric matching
  the surrounding shading. Also remove the glowing cyan eyes so the dark face inside the hood is an empty, smooth, glossy
  black surface. Keep everything else exactly the same: same silhouette, same hood, same folds, same colours, same
  lighting, same camera position and size. Plain flat mid-grey background. No text, no new objects."
- **E2b:** the E2 prompt with the first sentence replaced by "Remove the small teardrop-shaped arm nub on the side of the
  orange cloak completely: no bump, no outline, no crease and no leftover shadow or darker patch where it was or below it.
  That area must be the same smooth, evenly lit orange cloak fabric as the cloth right around it."

**Fills made at $0** (no generation needed, and none invents structure):
- Cloak tops under the hood: reflection about the seam.
- Stub sockets: reflection plus a harmonic cap.
- Back overlap: the plate's own pixels.
- Face under the visor: a harmonic fill of a smooth dark surface.
- Side far cloak: the near cloak × 0.85.
- Side and back bodies: the front body re-projected, with the base glow clamped out.
