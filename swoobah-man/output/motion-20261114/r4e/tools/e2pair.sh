#!/bin/bash
# run e2.sh for after (5491) and before (5492) in parallel: bash e2pair.sh <tagAfter> <tagBefore> [phone|desktop|both]
cd "$(dirname "$0")"
bash e2.sh after $1 ${3:-both} > ../logs/e2pair-$1.txt 2>&1 &
bash e2.sh before $2 ${3:-both} > ../logs/e2pair-$2.txt 2>&1 &
wait
cat ../logs/e2pair-$1.txt ../logs/e2pair-$2.txt
