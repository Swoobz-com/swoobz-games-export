# Round 3 review (plateotty, 2026-09-18) - what I measured, and what I would NOT claim

Anchor: `art/directions/d14.jpg`. Everything below is measured on the SHIPPED file, in the frame
named on the row. L = BT.709 luma 0-255. Spend $1.50 of the $8 cap, 10 generations, 0 re-rolls.

## Gate table

| gate | window / denominator | target | measured | verdict |
|---|---|---|---|---|
| band, desktop backdrop alone | (390,62)-(1027,454) of 1440x900, 249 704 px | mean <=58, max <=120, std <=22 | 41.5 / 116.7 / 6.0 | PASS |
| band objects, desktop | worst single cell of 40 | <=10 % | 0.00 % (control: 0.0000 % open water, 100.0 % bastion) | PASS |
| band, phone backdrop alone | (0,0)-(1082,1876) of 1082x2402 | mean <=58, max <=120, std <=22 | 29.8 / 33.8 / 0.8 | PASS |
| band water, desktop assembled composite | band minus deck minus chassis, 33 098 px | mean <=58, max <=120, std <=22 | 38.0 / 43.1 / 5.5 | PASS |
| band water, phone assembled composite | 278 933 px | same | 29.1 / 33.8 / 1.8 | PASS |
| deck gutter, desktop | deck pixels alive inside the board rect, 60 890 px | mean 60-90, max <=130 | 74.9 / 101.7 | PASS |
| deck gutter, phone | 478 914 px | same | 76.8 / 102.3 | PASS |
| boat headroom, per tier | hull band (lower 45 % of the opaque support), idle AND lit | brightest channel <=148, S >=0.45 | idle 138.0/125.9/116.4, S 0.619/0.534/0.514; lit 139.7/133.4/116.7, S 0.450/0.450/0.450 | PASS |
| boat ladder | same window | hull mean L 70-110 | 94.6 / 92.8 / 86.1 | PASS |
| lit vs idle silhouette | alpha >127 | IoU high | 1.0000 on all three (alpha is bit-identical by construction) | PASS |
| gun recoil headroom | along each barrel axis, on the inpainted base | >=8 plate px | tl 18, tr 20, bl 46, br 31, phone left 59, right 59 | PASS |
| gun reassembly | the guns' OWN masks, 59 731 px desktop / 110 991 px phone | low | 1.297 % / 0.543 % of mask px differ by >8 L | PASS |
| keying, every green-screen plate | body alpha >127 | residue <=0.5 % | key-distance residue 0.0000 % everywhere; partial alpha 1.3-1.5 % of support | PASS |
| FX additive peak | per frame, composited-over-black luma | <=190 for the muzzle | 190.0 / 190.0 / 65.8 | PASS |

Cross-tier boat silhouette IoU (reported, not gated, because the tier signal is mast count):
t1 vs t2 0.166, t1 vs t3 0.156, t2 vs t3 0.563.

Cannon bboxes in 1440x900 desktop space: tl (111,88)-(214,190), tr (1186,83)-(1331,194),
bl (0,660)-(108,751), br (1301,638)-(1440,762). Phone, in 1082x2402: left (190,1954)-(430,2330),
right (720,1954)-(940,2320); both are entirely inside the bottom 28.6 % (y >= 1715) and below the
dilated band (y >= 1876).

## Findings the next agent needs

1. **The quoted phone board rect is wrong about the pitch.** (40,137)-(1042,1714) over 8 rows
   implies 197.1 px per row. The screenshot's own cell faces sit on a **181.0 px** pitch and the
   last row ends near y 1569, 145 px above the quoted bottom. Deck holes punched from the quoted
   rect lined up on rows 1-2 and had drifted a whole gap by row 8. Everything that must register
   now uses `geom.detected_cells()`: quoted origin, MEASURED pitch, quoted CSS cell size. The
   desktop rect checks out (113 + 4 x 59.5 + 51 = 402 against the quoted 403).
2. **The raft deck is inert until the DS board panel becomes transparent.** In
   `desktop-settled.png` the board panel is opaque at L 20-27, so a deck drawn under the grid is
   not visible at all. Both assembled frames draw the punched deck ABOVE the chassis to show what
   sec.5 asks for; the cell holes let the real DS cell faces through unchanged. That is a one-line
   CSS change in the game, and it is a prerequisite for this class shipping.
3. **On desktop only the two BOTTOM cannons are visible.** The top-left cannon sits behind the pay
   table panel and the top-right behind the ranks panel. Rank 0-2 (one cannon) and rank 3-5 (two)
   should use bl and br; the top two only pay off on a shorter viewport. Measured art-visible share
   of the screen: 54.6 % desktop, 47.8 % phone.
4. **The phone money strip prints over bright plank.** BALANCE / THIS ROUND / the bet value are
   bare text on the DS ground, and under them the gun deck reads at L 74-102. The DS needs a scrim
   there, or the deck has to end above y ~2050. I did not repaint the art to hide it.
5. **Mast count does not survive 58x51 as a countable feature.** I built a mast-group metric and it
   returned 3 / 3 / 2 for tiers 1 / 2 / 3 on the accepted sheet: the galleon's dark sails merge
   into one mass at cell size. What DOES separate the tiers at that size is sail VALUE (cream /
   striped / charcoal), hull colour (bare timber / teal / gold) and area. The grammar's "tier reads
   as mast count first" is not true at the shipped size and should be restated.

## What I would NOT claim

- **Not that Tim will like it.** I measured registration, luminance and keying. Nobody has seen
  this but me, and the anchor is a mockup, not a shipped frame.
- **Not that the band gate is satisfied for the whole game.** It is satisfied for the two states I
  composited (settled desktop, settled phone). Drawing, picked and force-win states paint volt and
  gold inside the band and were not measured.
- **Not that the inpaint behind the guns is invisible.** It is a 90-pass blur over a 12 px dilated
  hole and it reads as a smear if you look at it directly (`_qa/gun_strip.png`). It is covered by
  the gun at rest. A recoil beyond roughly 8-10 px will start to show it even though the geometric
  headroom measures 18-59 px.
- **Not that the cut guns are clean silhouettes.** Each carries its own cast shadow on the stone,
  so a recoil moves the shadow with the barrel. On the phone both cuts also carry a strip of
  shadowed parapet. If the rig needs a still shadow, the shadow has to be cut off the piece.
- **Not that the deck's wet waterline survives.** The crop takes the raft's interior at the board's
  aspect, so the generated dark soak and foam line at the raft's outer edge are mostly outside the
  14 px margin. What ships is plank, not plank-with-a-waterline.
- **Not that the lit boat state is a strong read.** Solved volt amplitudes are 0.109 / 0.120 /
  0.051 because hull saturation >= 0.45 is the binding constraint. It is a lantern, not a glow. If
  the rig wants more, the gate has to be restated on a lantern-local window instead of the hull
  band, and I would want that decided rather than quietly widened.
- **Not that the dolphin poses form a smooth arc.** They are three independent draws on one sheet;
  they share a camera and a scale but nobody has interpolated them. Rise and re-entry are close to
  mirror images, which will read as a flip unless the rig stages them differently.
- **Not that the phone backdrop earns its cost.** Its band is a flat field at mean L 29.8, std 0.8
  over the top 78 % of the frame, and the board is opaque on top of it. Every pixel that matters on
  the phone is the bottom gun deck and the raft deck. A solid colour would measure the same.
- **Not that `art_visible_share_of_screen` is the real number.** The chassis overlay treats every
  pixel above L 18 as fully opaque, so translucent DS surfaces are counted as blockers. The figure
  under-states how much art the player sees; it never over-states it.
