#!/bin/bash
# D4 natural-seed matrix: F1 seed 19 (fake) F2 seed 15 (fake) R seed 1 (real), same bot, real PLAY click
cd "C:/Users/Erstr/swoobz-work/m4/verify-r4d/tools"
L=../logs/d4_nat.log
for env in 0 1; do for vp in d1280 p390; do
  node d4.mjs nat $env $vp F2 none n_${env}_${vp}_F2_none >> $L 2>&1
  for act in none help sfx play; do
    for fl in F1 R; do node d4.mjs nat $env $vp $fl $act n_${env}_${vp}_${fl}_${act} >> $L 2>&1; done
  done
done; done
echo done > ../logs/runb4.done
