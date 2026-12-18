#!/bin/bash
# verotty M1d chain 3: re-run the 1,500-step trace (chain 1 'play' step exited 127 at once with an empty log), after chain 2.
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1d/verify-verotty"
WT="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
for i in $(seq 1 4000); do grep -q "TWO-DONE" "$VV/vv-run.two.log" 2>/dev/null && break; sleep 3; done
free() { for i in $(seq 1 60); do netstat -ano | grep -q ":5482 .*LISTEN" || return 0; sleep 3; done; echo "PORT BUSY - abort"; exit 1; }
LOG="$VV/vv-run.three.log"; echo "start $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" > "$LOG"
cd "$VV/tools/mk"
free; node v-play.cjs > "$VV/vv-run.play2.log" 2>&1; echo "play exit $? $(date +%T)" >> "$LOG"
echo "THREE-DONE $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" >> "$LOG"
