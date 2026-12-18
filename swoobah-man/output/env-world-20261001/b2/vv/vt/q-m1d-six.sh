#!/bin/bash
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1d/verify-verotty"
WT="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
for i in $(seq 1 4000); do grep -q "FIVE-DONE" "$VV/vv-run.five.log" 2>/dev/null && break; sleep 3; done
free() { for i in $(seq 1 60); do netstat -ano | grep -q ":5484 .*LISTEN" || return 0; sleep 3; done; echo "PORT BUSY - abort"; exit 1; }
LOG="$VV/vv-run.six.log"; echo "start $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" > "$LOG"
cd "$VV/tools"
free; node vv-m1d-n1late.cjs > "$VV/vv-run.n1late.log" 2>&1; echo "n1late exit $? $(date +%T)" >> "$LOG"
echo "SIX-DONE $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" >> "$LOG"
