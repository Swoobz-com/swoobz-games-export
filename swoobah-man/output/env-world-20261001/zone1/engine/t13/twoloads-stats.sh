#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/engine"
export NODE_PATH=C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules
: > t13/twoloads-stats.txt
for i in 1 2 3 4; do
  for v in "" "--v4"; do echo "run $i ${v:-v5}: $(node t13/twoloads.cjs $v --settle 150 2>/dev/null | tail -1)" >> t13/twoloads-stats.txt; done
done
echo STATS DONE >> t13/twoloads-stats.txt
