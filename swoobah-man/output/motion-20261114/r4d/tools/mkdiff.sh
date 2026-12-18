#!/bin/bash
# r4d: delta.diff (old CA in r4d/before -> new CA), md5 + size of each file, money files, byte delta
CA=C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man
O=C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/r4d
cd $O/before
: > $O/delta.diff
for f in boardxl.html js/xlsfx.js js/xlplay.js js/envworld.js js/boardxl.js; do
  diff -u --label "old-CA/$f" --label "new-CA/$f" "$f" "$CA/$f" >> $O/delta.diff
  a=$(stat -c %s "$f"); b=$(stat -c %s "$CA/$f")
  echo "$f $(md5sum < "$f" | cut -c1-32) -> $(md5sum < "$CA/$f" | cut -c1-32)  $a -> $b B  delta $((b-a))"
done
tot=0; for f in boardxl.html js/xlsfx.js js/xlplay.js js/envworld.js js/boardxl.js; do tot=$((tot + $(stat -c %s "$CA/$f") - $(stat -c %s "$f"))); done
echo "total byte delta $tot"
cd $CA && md5sum js/xlmath.js js/xlround.js js/round.js js/xlmobile.js
wc -l $O/delta.diff
