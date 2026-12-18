#!/bin/bash
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1c/verify-verotty"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
T="C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export-swoobz-games-export-swoobah-man/c7955eb6-6ab0-43aa-bdfe-00665c3d3200/tasks"
for i in $(seq 1 2400); do grep -q "b20k exit" "$T/broq1irdm.output" 2>/dev/null && break; sleep 2; done
echo "b20k seen $(date +%T)"
last=-1; same=0
for i in $(seq 1 600); do s=$(stat -c %s "$VV/vv-run.margin.log" 2>/dev/null || echo -1); if [ -f "$VV/vv-margin.json" ] || [ "$s" = "$last" ] && [ "$s" != "-1" ]; then same=$((same+1)); else same=0; fi; last=$s; [ $same -ge 25 ] && break; sleep 2; done
echo "margin settled $(date +%T)"
cd "$VV/tools"
if netstat -ano | grep -q ":5480.*LISTEN"; then echo "PORT BUSY - abort"; exit 1; fi
VVARM=v6 node vv-f3c.cjs > ../vv-run.f3v6.log 2>&1; echo "f3 v6 exit $?"
node vv-f3c.cjs > ../vv-run.f3v7b.log 2>&1; echo "f3 v7b exit $?"
