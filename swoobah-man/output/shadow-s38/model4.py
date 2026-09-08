"""S38 model 4 - the HONEST ground statistic, forward-modelled.

Two corrections to cohesion-qc's `ground`:
  band   starts under the sprite's alpha>0.35 FOOTPRINT, not under its eroded alpha>0.75 body.
         Between the two lies the sprite's own soft hem, and counting that as "stone under him"
         let a shadow buried behind the body score as contact.
  local  the band is compared with THE SAME EIGHT ROWS beside him (one body width to the side),
         not with the 6-14 px collar: the collar is a different piece of map (the warden in
         output/cohesion-s37i stands on the lip of an open lava field, so his collar is dark
         basalt and the stone under his feet is bright lava - the collar comparison measures
         the map, not the shadow).
"""
import os, json, sys, numpy as np
from PIL import Image
from scipy import ndimage
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CAP = os.path.join(R, 'output', os.environ.get('QC_CAP', 'cohesion-s37i'))
META = json.load(open(os.path.join(CAP, '_meta.json')))
J = {r['tag']: r for r in json.load(open(os.path.join(CAP, 'qc', 'cohesion-qc.json')))}
SH_A = 0.42
P = dict(Rr=1.6479, L=0.320, DROP=1.18,  RX=0.62,     RY=0.26)
H = dict(Rr=1.9806, L=0.1595, DROP=0.97, RX=0.62*1.2, RY=0.26*1.2)
G = dict(Rr=1.8889, L=0.5659, DROP=0.90, RX=0.62,     RY=0.26)
ACT = {'thief': P, 'warden-approach': H, 'warden-search': H, 'warden-caught': H,
       'ghost-cyan': G, 'ghost-violet': G, 'ghost-pink': G, 'ghost-white': G, 'ghost-taunt-violet': G}
def hslL(a): return (a.max(-1)+a.min(-1))/2.0
def native(f):
    m = META['meta'][f]; z = int(m['zoom'])
    return np.asarray(Image.open(os.path.join(CAP, f+'.png')).convert('RGB'), float)[::z, ::z]/255
def tiles(png, box=128, cols=6):
    a = np.asarray(Image.open(png).convert('RGBA'), float)[..., 3]/255
    return [a[r*box:(r+1)*box, c*box:(c+1)*box] for r in range(a.shape[0]//box) for c in range(cols)]
def rs(a, s): return np.asarray(Image.fromarray((a*255).astype(np.uint8)).resize((s, s), Image.BILINEAR), float)/255
def ell(shape, cx, ey, erx, ery, sub=6):
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]]
    c = np.zeros(shape); off = np.linspace(-0.5+0.5/sub, 0.5-0.5/sub, sub)
    for dy in off:
        for dx in off: c += (((xx+dx-cx)/erx)**2 + ((yy+dy-ey)/ery)**2) <= 1
    return c/(sub*sub)
def run(tag, drop=None):
    r = J[tag]; a = ACT[tag]; rgb = native(r['file'])
    side = r['fit_side']; cx, cy = r['fit_centre']
    A = rs(tiles(os.path.join(R, r['fit_sheet']))[r['fit_frame']], side)
    fpt = A > 0.35
    fp = np.zeros(rgb.shape[:2], bool)
    oy, ox = cy-side//2, cx-side//2
    y0, x0_ = max(0, oy), max(0, ox); y1, x1_ = min(rgb.shape[0], oy+side), min(rgb.shape[1], ox+side)
    fp[y0:y1, x0_:x1_] = fpt[y0-oy:y1-oy, x0_-ox:x1_-ox]
    ys, xs = np.nonzero(fp); base = ys.max(); bx0, bx1 = xs.min(), xs.max(); w = bx1-bx0+1
    band = np.zeros(rgb.shape[:2], bool); band[base+1:min(rgb.shape[0], base+9), bx0:bx1+1] = True; band &= ~fp
    sx0 = bx1+6; sx1 = sx0+w
    if sx1 > rgb.shape[1]: sx1 = bx0-6; sx0 = max(0, sx1-w)
    side_ = np.zeros(rgb.shape[:2], bool); side_[base+1:min(rgb.shape[0], base+9), sx0:sx1] = True; side_ &= ~fp
    s = side/(2*a['Rr']); ccy = cy + a['L']*s
    L = hslL(rgb)
    cnow = ell(rgb.shape[:2], cx, ccy+a['DROP']*s, a['RX']*s, a['RY']*s)
    clean = np.clip(L/np.maximum(1-SH_A*cnow, 1e-3), 0, 1)
    d = a['DROP'] if drop is None else drop
    cnew = ell(rgb.shape[:2], cx, ccy+d*s, a['RX']*s, a['RY']*s)
    Ln = clean*(1-SH_A*cnew)
    return dict(band=float(Ln[band].mean()), side=float(Ln[side_].mean()),
                drop_local=float(Ln[side_].mean()-Ln[band].mean()), cov=float(cnew[band].mean()),
                crescent_px=float((cnew[band] > 0.5).sum()))
CAND = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}
print('%-20s | %7s %7s | %7s %7s %7s'%('subject','cov@now','loc@now','newDrop','cov','loc'))
for t in ACT:
    a = ACT[t]; b = run(t); nd = CAND.get(t, a['DROP']); af = run(t, nd)
    print('%-20s | %7.3f %7.3f | %7.3f %7.3f %7.3f'%(t, b['cov'], b['drop_local'], nd, af['cov'], af['drop_local']))
