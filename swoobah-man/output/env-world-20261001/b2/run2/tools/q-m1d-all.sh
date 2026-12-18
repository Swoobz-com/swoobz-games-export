#!/bin/bash
# verotty M1d: one chain, strictly sequential on port 5482. Starts when the page-fault node process (pid in $1) is gone.
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1d/verify-verotty"
WT="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
for i in $(seq 1 4000); do tasklist //FI "PID eq $1" 2>/dev/null | grep -q "$1" || break; sleep 3; done
free() { for i in $(seq 1 60); do netstat -ano | grep -q ":5485 .*LISTEN" || return 0; sleep 3; done; echo "PORT BUSY - abort"; exit 1; }
LOG="$VV/vv-run.all.log"; echo "start $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" > "$LOG"
cd "$VV/tools"
free; node vv-m1d-capspage.cjs > "$VV/vv-run.capspage.log" 2>&1; echo "capspage exit $? $(date +%T)" >> "$LOG"
free; node vv-m1d-lantern.cjs > "$VV/vv-run.lantern.log" 2>&1; echo "lantern exit $? $(date +%T)" >> "$LOG"
cd "$VV/tools/mk"
for s in "frames:v1-frames.cjs desktop phone" "default:v-default.cjs" "play:v-play.cjs" "checks:run-checks.cjs"; do
  n="${s%%:*}"; c="${s#*:}"; free; node $c > "$VV/vv-run.$n.log" 2>&1; echo "$n exit $? $(date +%T)" >> "$LOG"
done
node judgechecks.cjs "$VV/checks-raw.json" "$VV/checks-judged.json" > "$VV/vv-run.judge.log" 2>&1; echo "judge exit $? $(date +%T)" >> "$LOG"
cd "$VV/tools"
free; VVSEL=2,3 node vv-m1d-pagefaults-go2.cjs > "$VV/vv-run.pagefaults2.log" 2>&1; echo "pagefaults2 exit $? $(date +%T)" >> "$LOG"
echo "ALL-DONE $(date +%T) $(md5sum "$WT/js/envworld.js" | cut -c1-8)" >> "$LOG"
