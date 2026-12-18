#!/bin/bash
# r3d gate runner (copy of r3c/gates.sh, logs to r3d, xl-play x10, no warden-shadow): gates from the main folder, run from scratch root r3c/gate (junctions into W, boardxl.html copied from W)
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
W="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
L="$M/output/motion-20261114/r3d/gate-logs"; mkdir -p "$L"
P=5479
cd "$SP/r3c/hud"; cp "$W/boardxl.html" boardxl.html
run() { local name=$1; shift; "$@" > "$L/$name.log" 2>&1; echo "exit=$?" >> "$L/$name.log"; echo "$name $(tail -1 "$L/$name.log")"; }
XMD5=$(md5sum "$W/js/xlplay.js" | cut -d' ' -f1)
run gt node "$M/_qa-ghost-trace.mjs" --build="$W"
run hv-def node "$M/_qa-hit-visible.mjs"
run hv-env node "$M/_qa-hit-visible.mjs" --env=new
run lb env CAM_PORT=$P node "$M/_qa-lavabounce.mjs"
for i in $(seq 1 ${XPN:-10}); do run xp-core.$i env XLPLAY_QA_OUT="$SP/r3c/hud/output/xlplay/" XLPLAY_EXPECT_MD5=$XMD5 node "$M/_qa-xl-play.mjs" --core; done
echo ALLDONE
