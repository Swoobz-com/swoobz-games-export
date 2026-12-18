#!/bin/bash
# did each input action change anything at all? (FA none vs FA act, whole window) - tells whether an action cell can discriminate
cd "C:/Users/Erstr/swoobz-work/m4/verify-r4d/tools"
D=../data/d4
for env in 0 1; do for vp in d1280 p390; do
  for act in up down play space help sfx; do
    a=f_${env}_${vp}_FA_none; b=f_${env}_${vp}_FA_${act}
    if [ -f $D/$a.json.gz ] && [ -f $D/$b.json.gz ]; then echo -n "ACTIONEFFECT env$env $vp $act | "; node cmp4.mjs $a $b all | cut -c1-260; fi
  done
done; done
