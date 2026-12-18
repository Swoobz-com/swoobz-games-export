#!/bin/bash
# B2 run 2 chain A (zone-1 browser gates) on the shared 5485 server (pid in logs/server.pid). Each step logs to logs/A.<step>.log; md5s at start and end.
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"; export ENVPORT=5485
R="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/b2/run2"; T=$R/tools; WT=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
LOG=$R/logs/chainB.log; md5s() { md5sum $WT/js/envworld.js $WT/assets/env-world/zones.json $WT/assets/env-world/zone2/manifest.json $WT/assets/env-world/zone1/manifest.json $WT/boardxl.html $WT/js/boardxl.js $WT/js/xlplay.js | awk '{print substr($1,1,8)}' | tr '\n' ' '; }
echo "start $(date +%T) $(md5s)" >> $LOG
step() { local n=$1; shift; echo "--- $n $(date +%T)" >> $LOG; "$@" > $R/logs/B.$n.log 2>&1; echo "exit $? $(date +%T)" >> $LOG; }
for s in "$@"; do case $s in
  default) (cd $T/mk && step default node g2-default.cjs) ;;
  checks) (cd $T/mk && step checks node run-checks.cjs; node judgechecks.cjs $R/checks-raw.json $R/checks-judged.json > $R/logs/A.judge.log 2>&1) ;;
  play) (cd $T/mk && step play node v-play.cjs) ;;
  checksz2off) (cd $T/mk && CHECKS_OUT=checks-raw-z2off.json Z2OFF=1 step checksz2off node run-checks.cjs; node judgechecks.cjs $R/checks-raw-z2off.json $R/checks-judged-z2off.json > $R/logs/A.judgez2off.log 2>&1) ;;
  checks2) (cd $T/mk && CHECKS_OUT=checks-raw-2.json step checks2 node run-checks.cjs; node judgechecks.cjs $R/checks-raw-2.json $R/checks-judged-2.json > $R/logs/A.judge2.log 2>&1) ;;
  loadstart) (cd $T/t13 && step loadstart node loadstart.cjs $R/loadstart/ls) ;;
  loadstartrm) (cd $T/t13 && step loadstartrm node loadstart.cjs $R/loadstart/lsrm --rm) ;;
  toggle) (cd $T/t13 && step toggle node togglecheck.cjs $R/togglecheck.json) ;;
  ampstep) (cd $T/t13 && step ampstep node ampstep.cjs) ;;
  lane2d) (cd $T/t13 && step lane2d node lane2.cjs --out $R/lane2/lane2-compositor-desktop) ;;
  lane2p) (cd $T/t13 && step lane2p node lane2.cjs --phone --out $R/lane2/lane2-compositor-phone) ;;
  lf1) (cd $T/mk && step lf1 node v-lantern-f1.cjs desktop phone) ;;
  lf23) (cd $T/mk && step lf23 node v-lantern-f23.cjs desktop phone) ;;
  repeatd) (cd $T/mk && VP=desktop K=3 step repeatd node g1-repeat.cjs 2872,4200,24382,7000,12000) ;;
  repeatp) (cd $T/mk && VP=phone K=3 step repeatp node g1-repeat.cjs $REPEAT_PINS) ;;
  z2faults) (cd $T/mk && step z2faults node g3-z2faults.cjs) ;;
  mx_old_m) (cd $T && rm -f $R/vv-faults.old_m_0.jsonl; VVENGINE=$R/../source-snapshot/envworld.b9c2ecc4.js VVCASES=./vv-cases2.cjs VVTAG=old_m_ step mx_old_m node vv-faults.cjs) ;;
  mx_new_m) (cd $T && rm -f $R/vv-faults.new_m_0.jsonl; VVCASES=./vv-cases2.cjs VVTAG=new_m_ step mx_new_m node vv-faults.cjs) ;;
  mx_old_c3) (cd $T && rm -f $R/vv-faults.old_c3_0.jsonl; VVENGINE=$R/../source-snapshot/envworld.b9c2ecc4.js VVCASES=./vv-cases3.cjs VVTAG=old_c3_ step mx_old_c3 node vv-faults.cjs) ;;
  mx_new_c3) (cd $T && rm -f $R/vv-faults.new_c3_0.jsonl; VVCASES=./vv-cases3.cjs VVTAG=new_c3_ step mx_new_c3 node vv-faults.cjs) ;;
esac; done
echo "end $(date +%T) $(md5s)" >> $LOG; echo "CHAIN-B-DONE $*" >> $LOG
