#!/bin/sh
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd "$(dirname "$0")"
for pace in normal turbo instant; do node stopreach.mjs 390 844 $pace 10 2>&1 | tail -1 | cut -c1-500; done
node stopreach.mjs 360 664 turbo 10 2>&1 | tail -1 | cut -c1-500
echo streamS-done
