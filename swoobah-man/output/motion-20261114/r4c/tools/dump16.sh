#!/bin/bash
# r4c T2: 16 + 16 pinned dumps, interleaved: final CA (5491) vs CA with the pre-r4b page, no sound script (5493)
cd "$(dirname "$0")"
export BINDIR="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/r4c/bins16"; mkdir -p "$BINDIR"
for i in $(seq 1 16); do
  timeout 150 node dump.mjs 5491 final-$i > /dev/null 2>&1 || echo "final-$i FAILED"
  timeout 150 node dump.mjs 5493 nosfx-$i > /dev/null 2>&1 || echo "nosfx-$i FAILED"
done
echo DUMP16-DONE
