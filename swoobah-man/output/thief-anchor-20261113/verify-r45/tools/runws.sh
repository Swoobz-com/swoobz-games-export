#!/bin/bash
# runws.sh <kind> <port> [gate args...]   warden-shadow gate on a mutant root
SCR="/c/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
EV="$M/output/thief-anchor-20261113/verify-r45"
kind=$1; port=$2; shift 2
R="$SCR/root-$kind"
[ -d "$R" ] || python -I "$SCR/tools/mklight.py" "C:\Users\Erstr\AppData\Local\Temp\claude\a69e7365727ef6d6\a8f85009-c991-4438-8edf-0965e0db17a2\scratchpad\root-$kind" "$SCR/mutants/$kind.js" >/dev/null
cd "$R"
node serve.mjs $port > /dev/null 2>&1 & SP=$!
sleep 1
tag=$(echo "$@" | tr -d ' =-')
CAM_PORT=$port node "$M/_qa-warden-shadow.mjs" "$@" > "$EV/logs/ws-mut-$kind${tag:+-$tag}.log" 2>&1
echo "$kind $@ exit=$? md5=$(md5sum js/xlplay.js | cut -c1-8)"
kill $SP 2>/dev/null
