#!/bin/bash
# verotty M1d chain 4: timing control for the pin-1 oddity, after chain 3.
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1d/verify-verotty"
WT="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
for i in $(seq 1 4000); do grep -q "THREE-DONE" "$VV/vv-run.three.log" 2>/dev/null && break; sleep 3; done
free() { for i in $(seq 1 60); do netstat -ano | grep -q ":5482 .*LISTEN" || return 0; sleep 3; done; echo "PORT BUSY - abort"; exit 1; }
LOG="$VV/vv-run.four.log"; echo "start $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" > "$LOG"
cd "$VV/tools"
free; node vv-m1d-n1noise.cjs > "$VV/vv-run.n1noise.log" 2>&1; echo "n1noise exit $? $(date +%T)" >> "$LOG"
echo "FOUR-DONE $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" >> "$LOG"
