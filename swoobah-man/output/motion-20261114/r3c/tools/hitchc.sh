#!/bin/bash
# r3c: lite hitch, serial, new (5477, W) vs r3b build (5476) interleaved, desktop 1x env + default, 3 runs
cd "$(dirname "$0")"; mkdir -p ../data/logs
export LITE=1
for n in 1 2 3; do
  for b in new:5477; do
    B=${b%%:*}; P=${b##*:}
    node hitch3.mjs L_${B}_d1env_$n 1600 900 1 0 1 2 $P 1 > ../data/logs/hitch_${B}_d1env_$n.log 2>&1
    node hitch3.mjs L_${B}_d1def_$n 1600 900 1 0 1 2 $P 0 > ../data/logs/hitch_${B}_d1def_$n.log 2>&1
  done
done
python - <<'EOF'
import json, glob, os, re
for p in sorted(glob.glob('../data/hitch_L_*_d1*.json')):
    R = json.load(open(p)); a = R['rows'].get('ALL', {})
    print(os.path.basename(p), 'worst', a.get('worst'), 'over50', a.get('over50'), 'frames', a.get('frames'), 'tags', {t: r['worst'] for t, r in R['rows'].items() if t != 'ALL'}, 'errs', len(R['errs']))
EOF
echo HITCHC-DONE
