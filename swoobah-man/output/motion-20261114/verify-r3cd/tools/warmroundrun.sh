#!/bin/bash
cd "$(dirname "$0")"
for pg in def env; do for seed in 2 8; do for mode in off fresh natural; do node warmround4.mjs 5891 $pg $seed $mode $pg-$seed-$mode >> ../logs/warmround.log 2>&1; done; done; done
echo WR-DONE >> ../logs/warmround.log
