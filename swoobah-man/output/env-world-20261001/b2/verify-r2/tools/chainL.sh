#!/bin/bash
# verify-r2 chain L (mine): after chain K: hostile must-fail control on the pre-fix engine (harness FINAL patched for an engine without census().settled)
cd "$(dirname "$0")/.."
until grep -q CHAINK-DONE logs/chainK.log 2>/dev/null; do sleep 2; done
echo "=== hostile-ctl start $(date +%H:%M:%S)" >> logs/chainL.log
ENGINE="$(pwd)/../run3/source-snapshot/envworld.911f7ebe.js" SUF=-ctl-911f7ebe node tools/hostile.cjs "^(idx-v0[1-6]|idx-v08|lay-v01|lay-v05|lay-v08|mask-v01|flowex-v05)$" > logs/hostile-ctl.log 2>&1
echo "=== hostile-ctl exit $? $(date +%H:%M:%S)" >> logs/chainL.log
