#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify"
for batch in "650 0" "1300 0" "1950 0" "325 0.5"; do
  set -- $batch
  ( node a4.mjs def new 16.7 $1 2 $2 > a4sw-def-$1-$2.log 2>&1 ) &
done
wait
for batch in "975 0.5" "1625 0.5" "2275 0" "0 0.5"; do
  set -- $batch
  ( node a4.mjs def new 16.7 $1 2 $2 > a4sw-def-$1-$2.log 2>&1 ) &
done
wait
echo SWEEPDONE > a4sweep.status
