# Plates v2: gates (plateotty, 2026-09-24)

All numbers are measured on the shipped PNGs in this folder. Raw data: `gates-thief.json`, `gates-stub-alone.json`, `gates-grade.json`,
`gates-grade-eyes.json`, `gates-cyan.json`, `board/board.json`. Pictures: `ON-BOARD.html`.
Sources were read only. Nothing under `output/spine-s46/`, `assets/` or `thief-parts/` was written. No commits. $0.00 spent.

## Verdict

| gate | result |
|---|---|
| Thief reassembly, IoU >= 0.995 outside edited regions | **PASS**: alpha IoU (a >= 128) = 1.0000 in all 4 views x 4 sets, alpha max diff 0 outside the edited regions |
| Thief rest change inside edited regions | reported: soft-rim alpha changes up to 48/255 (front, 2.2 game px2) and 63/255 (back, 8.3 game px2); IoU at a >= 128 is still 1.0000 |
| Thief grade: clipping, ladder, chroma | **PASS**: 0.0 % channel-clipped px on every plate, blown (L* > 85) 2.3-2.5 % = the eye glow (clay 2.3 %, live sheet 35.8 %); front ladder 28-34 L* (clay 20) |
| Thief eyes | **PASS**: eye core chroma 27 -> 47, hue 179 (mint) -> 193-198 (cyan), 0 % at the ceiling |
| Stubs 0-180 deg: no socket | **PASS with residuals**: jagged socket teeth gone; spikes -25..-49 % over the sweep, holes 0 on each stub alone; small hook at the root at 90 deg (see residual 2) |
| Hood +-10 deg: no flap (back collar) | **PASS with residual**: in the collar band spikes 56 -> 25 px, notches 51 -> 35 px; the rest is the hood's own rotated corner (identical in the old and new sets) |
| Hem lift +3: no flat edge (cyan) | **PASS**: rest-identical up to +3 (0 px changed). Beyond +3 the flat run 29-31 px (T2 F, B2 B, lift 7) becomes 4.3-5.3 px (the rest wave itself is 4.2) |
| Cyan eye openness >= 0.85 | **PASS**: 0.963 front, 0.888 side at lid 0 (gateotty c4 formula); range 0.000 (lid 1) .. 0.963 |
| Pupil inside the white at max travel | **PASS**: rendered pupil-off-white 0.0 px2 in all 66 face cells (S46: up to 12.5); analytic margin 1.48 rig units front, 0.13 side |
| Cyan rest outside the eyes | **PASS**: RGBA max diff 0 and IoU 1.0000 outside the eye region, in all 3 views (the skirt and the lid clip change nothing at rest) |
| Fill seams below local contrast | **PASS 20 of 24, FAIL 4**: every collar and stub-root seam passes except back stub-R in all four sets (clay 1.93 vs 1.71 L*, A 2.80 vs 2.45, B 3.01 vs 2.32, C 3.57 vs 3.03), where the root fill meets the plate's dark contact wedge |

## THIEF

### Sets delivered (`thief/<set>/{front,left,back,right}/*.png` + `parts.json`)
Every set has the same part names, draw order, pivots and alpha as `thief-parts/`. Stub bboxes grew where the rounded root needed room, and `parts.json` carries the new
bbox and x/y. Pivots did not move.

| set | what it is | params (`tools/thief_grade.py`) |
|---|---|---|
| clay-repaired | the approved clay colours + the three repairs (stub roots, back collar) | none |
| A-warm | clay feel, warmer and more saturated | L contrast x1.45 about 49.4, +5 L, chroma x1.30, hue -1; eyes to hue 196, C >= 34, L <= 88 |
| B-vivid | the most orange | x1.60, +6 L, chroma x1.50; eyes to hue 200, C >= 42, L <= 85 |
| C-sunlit-form | B's colour, a top-down key light (+-6 L*) and deeper folds (local contrast 0.8 at sigma 9) | x1.50, +6 L, chroma x1.50, key 6, lc (9, 0.8); eyes as B |

The grade is one colour function applied to every part, so the graded parts reassemble to the graded plate. C's fold term is computed on the rest
composite for rest-visible pixels, so part edges carry no seam at rest. Parts vs grading the plate directly, dL* p95: A 1.4, B 1.7, C 1.7 (front). The residual is
the visor's soft glow layer, which blends before grading in one case and after it in the other. An earlier C that computed the fold term per part gave max 18.8 L* and was replaced.

### Grade numbers at game size (45 px figure; plate numbers in `gates-grade.json`)
| view | set | L* p10 / p50 / p90 | spread | orange C | hue | clipped (>= 250, at 45 px) | blown (L* > 85) |
|---|---|---|---|---|---|---|---|
| front | live sheet f0 | 39.3 / 74.8 / 88.4 | 49.1 | 38.4 | 62.3 | 46.1 % | 35.8 % |
| front | clay | 39.1 / 49.2 / 58.7 | 19.6 | 50.1 | 57.2 | 0.3 % | 2.3 % |
| front | A-warm | 39.2 / 54.1 / 67.6 | 28.4 | 65.1 | 55.9 | 1.3 % | 2.4 % |
| front | B-vivid | 39.5 / 55.1 / 69.9 | 30.4 | 74.0 | 56.5 | 3.0 % | 2.3 % |
| front | C-sunlit-form | 38.6 / 52.1 / 73.0 | 34.4 | 72.2 | 55.9 | 3.8 % | 2.5 % |
| side | clay / A / B / C | 40.6-41.7 / 48.8-54.3 / 56.2-69.3 | 15.6 / 22.3 / 24.4 / 28.3 | 49 / 64 / 73 / 72 | 55-56 | 0 / 0.3 / 2.0 / 2.6 % | 0.3-0.7 % |
| back | clay / A / B / C | 37-39 / 48-54 / 52-61 | 14.0 / 20.3 / 22.2 / 22.4 | 49 / 64 / 73 / 73 | 55-56 | 0 / 0 / 0.6 / 0.8 % | 0-0.2 % |

"Clipped at 45 px" is Lanczos ringing on the saturated orange, whose red channel sits at 240-245. On the plates themselves, every graded set has 0.0 % of pixels
with any channel >= 250.

Eyes (fixed pixel set = the clay visor core; plate res): L* 87.3 -> 85.7 / 84.4 / 84.4, chroma 27.4 -> 46.5 / 46.6 / 46.6, hue 179 -> 193 / 198 / 198,
brightest channel p95 238 -> 240-241, 0 % at the ceiling. Eye vs face contrast 54.5 -> 47-49 L* (the face glow brightens along with the eyes).

### G1 reassembly (rest composite vs the source plate)
All four sets, all four views: alpha IoU at a > 0 and at a >= 128 = 1.0000; alpha max diff outside the edited regions = 0. Edited regions (dilated 2 px):
front 270 px (2.2 game px2: the stub roots' soft rim under >= 78 % cloak cover), back 1012 px (8.3 game px2: the collar under the hood's soft rim plus the stubs).
Left and right: 0 px.

### G2 motion
Stub sweep, 15-180 deg in both directions, ROI = the posed stub + 12 px. Worst counts over the sweep, old -> new (plate px):
| stub | holes | spikes | notches | solidity alone |
|---|---|---|---|---|
| front L | 4 -> 2 | 114 -> 84 | 319 -> 321 | 0.993 -> 0.989 |
| front R | 9 -> 0 | 106 -> 77 | 366 -> 353 | 0.988 -> 0.991 |
| back L | 71 -> 2 | 126 -> 64 | 396 -> 406 | 0.976 -> 0.989 |
| back R | 8 -> 2 | 104 -> 78 | 361 -> 341 | 0.989 -> 0.988 |
The notch count is dominated by the natural concavity between a raised stub and the body, which is the same in old and new. The socket shows on the stub
alone (`gates-stub-alone.json`), old -> new: spikes 54/43/35/43 -> 34/30/22/23, notches 39/28/18/27 -> 29/24/12/13, holes 0/0/0/1 -> 0,
outline roughness 1.03-1.08 -> 1.01-1.05, dark specks (back) 207/422 -> 15/102.

Hood +-5/+-10 deg, ROI = the band under the hood's lower edge (worst of 4 angles, old -> new): back holes 1 -> 1, notches 51 -> 35, spikes 56 -> 25.
Front, left and right are unchanged (no edit there): 0/48/66, 0/165/80, 0/164/81.

### G3 fill seams (2 px bands, 12 px tiles; seam vs the plate's own local contrast 4 px deeper)
| fill | clay-repaired seam dL* / plate | A-warm | B-vivid | C-sunlit-form | dhue seam / plate (clay) |
|---|---|---|---|---|---|
| front stub-L root | 1.07 / 2.81 | 1.52 / 3.97 | 1.68 / 4.13 | 2.75 / 5.89 | 0.64 / 1.44 |
| front stub-R root | 0.45 / 2.35 | 0.64 / 3.34 | 0.73 / 3.30 | 1.81 / 4.06 | 0.46 / 0.92 |
| back stub-L root | 0.83 / 5.34 | 1.22 / 7.70 | 1.31 / 8.18 | 1.49 / 10.66 | 0.61 / 1.58 |
| back stub-R root | **1.93 / 1.71** | **2.80 / 2.45** | **3.01 / 2.32** | **3.57 / 3.03** | 0.54 / 0.56 |
| back cloak-L collar | 0.94 / 2.98 | 1.35 / 4.30 | 1.31 / 4.74 | 0.88 / 5.78 | 0.47 / 1.81 |
| back cloak-R collar | 1.31 / 2.43 | 1.92 / 3.52 | 2.05 / 3.88 | 2.25 / 5.58 | 0.47 / 2.60 |


## CYAN

### Plates (`cyan/images/`) and rig data (`cyan/cyan-plates-v2.json`)
New: eye-L/R (full white ellipse 10.0 x 8.8 rig semi-axes, 0.9 rig ring in the S46 ring colour), pupil-L/R (a full disc, r 3.0 rig, with catchlights),
eyelid-L/R (a lid hanging from its hinge, S46 lash colour at its lower edge), body-skirt. Colours were sampled from the S46 matte-v2 plates.
**Rig changes the plates need** (all in the json, none applied to S46): lid-L/R bone y 7.543 -> 10.110 (the hinge on the taller eye's top edge);
two clipping slots (lidclip-L/R on the eye bones, a 64-gon of the white + half the ring); a `body-skirt` slot on wave-root drawn BEFORE body; side-skin eye and lid
attachments get scaleX 0.93 (foreshortening, which keeps the forward eye inside the dome). The body mesh is NOT re-cut: its S46 deform timelines are keyed per
vertex. Render with the single-pass path (`__R4_SINGLE_PASS_ALL`, as the thief rig does). The multi-pass canvas draw shows the clip's triangle fan as hairlines.

### Openness (gateotty `c4_expression.py` formula, verbatim, on my renders of the patched rig)
| lid | 0 | 0.14 | 0.3 | 0.5 | 0.7 | 0.9 | 1.0 |
|---|---|---|---|---|---|---|---|
| new front | **0.963** | 0.894 | 0.718 | 0.505 | 0.291 | 0.052 | 0.000 |
| new side | **0.888** | 0.824 | 0.660 | 0.463 | 0.271 | 0.048 | 0.000 |
| S46 front | 0.291 | 0.291 | 0.287 | 0.264 | 0.169 | 0.005 | 0.000 |
Across the 66 front/side key-pose cells: new 0.463-0.967 (64 OPEN, 1 HALF, 1 SLEEPY = the idle at lid 0.5); S46 0.178-0.295 (66 SLEEPY).
The S46 idle key (lid 0.5) now reads 0.505, which is the same half-lidded look, and every pose keyed at lid 0-0.14 now opens.

### Pupil and dome
Rendered pupil pixels off the eye: 0.0 px2 in all 66 cells (S46 up to 12.5). The analytic margin at every keyed pupil position in `poseboards/cyan/cyan-poses.json`
(front x -5.2..5.2, y -3.2..3.3 rig; side +2.5): 1.48 rig units front, 0.13 side (the forward-up side key is the tight one).
Eye outside the dome: max 1.26 px2 (P2 side) vs S46 1.60 px2. No pose is worse than S46.

### Hem and skirt
The skirt is the hem's own rendered look, raised 3 game px and kept inside the hem's opaque interior (eroded 8 texels) or the opaque body (eroded 15). 0 texels are exposed at rest.
| pose | flat run S46 -> new (px) | lowest point S46 -> new (game px above root) |
|---|---|---|
| rest / lift 1 / 2 / 3 | 4.2 / 4.3 / 5.3 / 5.5, unchanged | 3.0 / 4.0 / 5.0 / 6.0, unchanged |
| lift 4 / 5 / 7 | 5.8 / 6.7 / **31.0** -> 4.3 / 4.3 / 4.3 | 7.0 / 7.9 / 9.9 -> 6.0 |
| start.T2 F | **29.0** -> 4.8 | 10.3 -> 6.2 |
| stop.B2 B | **30.5** -> 5.3 | 9.7 -> 5.9 |
Consequence for the rig: the silhouette's bottom no longer rises more than 3 px. A bigger hem lift shows as the hem band folding over the skirt (an inner line, see
`cyan/contact-hem-skirt.png`), not as a lift of the outline. The marker test (body.png's bottom 6 texel rows painted magenta) found the flat edge in T2 F
is the hem mesh folding over itself, not the body plate's cut: 0 cut texels were visible in T2 F.

## BOARD (the engine's numbers; `board/board.json`)
view.scale 0.6432, solved so the thief is 45 px at the median lane cell (plate cell 34.40 px, i.e. 22.12 screen px). The live thief fills 79/128 of its box, the live ghost 69/128.
| cell | screen cell | thief | cyan O1 s41 (45 board px) | O2 live ghost (D) | O3 peer (55.9 board px) |
|---|---|---|---|---|---|
| median lane | 22.12 | 45.0 | 36.2 | 45.1 (side 48.3, back 49.6) | 45.0 |
| lane col 13 row 7 | 20.53 | 41.8 | 33.6 | 41.8 | 41.8 |
| lava col 16 row 13 | 22.16 | 45.1 | 36.3 | 45.1 | 45.1 |

## Residuals (for rigotty / gateotty / the user)
1. Back stub-R: its root fill sits against the plate's dark contact wedge, and the seam fails the local-contrast gate in every set (clay 1.93 vs 1.71 L*, C 3.57 vs 3.03).
   It only shows when that stub is raised.
2. Stub roots: the hull could not paint where the rest pose shows background (the pivots sit OUTSIDE the silhouette, at the outer end of each joint), so a raised stub
   has a short straight side and a small hook at 90 deg. There are no teeth or specks. Raising more would change the rest pose.
3. Collar: the remaining spikes and notches at +-10 deg are the hood's own rotated corner, identical in the old and new sets. The collar edit also changes the rest pose
   inside the hood's soft rim (8.3 game px2, alpha up to 63/255), where the ear tips used to show through.
4. Cyan side view: the side eye is 0.93 x narrower. That is what keeps the forward eye inside the dome. The side pupil margin is 0.13 rig units, and any new
   forward-up key beyond (4.2, 3.23) will touch the ring.
5. Cyan pupils are smaller than S46's visible half-disc (3.0 game px diameter vs 4.8 px wide). A bigger pupil needs the scan keys' x travel cut from +-5.2 to about +-4.4 rig.
6. The side-view thief stub (left/right plates) was not changed. It carries its own soft AO ring, which rotates with it.
7. Cyan size: O2 and O3 coincide in the front view (0.05 px apart). The choice is the user's.

## Re-run (tools/, all $0)
Temporary renders live in the session scratchpad (`plib.TMP`) and are deleted at the end. Re-create them first:
`node tools/board_geom.cjs <tmp>/board_geom.json` ·
`node tools/rig_render.mjs <job>` for jobs built by `python tools/cyan_job.py {old|new} {all|lid|lift} <tmp>/c_<w>_<set>` (plus the r0 / rsk / pupil_pts helpers noted in cyan_plates.py) ·
`python tools/cyan_plates.py` · `python tools/thief_repair.py <tmp>/thief_base` · `python tools/thief_grade.py <tmp>/thief_base <tmp>/grades` · `python tools/finalize_thief.py` ·
`python tools/thief_gates.py` · `python tools/stub_alone.py` · `python tools/grade_stats.py gates-grade.json thief/*` · `python tools/cyan_final.py` · `python tools/board_make.py`.
