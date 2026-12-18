#!/bin/bash
# S37 · every sheet the cast ships, re-rendered under the ONE rig. Same set as S35/S36 (2 466 frames),
# new tags so the S36 raws stay on disk as the control this pass is measured against.
#   thief  walk 12 + idle_break 30 + hit 72 + celebrate 30
#   warden walk 12 + loom 12 + search 30 + lunge 60 + caught 30 + withdraw 30
#   ghosts x4  walk 12 + taunt 30 + sprint 12 + strike 24 + spook 48
# SWOOBAH_S37_LOOK=0 reproduces the S36 raws byte for byte (proven, output/s37/CONTROL.txt).
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
L=output/s37/render-all.log
: > $L
r() { echo "=== $* @ $(date +%T)" >> $L; "$B" -b output/blender/cast.blend --python "$@" >> $L 2>&1; }

# ---------------- THIEF
r tools/blender-cast.py -- rewalk thiefglb D,U,L --tag thiefglb_s37
r tools/blender-clips.py -- render idle_break D,U,L --tag thief_idle_break_s37
r tools/blender-clips.py -- render celebrate D,U,L --tag thief_celebrate_s37
r tools/blender-clips.py -- render hit D,U,L --frames 72 --tag thief_hit72_s37
echo "THIEF DONE $(date +%T)" >> $L
# ---------------- WARDEN
r tools/blender-cast.py -- rewalk wardenglb D,U,L --tag wardenglb_s37
r tools/blender-cast.py -- rewalk wardenglb D,U,L --pitch 13 --tag wardenglb_s37_loom
r tools/blender-clips-warden.py -- render search D,U,L --tag warden_search_s37
r tools/blender-clips-warden.py -- render caught D,U,L --tag warden_caught_s37
r tools/blender-clips-warden.py -- render withdraw D,U,L --tag warden_withdraw_s37
r tools/blender-clips-warden.py -- render lunge D,U,L --frames 60 --tag warden_lunge60_s37
echo "WARDEN DONE $(date +%T)" >> $L
# ---------------- GHOSTS
for c in cyan violet pink white; do
  r tools/blender-cast.py -- rewalk ghost_$c D,U,L --tag ghost_s37_$c
  r tools/blender-clips-ghost.py -- render $c taunt D,U,L --tag ghost_${c}_taunt_s37
  r tools/blender-clips-ghost.py -- render $c sprint D,U,L --tag ghost_${c}_sprint_s37
  r tools/blender-clips-ghost.py -- render $c strike D,U,L --frames 24 --base 701 --tag ghost_${c}_strike_s37
  r tools/blender-clips-ghost.py -- render $c spook D,U,L --frames 48 --base 801 --tag ghost_${c}_spook_s37
  echo "GHOST $c DONE $(date +%T)" >> $L
done
echo "ALL RENDERS DONE $(date +%T)" >> $L
