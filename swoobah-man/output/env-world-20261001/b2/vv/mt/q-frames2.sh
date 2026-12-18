#!/bin/bash
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1c/verify-verotty"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
T="C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export-swoobz-games-export-swoobah-man/c7955eb6-6ab0-43aa-bdfe-00665c3d3200/tasks"
for i in $(seq 1 4000); do grep -q "f3rec exit" "$T/bz3blwsdy.output" 2>/dev/null && break; sleep 2; done
cd "$VV/tools/mk"
if netstat -ano | grep -q ":5484.*LISTEN"; then echo "PORT BUSY - abort"; exit 1; fi
node v1-frames.cjs phone > ../../vv-run.frames.run2.log 2>&1; echo "frames2 exit $?"
