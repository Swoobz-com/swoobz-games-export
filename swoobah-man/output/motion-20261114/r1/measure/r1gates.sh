#!/bin/bash
# r1gates.sh - motion r1: the gate set against the WORKTREE build from the r1 scratch root mroot (js/assets junctions into
# the worktree), same commands/thresholds as loadweight r4/tools/r4gates.sh; logs to r1/gate-logs.
# usage: bash r1gates.sh <label> <port of a RUNNING `node serve.mjs <port>` in mroot> [gate names...]
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
W="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
L="$M/output/motion-20261114/r1/gate-logs"
T=$1; P=$2; shift 2
XMD5=$(md5sum "$W/js/xlplay.js" | cut -d' ' -f1)
mkdir -p "$L" "$M/output/motion-20261114/r1/xlplay-qa-$T"
cd "$SP/mroot"
run() { local name=$1; shift; "$@" > "$L/$T-$name.log" 2>&1; echo "exit=$?" >> "$L/$T-$name.log"; echo "$name $(tail -1 "$L/$T-$name.log")"; }
want() { [ -z "$SEL" ] || [[ " $SEL " == *" $1 "* ]]; }
SEL="$*"
want xp-core && run xp-core env XLPLAY_QA_OUT="$M/output/motion-20261114/r1/xlplay-qa-$T/" XLPLAY_EXPECT_MD5=$XMD5 node "$M/_qa-xl-play.mjs" --core
want hv-def && run hv-def node "$M/_qa-hit-visible.mjs"
want hv-env && run hv-env node "$M/_qa-hit-visible.mjs" --env=new
want ws-def && run ws-def env CAM_PORT=$P node "$M/_qa-warden-shadow.mjs"
want ws-env && run ws-env env CAM_PORT=$P node "$M/_qa-warden-shadow.mjs" --env=new
want lb && run lb env CAM_PORT=$P node "$M/_qa-lavabounce.mjs"
want gt && run gt node "$M/_qa-ghost-trace.mjs" --build="$W"
echo ALLDONE
