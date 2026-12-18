#!/bin/bash
# r2 gate runner (copied from verify-r1/tools/vgates.sh, log dir repointed): gates from the main folder, run from MY scratch root vroot (junctions into the worktree)
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
W="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
L="$M/output/motion-20261114/r3a/gate-logs"
P=$1; shift
cd "$SP/vroot"
run() { local name=$1; shift; "$@" > "$L/$name.log" 2>&1; echo "exit=$?" >> "$L/$name.log"; echo "$name $(tail -1 "$L/$name.log")"; }
SEL="$*"
want() { [ -z "$SEL" ] || [[ " $SEL " == *" $1 "* ]]; }
XMD5=$(md5sum "$W/js/xlplay.js" | cut -d' ' -f1)
want gt && run gt node "$M/_qa-ghost-trace.mjs" --build="$W"
want xp-core && run xp-core env XLPLAY_QA_OUT="$SP/vroot/output/xlplay/" XLPLAY_EXPECT_MD5=$XMD5 node "$M/_qa-xl-play.mjs" --core
want hv-def && run hv-def node "$M/_qa-hit-visible.mjs"
want hv-env && run hv-env node "$M/_qa-hit-visible.mjs" --env=new
want lb && run lb env CAM_PORT=$P node "$M/_qa-lavabounce.mjs"
want ws-def && run ws-def env CAM_PORT=$P node "$M/_qa-warden-shadow.mjs"
want ws-env && run ws-env env CAM_PORT=$P node "$M/_qa-warden-shadow.mjs" --env=new
echo ALLDONE
