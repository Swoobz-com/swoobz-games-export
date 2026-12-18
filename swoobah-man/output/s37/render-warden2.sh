#!/bin/bash
# S37 pass 6 · the warden alone, after the visor F-curve fix (cast.blend carries a baked emission
# animation that beat the look pass's default_value, so the walk sheet took the S37 strength and the
# clip sheets did not -- search/withdraw/lunge f0 measured 26/255 against the walk f0 they must BE).
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
L=output/s37/render-warden2.log
: > $L
r() { echo "=== $* @ $(date +%T)" >> $L; "$B" -b output/blender/cast.blend --python "$@" >> $L 2>&1; }
D=D,U,L,R
r tools/blender-cast.py -- rewalk wardenglb $D --tag wardenglb_s37
r tools/blender-cast.py -- rewalk wardenglb $D --pitch 13 --tag wardenglb_s37_loom
r tools/blender-clips-warden.py -- render search $D --tag warden_search_s37
r tools/blender-clips-warden.py -- render caught $D --tag warden_caught_s37
r tools/blender-clips-warden.py -- render withdraw $D --tag warden_withdraw_s37
r tools/blender-clips-warden.py -- render lunge $D --frames 60 --tag warden_lunge60_s37
echo "WARDEN2 DONE $(date +%T)" >> $L
