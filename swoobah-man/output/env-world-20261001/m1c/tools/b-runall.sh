#!/bin/bash
# M1b regression run on the FINAL engine (port 5479 only; every tool starts and kills its own server child). Log: ../b-runall.log (md5 at start and end).
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
cd "$(dirname "$0")"
WT=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
LOG=../b-runall.log
echo "start $(date +%T) $(md5sum $WT/js/envworld.js $WT/assets/env-world/zones.json $WT/assets/env-world/zone1/manifest.json | tr '\n' ' ')" > $LOG
step() { local name=$1; shift; echo "--- $name $(date +%T)" >> $LOG; "$@" > ../b-run.$name.log 2>&1; echo "exit $? $(date +%T)" >> $LOG; tail -c 400 ../b-run.$name.log >> $LOG; echo >> $LOG; }
for t in "$@"; do
  case $t in
    frames-desktop) step frames-desktop node v1-frames.cjs desktop ;;
    frames-phone) step frames-phone node v1-frames.cjs phone ;;
    checks) step checks node run-checks.cjs; step judge node judgechecks.cjs ../checks-raw.json ../checks-judged.json ;;
    default) step default node v-default.cjs ;;
    play) step play node v-play.cjs ;;
    f1) step f1 node v-lantern-f1.cjs ;;
    f23) step f23 node v-lantern-f23.cjs ;;
    f4) step f4 node v-f4.cjs ;;
    f5) step f5 node v-f5.cjs gpu ;;
    mem) step mem node v-mem.cjs ;;
  esac
done
echo "end $(date +%T) $(md5sum $WT/js/envworld.js | cut -d' ' -f1)" >> $LOG
