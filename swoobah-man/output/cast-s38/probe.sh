#!/bin/bash
# S38 · the white-ghost pigment probe. ONE frame per facing, white only -- the other three ghosts and
# the thief are NOT re-rendered because they are not changing, and their shipped sheets are the truth
# that the new white has to clear dE00 20 against.
#   usage: bash output/cast-s38/probe.sh <tag> "<mid>/<dark>/<hem>"
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
T=$1; PAL=$2
L=output/cast-s38/probe.log
export SWOOBAH_S37_PAL="white=${PAL}"
"$B" -b output/blender/cast.blend --python tools/blender-cast.py -- render ghost_white D,U,L,R 1 --tag s38${T}_white >> $L 2>&1
python tools/blender-post.py s38${T}_white D,U,L,R --lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7 >> $L
