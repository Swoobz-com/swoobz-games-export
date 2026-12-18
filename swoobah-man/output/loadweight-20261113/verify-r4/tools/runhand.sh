#!/bin/bash
# handlers set AFTER setSrc (after / afterMicro), core actions, both tiers. usage: runhand.sh <label> <port1..4>
cd "$(dirname "$0")"; V4=..; L=$1; A=none,cancelNull,cancelKeep,retargetB,swapBoth,swapLoad,nullLoad,nullErr,readback,removeAttr,removeThenB,doubleSameA,doubleB,cancelThenB,swapRetargetB,tripleBA,tripleRemove
node v4unit.mjs --port=$2 --tiers=ship --handlers=after --states=ok,404 --triggers=sync,flight,after,poll --actions=$A --out=$V4/logs/h-$L-ship-after.json > $V4/logs/h-$L-ship-after.log 2>&1 &
node v4unit.mjs --port=$3 --tiers=ship --handlers=afterMicro --states=ok,404 --triggers=sync,flight,after,poll --actions=$A --out=$V4/logs/h-$L-ship-afterMicro.json > $V4/logs/h-$L-ship-afterMicro.log 2>&1 &
node v4unit.mjs --port=$4 --tiers=sd90 --handlers=after --states=ok,404 --triggers=sync,flight,after,poll --actions=$A --out=$V4/logs/h-$L-sd90-after.json > $V4/logs/h-$L-sd90-after.log 2>&1 &
node v4unit.mjs --port=$5 --tiers=sd90 --handlers=afterMicro --states=ok,404 --triggers=sync,flight,after,poll --actions=$A --out=$V4/logs/h-$L-sd90-afterMicro.json > $V4/logs/h-$L-sd90-afterMicro.log 2>&1 &
wait; echo HAND-DONE-$L
