#!/bin/bash
# run the E3 layout probe on two ports: bash layout2.sh <portA> <tagA> <portB> <tagB>
cd "$(dirname "$0")"
node probe_layout.mjs "$1" "$2" > ../logs/layout_$2.log 2>&1
node probe_layout.mjs "$3" "$4" > ../logs/layout_$4.log 2>&1
cat ../logs/layout_$2.log ../logs/layout_$4.log
