#!/bin/bash
# r4e: delta.diff (old CA in r4e/before -> new CA), md5 + size per changed file, money files, BASE untouched,
# added lines with clocks/random/timers
O="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/r4e"
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
BA="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
cd "$O/before"
: > "$O/delta.diff"
for f in boardxl.html js/boardxl.js js/xlplay.js js/xlsfx.js js/envworld.js js/xlmobile.js; do
  diff -u --label "a/$f" --label "b/$f" "$O/before/$f" "$CA/$f" >> "$O/delta.diff"
  o=$(md5sum "$O/before/$f" | cut -c1-32); n=$(md5sum "$CA/$f" | cut -c1-32)
  so=$(stat -c %s "$O/before/$f"); sn=$(stat -c %s "$CA/$f")
  if [ "$o" != "$n" ]; then echo "CHANGED $f ${o:0:8} -> $n  $so -> $sn ($((sn-so)))"; else echo "same    $f $n"; fi
done
echo "money CA:   $(md5sum "$CA/js/xlmath.js" | cut -c1-8) $(md5sum "$CA/js/xlround.js" | cut -c1-8) $(md5sum "$CA/js/round.js" | cut -c1-8)"
echo "money BASE: $(md5sum "$BA/js/xlmath.js" | cut -c1-8) $(md5sum "$BA/js/xlround.js" | cut -c1-8) $(md5sum "$BA/js/round.js" | cut -c1-8)"
echo "BASE: xlplay $(md5sum "$BA/js/xlplay.js" | cut -c1-8) boardxl $(md5sum "$BA/js/boardxl.js" | cut -c1-8) xlmobile $(md5sum "$BA/js/xlmobile.js" | cut -c1-8) envworld $(md5sum "$BA/js/envworld.js" | cut -c1-8) page $(md5sum "$BA/boardxl.html" | cut -c1-8)"
echo "diff lines: $(wc -l < "$O/delta.diff")  added lines with Math.random|Date.now|performance.now|setTimeout|setInterval: $(grep -E '^\+[^+]' "$O/delta.diff" | grep -cE 'Math\.random|Date\.now|performance\.now|setTimeout|setInterval')"
