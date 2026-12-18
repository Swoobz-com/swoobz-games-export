#!/bin/bash
# verify-r2 chain J (mine): after g1-phone's server is gone: latejoin3, g1 desktop RERUN (run 1 showed N_vs_A nonzero at pins >= 21982: inconclusive under memory pressure), latejoin2b, hostile-ctl, a4 samples, h6b last
cd "$(dirname "$0")/.."
while curl -s -o /dev/null --max-time 2 http://127.0.0.1:5491/boardxl.html; do sleep 3; done
r() { n="$1"; shift; echo "=== $n start $(date +%H:%M:%S)" >> logs/chainJ.log; "$@" > "logs/$n.log" 2>&1; echo "=== $n exit $? $(date +%H:%M:%S)" >> logs/chainJ.log; }
r latejoin3 node tools/latejoin3.cjs
r g1-desktop-rerun node tools/g1.cjs desktop
r latejoin2b env OUTNAME=latejoin2b.json node tools/latejoin2.cjs
r hostile-ctl env ENGINE="$(pwd)/../run3/source-snapshot/envworld.911f7ebe.js" SUF=-ctl-911f7ebe node tools/hostile.cjs "^(idx-v0[1-6]|idx-v08|lay-v01|lay-v05|lay-v08|mask-v01|flowex-v05)$"
r a4-new node tools/a4run.cjs "^(ctl|idx-(invalid|dup|13|12|proto|trav|abs)|man-(array|no-box|pool-owned|poly-33|ringbox-big|layers-121|events-13|trav)|asset-404-)" _new
r a4-old env ENGINE="$(pwd)/../run3/source-snapshot/envworld.911f7ebe.js" node tools/a4run.cjs "^(ctl|idx-(invalid|dup|13|12|proto|trav|abs)|man-(array|no-box|pool-owned|poly-33|ringbox-big|layers-121|events-13|trav)|asset-404-)" _old
r stall4-h6b node tools/stall4.cjs h6b
echo CHAINJ-DONE >> logs/chainJ.log
