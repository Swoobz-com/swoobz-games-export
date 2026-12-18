# ARTOTTY: S13-T3 full object set review (read-only)

Model: claude-opus-5-5 · 2026-10-01 · artifact `art/s11/objects/crop/` (26 files, 21 loaded by the game) · composites `renders/s13/` (d1440, iphone14pro, pixel7, phone360) compared against `renders/s13-old/` (the same captures with the current art).

**VERDICT: AFTER FIXES (1 blocking + 1 Tim call).** The swap contains no regression. Every new frame is a re-render (raft break frames 0-6 all differ from live; the wreck strip's frame 0 matches the idle boat pixel for pixel). One item gets a NO at game size: the chest surface-foam ring, which is drawn across the chest front. Under the holdgate rule it goes back to the maker. The defect is inherited from the live game and the fix is one file.

Jev (typesafe System One), logged: verdict `after_fixes` p=0.89 (yes_now 0.05, redo 0.06), confidence 0.84. surface_foam_NO noul 0.90. raft_note_met noul 0.36. I weighed that last one against the pixels in §1: I disagree on "fails", but the overshoot it points at is real.

## Per item (desktop d1440 = DPR1 · smallest phone = phone360, 1080x2340 at DPR3)

| Item | d1440 | phone360 | Image viewed | Pixel-level reason |
|---|---|---|---|---|
| Raft a / b / c idle | YES-WITH-NOTES | YES-WITH-NOTES | `d1440-idle.png` (board 2x crop), s13-old vs s13 side-by-side; `phone360-strips.png`; sprites R2 · live · S13 b/a/c on water | Warm orange top with rope and log separation readable. Game-size luma: 119 (desktop) and 99-102 (phone), against 111 and 94-97 today. Hue 22-23 at game size, still below plate dock wood luma 146. Numerals (cream on dark halo) read on every variant at 360, including two-digit 10-40. Note: the colour overshoots. See §1. |
| Raft break strips a/b/c (8 f) | YES-WITH-NOTES | YES-WITH-NOTES | `a13/raft_*_break_strip_sheet.png` over water, grey, black and white; `d1440-strips.png` cells 1-8 | f0 matches idle pixel for pixel. f0-f6 are new renders and only the empty f7 equals live, so no old/new mix. There is a one-frame colour step f2→f3 (sat 0.65→0.55, luma +8, the paler "wet" frame), but the live strip has the identical step (0.65→0.55), so it is inherited, not new. Clean alpha over black and white. |
| Raft return strips (5 f) | YES | YES | same | Frames are the break frames 4,2,1,0 played in reverse (maxDiff 0). Note: MANIFEST says `loadedByGame:false`, so the game does not load these. |
| Boat (hull + rig + pennant) | YES-WITH-NOTES | YES | `a13/grid_d1440_s13.png` and `grid_phone360_s13.png` (13 pick frames t000-t420); `a13/pennant_old_new.png` (4 devices); `a13/rigjoin.png` (own composite at -4/-2/0/+2/+4 deg) | Pennant skull is present and warm cream. On phone it reads as skull and crossbones. At desktop DPR1 it shrinks to a ~5 px white mark. The main-sail skull carries the identity, so this is not a blocker. Hull to rigging: the mast runs continuously into the hull stub at every angle. I saw no gap, slide or pop in any of the 13 frames on 4 devices. |
| Boat wreck strip (5 f) | YES | YES | `a13/boat_wreck_strip_sheet.png`; `d1440-strips.png` cells 25-29; `phone360-strips.png` 16-20 | f0 equals the idle hull+rig composite (0 alpha mismatch, 0 rgb diff), so the handover does not pop. The skull, patch and pennant match the new rig. The submerged tint goes from (87,112,117) at a=107 to a deeper water read over the board cyan, and reads as sinking. It is not the old dark teal (live f4 31,85,92). |
| Closed chest | YES | YES | `a13/chest_lid_open_strip_sheet.png` f0; `d1440-lid.png` cell 17; `phone360-lid.png` cell 11 | Unchanged since R4 (md5). Iron bands, brass corners and the keyhole plate all read at 360. |
| Open chest + lid strip (rest f2 = 50°) | YES | YES | `d1440-settled.png`, `d1440-lid.png`, `phone360-lid.png` cells 11-16 | Lid rest f2 shows the lid exterior at about 50°. Gold heap with red and green gems is recognisable, and the coins read as a heap, not as donut rings. f3-f5 go fully upright, and which frame it rests on depends on the cap in code. |
| Pick splash (6 f) | YES-WITH-NOTES | YES-WITH-NOTES | `a13/pick_splash_strip_sheet.png`; `a13/p360_splash_old_new.png` t080-t260 | Recolour (225,243,243) fits the new water, up from the old (237,252,249). Inherited flaw: for about 100 ms (t190-t225) the droplets and ring draw over the boat deck, as white specks inside the hull. |
| Boat ripple | YES-WITH-NOTES | YES-WITH-NOTES | pick frames t260-t420 | Reads as a faint ring around the hull. It is the only FX left neutral white (255,255,250). Splash and foam went cyan-white (225,243,243), so the recolour is not applied consistently. Barely visible at game size. |
| **Chest surface foam (6 f)** | **NO** | **NO** | `a13/p360_coins_old_new.png` (old row above new); `d_sfoam-coins_board2x.png` cells 17-22; `a13/chest_surface_foam_strip_sheet.png` | The strip is a closed ellipse with a tinted fill, drawn ABOVE the chest. Its back arc crosses the chest front at lock height, plainly in f0-f2 on both sizes, so it reads as a white ring painted on the chest rather than foam at the waterline. That fails Tim's water-contact note. The live game shows it identically, so it is inherited, but it plays on every win. |
| Coin spray | YES | YES | `a13/p360_coins_old_new.png`; `d1440-sfoam-coins.png` | Gold now sits on the heap's ramp: G/R 0.726 vs heap 0.697, median luma 152 vs the old temporary lemon 190. On phone the coins read as oval gold discs with dark rims. On desktop they are small gold flecks, which is fine for a spray. |

## Tim's four notes

1. **Raft (warm and light enough, not a dark red-brown mass): MET, but overshot.** Sprite luma 141 sits well above the approved R2 example (98) and also above today's live (127). Hue 25 / G/R 0.606 is more yellow than both the R2 example (hue 16, G/R 0.48) and the plate dock wood (hue 19.7, G/R 0.538). It is not too light: game-size 119 is still under plate wood 146. The cost is that the board now looks almost the same as today, with only +8 luma on desktop and +4 on phone (see the side-by-side). R2's richer wood colour, which Tim approved as the direction, has mostly gone back to the live orange. Only R2's geometry survives (b n=48126 = R2 mask). This is a Tim call, not a blocker. See fix 2.
2. **Boat: MET.** The pennant skull is present and readable on phone, and is only a mark at desktop DPR1. The hull-rig join is continuous through all motion frames. The maker's `3_hull_rig_join` metric is vacuous: the seam window holds a constant 3120 px at every angle, so it does not measure the rig. My evidence for this note is visual and comes from my own composite.
3. **Chests: MET.** The R4 files are byte-unchanged. Bands, brass and treasure read at 360, and the lid rests at f2, about 50°.
4. **Whole set: NOT MET until fix 1.** One camera, one key light (light_s13 key az 80 / el 25 on every object), one material register (Blender wood, black sail, brass), and nothing old mixed into a new animation. The wreck and FX recolours mostly fit the new water and the coins fit the gold ramp. Water contact fails on the chest surface foam (NO) and, briefly, on the pick splash over the deck. The board reads calm, with 40 consistent rafts and numerals as the brightest element. With fix 1 the set clears the casino-AAA bar for this register.

## Ranked fix backlog

1. **BLOCKING · `chest_surface_foam_strip.png` (maker).** Erase the back arc: in every frame, remove the ring pixels that fall inside the chest base silhouette (lid-strip f0 alpha at the same canvas box) above the front arc. Keep only the front arc, plus the side arcs outside the chest. Optionally drop the tinted interior fill. This is a file-level drop-in with the same box, and no code change is needed. Expected effect: foam hugs the chest at the waterline instead of a white ring across the lock. Verify by recapturing `sfoam-coins` on d1440 and phone360 and viewing cells 17-19.
2. **Tim A/B · raft colour (maker → Tim).** Render one midpoint raft set: sprite luma about 120-125, hue about 20, G/R about 0.54-0.56 (plate dock wood). Show S13 vs midpoint on the phone360 board. Expected effect: the top stays warm and light and keeps the R2 wood direction Tim approved, instead of falling back to today's orange. Ship S13 as-is only if Tim prefers it.
3. **Notes · `pick_splash_strip.png` (maker; or dev z-order).** Mask the droplets and ring out of the hull silhouette for f2-f4, the same method as fix 1. Expected effect: no white specks inside the deck.
4. **Note · `boat_ripple.png` (maker).** Recolour from (255,255,250) to the shared cyan-white (225,243,243) so all water FX share one tint.
5. **Note · `boat_rig.png` pennant (maker, optional).** Scale the pennant skull about 1.3x, or raise its contrast, so it reads as a skull and not a dot at desktop DPR1.
6. **Note · dev, not art.** At t040 the raft numeral ("10" / "7") still shows under the falling boat, a double numeral for one frame. This is choreography and is the same in old and new.
7. **Note · maker's measure script.** Replace `3_hull_rig_join` with a window that contains rig pixels: the mast foot below the sail (x 205-245, y 250-300 canvas) on the rig layer alone. It should differ between angles and must fail on a deliberately offset rig.

## Integration answer
The set may go into the real game **after fix 1** (one file, same box, no code). Show fix 2 to Tim as an A/B before or right after integration. Fixes 3-7 are polish and do not block.

---

## R2 DELTA (fix round r2, maker re-rendered 2026-10-01 23:49-23:54) · claude-opus-5-5 · read-only

Scope: fix 1, fix 3 + ripple, and the raft A/B. Changed files this round (new md5): `chest_surface_foam_strip`, `pick_splash_strip`, `boat_ripple`, `boat_rig` (pennant skull), `boat_water_shadow`, `boat_wreck_strip`. Chest and lid R4 files are still byte-unchanged.

| Item | d1440 | phone360 (+ iphone14pro, pixel7) | Image viewed | Pixel-level reason |
|---|---|---|---|---|
| **Fix 1 · chest surface foam** | **YES** | **YES** | `chest_surface_foam_strip.png` over 4 backgrounds; my own canvas composite with lid f2 × foam f0-f5; `{d1440,phone360,iphone14pro}-sfoam-coins.png` chest cells | The closed ellipse is gone. Each frame is now only the front waterline arc, which follows the chest's base silhouette (it steps where the base steps) and fades from f0 to f4. No pixel crosses the front panel or the lock in any frame on any device. It reads as a thin bright water edge at the chest base. Note: the line is now almost neutral white, median (247,252,248) with 48 % of pixels b<r, a little whiter than the splash. |
| **Fix 3 · pick splash f2-f4** | **YES-WITH-NOTES** | **YES-WITH-NOTES** | `pick_splash_strip.png` sheet (f1-f4 now masked by the hull silhouette); `phone360-pick-t140…t420` new vs s13-old; `d1440-pick-*` | The droplets in the deck at t190 are gone. At t225 at most 1-2 faint specks sit at the stern rim (old: about 15 specks inside the deck). Note: f0 (t140-t165) is still a closed ring with a centre dash sitting over the bottom planks of the hull. It lasts about 1 frame and is out of this round's scope, but the same masking would close it. |
| **Boat ripple · same family** | **YES** | **YES** | `boat_ripple.png` over 4 backgrounds; pick t260-t420 | Now (239,249,246): G>R, B>R, 0 % b<r. It sits between splash (226,244,243) and foam (247,252,248), so all three are the same cyan-white family. Clean soft ring and no hard edge. |
| Boat rig / pennant (changed) | YES | YES | `pick-t420` d1440 + phone360 vs the first-pass crop; raw rig crop | The pennant skull is larger, about 1.3x, so desktop DPR1 now shows a skull-shaped mark instead of a dot. Wreck f0 still equals the idle hull+rig composite exactly (0 alpha mismatch, 0 rgb diff), so the handover does not pop. |
| Wreck strip + water shadow (changed) | YES | YES | `phone360-strips.png` cells 16-20 | Same read as the first pass: it floods, sinks and ghosts in the new water tint. No regression. |

### Raft A/B (advice; Tim decides)
Viewed `raft-ab-d1440.png` and `raft-ab-phone360.png`, plus a 2x crop of cells 16/17 per panel. Measured on the phone360 panels with one warm-wood mask across all three (numeral halo included, identical in all three):

| | median luma | p90 luma (lit top) | hue | G/R |
|---|---|---|---|---|
| A (S13) | 108 | **151** | 16 | 0.49 |
| B (midpoint) | 102 | **133** | 14 | 0.46 |
| live today | 92 | 141 | 21 | 0.58 |

**Recommendation: A.** Tim's note is about the top surface: "bovenvlak warm en voldoende licht". In the composite the difference shows up on top of the rafts. A keeps the lit tops 18 luma brighter than B (p90 151 vs 133), so the log grain and the light top edges stay visible, and the dark numeral plaque stands clear of the wood. On B the plaque merges into the deeper wood. In game B also comes out redder (hue 14) than its sprite target (hue 20), so it moves one step back toward the red-brown mass Tim warned against, not toward the dock wood. A is still clearly warmer and lighter than today's live (median 108 vs 92), so the change is visible.

**Numerals at 360:** all 40 read in both A and B: cream on the dark plaque, two digits included (10-40). Contrast is equal because the plaque is the same art. B's only advantage is a deeper, richer wood that is closer to the approved R2 colour. If that is what Tim wants, B is acceptable. It is not a blocker either way.

### Regression check vs first pass
None found. The chest/lid R4 bytes are unchanged, rafts A equal the first-pass numbers, wreck handover is pixel-exact, and the rig changed only in the pennant skull. Open from the first pass and not in this round's scope: the one-frame numeral double under the falling boat (dev), and the vacuous maker seam metric.

### R2 integration answer
**YES. The set may go into the real game now** with raft A (or B if Tim picks it). There is no NO and no blocker on any of Tim's four notes. Remaining polish: mask splash f0 out of the hull, and tint the foam line slightly toward the splash cyan-white.
