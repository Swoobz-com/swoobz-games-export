#!/bin/bash
# c3.sh <tagpfx> <after|before-build> <label>  : full per-frame trace with punch on (B.__punchAlways), cash flag, rsz, 6 seeds.
# build 'after' = port 5494, 'before' = port 5496 (BASE, or the pre-4e control when srv.sh before is running)
cd "$(dirname "$0")"
export VDATA="C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c3"
export VTAIL=60 VLOOP=1
L="../logs/c3"; mkdir -p "$VDATA" "$L"
S=${C3SEEDS:-5,7,17,29,31,37}
for vp in desktop phone; do
  for pg in def env; do
    node vrun.mjs synth $2 $vp 16.667 $pg $S $1-$vp-$pg punch cash rsz > $L/$1-$vp-$pg.log 2>&1
    tail -n 1 $L/$1-$vp-$pg.log | cut -c1-200
  done
done
echo C3-DONE-$1
