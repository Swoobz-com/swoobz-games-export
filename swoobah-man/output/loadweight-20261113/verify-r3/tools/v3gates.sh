#!/bin/bash
# v3gates.sh (verotty r3, line 7): the gate set against the WORKTREE build via the scratch root lw2root (js/ assets/ docs/ tools/ are junctions into the worktree).
# usage: bash v3gates.sh <label> <port of a RUNNING node serve.mjs in lw2root>
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
W="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
V="$M/output/loadweight-20261113/verify-r3"
L="$V/gate-logs"; T=$1; P=$2
XMD5=$(md5sum "$W/js/xlplay.js" | cut -d' ' -f1)
mkdir -p "$L" "$V/xlplay-qa-$T"
cd "$SP/lw2root"
run() { local name=$1; shift; "$@" > "$L/$T-$name.log" 2>&1; echo "exit=$?" >> "$L/$T-$name.log"; echo "$name $(tail -1 "$L/$T-$name.log")"; }
run hv-def node "$M/_qa-hit-visible.mjs"
run hv-env node "$M/_qa-hit-visible.mjs" --env=new
run ws-def env CAM_PORT=$P node "$M/_qa-warden-shadow.mjs"
run ws-env env CAM_PORT=$P node "$M/_qa-warden-shadow.mjs" --env=new
run lb env CAM_PORT=$P node "$M/_qa-lavabounce.mjs"
run gt node "$M/_qa-ghost-trace.mjs" --build="$W"
run xp-core env XLPLAY_QA_OUT="$V/xlplay-qa-$T/" XLPLAY_EXPECT_MD5=$XMD5 node "$M/_qa-xl-play.mjs" --core
echo ALLDONE
