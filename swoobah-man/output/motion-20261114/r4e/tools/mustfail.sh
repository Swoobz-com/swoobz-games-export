#!/bin/bash
# 5492 serves OLD CA (r4e/before). E2 must-fail (phone, cash series, same seeds as baser) + E1/E4 probe on new (5491) and old (5492)
cd "$(dirname "$0")"
bash e2.sh before oldr phone > ../logs/e2p-oldr.txt 2>&1 &
node probe_e14.mjs 5491 new > ../logs/e14_new.log 2>&1 &
node probe_e14.mjs 5492 old > ../logs/e14_old.log 2>&1 &
wait
cat ../logs/e2p-oldr.txt
python e2cmp.py oldr baser
cat ../logs/e14_new.log ../logs/e14_old.log
