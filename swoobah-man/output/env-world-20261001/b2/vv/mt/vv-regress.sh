#!/bin/bash
# verotty M1c (copy of M1b) regression driver: every step starts and kills its own server child on 5481 only. Log: ../../vv-regress.log
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
cd "$(dirname "$0")/mk"
WT=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
LOG=../../vv-regress.log
echo "start $(date +%T) $(md5sum $WT/js/envworld.js $WT/assets/env-world/zones.json $WT/assets/env-world/zone1/manifest.json $WT/boardxl.html $WT/js/boardxl.js $WT/js/xlplay.js | awk '{print substr($1,1,8)}' | tr '\n' ' ')" > $LOG
step() { local name=$1; shift; echo "--- $name $(date +%T)" >> $LOG; "$@" > ../../vv-run.$name.log 2>&1; echo "exit $? $(date +%T)" >> $LOG; tail -c 300 ../../vv-run.$name.log >> $LOG; echo >> $LOG; }
for t in "$@"; do
  case $t in
    lane) step lane node ../vv-lane.cjs ;;
    f3) step f3 node ../vv-f3.cjs ;;
    frames) step frames node v1-frames.cjs desktop phone ;;
    checks) step checks node checks.cjs --port 5481 --out ../../checks-raw.json ;;
    default) step default node v-default.cjs ;;
    play) step play node v-play.cjs ;;
    f4) step f4 node v-f4.cjs ;;
    f5) step f5 node v-f5.cjs gpu ;;
    f1) step f1 node v-lantern-f1.cjs desktop phone ;;
    f23) step f23 node v-lantern-f23.cjs desktop phone ;;
    mem) step mem node v-mem.cjs ;;
    extra) step extra node ../vv-extra.cjs ;;
  esac
done
echo "end $(date +%T) $(md5sum $WT/js/envworld.js | awk '{print substr($1,1,8)}')" >> $LOG
