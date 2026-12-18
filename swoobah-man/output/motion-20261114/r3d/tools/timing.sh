#!/bin/bash
# r3d timing queue (serial): phone 390x844 CPU 4x env, 6 runs x 3 rounds; desktop 1600x900 1x, 5 runs env + 5 default, 2 rounds. Server 5478 = W.
cd "$(dirname "$0")"; mkdir -p ../data/logs
export LITE=1
for n in 1 2 3 4 5 6; do SEEDS=8,23,11 node hitch3.mjs p4env_$n 390 844 1 1 4 3 5478 1 > ../data/logs/hitch_p4env_$n.log 2>&1; echo "p4 $n done"; done
for n in 1 2 3 4 5; do
  node hitch3.mjs d1env_$n 1600 900 1 0 1 2 5478 1 > ../data/logs/hitch_d1env_$n.log 2>&1
  node hitch3.mjs d1def_$n 1600 900 1 0 1 2 5478 0 > ../data/logs/hitch_d1def_$n.log 2>&1
  echo "d1 $n done"
done
echo TIMING-DONE
