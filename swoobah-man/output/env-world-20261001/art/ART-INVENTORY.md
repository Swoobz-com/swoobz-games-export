# ART INVENTORY -- Swoobah Man cave, every environment element on the current map plate
game-art-director (claude-fable-5-1), 2026-10-01. Read-only run: no game file touched, nothing generated, nothing paid.

Source of every box: `characterpacman/board-plate-XL.png` (2752x1536, the plate `js/boardxl.js` blits; md5 of the game js unchanged,
see RESUME-2026-09-30 §5). Boxes were MEASURED, not eyeballed: lava pools, vein patches and loose stones are connected components of
the plate's own lava stencil (H <= 45 or >= 340, S >= 0.45, L >= 0.20, opened 2 px; stones = non-lava blobs whose 3 px ring is >= 85 %
lava), walls/arches/plants/steam were boxed by eye on 1:1 crops (`frames/plate-crop-*.png`). Geometry script: `inventory.py`
(writes `inventory.json`, `inventory-table.md`, `MAP-ANNOTATED.png`, `ZONE-1-annotated.png`, `ZONE-1-plate.png`).

## Coordinate contract (use these, nothing else)
- PLATE px: 2752x1536. DESKTOP px (1568x846 canvas, contain-fit): `d = p * 0.55078 + (26.1, 0)`. The env-warmth PHONE CROP
  (desktop 1000,0-1368,458) is PLATE 1768,0-2436,832, shown at x1.0719 (394x490 CSS).
- CELLS through the board homography of js/boardxl.js (corners tl 577,164 · tr 2225,192 · br 2612,1431 · bl 149,1419):
  M = movement grid 57x29 (what walks, what the routes use), L = lava grid 40x22 (what a cell IS). A box's cell range is the
  range of its four projected corners, so a box that leaves the quad gets negative / >56 indices: that is "outside the board".
- Movement cell size on the plate: 29.5 px wide at the top row, 43.8 px at the bottom row, rows 42.9 px high on average
  (desktop: 16.2 / 24.1 / 23.6 px). The painted corridor is ~96 px on the rectified board = 18 M-cols x 12 M-rows per
  corridor (boardxl.js comment), i.e. the LANE is wider than a movement cell.
- Thief route (env-motion `THIEF_ROUTE`, M cells): (42,6)->(47,6)->(47,9)->(49,9)->(49,14)->(55,14)->(55,1)->(42,1)->(42,6),
  7.2 cells/s, 52 cells = 7.2 s, then RELEASE at frame 433 and the thief STANDS at (42,6) = plate (1841,387) = desktop
  (1040,213) from 7.2 s to 12 s (idle, break A at 9.85 s). Cyan: (36,6)->(42,6)->(42,1)->(30,1)->(30,6)->(36,6) from 0.4 s,
  3.6 cells/s. Plate px of every waypoint are in `inventory.json` (`thief_route_plate`, `cyan_route_plate`).

## Classification key
- REUSE: the painted pixels stay where they are and never move (the clean base). 33 items.
- CUT (= CUT-OUT-AND-REPAIR): the element is lifted to its own layer; the hole behind it is filled from the plate's own neighbours
  (lava flow continues under a stone, wall continues behind an arch); the cut keeps its painted look. 31 items (12 of them
  already exist in `env-cave-life-20260929/isolated-r3/{masks,plates}`: fA, fB, fE, P1 wall, R-a, R-b, R-c).
- REDRAW (= REDRAW-OR-GENERATE, fal.ai on the STYLE-REFERENCE prompt block): 2 items, both small and both because the existing
  pixels cannot be segmented into moving parts (F-B caps) or do not exist yet (F-N1).
- 3D (= BUILD-IN-3D, Blender; Tripo only for a base mesh): 2 MASTERS, conditional: only if the CUT stones / PROC crust tear.
- PROC (= engine-drawn): 45 items: every pool's flow, every vein patch's breathe, every wall drip's breathe, the eruptions.
  Nothing here is a new picture; PROC always warps or lights the plate's OWN pixels.

Why this split: the plate already works as a painting (STYLE-FORMULA §1: Supercell-register hand-painted 3D, one brush). Every
previous round that regenerated a region lost that brush (S30/S31 character rounds, Higgsfield plate rejects in characterpacman/).
"Everything separate" therefore means: cut the painting into layers and drive them, regenerate only what cannot be cut.

## Counts per classification
| REUSE | CUT | REDRAW | 3D (conditional masters) | PROC |
|---|---|---|---|---|
| 33 | 31 | 2 | 2 | 45 |

## Groups
- Shell: W01-W03 walls, W04-W05 tunnel arches, W06a-e back-wall drips, W07a-f left seams, W08a-e right seams.
- Aprons: A01-A04 cobble floor outside the board, A05 foreground lava.
- Board floor: B01 the ONE connected stone network (lanes, peninsulas, bridges), B02-B05 corners, B06 central structure,
  B07 gate slab, B08-B09 named peninsula/neck, X01-X03 named crossings.
- Pools: P01-P16 (area >= 6000 plate px), V01-V07 vein patches in the stone (< 6000 px), CR the crust layer common to all pools.
- Stones: S01-S35 detected in lava (3 thin lips are REUSE, 32 are loose bodies), S36 = R-b (box from its desktop roi).
- Plants / growth: F-A (fA), F-B (fB), F-C, F-D, F-E (fE), F-N1 proposal.
- Steam: ST1, ST2 (= P1), ST3 (the smudge ON the lane; no steam allowed there, see its row).
- Events: E1 (validated), E2-E4 candidates.

## Findings the table cannot show
1. ST3 is NOT a boulder. The pale patch at plate 2050-2170 x 495-645 sits on the walk stone between P03 and P10 and the thief
   route point (49,9) = plate (2081,494) is inside it. At game size it is a grey smear beside the obsidian warden (desktop
   frame t3.0, around 1190,310). Repair = clone clean lane stone over it. Do NOT put the zone's steam there.
2. The steam that reads today is baked into the plate (ST1, ST2). A moving plume drawn over a frozen painted plume is why the
   validation judged "steam faint" after the baked plume was removed (VALIDATION-OUTCOME): the wall plate was right, the
   emitted amount was wrong. The rule stays: at least the original visible amount, from a visible vent.
3. The stones that look loose ARE loose: every S-row with a body was tested for a >= 85 % lava ring, so a bob never drags
   stone-network pixels. The three thin lips (S02, S03, S26) are crust edges and stay still.
4. The board is ONE stone component (B01). There are no free islands; every "island" is a peninsula. Contact shadows for stones
   and plants are therefore drawn INTO lava or onto the apron, never onto a lane.
5. The lantern stencil (`characterpacman/lanterns-xl.json`, 21 emissive caps) is exactly F-A + F-B + F-C + F-D + F-E. No other
   emissive growth exists on the plate; "glowing growth" = these five groups.

## Table
| id | element | plate box x0,y0-x1,y1 | cells (M = move 57x29, L = lava 40x22; col range, row range) | class | motion | why |
|---|---|---|---|---|---|---|
| W01 | back wall, striated basalt curtain | 0,0-2752,230 | M -23-79,-8-2 / L -16-55,-6-1 | REUSE | none (static); only the drips W06 glow | painted wall reads well at game size; hard to regenerate with the same brush |
| W02 | left side wall | 0,0-430,1400 | M -23-6,-6-28 / L -16-4,-5-21 | REUSE | none | as W01 |
| W03 | right side wall | 2380,0-2752,1400 | M 51-79,-8-28 / L 36-55,-6-21 | REUSE | none | as W01 |
| W04 | left tunnel arch (wrap exit) | 55,440-280,715 | M -13--4,8-15 / L -10--3,6-11 | CUT | none; must be a separate FRONT layer so the cast disappears INTO it; fill the wall behind | cast passes behind the arch stones; today the sprite is drawn over the arch |
| W05 | right tunnel arch (wrap exit) | 2520,445-2752,705 | M 60-71,7-14 / L 42-50,5-11 | CUT | as W04 | as W04 |
| W06a | back-wall lava drip 1 | 874,0-919,48 | M 8-10,-7--5 / L 6-7,-5--4 | PROC | emissive breathe 0.03-0.06 Hz, own phase; NO blink, +-6 L* max | cheap life on the quiet back wall; art stays, only the emissive mask is driven |
| W06b | back-wall lava drip 2 | 980,0-1023,138 | M 12-15,-7--2 / L 8-10,-5--1 | PROC | emissive breathe 0.03-0.06 Hz, own phase; NO blink, +-6 L* max | cheap life on the quiet back wall; art stays, only the emissive mask is driven |
| W06c | back-wall lava drip 3 | 1655,0-1691,134 | M 37-39,-7--2 / L 26-27,-6--2 | PROC | emissive breathe 0.03-0.06 Hz, own phase; NO blink, +-6 L* max | cheap life on the quiet back wall; art stays, only the emissive mask is driven |
| W06d | back-wall lava drip 4 | 1691,13-1726,127 | M 38-40,-7--2 / L 27-28,-5--2 | PROC | emissive breathe 0.03-0.06 Hz, own phase; NO blink, +-6 L* max | cheap life on the quiet back wall; art stays, only the emissive mask is driven |
| W06e | back-wall lava drip 5 | 2052,32-2151,153 | M 51-56,-6--2 / L 35-39,-5--1 | PROC | emissive breathe 0.03-0.06 Hz, own phase; NO blink, +-6 L* max | cheap life on the quiet back wall; art stays, only the emissive mask is driven |
| W07a | left-wall lava seam 1 | 185,168-237,269 | M -14--10,0-3 / L -10--7,0-2 | PROC | as W06, slower (0.02-0.04 Hz) | as W06 |
| W07b | left-wall lava seam 2 | 227,262-334,361 | M -11--6,3-6 / L -8--4,2-4 | PROC | as W06, slower (0.02-0.04 Hz) | as W06 |
| W07c | left-wall lava seam 3 | 169,314-244,417 | M -12--8,5-8 / L -8--6,3-6 | PROC | as W06, slower (0.02-0.04 Hz) | as W06 |
| W07d | left-wall lava seam 4 | 223,399-292,467 | M -9--6,7-9 / L -6--4,5-7 | PROC | as W06, slower (0.02-0.04 Hz) | as W06 |
| W07e | left-wall lava seam 5 | 143,454-188,535 | M -11--8,9-11 / L -8--6,6-8 | PROC | as W06, slower (0.02-0.04 Hz) | as W06 |
| W07f | left-wall lava seam 6 | 0,636-152,791 | M -12--6,13-17 / L -9--5,10-13 | PROC | as W06, slower (0.02-0.04 Hz) | as W06 |
| W08a | right-wall lava seam 1 | 2630,357-2752,457 | M 67-72,5-8 / L 47-51,3-6 | PROC | as W07 | as W06 |
| W08b | right-wall lava seam 2 | 2574,360-2648,533 | M 64-69,5-10 / L 45-48,4-7 | PROC | as W07 | as W06 |
| W08c | right-wall lava seam 3 | 2683,430-2743,511 | M 68-71,7-9 / L 47-50,5-7 | PROC | as W07 | as W06 |
| W08d | right-wall lava seam 4 | 2529,651-2599,752 | M 60-63,13-15 / L 42-44,10-12 | PROC | as W07 | as W06 |
| W08e | right-wall lava seam 5 | 2630,606-2752,782 | M 63-69,12-16 / L 44-48,9-12 | PROC | as W07 | as W06 |
| A01 | top apron (cobble floor between board and back wall) | 400,90-2400,225 | M -8-64,-4-2 / L -5-45,-3-1 | REUSE | none; receives warm bounce from P01/P03 (static) | cobbles already read as floor |
| A02 | left apron | 120,200-600,1420 | M -15-10,1-29 / L -11-7,0-22 | REUSE | none | as A01 |
| A03 | right apron | 2200,200-2650,1430 | M 47-71,0-29 / L 33-50,0-22 | REUSE | none | as A01 |
| A04 | front apron / foreground rim | 0,1380-2752,1536 | M -4-60,28-30 / L -3-42,21-23 | REUSE | none | out of play; frames the board |
| A05 | foreground lava pool (below the board) | 1172,1443-1605,1536 | M 23-33,29-30 / L 16-23,22-23 | PROC | slow flow, dimmer than the board pools, 0.04 Hz | bottom-of-screen warmth; never competes with play |
| B01 | stone lane network (whole walkable floor incl. peninsulas) | 149,164-2613,1432 | M -15-71,-2-29 / L -11-50,-1-22 | REUSE | none ever (lanes/pellets must stay readable) | ONE connected component; the clean base plate every cut-out is repaired against |
| B02 | board corner TL (power pellet) | 560,150-650,235 | M -1-3,-1-2 / L -1-2,-1-1 | REUSE | none | corner geometry fixed by CORNERS |
| B03 | board corner TR (power pellet) | 2160,170-2260,255 | M 54-58,-1-2 / L 37-41,-1-1 | REUSE | none | as B02 |
| B04 | board corner BR (power pellet) | 2530,1350-2640,1450 | M 54-58,27-29 / L 38-40,21-22 | REUSE | none | as B02 |
| B05 | board corner BL (power pellet) | 110,1340-230,1440 | M -2-1,27-29 / L -2-1,21-22 | REUSE | none | as B02 |
| B06 | central structure (ghost house slab, bronze rails, violet runes) | 1163,564-1610,826 | M 21-34,11-17 / L 14-24,8-13 | REUSE | static; allowed: warm bounce on its south bevel from P11 (static), rune glow <= +4 L* breathe 0.05 Hz | the one cool-violet accent of the board; must stay the quiet centre |
| B07 | top gate slab (dark tile inside P02) | 1348,285-1431,345 | M 26-29,3-5 / L 18-20,2-4 | REUSE | none | crossing tile; part of the lane network |
| B08 | P01 inner lane (E-shaped peninsula) | 715,282-880,400 | M 5-11,3-7 / L 4-8,2-5 | REUSE | none | lane; contact shadow receiver for P01 flow |
| B09 | stone neck / bridge between P06 and P09 | 800,450-930,560 | M 9-14,8-11 / L 6-10,6-8 | REUSE | none | walk stone, fixed |
| X01 | top-centre crossing (between P04 and P05, above the gate) | 1280,170-1510,250 | M 24-32,-1-2 / L 16-22,-1-1 | REUSE | none | busy crossing; keep quiet |
| X02 | crossing east of the ghost house | 1600,600-1760,700 | M 34-39,12-14 / L 23-27,9-11 | REUSE | none | as X01 |
| X03 | bottom-centre crossing | 1300,1300-1520,1420 | M 26-31,26-28 / L 18-22,20-21 | REUSE | none | as X01 |
| P01 | top-left pool (encloses B08) | 610,211-911,485 | M 1-13,1-9 / L 1-9,1-7 | PROC | 0.05 Hz veins drift W->E, crust plates still, 1 upwelling | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P02 | top-centre pocket round the gate slab | 1334,239-1453,347 | M 26-30,2-5 / L 18-21,1-4 | PROC | veins only, 0.03 Hz; no bubbles (crossing) | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P03 | top-right pool (zone 1, north) | 1868,187-2204,422 | M 43-56,-1-7 / L 30-39,-1-5 | PROC | 0.06 Hz veins drift N->S, 2 bubbles, crust plates bob 1 px | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P04 | top mid-left pool | 994,246-1280,358 | M 14-24,2-6 / L 10-17,1-4 | PROC | 0.04 Hz veins, 1 bubble | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P05 | top mid-right pool | 1507,244-1788,357 | M 31-41,2-5 / L 22-29,1-4 | PROC | 0.045 Hz veins, crust drift E->W | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P06 | mid-left pool (west of ghost house) | 907,402-1242,677 | M 12-23,7-14 / L 8-16,5-11 | PROC | 0.05 Hz veins S->N towards the house | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P07 | vertical channel north of the ghost house | 1316,407-1445,570 | M 25-29,7-11 / L 18-20,5-8 | PROC | veins flow DOWN into the house, 0.07 Hz, the fastest | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P08 | mid-right pool (R-b lives here) | 1507,398-1902,695 | M 31-44,6-14 / L 22-31,5-11 | PROC | 0.04 Hz, 1 upwelling under R-b | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P09 | left big L pool | 463,541-953,920 | M 0-16,11-20 / L 0-11,8-15 | PROC | 0.035 Hz, veins drift S->W, 1 bubble | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P10 | right big L pool (zone 1, south; E1 + R-a) | 1896,546-2317,944 | M 41-56,10-20 / L 29-39,8-15 | PROC | 0.05 Hz veins drift toward E1, eruption E1, R-a bobs | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P11 | central pool south of the ghost house | 876,643-1561,1058 | M 13-33,13-22 / L 9-23,10-17 | PROC | 0.03 Hz, the calmest; the structure is the quiet centre | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P12 | lower centre-right pool | 1553,729-1906,1069 | M 32-42,15-22 / L 22-30,11-17 | PROC | 0.045 Hz, 1 bubble | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P13 | bottom-left pool (R-c lives here) | 348,973-731,1294 | M 1-12,21-26 / L 0-8,16-20 | PROC | 0.04 Hz, upwelling under R-c | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P14 | bottom-right pool | 2025,1008-2431,1300 | M 43-55,21-26 / L 30-39,16-20 | PROC | 0.055 Hz, veins drift N->S, 2 bubbles | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P15 | bottom mid-left pool | 794,1128-1465,1300 | M 13-30,23-27 / L 9-21,18-20 | PROC | 0.03 Hz | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| P16 | bottom mid-right pool | 1461,1138-1941,1296 | M 30-42,24-26 / L 21-29,18-20 | PROC | 0.04 Hz, 1 upwelling | flow = engine-drawn warp of the pool's OWN pixels (flow map + crust mask); the painting is kept, never regenerated |
| V01 | glowing vein patch / crack in the stone 1 | 1751,649-1870,725 | M 38-42,13-15 / L 26-29,10-11 | PROC | emissive breathe 0.03 Hz, own phase, +-4 L* | small life in the stone between pools |
| V02 | glowing vein patch / crack in the stone 2 | 453,931-561,968 | M 3-6,20-21 / L 2-4,15-15 | PROC | emissive breathe 0.03 Hz, own phase, +-4 L* | small life in the stone between pools |
| V03 | glowing vein patch / crack in the stone 3 | 2188,912-2307,965 | M 49-53,19-20 / L 34-37,14-15 | PROC | emissive breathe 0.03 Hz, own phase, +-4 L* | small life in the stone between pools |
| V04 | glowing vein patch / crack in the stone 4 | 683,972-753,1018 | M 9-11,21-22 / L 6-8,16-16 | PROC | emissive breathe 0.03 Hz, own phase, +-4 L* | small life in the stone between pools |
| V05 | glowing vein patch / crack in the stone 5 | 882,1031-999,1065 | M 15-18,22-22 / L 10-12,16-17 | PROC | emissive breathe 0.03 Hz, own phase, +-4 L* | small life in the stone between pools |
| V06 | glowing vein patch / crack in the stone 6 | 2030,1013-2122,1077 | M 44-47,21-22 / L 31-33,16-17 | PROC | emissive breathe 0.03 Hz, own phase, +-4 L* | small life in the stone between pools |
| V07 | glowing vein patch / crack in the stone 7 | 1922,1117-2049,1278 | M 41-45,23-26 / L 28-31,17-20 | PROC | emissive breathe 0.03 Hz, own phase, +-4 L* | small life in the stone between pools |
| CR | crust pattern (dark plates + bright veins) inside every pool | 463,187-2431,1300 | M -4-64,-1-27 / L -3-45,-1-20 | PROC | crust plates ride the flow 0.3x slower than veins; never rotate more than 2 deg | the crust is what sells "flowing", a vein-only warp reads as a shimmer |
| S01 | loose lava stone (256 px) | 1738,252-1766,273 | M 39-40,2-3 / L 27-28,1-2 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S02 | crust lip / ledge in lava | 1626,259-1688,272 | M 35-37,2-3 / L 25-26,1-2 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S03 | crust lip / ledge in lava | 2031,259-2085,271 | M 49-51,2-2 / L 34-36,1-2 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S04 | loose lava stone (763 px) | 696,394-751,440 | M 6-8,7-8 / L 4-5,5-6 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S05 | crust lip / ledge in lava | 1111,423-1141,437 | M 19-20,7-8 / L 13-14,5-6 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S06 | crust lip / ledge in lava | 1021,472-1057,487 | M 16-17,9-9 / L 11-12,7-7 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S07 | loose lava stone (340 px) | 1758,529-1785,546 | M 39-40,10-11 / L 27-28,8-8 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S08 | loose lava stone (339 px) | 2059,636-2089,652 | M 47-48,13-13 / L 33-34,10-10 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S09 | crust lip / ledge in lava | 2090,640-2124,652 | M 48-49,13-13 / L 34-34,10-10 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S10 | loose lava stone (366 px) | 1933,645-1964,683 | M 43-45,13-14 / L 30-31,10-10 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S11 | loose lava stone (143 px) | 2130,655-2153,680 | M 49-50,13-14 / L 34-35,10-10 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S12 | loose lava stone (214 px) | 2072,665-2091,703 | M 47-48,13-14 / L 33-34,10-11 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S13 | crust lip / ledge in lava | 2101,675-2141,685 | M 48-50,14-14 / L 34-35,10-10 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S14 | loose lava stone (370 px) | 1938,701-1969,720 | M 43-44,14-15 / L 30-31,11-11 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S15 | loose lava stone (434 px) = R-a | 2019,768-2049,795 | M 45-46,16-17 / L 32-32,12-12 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S16 | crust lip / ledge in lava | 1360,848-1408,856 | M 27-28,18-18 / L 19-20,13-14 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S17 | loose lava stone (1096 px) | 1779,887-1833,925 | M 38-40,19-19 / L 27-28,14-15 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S18 | loose lava stone (392 px) | 1814,898-1844,925 | M 39-40,19-19 / L 27-28,14-15 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S19 | loose lava stone (752 px) | 960,917-1002,955 | M 16-18,19-20 / L 11-12,15-15 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S20 | crust lip / ledge in lava | 1722,919-1751,934 | M 37-37,19-20 / L 26-26,15-15 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S21 | crust lip / ledge in lava | 1596,922-1648,937 | M 33-35,19-20 / L 23-24,15-15 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S22 | loose lava stone (353 px) | 1310,956-1337,1000 | M 26-26,20-21 / L 18-18,15-16 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S23 | loose lava stone (253 px) | 1849,976-1873,992 | M 40-41,20-21 / L 28-28,15-16 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S24 | loose lava stone (473 px) | 2250,1044-2279,1067 | M 50-51,22-22 / L 35-36,16-17 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S25 | loose lava stone (292 px) | 2345,1054-2366,1096 | M 52-53,22-23 / L 37-37,17-17 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S26 | crust lip / ledge in lava | 1797,1145-1886,1158 | M 38-40,24-24 / L 27-28,18-18 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S27 | loose lava stone (286 px) | 530,1171-552,1188 | M 7-7,24-25 / L 5-5,18-19 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S28 | crust lip / ledge in lava | 1682,1174-1729,1181 | M 35-36,24-24 / L 24-25,18-18 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S29 | loose lava stone (2541 px) = R-c | 472,1191-554,1251 | M 5-8,25-26 / L 4-5,19-19 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S30 | loose lava stone (804 px) | 2138,1198-2174,1236 | M 46-47,25-25 / L 32-33,19-19 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S31 | loose lava stone (440 px) | 1113,1220-1142,1245 | M 21-22,25-26 / L 15-15,19-19 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S32 | loose lava stone (463 px) | 2312,1221-2340,1244 | M 50-51,25-25 / L 35-36,19-19 | CUT | heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it | free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body |
| S33 | crust lip / ledge in lava | 1820,1225-1835,1240 | M 38-39,25-25 / L 27-27,19-19 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S34 | crust lip / ledge in lava | 539,1248-561,1262 | M 7-8,26-26 / L 5-5,19-20 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S35 | crust lip / ledge in lava | 1622,1248-1646,1261 | M 33-34,26-26 / L 23-24,19-19 | REUSE | none (crust lip, fixed) | thin shape, not a body; moving it would tear the crust |
| S36 | R-b floating stone (isolated-r3 cut; box from desktop roi 979,275-1025,316) | 1730,499-1814,574 | M 38-41,9-11 / L 26-28,7-8 | CUT | as S-loose; already cut and verified | exists; reuse the cut |
| F-A | top-left mushroom cluster (fA, 6 stems, isolated-r3 cut) | 679,61-813,163 | M 2-8,-4--1 / L 1-5,-3--1 | CUT | stems bend from fixed roots, caps lag 100-170 ms, amp 2-3 px; cap glow breathe | cut exists and reads; keep |
| F-B | top-right mushroom group beside P1 steam (fB, 4 stems) | 2288,142-2407,272 | M 58-64,-2-2 / L 40-45,-2-2 | REDRAW | as F-A but EACH cap a rigid piece with its own lag; the tall cap bends from its root | only one cap is rigid today (KNOWN-LIMITATIONS); segment the existing cut into stem+cap parts or redraw 4 stems on the STYLE-REFERENCE, do not regenerate the wall |
| F-C | left-wall orange blob growth (splat creature) | 305,360-415,455 | M -7--2,6-9 / L -5--2,4-6 | CUT | bulbs breathe (scale 1.00-1.04, 0.1 Hz), 2 bulbs out of phase; no stem motion | emissive growth; cut so it can sit over the wall with its own glow halo |
| F-D | right-wall orange blob growth (big cluster under the arch) | 2530,754-2752,932 | M 59-67,15-19 / L 41-47,12-15 | CUT | as F-C, slower | as F-C |
| F-E | bottom-left blob creature (fE, 14 stems, isolated-r3 cut) | 0,962-221,1220 | M -8-0,21-25 / L -6-0,15-19 | CUT | existing livelier motion (keep) | cut exists, moves well; do not rebuild |
| F-N1 | NEW plant group proposal: fungi on the right apron A03 just outside the board edge (edge x~2352 at y 600; lane col 55 spans x~2275-2345 there) | 2370,560-2460,700 | M 56-60,11-14 / L 39-42,8-11 | REDRAW | as F-A; caps may lean over the board edge, roots and stems never over the lane | zone 1 has no plant near the standing thief except far F-B; an apron group puts bending stems 1 cell from the (55,10..14) lane without touching it |
| ST1 | top-left baked steam plume (painted into the plate) | 890,40-1020,250 | M 9-15,-5-2 / L 6-10,-4-2 | CUT | REMOVE the baked plume (clean-plate the wall) and re-emit PROC steam from a visible vent at (955,235): broad curl + thin top, >= original visible amount | painted plume is frozen; a moving plume over a frozen one doubles up |
| ST2 | top-right baked steam plume P1 (wall plate exists in isolated-r3) | 2288,36-2415,272 | M 58-66,-6-2 / L 40-46,-5-2 | CUT | as ST1; vent at (2330,255) behind F-B; current wisps are the MINIMUM | P1-wall-plate.png already fills the wall; the amount regressed once (VALIDATION-OUTCOME) and must not again |
| ST3 | pale dust smudge ON THE LANE between P03 and P10 (the thief route (47,9)-(49,9)-(49,14) crosses it; box contains route point 2081,494) | 2050,495-2170,645 | M 47-52,9-13 / L 33-36,7-10 | CUT | NONE. Paint the smudge OUT to clean lane stone (clone from B01 around it); NO steam, NO vent here: it is walk stone and a plume there would be fog over the lane | at 1568 px it is a grey smear next to the warden on the busiest lane of the preview; worst single artifact on the board |
| E1 | eruption point E1 in P10 (validated site, margins in e1-site.json) | 2010,720-2070,775 | M 45-47,15-16 / L 32-33,11-12 | PROC | dome 0.7-1 s -> pop -> 3-6 sparks rise/slow/fade 1.5-1.9 s -> warm response on R-a + bank, tau 380 ms; vary count/angles/timing per event | exists; only make it non-identical and add the lamp/rock reaction |
| E2 | eruption candidate in P13 near R-c | 600,1180-660,1230 | M 8-10,25-25 / L 6-7,18-19 | PROC | as E1, different rhythm; re-run the e1 margin search (walk >= 3, actors >= 6) | spreads events to the bottom-left so a phone crop there sees life |
| E3 | eruption candidate in P05 (top mid-right) | 1600,300-1650,340 | M 34-36,3-5 / L 24-25,2-3 | PROC | as E2 | top-centre crop coverage |
| E4 | eruption candidate in P15 (bottom mid-left) | 900,1200-950,1250 | M 16-17,25-26 / L 11-12,19-19 | PROC | as E2 | bottom-centre crop coverage |
| 3D1 | loose stone master (one mesh, 3 variants) rendered to the plate camera | n/a (master) | - | 3D | rendered 8-frame bob/tilt turntable at the board angle, matte basalt, warm rim light from below | if CUT stones tear at the lava rim, a Blender stone with its own contact ring is cheaper than 30 repairs |
| 3D2 | floating crust plate master | n/a (master) | - | 3D | drifting plate with a bevelled dark top and glowing underside | same reason; only if the PROC crust warp fails the look |
