#!/bin/bash
# t13r2 chain 1: the MAJOR/minor proofs on the final envworld.js
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone1/engine/t13r2"
W=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
run() { echo "=== $(date +%T) $*"; "$@" 2>&1 | tail -4 | cut -c1-400; }
md5sum $W/js/envworld.js
run node loadstart.cjs final/loadstart
run node loadstart.cjs final/loadstart-noev --noev
run node loadstart.cjs final/loadstart-rm --rm
run node togglecheck.cjs final/togglecheck.json
run node minors.cjs final/minors.json
run node ampstep.cjs
cp ampstep.json final/ampstep.json; cp steam-rmload-phase0-desktop.png steam-v4rest4300-desktop.png final/
md5sum $W/js/envworld.js
echo CHAIN1 DONE
