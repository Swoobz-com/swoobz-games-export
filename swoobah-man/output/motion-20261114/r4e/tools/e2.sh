#!/bin/bash
# r4e E2 camera trace: bash e2.sh <after|before> <tagprefix> [phone|desktop|both]
# 'after' = 5491, 'before' = 5492 (BASE or old CA, whatever 5492 serves). Punch on (B.__punchAlways), cash flag on
# unless NOCASH=1; seeds from E2SEEDS (default 5,7,17,29,31,37); resize after load with the drift pinned (rsz).
cd "$(dirname "$0")"
export VDATA="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/r4e/vdata"
export VTAIL=60
L="../logs"; mkdir -p "$VDATA" "$L"
S=${E2SEEDS:-5,7,17,29,31,37}
C=cash; if [ -n "$NOCASH" ]; then C=nocash; fi
W=${3:-both}
for vp in phone desktop; do
  if [ "$W" != both ] && [ "$W" != $vp ]; then continue; fi
  for pg in def env; do
    node vrun.mjs synth $1 $vp 16.667 $pg $S $2-$vp-$pg punch $C rsz > $L/e2-$2-$vp-$pg.log 2>&1
    tail -n 1 $L/e2-$2-$vp-$pg.log | cut -c1-300
  done
done
echo E2-DONE
