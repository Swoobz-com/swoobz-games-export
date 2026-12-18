"""gateotty r3b: LA-off body identity. Pairs (LA pose, LA-off twin) come from MY reading of the timeline, not the maker's la-identity:
the twin = the pose the lanes show for the same state with the '+LA-...' suffix removed (plain walk wfN / turn ...), and for I-15 the LA OFF
lane at the same k. Checks: (1) json: every non-head bone channel and every non-head slot channel of the two p_ animations identical;
(2) pixels: body-only renders (head slots hidden) max |d| (job written here, rendered by render_r3bv.mjs, compared by --compare).
usage: la_body.py <scratch> [--compare]"""
import json, sys, re
from pathlib import Path
import numpy as np
S = Path(sys.argv[1]); CAST = Path(__file__).resolve().parents[2]; P = CAST / 'proof-r3b'
TL = json.loads((P / 'build' / 'timeline.json').read_text()); D = json.loads((S / 'src' / 'thief' / 'thief-proof.json').read_text())
HEADB = re.compile(r'^[FSB]_(hood|hood-tip|visor)$'); HEADS = re.compile(r'^[FSB]_(hood|hood-tip|visor|visor-clip)$')
plain = {}
for ln, v in TL.items():
    for pn, fr in v['panels'].items():
        if fr[0]['rig'] != 'thief': continue
        for r in fr:
            if '+LA-' not in r['state']: plain.setdefault(r['state'], set()).add(r['pid'])
pairs = []; bad = []
for ln, v in TL.items():
    for pn, fr in v['panels'].items():
        if fr[0]['rig'] != 'thief' or 'LA OFF' in pn: continue
        off_lane = v['panels'].get(pn.split(' want')[0] + ' LA OFF') if 'want L -> R' in pn else None
        for i, r in enumerate(fr):
            if '+LA-' not in r['state']: continue
            base = r['state'].split(' +LA-')[0]
            tw = plain.get(base, set())
            if off_lane: tw = tw | {off_lane[i]['pid']}
            if len(tw) != 1: bad.append((ln, pn, r['k'], r['state'], sorted(tw))); continue
            pairs.append((ln, pn, r['k'], r['state'], r['pid'], next(iter(tw))))
res = {'pairs': len(pairs), 'unresolved': bad}
jd = []
for ln, pn, k, st, a, b in pairs:
    A, B = D['animations']['p_' + a], D['animations']['p_' + b]; d = []
    for sec in ('bones', 'slots'):
        keys = set(A.get(sec, {})) | set(B.get(sec, {}))
        for n in keys:
            if (HEADB if sec == 'bones' else HEADS).match(n): continue
            if A.get(sec, {}).get(n) != B.get(sec, {}).get(n): d.append((sec, n))
    for sec in set(A) - {'bones', 'slots'} | set(B) - {'bones', 'slots'}:
        if A.get(sec) != B.get(sec): d.append((sec, '*'))
    jd.append({'lane': f'{ln} | {pn}', 'k': k, 'state': st, 'la': a, 'off': b, 'json_body_diffs': d})
res['json_pairs_with_body_diff'] = [x for x in jd if x['json_body_diffs']]
uniq = sorted({(a, b) for *_, a, b in pairs})
res['unique_pairs'] = len(uniq)
if '--compare' in sys.argv:
    from PIL import Image
    mx = 0; per = []
    for a, b in uniq:
        A = np.asarray(Image.open(S / 'r' / 'thief-labody' / f'{a}.png')).astype(int); B = np.asarray(Image.open(S / 'r' / 'thief-labody' / f'{b}.png')).astype(int)
        d = int(np.abs(A - B).max()); per.append([a, b, d]); mx = max(mx, d)
    res['body_only_max_abs_diff'] = mx; res['per_pair'] = per
    (CAST / 'proof-r3b-verify' / 'data' / 'la_body.json').write_text(json.dumps({**res, 'rows': jd}, indent=1))
else:
    sk = json.loads((S / 'jobs' / 'skins.json').read_text())['skin_t']
    j = json.loads((S / 'jobs' / 'thief-ex.json').read_text())
    ids = sorted({x for ab in uniq for x in ab})
    j.update(out=str(S / 'r' / 'thief-labody'), bits=False, vis={}, poses=[{'pid': p, 'skin': sk[p], 'hideRe': HEADS.pattern} for p in ids])
    (S / 'jobs' / 'thief-labody.json').write_text(json.dumps(j))
print({k: v for k, v in res.items() if k not in ('per_pair',)})
