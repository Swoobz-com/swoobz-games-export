# S11b — example play objects for the new harbour (raft b, play boat, chest closed + opened)

Date 2026-09-29 · cost $0 (local Blender 5.2.1 headless + Python) · no game file changed for this step.

## Method
- Same Tripo models, same camera `S8_cam`, same visibility/holdout passes as S8, rendered headless from
  `tripo-brief/out/keno-models.blend` (never saved): `_s11/blender/render_s11_objects.py -- <out> <light.json>`.
  Probe `_s11/blender/probe_passes.py` proved the S8 passes reproduce exactly (alpha IoU 1.000 boat hull/rig, chest lid).
- Light rig of record `art/s11/objects/light_r8.json`: key sun dir (0.50, -0.62, -0.70), colour (1.0, 0.70, 0.40), 5.8;
  world (0.28, 0.55, 0.76) 0.62; teal bounce 0.75; gold base (0.85, 0.50, 0.08), metal 0.3, emission 0.08.
- Post `_s11/post_objects_s11.py`: S8 composition + underwater tint matched to the S11 board water, contact shadow from a
  Cycles shadow catcher (weighted to the waterline), short mirror reflection (≤ 18 canvas px fade, ≤ 40 %), fixed-seed
  broken foam, raft wood gain 0.90 (numeral contrast), chest interior hole fill (dry interior below the water holdout),
  gold re-coloured on the exact Blender gold mask (`_s11/blender/gold_mask.py`) to the plate's beach gold ramp.
- Every file is cropped to the SAME manifest box as `art/s8/crop/` (sizes identical, alpha outside box 0 after a 4-10 px
  edge fade on the water-shadow layers). Opaque-alpha tops per frame identical (dTop 0) → lid table / clearances unchanged.

## Files that would be swapped (same names, same sizes; source = `art/s11/objects/crop/`, md5 in HASHES.txt)
raft_b_idle.png · raft_b_break_strip.png · raft_b_return_strip.png · raft_b_foam.png · boat_hull.png · boat_rig.png ·
boat_water_shadow.png · boat_foam.png · chest_closed.png · chest_lid_open_strip.png · chest_water_shadow.png · chest_foam.png
→ into `art/s8/crop/` of the game (file-level swap; board-fx / chest-ceremony / manifest unchanged).

## Evidence
- Real renders (preview, forced round, motion paused): `renders/objects/<layout>.png` (right cell of each pair = new) and
  `renders/objects-old/<layout>.png` (nothing swapped); layouts d1920, d1440, pixel7, iphone14pro, phone360 (360x780 DPR 3).
- Compare pages `compare/objects-<layout>.png` (+ `-50pct`), crops `compare/objects-crops/<layout>-<object>-before-after(-3xCSS).png`.
- Numbers `renders/objects/MEASURE.json`, `renders/objects/ALPHA-FOOTPRINT.json`, `art/s11/objects/crop/CROP-REPORT.json`.

## Still needed for the full set
- Raft a and c: same script with V='a'/'c' (idle, break 8 f, return 5 f, foam), same post.
- Boat wreck strip (5 f, f0 must equal hull+rig): re-render `art/s8/v4` wreck passes with this rig + post_v4 logic.
- Pick splash strip, boat ripple, chest surface-foam strip: re-tint to the S11 water (no geometry change).
- Chest gold: the procedural heap is still TEMPORARY (flat at game size); the finished heap = the Tripo "open chest with
  gold" model (task 56b6c389 per HANDOFF; needs Tim's two DCC-Bridge clicks, no new generation).
- Coin spray `art/r3/deck/chest_coins.png` (TEMPORARY) regrade to the plate gold.
- Reduced-motion glow layers read the same boxes: no change expected; re-run the S10 legibility + lid gates on the swapped set.

## Round 2 (artotty r1: raft/boat/closed chest YES-WITH-NOTES, opened chest NO) — $0, installed in art/s11/objects/crop
Light of record `art/s11/objects/light_r10.json`: key TRAVEL azimuth 80° (toward +y, away from the camera), elevation 25°, trim
mask (texture hue 0.035-0.05, sat 0.35-0.5) → metallic 0.8 / roughness 0.3 (+ coat 0.8), gold emission 0. Post (`post_objects_s11.py`):
burnt-sienna shade grade (wood px, weight by darkness; boat rig/sail excluded), raft top-face gain 0.82 on the top quad only (no global
raft gain), gold 3-stop ramp (150,95,30)/(235,185,70)/(255,245,190) on the Blender gold mask with the top 7 % pushed to the highlight,
lid lit-face lift ×1.15 on the Blender lid mask, brass trim glint (lit top 20 % of trim px → warm white). Numbers: renders/objects/MEASURE-R2.json.
One shadow instrument for plate and sprites: `_s11/shadow_angle.py` (centroid(shadow) − centroid(whole caster)).
Residual misses: gold hue std at desktop 2.56-2.79 (<3) and d1440 share>225 1.87 % (<2 %); closed-chest trim p99 229 (<235);
the sienna grade makes raft/boat visibly redder than today's neighbours (by design of the target, but a visible hue step until
the full set is swapped).

## Round 3 A — Tripo open chest 56b6c389 (local GLB, 0 credits)
Rendered with the r10 light from S8_cam (`_s11/blender/tripo_views.py`), registered on the chest body (ECC affine cc 0.940), its heap
composited into our gold mask and graded with the same ramp (`S11_TRIPO_HEAP`). Verdict: NOT used. Its coins are large discs with a raised
rim that read as rings/donuts at 1:1, the heap scale is ~1.3x ours after registration, the lid opens ~100° (the game rests at 50°) and
it carries white paper scraps. Gold metrics are equal (luma std 37-41, p95 229-242, hue std ~4.4 / ~7.2 at game scale), so the R2 gold stays.

## Round 3 B — Tripo parts models (installed in art/s11/objects/crop; R2 set kept in art/s11/objects/crop_r2)
Tripo (H3.1 Best Quality, Generate in Parts) from the S9 concept object images, then Tripo Texture (4K, Remove Lighting) because
the parts export is untextured. GLBs: art/s11/objects/tripo/{raft_a00a20fa,chest_cd44f3aa,boat_cf21a6af}_tex.glb (+ untextured).
Integration ($0): `_s11/blender/tripo_setup.py` imports the parts INSIDE the S8 rig (render_s11_objects.py with
light_r11_tripo.json = r10 light): raft logs parented to raft_log_0..4 (break/return poses unchanged, ropes ride log 2), boat parts
under boat_v3 (hull fit by silhouette, IoU 0.925; rope parts dropped; rig pass holds out the hull), chest body/heap under chest_root,
lid on a hinge pivot (closed at 79.5°, frames 0/20/50/85/110/100°, rest frame 2 = 50°). Post as R2 + `S11_KEEP_GEMS` (gems keep
colour) + `S11_TRIPO_BOAT` (skull-eye holes filled; rig pixels outside the rig box moved into the hull layer, 2415 canvas px).
Footprint (renders/objects/ALPHA-FOOTPRINT-R3.json): all sizes identical; raft top 14 canvas px LOWER (IoU 0.86); chest closed IoU 0.955;
lid rest frame 7 canvas px HIGHER than today (runtime lid table is computed from today's strip); rig IoU 0.78 (+10 px lower top).
Verdict per object (look at game size): chest closed + chest opened = better than R2 (iron bands, brass, real coin heap with gems);
boat = fuller sail, trimmed hull, but brown sail vs today's black and a split rig (sway tear ≤ ~1.6 CSS px during the pick beat);
raft = NOT better than R2 (redder, ropes unreadable at game size, teal water gaps between logs) → recommend R2 raft.

## Round 4 — artotty on R3 (closed chest R3, open chest R3 + warmer gold, raft R2, boat R3 shape + black sail) — $0, installed in art/s11/objects/crop
Blender pass r12 (`light_r12_tripo.json` = r11 + `boat_rig_fit` + `chest_scale 0.975`; raw C:/Users/Erstr/swoobz-archive/keno-s11-objects/r12).
Post env: `S11_KEEP_GEMS=1 S11_TRIPO_BOAT=1 S11_SAIL_ANTHRACITE=1 S11_GOLD_LP=1 S11_GOLD_TFROM_L=1 S11_GOLD_PCURVE=5:72,50:120,80:164,84:247 S11_GOLD_LBLUR=3`,
then raft_b_{idle,break_strip,return_strip,foam} copied back from crop_r2 (byte-identical).
1. Boat: rig fitted INSIDE today's rig box in 3D (tripo_setup `boat_rig_fit`: mast cut at the pivot height, yaw −8°, uniform scale 0.91
   about the mast foot, lift 0.105 BU; static stub under the seam goes with the hull; seam 29 canvas px above the pivot, behind the cloth).
   0 rig px outside the box. Sway −4/−0.8/0/+0.8/+2°: enclosed holes 115 at every angle (static rope/rail gaps), no tear.
   Sail cloth → warm anthracite (luma scaled so the median lands at 42, folds kept, tint 48:44:40); skull cream kept (4231 px), red patch kept.
   Game size: sail median (46,42,38), luma 42.7, R−B 8 on all 5 layouts (neighbour today 43-45 grey).
2. Chest lid: rest angle 50° untouched; whole chest scaled 0.975× (0.98 after the silhouette fit) → rest-frame top 107 vs today 105.
   Lid table regenerated from the new strip in a swap-test copy (C:/Users/Erstr/swoobz-archive/keno-s11-swapgate: preview copy, R4 files in
   art/s8/crop, LID_GEOM rebuilt by the s9_lid_geom logic — reproduces today's table exactly on today's crop), `_s10-game-lid-check.mjs`:
   desktop 10.27→10.62 · 360 6.75→7.00 · 393 7.55→7.82 · 412 8.51→8.81 CSS px, all controls behave, RESULT PASS.
   Frames f3-f5 reach 2-6 px higher than today (unused caps A-C drop, e.g. 360 A 0.14→−0.13); the game plays step D before and after.
3. Open-chest gold: luma-matched ramp — each gold px takes the colour on the (160,90,25)/(235,170,55)/(255,235,170) ramp whose own luma
   equals its target luma; target luma = a monotone curve on the gold px percentiles, with highlights selected on a half-blurred luma (σ 3)
   so they come in coin-sized patches that survive the desktop downscale. Gems untouched. Game size (MEASURE-R4.json): G/R 0.707-0.710,
   blue 58.5-59.3, p95 222.9-239.9, share>225 4.6-10.7 %, luma std 40.5-47.8 on all 5 layouts (all targets met).
Residuals: sprite-level highlight patches look slightly flat at 1:1 (fine at game size); boat top flag is plain black (today's flag has a
small skull); R4 closed chest is 0.98× of R3 (same strip f0, needed so the closed→open transition does not pop).
Numbers: renders/objects/MEASURE-R4.json + ALPHA-FOOTPRINT-R4.json; R3 renders kept in renders/objects-r3, R3 pages in compare/objects-r3.
Final swap set (12 files, md5 in art/s11/objects/crop/HASHES.txt): raft_b_idle · raft_b_break_strip · raft_b_return_strip · raft_b_foam (R2) ·
boat_hull · boat_rig · boat_water_shadow · boat_foam · chest_closed · chest_lid_open_strip · chest_water_shadow · chest_foam (R4)
+ the regenerated LID_GEOM in js/s8-art-data.js (C:/Users/Erstr/swoobz-archive/keno-s11-swapgate/geom_r4.js).

## S13-T3 (2026-10-01) — the FULL set, installed in art/s11/objects/crop ($0; the four approved examples kept in art/s11/objects/crop_r4)
Scripts: `_s11/blender/render_s13_set.py` (header = render_s11_objects.py, exec'd: same S8_cam, light r12, Tripo boat/chest fit; config
`art/s11/objects/light_s13.json` = r12 without tripo.raft) → `_s11/post_s13_set.py` → `_s11/s13_set_render.mjs` (running preview, files swapped by
request interception, no game file changed) → `_s11/s13_measure.py`. Raw passes: C:/Users/Erstr/swoobz-archive/keno-s13-objects/s2.
Generator proof: raft b raw passes = r10 (max diff 0), boat hull raw = r12 (max diff 0), rig differs only by the skull (519 px);
post output boat_hull / boat_foam / raft_b_foam byte-identical to R4; chest files untouched (R4 bytes).
- Rafts a, b, c: one luma-driven grade (shade < 105 → burnt sienna × 0.55, lit 88-118 → gain 1.13/1.22/1.20, no lift above 165).
  Raft b is LIGHTER than the R2 example on purpose (Tim 2026-10-01). raft_a_foam: the S8 pass rendered the loose rope end into the foam layer; removed.
- Boat: pennant skull = shrink-wrapped decal on the flag part (322 px, canvas 265-287 × 58-82, inside the rig box). Wreck 5 f: f0 = hull + rig stack
  (0 diff), f1-f4 = hull bisected 0.10 toward the bow, halves tilt apart and sink, rig pitches back and sinks, 3 planks; 14 px soft window on f1-f4.
- FX: white crest (alpha = live) + a deeper-water trough outside it (isotropic); coin spray on the R4 ramp (alpha = live).
- Lid: chest files = R4; table regenerated from the full set = `_measure/lid_geom_s13.js` (chest/hull/rig/raft b = lid_geom_r4.js; rafts a/c now present),
  gate `_measure/lid-check-s13.txt` RESULT PASS, 10.62 / 7.00 / 7.82 / 8.81 CSS px.
- Files: MANIFEST.json (file → replaces, frames, box, anchor, md5), HASHES.txt, _measure/MEASURE-S13.json; sheets + game-size pages in compare/s13,
  real renders in renders/s13 (new) and renders/s13-old (today's art on the same plate).
Not in this set: cannon-shot splash/spray (regions of the rig atlas = the rig round), ambient flag + crab strips (LAYERS.md A3).

## S13-T3 r2 (2026-10-01, after artotty AFTER FIXES + verotty PASS 0/0/4) — $0, installed in art/s11/objects/crop (round-1 set kept in crop_s13r1)
1. chest_surface_foam_strip: the live ring is smaller than the chest and lies on its front; the strip box has no room for a ring around the chest.
   Re-authored as foam leaving the waterline (offset curves of the closed-chest silhouette 3 → 23 px, water side only, live per-frame peak alpha).
   Alpha inside the chest silhouette: 0 in all 6 frames.
2. Raft idle = break f0 over the whole 432x488 canvas (maxAlphaDiff 0, px>2 0; r1 57/29/61 and 3709/1339/2063 px). The water layer is windowed to the
   idle box and rides the 3 px dip from f1; f1 centroid step vs live 0.60 / 0.42 / 0.41 px (r1 1.22 / 1.12 / 1.12).
3. pick_splash f1-f4 masked out of the hull silhouette (alpha removed 79 / 65 / 57 / 39 %: the droplet crown sat on the deck); f0 = live alpha.
   boat_ripple crest 239,249,246 = the opaque colour of splash and foam.
4. LID_GEOM install: MANIFEST.json "install" (tools/s9_lid_geom.py + tools/s10_art_modules.mjs, dry-run in a throw-away tree: only line 3 of
   js/s8-art-data.js changes) or the ready line `_measure/s8-art-data.LID_GEOM.s13.line.js`. Lid gate on the r2 set: 10.64 / 7.01 / 7.83 / 8.82, RESULT PASS.
5. Tim A/B: art/s11/objects/crop-raft-mid/ (sprite top luma 124, hue 20.3, G/R 0.545) vs the installed rafts (141 / 25 / 0.60):
   renders/s13/raft-ab-phone360.png, raft-ab-d1440.png. Not installed.
6. Pennant skull 1.3x (light_s13.json skull_scale 0.78; 527 px, canvas 262-291 × 55-86). Lid strip f4/f5 touching the box top: left, noted in MANIFEST "knownLatent".
Measure fixes: hull↔rig join now = cover margin of the mast seam (28.4-29.6 px at every angle; a rig moved up 38 px fails as it must).

## S13 extra (2026-10-02) — cannonball
`art/s11/objects/crop-extra/shell_0.png` replaces `art/r3/fx/shell_0.png` (40x40 RGBA, 1 frame; ball bbox 9..31, centroid 20.0/20.0, 421 opaque px = live).
Dark iron sphere on the S8_cam axis with the S13 light (`_s11/blender/render_s13_shell.py`, `_s11/post_s13_shell.py`); the highlight sits near the centre,
so the 180° in-flight rotation does not make it orbit. Flight-size crops (composites, 2x): crop-extra/shell-flight-{d1440,phone360}-2x.png. $0.
