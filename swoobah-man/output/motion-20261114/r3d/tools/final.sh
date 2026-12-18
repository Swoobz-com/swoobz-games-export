#!/bin/bash
# r3d final queue on W e0cc77e2 (serial). Servers: 5478 = W (r3c/hud root), 5477 = frozen 072445ba copy, 5474 = W with warm off.
cd "$(dirname "$0")"; mkdir -p ../data/logs
export LITE=1
for n in 1 2 3 4 5; do
  node idle6.mjs 5478 1 > ../data/logs/idle_env_$n.log 2>&1; node idle6.mjs 5478 0 > ../data/logs/idle_def_$n.log 2>&1
  node hitch3.mjs d1env_$n 1600 900 1 0 1 2 5478 1 > ../data/logs/hitch_d1env_$n.log 2>&1
  node hitch3.mjs d1def_$n 1600 900 1 0 1 2 5478 0 > ../data/logs/hitch_d1def_$n.log 2>&1
  echo "desk $n done"
done
for n in 1 2 3 4 5 6; do SEEDS=8,23,11 node hitch3.mjs p4env_$n 390 844 1 1 4 3 5478 1 > ../data/logs/hitch_p4env_$n.log 2>&1; echo "p4 $n done"; done
for e in 1 0; do for a in 600 1700 4000; do node pix.mjs 5478 $e $a warm_e${e}_$a; node pix.mjs 5474 $e $a off_e${e}_$a; done; done > ../data/logs/pix.log 2>&1
echo "pix done"
bash matrix.sh > ../data/logs/matrix.log 2>&1; python hashcmp3.py > ../data/logs/hashcmp3.txt 2>&1
echo FINAL-DONE
