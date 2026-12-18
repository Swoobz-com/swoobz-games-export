#!/bin/bash
# r4e: save old CA copies, diff CA html vs BASE html
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
O="$M/output/motion-20261114/r4e"
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
BA="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
mkdir -p "$O/before/js" "$O/data" "$O/logs"
if [ ! -f "$O/before/boardxl.html" ]; then
  cp "$CA/boardxl.html" "$O/before/boardxl.html"
  for f in xlplay.js boardxl.js xlsfx.js envworld.js xlmobile.js; do cp "$CA/js/$f" "$O/before/js/$f"; done
fi
md5sum "$O/before/boardxl.html" "$O/before/js/"*.js
echo "--- BASE md5"
md5sum "$BA/boardxl.html" "$BA/js/xlplay.js" "$BA/js/boardxl.js" "$BA/js/xlmobile.js" "$BA/js/envworld.js" "$BA/js/xlmath.js" "$BA/js/xlround.js" "$BA/js/round.js"
echo "--- html diff BASE -> CA"
diff -u "$BA/boardxl.html" "$CA/boardxl.html"
echo "--- xlmobile diff"
diff -q "$BA/js/xlmobile.js" "$CA/js/xlmobile.js"
