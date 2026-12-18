#!/bin/bash
# verotty M1c: after the matrix (marker MATRIX-DONE in vv-run.matrix.log), run the page probe, extras and the regression suite on 5481, one step at a time.
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1c/verify-verotty"
WT="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
for i in $(seq 1 5400); do grep -q "MATRIX-DONE" "$VV/vv-run.matrix.log" 2>/dev/null && break; sleep 2; done
free() { for i in $(seq 1 30); do netstat -ano | grep -q ":5484 .*LISTEN" || return 0; sleep 2; done; echo "PORT BUSY - abort"; exit 1; }
LOG="$VV/vv-run.after.log"; echo "start $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" > "$LOG"
cd "$VV/tools"
free; node vv-m1c-page.cjs > "$VV/vv-run.m1cpage.log" 2>&1; echo "m1cpage exit $? $(date +%T)" >> "$LOG"
free; node vv-extra.cjs > "$VV/vv-run.extra.log" 2>&1; echo "extra exit $? $(date +%T)" >> "$LOG"
cd "$VV/tools/mk"
for s in "frames:v1-frames.cjs desktop phone" "default:v-default.cjs" "play:v-play.cjs" "f1:v-lantern-f1.cjs desktop phone" "f23:v-lantern-f23.cjs desktop phone" "f4:v-f4.cjs" "f5:v-f5.cjs gpu" "mem:v-mem.cjs" "checks:run-checks.cjs"; do
  n="${s%%:*}"; c="${s#*:}"; free; node $c > "$VV/vv-run.$n.log" 2>&1; echo "$n exit $? $(date +%T)" >> "$LOG"
done
node judgechecks.cjs "$VV/checks-raw.json" "$VV/checks-judged.json" > "$VV/vv-run.judge.log" 2>&1; echo "judge exit $? $(date +%T)" >> "$LOG"
echo "AFTER-DONE $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" >> "$LOG"
