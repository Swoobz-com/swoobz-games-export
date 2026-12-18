#!/bin/sh
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd "$(dirname "$0")"
node auto1.mjs 2>&1 | cut -c1-700
echo streamA-done
