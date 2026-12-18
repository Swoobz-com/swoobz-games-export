"""v2fix2 rest check: the rest composite (all layers, 8-bit) with the pre-v2fix2 static plates vs the shipped ones, per gun,
at 1 px = 1 plate px AND at display scale (layers area-resampled separately, then composited: desktop s = 0.59635
(1440x900), phone 0.30 * 2.6262). Gate: 0 px changed outside the rest footprint; report inside too."""
import os, json, subprocess, sys
import numpy as np, cv2
OUT = os.path.dirname(os.path.abspath(__file__))
if 'CHILD' in os.environ:
    from floor_gate_v2 import *   # noqa
    res = {}
    for g in ('bl', 'br', 'phone'):
        W, H, view, bg, base_L, valid, static_L = setup(g)
        rest = quads(f'rest_{g}')[0]
        lay = {}
        lay['static'] = raster(rest['quads'], view, W, H, only=lambda s: s in ('basepatch', 'bastion'))
        lay['mid'] = raster(rest['quads'], view, W, H, only=lambda s: s in ('shadow', 'carriage', 'barrel'))
        lay['occ'] = occ_new() if g == 'phone' else raster(rest['quads'], view, W, H, only=lambda s: s == 'occluder')
        lay['gun'] = raster(rest['quads'], view, W, H, only=lambda s: s in GUN)[..., 3]
        np.savez_compressed(os.path.join(OUT, f'_rest_{g}_{os.environ["CHILD"]}.npz'), bg=bg, **lay)
    sys.exit(0)
R2 = os.path.dirname(OUT)
env = dict(os.environ, CHILD='pre', PLATE_OVERRIDE=';'.join([f'basepatch_bl={R2}/pre-v2fix2/basepatch_r2_bl.png', f'basepatch_br={R2}/pre-v2fix2/basepatch_r2_br.png',
                                                            f'bastion_bl={R2}/pre-v2fix2/bastion_bl_r2.png']))
subprocess.run([sys.executable, __file__], env=env, check=True)
subprocess.run([sys.executable, __file__], env=dict(os.environ, CHILD='cur'), check=True)
SC = {'bl': 0.59635, 'br': 0.59635, 'phone': 0.30 * 2.6262}
res = {}
def comp(z, s=None):
    rs = (lambda a: a) if s is None else (lambda a: cv2.resize(a, None, fx=s, fy=s, interpolation=cv2.INTER_AREA))
    out = rs(z['bg'].astype(np.float32))
    for k in ('static', 'mid', 'occ'):
        P = rs(z[k].astype(np.float32)); out = P[..., :3] + out * (1 - P[..., 3:])
    return np.clip(out * 255 + .5, 0, 255).astype(np.int16)
for g in ('bl', 'br', 'phone'):
    a = dict(np.load(os.path.join(OUT, f'_rest_{g}_pre.npz'))); b = dict(np.load(os.path.join(OUT, f'_rest_{g}_cur.npz')))
    RF = a['gun'] > 0.5
    d1 = np.abs(comp(a) - comp(b)).max(-1)
    s = SC[g]; d2 = np.abs(comp(a, s) - comp(b, s)).max(-1)
    RFs = cv2.resize(RF.astype(np.float32), None, fx=s, fy=s, interpolation=cv2.INTER_AREA) > 0.5
    res[g] = dict(native=dict(px_changed=int((d1 > 0).sum()), outside_footprint=int(((d1 > 0) & ~RF).sum()), max=int(d1.max())),
                  display=dict(scale=round(s, 4), px_changed=int((d2 > 0).sum()), outside_footprint=int(((d2 > 0) & ~RFs).sum()), max=int(d2.max())))
    for c in ('pre', 'cur'): os.remove(os.path.join(OUT, f'_rest_{g}_{c}.npz'))
json.dump(res, open(os.path.join(OUT, 'numbers_rest_check.json'), 'w'), indent=1)
print(json.dumps(res, indent=1))
