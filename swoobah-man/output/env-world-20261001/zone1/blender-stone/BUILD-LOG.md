# SN1: heavy floating lava stone in P03, built in Blender (game-asset-generator, claude-opus-5-5, 2026-10-02)

No paid generation, no Tripo, no fal. No js/html touched, no git commit. Other layers, masks and patches untouched.

## Placement: plate (2084, 352), cell (50.2, 4.8), east lobe of P03
- Picked by measurement, not by eye. Bright-lava stencil of P03 (R >= 190, R > 2.2 B, closed 5 px, largest component),
  then a distance transform. The largest inscribed circle in the east lobe has R 35.8 px at (2086, 357). The west lobe peaks
  at R 25.8 (1910, 310), which is too tight for a 36 px stone plus ring plus bob. SN1's waterline centre sits at (2084, 352).
- Clearance: the stone + ring union over all 24 frames covers 1693 px. 0 of them land on a non-lava plate px
  (`ship_gates.json`). Route map (js/boardxl-map.js route_rows): cells (48..54, 2..8) are all 0. The nearest lane is the
  col-47 finger, 3.2 cells (~96 px) west. Row 1 is 3.8 rows north, col 55 is 4.8 cols east.
- The P03 mask in the manifest (x 1863, y 233) also covers the glowing north bank slope, so it was not used for the pick.
- Visible from the thief's standing cell (1841, 387): 243 px east and 35 px north, i.e. 134 desktop px. The thief and SN1 sit in
  the same desktop view and the same phone crop (`VISIBILITY_x055.png`).
- Kept clear: the existing dark stones at ~(2048, 310) and (2097, 398), and the ZONE-1 bubble spot (2120, 380), 41 px from the centre.

## Camera: why ortho at 60 degrees and not a solved perspective
- Decomposing the boardxl.js CORNERS homography as a pinhole camera with a centred principal point gives f^2 = -2.2e6. The
  painted board is not one consistent pinhole camera, so there is no "true" camera to copy.
- Local Jacobian at the spot: one cell east = (30.4, 0.5) px, one row south = (7.9, 32.5) px. The south axis leans 13.6 deg
  there, and the plate rows are taller than its cells are wide, so the grid gives no usable world aspect.
- Used: an orthographic camera, optical axis 60 deg below the horizon, camera south looking north, roll 0 (STYLE-REFERENCE §4,
  "top AND south face show, no side faces"; verticals stay vertical). 1 world unit = 1 plate px across. The 13.6 deg lean of
  the ground axis is ignored: the stone is a free ovoid and has no grid-aligned edges.
- Render at 2x (144x128) on a 72x64 plate-px canvas. World origin = waterline centre = canvas (36, 38) = plate (2084, 352).

## Model, light, motion (build_sn1.py, scene `env_world_zone1`, collection `SN1_stone`)
- Icosphere (subdivision 5) scaled to 17 x 14.5 x 14.5 px. Low-frequency lumps (noise 0.08 + 0.018) and one soft NW facet.
  The top is compressed above z 9 (x0.75). Smooth shaded. Outcome on screen: ~35 x 30 px. S15 is 30 x 27.
- Rig empty `SN1_rig` at the stone centre, 4.5 px above the lava. `ENV_lava_surface_holdout` at z 0 is camera-only, so the
  submerged part is cut by the lava itself. `ENV_lava_fill_emitter` at z -0.4 is invisible to the camera and is the warm fill
  from below. Sun `SN1_key` is the cool key from the top-left/north, above.
- Passes per frame (Cycles 96 spp, Standard view transform, EXR float to .npy): key (sun only), fill (lava plane only),
  detail (an emission projection of a plate cobble high-pass, 1 texel = 1 plate px, rides with the stone).
- Motion (24 frames, loop-exact, keyed on the rig in the .blend): z bob 4 px world (0.85 sin + 0.15 2nd harmonic), pitch
  4.5 deg and roll 3.0 deg a quarter period apart (a slow elliptical wobble). Measured on the shipped frames: alpha-centroid
  bob 2.95 px peak to peak vertically and 0.14 px horizontally; tilt 3.0-4.5 deg.
- Blender 5 gotcha: `bpy.context.evaluated_depsgraph_get()` evaluates the WINDOW scene, not `env_world_zone1`. The first
  24-frame pass came out identical on every frame. Fix: drive the pose directly per frame (the action is detached during the
  render and restored after it) and compute the waterline from the matrix itself.

## Paint (post_sn1.py): the colour comes from the plate, not from a shader
- Shade -> colour transfer, fixed from the REST frame and then applied to every frame (so tilt still changes the light).
  The 33 quantiles of the key shade map onto the 33 L* quantiles of S15's own painted body px (max channel < 158). a* and b*
  come from the median of S15's px in each L* bin. Every body colour is therefore one S15 paints.
- Brush mottle: plate cobble high-pass (2140, 250; Gaussian 1 minus Gaussian 5, clipped), +-1 L*.
- Warm lava bounce: multiplicative in linear light, tint (1, .42, .10), gain 1.1, capped at +12 L* (STYLE §5). It covers the
  fill pass plus a thin edge rim (exp falloff 1.6 px inside the silhouette, weight 0.5; STYLE §6). Global offset -3 L*,
  chosen from a 3-way sweep so all medians sit inside the painted range (below).
- Straight alpha: premultiplied 2x box downsample, then unpremultiplied. Transparent RGB is 0.

## Contact ring (separate frames, same index, drawn below the stone)
- Footprint = the waterline polygon (the z=0 section of the posed mesh, per frame) united with the stone silhouette.
- Dark core #2a0c24 x 0.60: hugs the footprint, 0.9 px wide on the north and 2.5 px on the south, weighted darker to the south
  (STYLE §5). Hot meniscus rim: #fe7204 body with a #ff980c core (the lava p99.5 cap), sigma 0.95 px, plus a short glow (0.30).
- Follows the motion: the offset between the ring and stone centroids varies by only 0.23 px (x) and 0.37 px (y) over 24
  frames, while the stone moves 2.95 px (`motion_final.json`).

## Numbers (NUMBERS.json, shipped files composited over the untouched plate)
Painted references, median L* lit / shadow, hue_ab lit / shadow:
S15 27.8 / 14.9, 30.8 / 10.1 · P03 stone N 25.9 / 17.3 · P03 stone S 22.4 / 10.6 · P03 stone NW 27.5 / 18.4 · P03 bank 23.1 / 19.6, 2.2 / 357.7.
SN1 (frames 0, 3, 9, 15, 21, x1): L_med 20.4-21.2 (ref 15.7-22.0) · L_lit 26.3-27.1 (ref 22.4-27.8) · L_shadow 14.9-16.1
(ref 10.6-19.6) · hue_hsv lit 355.8 (ref 354.4-2.8) / shadow 347.3 (ref 336.1-355.8) · hue_ab lit 27.4-28.6 (ref 2.2-37.3)
/ shadow 18.9-20.0 (ref 357.7-25.8). All 7 checks are inside the range.
At x0.55: SN1 interior L_med 19.2 / lit 23.9 / shadow 14.5 vs S15 22.0 / 29.0 / 15.3. SN1 is a touch darker than S15 and
inside the P03 stones' spread.
- Gloss: diffuse BSDF only, no specular. Brightest stone px L* 54.5 vs painted stones' max 55.3 (S15 52.2).
- Halo over lava: mean dL* vs plate is -6.6 at 0.5-2 px (the contact core, by design) and +4.4 at 2-4 px (the rim, by design).
  At 4-6 px it is +1.3, at 6-9 px -0.7, and the max |dL*| beyond 6 px is 2.75. The ring's G channel peaks at 150 (cap 152).
- Canvas edge alpha max 1/255. Manifest: 34 -> 35 layers, previous entries equal, every byte outside the inserted block
  identical (`ship_gates.json`, backup `manifest.before-SN1.json`, md5 a5aeaddb... -> e5b0b66b...).

## Files
Worktree (`C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/`): layers/SN1-frames/frame_00..23.png,
layers/SN1-ring-frames/ring_00..23.png (72x64 RGBA at plate 2048,314), manifest.json (+SN1), blender/zone1-stones.blend
(a COPY saved with save_as_mainfile(copy=True), detail texture packed; the user's live session and its default scene untouched).
Evidence (here): PLACEMENT_final.png, VS_S15_final.png, FRAMES_final.png, VISIBILITY_x055.png, BLENDER_VIEWPORT_persp.png
(an OpenGL render of the live 3D view: get_viewport_screenshot returned a stale blank frame twice), NUMBERS.json,
motion_final.json, ship_gates.json, passes/ (24 x 3 float passes + meta.json), and the scripts below.
Re-run: in Blender exec build_sn1.py then render_sn1.py; then `python ship_sn1.py` (post + gates + manifest insert, refuses a
double insert); then `python measure_sn1.py` and `python qa_sn1.py <frames dir> <tag>`.

## Open risks
1. Nobody has watched it MOVE in the engine. codotty must draw frame floor(t/8400*24) % 24 with no extra transform, and the ring
   below the stone. At 350 ms per frame the steps are 0.25-0.65 plate px; a crossfade is optional. Not verified in the game.
2. SN1 is ~20 % bigger than S15 and reads a little "cleaner" at x3: less painted mottle, a crisper rim. At x0.55 it sits in
   the same family. Judge at desktop size next to the other P03 stones, not from the x3 crops.
3. The PROC flow of P03 will warp the lava under SN1. The ring is static lava colour, so if the flow brightens or darkens that
   spot, the rim may separate by a few L*. Check once the flow is running.
4. depthRow 5.73 (foot y 364.7 through the homography, same convention as S15's 17.08).
