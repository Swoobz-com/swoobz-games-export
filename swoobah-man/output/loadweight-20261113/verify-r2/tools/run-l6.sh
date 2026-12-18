#!/bin/bash
# line 6: the gate set against the SHIPPED build (default ship), from my scratch root vf/ship. Sequential, nothing else running.
# usage: bash run-l6.sh <label> <part: xp|hv|ws|lb|gt|all> <repeat>
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
W="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
V="$M/output/loadweight-20261113/verify-r2"
L="$V/gates"; mkdir -p "$L"
LBL=$1; PART=$2; REP=${3:-1}
ROOT=${ROOT:-"$SP/vf/ship"}
XMD5=$(md5sum "$W/js/xlplay.js" | cut -d' ' -f1)
cd "$ROOT"
vl() { rm -f "$1.req"; }
run() { local name=$1 port=$2; shift 2; local rl="$L/$LBL-$name.req"; : > "$rl"
  VLOG_FILE="$rl" NODE_OPTIONS="--require=$V/tools/vlog.cjs" "$@" > "$L/$LBL-$name.log" 2>&1; echo "exit=$?" >> "$L/$LBL-$name.log"
  if [ -n "$port" ]; then curl -s "http://localhost:$port/__log" > "$L/$LBL-$name.srvlog.json"; curl -s "http://localhost:$port/__reset" > /dev/null; fi
  echo "$name $(tail -2 "$L/$LBL-$name.log" | tr '\n' ' ')"; }
case "$PART" in
 xp|all) for i in $(seq 1 $REP); do run xp-core-$i "" env XLPLAY_QA_OUT="$L/xp-$LBL-$i/" XLPLAY_EXPECT_MD5=$XMD5 node "$M/_qa-xl-play.mjs" --core; done;;
esac
case "$PART" in
 hv|all) run hv-def "" node "$M/_qa-hit-visible.mjs"; run hv-env "" node "$M/_qa-hit-visible.mjs" --env=new;;
esac
case "$PART" in
 ws|all) run ws-def 5873 env CAM_PORT=5873 node "$M/_qa-warden-shadow.mjs"; run ws-env 5873 env CAM_PORT=5873 node "$M/_qa-warden-shadow.mjs" --env=new;;
esac
case "$PART" in
 lb|all) for i in $(seq 1 $REP); do run lb-$i 5873 env CAM_PORT=5873 node "$M/_qa-lavabounce.mjs"; done;;
esac
case "$PART" in
 gt|all) run gt "" node "$M/_qa-ghost-trace.mjs" --build="$W";;
esac
echo GATEDONE
