set -u
G="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
H="$TEMP/vero-r16-head"
P="$G/output/perf-s45-20260913/round16/verify/primary"
O="$P/out"
R16=226717e8b87c4f97f30cdfd3f306e36b
HEADM=18650781923c1e7ad875167239c99625
cd "$G"
say(){ echo "### $(date -u +%H:%M:%S) $*"; }

# --- LAYER A controls, interleaved both trees where the law demands it ---
ctl(){ # tag tree phone control harness
  local tag=$1 tree=$2 ph=$3 c=$4 hf=$5 md5=$R16 game="$G"
  if [ "$tree" = head ]; then md5=$HEADM; game="$H"; fi
  say "CTL $tag"
  VGAME="$game" VMD5=$md5 VPORT=5471 VOUT="$O" VTAG="$tag" VPHONE=$ph VCONTROL="$c" \
    VSECS=${VS:-20} VSETTLE_MS=8000 node "$P/$hf" > "$O/$tag.log" 2>&1 || echo "FAILED $tag"
}
# --- WORKING SET for Tim (asked 2026-09-21): measure demand, not the cap ---
VS=50 ctl ws-d-r16  r16  0 '' vero-ws.mjs
VS=50 ctl ws-d-head head 0 '' vero-ws.mjs
VS=50 ctl ws-p-r16  r16  1 '' vero-ws.mjs
VS=50 ctl ws-p-head head 1 '' vero-ws.mjs

ctl cA1-head head 0 cA1 vero-a1.mjs
ctl cA1-r16  r16  0 cA1 vero-a1.mjs
ctl cA3-r16  r16  0 cA3 vero-a3.mjs
ctl cA3-head head 0 cA3 vero-a3.mjs
ctl cA5-head head 0 cA5 vero-a5.mjs
ctl cA5-r16  r16  0 cA5 vero-a5.mjs
ctl cA6-head head 0 cA6 vero-a6.mjs
ctl cA6-r16  r16  0 cA6 vero-a6.mjs
ctl cA4-head head 0 cA4 vero-a4.mjs
ctl cA4-r16  r16  0 cA4 vero-a4.mjs

# --- REGRESSION: agreement gate, own copy, r16 tree ---
cp tools/s45/_probe-dispagree.mjs "$P/vero-dispagree.mjs"
say "dispagree main r16"
VGAME="$G" VMD5=$R16 node "$P/vero-dispagree.mjs" --port 5472 --out "$O/dispagree-main" > "$O/dispagree-main.log" 2>&1 || echo "FAILED dispagree-main"
say "dispagree nomask r16"
VGAME="$G" VMD5=$R16 node "$P/vero-dispagree.mjs" --port 5472 --control nomask --out "$O/dispagree-nomask" > "$O/dispagree-nomask.log" 2>&1 || echo "FAILED dispagree-nomask"
say "dispagree HEAD selector (item 7)"
VGAME="$H" VMD5=$HEADM node "$P/vero-dispagree.mjs" --port 5472 --casts s38 --out "$O/dispagree-head" > "$O/dispagree-head.log" 2>&1 || echo "FAILED dispagree-head"

# --- S44 purity gate ---
cp tools/s41/_probe-s44.mjs "$P/vero-s44.mjs"
say "s44 main"
PORT_XL=5473 VOUT="$O/s44-main/" VMD5=$R16 node "$P/vero-s44.mjs" > "$O/s44-main.log" 2>&1 || echo "FAILED s44-main"
say "s44 lsb2 control"
PORT_XL=5473 VOUT="$O/s44-lsb2/" VMD5=$R16 XLPLAY_S44_CONTROL=lsb2 node "$P/vero-s44.mjs" --control lsb2 > "$O/s44-lsb2.log" 2>&1 || echo "FAILED s44-lsb2"

# --- PLAY GATE ---
cp _qa-xl-play.mjs "$P/vero-qa.mjs"
say "play core r16"
XLPLAY_QA_OUT="$O/play-r16/" XLPLAY_EXPECT_MD5=$R16 node "$P/vero-qa.mjs" > "$O/play-r16.log" 2>&1 || echo "FAILED play-r16"
say "play readiness must-fail"
XLPLAY_QA_OUT="$O/play-ready/" XLPLAY_EXPECT_MD5=$R16 XLPLAY_BREAK_READY=BOARD_XL_READY node "$P/vero-qa.mjs" > "$O/play-ready.log" 2>&1 || echo "readiness control exited nonzero (expected)"
cp _qa-xl-play.mjs "$H/_qa-xl-play.mjs"
for c in norelight camowarden; do
  say "control $c on HEAD"; ( cd "$H" && XLPLAY_QA_OUT="$O/pc-head-$c/" XLPLAY_EXPECT_MD5=$HEADM node "$H/_qa-xl-play.mjs" --control=$c > "$O/pc-head-$c.log" 2>&1 ) || echo "nonzero pc-head-$c"
  say "control $c on r16";  XLPLAY_QA_OUT="$O/pc-r16-$c/" XLPLAY_EXPECT_MD5=$R16 node "$P/vero-qa.mjs" --control=$c > "$O/pc-r16-$c.log" 2>&1 || echo "nonzero pc-r16-$c"
done
say "GATES DONE"
