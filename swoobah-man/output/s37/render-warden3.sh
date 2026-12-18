#!/bin/bash
# S37 pass 8 · the warden alone, for play-gate 1c. Albedo #2A2230@0.05 -> #503f50@1.00, his share of
# the cool fill 1.00 -> 0.10. Everything else in the rig is untouched.
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
L=output/s37/render-warden3.log
: > $L
r() { echo "=== $* @ $(date +%T)" >> $L; "$B" -b output/blender/cast.blend --python "$@" >> $L 2>&1; }
D=D,U,L,R
r tools/blender-cast.py -- rewalk wardenglb $D --tag wardenglb_s37
r tools/blender-cast.py -- rewalk wardenglb $D --pitch 13 --tag wardenglb_s37_loom
r tools/blender-clips-warden.py -- render search $D --tag warden_search_s37
r tools/blender-clips-warden.py -- render caught $D --tag warden_caught_s37
r tools/blender-clips-warden.py -- render withdraw $D --tag warden_withdraw_s37
r tools/blender-clips-warden.py -- render lunge $D --frames 60 --tag warden_lunge60_s37
echo "WARDEN3 DONE $(date +%T)" >> $L
