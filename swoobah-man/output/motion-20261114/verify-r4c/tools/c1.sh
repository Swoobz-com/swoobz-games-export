#!/bin/bash
# c1.sh <variant: plain|punch>  logic hashes CA vs BASE, 8 seeds, dt 16.667, hash only, page's own paint loop (VLOOP=1)
cd "$(dirname "$0")"
export VDATA="C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c1$1"
export VLOOP=1
L="../logs/c1$1"; mkdir -p "$VDATA" "$L"
S=5,7,17,29,31,37,2,8
F=""; if [ "$1" = punch ]; then F="punch cash"; fi
job() { node vrun.mjs synth $1 $2 16.667 $3 $S K-$1-$2-$3 hashonly $F > $L/K-$1-$2-$3.log 2>&1; }
for cfg in "desktop def" "desktop env" "phone def" "phone env"; do
  set -- $cfg
  job after $1 $2 & job before $1 $2 &
  wait
done
echo C1-DONE-$1
