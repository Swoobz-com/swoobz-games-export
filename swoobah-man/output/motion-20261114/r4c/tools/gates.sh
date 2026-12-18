#!/bin/bash
# r4c copy of the r4a gate runner (scratch gate root r4c/gate, static server 5491 = final CA)
# r4a gate runner: gates from the main folder (never edited), run from scratch root r4a/gate (junctions into CA,
# boardxl.html copied from CA). CAM_PORT gates use the r4a static server on 5481 (root CA). Logs -> r4c/gate-logs.
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
L="$M/output/motion-20261114/r4c/gate-logs"; mkdir -p "$L"
P=5491
cd "$SP/r4c/gate"
run() { local name=$1; shift; "$@" > "$L/$name.log" 2>&1; echo "exit=$?" >> "$L/$name.log"; echo "$name $(tail -n 1 "$L/$name.log")"; }
XMD5=$(md5sum "$CA/js/xlplay.js" | cut -d' ' -f1)
echo "xlsfx $(md5sum "$CA/js/xlsfx.js" | cut -d" " -f1) envworld $(md5sum "$CA/js/envworld.js" | cut -d" " -f1) page $(md5sum "$CA/boardxl.html" | cut -d" " -f1) gate-root page $(md5sum boardxl.html | cut -d" " -f1)"; echo "xlplay $XMD5 boardxl $(md5sum "$CA/js/boardxl.js" | cut -d' ' -f1) xlmobile $(md5sum "$CA/js/xlmobile.js" | cut -d' ' -f1)"
if [ -z "$ONLYXP" ]; then
run gt node "$M/_qa-ghost-trace.mjs" --build="$CA"
run hv-def node "$M/_qa-hit-visible.mjs"
run hv-env node "$M/_qa-hit-visible.mjs" --env=new
run lb env CAM_PORT=$P node "$M/_qa-lavabounce.mjs"
run ws env CAM_PORT=$P node "$M/_qa-warden-shadow.mjs"
fi
for i in $(seq 1 ${XPN:-10}); do run xp-core.$i env XLPLAY_QA_OUT="$SP/r4c/gate/output/xlplay/" XLPLAY_EXPECT_MD5=$XMD5 node "$M/_qa-xl-play.mjs" --core; done
echo ALLDONE
