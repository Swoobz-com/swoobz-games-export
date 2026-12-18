#!/bin/bash
# verotty M1c: the fault matrix on port 5482, sequential, each step owns its own server child. Log ../vv-run.matrix.log
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1d/verify-verotty"
WT="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
cd "$VV/tools"; LOG="$VV/vv-run.matrix.log"
echo "start $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" >> "$LOG"
VVCASES=./vv-cases4.cjs VVTAG=c4_ node vv-faults.cjs >> "$LOG" 2>&1; echo "c4 exit $? $(date +%T)" >> "$LOG"
VVCASES=./vv-cases2.cjs VVTAG=m_ node vv-faults.cjs >> "$LOG" 2>&1; echo "m exit $? $(date +%T)" >> "$LOG"
VVCASES=./vv-cases3.cjs VVTAG=c3_ node vv-faults.cjs >> "$LOG" 2>&1; echo "c3 exit $? $(date +%T)" >> "$LOG"
VVENGINE="$VV/../../../m1c/source-snapshot/envworld.v7c-2779e7d6.js" VVCASES=./vv-cases2.cjs VVTAG=v7b_ node vv-faults.cjs 0 11 >> "$LOG" 2>&1; echo "v7b-control exit $? $(date +%T)" >> "$LOG"
echo "MATRIX-DONE $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" >> "$LOG"
