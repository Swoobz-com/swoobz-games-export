#!/bin/bash
# t13r2 chain 2: the regression set on the final envworld.js (tools copied from engine/tools + t13 into final/tools; outputs land in final/)
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/engine/t13r2/final"
export NODE_PATH=C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules
export ENVPORT=5473
W=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
run() { echo "=== $(date +%T) $*"; "$@" 2>&1 | tail -3 | cut -c1-400; }
md5sum $W/js/envworld.js $W/boardxl.html $W/js/boardxl.js
run node tools/checks.cjs --port 5473 --out CHECKS.json
run node tools/hashproof.cjs --root $W --port 5473 --label r2-before-head --head
run node tools/hashproof.cjs --root $W --port 5473 --label r2-after
run node tools/hashproof.cjs --root $W --port 5473 --label r2-before-head --head --phone
run node tools/hashproof.cjs --root $W --port 5473 --label r2-after --phone
run node tools/cobblecheck.cjs --port 5473
run node tools/cobblecheck.cjs --port 5473 --phone
run node tools/lanecheck.cjs --port 5473
run node tools/lanecheck.cjs --port 5473 --phone
run node tools/lane2.cjs --out lane2-compositor-desktop
run node tools/lane2.cjs --out lane2-compositor-phone --phone
run node tools/playtrace.cjs gameplay-trace 1500
run node tools/motion.cjs --port 5473 --out motion-check-desktop.json
run node tools/motion.cjs --port 5473 --out motion-check-phone.json --phone
run python tools/motion-summary.py motion-check-desktop.json motion-summary-desktop.json
run python tools/motion-summary.py motion-check-phone.json motion-summary-phone.json
run node tools/sn1stills.cjs
run node tools/sn1stills.cjs --phone
echo "=== twoloads settle 150"; node tools/twoloads.cjs > twoloads-r2-settle150.json 2>twoloads-r2.err; tail -c 600 twoloads-r2-settle150.json
echo "=== twoloads settle 2500"; node tools/twoloads.cjs --settle 2500 > twoloads-r2-settle2500.json 2>>twoloads-r2.err; tail -c 600 twoloads-r2-settle2500.json
md5sum $W/js/envworld.js $W/boardxl.html $W/js/boardxl.js
echo CHAIN2 DONE
