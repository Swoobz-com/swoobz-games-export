#!/bin/bash
cd "$(dirname "$0")/.."
r() { n="$1"; shift; echo "=== $n start $(date +%H:%M:%S)" >> logs/chainC.log; "$@" > "logs/$n.log" 2>&1; echo "=== $n exit $? $(date +%H:%M:%S)" >> logs/chainC.log; }
r a5nf node tools/a5nf.cjs
r g1-desktop node tools/g1.cjs desktop
r g1-phone node tools/g1.cjs phone
r a4-new node tools/a4run.cjs "" _new
r a4-old env ENGINE="$(pwd)/../run3/source-snapshot/envworld.911f7ebe.js" node tools/a4run.cjs "" _old
echo CHAINC-DONE >> logs/chainC.log
