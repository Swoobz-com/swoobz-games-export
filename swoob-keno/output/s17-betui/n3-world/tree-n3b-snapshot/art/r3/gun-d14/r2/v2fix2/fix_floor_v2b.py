"""plateotty v2fix2 - Floor gate v2 (1): if the revealed-floor mean fails, fix it ONLY inside the rest footprint, no ghost.

Field: dL*(x) = k * S(x), applied to L* of the static plate (basepatch_r2_<g> on desktop, bastion_bl_r2 on phone), a*b* kept.
  S   = the per-px residual map (resid_map.py: mean over fire+0..+250 of L* - band mean where the px is revealed floor),
        sign-flipped, filled + Gaussian-smoothed (sigma 6 px) so it is a soft field and never follows tile grout, clipped
        to >= 0 (only lift where the revealed floor reads darker), in L* (k = 1 cancels the smoothed residual),
        times CORE = rest gun alpha 255/255 AND static-plate alpha 255 (eroded RIM px), with a smoothstep ramp over 5 px INSIDE that core (a first try
        normalised S to max 1 with a 1.5 px feather: k 13.25 L* peak, and a visible lift edge at the barrel end - rejected).
        => the rest composite is bit-identical (the gun covers every changed px at alpha 1 with 2 px to spare).
  k   = the LEAST scalar (0.05 steps, <= 2) that brings every frame with >= 300 revealed-floor px to mean_dL >= -3 and
        |step_D| <= 3 (the step gate; every big frame already meets it before the fix), without any frame going above +3.  Frames with < 300 px (the gun within ~4 px of
        rest: fire-1.7..+6.7, +165, +240..+248) are thin rim slivers inside the 2 px safety rim; reported, not chased.
Evaluation is exact and fast: composite = top_premult + static_over_bg * (1 - top_alpha), top = every layer above the
static plate (shadow, carriage, barrel, occluder [phone: occluder_phone.png], muzzle), per dumped frame.
  python fix_floor_v2b.py [solve|write]   (write: copies originals to r2/pre-v2fix2/ first, then saves the plates)
Shipped with RIM=0 RAMP=3 CAP=5 (RIM 2 / RAMP 5 could not reach the gate on bl; RIM 2 / RAMP 2 needed k 2.25, a flat 5 L*
plateau). To REPRODUCE after the write, point the rasteriser at the originals (resid_map.py needs the same):
  PLATE_OVERRIDE="basepatch_bl=<r2>/pre-v2fix2/basepatch_r2_bl.png;basepatch_br=<r2>/pre-v2fix2/basepatch_r2_br.png;
                  bastion_bl=<r2>/pre-v2fix2/bastion_bl_r2.png" RIM=0 RAMP=3 CAP=5 python fix_floor_v2b.py write
"""
import os, sys, json, shutil
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab, lab2rgb
from floor_gate_v2 import *   # noqa

OUT = os.path.dirname(os.path.abspath(__file__)); R2d = os.path.dirname(OUT)
PLATE = {'bl': ('patch/basepatch_r2_bl.png', (102, 1100)), 'br': ('patch/basepatch_r2_br.png', (2370, 1101)),
         'phone': ('phone/bastion_bl_r2.png', (0, 0))}
MIN_PX = 300
RAMP = float(os.environ.get('RAMP', 5.0))    # px, smoothstep from the core edge inward: no field edge can show
RIM = int(os.environ.get('RIM', 2))
CAP = float(os.environ.get('CAP', 99))        # max lift, L* (soft: cap * tanh(x / cap))           # px eroded off the alpha-255 core before the ramp


def prep(g):
    W, H, view, bg, base_L, valid, static_L = setup(g)
    rest = quads(f'rest_{g}')[0]
    ga = raster(rest['quads'], view, W, H, only=lambda s: s in GUN)[..., 3]
    RF = ga > 0.5
    dout = cv2.distanceTransform((~RF).astype(np.uint8), cv2.DIST_L2, 5); ring = (dout >= 4) & (dout <= 16)
    stat_prem = raster(rest['quads'], view, W, H, only=lambda s: s in ('basepatch', 'bastion'))
    static = over_rgb(bg, stat_prem)
    fr = []
    for f in quads(f'normal_{g}'):
        tf = f['t'] - 60
        if not (-2 <= tf <= 252): continue
        d, _ = frame_layers(g, f, W, H, view)
        q = f['quads']
        if g == 'phone':
            top = raster(q, view, W, H, only=lambda s: s in ('shadow', 'carriage', 'barrel'))
            P = occ_new(); top = np.concatenate([P[..., :3] + top[..., :3] * (1 - P[..., 3:]), (P[..., 3] + top[..., 3] * (1 - P[..., 3]))[..., None]], -1)
            M = raster(q, view, W, H, only=lambda s: s.startswith('muzzle'))
            top = np.concatenate([M[..., :3] + top[..., :3] * (1 - M[..., 3:]), (M[..., 3] + top[..., 3] * (1 - M[..., 3]))[..., None]], -1)
        else:
            top = raster(q, view, W, H, skip=lambda s: s in ('basepatch', 'bastion'))
        REV = RF & (d['gun'] < 0.5) & (d['occ'] < 0.5) & (d['muz'] < 0.05)
        near_gun = cv2.dilate((d['gun'] > 0.02).astype(np.uint8), k5).astype(bool)
        OPEN = ~RF & ~near_gun & (d['occ'] < 1 / 255) & (d['muz'] < 0.05) & valid
        uns = d['sha'] <= 0.1; cand = OPEN & ring & uns; med = float(np.median(base_L[cand])); notAO = base_L >= med - 8
        OK = OPEN & uns & notAO
        fr.append(dict(tf=tf, top=top.astype(np.float32), REV=REV, uns=uns, med=med, BAND=cand & notAO, OK=OK,
                       nearOK=cv2.dilate(OK.astype(np.uint8), k9) > 0, outS=OK & (cv2.dilate(REV.astype(np.uint8), k9) > 0)))
    return dict(W=W, H=H, bg=bg, ga=ga, RF=RF, static=static, static_Lab=rgb2lab(np.clip(static, 0, 1)), fr=fr)


def evaluate(P, dL):
    lab = P['static_Lab'].copy(); lab[..., 0] += dL
    st = np.clip(lab2rgb(lab), 0, 1) if np.any(dL) else P['static']
    sL = lab[..., 0]
    res = []
    for f in P['fr']:
        comp = f['top'][..., :3] + st * (1 - f['top'][..., 3:])
        L = Ls(comp)
        revF = f['REV'] & f['uns'] & (sL >= f['med'] - 8)
        inS = revF & f['nearOK']
        m = lambda a: float(L[a].mean()) if a.sum() >= 20 else None
        mb, mr, mi, mo = m(f['BAND']), m(revF), m(inS), m(f['outS'])
        res.append(dict(tf=round(f['tf'], 1), n=int(revF.sum()), mean=None if mr is None else round(mr - mb, 2),
                        step=None if (mi is None or mo is None) else round(mi - mo, 2)))
    return res


def shape(g, P):
    z = np.load(os.path.join(OUT, f'resid_{g}.npz'))
    R, N = z['R'], z['N']
    # the field may only touch px where BOTH the rest gun and the static plate are opaque (plate alpha < 1 would mix d14 in)
    rel, off = PLATE[g]
    pa = np.asarray(Image.open(os.path.join(R2d, 'pre-v2fix2', os.path.basename(rel)) if os.path.exists(os.path.join(R2d, 'pre-v2fix2', os.path.basename(rel)))
                               else os.path.join(R2d, rel)))[..., 3]
    X0, Y0 = (SEQ[g]['window'][:2] if g != 'phone' else (0, 0))
    PA = np.zeros(P['ga'].shape, np.uint8); ox, oy = off[0] - X0, off[1] - Y0
    PA[oy:oy + pa.shape[0], ox:ox + pa.shape[1]] = pa[:PA.shape[0] - oy, :PA.shape[1] - ox]
    core = ((P['ga'] >= 254.5 / 255) & (PA == 255)).astype(np.uint8)
    core = cv2.erode(core, np.ones((2 * RIM + 1, 2 * RIM + 1), np.uint8)).astype(np.float32)
    # normalised-convolution fill + smooth of -R over the ever-revealed px
    w = (N > 0).astype(np.float32); v = np.nan_to_num(-R) * w
    sm = cv2.GaussianBlur(v, (0, 0), 6) / np.maximum(cv2.GaussianBlur(w, (0, 0), 6), 1e-3)
    sup = cv2.GaussianBlur(w, (0, 0), 6) > 0.05                     # only near px the gun can reveal
    S = np.clip(sm, 0, None) * sup                                   # in L*: k = 1 cancels the smoothed residual
    din = cv2.distanceTransform(core.astype(np.uint8), cv2.DIST_L2, 5)
    t = np.clip(din / RAMP, 0, 1); feather = t * t * (3 - 2 * t)      # smoothstep 0 -> 1 over RAMP px inside the core
    return S * feather


def ok(res, k):
    big = [r for r in res if r['n'] >= MIN_PX]
    return all(r['mean'] >= -3 and r['mean'] <= 3 for r in big) and all(r['step'] is None or abs(r['step']) <= 3 for r in big) \
        and all(r['mean'] is None or r['mean'] <= 3 for r in res)


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else 'solve'
    gs = sys.argv[2:] or ['bl', 'br', 'phone']
    report = {}
    for g in gs:
        P = prep(g)
        S = shape(g, P)
        base = evaluate(P, 0 * S)
        k_sel, res_sel = 0.0, base
        fieldk = lambda k: CAP * np.tanh(k * S / CAP)
        if not ok(base, 0):
            for k in np.arange(0.05, 3.001, 0.05):
                r = evaluate(P, fieldk(k))
                if ok(r, k): k_sel, res_sel = float(k), r; break
            else:
                k_sel, res_sel = None, None
        report[g] = dict(k_residual_gain=k_sel, dL_max=None if k_sel is None else round(float(fieldk(k_sel).max()), 2),
                         dL_mean_on_support=None if k_sel is None else round(float(fieldk(k_sel)[S > 0.01].mean()), 2), field_px=int((S > 0.01).sum()), field_mean_on_support=round(float(S[S > 0.01].mean()), 3) if (S > 0.01).any() else 0,
                         before=base, after=res_sel)
        print(g, 'k =', k_sel)
        for a, b in zip(base, res_sel or base):
            print('   %6.1f n %5d  mean %6s -> %6s   step %6s -> %6s' % (a['tf'], b['n'], a['mean'], b['mean'], a['step'], b['step']))
        if k_sel:   # look: before | after | dL field, at fire+31.7 / +81.7 / +206.7, crop around the footprint, 3x
            lab = P['static_Lab'].copy(); lab[..., 0] += fieldk(k_sel); st2 = np.clip(lab2rgb(lab), 0, 1)
            ys, xs = np.nonzero(P['RF']); y0, y1, x0, x1 = ys.min() - 10, ys.max() + 10, xs.min() - 10, xs.max() + 10
            rows = []
            for tt in (31.7, 81.7, 206.7):
                f = min(P['fr'], key=lambda q: abs(q['tf'] - tt))
                a = f['top'][..., :3] + P['static'] * (1 - f['top'][..., 3:]); b = f['top'][..., :3] + st2 * (1 - f['top'][..., 3:])
                fld = np.dstack([fieldk(k_sel) / 10] * 3)
                rows.append(np.hstack([a[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), b[y0:y1, x0:x1], np.ones((y1 - y0, 3, 3)), fld[y0:y1, x0:x1]]))
            save(os.path.join(OUT, f'look_fix_floor_{g}.png'), np.kron(np.vstack([np.pad(r, ((0, 3), (0, 0), (0, 0)), constant_values=1) for r in rows]), np.ones((2, 2, 1))))
        if mode == 'write' and k_sel:
            rel, off = PLATE[g]
            src = os.path.join(R2d, rel)
            pre = os.path.join(R2d, 'pre-v2fix2', os.path.basename(rel))
            if not os.path.exists(pre): shutil.copy2(src, pre)
            im = np.asarray(Image.open(pre).convert('RGBA')).astype(np.float64) / 255
            X0, Y0 = (SEQ[g]['window'][:2] if g != 'phone' else (0, 0))
            dL = fieldk(k_sel)
            h, w = im.shape[:2]
            ox, oy = off[0] - X0, off[1] - Y0
            dLp = dL[oy:oy + h, ox:ox + w]
            touched = dLp > 1e-4
            assert np.all(im[..., 3][touched] > 254.5 / 255), 'field reaches plate px with alpha < 1'
            lab = rgb2lab(im[..., :3]); lab[..., 0] += dLp
            rgb = np.where(touched[..., None], np.clip(lab2rgb(lab), 0, 1), im[..., :3])
            out = np.dstack([rgb, im[..., 3:]])
            Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA').save(src)
            report[g]['plate'] = rel; report[g]['px_changed_8bit'] = int((np.abs(np.asarray(Image.open(src)).astype(int) - (im * 255 + .5).astype(int)).max(-1) > 0).sum())
    json.dump(dict(report, _params=dict(RIM=RIM, RAMP=RAMP, CAP=CAP, MIN_PX=MIN_PX)), open(os.path.join(OUT, f'numbers_fix_floor_v2b_{mode}_rim{RIM}_ramp{RAMP:g}_cap{CAP:g}.json'), 'w'), indent=1)


if __name__ == '__main__':
    main()
