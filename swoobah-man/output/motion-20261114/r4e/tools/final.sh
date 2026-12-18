#!/bin/bash
# r4e closing check: md5 + size of every CA file in scope, money files in CA and BASE, BASE untouched, ports.
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"; BA="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
cd "$CA"
for f in boardxl.html js/boardxl.js js/xlplay.js js/xlsfx.js js/envworld.js js/xlmobile.js js/xlmath.js js/xlround.js js/round.js; do
  echo "CA   $(md5sum "$f" | cut -c1-32) $(stat -c %s "$f") $f"
done
cd "$BA"
for f in boardxl.html js/boardxl.js js/xlplay.js js/xlmobile.js js/envworld.js js/xlmath.js js/xlround.js js/round.js; do
  echo "BASE $(md5sum "$f" | cut -c1-32) $(stat -c %s "$f") $f"
done
grep -c '' "$(dirname "$0")/../delta.diff"
bash "$(dirname "$0")/ports.sh"
echo FINAL-DONE
