set -u
G="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
P="$G/output/perf-s45-20260913/round16/verify/primary"
O="$P/out"
R16=226717e8b87c4f97f30cdfd3f306e36b
R13=a3ede3a5d6ca78d48c2cb6d6d68e81be
cd "$G"
say(){ echo "### $(date -u +%H:%M:%S) $*"; }
say "slice inject r16"
VGAME="$G" VMD5=$R16 VPORT=5478 VOUT="$O/slice-r16" VTAG=r16 VARM=inject node "$P/vero-slice.mjs" > "$O/slice-r16.log" 2>&1; echo "exit=$?"
say "slice inject r13 backup (must-fail)"
VGAME="$G" VMD5=$R13 VPORT=5478 VOUT="$O/slice-r13" VTAG=r13 VARM=inject VPLAY="$G/optimization/_xlplay-r13-backup.js" node "$P/vero-slice.mjs" > "$O/slice-r13.log" 2>&1; echo "exit=$?"
say "dispagree nomask rerun"
VGAME="$G" VMD5=$R16 node "$P/vero-dispagree.mjs" --port 5476 --control=nomask --casts s41 --out "$O/dispagree-nomask" > "$O/dispagree-nomask.log" 2>&1; echo "nomask exit=$?"
say "own static server 5477 for S44"
node "$G/serve.mjs" 5477 > "$O/s44-server.log" 2>&1 &
SRV=$!
sleep 3
curl -s "http://127.0.0.1:5477/js/xlplay.js" -o "$O/served-5477.js" && md5sum "$O/served-5477.js"
say "s44 main"
PORT_XL=5477 VOUT="$O/s44-main/" node "$P/vero-s44.mjs" > "$O/s44-main.log" 2>&1; echo "s44 main exit=$?"
say "s44 lsb2"
PORT_XL=5477 VOUT="$O/s44-lsb2/" node "$P/vero-s44.mjs" --control=lsb2 > "$O/s44-lsb2.log" 2>&1; echo "s44 lsb2 exit=$?"
kill $SRV 2>/dev/null
say "FINAL DONE"
