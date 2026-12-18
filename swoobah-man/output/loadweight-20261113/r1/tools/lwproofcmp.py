# lwproofcmp.py - default-untouched proof: request lists + non-JS bytes + pinned-frame pixels, pre (frozen copy) vs post (worktree).
# usage: python lwproofcmp.py <proof dir>
import json, os, sys, itertools
from PIL import Image, ImageChops
d = sys.argv[1]
runs = {k: json.load(open(os.path.join(d, k + '.json')))['cases'] for k in ('pre-1', 'pre-2', 'post-1', 'post-2')}
out = {}
for case in ('desktop-default', 'desktop-env', 'phone-default', 'phone-env'):
    r = {}
    seq = {k: sorted(x[0] for x in v[case]['rows']) for k, v in runs.items()}
    r['paths_equal_all4'] = len({tuple(s) for s in seq.values()}) == 1
    nonjs = {k: sorted((x[0], x[1]) for x in v[case]['rows'] if not x[0].endswith('.js')) for k, v in runs.items()}
    r['nonjs_path_bytes_equal_all4'] = len({tuple(s) for s in nonjs.values()}) == 1
    js = {k: {x[0]: x[1] for x in v[case]['rows'] if x[0].endswith('.js')} for k, v in runs.items()}
    r['js_bytes_differ'] = sorted(p for p in js['pre-1'] if js['pre-1'][p] != js['post-1'].get(p))
    r['requests'] = {k: len(s) for k, s in seq.items()}
    r['hash'] = {k: v[case]['hash'] for k, v in runs.items()}
    px = {}
    ims = {k: Image.open(os.path.join(d, f'{k}-none-{case}.png')).convert('RGB') for k in runs}
    for a, b in itertools.combinations(runs, 2):
        df = ImageChops.difference(ims[a], ims[b]); bb = df.getbbox()
        n = sum(1 for p in df.getdata() if max(p) > 0) if bb else 0
        px[a + ' vs ' + b] = {'px': n, 'max': max(df.getextrema()[i][1] for i in range(3)), 'bbox': bb}
    r['pixel_pairs'] = px
    out[case] = r
    print(case, 'paths same', r['paths_equal_all4'], '· non-JS bytes same', r['nonjs_path_bytes_equal_all4'], '· JS differing', r['js_bytes_differ'], '· req', r['requests'])
    for k, v in px.items(): print('   ', k.ljust(18), v)
json.dump(out, open(os.path.join(d, 'proof-compare.json'), 'w'), indent=1)
