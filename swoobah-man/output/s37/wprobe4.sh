#!/bin/bash
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
"$B" -b output/blender/cast.blend --python tools/blender-cast.py -- render wardenglb D,U,L,R 1 --tag s37$1_warden > output/s37/wprobe4.log 2>&1
python tools/blender-post.py s37$1_warden D,U,L,R --lift 0.90 --gamma 1.00 --bloom 0.62 --radius 7 >> output/s37/wprobe4.log
