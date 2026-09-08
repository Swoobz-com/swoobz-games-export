"""S38 model 3 - a FORWARD model of the QC's ground.drop.

The captured crop already carries the shipped ellipse, so it is first UN-SHADOWED
(pixel / (1 - ALPHA*cov_now), clipped) and then the candidate ellipse is re-applied to BOTH
the band and the ring - which is the part model 2 missed: cohesion-qc's ring is the 6-14 px
collar of the alpha>0.35 footprint, and that collar CONTAINS the contact shadow, so a bigger
shadow darkens the ring as well and the metric partly cancels itself."""
import os, json, sys, numpy as np
from PIL import Image
from scipy import ndimage

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CAP = os.path.join(R, 'output', os.environ.get('QC_CAP', 'cohesion-s37i'))
META = json.load(open(os.path.join(CAP, '_meta.json')))
J = {r['tag']: r for r in json.load(open(os.path.join(CAP, 'qc', 'cohesion-qc.json')))}
SH_A = 0.42
RING_IN, RING_OUT = 6, 14
P = dict(Rr=1.6479, L=0.320, DROP=1.18,  RX=0.62,     RY=0.26)
H = dict(Rr=1.9806, L=0.1595, DROP=0.97, RX=0.62*1.2, RY=0.26*1.2)
G = dict(Rr=1.8889, L=0.5659, DROP=0.90, RX=0.62,     RY=0.26)
ACT = {'thief': P, 'warden-approach': H, 'warden-search': H, 'warden-caught': H,
       'ghost-cyan': G, 'ghost-violet': G, 'ghost-pink': G, 'ghost-white': G, 'ghost-taunt-violet': G}

def hslL(a): return (a.max(-1) + a.min(-1)) / 2.0
def native(f):
    m = META['meta'][f]; z = int(m['zoom'])
    return np.asarray(Image.open(os.path.join(CAP, f + '.png')).convert('RGB'), float)[::z, ::z] / 255
def tiles(png, box=128, cols=6):
    a = np.asarray(Image.open(png).convert('RGBA'), float)[..., 3] / 255
    return [a[r*box:(r+1)*box, c*box:(c+1)*box] for r in range(a.shape[0]//box) for c in range(cols)]
def rs(a, s): return np.asarray(Image.fromarray((a*255).astype(np.uint8)).resize((s, s), Image.BILINEAR), float)/255

def ell(shape, cx, ey, erx, ery, sub=6):
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]]
    c = np.zeros(shape); off = np.linspace(-0.5+0.5/sub, 0.5-0.5/sub, sub)
    for dy in off:
        for dx in off:
            c += (((xx+dx-cx)/erx)**2 + ((yy+dy-ey)/ery)**2) <= 1
    return c/(sub*sub)

def run(tag, drop=None):
    r = J[tag]; a = ACT[tag]
    rgb = native(r['file'])
    side = r['fit_side']; cx, cy = r['fit_centre']
    A = rs(tiles(os.path.join(R, r['fit_sheet']))[r['fit_frame']], side)
    body = ndimage.binary_erosion(A > 0.75, np.ones((3, 3))); footp = A > 0.35
    m = np.zeros(rgb.shape[:2], bool); fp = np.zeros(rgb.shape[:2], bool)
    oy, ox = cy-side//2, cx-side//2
    y0, x0_ = max(0, oy), max(0, ox); y1, x1_ = min(rgb.shape[0], oy+side), min(rgb.shape[1], ox+side)
    m[y0:y1, x0_:x1_] = body[y0-oy:y1-oy, x0_-ox:x1_-ox]
    fp[y0:y1, x0_:x1_] = footp[y0-oy:y1-oy, x0_-ox:x1_-ox]
    st = ndimage.generate_binary_structure(2, 2)
    ring = ndimage.binary_dilation(fp, st, RING_OUT) & ~ndimage.binary_dilation(fp, st, RING_IN)
    ys, xs = np.nonzero(m); base = ys.max(); bx0, bx1 = xs.min(), xs.max()
    band = np.zeros(rgb.shape[:2], bool)
    band[base+1:min(rgb.shape[0], base+9), bx0:bx1+1] = True; band &= ~m
    s = side/(2*a['Rr']); ccy = cy + a['L']*s
    cnow = ell(rgb.shape[:2], cx, ccy + a['DROP']*s, a['RX']*s, a['RY']*s)
    L = hslL(rgb)
    Lclean = np.clip(L/np.maximum(1 - SH_A*cnow, 1e-3), 0, 1)          # un-shadow
    d = a['DROP'] if drop is None else drop
    cnew = ell(rgb.shape[:2], cx, ccy + d*s, a['RX']*s, a['RY']*s)
    Lnew = Lclean*(1 - SH_A*cnew)
    return dict(band=float(Lnew[band].mean()), ring=float(Lnew[ring].mean()),
                drop=float(Lnew[ring].mean() - Lnew[band].mean()),
                base_now=float(L[band].mean()), ring_now=float(L[ring].mean()),
                cov_band=float(cnew[band].mean()), cov_ring=float(cnew[ring].mean()),
                clean_band=float(Lclean[band].mean()), clean_ring=float(Lclean[ring].mean()))

CAND = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}
print('%-20s | %7s %7s %7s | %7s %7s %7s %7s | %7s'
      % ('subject', 'measured', 'model@0', 'cleanB', 'newDrop', 'covB', 'covR', 'model', 'dropMax'))
for t in ACT:
    a = ACT[t]; r = J[t]
    b = run(t); nd = CAND.get(t, a['DROP']); af = run(t, nd)
    # the ceiling: the band fully covered and the ring untouched
    dmax = b['clean_ring'] - b['clean_band']*(1-SH_A)
    print('%-20s | %8.3f %7.3f %7.3f | %7.3f %7.3f %7.3f %7.3f | %7.3f'
          % (t, r['ground']['drop'], b['drop'], b['clean_band'], nd, af['cov_band'], af['cov_ring'], af['drop'], dmax))
