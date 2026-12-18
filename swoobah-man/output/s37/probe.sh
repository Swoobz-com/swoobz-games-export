#!/bin/bash
# S37 · the fast tuning loop: ONE frame (the rest pose, frame 1) per body, posted with the shipped
# post params, measured by output/s37/measure.py. Six renders instead of 2 466.
#   usage: bash output/s37/probe.sh [tagsuffix]
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
S=${1:-p}
L=output/s37/probe.log
: > $L
r() { "$B" -b output/blender/cast.blend --python "$@" >> $L 2>&1; }
r tools/blender-cast.py -- render thiefglb D 1 --tag s37${S}_thief
r tools/blender-cast.py -- render wardenglb D 1 --tag s37${S}_warden
for c in cyan violet pink white; do r tools/blender-cast.py -- render ghost_$c D 1 --tag s37${S}_$c; done
T="--lift ${TLIFT:-0.90} --gamma ${TGAMMA:-1.02} --bloom 0.62 --radius 7"
W="--lift ${WLIFT:-0.90} --gamma ${WGAMMA:-1.00} --bloom 0.62 --radius 7"
G="--lift ${GLIFT:-1.00} --gamma ${GGAMMA:-0.94} --bloom 0.62 --radius 7"
python tools/blender-post.py s37${S}_thief D $T >> $L
python tools/blender-post.py s37${S}_warden D $W >> $L
for c in cyan violet pink white; do python tools/blender-post.py s37${S}_$c D $G >> $L; done
python output/s37/measure.py $S
