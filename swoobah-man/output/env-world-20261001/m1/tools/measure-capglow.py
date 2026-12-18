"""measure-capglow.py <shots dir>: ZONE-1 asks the cap glow to breathe +-4 L*. Glow on minus glow off at the cap's HIGH and LOW breath factor (same pose), pixels within 14 plate px of cap D."""
import numpy as np, json, sys, os
from PIL import Image
from lstar import lstar
SP = sys.argv[1] + '/'
man = json.load(open('C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/manifest.json'))
def load(pre, t):
    j = json.load(open(SP + '%s-phone-new-t%d.json' % (pre, t))); return lstar(np.asarray(Image.open(SP + '%s-phone-new-t%d.png' % (pre, t)).convert('RGB')).astype(float)), j['view']
res = {}
for t, label in ((6300, 'high'), (16300, 'low')):
    on, v = load('on', t); off, _ = load('off', t); d = on - off
    H, W = d.shape; yy, xx = np.mgrid[0:H, 0:W]; px = (xx - v['x']) / v['s']; py = (yy - v['y']) / v['s']
    l = [l for l in man['layers'] if l['id'] == 'FB-capD'][0]
    ring = (px >= l['x'] - 14) & (px <= l['x'] + l['w'] + 14) & (py >= l['y'] - 14) & (py <= l['y'] + l['h'] + 14)
    dd = d[ring]; res[label] = {'p99': round(float(np.percentile(dd, 99)), 2), 'max': round(float(dd.max()), 2), 'p90': round(float(np.percentile(dd, 90)), 2)}
out = {'capD_glow_dLstar': res, 'amplitude_by_max_(hi-lo)/2': round((res['high']['max'] - res['low']['max']) / 2, 2), 'amplitude_by_p99_(hi-lo)/2': round((res['high']['p99'] - res['low']['p99']) / 2, 2), 'peak_glow_dLstar_max': res['high']['max'], 'cap_on_board': 12}
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'capglow-measure.json'), 'w'), indent=1); print(json.dumps(out, indent=1))
