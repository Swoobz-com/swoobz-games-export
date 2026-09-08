#!/bin/bash
# S38 pass 1 - the WHITE ghost only, re-rendered on the new BONE albedo. Same tags as S37 so every
# downstream tool (anchor-copy.py, sheets, build-ghost-small.py) runs unmodified; the S37 white raws
# are overwritten and the S37 white SHEETS are the control (they are in git).
#   5 sets x 4 facings = 504 frames.  walk 12 + taunt 30 + sprint 12 + strike 24 + spook 48
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
L=output/cast-s38/render-white.log
: > $L
r() { echo "=== $* @ $(date +%T)" >> $L; "$B" -b output/blender/cast.blend --python "$@" >> $L 2>&1; }
for F in D,U,L R; do
  r tools/blender-cast.py -- rewalk ghost_white $F --tag ghost_s37_white
  r tools/blender-clips-ghost.py -- render white taunt  $F --tag ghost_white_taunt_s37
  r tools/blender-clips-ghost.py -- render white sprint $F --tag ghost_white_sprint_s37
  r tools/blender-clips-ghost.py -- render white strike $F --frames 24 --base 701 --tag ghost_white_strike_s37
  r tools/blender-clips-ghost.py -- render white spook  $F --frames 48 --base 801 --tag ghost_white_spook_s37
  echo "FACINGS $F DONE $(date +%T)" >> $L
done
echo "WHITE RENDERS DONE $(date +%T)" >> $L
