#!/bin/sh
P="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-r12/primary"
cd "$P"
for r in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17; do
  echo "######## REP $r"
  HEAD_DIR="C:/Users/Erstr/AppData/Local/Temp/vr12head" \
  NEW_DIR="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man" \
  HEAD_PORT=5262 NEW_PORT=5263 VERIFY_OUT="$P/vis111-r$r" MAX_DUMPS=8 \
  node vis12v.mjs > "$P/vis111-r$r.log" 2>&1
  tail -3 "$P/vis111-r$r.log"
done
echo "ALL REPS DONE"
