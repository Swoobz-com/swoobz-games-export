#!/bin/bash
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
export SWOOBAH_S35_E="$1"
"$B" -b output/blender/cast.blend --python tools/blender-cast.py -- rewalk ghost_cyan D --frames 1 --tag _g > output/blender/_g.log 2>&1
python tools/blender-post.py _g D --lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7 >/dev/null
python output/s35/probe.py _gD 18,36,494,497 256 "$2" --hem "#76f9e3"
