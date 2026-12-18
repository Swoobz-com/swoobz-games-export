#!/bin/bash
# runxp.sh <kind> [gate args, default --core]
SCR="/c/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
EV="$M/output/thief-anchor-20261113/verify-r45"
kind=$1; shift
args=${@:---core}
R="$SCR/root-$kind"
[ -d "$R" ] || python -I "$SCR/tools/mklight.py" "C:\Users\Erstr\AppData\Local\Temp\claude\a69e7365727ef6d6\a8f85009-c991-4438-8edf-0965e0db17a2\scratchpad\root-$kind" "$SCR/mutants/$kind.js" >/dev/null
cd "$R"
md5=$(md5sum js/xlplay.js | cut -d' ' -f1)
XLPLAY_EXPECT_MD5=$md5 node "$M/_qa-xl-play.mjs" $args > "$EV/logs/xp-mut-$kind.log" 2>&1
echo "$kind exit=$? md5=${md5:0:8} $(grep -c '  FAIL  ' "$EV/logs/xp-mut-$kind.log") FAIL lines: $(grep '  FAIL  ' "$EV/logs/xp-mut-$kind.log" | awk '{print $2}' | tr '\n' ' ')"
