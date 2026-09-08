"""S38 - predict the QC's ground.drop from the SHEETS + the engine constants, then re-predict
it for a candidate shadow drop. The model is
      bandL = plateLocal * (1 - SHADOW_ALPHA * coverage)      drop = ringL - bandL
where `plateLocal` is measured beside the actor in the same rows (never under the ellipse)
and `coverage` is the ellipse's supersampled area fraction of the QC's own 8-px band."""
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
       'ghost-cyan': G, 'ghost-violet': G, 'ghost-pink': G, 'ghost-white': G,
       'ghost-taunt-violet': G}

def hslL(rgb): return (rgb.max(-1) + rgb.min(-1)) / 2.0
def native(f):
    m = META['meta'][f]; z = int(m['zoom'])
    im = np.asarray(Image.open(os.path.join(CAP, f + '.png')).convert('RGB'), float) / 255
    return im[::z, ::z]
def tiles(png, box=128, cols=6):
    a = np.asarray(Image.open(png).convert('RGBA'), float)[..., 3] / 255
    return [a[r*box:(r+1)*box, c*box:(c+1)*box] for r in range(a.shape[0]//box) for c in range(cols)]
def rs(a, side):
    return np.asarray(Image.fromarray((a*255).astype(np.uint8)).resize((side, side), Image.BILINEAR), float)/255

def foot_frac(png, frame, side):
    """the QC's own body bottom (alpha>0.75, eroded 3x3) as a FRACTION of the tile."""
    A = rs(tiles(png)[frame], side)
    b = ndimage.binary_erosion(A > 0.75, np.ones((3, 3)))
    ys, _ = np.nonzero(b)
    return (ys.max() + 1) / float(side)

def run(tag, drop=None, sub=8):
    r = J[tag]; a = ACT[tag]
    rgb = native(r['file']); L = hslL(rgb)
    side = r['fit_side']; cx, cy = r['fit_centre']
    A = rs(tiles(os.path.join(R, r['fit_sheet']))[r['fit_frame']], side)
    body = ndimage.binary_erosion(A > 0.75, np.ones((3, 3)))
    m = np.zeros(rgb.shape[:2], bool)
    oy, ox = cy - side//2, cx - side//2
    y0, x0_ = max(0, oy), max(0, ox); y1, x1_ = min(rgb.shape[0], oy+side), min(rgb.shape[1], ox+side)
    m[y0:y1, x0_:x1_] = body[y0-oy:y1-oy, x0_-ox:x1_-ox]
    ys, xs = np.nonzero(m); base = ys.max(); x0, x1 = xs.min(), xs.max(); w = x1-x0+1
    s = side / (2*a['Rr'])                       # cell size in crop px, from the DRAWN box
    ccy = cy + a['L']*s                          # the cell centre
    d = a['DROP'] if drop is None else drop
    ey = ccy + d*s; erx = a['RX']*s; ery = a['RY']*s
    yy, xx = np.mgrid[0:rgb.shape[0], 0:rgb.shape[1]]
    cov = np.zeros(rgb.shape[:2])
    off = np.linspace(-0.5+0.5/sub, 0.5-0.5/sub, sub)
    for dy in off:
        for dx in off:
            cov += (((xx+dx-cx)/erx)**2 + ((yy+dy-ey)/ery)**2) <= 1
    cov /= sub*sub
    band = np.zeros(rgb.shape[:2], bool)
    band[base+1:min(rgb.shape[0], base+9), x0:x1+1] = True; band &= ~m
    sx0 = x1+6; sx1 = sx0+w
    if sx1 > rgb.shape[1]: sx1 = x0-6; sx0 = max(0, sx1-w)
    ctl = np.zeros(rgb.shape[:2], bool); ctl[base+1:min(rgb.shape[0], base+9), sx0:sx1] = True; ctl &= ~m
    plate = float(L[ctl].mean()); c = float(cov[band].mean()); ringL = r['ground']['ring_L']
    # the sprite's foot line in cells below the cell centre, from the SHEET
    footc = -a['L'] + (2.0*((np.nonzero(body)[0].max()+1)/float(side)) - 1.0)*a['Rr']
    return dict(tag=tag, s=s, plate=plate, cov=c, ringL=ringL, foot=footc,
                pred=ringL - plate*(1-SH_A*c), meas=r['ground']['drop'],
                sheet=r['fit_sheet'], frame=r['fit_frame'])

CAND = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}
print('%-20s %6s %6s %6s %6s | %7s %7s %7s | %7s %7s'
      % ('subject', 's px', 'plate', 'foot', 'drop', 'cov', 'dropMe', 'dropPr', 'newDrop', 'predAft'))
for t in ACT:
    a = ACT[t]
    b = run(t)
    nd = CAND.get(t, a['DROP'])
    af = run(t, nd)
    print('%-20s %6.2f %6.3f %6.3f %6.3f | %7.3f %7.3f %7.3f | %7.3f %7.3f'
          % (t, b['s'], b['plate'], b['foot'], a['DROP'], b['cov'], b['meas'], b['pred'], nd, af['pred']))
