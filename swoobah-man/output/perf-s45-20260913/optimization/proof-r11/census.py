"""R11 — the 17-rep census: per key, how many DISTINCT (px, max, bbox) triples across the reps,
and the s38 cam0 byte pin. Reads proof-r11/vis111-r*/live.json only."""
import json, glob, os, collections, sys

here = os.path.dirname(os.path.abspath(__file__))
reps = sorted(glob.glob(os.path.join(here, 'vis111-r*', 'live.json')),
              key=lambda p: int(os.path.basename(os.path.dirname(p)).split('-r')[1]))
print('reps:', len(reps))
keys = collections.defaultdict(list)
pins = []
errs = 0
for p in reps:
    d = json.load(open(p))
    for k, v in d['frames'].items():
        keys[k].append((v.get('differing'), v.get('maxAny'), tuple(v.get('box') or [])))
    pins.append(d.get('pin'))
    for cast, e in (d.get('pageerrors') or {}).items():
        errs += (len(e) if isinstance(e, list) else 0)

rows = []
for k in sorted(keys):
    vals = keys[k]
    distinct = sorted(set(vals))
    rows.append((k, len(vals), len(distinct), distinct[0]))
print('%-22s %4s %9s  %s' % ('key', 'reps', 'distinct', 'px / max / bbox'))
bad = 0
for k, n, nd, first in rows:
    px, mx, bb = first
    flag = '' if nd == 1 else '  <-- %d DISTINCT' % nd
    if nd != 1:
        bad += 1
    print('%-22s %4d %9d  %5s / %4s / %s%s' % (k, n, nd, px, mx, ','.join(str(x) for x in bb), flag))
print()
print('keys with more than one distinct value:', bad)
s41 = [r for r in rows if r[0].startswith('s41')]
s38 = [r for r in rows if r[0].startswith('s38')]
print('s38 keys all zero px:', all(r[3][0] == 0 for r in s38), '(%d keys)' % len(s38))
print('s41 keys nonzero:', sum(1 for r in s41 if r[3][0]), 'of', len(s41))
pinvals = set()
for p in pins:
    for k, v in (p or {}).items():
        if isinstance(v, dict):
            for kk, vv in v.items():
                pinvals.add((k, kk, json.dumps(vv) if not isinstance(vv, str) else vv))
        else:
            pinvals.add((k, '', str(v)))
print('pin entries (distinct):')
for x in sorted(pinvals):
    print('  ', x)
print('page errors across all reps:', errs)
