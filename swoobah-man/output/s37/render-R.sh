#!/bin/bash
# S37 pass 4 · R AS A REAL DIRECTION.
#
# Camera gate 3a (the L still vs the MIRRORED R still, mean |diff| floor 8) went red at 8.34 on the
# board and 6.53 -> 9.11 on the sheets, and it is a CONTENT difference, not registration (dy = 0 was
# optimal). The cause is this pass: S37's ember rim is a Fresnel term lit by a rig whose key, spec and
# fill all sit OFF the mirror plane (key x -3.0, spec x -1.9, fill x +2.8). Under S35's near-symmetric
# broad key a left-lit body mirrored onto a right-lit one to within 6.5; under one directional sun it
# does not, and it should not -- a body walking right is lit from the other side.
#
# So R stops being a mirror of L and becomes its own render, under the SAME rig, at the SAME shared
# bbox. 822 frames: thief 144, warden 174, ghosts 4 x 126.
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
L=output/s37/render-R.log
: > $L
r() { echo "=== $* @ $(date +%T)" >> $L; "$B" -b output/blender/cast.blend --python "$@" >> $L 2>&1; }
r tools/blender-cast.py -- rewalk thiefglb R --tag thiefglb_s37
r tools/blender-clips.py -- render idle_break R --tag thief_idle_break_s37
r tools/blender-clips.py -- render celebrate R --tag thief_celebrate_s37
r tools/blender-clips.py -- render hit R --frames 72 --tag thief_hit72_s37
echo "THIEF R DONE $(date +%T)" >> $L
r tools/blender-cast.py -- rewalk wardenglb R --tag wardenglb_s37
r tools/blender-cast.py -- rewalk wardenglb R --pitch 13 --tag wardenglb_s37_loom
r tools/blender-clips-warden.py -- render search R --tag warden_search_s37
r tools/blender-clips-warden.py -- render caught R --tag warden_caught_s37
r tools/blender-clips-warden.py -- render withdraw R --tag warden_withdraw_s37
r tools/blender-clips-warden.py -- render lunge R --frames 60 --tag warden_lunge60_s37
echo "WARDEN R DONE $(date +%T)" >> $L
for c in cyan violet pink white; do
  r tools/blender-cast.py -- rewalk ghost_$c R --tag ghost_s37_$c
  r tools/blender-clips-ghost.py -- render $c taunt R --tag ghost_${c}_taunt_s37
  r tools/blender-clips-ghost.py -- render $c sprint R --tag ghost_${c}_sprint_s37
  r tools/blender-clips-ghost.py -- render $c strike R --frames 24 --base 701 --tag ghost_${c}_strike_s37
  r tools/blender-clips-ghost.py -- render $c spook R --frames 48 --base 801 --tag ghost_${c}_spook_s37
  echo "GHOST R $c DONE $(date +%T)" >> $L
done
echo "R RENDERS DONE $(date +%T)" >> $L
