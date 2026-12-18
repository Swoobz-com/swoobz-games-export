#!/bin/bash
# B2 run 2 chain F: EVERY gate rerun on the FINAL md5s (after apply_run2.py). Shared 5485 server (pid in logs/server.pid). Logs to logs/F.<step>.log; md5s at start and end.
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"; export ENVPORT=5485
R="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/b2/run2"; T=$R/tools; WT=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
export VVMD5=$(md5sum $WT/js/envworld.js | awk '{print $1}'); M8=${VVMD5:0:8}
LOG=$R/logs/chainF.log; md5s() { md5sum $WT/js/envworld.js $WT/assets/env-world/zones.json $WT/assets/env-world/zone2/manifest.json $WT/assets/env-world/zone1/manifest.json $WT/boardxl.html $WT/js/boardxl.js $WT/js/xlplay.js | awk '{print substr($1,1,8)}' | tr '\n' ' '; }
echo "start $(date +%T) $(md5s)" >> $LOG
step() { local n=$1; shift; echo "--- $n $(date +%T)" >> $LOG; "$@" > $R/logs/F.$n.log 2>&1; echo "exit $? $(date +%T)" >> $LOG; }
LS=$R/loadstart
for s in "$@"; do case $s in
  default) (cd $T/mk && step default node g2-default.cjs) ;;
  frames) (cd $T/mk && step frames node g1-frames.cjs desktop phone) ;;
  repeat) (cd $T/mk && VP=desktop K=3 step repeatd node g1-repeat.cjs 2872,4200,24382,7000,12000; VP=phone K=3 step repeatp node g1-repeat.cjs;
           CPU=1 OUTTAG=-cpu VP=desktop K=3 step repeatdc node g1-repeat.cjs 2872,4200,24382,7000,12000; CPU=1 OUTTAG=-cpu VP=phone K=3 step repeatpc node g1-repeat.cjs) ;;
  checks) (cd $T/mk && CHECKS_OUT=checks-raw-z2off.json Z2OFF=1 step checksz2off node run-checks.cjs; node judgechecks.cjs $R/checks-raw-z2off.json $R/checks-judged-z2off.json > $R/logs/F.judgez2off.log 2>&1;
           step checks node run-checks.cjs; node judgechecks.cjs $R/checks-raw.json $R/checks-judged.json > $R/logs/F.judge.log 2>&1) ;;
  play) (cd $T/mk && step play node v-play.cjs) ;;
  loadstart) (cd $T/t13 && step ls node loadstart.cjs $LS/ls && step lsrm node loadstart.cjs $LS/lsrm --rm && step lsz2off node loadstart.cjs $LS/lsz2off --z2off &&
              VPS=phone step lscamz2 node loadstart.cjs $LS/lscamz2 --camz2 && VPS=phone step lscamz2off node loadstart.cjs $LS/lscamz2off --camz2 --z2off && VPS=phone step lscamz2rm node loadstart.cjs $LS/lscamz2rm --camz2 --rm;
              cd $T && python firstframe2.py $LS/ls $LS/ls.json $LS/lsz2off $LS/lsz2off.json $R/firstframe-desk-phone.json > $R/logs/F.ff2.log 2>&1; python firstframe2.py $LS/lscamz2 $LS/lscamz2.json $LS/lscamz2off $LS/lscamz2off.json $R/firstframe-phone-camz2.json phone > $R/logs/F.ff2cam.log 2>&1) ;;
  toggle) (cd $T/t13 && step toggle node togglecheck.cjs $R/togglecheck.json) ;;
  ampstep) (cd $T/t13 && step ampstep node ampstep.cjs) ;;
  lane2) (cd $T/t13 && step lane2d node lane2.cjs --out $R/lane2/lane2-compositor-desktop; step lane2p node lane2.cjs --phone --out $R/lane2/lane2-compositor-phone; step lane2z2d node lane2z2.cjs --out $R/lane2/lane2z2-desktop; PLACE=13,2 step lane2z2p13 node lane2z2.cjs --phone --out $R/lane2/lane2z2-phone-13-2; PLACE=24,2 step lane2z2p24 node lane2z2.cjs --phone --out $R/lane2/lane2z2-phone-24-2; PLACE=41,1 step lane2z2p41 node lane2z2.cjs --phone --out $R/lane2/lane2z2-phone-41-1) ;;
  lant) (cd $T/mk && step lf1 node v-lantern-f1.cjs desktop phone; step lf23 node v-lantern-f23.cjs desktop phone) ;;
  z2faults) (cd $T/mk && step z2faults node g3-z2faults.cjs) ;;
  mx) (cd $T && rm -f $R/vv-faults.old_m_0.jsonl $R/vv-faults.new_m_0.jsonl $R/vv-faults.old_c3_0.jsonl $R/vv-faults.new_c3_0.jsonl;
       VVENGINE=$R/../source-snapshot/envworld.b9c2ecc4.js VVCASES=./vv-cases2.cjs VVTAG=old_m_ step mx_old_m node vv-faults.cjs; VVCASES=./vv-cases2.cjs VVTAG=new_m_ step mx_new_m node vv-faults.cjs;
       VVENGINE=$R/../source-snapshot/envworld.b9c2ecc4.js VVCASES=./vv-cases3.cjs VVTAG=old_c3_ step mx_old_c3 node vv-faults.cjs; VVCASES=./vv-cases3.cjs VVTAG=new_c3_ step mx_new_c3 node vv-faults.cjs) ;;
  st1) (cd $T/mk && ALPHAS=0.06,0.08,0.1 OUTTAG=-final step st1 node g4-st1.cjs) ;;
  own) (cd $T/mk && step own node g4-own.cjs; cd $R && python tools/own.py g4-own.json g4-own-judged.json > $R/logs/F.ownjudge.log 2>&1) ;;
  s47) (cd $T/mk && step s47 node g4-s47.cjs) ;;
  pixel) (cd $T/mk && step pixel node g5-pixel.cjs; CPU=1 OUTTAG=-cpu step pixelcpu node g5-pixel.cjs) ;;
  n1late) (cd $T && step n1late node g5-n1late.cjs) ;;
  g6) (cd $T/mk && step g6a node g6-measure.cjs lantern mem; CPU=1 OUTTAG=-cpu step reachcpu node g6-measure.cjs reach; REACH_MIN=2 OUTTAG=-gpu2 step reachgpu node g6-measure.cjs reach) ;;
  throttle) (cd $T/mk && K=1 OUTTAG=-final step throttle node g6-measure.cjs throttle) ;;
  vm) (cd $T && VVTAG=$M8 step fuzz1 node vv-fuzz2.cjs && node fuzzcmp.cjs $R/vv-fuzz2.b9c2ecc4.json $R/vv-fuzz2.$M8.json $R/fuzzcmp-zone1.json > $R/logs/F.fuzzcmp1.log 2>&1;
       VVTAG=$M8 step fuzz2 node vv-fuzz2z2.cjs; step planner node vv-planner-cost.cjs; cd $T/b2 && step hang node hang-vm.cjs) ;;
  hang) (cd $T/b2 && step hang node hang-vm.cjs) ;;
  lane2z2p) (cd $T/t13 && PLACE=13,2 step lane2z2p13 node lane2z2.cjs --phone --out $R/lane2/lane2z2-phone-13-2; PLACE=24,2 step lane2z2p24 node lane2z2.cjs --phone --out $R/lane2/lane2z2-phone-24-2; PLACE=41,1 step lane2z2p41 node lane2z2.cjs --phone --out $R/lane2/lane2z2-phone-41-1) ;;
  checksrep) (cd $T/mk && for k in 1 2; do CHECKS_OUT=checks-raw-z2off-r$k.json Z2OFF=1 step checksz2off_r$k node run-checks.cjs; node judgechecks.cjs $R/checks-raw-z2off-r$k.json $R/checks-judged-z2off-r$k.json > $R/logs/F.judgez2off-r$k.log 2>&1; done) ;;
  tradeoff) (cd $T/mk && ENGINE=$R/patch/envworld.z1breath.js CPU=1 OUTTAG=-z1breath-cpu VP=desktop K=2 step tradeoff node g1-repeat.cjs 2872,4200,24382,7000,12000) ;;
esac; done
echo "end $(date +%T) $(md5s)" >> $LOG; echo "CHAIN-F-DONE $*" >> $LOG
