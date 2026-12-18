#!/bin/bash
# S37 pass 2: the two things the first pass measured wrong.
#   WARDEN  w_width 1.25 -> 1.45. The S36 warden was NARROWER than a ghost (drawn 44.3 px vs 54.9),
#           so x1.25 only got him to parity; x1.45 lands 1.22x a ghost, which is what "broad" meant.
#   TAUNT   the gains, at scale 1.55, put the clip's union at x [12,500] and the ghost family's
#           SHARED bbox is [18,36,494,497]. A clip may not grow the family box.
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
L=output/s37/render-fix.log
: > $L
r() { echo "=== $* @ $(date +%T)" >> $L; "$B" -b output/blender/cast.blend --python "$@" >> $L 2>&1; }
r tools/blender-cast.py -- rewalk wardenglb D,U,L --tag wardenglb_s37
r tools/blender-cast.py -- rewalk wardenglb D,U,L --pitch 13 --tag wardenglb_s37_loom
r tools/blender-clips-warden.py -- render search D,U,L --tag warden_search_s37
r tools/blender-clips-warden.py -- render caught D,U,L --tag warden_caught_s37
r tools/blender-clips-warden.py -- render withdraw D,U,L --tag warden_withdraw_s37
r tools/blender-clips-warden.py -- render lunge D,U,L --frames 60 --tag warden_lunge60_s37
echo "WARDEN REDONE $(date +%T)" >> $L
for c in cyan violet pink white; do
  r tools/blender-clips-ghost.py -- render $c taunt D,U,L --tag ghost_${c}_taunt_s37
  echo "TAUNT $c REDONE $(date +%T)" >> $L
done
echo "FIX RENDERS DONE $(date +%T)" >> $L
