set -u
G="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
P="$G/output/perf-s45-20260913/round16/verify/primary"
O="$P/out"
R16=226717e8b87c4f97f30cdfd3f306e36b
cd "$G"
say(){ echo "### $(date -u +%H:%M:%S) $*"; }
say "dispagree nomask rerun (port 5476)"
VGAME="$G" VMD5=$R16 node "$P/vero-dispagree.mjs" --port 5476 --control=nomask --casts s41 --out "$O/dispagree-nomask" > "$O/dispagree-nomask.log" 2>&1
echo "nomask exit=$?"
say "start own static server on 5477 for the S44 probe"
node "$G/serve.mjs" 5477 > "$O/s44-server.log" 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 3
curl -s -o "$O/served-5477-xlplay.js" "http://127.0.0.1:5477/js/xlplay.js" && md5sum "$O/served-5477-xlplay.js"
say "s44 main"
PORT_XL=5477 VOUT="$O/s44-main/" node "$P/vero-s44.mjs" > "$O/s44-main.log" 2>&1; echo "s44 main exit=$?"
say "s44 lsb2 control"
PORT_XL=5477 VOUT="$O/s44-lsb2/" node "$P/vero-s44.mjs" --control=lsb2 > "$O/s44-lsb2.log" 2>&1; echo "s44 lsb2 exit=$?"
kill $SRV 2>/dev/null; sleep 1
say "GATES4 DONE"
