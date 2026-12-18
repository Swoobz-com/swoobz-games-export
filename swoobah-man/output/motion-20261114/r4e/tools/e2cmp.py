import json, os, sys
# E2: python e2cmp.py <tagA> <tagB>  (vdata/<tag>-<vp>-<pg>.ndjson). Split into seeds (frame index i restarts at 0),
# compare frame by frame inside each seed while the logic hash is equal (an async cash-out settle can land a few
# frames apart between two page loads, BASE vs BASE too; frames after that point are counted as not compared).
# Where A's punch is 1 the drawn view (x, y, scale, w, h, full precision) must equal B's exactly; where it is not 1,
# A's scale must be B's scale x punch.
V = 'C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/r4e/vdata'
A, Bt = sys.argv[1], sys.argv[2]
def load(t):
    fr = [json.loads(l) for l in open(os.path.join(V, t + '.ndjson')) if l.strip()]
    seeds, cur = [], None
    for f in fr:
        if f['i'] == 0: cur = []; seeds.append(cur)
        cur.append(f)
    return seeds
for vp in ('phone', 'desktop'):
    for pg in ('def', 'env'):
        try:
            sa, sb = load('%s-%s-%s' % (A, vp, pg)), load('%s-%s-%s' % (Bt, vp, pg))
        except FileNotFoundError:
            continue
        tot = cmpd = skipped = p1 = p1bad = pn = pnbad = 0; maxd = 0.0; first = None
        kinds = {'strike': 0, 'cash': 0, 'catch': 0}; post = 0; postbad = 0
        for s in range(min(len(sa), len(sb))):
            a, b = sa[s], sb[s]; prev = None; since = 999
            for i in range(max(len(a), len(b))):
                tot += 1
                if i >= len(a) or i >= len(b) or a[i]['lh'] != b[i]['lh']:
                    skipped += max(len(a), len(b)) - i; tot += max(len(a), len(b)) - i - 1; break
                x, y = a[i], b[i]; cmpd += 1
                if prev is not None:
                    if x['hit'] != prev['hit'] and x['hit'] > -1e8: kinds['strike'] += 1
                    if x['cel'] != prev['cel'] and x['cel'] > -1e8: kinds['cash'] += 1
                    if (x['H'] or {}).get('stage') == 'caught' and (prev['H'] or {}).get('stage') != 'caught': kinds['catch'] += 1
                prev = x
                if x['pu'] == 1:
                    p1 += 1; since += 1
                    if since <= 40: post += 1
                    d = max(abs(x['vx'][k] - y['vx'][k]) for k in range(5))
                    if d != 0:
                        p1bad += 1; maxd = max(maxd, d)
                        if since <= 40: postbad += 1
                        if first is None: first = (s, i, x['vx'][:2], y['vx'][:2])
                else:
                    pn += 1; since = 0
                    if abs(x['vx'][2] - y['vx'][2] * x['pu']) > 1e-12 * y['vx'][2]: pnbad += 1
        print('%s %-7s %s seeds %d frames %d compared %d (not compared after a logic split %d) | punch==1: %d frames, view != B on %d (max %.6g), of which in the 40 frames after a punch: %d frames, %d differ; first %s | punch>1: %d frames, scale != B*punch on %d | kicks %s'
              % (A + '/' + Bt, vp, pg, min(len(sa), len(sb)), tot, cmpd, skipped, p1, p1bad, maxd, post, postbad, first, pn, pnbad, kinds))
