#!/bin/bash
# catch series (no cash flag), seeds 5,7,3,13, phone + desktop: new CA (5491) vs BASE (5492), in parallel
cd "$(dirname "$0")"
export NOCASH=1 E2SEEDS=5,7,3,13
bash e2.sh after newc both > ../logs/e2c-newc.txt 2>&1 &
bash e2.sh before basec both > ../logs/e2c-basec.txt 2>&1 &
wait
cat ../logs/e2c-newc.txt ../logs/e2c-basec.txt
python e2cmp.py newc basec
