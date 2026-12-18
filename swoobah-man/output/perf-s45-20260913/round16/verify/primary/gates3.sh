set -u
G="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
H="$TEMP/vero-r16-head"
P="$G/output/perf-s45-20260913/round16/verify/primary"
O="$P/out"
R16=226717e8b87c4f97f30cdfd3f306e36b
R13=a3ede3a5d6ca78d48c2cb6d6d68e81be
HEADM=18650781923c1e7ad875167239c99625
cd "$G"
say(){ echo "### $(date -u +%H:%M:%S) $*"; }
say "slice must-fail: r16 product"
VGAME="$G" VMD5=$R16 VPORT=5474 VOUT="$O/slice-r16" VTAG=r16 VARM=inject node "$P/vero-slice.mjs" > "$O/slice-r16.log" 2>&1 || echo FAILED slice-r16
say "slice must-fail: r13 backup"
VGAME="$G" VMD5=$R13 VPORT=5474 VOUT="$O/slice-r13" VTAG=r13 VARM=inject VPLAY="$G/optimization/_xlplay-r13-backup.js" node "$P/vero-slice.mjs" > "$O/slice-r13.log" 2>&1 || echo FAILED slice-r13
for c in doubleeat grabonpass searchseal tintfake; do
  say "control $c HEAD"; ( cd "$H" && XLPLAY_QA_OUT="$O/pc-head-$c/" XLPLAY_EXPECT_MD5=$HEADM node "$H/_qa-xl-play.mjs" --control=$c > "$O/pc-head-$c.log" 2>&1 ) || true
  say "control $c r16";  XLPLAY_QA_OUT="$O/pc-r16-$c/" XLPLAY_EXPECT_MD5=$R16 node "$P/vero-qa.mjs" --control=$c > "$O/pc-r16-$c.log" 2>&1 || true
done
say "play core run 2"; XLPLAY_QA_OUT="$O/play-r16-b/" XLPLAY_EXPECT_MD5=$R16 node "$P/vero-qa.mjs" > "$O/play-r16-b.log" 2>&1 || echo FAILED play2
say "play core run 3"; XLPLAY_QA_OUT="$O/play-r16-c/" XLPLAY_EXPECT_MD5=$R16 node "$P/vero-qa.mjs" > "$O/play-r16-c.log" 2>&1 || echo FAILED play3
say "GATES3 DONE"
