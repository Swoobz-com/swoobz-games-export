#!/bin/bash
# r4e: re-run the pure-Python comparators over the already captured data and SAVE their output for BUILD-LOG.md.
# No browser, no server. Run only after the E5 series has finished.
cd "$(dirname "$0")"
O=../logs
for p in "newr baser" "oldr baser" "baser2 baser" "newc basec" "new base"; do
  set -- $p; echo "=== e2cmp $1 vs $2"; python e2cmp.py $1 $2
done > $O/cmp_e2.txt 2>&1
python boxcmp.py > $O/cmp_e3.txt 2>&1
python e14cmp.py > $O/cmp_e14.txt 2>&1
wc -l $O/cmp_e2.txt $O/cmp_e3.txt $O/cmp_e14.txt
echo CMPS-DONE
