#!/bin/bash
# verotty M1d chain 5 (replaces chains 2-4, killed while still waiting): after chain 1 ALL-DONE run lantern, the 1,500-step trace, the pin-1 timing control, then the v7c real-page must-fail controls.
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1d/verify-verotty"
WT="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
V7C="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1c/source-snapshot/envworld.v7c-2779e7d6.js"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
for i in $(seq 1 4000); do grep -q "ALL-DONE" "$VV/vv-run.all.log" 2>/dev/null && break; sleep 3; done
free() { for i in $(seq 1 60); do netstat -ano | grep -q ":5482 .*LISTEN" || return 0; sleep 3; done; echo "PORT BUSY - abort"; exit 1; }
LOG="$VV/vv-run.five.log"; echo "start $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" > "$LOG"
cd "$VV/tools"
free; node vv-m1d-lantern.cjs > "$VV/vv-run.lantern.log" 2>&1; echo "lantern exit $? $(date +%T)" >> "$LOG"
cd "$VV/tools/mk"
free; node v-play.cjs > "$VV/vv-run.play2.log" 2>&1; echo "play exit $? $(date +%T)" >> "$LOG"
cd "$VV/tools"
free; node vv-m1d-n1noise.cjs > "$VV/vv-run.n1noise.log" 2>&1; echo "n1noise exit $? $(date +%T)" >> "$LOG"
for nm in "buildStatic throws" "plate waiter throws" "buildSprites throws" "lanternGuard: lanternAlpha throws"; do
  free; VVENGINE="$V7C" VVMD5=2779e7d626fb8c09b074161b9c5362b2 VVTAG=v7c VVSEL=1 VVONLY="$nm" node vv-m1d-pagefaults-go.cjs >> "$VV/vv-run.pagefaults.v7c-control.log" 2>&1; echo "v7c control [$nm] exit $? $(date +%T)" >> "$LOG"
done
echo "FIVE-DONE $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" >> "$LOG"
