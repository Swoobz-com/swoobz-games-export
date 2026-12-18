#!/bin/sh
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd "$(dirname "$0")"
for s in "360 664" "375 667" "390 844" "412 915" "414 896" "430 932"; do node betvis.mjs $s 2>&1 | cut -c1-600; done
echo streamB-done
