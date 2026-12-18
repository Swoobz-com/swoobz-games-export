#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/verify-r1/tools"
L=../logs; S=2,8,20,23,34,40,39,11
node vrun.mjs synth after desktop 16.667 def $S E2-after-desktop-def hashonly > $L/E2-after-def.log 2>&1 &
node vrun.mjs synth before desktop 16.667 def $S E2-before-desktop-def hashonly > $L/E2-before-def.log 2>&1 &
node vrun.mjs synth after desktop 16.667 env $S E2-after-desktop-env hashonly > $L/E2-after-env.log 2>&1 &
node vrun.mjs synth before desktop 16.667 env $S E2-before-desktop-env hashonly > $L/E2-before-env.log 2>&1 &
node vrun.mjs synth after desktop 16.7 def 2,8,20 E2-after-desktop-def-16.7 hashonly > $L/E2-after-def-167.log 2>&1 &
wait
echo DONE > $L/E2-DONE.txt
