#!/bin/bash
# mkv.sh <kind>...  build my own mutant + light root under scratchpad/v6 (junctions into v6/base; never deletes)
SCR="/c/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad/v6"
WSCR="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad/v6"
T="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify-r6/tools"
mkdir -p "$SCR/mut"
for k in "$@"; do
  python -I "$T/vmut.py" $k "$WSCR/mut/$k.js" || continue
  [ -d "$SCR/n-$k" ] || python -I "$T/vlight.py" "$WSCR/n-$k" "$WSCR/mut/$k.js" > /dev/null
done
