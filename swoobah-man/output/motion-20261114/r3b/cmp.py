"""python cmp.py <tag> <realK> <fakeK> : per-frame px diff of the main-button crop, real vs fake, up to the reveal"""
import sys, glob, json
from ana import load, diff, OUT
tag, rk, fk = sys.argv[1], sys.argv[2], sys.argv[3]
log = json.load(open(OUT + 'round_' + tag + '.json'))
ap = {a['k']: a for a in log['approaches']}
R = sorted(glob.glob(OUT + f'frames/{tag}/approach_{rk}/*.png')); F = sorted(glob.glob(OUT + f'frames/{tag}/approach_{fk}/*.png'))
pre = sum(1 for f in ap[int(rk)]['frames'] if f['stage'] in ('approach', 'search'))
d = [diff(load(a), load(b), 0) for a, b in zip(R[:pre + 1], F[:pre + 1])]
print('pre-reveal frames', pre, 'compared', len(d), 'frames with any differing px', sum(1 for x in d if x), 'max', max(d))
post = [diff(load(a), load(b), 0) for a, b in zip(R[pre + 1:], F[pre + 1:])]
print('after reveal: first differing frame offset', next((i for i, x in enumerate(post) if x), None))
