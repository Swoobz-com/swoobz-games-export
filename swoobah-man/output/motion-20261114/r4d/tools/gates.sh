#!/bin/bash
# r4d copy of r4c/tools/gates.sh: gates from the main folder (never edited), run from the scratch gate root r4c/gate
# (junctions js/assets/docs/tools -> CA; boardxl.html is a copy, refreshed here from CA). CAM_PORT gates use 5491 (root CA).
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
L="$M/output/motion-20261114/r4d/gate-logs"; mkdir -p "$L"
P=5491
cd "$SP/r4c/gate"
cp "$CA/boardxl.html" boardxl.html
run() { local name=$1; shift; "$@" > "$L/$name.log" 2>&1; echo "exit=$?" >> "$L/$name.log"; echo "$name $(tail -n 1 "$L/$name.log")"; }
XMD5=$(md5sum "$CA/js/xlplay.js" | cut -d' ' -f1)
echo "xlsfx $(md5sum "$CA/js/xlsfx.js" | cut -d" " -f1) envworld $(md5sum "$CA/js/envworld.js" | cut -d" " -f1) page $(md5sum "$CA/boardxl.html" | cut -d" " -f1) gate-root page $(md5sum boardxl.html | cut -d" " -f1)"
echo "xlplay $XMD5 boardxl $(md5sum "$CA/js/boardxl.js" | cut -d' ' -f1) xlmobile $(md5sum "$CA/js/xlmobile.js" | cut -d' ' -f1) served-xlplay $(curl -s http://127.0.0.1:$P/js/xlplay.js | md5sum | cut -d' ' -f1)"
if [ -z "$ONLYXP" ]; then
run gt node "$M/_qa-ghost-trace.mjs" --build="$CA"
run hv-def node "$M/_qa-hit-visible.mjs"
run hv-env node "$M/_qa-hit-visible.mjs" --env=new
run lb env CAM_PORT=$P node "$M/_qa-lavabounce.mjs"
run ws env CAM_PORT=$P node "$M/_qa-warden-shadow.mjs"
fi
for i in $(seq 1 ${XPN:-3}); do run xp-core.$i env XLPLAY_QA_OUT="$SP/r4c/gate/output/xlplay/" XLPLAY_EXPECT_MD5=$XMD5 node "$M/_qa-xl-play.mjs" --core; done
echo ALLDONE
