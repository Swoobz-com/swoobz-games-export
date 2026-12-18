#!/bin/bash
# r4a timing queue (serial, nothing else running): after (5481 = CA) vs before (5482 = e0cc77e2/21fb8580/33d6eafb),
# interleaved per run so drift in machine load hits both builds. Phone 390x844 CPU 4x env, 3 rounds;
# desktop 1600x900 1x env + default, 2 rounds. 5 runs per cell per build. LITE probe (frame dt per tag).
cd "$(dirname "$0")"; mkdir -p ../data/logs
export LITE=1
for n in 1 2 3 4 5; do
  for B in after:5481 before:5482; do NM=${B%%:*}; PT=${B##*:}
    SEEDS=8,23,11 node hitch3.mjs ${NM}_p4env_$n 390 844 1 1 4 3 $PT 1 > ../data/logs/hitch_${NM}_p4env_$n.log 2>&1
    node hitch3.mjs ${NM}_d1env_$n 1600 900 1 0 1 2 $PT 1 > ../data/logs/hitch_${NM}_d1env_$n.log 2>&1
    node hitch3.mjs ${NM}_d1def_$n 1600 900 1 0 1 2 $PT 0 > ../data/logs/hitch_${NM}_d1def_$n.log 2>&1
  done
  echo "run $n done"
done
echo TIMING-DONE
