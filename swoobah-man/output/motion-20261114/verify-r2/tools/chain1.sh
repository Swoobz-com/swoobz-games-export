#!/bin/bash
# verify-r2 chain: wait for the logic matrix, then the full captures (ndjson with draw events)
cd "$(dirname "$0")"
until grep -q MATRIX-DONE ../logs/matrix.done 2>/dev/null; do sleep 2; done
S=2,8,20,23,34,40,39,11
X=4,5,6,7,9,10,12,13
rm -f cap.txt
echo "after desktop def 16.667 $S M2-after-desktop-def" >> cap.txt
echo "before desktop def 16.667 $S M2-before-desktop-def" >> cap.txt
echo "after phone def 16.667 $S M2-after-phone-def" >> cap.txt
echo "before phone def 16.667 $S M2-before-phone-def" >> cap.txt
echo "after desktop def 16.667 $X X-after-desktop-def" >> cap.txt
echo "after desktop env 16.667 2,8,20,23 M2-after-desktop-env" >> cap.txt
echo "after desktop def 33 2,8,20,23 M2-after-desktop-def-dt33" >> cap.txt
echo "after desktop def 8 2,8 M2-after-desktop-def-dt8" >> cap.txt
echo "after desktop def 16.667 2,8,20,23 R2-after-desktop-def-rm rm" >> cap.txt
echo "before desktop def 16.667 2,8,20,23 R2-before-desktop-def-rm rm" >> cap.txt
cat cap.txt | xargs -P 4 -L 1 bash -c 'node vrun.mjs synth $0 $1 $3 $2 $4 $5 $6 > ../logs/$5.log 2>&1; echo done $5 >> ../logs/cap.done'
echo CAP-DONE >> ../logs/cap.done
