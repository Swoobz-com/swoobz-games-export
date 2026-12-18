#!/bin/sh
# R9: _qa-lavabounce does NOT start its own server (it only navigates to CAM_PORT), so this starts
# one on 5223, runs the gate, and kills its OWN pid in the trap. One server at a time.
G="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
P="$G/output/perf-s45-20260913/optimization/proof-r9"
cd "$G" || exit 1
node serve.mjs 5223 > "$P/serve-5223.log" 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT INT TERM
sleep 4
CAM_PORT=5223 node _qa-lavabounce.mjs > "$P/lavabounce.log" 2>&1
tail -14 "$P/lavabounce.log"
kill $SRV 2>/dev/null
sleep 1
echo "own server pid $SRV killed"
