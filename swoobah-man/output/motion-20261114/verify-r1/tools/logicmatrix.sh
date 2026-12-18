#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/verify-r1/tools"
S=2,8,20,23,34,40,39,11
L=../logs; mkdir -p $L
job() { node vrun.mjs synth $1 $2 $4 $3 $S L-$1-$2-$3-$4 hashonly $5 > $L/L-$1-$2-$3-$4$5.log 2>&1; }
# job <build> <vp> <env> <dt> [rm]
job after desktop def 16.667 & job before desktop def 16.667 & job after desktop env 16.667 & job before desktop env 16.667 &
wait
job after desktop def 8 & job before desktop def 8 & job after desktop env 8 & job before desktop env 8 &
wait
job after desktop def 33 & job before desktop def 33 & job after desktop env 33 & job before desktop env 33 &
wait
node vrun.mjs synth after desktop 16.667 def $S C-after2-desktop-def-16.667 hashonly > $L/C-after2.log 2>&1 &
job after phone def 16.667 & job before phone def 16.667 &
wait
echo MATRIX-DONE
