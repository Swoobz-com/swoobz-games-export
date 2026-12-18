# r3a: worst frame per tag (run / celebrate / warden / ALL) per build+config over the lite runs
import json, glob, os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
rows = {}
for p in sorted(glob.glob(os.path.join(D, 'hitch_L_*.json'))):
    m = re.match(r'hitch_L_(after|before)_(\w+?)_(\d)\.json', os.path.basename(p))
    if not m: continue
    b, cfg, n = m.groups(); R = json.load(open(p))
    for tag, r in R['rows'].items():
        key = (cfg, tag, b)
        rows.setdefault(key, []).append((r['worst'], r['over50'], r['frames'], r['p99']))
    rows.setdefault((cfg, 'errs', b), []).append((len(R['errs']), 0, 0, 0))
tags = sorted({(c, t) for c, t, _ in rows})
print('%-7s %-14s %-34s %-34s' % ('config', 'tag', 'after worst/over50/frames per run', 'before'))
for c, t in tags:
    f = lambda b: ' '.join('%5.1f/%d/%d' % (w, o, n) for w, o, n, _ in rows.get((c, t, b), []))
    print('%-7s %-14s %-34s %-34s' % (c, t, f('after'), f('before')))
