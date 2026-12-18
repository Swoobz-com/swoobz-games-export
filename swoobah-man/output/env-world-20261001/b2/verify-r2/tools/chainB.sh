#!/bin/bash
cd "$(dirname "$0")/.."
r() { n="$1"; shift; echo "=== $n start $(date +%H:%M:%S)" >> logs/chainB.log; "$@" > "logs/$n.log" 2>&1; echo "=== $n exit $? $(date +%H:%M:%S)" >> logs/chainB.log; }
r throttle env K=1 node tools/throttle.cjs
r hostile node tools/hostile.cjs
r wdpatched node tools/wdpatched.cjs
r latejoin node tools/latejoin.cjs
r latejoin-old node tools/latejoin.cjs old
r census-desktop node tools/census.cjs desktop
r census-phone node tools/census.cjs phone
r census-phone-old node tools/census.cjs phone old
r a1 node tools/a1.cjs
r a6 node tools/a6.cjs
r reinit node tools/reinit.cjs
echo CHAINB-DONE >> logs/chainB.log
