import json, os
# E4: (a) fake/real lantern alphas per paint, new vs old, default page: identical strings on every paint;
#     (b) default-page paints of the new round (commit count above the first paint's) with any lantern factor < 1.
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
new = json.load(open(os.path.join(D, 'e14_new.json'))); old = json.load(open(os.path.join(D, 'e14_old.json')))
for k in sorted(new):
    if not k.startswith('e4'): continue
    a, b = new[k]['paints'], old[k]['paints']
    diff = sum(1 for i in range(min(len(a), len(b))) if a[i]['la'] != b[i]['la'])
    st = [p['st'] for p in a]
    dimmed = [i for i, p in enumerate(a) if p['fmin'] is not None and p['fmin'] < 1]
    print('E4a', k, 'paints new/old', len(a), len(b), 'paints with a different lantern alpha string', diff,
          '| stages seen', sorted(set(st)), '| dimmed paints', len(dimmed), 'first', dimmed[:1], 'min factor', min(p['fmin'] for p in a if p['fmin'] is not None))
for tag, R in (('new', new), ('old', old)):
    for k in sorted(R):
        if not k.startswith('e1-def'): continue
        P = R[k]['paints']; c0 = P[0]['cm']
        after = [p for p in P if p['cm'] > c0]
        dim = [p for p in after if p['fmin'] is not None and p['fmin'] < 1]
        print('E4b', tag, k, 'new-round paints', len(after), 'with a dimmed lantern', len(dim), [round(p['fmin'], 4) for p in dim][:4])
