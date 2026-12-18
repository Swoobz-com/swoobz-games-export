set -e
export VGAME="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
export VMD5=8c0aa2ec28649bb578b6d5ac07cf8677
export VPORT=5561
export VOUT=out
export VSECS=50
export VSETTLE_MS=10000
for P in 1 2 3 4 5; do
  if [ $((P % 2)) -eq 1 ]; then ORDER="main nocache"; else ORDER="nocache main"; fi
  for ARM in $ORDER; do
    if [ "$ARM" = "main" ]; then C=""; else C="nocache"; fi
    echo "=== pair $P arm $ARM ==="
    VTAG=vp$P-$ARM VCONTROL=$C node a2-vero.mjs > out/log-vp$P-$ARM.txt 2>&1 || echo "ARM FAILED $P $ARM"
    sleep 3
  done
done
echo "=== extra split budget 12 ==="
VTAG=split-b12 VCONTROL=split VBUDGET=12 node a2split-vero.mjs > out/log-split-b12.txt 2>&1 || echo SPLIT12 FAILED
echo ALLDONE
