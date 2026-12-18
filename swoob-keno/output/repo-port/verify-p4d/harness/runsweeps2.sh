#!/bin/bash
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd "$(dirname "$0")"
X=700,780,804,805,820
node mysweep.mjs 5480 practice cand ../strips/cand-practice-x.json 360 430 $X 1 0
node mysweep.mjs 5481 practice base ../strips/base-practice-x.json 360 430 $X 1 0
node mysweep.mjs 5480 practice cand ../strips/fresh-a.json 370 375 667,764 1 1
node mysweep.mjs 5480 practice cand ../strips/fresh-b.json 397 402 667,764 1 1
node mysweep.mjs 5480 practice cand ../strips/fresh-c.json 360 430 740 10 1
echo SWEEPS2_DONE
