#!/bin/bash
# D5 console rounds, real clock, 8 cells; then D6
cd "C:/Users/Erstr/swoobz-work/m4/verify-r4d/tools"
L=../logs/d5.log
for env in 0 1; do for vp in d1280 p390; do for kind in catch cash; do
  node d5.mjs $env $vp $kind >> $L 2>&1
done; done; done
node d6.mjs > ../logs/d6.log 2>&1
echo done > ../logs/runb6.done
