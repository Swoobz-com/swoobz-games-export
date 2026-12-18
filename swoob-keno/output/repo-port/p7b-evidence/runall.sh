#!/bin/bash
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd "/c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/p7b-evidence" || exit 1
mkdir -p logs shots
node fit.mjs final > logs/fit-final.log 2>&1
node running.mjs final > logs/contrast-final.log 2>&1
node pill.mjs final > logs/pill-final.log 2>&1
python3 sheet.py final >> logs/pill-final.log 2>&1
node replay.mjs final > logs/replay-final.log 2>&1
node tap.mjs final > logs/tap-final.log 2>&1
echo ALLDONE > logs/runall.done
