#!/bin/bash
# delta.diff (old CA -> new CA) + md5/size of all CA files of interest
B=/c/Users/Erstr/swoobz-work/m4/r4f/before
CA=/c/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man
O=/c/Users/Erstr/swoobz-work/m4/r4f
cd "$O"
{ diff -u "$B/boardxl.html" "$CA/boardxl.html"; diff -u "$B/js/xlsfx.js" "$CA/js/xlsfx.js"; diff -u "$B/js/xlplay.js" "$CA/js/xlplay.js"; } > delta.diff
grep -c "" delta.diff
cd "$CA"
md5sum boardxl.html js/boardxl.js js/xlplay.js js/xlsfx.js js/envworld.js js/xlmobile.js js/xlmath.js js/xlround.js js/round.js
for f in boardxl.html js/xlsfx.js js/xlplay.js; do echo "$f old $(stat -c %s $B/$f) new $(stat -c %s $f)"; done
