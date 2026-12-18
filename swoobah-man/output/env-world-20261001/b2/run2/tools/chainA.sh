#!/bin/bash
# B2 run 2 chain A (zone-1 browser gates) on the shared 5485 server (pid in logs/server.pid). Each step logs to logs/A.<step>.log; md5s at start and end.
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"; export ENVPORT=5485
R="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/b2/run2"; T=$R/tools; WT=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
LOG=$R/logs/chainA.log; md5s() { md5sum $WT/js/envworld.js $WT/assets/env-world/zones.json $WT/assets/env-world/zone2/manifest.json $WT/assets/env-world/zone1/manifest.json $WT/boardxl.html $WT/js/boardxl.js $WT/js/xlplay.js | awk '{print substr($1,1,8)}' | tr '\n' ' '; }
echo "start $(date +%T) $(md5s)" >> $LOG
step() { local n=$1; shift; echo "--- $n $(date +%T)" >> $LOG; "$@" > $R/logs/A.$n.log 2>&1; echo "exit $? $(date +%T)" >> $LOG; }
for s in "$@"; do case $s in
  default) (cd $T/mk && step default node g2-default.cjs) ;;
  checks) (cd $T/mk && step checks node run-checks.cjs; node judgechecks.cjs $R/checks-raw.json $R/checks-judged.json > $R/logs/A.judge.log 2>&1) ;;
  play) (cd $T/mk && step play node v-play.cjs) ;;
  loadstart) (cd $T/t13 && step loadstart node loadstart.cjs $R/loadstart/ls) ;;
  loadstartrm) (cd $T/t13 && step loadstartrm node loadstart.cjs $R/loadstart/lsrm --rm) ;;
  toggle) (cd $T/t13 && step toggle node togglecheck.cjs $R/togglecheck.json) ;;
  ampstep) (cd $T/t13 && step ampstep node ampstep.cjs) ;;
  lane2d) (cd $T/t13 && step lane2d node lane2.cjs --out $R/lane2/lane2-compositor-desktop) ;;
  lane2p) (cd $T/t13 && step lane2p node lane2.cjs --phone --out $R/lane2/lane2-compositor-phone) ;;
  lf1) (cd $T/mk && step lf1 node v-lantern-f1.cjs desktop phone) ;;
  lf23) (cd $T/mk && step lf23 node v-lantern-f23.cjs desktop phone) ;;
esac; done
echo "end $(date +%T) $(md5s)" >> $LOG; echo "CHAIN-A-DONE $*" >> $LOG
