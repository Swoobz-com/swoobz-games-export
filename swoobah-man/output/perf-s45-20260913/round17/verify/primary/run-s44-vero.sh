G17="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
GHD="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/vero-head-r17"
V="$G17/output/perf-s45-20260913/round17/verify/primary"
cd "$G17" && node serve.mjs 5577 > "$V/out/serve-r17.log" 2>&1 &
S1=$!
sleep 4
cd "$V" && VMD5=8c0aa2ec28649bb578b6d5ac07cf8677 PORT_XL=5577 VOUT="$V/out/s44-r17/" node probe-s44-vero.mjs > out/s44-r17.log 2>&1; echo "s44 r17 exit=$?"
kill $S1 2>/dev/null; sleep 2
cd "$GHD" && node serve.mjs 5579 > "$V/out/serve-head.log" 2>&1 &
S2=$!
sleep 4
cd "$V" && VMD5=18650781923c1e7ad875167239c99625 PORT_XL=5579 VOUT="$V/out/s44-head/" node probe-s44-vero.mjs > out/s44-head.log 2>&1; echo "s44 head exit=$?"
kill $S2 2>/dev/null
echo S44DONE
