set -u
G="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
H="$TEMP/vero-r16-head"
P="$G/output/perf-s45-20260913/round16/verify/primary"
O="$P/out"
R16MD5=226717e8b87c4f97f30cdfd3f306e36b
HEADMD5=18650781923c1e7ad875167239c99625
run(){ # tag tree phone control harness
  local tag=$1 tree=$2 phone=$3 ctl=$4 hf=$5
  local md5=$R16MD5; local game="$G"
  if [ "$tree" = head ]; then md5=$HEADMD5; game="$H"; fi
  echo "### $(date -u +%H:%M:%S) $tag tree=$tree phone=$phone ctl=$ctl"
  VGAME="$game" VMD5=$md5 VPORT=5471 VOUT="$O" VTAG="$tag" VPHONE="$phone" VCONTROL="$ctl" \
    VSECS=50 VSETTLE_MS=10000 node "$P/$hf" > "$O/$tag.log" 2>&1 || echo "FAILED $tag"
}
for i in 1 2 3 4 5; do
  if [ $((i%2)) -eq 1 ]; then a=head; b=r16; else a=r16; b=head; fi
  run "d$i-$a" $a 0 "" vero-a1.mjs
  run "d$i-$b" $b 0 "" vero-a1.mjs
  run "d$i-nocache" r16 0 nocache vero-a2.mjs
done
for i in 1 2 3; do
  if [ $((i%2)) -eq 1 ]; then a=head; b=r16; else a=r16; b=head; fi
  run "p$i-$a" $a 1 "" vero-a1.mjs
  run "p$i-$b" $b 1 "" vero-a1.mjs
  run "p$i-nocache" r16 1 nocache vero-a2.mjs
done
echo "### SWEEP DONE $(date -u +%H:%M:%S)"
