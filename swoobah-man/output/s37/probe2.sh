#!/bin/bash
# S37 pass 5 · the four-facing probe: ONE frame per facing per ghost + the warden, ~2 min a round.
# Four facings because the two open questions of this pass -- the eyes on the back, and the drawn
# colour separation -- are both per-facing questions that a D-only probe cannot answer.
set -e
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
S=$1
L=output/s37/probe2.log
: > $L
for c in cyan violet pink white; do
  "$B" -b output/blender/cast.blend --python tools/blender-cast.py -- render ghost_$c D,U,L,R 1 --tag s37${S}_$c >> $L 2>&1
  python tools/blender-post.py s37${S}_$c D,U,L,R --lift ${GLIFT:-1.00} --gamma ${GGAMMA:-0.94} --bloom 0.62 --radius 7 >> $L
done
"$B" -b output/blender/cast.blend --python tools/blender-cast.py -- render wardenglb D,U,L,R 1 --tag s37${S}_warden >> $L 2>&1
python tools/blender-post.py s37${S}_warden D,U,L,R --lift ${WLIFT:-0.90} --gamma 1.00 --bloom 0.62 --radius 7 >> $L
"$B" -b output/blender/cast.blend --python tools/blender-cast.py -- render thiefglb D 1 --tag s37${S}_thief >> $L 2>&1
python tools/blender-post.py s37${S}_thief D --lift ${TLIFT:-1.10} --gamma 1.02 --bloom 0.62 --radius 7 >> $L
python output/s37/drawn.py $S
