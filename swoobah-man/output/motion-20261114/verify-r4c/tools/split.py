import json, sys
# split.py <dir> <tagA> <tagB> <vp> <pg> : per seed, first frame where the logic hash differs, with the phase / frame facts around it
D, A, B, vp, pg = sys.argv[1:6]
def load(t):
    fr = [json.loads(l) for l in open('%s/%s-%s-%s.ndjson' % (D, t, vp, pg)) if l.strip()]
    seeds, cur = [], None
    for f in fr:
        if f['i'] == 0: cur = []; seeds.append(cur)
        cur.append(f)
    return seeds
sa, sb = load(A), load(B)
for s in range(min(len(sa), len(sb))):
    a, b = sa[s], sb[s]; n = min(len(a), len(b)); first = None
    for i in range(n):
        if a[i]['lh'] != b[i]['lh']: first = i; break
    print('seed idx', s, 'frames', len(a), len(b), 'first lh diff', first, end=' ')
    if first is not None:
        i = first
        print('| phase A/B at diff', a[i]['ph'], b[i]['ph'], '| cel A/B', a[i]['cel'], b[i]['cel'], '| phase A at i-1', a[i - 1]['ph'], '| settled frame A/B', next((k for k, f in enumerate(a) if f['ph'] == 'settled'), None), next((k for k, f in enumerate(b) if f['ph'] == 'settled'), None), '| clk A/B', a[i]['clk'], b[i]['clk'])
    else:
        print()
