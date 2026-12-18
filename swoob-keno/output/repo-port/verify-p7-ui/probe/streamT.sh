#!/bin/sh
# timing-sensitive probes, one at a time on a quiet machine
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd "$(dirname "$0")"; L=../logs
for pace in normal turbo instant; do node wheel.mjs manual $pace 10 $L/wheel-manual-$pace.json; done
for pace in normal turbo instant; do node wheel.mjs auto $pace 10 $L/wheel-auto-$pace.json; done
node wheel.mjs manual turbo 4 $L/wheel-m360-turbo.json 360 664
node wheel.mjs manual instant 4 $L/wheel-m1440-instant.json 1440 900
node rapid.mjs turbo; node rapid.mjs normal
for pace in normal turbo instant; do node wshots.mjs 390 844 $pace; done
node auto2.mjs
echo streamT-part1-done
