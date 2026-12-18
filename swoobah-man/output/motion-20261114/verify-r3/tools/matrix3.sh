#!/bin/bash
# verify-r3 logic matrix: after (5881, W) vs before (5883, whole pre-r3 build 9079abde/36f3ddd4/486401e3). hash only, 8 seeds. usage: matrix3.sh "vp env dt" ...
cd "$(dirname "$0")"
S=2,8,20,23,34,40,39,11
L=../logs
job() { node vrun.mjs synth $1 $2 $4 $3 $S L-$1-$2-$3-$4 hashonly > $L/L-$1-$2-$3-$4.log 2>&1; }
for cfg in "$@"; do
  set -- $cfg
  job after $1 $2 $3 & job before $1 $2 $3 &
  wait
done
echo MATRIX-DONE
