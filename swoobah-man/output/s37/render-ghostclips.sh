#!/bin/bash
# S37 pass 3: every ghost CLIP re-rendered after the key-ordering fix (see blender-clips-ghost.py).
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
L=output/s37/render-ghostclips.log
: > $L
r() { echo "=== $* @ $(date +%T)" >> $L; "$B" -b output/blender/cast.blend --python "$@" >> $L 2>&1; }
for c in cyan violet pink white; do
  r tools/blender-clips-ghost.py -- render $c taunt D,U,L --tag ghost_${c}_taunt_s37
  r tools/blender-clips-ghost.py -- render $c sprint D,U,L --tag ghost_${c}_sprint_s37
  r tools/blender-clips-ghost.py -- render $c strike D,U,L --frames 24 --base 701 --tag ghost_${c}_strike_s37
  r tools/blender-clips-ghost.py -- render $c spook D,U,L --frames 48 --base 801 --tag ghost_${c}_spook_s37
  echo "GHOST CLIPS $c DONE $(date +%T)" >> $L
done
echo "GHOST CLIPS DONE $(date +%T)" >> $L
