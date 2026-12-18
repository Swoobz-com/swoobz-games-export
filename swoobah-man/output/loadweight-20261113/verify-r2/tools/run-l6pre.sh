#!/bin/bash
# PNG control: the pre-round-1 loader files (vf/pre root), _qa-xl-play --core x3, for the 1c dE00 reading
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
V="$M/output/loadweight-20261113/verify-r2"; L="$V/gates"
cd "$SP/vf/pre"; XMD5=$(md5sum js/xlplay.js | cut -d' ' -f1)
for i in 1 2 3; do env XLPLAY_QA_OUT="$L/xp-pre-$i/" XLPLAY_EXPECT_MD5=$XMD5 node "$M/_qa-xl-play.mjs" --core > "$L/pre-xp-core-$i.log" 2>&1; echo "pre xp-core-$i exit=$? $(grep -c '  PASS ' $L/pre-xp-core-$i.log) PASS $(grep -c '  FAIL ' $L/pre-xp-core-$i.log) FAIL $(grep -o 'dE00 [0-9.]* (floor 17' $L/pre-xp-core-$i.log | head -1)"; done
echo PREDONE
