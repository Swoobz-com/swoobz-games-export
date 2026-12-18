#!/bin/bash
# r4d: start one static server in the foreground: bash serve.sh <port> <base|ca> [mode]
cd "$(dirname "$0")"
case "$2" in
  base) R=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man ;;
  *) R=C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man ;;
esac
exec node vserve.mjs "$1" "$R" "${3:-after}" > ../data/serve$1.log 2>&1
