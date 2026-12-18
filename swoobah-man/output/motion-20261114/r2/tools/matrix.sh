#!/bin/bash
# r2 logic matrix: after (W) vs before (r1, 43f25df5) vs pre (pre-round-1), desktop def/env x dt 8/16.667/33, phone def 16.667; hash only
cd "$(dirname "$0")"
S=2,8,20,23,34,40,39,11
L=../logs
job() { node vrun.mjs synth $1 $2 $4 $3 $S L-$1-$2-$3-$4 hashonly $5 > $L/L-$1-$2-$3-$4$5.log 2>&1; }
for dt in 16.667 8 33; do
  job after desktop def $dt & job before desktop def $dt & job pre desktop def $dt &
  wait
  job after desktop env $dt & job before desktop env $dt & job pre desktop env $dt &
  wait
done
job after phone def 16.667 & job before phone def 16.667 & job pre phone def 16.667 &
wait
echo MATRIX-DONE
