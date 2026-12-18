#!/bin/sh
# run V, V_body, V_still over the given cases, one process per (variant, case), then score.  (run from swoob-keno/)
#   sh art/s10-muzzle/run_variant.sh <V> <case> [<case> ...]
V=$1; shift
for c in "$@"; do
  for v in "$V" "${V}_body" "${V}_still"; do
    node art/s10-muzzle/measure_muzzle.mjs "$v" "$c" 2>&1 | grep -E "^$v |Error" | head -3
  done
done
python art/s10-muzzle/score_muzzle.py "$V" "$@"
