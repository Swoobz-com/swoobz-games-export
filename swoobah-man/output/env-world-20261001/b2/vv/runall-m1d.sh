#!/bin/bash
# M1d full proof on the FINAL engine (md5 in M1D_MD5). Port 5481 only; every step starts and kills its own server child; a step waits for the port to be free first.
# Log: runall-m1d.log (md5 of the six guarded files at start and at end).  bash runall-m1d.sh <steps...>
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
M="$(cd "$(dirname "$0")" && pwd)"; T="$M/vv/tools"; V7C="$M/../m1c/verify-verotty"
WT=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
export M1D_MD5=$(md5sum $WT/js/envworld.js | cut -c1-32); export VVMD5=$M1D_MD5
LOG=$M/runall-m1d.log
md5s() { md5sum $WT/js/envworld.js $WT/assets/env-world/zones.json $WT/assets/env-world/zone1/manifest.json $WT/boardxl.html $WT/js/boardxl.js $WT/js/xlplay.js | awk '{print substr($1,1,8)}' | tr '\n' ' '; }
echo "start $(date +%T) $(md5s)" >> $LOG
free() { for i in $(seq 1 30); do netstat -ano | grep -q ":5484 .*LISTEN" || return 0; sleep 2; done; echo "PORT 5481 BUSY - abort" >> $LOG; exit 1; }
step() { local name=$1; shift; free; echo "--- $name $(date +%T)" >> $LOG; "$@" > $M/run.$name.log 2>&1; echo "exit $? $(date +%T)" >> $LOG; tail -c 400 $M/run.$name.log >> $LOG; echo >> $LOG; }
for t in "$@"; do
  case $t in
    check) step check node --check $WT/js/envworld.js ;;
    faultvm) (cd $T && step faultvm node m1d-fault-vm.cjs) ;;
    faultvm-ctl) (cd $T && VVCTL=1 step faultvm-ctl node m1d-fault-vm.cjs) ;;
    page) (cd $T && step page node m1d-page.cjs) ;;
    caps) (cd $T && rm -f ../vv-faults.m1d_0.jsonl && VVCASES=./vv-cases-m1d.cjs VVTAG=m1d_ step caps node vv-faults.cjs) ;;
    capsvm) (cd $T && step capsvm node m1d-caps-vm.cjs) ;;
    m) (cd $T && rm -f ../vv-faults.m_0.jsonl && VVCASES=./vv-cases2.cjs VVTAG=m_ step m node vv-faults.cjs) ;;
    c3) (cd $T && rm -f ../vv-faults.c3_0.jsonl && VVCASES=./vv-cases3.cjs VVTAG=c3_ step c3 node vv-faults.cjs) ;;
    c4) (cd $T && rm -f ../vv-faults.c4_0.jsonl && VVCASES=./vv-cases4.cjs VVTAG=c4_ step c4 node vv-faults.cjs) ;;
    cmp) (cd $T && for k in m_0 c3_0 c4_0; do echo "== $k" >> $M/run.cmp.log; node vv-cmp.cjs $V7C/vv-faults.$k.jsonl ../vv-faults.$k.jsonl >> $M/run.cmp.log 2>&1; node vv-sum.cjs ../vv-faults.$k.jsonl fail >> $M/run.cmp.log 2>&1; done; echo "cmp done $(date +%T)" >> $LOG) ;;
    fuzz) (cd $T && VVTAG=v7d step fuzz node vv-fuzz2.cjs) ;;
    frames) (cd $T/mk && step frames node v1-frames.cjs desktop phone) ;;
    default) (cd $T/mk && step default node v-default.cjs) ;;
    play) (cd $T/mk && step play node v-play.cjs) ;;
    checks) (cd $T/mk && step checks node run-checks.cjs && node judgechecks.cjs $M/vv/checks-raw.json $M/vv/checks-judged.json > $M/run.judge.log 2>&1; echo "judge exit $?" >> $LOG) ;;
  esac
done
echo "end $(date +%T) $(md5s)" >> $LOG
echo "RUNALL-DONE $*" >> $LOG
