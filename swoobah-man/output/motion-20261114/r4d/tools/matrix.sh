#!/bin/bash
# r4d logic matrix: after (5491, new CA) vs before (5492, BASE worktree), hash only, 8 seeds, dt 16.667, both pages.
# Must-fail control: after at dt 16.7 vs after at dt 16.667 (same build, same seeds, different step).
cd "$(dirname "$0")"
export VDATA="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/r4d/data/vdata"
L="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/r4d/data/logs"
mkdir -p "$VDATA" "$L"
S=2,8,20,23,34,40,39,11
job() { node vrun.mjs synth $1 $2 $4 $3 $S L-$1-$2-$3-$4 hashonly > $L/L-$1-$2-$3-$4.log 2>&1; }
for cfg in "desktop def 16.667" "desktop env 16.667" ${PHONE:+"phone def 16.667"} ${PHONE:+"phone env 16.667"}; do
  set -- $cfg
  job after $1 $2 $3 & job before $1 $2 $3 &
  wait
done
node vrun.mjs synth after desktop 16.7 def 2,8,20 L-after-desktop-def-16.7 hashonly > $L/ctrl.log 2>&1
echo MATRIX-DONE
