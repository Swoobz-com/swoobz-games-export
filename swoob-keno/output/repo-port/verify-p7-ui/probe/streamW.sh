#!/bin/sh
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd "$(dirname "$0")"; L=../logs
for pace in normal turbo instant; do node wheel.mjs auto $pace 10 $L/wheel-auto-$pace.json 2>&1 | tail -1; done
echo streamW-done
