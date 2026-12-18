#!/bin/bash
cd "$(dirname "$0")"
S=2,8,20,23,34,40,39,11
L=../logs
job() { node vrun.mjs synth $1 $2 $4 $3 $S L-$1-$2-$3-$4 hashonly > $L/L-$1-$2-$3-$4.log 2>&1; }
for cfg in "$@"; do
  set -- $cfg
  job after $1 $2 $3 &
  job pre $1 $2 $3 &
  job before $1 $2 $3 &
  wait
  echo done $cfg $(date +%T)
done
echo MATRIX-DONE
