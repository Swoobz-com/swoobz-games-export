#!/bin/bash
# r4d close-out: BASE untouched, money files, ports, greps on added lines
B=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
CA=C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man
O="$(dirname "$0")/.."
echo "BASE:"; (cd $B && md5sum js/xlplay.js js/boardxl.js js/xlmobile.js js/envworld.js boardxl.html js/xlmath.js js/xlround.js js/round.js | cut -c1-8,34-)
echo "CA money:"; (cd $CA && md5sum js/xlmath.js js/xlround.js js/round.js | cut -c1-8,34-)
echo "added lines with a clock/random:"; grep -E "^\+[^+]" $O/delta.diff | grep -cE "Math.random|Date.now|performance.now|setTimeout|setInterval"
echo "0.6 left in envworld lantern code:"; grep -n "0\.6" $CA/js/envworld.js | grep -ci lantern
echo "lanternDim readers:"; grep -n "lanternDim" $CA/js/*.js | cut -c1-160
netstat -ano | grep -E ":(5470|5491|5492) " | grep LISTEN
