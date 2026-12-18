G17="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
GHD="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/vero-head-r17"
M17=8c0aa2ec28649bb578b6d5ac07cf8677
MHD=18650781923c1e7ad875167239c99625
echo "STEP dispagree r17 run2"
VGAME="$G17" VMD5=$M17 node probe-dispagree-vero.mjs --port 5575 --out out/dispagree-r17b > out/dispagree-r17b.log 2>&1; echo "exit=$?"
echo "STEP s44 r17"
VGAME="$G17" VMD5=$M17 PORT_XL=5577 node probe-s44-vero.mjs --out out/s44-r17 > out/s44-r17.log 2>&1; echo "exit=$?"
echo "STEP s44 head"
VGAME="$GHD" VMD5=$MHD PORT_XL=5579 node probe-s44-vero.mjs --out out/s44-head > out/s44-head.log 2>&1; echo "exit=$?"
echo "STEP playgate r17"
cd "$G17" && XLPLAY_QA_OUT="$G17/output/perf-s45-20260913/round17/verify/primary/out/xlplay-r17/" XLPLAY_EXPECT_MD5=$M17 node _qa-xl-play.mjs > "$G17/output/perf-s45-20260913/round17/verify/primary/out/playgate-r17.log" 2>&1; echo "exit=$?"
echo RESTDONE
