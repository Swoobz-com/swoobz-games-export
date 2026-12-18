#!/bin/bash
# c3b.sh <tag> <after|before> <seeds> <flags...> : like c3.sh with free seeds and flags (catch series: 'punch rsz', no cash flag; reduced motion: add rm)
cd "$(dirname "$0")"
export VDATA="C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c3"
export VTAIL=60 VLOOP=1
L="../logs/c3"; mkdir -p "$VDATA" "$L"
T=$1; B=$2; S=$3; shift 3
for vp in desktop phone; do
  for pg in def env; do
    node vrun.mjs synth $B $vp 16.667 $pg $S $T-$vp-$pg "$@" > $L/$T-$vp-$pg.log 2>&1
    tail -n 1 $L/$T-$vp-$pg.log | cut -c1-200
  done
done
echo C3B-DONE-$T
