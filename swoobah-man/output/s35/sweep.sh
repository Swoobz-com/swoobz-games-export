#!/bin/bash
# usage: sweep.sh "<S35_E string>" <tag suffix>
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
E="$1"; S="$2"
export SWOOBAH_S35_E="$E"
for w in "thiefglb:_p${S}_thief" "wardenglb:_p${S}_warden" "ghost_cyan:_p${S}_ghost"; do
  who=${w%%:*}; tag=${w##*:}
  "$B" -b output/blender/cast.blend --python tools/blender-cast.py -- rewalk $who D --frames 3 --tag $tag > output/blender/$tag.log 2>&1
done
python tools/blender-post.py _p${S}_thief D --lift 1.22 --gamma 0.88 --bloom 0.62 --radius 7 >/dev/null
python tools/blender-post.py _p${S}_warden D --lift 1.3 --gamma 0.85 --bloom 0.62 --radius 7 >/dev/null
python tools/blender-post.py _p${S}_ghost D --lift 1.00 --gamma 0.94 --bloom 0.62 --radius 7 >/dev/null
echo "--- $E"
python output/s35/probe.py _p${S}_thiefD 93,5,415,433 128 "thief p$S"
python output/s35/probe.py _p${S}_wardenD 39,36,430,456 128 "warden p$S"
python output/s35/probe.py _p${S}_ghostD 18,36,494,497 256 "ghost p$S" --hem "#76f9e3"
