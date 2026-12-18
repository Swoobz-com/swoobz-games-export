#!/usr/bin/env bash
# go.sh <probe.js> <logname> [sizes]: run a probe on the harness over the sizes, keep the raw log
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd /c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/p7c-evidence/probe
SZ="${3:-360x664,375x667,390x844,412x915,414x896,430x932,1440x900}" timeout 1200 node run.mjs wt "$1" > "../logs/$2.log" 2>&1
echo "exit $? -> ../logs/$2.log"
