#!/bin/bash
# verify-r2 perf: real-time rounds on a 60 Hz grid, run ALONE, builds alternated per cell (before = round 1, after = round 2)
cd "$(dirname "$0")"
L=../logs
p() { node vperf.mjs $1 $2 $3 $4 $5 $6 $7 > $L/$7.log 2>&1; tail -1 $L/$7.log | cut -c1-300; }
cell() { # vp env cpu seed frames tag
  for b in before after; do p $b $1 $2 $3 $4 $5 $6-$b; done; }
cell desktop def 1 11 1500 P-desktop-def-cpu1
cell desktop env 1 11 1500 P-desktop-env-cpu1
cell phone def 1 11 1500 P-phone-def-cpu1
cell phone def 4 11 1500 P1-phone-def-cpu4
cell phone def 4 11 1500 P2-phone-def-cpu4
cell phone def 4 11 1500 P3-phone-def-cpu4
cell phone def 4 40 2400 P-phone-def-cpu4-s40
cell desktop def 4 11 1500 P-desktop-def-cpu4
echo PERF-DONE > $L/perf.done
