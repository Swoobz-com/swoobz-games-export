import json, os, sys
# c3cmp.py <dir> <tagA> <tagB>  : A = CA (or the pre-4e control), B = BASE. Files <dir>/<tag>-<vp>-<pg>.ndjson
# Per frame (inside a seed, while the logic hashes are equal): A's drawn view (x,y,scale,w,h full precision, f.vx) vs B's.
# punch == 1 (A's P.__imp()[0], f.pu): the view must equal B's exactly. punch > 1: scale must equal B.scale * punch.
# Also reports the peak punch seen after each kind of kick (strike / catch / cash-out) and the max relative scale error.
D, A, Bt = sys.argv[1], sys.argv[2], sys.argv[3]
def load(t):
    fr = [json.loads(l) for l in open(os.path.join(D, t + '.ndjson')) if l.strip()]
    seeds, cur = [], None
    for f in fr:
        if f['i'] == 0: cur = []; seeds.append(cur)
        cur.append(f)
    return seeds
for vp in ('desktop', 'phone'):
    for pg in ('def', 'env'):
        try:
            sa, sb = load('%s-%s-%s' % (A, vp, pg)), load('%s-%s-%s' % (Bt, vp, pg))
        except FileNotFoundError:
            continue
        tot = cmpd = skipped = p1 = p1bad = pn = pnbad = 0; maxd = 0.0; maxrel = 0.0; first = None; firstpn = None
        kinds = {'strike': 0, 'cash': 0, 'catch': 0}; peak = {'strike': 0.0, 'cash': 0.0, 'catch': 0.0}
        for s in range(min(len(sa), len(sb))):
            a, b = sa[s], sb[s]; prev = None; kind = None
            for i in range(max(len(a), len(b))):
                tot += 1
                if i >= len(a) or i >= len(b) or a[i]['lh'] != b[i]['lh']:
                    skipped += max(len(a), len(b)) - i; tot += max(len(a), len(b)) - i - 1; break
                x, y = a[i], b[i]; cmpd += 1
                if prev is not None:
                    if x['hit'] != prev['hit'] and x['hit'] > -1e8: kinds['strike'] += 1; kind = 'strike'
                    if x['cel'] != prev['cel'] and x['cel'] > -1e8: kinds['cash'] += 1; kind = 'cash'
                    if (x['H'] or {}).get('stage') == 'caught' and (prev['H'] or {}).get('stage') != 'caught': kinds['catch'] += 1; kind = 'catch'
                prev = x
                if x['pu'] == 1:
                    p1 += 1
                    d = max(abs(x['vx'][k] - y['vx'][k]) for k in range(5))
                    if d != 0:
                        p1bad += 1; maxd = max(maxd, d)
                        if first is None: first = (s, i, x['vx'][:2], y['vx'][:2])
                else:
                    pn += 1
                    rel = abs(x['vx'][2] - y['vx'][2] * x['pu']) / y['vx'][2]; maxrel = max(maxrel, rel)
                    if kind: peak[kind] = max(peak[kind], x['pu'])
                    if rel > 1e-12:
                        pnbad += 1
                        if firstpn is None: firstpn = (s, i, x['vx'][2], y['vx'][2], x['pu'])
        print('%s %-7s %s seeds %d frames %d compared %d (skipped after a logic split %d) | punch==1: %d frames, view != B on %d (max abs %.6g) first %s | punch>1: %d frames, scale != B*punch on %d (max rel %.3g) first %s | kicks %s | peak punch %s'
              % (A + '/' + Bt, vp, pg, min(len(sa), len(sb)), tot, cmpd, skipped, p1, p1bad, maxd, first, pn, pnbad, maxrel, firstpn, kinds, {k: round(v, 5) for k, v in peak.items()}))
