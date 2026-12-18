#!/bin/bash
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1d/verify-verotty"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
for i in $(seq 1 6000); do grep -q "REG-DONE" "$VV/vv-run.reg.log" 2>/dev/null && break; sleep 3; done
free() { for i in $(seq 1 40); do netstat -ano | grep -q ":5484 .*LISTEN" || return 0; sleep 2; done; echo "PORT BUSY - abort"; exit 1; }
cd "$VV/tools"; LOG="$VV/vv-run.reg2.log"; echo "start $(date +%T)" > "$LOG"
free; node vv-m1d-capspage.cjs > "$VV/vv-run.capspage.log" 2>&1; echo "capspage exit $? $(date +%T)" >> "$LOG"
free; VVSEL=1,2,3 node vv-m1d-pagefaults-go2.cjs > "$VV/vv-run.pagefaults2.log" 2>&1; echo "pagefaults2 exit $? $(date +%T)" >> "$LOG"
echo "REG2-DONE $(date +%T)" >> "$LOG"
