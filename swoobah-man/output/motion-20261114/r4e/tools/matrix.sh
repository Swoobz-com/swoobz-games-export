#!/bin/bash
# r4e logic matrix (from r4d): after (5491, new CA) vs before (5492, BASE), hash only, 8 seeds, dt 16.667, both pages,
# desktop and phone. Must-fail control: after at dt 16.7 vs after at dt 16.667 (same build, same seeds, different step).
cd "$(dirname "$0")"
export VDATA="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/r4e/data/vdata"
L="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/r4e/logs/matrix"
mkdir -p "$VDATA" "$L"
S=2,8,20,23,34,40,39,11
job() { node vrun.mjs synth $1 $2 $4 $3 $S L-$1-$2-$3-$4 hashonly > $L/L-$1-$2-$3-$4.log 2>&1; }
for cfg in "desktop def 16.667" "desktop env 16.667" "phone def 16.667" "phone env 16.667"; do
  set -- $cfg
  job after $1 $2 $3 & job before $1 $2 $3 &
  wait
done
node vrun.mjs synth after desktop 16.7 def 2,8,20 L-after-desktop-def-16.7 hashonly > $L/ctrl.log 2>&1
sed -e 's#r4d/data/vdata#r4e/data/vdata#' -e 's#r4d logic-hash#r4e logic-hash#' hashcmp.py > hashcmp_r4e.py
python hashcmp_r4e.py | tee ../data/matrix_result.txt
echo MATRIX-DONE
