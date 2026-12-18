#!/bin/sh
# Round 8 cell-111 chain. One server pair at a time, ports 5292/5293, every rep four fresh Chromes.
# NEW = the working tree itself (js/xlplay.js md5 3cc9e719...); HEAD and cell010 = the round-7 trees
# (trees-r7/head = git archive 01c3068a, xlplay 6af86769; trees-r7/cell010 = head + working boardxl.js).
P="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/optimization/proof-r8"
T="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/optimization/trees-r7"
G="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
echo "=== LOOP C nvh: cell 111, HEAD vs the r8 working tree, touch ON, 17 reps ==="
sh "$P/run-loop.sh" nvh "$T/head/swoobah-man" "$G" 17 "" ""
echo "=== LOOP A idNEW: identical pair, the r8 tree on BOTH ports, touch ON, 17 reps ==="
sh "$P/run-loop.sh" idNEW "$G" "$G" 17 "" ""
echo "=== LOOP E onoff: the r8 tree on both ports, touch ON vs ?touch=off, 17 reps ==="
sh "$P/run-loop.sh" onoff "$G" "$G" 17 "" "&touch=off"
echo "=== LOOP F cell010: HEAD vs head+working boardxl.js, 1 rep (24 comparisons) ==="
sh "$P/run-loop.sh" cell010 "$T/head/swoobah-man" "$T/cell010/swoobah-man" 1 "" ""
echo "=== CHAIN DONE ==="
