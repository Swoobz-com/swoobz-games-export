#!/bin/bash
# verify-r2 chain F (mine, replaces E2): after chain D: latejoin3 (where late-join frames differ), latejoin2b (fixed hook), hostile must-fail control on 911f7ebe, then h6b reverse-order starvation (last, can be cut)
cd "$(dirname "$0")/.."
until grep -q CHAIND-DONE logs/chainD.log 2>/dev/null; do sleep 2; done
r() { n="$1"; shift; echo "=== $n start $(date +%H:%M:%S)" >> logs/chainF.log; "$@" > "logs/$n.log" 2>&1; echo "=== $n exit $? $(date +%H:%M:%S)" >> logs/chainF.log; }
r latejoin3 node tools/latejoin3.cjs
r latejoin2b env OUTNAME=latejoin2b.json node tools/latejoin2.cjs
r hostile-ctl env ENGINE="$(pwd)/../run3/source-snapshot/envworld.911f7ebe.js" SUF=-ctl-911f7ebe node tools/hostile.cjs "^(idx-v0[1-6]|idx-v08|lay-v01|lay-v05|lay-v08|mask-v01|flowex-v05)$"
r stall4-h6b node tools/stall4.cjs h6b
echo CHAINF-DONE >> logs/chainF.log
