#!/bin/bash
# autoreg.sh <tier>: wait for the 3 pre-r4 control JSONs of a tier, then run v4reg + v4class + v4cancel on them
cd "$(dirname "$0")"; L=../logs; T=$1
until [ -f $L/u-pre-$T-1.json ] && [ -f $L/u-pre-$T-2.json ] && [ -f $L/u-pre-$T-3.json ]; do sleep 2; done
P=$L/u-pre-$T-1.json,$L/u-pre-$T-2.json,$L/u-pre-$T-3.json; R=$L/u-r4-$T-1.json,$L/u-r4-$T-2.json,$L/u-r4-$T-3.json
{ echo "== v4reg $T"; node v4reg.mjs $P $R --tier=$T --show=400; echo; echo "== v4class pre-r4 $T"; node v4class.mjs ${P//,/ } | tail -30; echo; echo "== v4cancel pre-r4 $T"; node v4cancel.mjs ${P//,/ } | head -12; } > $L/reg-$T.txt 2>&1
echo "AUTOREG-$T-DONE"
