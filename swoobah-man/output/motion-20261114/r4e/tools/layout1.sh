#!/bin/bash
# run the E3 layout probe on one port: bash layout1.sh <port> <tag>
cd "$(dirname "$0")"
node probe_layout.mjs "$1" "$2" > ../logs/layout_$2.log 2>&1
cat ../logs/layout_$2.log
