#!/bin/sh
# S45 round 7 — FLAKE-RATE loop. The 17-rep cell-111 run hit ONE non-zero frame in 2 of 17 reps, always
# s41 / cam3750 / trace frame 88, bbox ~30x30 px. The r6 BUILDER's own 17-rep run hit the same class
# (output/perf-s45-20260913/optimization/visual-r6-fresh17: 702-805 px at f88/f89), so the question is
# a RATE, not an anecdote: does r7 flake more than r6, and does an IDENTICAL pair flake at all (which
# would make it a two-independent-loads race rather than a code difference)?
#   flake-rate.sh <headTree> <newTree> <tag> <N>
# s41 only (the flake has never appeared on s38), 2 fresh Chrome loads a rep, 12 frames compared.
P="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/optimization"
V="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-r3-independent/visual.mjs"
H="$1"; NW="$2"; TAG="$3"; N="${4:-20}"
O="$P/flake-$TAG"
mkdir -p "$O"
i=1
while [ "$i" -le "$N" ]; do
  CASTS=s41 HEAD_DIR="$H" NEW_DIR="$NW" HEAD_PORT=5208 NEW_PORT=5209 \
    VERIFY_OUT="$O/rep-$i" node "$V" live > "$O/rep-$i.log" 2>&1
  rc=$?
  nz=$(grep -c -E ': [1-9][0-9]* differing px' "$O/rep-$i.log")
  zero=$(grep -c -E ': 0 differing px' "$O/rep-$i.log")
  echo "$TAG rep $i rc=$rc zero=$zero nonZero=$nz $(grep -E ': [1-9][0-9]* differing px' "$O/rep-$i.log" | head -2 | tr '\n' ' ')"
  i=$((i+1))
done
echo "--- $TAG TOTAL: nonZeroFrames=$(grep -rhcE ': [1-9][0-9]* differing px' $O/rep-*.log | paste -sd+ | bc) zeroFrames=$(grep -rhcE ': 0 differing px' $O/rep-*.log | paste -sd+ | bc) over $N reps"
