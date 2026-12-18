#!/bin/bash
# verotty M1d: after the page fault run (vv-pagefaults.v7d.json exists and port 5482 is free), run the regression chain one step at a time.
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1d/verify-verotty"
WT="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
for i in $(seq 1 4000); do [ -f "$VV/vv-pagefaults.v7d.json" ] && break; sleep 3; done
free() { for i in $(seq 1 40); do netstat -ano | grep -q ":5482 .*LISTEN" || return 0; sleep 2; done; echo "PORT BUSY - abort"; exit 1; }
LOG="$VV/vv-run.reg.log"; echo "start $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" > "$LOG"
cd "$VV/tools/mk"
for s in "frames:v1-frames.cjs desktop phone" "default:v-default.cjs" "play:v-play.cjs" "checks:run-checks.cjs"; do
  n="${s%%:*}"; c="${s#*:}"; free; node $c > "$VV/vv-run.$n.log" 2>&1; echo "$n exit $? $(date +%T)" >> "$LOG"
done
node judgechecks.cjs "$VV/checks-raw.json" "$VV/checks-judged.json" > "$VV/vv-run.judge.log" 2>&1; echo "judge exit $? $(date +%T)" >> "$LOG"
cd "$VV/tools"
free; node vv-m1d-lantern.cjs > "$VV/vv-run.lantern.log" 2>&1; echo "lantern exit $? $(date +%T)" >> "$LOG"
echo "REG-DONE $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" >> "$LOG"
