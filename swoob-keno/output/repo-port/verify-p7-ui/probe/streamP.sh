#!/bin/sh
# pennant overlap + STOP reachability, one at a time
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd "$(dirname "$0")"; L=../logs
node penrun.mjs 414 896 20 turbo $L/pen-real-414x896-turbo.json
KURL=http://127.0.0.1:5497/ node penrun.mjs 414 800 20 turbo $L/pen-before-414x800-turbo.json
KURL=http://127.0.0.1:5498/ node penrun.mjs 414 800 20 turbo $L/pen-after-414x800-turbo.json
node penrun.mjs 414 896 10 instant $L/pen-real-414x896-instant.json
for pace in normal turbo instant; do node stopreach.mjs 390 844 $pace 8; done
echo streamP-done
