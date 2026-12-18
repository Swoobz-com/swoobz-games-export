#!/bin/sh
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd "$(dirname "$0")"
for s in "360 664" "375 667" "390 844" "430 932" "1440 900"; do node console.mjs $s 2>&1 | tail -3 | cut -c1-400; done
echo streamC-done
