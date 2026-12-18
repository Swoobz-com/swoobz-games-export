#!/bin/bash
# r4d batch 2: F4 with the frozen paint clock. 5491 new CA, 5492 old CA. new2 = second run of new (same-run control).
cd "$(dirname "$0")"
D=../data
for vp in desktop phone; do
  node probe_f4.mjs 5492 old_$vp $vp > $D/f4_old_$vp.log 2>&1; echo "f4 old $vp exit $?"
  node probe_f4.mjs 5491 new_$vp $vp > $D/f4_new_$vp.log 2>&1; echo "f4 new $vp exit $?"
  node probe_f4.mjs 5491 new2_$vp $vp > $D/f4_new2_$vp.log 2>&1; echo "f4 new2 $vp exit $?"
done
python f4cmp.py old new > $D/f4cmp.txt; python f4cmp.py new new2 > $D/f4cmp_control.txt
echo BATCH2-DONE
