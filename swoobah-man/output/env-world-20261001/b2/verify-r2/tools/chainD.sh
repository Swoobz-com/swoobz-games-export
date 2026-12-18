#!/bin/bash
# verify-r2 chain D (mine): runs after hostile.cjs wrote SUMMARY. One browser job at a time, each writes its own log; progress lines in logs/chainD.log
cd "$(dirname "$0")/.."
until grep -q SUMMARY logs/hostile.log 2>/dev/null; do sleep 2; done
r() { n="$1"; shift; echo "=== $n start $(date +%H:%M:%S)" >> logs/chainD.log; "$@" > "logs/$n.log" 2>&1; echo "=== $n exit $? $(date +%H:%M:%S)" >> logs/chainD.log; }
r wdpatched node tools/wdpatched.cjs
r latejoin node tools/latejoin.cjs
r latejoin-old node tools/latejoin.cjs old
r latejoin2 node tools/latejoin2.cjs
r reinit node tools/reinit.cjs
r throttle env K=1 node tools/throttle.cjs
r census-desktop node tools/census.cjs desktop
r census-phone node tools/census.cjs phone
r census-phone-old node tools/census.cjs phone old
r a1 node tools/a1.cjs
r a5nf node tools/a5nf.cjs
r g1-desktop node tools/g1.cjs desktop
r g1-phone node tools/g1.cjs phone
r a4-new node tools/a4run.cjs "" _new
r a4-old env ENGINE="$(pwd)/../run3/source-snapshot/envworld.911f7ebe.js" node tools/a4run.cjs "^(ctl|idx-(invalid|dup|13|12|proto)|man-(array|no-box|pool-owned|poly-33|ringbox-big|layers-121|events-13)|asset-404-)" _old
echo CHAIND-DONE >> logs/chainD.log
