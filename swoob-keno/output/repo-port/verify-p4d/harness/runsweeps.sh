#!/bin/bash
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd "$(dirname "$0")"
H=667,740,764,844
for m in practice usdc; do
  node mysweep.mjs 5480 $m cand ../strips/cand-$m.json 360 430 $H 1 0
  node mysweep.mjs 5481 $m base ../strips/base-$m.json 360 430 $H 1 0
done
echo SWEEPS_DONE
