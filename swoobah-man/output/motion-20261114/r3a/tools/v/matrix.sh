#!/bin/bash
# r3a logic matrix: after (W) vs before (r3a pre copies, 9079abde/36f3ddd4), desktop def/env x dt 8/16.667/33, phone def+env 16.667; hash only
cd "$(dirname "$0")"
S=2,8,20,23,34,40,39,11
L=../../data/logs
job() { node vrun.mjs synth $1 $2 $4 $3 $S L-$1-$2-$3-$4 hashonly $5 > $L/L-$1-$2-$3-$4$5.log 2>&1; }
for dt in 16.667 8 33; do
  job after desktop def $dt & job before desktop def $dt &
  wait
  job after desktop env $dt & job before desktop env $dt &
  wait
done
job after phone def 16.667 & job before phone def 16.667 &
wait
job after phone env 16.667 & job before phone env 16.667 &
wait
echo MATRIX-DONE
