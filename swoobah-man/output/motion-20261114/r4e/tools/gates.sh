#!/bin/bash
# r4e gate run on the final CA (copy of r4c/tools/gates.sh, minus xp-core: that is e5.sh). Gates run from MAIN, never edited.
# Root = r4c scratch gate root (junctions into CA, page copy refreshed by gateroots.sh). CAM_PORT 5491 = static server on CA.
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
L="$M/output/motion-20261114/r4e/gate-logs"; mkdir -p "$L"
P=5491
cd "$SP/r4c/gate"
run() { local name=$1; shift; "$@" > "$L/$name.log" 2>&1; echo "exit=$?" >> "$L/$name.log"; echo "$name $(tail -n 2 "$L/$name.log" | head -n 1 | cut -c1-200) $(tail -n 1 "$L/$name.log")"; }
echo "CA xlplay $(md5sum "$CA/js/xlplay.js" | cut -c1-32) boardxl $(md5sum "$CA/js/boardxl.js" | cut -c1-32) page $(md5sum "$CA/boardxl.html" | cut -c1-32) root page $(md5sum boardxl.html | cut -c1-32)"
run gt node "$M/_qa-ghost-trace.mjs" --build="$CA"
run hv-def node "$M/_qa-hit-visible.mjs"
run hv-env node "$M/_qa-hit-visible.mjs" --env=new
run lb env CAM_PORT=$P node "$M/_qa-lavabounce.mjs"
run ws env CAM_PORT=$P node "$M/_qa-warden-shadow.mjs"
echo GATES-DONE
