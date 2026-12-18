#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/verify-r1/tools"
S=2,8,20,23,34,40,39,11
L=../logs
cap() { node vrun.mjs synth $1 $2 16.667 $3 $S M-$1-$2-$3 $4 > $L/M-$1-$2-$3$4.log 2>&1; }
cap after desktop def & cap before desktop def &
cap after phone def & cap before phone def &
wait
echo CAPTURE1-DONE
