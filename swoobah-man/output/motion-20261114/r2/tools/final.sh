#!/bin/bash
# r2 final verification chain on the served W build: gates alone, then metrics + trace, then the logic matrix, then weight
cd "$(dirname "$0")"
L=../logs
echo "served $(curl -s http://127.0.0.1:5474/js/xlplay.js | md5sum)" > $L/final.log
./vgates.sh 5474 gt xp-core hv-def hv-env lb ws-def ws-env > $L/gates.log 2>&1; echo gates-done >> $L/final.log
( node vrun.mjs synth after desktop 16.667 def 2,8,20,23,34,40,39,11 M-after-desktop-def > $L/M-after-desktop-def.log 2>&1; python r2m.py M-after-desktop-def > $L/r2m-after.log 2>&1 ) &
node trace-r2.mjs > $L/trace-r2.log 2>&1
wait; echo metrics-trace-done >> $L/final.log
./matrix.sh > $L/matrix.log 2>&1; python hashcmp3.py > $L/hashcmp3.log 2>&1; echo matrix-done >> $L/final.log
node vweight.mjs after env desktop > $L/weight-after-env.log 2>&1; node vweight.mjs after def desktop > $L/weight-after-def.log 2>&1
echo "served-end $(curl -s http://127.0.0.1:5474/js/xlplay.js | md5sum)" >> $L/final.log
echo FINAL-DONE >> $L/final.log
