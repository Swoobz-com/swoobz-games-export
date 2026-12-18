#!/bin/bash
SCR="/c/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
EV="$M/output/thief-anchor-20261113/verify-r45"
cd "$SCR/root-base"
for i in 1 2 3 4 5 6; do node "$M/_qa-hit-visible.mjs" > "$EV/logs/hv-clean-def-$i.log" 2>&1; echo "clean def $i exit=$?" >> "$EV/logs/hvbatch.txt"; done
for i in 1 2 3; do node "$M/_qa-hit-visible.mjs" --env=new > "$EV/logs/hv-clean-env-$i.log" 2>&1; echo "clean env $i exit=$?" >> "$EV/logs/hvbatch.txt"; done
for i in 1 2 3 4; do node "$M/_qa-hit-visible.mjs" --control > "$EV/logs/hv-control-def-$i.log" 2>&1; echo "control def $i exit=$?" >> "$EV/logs/hvbatch.txt"; done
for i in 1 2; do node "$M/_qa-hit-visible.mjs" --control --env=new > "$EV/logs/hv-control-env-$i.log" 2>&1; echo "control env $i exit=$?" >> "$EV/logs/hvbatch.txt"; done
echo done >> "$EV/logs/hvbatch.txt"
