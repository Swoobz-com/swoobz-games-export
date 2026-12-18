#!/bin/bash
# usage: runmatrix.sh <label> <port1> <port2> <port3> <tier>   (3 workers split by trigger groups)
cd "$(dirname "$0")"; V4=..; L=$1; P1=$2; P2=$3; P3=$4; T=$5; ALL=$(cat $V4/logs/actions.txt)
node v4unit.mjs --port=$P1 --tiers=$T --triggers=sync,micro,flight,flight2 --actions=$ALL --out=$V4/logs/u-$L-$T-1.json > $V4/logs/u-$L-$T-1.log 2>&1 &
node v4unit.mjs --port=$P2 --tiers=$T --triggers=after,dispatch,dispatchb --actions=$ALL --out=$V4/logs/u-$L-$T-2.json > $V4/logs/u-$L-$T-2.log 2>&1 &
node v4unit.mjs --port=$P3 --tiers=$T --triggers=poll,warmsync,warmmicro,warmdispatch --actions=$ALL --out=$V4/logs/u-$L-$T-3.json > $V4/logs/u-$L-$T-3.log 2>&1 &
wait; echo done-$L-$T
