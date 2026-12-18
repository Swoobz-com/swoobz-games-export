#!/bin/bash
cd "C:/Users/Erstr/swoobz-work/m4/verify-r4d/tools"
for f in "$@"; do
  node an_d1dg.mjs $f.json > ../logs/an_$f.txt 2>&1
  echo "== $f"
  grep -E "^TOTAL|^COVER" ../logs/an_$f.txt | cut -c1-300
  grep -E "errs [1-9]" ../logs/an_$f.txt | cut -c1-200
  echo "rounds with empty playsAfterEndCue: $(grep -c 'playsAfterEndCue \[\]' ../logs/an_$f.txt)  of $(grep -c 'playsAfterEndCue' ../logs/an_$f.txt)"
done
