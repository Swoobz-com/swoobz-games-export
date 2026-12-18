#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/engine"
export NODE_PATH=C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules
export ENVPORT=5471
W=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
run() { echo "=== $(date +%T) $*"; "$@" 2>&1 | tail -3; }
md5sum $W/js/envworld.js
run node tools/checks.cjs --port 5471
run node tools/hashproof.cjs --root $W --port 5471 --label t13-after
run node tools/hashproof.cjs --root $W --port 5471 --label t13-after --phone
run node tools/cobblecheck.cjs --port 5471
run node tools/cobblecheck.cjs --port 5471 --phone
run node tools/lanecheck.cjs --port 5471
run node tools/lanecheck.cjs --port 5471 --phone
run node tools/lane2.cjs --out lane2-compositor-desktop.json
run node tools/lane2.cjs --out lane2-compositor-phone.json --phone
run node tools/playtrace.cjs gameplay-trace.json 1500
run node tools/bandprofile.cjs
run python tools/bandprofile.py
md5sum $W/js/envworld.js
echo CHAIN DONE
