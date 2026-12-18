#!/bin/bash
cd "/c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1d/verify-verotty/tools"
for L in "m:./vv-cases2.cjs" "c3:./vv-cases3.cjs" "c4:./vv-cases4.cjs"; do
  T="${L%%:*}"; M="${L#*:}"
  VVLISTTAG=$T VVLIST=$M VVTAG=v7d node vv-m1d-matrixvm.cjs
  VVLISTTAG=$T VVLIST=$M VVSRC="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1c/source-snapshot/envworld.v7c-2779e7d6.js" VVMD5=2779e7d626fb8c09b074161b9c5362b2 VVTAG=v7c node vv-m1d-matrixvm.cjs
done
echo MATRIXVM-DONE
