#!/bin/bash
# verify-r2 chain E2 (mine, replaces chainE): after chain D: latejoin3 (where late-join frames differ), hostile must-fail control on 911f7ebe, h6b reverse-order starvation
cd "$(dirname "$0")/.."
until grep -q CHAIND-DONE logs/chainD.log 2>/dev/null; do sleep 2; done
r() { n="$1"; shift; echo "=== $n start $(date +%H:%M:%S)" >> logs/chainE2.log; "$@" > "logs/$n.log" 2>&1; echo "=== $n exit $? $(date +%H:%M:%S)" >> logs/chainE2.log; }
r latejoin3 node tools/latejoin3.cjs
r hostile-ctl env ENGINE="$(pwd)/../run3/source-snapshot/envworld.911f7ebe.js" SUF=-ctl-911f7ebe node tools/hostile.cjs "^(idx-v0[1-6]|idx-v08|lay-v01|lay-v05|lay-v08|mask-v01|flowex-v05)$"
r stall4-h6b node tools/stall4.cjs h6b
echo CHAINE2-DONE >> logs/chainE2.log
