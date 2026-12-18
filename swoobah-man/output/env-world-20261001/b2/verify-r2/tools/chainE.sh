#!/bin/bash
# verify-r2 chain E (mine): after chain D. (1) must-fail control for the hostile-path oracle on the pre-fix engine 911f7ebe, (2) reverse-order starvation variant h6b (zone 1 manifest +1.5 s, zone 2 sockets held first)
cd "$(dirname "$0")/.."
until grep -q CHAIND-DONE logs/chainD.log 2>/dev/null; do sleep 2; done
r() { n="$1"; shift; echo "=== $n start $(date +%H:%M:%S)" >> logs/chainE.log; "$@" > "logs/$n.log" 2>&1; echo "=== $n exit $? $(date +%H:%M:%S)" >> logs/chainE.log; }
r hostile-ctl env ENGINE="$(pwd)/../run3/source-snapshot/envworld.911f7ebe.js" SUF=-ctl-911f7ebe node tools/hostile.cjs "^(idx-v0[1-6]|idx-v08|lay-v01|lay-v05|lay-v08|mask-v01|flowex-v05)$"
r stall4-h6b node tools/stall4.cjs h6b
echo CHAINE-DONE >> logs/chainE.log
