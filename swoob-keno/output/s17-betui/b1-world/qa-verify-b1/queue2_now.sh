#!/bin/bash
# verotty queue 2 (after queue 1): adversarial viewports. One heavy process at a time.
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/qa-verify-b1"
for vp in ipad d1440x2; do
  node shots-v.mjs 5461 shots-n3 $vp > shots-n3-$vp.log 2>&1; echo "EXIT $?" >> shots-n3-$vp.log
  node shots-v.mjs 5460 shots-b1 $vp > shots-b1-$vp.log 2>&1; echo "EXIT $?" >> shots-b1-$vp.log
  python ssim_v.py shots-n3 shots-b1 $vp ssim-$vp.json > ssim-$vp.log 2>&1
done
node rotate.mjs 5460 rotate-b1 > rotate-b1.log 2>&1; echo "EXIT $?" >> rotate-b1.log
node slow.mjs 5460 b1 > slow-b1.log 2>&1; echo "EXIT $?" >> slow-b1.log
node looks.mjs 5461 looks-n3 > looks-n3.log 2>&1; echo "EXIT $?" >> looks-n3.log
node domeq.mjs 5461 domeq-n3 iphone > domeq-n3.log 2>&1; node domeq.mjs 5460 domeq-b1 iphone > domeq-b1.log 2>&1
node abcheck.mjs > abcheck.log 2>&1
echo QUEUE2-DONE > queue2.done
