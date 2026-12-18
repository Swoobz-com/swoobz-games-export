#!/bin/bash
# batch E: logic hash v2 (eaten mask, meter, round state) at dt 16.7, both pages, both builds; sensitivity control; reduced-motion captures
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/verify-r1/tools"
S=2,8,20,23,34,40,39,11
L=../logs
e() { node vrun.mjs synth $1 desktop $4 $3 $S E-$1-$2-$3-$4 hashonly $5 > $L/E-$1-$2-$3-$4$5.log 2>&1; }
e after x def 16.7 & e before x def 16.7 & e after x env 16.7 & e before x env 16.7 &
wait
e after x def 16.667 &
node vrun.mjs synth after desktop 16.667 def 2,8,20,23 R-after-desktop-def-rm rm > $L/R-after-rm.log 2>&1 &
node vrun.mjs synth before desktop 16.667 def 2,8,20,23 R-before-desktop-def-rm rm > $L/R-before-rm.log 2>&1 &
wait
echo BATCHE-DONE
