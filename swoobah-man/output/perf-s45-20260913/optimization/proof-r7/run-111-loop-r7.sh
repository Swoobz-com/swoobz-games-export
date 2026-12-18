#!/bin/sh
# S45 round 7 — ONE loop, N fresh-load reps of cell 111 (all three changed files), live mode.
# Each rep launches its own Chrome per build per cast (4 fresh loads) and compares NEW vs HEAD on
# 6 trace frames x 2 camera clocks x 2 casts = 24 frames. Ports 5206/5207 (>= 5200, own servers,
# each killed by visual.mjs's own exit handler). Per-rep status line in rep-<i>.status.
P="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/optimization"
T="$P/trees-r7"
O="$P/visual-r7-fresh17"
V="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-r3-independent/visual.mjs"
N="${1:-17}"
mkdir -p "$O"
i=1
while [ "$i" -le "$N" ]; do
  echo "=== rep $i / $N  $(date +%H:%M:%S) ==="
  HEAD_DIR="$T/head/swoobah-man" NEW_DIR="$T/new/swoobah-man" HEAD_PORT=5206 NEW_PORT=5207 \
    VERIFY_OUT="$O/rep-$i" node "$V" live > "$O/rep-$i.log" 2>&1
  rc=$?
  nz=$(grep -c -E ': [1-9][0-9]* differing px' "$O/rep-$i.log")
  zero=$(grep -c -E ': 0 differing px' "$O/rep-$i.log")
  pe=$(grep -c -E 'PAGEERROR' "$O/rep-$i.log")
  echo "rep $i rc=$rc zeroFrames=$zero nonZeroFrames=$nz pageerrorLines=$pe" | tee "$O/rep-$i.status"
  i=$((i+1))
done
