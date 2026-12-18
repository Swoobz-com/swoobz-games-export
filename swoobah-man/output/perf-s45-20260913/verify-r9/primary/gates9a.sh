#!/bin/sh
# verify-r9 gates, part A. Sequential, one server at a time, from the game dir.
# Every harness is MY copy under verify-r9/primary with its output repointed (BRIEF-R9 rule).
G="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
P="$G/output/perf-s45-20260913/verify-r9/primary"
cd "$G"
echo "### item 7a: _probe-s44"
node "$P/run-s449v.mjs" > "$P/s44.log" 2>&1; tail -6 "$P/s44.log"
echo "### item 7b: _qa-blink"
node "$P/blink9v.mjs" > "$P/blink.log" 2>&1; tail -4 "$P/blink.log"
echo "### item 7c: _probe-ticks both casts"
node tools/s45/_probe-ticks.mjs s38 5272 > "$P/ticks-s38.log" 2>&1; tail -3 "$P/ticks-s38.log"
node tools/s45/_probe-ticks.mjs s41 5272 > "$P/ticks-s41.log" 2>&1; tail -3 "$P/ticks-s41.log"
echo "### item 7d: _evict-cancel-test"
node tools/s45/_evict-cancel-test.mjs > "$P/evict-cancel.log" 2>&1; tail -8 "$P/evict-cancel.log"
echo "### item 7e: _qa-lavabounce (own server on 5273, killed in the trap)"
node serve.mjs 5273 > "$P/serve-5273.log" 2>&1 &
SPID=$!
trap 'kill $SPID 2>/dev/null' EXIT INT TERM
sleep 3
CAM_PORT=5273 node _qa-lavabounce.mjs > "$P/lavabounce.log" 2>&1; tail -12 "$P/lavabounce.log"
kill $SPID 2>/dev/null
echo "### GATES9A DONE"
