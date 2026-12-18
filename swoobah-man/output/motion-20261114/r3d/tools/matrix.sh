#!/bin/bash
# r3d logic matrix: after (5478, W) vs before (5477, 072445ba/21fb8580/112b9fc7 copies), hash only, 8 seeds
cd "$(dirname "$0")"
export VDATA="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/r3d/vdata"
S=2,8,20,23,34,40,39,11
L="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/r3d/logs"
job() { node vrun.mjs synth $1 $2 $4 $3 $S L-$1-$2-$3-$4 hashonly > $L/L-$1-$2-$3-$4.log 2>&1; }
for cfg in "desktop def 16.667" "desktop def 8" "desktop def 33" "desktop env 16.667" "desktop env 8" "desktop env 33" "phone def 16.667" "phone env 16.667"; do
  set -- $cfg
  job after $1 $2 $3 & job before $1 $2 $3 &
  wait
done
echo MATRIX-DONE
