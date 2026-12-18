#!/bin/bash
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
L=output/s35/render-all.log
: > $L
r() { echo "=== $*" >> $L; "$B" -b output/blender/cast.blend --python "$@" >> $L 2>&1; }

# ---------------- THIEF
r tools/blender-cast.py -- rewalk thiefglb D,U,L --tag thiefglb_s35
r tools/blender-clips.py -- render idle_break D,U,L
r tools/blender-clips.py -- render celebrate D,U,L
r tools/blender-clips.py -- render hit D,U,L --frames 72 --tag thief_hit72
echo "THIEF DONE" >> $L
# ---------------- WARDEN
r tools/blender-cast.py -- rewalk wardenglb D,U,L --tag wardenglb_s35
r tools/blender-cast.py -- rewalk wardenglb D,U,L --pitch 13 --tag wardenglb_s35_loom
r tools/blender-clips-warden.py -- render search D,U,L
r tools/blender-clips-warden.py -- render caught D,U,L
r tools/blender-clips-warden.py -- render withdraw D,U,L
r tools/blender-clips-warden.py -- render lunge D,U,L --frames 60 --tag warden_lunge60
echo "WARDEN DONE" >> $L
# ---------------- GHOSTS
for c in cyan violet pink white; do
  case $c in cyan) wt=ghost;; *) wt=ghost_$c;; esac
  rm -rf output/blender/$wt output/fal/${wt}D output/fal/${wt}U output/fal/${wt}L    # 30 f -> 12 f
  r tools/blender-cast.py -- rewalk ghost_$c D,U,L --tag $wt
  r tools/blender-clips-ghost.py -- render $c taunt D,U,L
  r tools/blender-clips-ghost.py -- render $c sprint D,U,L
  r tools/blender-clips-ghost.py -- render $c strike D,U,L --frames 24 --base 701
  r tools/blender-clips-ghost.py -- render $c spook D,U,L --frames 48 --base 801
  echo "GHOST $c DONE" >> $L
done
echo "ALL RENDERS DONE" >> $L
