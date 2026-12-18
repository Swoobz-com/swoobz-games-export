#!/bin/sh
# verify-r9 PRIMARY: the cell-111 NEW-vs-HEAD pixel loop. $1 = reps, $2 = tag, $3 = head port, $4 = new port
# VIS_NOWARM is passed through. stderr is captured per rep (verify-r8 MINOR 6).
G="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
P="$G/output/perf-s45-20260913/verify-r9/primary"
T="C:/Users/Erstr/AppData/Local/Temp"
REPS=${1:-17}; TAG=${2:-nvh}; HP=${3:-5240}; NP=${4:-5241}
i=1
while [ $i -le $REPS ]; do
  HEAD_DIR="$T/vr9head/swoobah-man" NEW_DIR="$G" HEAD_PORT=$HP NEW_PORT=$NP \
  VERIFY_OUT="$P/$TAG-$i" MAX_DUMPS=8 \
  node "$P/vis9.mjs" > "$P/$TAG-$i.log" 2> "$P/$TAG-$i.err"
  echo "rep $i exit $? $(grep -c . "$P/$TAG-$i.err" 2>/dev/null) stderr lines"
  grep "REP SUMMARY\|^pin " "$P/$TAG-$i.log" || echo "  !! no summary in rep $i"
  i=$((i+1))
done
