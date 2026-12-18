#!/bin/bash
# r4gates.sh - load weight r4 (copy of r3/tools/r3gates.sh, log folder r4): the gate set against the WORKTREE build on the default (ship), from the r2 scratch root lw2root
# (r2/tools/lw2root.mjs: js/ and assets/ are junctions into the worktree). Same commands and thresholds as r2/tools/lw2gates.sh;
# only the log folder differs. usage: bash r3gates.sh <label> <port of a RUNNING `node serve.mjs <port>` in lw2root>
# (warden-shadow and lavabounce do not start a server; run r3a passed a dead port and those three went red on
# ERR_CONNECTION_REFUSED; they were rerun as r3b against serve.mjs on 5764).
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
W="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
L="$M/output/loadweight-20261113/r4/gate-logs"
T=$1; P=$2
XMD5=$(md5sum "$W/js/xlplay.js" | cut -d' ' -f1)
mkdir -p "$L" "$M/output/loadweight-20261113/r4/xlplay-qa-$T"
cd "$SP/lw2root"
run() { local name=$1; shift; "$@" > "$L/$T-$name.log" 2>&1; echo "exit=$?" >> "$L/$T-$name.log"; echo "$name $(tail -1 "$L/$T-$name.log")"; }
run xp-core env XLPLAY_QA_OUT="$M/output/loadweight-20261113/r4/xlplay-qa-$T/" XLPLAY_EXPECT_MD5=$XMD5 node "$M/_qa-xl-play.mjs" --core
run hv-def node "$M/_qa-hit-visible.mjs"
run hv-env node "$M/_qa-hit-visible.mjs" --env=new
run ws-def env CAM_PORT=$P node "$M/_qa-warden-shadow.mjs"
run ws-env env CAM_PORT=$P node "$M/_qa-warden-shadow.mjs" --env=new
run lb env CAM_PORT=$P node "$M/_qa-lavabounce.mjs"
run gt node "$M/_qa-ghost-trace.mjs" --build="$W"
echo ALLDONE
