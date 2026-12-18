#!/bin/bash
# S35 · every raw render -> the keyed frames build-sheets.py reads. Post params of record:
#   thief   --lift 0.90 --gamma 1.02 --bloom 0.62 --radius 7   (was 1.22 / 0.88 / 0.40)
#   warden  --lift 0.90 --gamma 1.00 --bloom 0.62 --radius 7   (was 1.30 / 0.85 / 0.55)
#   ghosts  --lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7   (was the defaults 1.0 / 1.0 / 0.55)
# The pre-S35 numbers were RECOVERED numerically (output/s35/recover.py / recover2.py: each one
# reproduces the shipped keyed frame at max abs diff 0/255), which is how we know what changed.
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
T="--lift 0.90 --gamma 1.02 --bloom 0.62 --radius 7"
W="--lift 0.90 --gamma 1.00 --bloom 0.62 --radius 7"
G="--lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7"
for t in thiefglb_s35 thief_idle_break thief_hit72 thief_celebrate; do python tools/blender-post.py $t D,U,L $T; done
for t in wardenglb_s35 wardenglb_s35_loom warden_search warden_lunge60 warden_caught warden_withdraw; do python tools/blender-post.py $t D,U,L $W; done
for c in cyan violet pink white; do
  case $c in cyan) wt=ghost;; *) wt=ghost_$c;; esac
  python tools/blender-post.py $wt D,U,L $G
  for k in taunt sprint strike spook; do python tools/blender-post.py ghost_${c}_${k} D,U,L $G; done
done
echo POST DONE
