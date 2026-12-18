#!/bin/sh
G="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
P="$G/output/perf-s45-20260913/optimization/proof-r10"
cd "$G" || exit 1
node serve.mjs 5231 > "$P/serve-5231.log" 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT INT TERM
sleep 4
CAM_PORT=5231 node _qa-lavabounce.mjs > "$P/lavabounce-s38.log" 2>&1
tail -2 "$P/lavabounce-s38.log"
CAM_PORT=5231 node _qa-lavabounce.mjs --cast=s41 > "$P/lavabounce-s41.log" 2>&1
tail -2 "$P/lavabounce-s41.log"
CAM_PORT=5231 node _qa-lavabounce.mjs --cast=s41 --control=fill > "$P/lavabounce-s41-fill.log" 2>&1
tail -3 "$P/lavabounce-s41-fill.log"
kill $SRV 2>/dev/null
sleep 1
echo "own server pid $SRV killed"
