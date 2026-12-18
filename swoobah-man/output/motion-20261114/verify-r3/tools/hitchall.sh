#!/bin/bash
# r3a: lite hitch probe, serial, after (5871) vs before (5872) interleaved, 3 runs per config
cd "$(dirname "$0")"
export LITE=1
for n in 1 2 3; do
  for b in after:5871 before:5872; do
    B=${b%%:*}; P=${b##*:}
    node hitch.mjs L_${B}_d1env_$n 1600 900 1 0 1 2 $P 1 > ../data/logs/hitch_${B}_d1env_$n.log 2>&1
    node hitch.mjs L_${B}_d1def_$n 1600 900 1 0 1 2 $P 0 > ../data/logs/hitch_${B}_d1def_$n.log 2>&1
    node hitch.mjs L_${B}_p4env_$n 390 844 1 1 4 2 $P 1 > ../data/logs/hitch_${B}_p4env_$n.log 2>&1
  done
done
echo HITCH-DONE
