# ZONE 1 -- the representative living zone beside the thief route (top-right quadrant)
game-art-director (claude-fable-5-1), 2026-10-01. Images: `ZONE-1-plate.png` (clean), `ZONE-1-annotated.png` (ids + routes),
`MAP-ANNOTATED.png` (whole board). Geometry: `inventory.json`.

## Why this zone
It is the only place where ALL the required pieces already exist next to the moving cast: the whole env-motion/warmth thief route
lies inside it, the thief STANDS in it for 4.8 of the 12 s, cyan crosses it twice, it holds the validated eruption site E1 with its
reactive stone R-a, the P1 steam + fB mushrooms, two pools, 10 loose stones, and it is the exact region the user has been judging in
the phone crop since 2026-09-29. Choosing anywhere else would mean judging a new route.

## Bounding box
- PLATE px: x 1790-2440, y 56-950 (650 x 894). DESKTOP px: 1012,31-1370,523. Phone crop (1768,0-2436,832 plate) covers all of it
  except the P10 south foot (y 832-950 plate = desktop 458-523) -- the zone is 60 px taller than the crop so the whole pool is one object.
- M cells (57x29): cols 38-56, rows 0-20 (the box also covers apron outside the quad: north of row 0 and east of col 56).
- L cells (40x22): cols 27-39, rows 0-15.
- Routes inside (plate px): thief (42,6)=1841,387 -> (47,6)=1995,389 -> (47,9)=2017,493 -> (49,9)=2081,494 -> (49,14)=2125,687 ->
  (55,14)=2330,689 -> (55,1)=2195,235 -> (42,1)=1817,229 -> back to 1841,387 where he STANDS 7.2-12 s. Cyan: (36,6)=1655,384 ->
  (42,6)=1841,387 -> (42,1)=1817,229 -> (30,1) west, out of the zone, returns to (36,6).

## Element list (id = ART-INVENTORY; anchor = pivot in PLATE px)
| id | element | plate box | class | anchor / pivot | motion in this zone |
|---|---|---|---|---|---|
| P03 | top-right pool | 1868,187-2204,422 | PROC | flow origin at its NE lobe (2150,230), veins drift N->S toward the thief's standing cell | 0.06 Hz veins, crust plates ride at 0.3x, 2 bubbles (not sparks) at (1950,300) and (2120,380), never both at once |
| P10 | right big L pool | 1896,546-2317,944 | PROC | flow origin at E1; veins drift toward (2039,746) | 0.05 Hz, the eruption pool |
| CR | crust plates in P03 + P10 | inside both | PROC | each plate's own centroid | ride the flow, <= 2 deg rotation |
| E1 | eruption point (validated, e1-site.json) | centre 2039,746, dome r 10 desktop = 18 plate | PROC | 2039,746 | dome 0.7-1 s, pop, 3-6 sparks 37-51 px rise over 1.5-1.9 s, varied per event; warm response on R-a + the north bank, tau 380 ms; then rest >= 3 s |
| S15 = R-a | loose stone at E1 | 2019,768-2049,795 | CUT (exists) | 2034,781 (centroid) | heavy nudge +6 deg / 450 ms on each burst, bob 2 px @ 0.1 Hz otherwise, contact ring rides |
| S10, S14 | loose stones west arm of P10 | 1933,645-1964,683 / 1938,701-1969,720 | CUT | centroids | bob 3 px @ 0.08 / 0.12 Hz, tilt <= 5 deg, lag 200 ms, out of phase with R-a |
| S08, S09, S11-S13 | small stones north arm of P10 | 2059-2153 x 636-703 | CUT | centroids | the smallest: bob 1-2 px only, 2 of 5 may stay still (quiet spot) |
| S03 | crust lip in P03 | 2031,259-2085,271 | REUSE | - | none |
| F-B | mushroom group (fB) beside the vent | 2288,142-2407,272 | REDRAW (segment the existing cut into 4 stems + 4 rigid caps) | roots at the ledge line y ~ 268, x 2300 / 2330 / 2360 / 2395 | stems bend from the roots, amp 3-4.5 px, caps lag 150-170 ms with follow-through, cap glow breathe +-4 L* |
| ST2 (P1) | steam vent + plume | vent 2330,255 (behind F-B's roots); plume window 2288,36-2415,272 | CUT (baked plume out, wall plate exists) + PROC plume | 2330,255 | broad curl 1 cell wide at the base, thin detached top at y ~ 60; amount >= baked original; >= 35 % opacity at the base; curls readable at x0.55 |
| F-N1 | NEW mushroom group on the right apron | 2370,560-2460,700 | REDRAW (fal.ai, STYLE-LOCK) | roots at 2385,690 / 2415,695 / 2445,680 | as F-B, slower (period 6-8 s); caps may lean over the board edge, never over lane col 55 (x <= 2345 at y 600) |
| ST3 | pale smudge ON the lane | 2050,495-2170,645 | CUT-and-REPAIR to clean lane stone | - | NONE. No steam, no vent, no plant: route point (49,9) is inside it |
| B01 part | lanes: row 6 (y ~ 387), col 47/49 (x 2017-2125), row 14 (y ~ 688), col 55 (x 2195-2330), row 1 (y ~ 230) | - | REUSE | - | none; only STATIC warm bounce on bevels facing P03/P10 |
| B03 | board corner TR (power pellet) | 2160,170-2260,255 | REUSE | - | none |
| A03 part | right apron | 2352..2440 at y 560-950 | REUSE | - | receives F-N1 shadow + static bounce from P10 |
| W06e | back-wall drip | 2052,32-2151,153 | PROC | - | breathe 0.04 Hz, +-5 L* |
| contact shadows | under R-a, S10, S14, F-B roots, F-N1 roots, thief/cyan (s41) | - | PROC | each element's south foot | stone rings: dark core `#2a0c24` 60 % + hot rim 1 px `#fe7204`; plant roots: flat ellipse 40 % |
| warm reactions | P03/P10 bounce on lane bevels, F-B/F-N1 undersides, lower halves of thief/cyan/warden as they pass | DELTA §A rules | PROC | - | static + local drift; event flash on R-a and the P10 north bank only |

## Layer order inside the zone (back -> front)
1. W01 back wall + W06e drip (PROC emissive) · 2. A01/A03 aprons · 3. F-B, F-N1 roots + stems + caps (3 sub-layers: stem, cap, cap glow)
· 4. P03/P10 flow (PROC, plate pixels warped) · 5. CR crust plates · 6. stone contact rings · 7. loose stones S08-S15 · 8. B01 lane
stone (the plate itself, with ST3 repaired) + static warm bounce · 9. pellets · 10. cast contact shadows · 11. cast (thief, cyan,
warden, violet) with their lower-half warm light · 12. E1 dome/rim/crater (surface) · 13. sparks (foreground; occluded only by R-a's
body) · 14. ST2 steam plume · 15. nothing in front of the steam.
Rule: the cast is layer 11; everything that lives IN the lava is behind it, steam and sparks are in front, the lane is its ground.

## What must convince at normal game size
Desktop (zone = 358 x 492 px at 1012,31): while following the thief down col 47/49 and along row 14, the P10 veins visibly creep,
R-a rocks when E1 pops, 3-6 sparks rise and die above the pool, the F-B caps sway against the steam, the plume curls from a point
behind the mushrooms, the lane under the thief stays flat and readable, pellets untouched. When the thief stands at (42,6) for 4.8 s,
P03 beside him keeps moving slowly and one bubble swells; nothing flashes.
Phone crop (394 x 490 CSS, x1.07): the same, and the plume's top is inside the frame (y 8 CSS), F-N1 is at the right edge (x ~ 350-390
CSS) so the crop is no longer empty on the right, ST3 is gone. Quiet spots kept: the lane row 1 and the TR corner B03 stay still.
Judge the whole board with the thief, not a 3x crop (RESUME §7).

## Known risks specific to this zone
- E1's hot-margin was 1.71 px (requested 2): sparks launch from the brightest edge, the "pale ring" spark defect lives here.
- F-B segmentation: 4 stems share 66 x 72 plate px; if the caps cannot be separated cleanly, fal.ai redraw of the GROUP (not the wall).
- F-N1 is new art: one group, STYLE-LOCK, judged next to F-A at the same scale before it is placed.
- The thief's standing cell is 30 px from P03's SW lobe: the warm lower-half light must not creep onto his face while he idles.
