#!/bin/bash
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1c/verify-verotty"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
T="C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export-swoobz-games-export-swoobah-man/c7955eb6-6ab0-43aa-bdfe-00665c3d3200/tasks"
for i in $(seq 1 6000); do grep -q "frames2 exit" "$T/b1m7xyvys.output" 2>/dev/null && break; sleep 2; done
cd "$VV/tools/mk"
node run-checks.cjs > ../../vv-run.checks2.log 2>&1; echo "checks2 exit $?"
