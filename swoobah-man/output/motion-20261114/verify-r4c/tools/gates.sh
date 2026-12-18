#!/bin/bash
# verify-r4c gates (C9). Gates run from MAIN and are never edited. Root = scratchpad r4c/gate (junctions into CA). CAM_PORT 5494 = my static server on CA.
# usage: gates.sh quick | xp <n>
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
L="C:/Users/Erstr/swoobz-work/m4/verify-r4c/logs/gates"; mkdir -p "$L"
R="$SP/r4c/gate"
cd "$R"
echo "root xlplay $(md5sum js/xlplay.js | cut -c1-8) boardxl.js $(md5sum js/boardxl.js | cut -c1-8) page $(md5sum boardxl.html | cut -c1-8)  CA xlplay $(md5sum "$CA/js/xlplay.js" | cut -c1-8)"
run() { local name=$1; shift; "$@" > "$L/$name.log" 2>&1; echo "exit=$?" >> "$L/$name.log"; echo "$name $(tail -n 2 "$L/$name.log" | head -n 1 | cut -c1-200) $(tail -n 1 "$L/$name.log")"; }
if [ "$1" = quick ]; then
  run gt node "$M/_qa-ghost-trace.mjs" --build="$CA"
  run hv-def node "$M/_qa-hit-visible.mjs"
  run hv-env node "$M/_qa-hit-visible.mjs" --env=new
  run lb env CAM_PORT=5494 node "$M/_qa-lavabounce.mjs"
  run ws env CAM_PORT=5494 node "$M/_qa-warden-shadow.mjs"
fi
if [ "$1" = xp ]; then
  X=$(md5sum js/xlplay.js | cut -c1-32)
  for i in ${@:2}; do
    env XLPLAY_QA_OUT="$R/output/xlplay/" XLPLAY_EXPECT_MD5=$X node "$M/_qa-xl-play.mjs" --core > "$L/xp.$i.log" 2>&1
    echo "exit=$?" >> "$L/xp.$i.log"
    echo "xp $i | $(grep -m1 -E '^ *(PASS|FAIL) +1c ' "$L/xp.$i.log" | cut -c1-200) | $(grep -oE '[0-9]+ passed . [0-9]+ failed' "$L/xp.$i.log" | tail -n 1) | $(tail -n 1 "$L/xp.$i.log")"
  done
fi
echo GATES-DONE
