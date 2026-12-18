#!/bin/sh
# A/B AUDIT on harness before (5497) and after (5498) at the iframe size the real app gives
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd "$(dirname "$0")"
for spec in "360 704" "375 704" "390 748" "412 819" "414 800" "430 836" "430 704" "412 704"; do
  set -- $spec
  for side in before after; do
    port=5497; [ $side = after ] && port=5498
    KURL=http://127.0.0.1:$port/ node ab.mjs $1 $2 ../logs/ab-$side-$1x$2.json 2>&1 | tail -1
  done
done
