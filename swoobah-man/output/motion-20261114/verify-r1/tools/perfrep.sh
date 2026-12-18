#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/verify-r1/tools"
L=../logs
for r in 2 3; do for b in before after; do
  node vperf.mjs $b phone def 4 11 1500 P$r-$b-phone-def-cpu4 > $L/P$r-$b-phone-def-cpu4.log 2>&1
done; done
for r in 2; do for b in before after; do node vperf.mjs $b phone def 4 40 2400 P$r-$b-phone-def-cpu4-s40 > $L/P$r-$b-phone-def-cpu4-s40.log 2>&1; done; done
echo DONE > $L/PERFREP-DONE.txt
