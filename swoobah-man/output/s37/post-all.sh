#!/bin/bash
# S37 . every raw render -> the keyed frames build-sheets.py reads. Post params of record:
#   thief   --lift 1.46 --gamma 1.02 --bloom 0.62 --radius 7   (S35/S36: 0.90 / 1.02)
#   warden  --lift 0.90 --gamma 1.00 --bloom 0.62 --radius 7   (unchanged from S35/S36)
#   ghosts  --lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7   (unchanged from S35/S36)
# Only the thief's LIFT moved, and it moved because the pass took the top key from 200 W to 90 W:
# at the shipped 0.90 he measured L 0.46 against his own S35 0.517 and dE00 14 off his own colour,
# which is a drift, not a decision. At 1.10 he lands dE00 7.4.
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
T="--lift 1.46 --gamma 1.02 --bloom 0.62 --radius 7"
W="--lift 0.90 --gamma 1.00 --bloom 0.62 --radius 7"
G="--lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7"
for t in thiefglb_s37 thief_idle_break_s37 thief_hit72_s37 thief_celebrate_s37; do python tools/blender-post.py $t D,U,L,R $T; done
for t in wardenglb_s37 wardenglb_s37_loom warden_search_s37 warden_lunge60_s37 warden_caught_s37 warden_withdraw_s37; do python tools/blender-post.py $t D,U,L,R $W; done
for c in cyan violet pink white; do
  python tools/blender-post.py ghost_s37_$c D,U,L,R $G
  for k in taunt sprint strike spook; do python tools/blender-post.py ghost_${c}_${k}_s37 D,U,L,R $G; done
done
echo POST DONE
