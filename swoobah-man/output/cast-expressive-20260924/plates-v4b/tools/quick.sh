#!/bin/sh
# plates-v4b quick loop: <scratch> <variant dir> <tag> -> protected-set identity + cut runs on the poses that had non-stub runs in the old export
SC=$1; V=$2; T=$3; H=$(dirname "$0")
python "$H/jobs4b.py" "$SC" "$V" "$T" >/dev/null
python - "$SC" "$T" <<'PY'
import json, sys
S, T = sys.argv[1], sys.argv[2]
L = json.load(open(f'{S}/old_locate.json')); j = json.load(open(f'{S}/jobs/{T}-ex.json'))
want = {e['pose'] for e in L['cuts'] if not any('stub' in k for k in e['texels'])} | {e['pose'] for e in L['islands64']}
rest = set(j['rest'].values()); j['poses'] = [p for p in j['poses'] if p['pid'] in want or p['pid'] in rest]; j['out'] = f'{S}/r/{T}-q'
json.dump(j, open(f'{S}/jobs/{T}-q.json', 'w'))
PY
rm -rf "$SC/r/$T-q" "$SC/r/$T-idle"; node "$H/rv.mjs" "$SC/jobs/$T-q.json" >/dev/null; node "$H/rv.mjs" "$SC/jobs/$T-idle.json" >/dev/null
python "$H/thief_metrics.py" "$SC/r/$T-q" "$SC/$T-q.json" "$SC/src/$T/thief-proof.json" >/dev/null
python - "$SC/$T-q.json" <<'PY'
import json, sys
m = json.load(open(sys.argv[1])); runs = [(k, c) for k, r in m.items() for c in r['cut_runs'] if 'stub' not in c[2]]
print('non-stub cut runs', len(runs), runs[:6], '| a64 island poses', sum(1 for r in m.values() if r['islands_a64']))
PY
python "$H/restdiff.py" "$SC/r/old-idle" "$SC/r/$T-idle" | python "$SC/idlesum.py"
