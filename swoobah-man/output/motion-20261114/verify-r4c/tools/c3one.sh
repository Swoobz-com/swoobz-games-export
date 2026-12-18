#!/bin/bash
# c3one.sh <tag> <after|before> <vp> <pg> <seeds> <flags...>  : one cell of the C3 trace
cd "$(dirname "$0")"
export VDATA="C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c3"
export VTAIL=60 VLOOP=1
T=$1; B=$2; VP=$3; PG=$4; S=$5; shift 5
node vrun.mjs synth $B $VP 16.667 $PG $S $T-$VP-$PG "$@" > ../logs/c3/$T-$VP-$PG.log 2>&1
echo ONE-DONE-$T-$VP-$PG
