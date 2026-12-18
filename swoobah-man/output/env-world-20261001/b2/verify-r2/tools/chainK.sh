#!/bin/bash
# verify-r2 chain K (mine, final): after latejoin3's server is gone: g1 desktop rerun, g1 phone2 (fixed camera, r1's noise-free variant; phone run 1 had v6-vs-v6 noise up to 3 levels), latejoin2b, hostile-ctl, a4 samples new/old
cd "$(dirname "$0")/.."
sleep 4
while curl -s -o /dev/null --max-time 2 http://127.0.0.1:5491/boardxl.html; do sleep 3; done
r() { n="$1"; shift; echo "=== $n start $(date +%H:%M:%S)" >> logs/chainK.log; "$@" > "logs/$n.log" 2>&1; echo "=== $n exit $? $(date +%H:%M:%S)" >> logs/chainK.log; }
r g1-desktop-rerun node tools/g1.cjs desktop
r g1-phone2 node tools/g1.cjs phone2
r latejoin2b env OUTNAME=latejoin2b.json node tools/latejoin2.cjs
r hostile-ctl env ENGINE="$(pwd)/../run3/source-snapshot/envworld.911f7ebe.js" SUF=-ctl-911f7ebe node tools/hostile.cjs "^(idx-v0[1-6]|idx-v08|lay-v01|lay-v05|lay-v08|mask-v01|flowex-v05)$"
r a4-new node tools/a4run.cjs "^(ctl|idx-(invalid|dup|13|12|proto|trav|abs)|man-(array|no-box|pool-owned|poly-33|ringbox-big|layers-121|events-13|trav)|asset-404-)" _new
r a4-old env ENGINE="$(pwd)/../run3/source-snapshot/envworld.911f7ebe.js" node tools/a4run.cjs "^(ctl|idx-(invalid|dup|13|12|proto|trav|abs)|man-(array|no-box|pool-owned|poly-33|ringbox-big|layers-121|events-13|trav)|asset-404-)" _old
echo CHAINK-DONE >> logs/chainK.log
