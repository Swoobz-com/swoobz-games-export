#!/bin/bash
# compare every D4 pair that exists: forced (f_) F vs R per action, controls, must-fail; natural (n_) F1 vs R per action
cd "C:/Users/Erstr/swoobz-work/m4/verify-r4d/tools"
D=../data/d4
ex() { [ -f "$D/$1.json.gz" ]; }
for env in 0 1; do for vp in d1280 p390; do
  for act in none up down play space help sfx; do
    a=f_${env}_${vp}_FA_${act}; b=f_${env}_${vp}_RA_${act}
    if ex $a && ex $b; then echo -n "FORCED env$env $vp $act | "; node cmp4.mjs $a $b; fi
  done
  a=f_${env}_${vp}_FB_none; b=f_${env}_${vp}_RB_none
  if ex $a && ex $b; then echo -n "FORCED env$env $vp scriptB | "; node cmp4.mjs $a $b; fi
  a=f_${env}_${vp}_FA_none; b=f_${env}_${vp}_FA2_none
  if ex $a && ex $b; then echo -n "CONTROL fake-vs-fake env$env $vp | "; node cmp4.mjs $a $b all; fi
  for m in FAm FAa FAc; do b=f_${env}_${vp}_${m}_none; a=f_${env}_${vp}_FA_none
    if ex $a && ex $b; then echo -n "MUSTFAIL $m env$env $vp | "; node cmp4.mjs $a $b all; fi
  done
  for act in none up down play space help sfx; do
    a=n_${env}_${vp}_F1_${act}; b=n_${env}_${vp}_R_${act}
    if ex $a && ex $b; then echo -n "NAT env$env $vp $act | "; node cmp4.mjs $a $b; fi
  done
  a=n_${env}_${vp}_F1_none; b=n_${env}_${vp}_F2_none
  if ex $a && ex $b; then echo -n "NAT CONTROL F1 vs F2 env$env $vp | "; node cmp4.mjs $a $b; fi
done; done
