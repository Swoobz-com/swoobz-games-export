#!/bin/bash
# S37 FINAL RENDER · one pass, all four facings, every set, under the locked rig.
#   R is a REAL direction now (camera 3a), the four ghost pigments are the pass-5 re-cut, the ghosts'
#   eyes sit on the dome so they read from every facing, and the warden's visor is restored.
#   thief 144 x 4 = 576 · warden 174 x 4 = 696 · ghosts 4 x 126 x 4 = 2016   ->  3 288 frames
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
L=output/s37/render-final.log
: > $L
r() { echo "=== $* @ $(date +%T)" >> $L; "$B" -b output/blender/cast.blend --python "$@" >> $L 2>&1; }
D=D,U,L,R
r tools/blender-cast.py -- rewalk thiefglb $D --tag thiefglb_s37
r tools/blender-clips.py -- render idle_break $D --tag thief_idle_break_s37
r tools/blender-clips.py -- render celebrate $D --tag thief_celebrate_s37
r tools/blender-clips.py -- render hit $D --frames 72 --tag thief_hit72_s37
echo "THIEF DONE $(date +%T)" >> $L
r tools/blender-cast.py -- rewalk wardenglb $D --tag wardenglb_s37
r tools/blender-cast.py -- rewalk wardenglb $D --pitch 13 --tag wardenglb_s37_loom
r tools/blender-clips-warden.py -- render search $D --tag warden_search_s37
r tools/blender-clips-warden.py -- render caught $D --tag warden_caught_s37
r tools/blender-clips-warden.py -- render withdraw $D --tag warden_withdraw_s37
r tools/blender-clips-warden.py -- render lunge $D --frames 60 --tag warden_lunge60_s37
echo "WARDEN DONE $(date +%T)" >> $L
for c in cyan violet pink white; do
  r tools/blender-cast.py -- rewalk ghost_$c $D --tag ghost_s37_$c
  r tools/blender-clips-ghost.py -- render $c taunt $D --tag ghost_${c}_taunt_s37
  r tools/blender-clips-ghost.py -- render $c sprint $D --tag ghost_${c}_sprint_s37
  r tools/blender-clips-ghost.py -- render $c strike $D --frames 24 --base 701 --tag ghost_${c}_strike_s37
  r tools/blender-clips-ghost.py -- render $c spook $D --frames 48 --base 801 --tag ghost_${c}_spook_s37
  echo "GHOST $c DONE $(date +%T)" >> $L
done
echo "FINAL RENDERS DONE $(date +%T)" >> $L
