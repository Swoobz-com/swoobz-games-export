#!/bin/bash
# D4 forced matrix: identical live-round state, only the warden flag differs
cd "C:/Users/Erstr/swoobz-work/m4/verify-r4d/tools"
L=../logs/d4_forced.log
for env in 0 1; do for vp in d1280 p390; do
  for act in none up down play space help sfx; do
    for fl in FA RA; do node d4.mjs forced $env $vp $fl $act f_${env}_${vp}_${fl}_${act} >> $L 2>&1; done
  done
  for fl in FB RB; do node d4.mjs forced $env $vp $fl none f_${env}_${vp}_${fl}_none >> $L 2>&1; done
  node d4.mjs forced $env $vp FA none f_${env}_${vp}_FA2_none >> $L 2>&1
  node d4.mjs forced $env $vp FA none f_${env}_${vp}_FAm_none title >> $L 2>&1
  node d4.mjs forced $env $vp FA none f_${env}_${vp}_FAa_none attr >> $L 2>&1
  node d4.mjs forced $env $vp FA none f_${env}_${vp}_FAc_none class >> $L 2>&1
done; done
echo done > ../logs/runb3.done
