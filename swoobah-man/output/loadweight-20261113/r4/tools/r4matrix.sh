#!/bin/bash
# r4matrix.sh - verify-r3's matrix configs (logs/m-ship-1..4, m-sd90-1..4: same tiers/states/triggers/actions) re-run with
# the r4 tools copy. usage: bash r4matrix.sh <port> <label> <tier...>
cd "$(dirname "$0")"; P=$1; T=$2; shift 2
A=none,cancelNull,cancelKeep,retargetB,retargetC,retargetA,swapBoth,swapLoad,nullLoad,nullErr,readback,removeAttr,doubleSameA,doubleB,cancelThenB,swapRetargetB
for tier in "$@"; do
  if [ "$tier" = ship ]; then TR=("sync,micro" "flight,flight2" "after,dispatch,dispatchb" "warmsync,warmmicro,warmdispatch"); else TR=("sync,micro" "flight,flight2" "after,dispatchb" "warmsync,warmmicro"); fi
  i=1; for tr in "${TR[@]}"; do
    node v3run.mjs --port=$P --tiers=$tier --states=ok,404,corrupt,zero --triggers=$tr --actions=$A --handlers=before --out=../logs/m-$tier-$i-$T.json > ../logs/m-$tier-$i-$T.log 2>&1
    echo "m-$tier-$i-$T $(tail -n 1 ../logs/m-$tier-$i-$T.log)"; i=$((i+1))
  done
done
