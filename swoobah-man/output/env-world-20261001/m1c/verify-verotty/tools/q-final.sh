#!/bin/bash
VV="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/m1c/verify-verotty"
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
cd "$VV/tools/mk"
free() { for i in $(seq 1 30); do netstat -ano | grep -q ":5480.*LISTEN" || return 0; sleep 2; done; return 1; }
free || { echo "PORT BUSY - abort"; exit 1; }
node vv-f3rec.cjs > ../../vv-run.f3rec.log 2>&1; echo "f3rec exit $? $(date +%T)"
free || { echo "PORT BUSY - abort"; exit 1; }
node run-checks.cjs > ../../vv-run.checks2.log 2>&1; echo "checks2 exit $? $(date +%T)"
free || { echo "PORT BUSY - abort"; exit 1; }
node v1-frames.cjs phone > ../../vv-run.frames.run2.log 2>&1; echo "frames2 exit $? $(date +%T)"
