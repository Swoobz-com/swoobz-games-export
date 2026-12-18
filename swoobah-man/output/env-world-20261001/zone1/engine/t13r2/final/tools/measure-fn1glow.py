"""measure-fn1glow.py <shots dir>: F-N1 group cap glow = (glow on) - (glow off) in L*, inside the F-N1 layer boxes +14 plate px, pellet-glint (bluish) pixels excluded, at T=23000.
Files: fn_on/fn_off (desktop), fnp_on/fnp_off (phone). Writes ../fn1-glow-measure.json"""
import numpy as np, json, sys, os
from PIL import Image
from lstar import lstar
SP = sys.argv[1] + '/'
man = json.load(open('C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/manifest.json'))
bx = [l for l in man['layers'] if l.get('group') == 'F-N1']
x0 = min(l['x'] for l in bx) - 14; y0 = min(l['y'] for l in bx) - 14; x1 = max(l['x'] + l['w'] for l in bx) + 14; y1 = max(l['y'] + l['h'] for l in bx) + 14
def rd(pre, ph):
    f = '%s-%s-new-t23000' % (pre, 'phone' if ph else 'desktop'); j = json.load(open(SP + f + '.json'))
    return np.asarray(Image.open(SP + f + '.png').convert('RGB')).astype(float), j['view']
res = {}
for nm, (on, off), ph in (('desktop', ('fn_on', 'fn_off'), False), ('phone', ('fnp_on', 'fnp_off'), True)):
    a, v = rd(on, ph); b, vb = rd(off, ph)
    X0, Y0, X1, Y1 = [int(round(c)) for c in (v['x'] + x0 * v['s'], v['y'] + y0 * v['s'], v['x'] + x1 * v['s'], v['y'] + y1 * v['s'])]
    X0, Y0 = max(0, X0), max(0, Y0); X1, Y1 = min(a.shape[1], X1), min(a.shape[0], Y1)
    ox, oy = int(round(vb['x'] - v['x'])), int(round(vb['y'] - v['y']))        # the phone's follow-cam zoom settles to +-1 px between two page loads: align the off shot by its own view
    A = a[Y0:Y1, X0:X1]; B = b[Y0 + oy:Y1 + oy, X0 + ox:X1 + ox]
    d = lstar(A) - lstar(B); bluish = (A[:, :, 2] > A[:, :, 0] + 8) | (B[:, :, 2] > B[:, :, 0] + 8)
    dd = d[~bluish]
    res[nm] = {'pixels': int(dd.size), 'excluded_pellet_pixels': int(bluish.sum()), 'max_dLstar': round(float(dd.max()), 2), 'p99.9': round(float(np.percentile(dd, 99.9)), 2), 'p99': round(float(np.percentile(dd, 99)), 2), 'pixels_over_3': int((dd > 3).sum())}
out = {'T_ms': 23000, 'what': 'F-N1 group cap glow, glow on minus off, pellet-glint (bluish) pixels excluded; window = F-N1 layer boxes +14 plate px', 'scale_F-N1': 0.34, 'radius_F-N1': 0.7, 'result': res, 'cap_on_board': 12}
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fn1-glow-measure.json'), 'w'), indent=1); print(json.dumps(out))
