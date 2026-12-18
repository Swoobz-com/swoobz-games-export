#!/bin/sh
# usage: run-loop8.sh <name> <HEAD_DIR> <NEW_DIR> <reps> [HEAD_QUERY] [NEW_QUERY]
# ONE loop, N reps, ONE server pair at a time; every rep is a fresh Chrome per build per cast.
# vis7.mjs is my round-7 instrument, reused unchanged; only the output root and the trees move.
P7="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-r7/primary"
P="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-r8/primary"
NAME="$1"; HD="$2"; ND="$3"; N="$4"; HQ="$5"; NQ="$6"
i=1
while [ "$i" -le "$N" ]; do
  MASKS=0 HEAD_QUERY="$HQ" NEW_QUERY="$NQ" HEAD_DIR="$HD" NEW_DIR="$ND" HEAD_PORT=5290 NEW_PORT=5291 \
    VERIFY_OUT="$P/$NAME-$i" node "$P7/vis7.mjs" > "$P/$NAME-$i.log" 2>&1 || echo "REP $i EXITED NONZERO"
  tail -2 "$P/$NAME-$i.log" | sed "s/^/[$NAME $i] /"
  i=$((i+1))
done
echo "LOOP $NAME DONE"
