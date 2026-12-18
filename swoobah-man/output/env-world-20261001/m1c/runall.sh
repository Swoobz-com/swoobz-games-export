#!/bin/bash
# M1c full proof on the FINAL engine. Port 5479 only; every tool starts and kills its own server child. Log: runall.log (md5 at start and end).
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
export M1C_MD5=2779e7d626fb8c09b074161b9c5362b2
M="$(cd "$(dirname "$0")" && pwd)"
WT=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
LOG=$M/runall.log
echo "start $(date +%T) $(md5sum $WT/js/envworld.js $WT/assets/env-world/zones.json $WT/assets/env-world/zone1/manifest.json $WT/boardxl.html $WT/js/boardxl.js $WT/js/xlplay.js | awk '{print substr($1,1,8)}' | tr '\n' ' ')" > $LOG
step() { local name=$1; shift; echo "--- $name $(date +%T)" >> $LOG; "$@" > $M/run.$name.log 2>&1; echo "exit $? $(date +%T)" >> $LOG; tail -c 300 $M/run.$name.log >> $LOG; echo >> $LOG; }
for t in "$@"; do
  case $t in
    fuzz) (cd $M/vv/tools && step fuzz node vv-fuzz.cjs) ;;
    f-a) (cd $M/vv/tools && step f-a node vv-faults.cjs 0 72) ;;
    f-b) (cd $M/vv/tools && step f-b node vv-faults.cjs 72 143) ;;
    f-c3) (cd $M/vv/tools && VVCASES=./vv-cases3.cjs VVTAG=c3_ step f-c3 node vv-faults.cjs 0 26) ;;
    f-c4) (cd $M/vv/tools && VVCASES=./vv-cases4.cjs VVTAG=c4_ step f-c4 node vv-faults.cjs 0 99) ;;
    extra4) (cd $M/vv/tools && step extra4 node m1c-extra.cjs) ;;
    vvreg) (cd $M/vv/tools && step vvreg bash vv-regress.sh lane f3 frames checks default play f4 f5 f1 f23 mem extra) ;;
    b-faults-a) (cd $M/tools && step b-faults-a node b-faults.cjs a) ;;
    b-faults-b) (cd $M/tools && step b-faults-b node b-faults.cjs b) ;;
    b-planner) (cd $M/tools && step b-planner node b-planner.cjs) ;;
    b-lane) (cd $M/tools && step b-lane node b-lanealpha.cjs) ;;
    b-regress) (cd $M/tools && step b-regress bash b-runall.sh frames-desktop frames-phone checks default play f1 f23 f4 f5 mem) ;;
  esac
done
echo "end $(date +%T) $(md5sum $WT/js/envworld.js | awk '{print substr($1,1,8)}')" >> $LOG
