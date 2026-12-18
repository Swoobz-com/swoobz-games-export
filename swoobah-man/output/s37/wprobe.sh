#!/bin/bash
# S37 · the warden-only fast loop (one frame, ~9 s) -- he took the most iterations by far.
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
S=$1
"$B" -b output/blender/cast.blend --python tools/blender-cast.py -- render wardenglb D 1 --tag s37${S}_warden > output/s37/wprobe.log 2>&1
python tools/blender-post.py s37${S}_warden D --lift ${WLIFT:-0.90} --gamma 1.00 --bloom 0.62 --radius 7 >> output/s37/wprobe.log
