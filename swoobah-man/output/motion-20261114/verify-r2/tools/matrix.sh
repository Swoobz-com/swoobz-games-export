#!/bin/bash
# verify-r2 logic matrix: hash-only runs, builds after (W 9079abde) / before (round 1, 43f25df5) / pre (pre-round-1 bbf3eed0)
cd "$(dirname "$0")"
S=2,8,20,23,34,40,39,11
L=../logs
rm -f jobs.txt
for dt in 16.667 8 33; do for env in def env; do for b in after before pre; do
  echo "$b desktop $env $dt $S L-$b-desktop-$env-$dt" >> jobs.txt
done; done; done
for b in after before pre; do echo "$b phone def 16.667 $S L-$b-phone-def-16.667" >> jobs.txt; done
echo "after desktop def 16.7 2,8,20 L-after-desktop-def-16.7" >> jobs.txt
echo "before desktop def 16.7 2,8,20 L-before-desktop-def-16.7" >> jobs.txt
echo "after desktop def 16.667 $S C-after2-desktop-def-16.667" >> jobs.txt
cat jobs.txt | xargs -P 4 -L 1 bash -c 'node vrun.mjs synth $0 $1 $3 $2 $4 $5 hashonly > ../logs/$5.log 2>&1; echo done $5 >> ../logs/matrix.done'
echo MATRIX-DONE >> ../logs/matrix.done
