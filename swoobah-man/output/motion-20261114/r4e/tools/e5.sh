#!/bin/bash
# r4e E5: _qa-xl-play --core, 8 x BASE and 8 x final CA, alternating BASE, CA, BASE, CA ... one at a time, nothing else of mine running.
# BASE root = scratchpad/r4e/gate-base (junctions into BASE), CA root = scratchpad/r4c/gate (junctions into CA). Gate never edited.
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
L="$M/output/motion-20261114/r4e/gate-logs/${E5DIR:-e5}"; mkdir -p "$L"   # series 2 (fixed BASE root): E5DIR=e5s2
BR="$SP/r4e/gate-base"; CR="$SP/r4c/gate"
BMD5=$(md5sum "$BR/js/xlplay.js" | cut -c1-32); CMD5=$(md5sum "$CR/js/xlplay.js" | cut -c1-32)
echo "BASE xlplay $BMD5  CA xlplay $CMD5  start $(date +%H:%M:%S)"
one() {   # one <BASE|CA> <i>
  local R=$BR X=$BMD5; if [ "$1" = CA ]; then R=$CR; X=$CMD5; fi
  cd "$R"
  env XLPLAY_QA_OUT="$R/output/xlplay/" XLPLAY_EXPECT_MD5=$X node "$M/_qa-xl-play.mjs" --core > "$L/$1.$2.log" 2>&1
  echo "exit=$?" >> "$L/$1.$2.log"
  local l1c=$(grep -m1 -E '^ *(PASS|FAIL) +1c ' "$L/$1.$2.log")
  echo "$1 $2 | 1c $(echo "$l1c" | awk '{print $1}') $(echo "$l1c" | grep -oE 'dE00 [0-9.]+') $(echo "$l1c" | grep -oE 'ink rgb\([0-9,]+\)') | $(grep -oE '[0-9]+ passed · [0-9]+ failed' "$L/$1.$2.log" | tail -n 1) | $(tail -n 1 "$L/$1.$2.log")"
}
# optional args = the pair indices to run (a replacement pair after a void run), default 1..8
for i in ${@:-1 2 3 4 5 6 7 8}; do one BASE $i; one CA $i; done
echo "E5-DONE $(date +%H:%M:%S)"
