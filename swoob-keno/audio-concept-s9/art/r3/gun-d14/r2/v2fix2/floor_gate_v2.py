"""plateotty v2fix2 - Floor gate v2 (RULING-GUNS 'Floor gate v2' (1), FINAL), every dumped frame fire+0 ... +250 of the
rig v2 `fire` clip (normal_<g> quads, 120 Hz, clip t = fire + 60 ms), on bl, br and phone. Displayed composite from
gateotty's rasteriser (all layers on incl. the moving shadow; muzzle on). Phone uses the NEW occluder_phone.png
(PHONE_OCC=old -> today's occluder_bl, for the record). 1 px = 1 backdrop px (desktop) / 1 bastion px (phone).

Definitions (written before measuring):
  RF    rest footprint = rest-pose carriage + barrel alpha > 0.5.
  REV   revealed floor in frame f = RF & gun < 0.5 & occluder < 0.5 & muzzle < 0.05 (gateotty reading-D mask).
  OPEN  open floor in frame f = outside RF, gun < 0.02 and not within 2 px of gun > 0.02, occluder alpha < 1/255,
        muzzle < 0.05, backdrop present (desktop: inside d14; phone: bastion alpha > 0.99).
  BAND  comparison zone = OPEN at 4..16 px (Euclidean) outside the RF edge, shadow alpha <= 0.1, and NOT parapet-foot AO:
        base L* (d14 on desktop, bastion_bl_r2 on phone) > 8 below the band median of base L* is dropped.
  STATIC_L = L* of the static plate the gun hides (desktop: basepatch over d14 at rest; phone: bastion_bl_r2) - it is
        what a revealed px shows. The AO/dark rule is applied to REV with STATIC_L, symmetric with the band (look8 showed
        the dropped px are tile grout lines L* ~30 and the parapet foot, which the band drops too). Reported: the share
        of REV the rule drops, and the naive readings without it (mean_dL_naive, step_D_naive), so it cannot hide a ghost.
  mean  revealed-floor mean L* (REV & shadow <= 0.1 & not dark by STATIC_L) - BAND mean L*. Gate |x| <= 4.
  step  reading D: 4 px strip of revealed floor (as in 'mean') touching lit open floor (OPEN & shadow <= 0.1 & not AO),
        vs 4 px strip of that lit open floor touching REV (9x9 Chebyshev). Gate |x| <= 3.
  A frame whose REV (or strip) has < 20 px reports null (nothing revealed yet).
  python floor_gate_v2.py  [env PLATE_OVERRIDE=... as rast2; PHONE_OCC=old|new]  -> numbers_floor_gate_v2[_<tag>].json
"""
import os, sys, json
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab
from phonelib import *   # noqa  (rast2 + phone occluder helpers)

OUT = os.path.dirname(os.path.abspath(__file__))
TAG = os.environ.get('TAG', '')
PHONE_OCC = os.environ.get('PHONE_OCC', 'new')
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
SEQ = json.load(open(os.path.join(INSTR, 'numbers_cannon_seq.json')))
GUN = ('carriage', 'barrel')
Ls = lambda x: rgb2lab(np.clip(x, 0, 1))[..., 0]
k9 = np.ones((9, 9), np.uint8); k5 = np.ones((5, 5), np.uint8)


def setup(g):
    if g == 'phone':
        W, H, view = WB, HB, VIEW
        bas = np.asarray(Image.open(PLATE_PATHS['bastion_bl']).convert('RGBA')).astype(np.float32) / 255
        base_L = Ls(bas[..., :3]); valid = bas[..., 3] > 0.99
        bg = np.zeros((H, W, 3), np.float32) + 0.1
    else:
        X0, Y0, W, H = SEQ[g]['window']; view = (1, -1, -X0, -Y0)
        bg = np.zeros((H, W, 3), np.float32); valid = np.zeros((H, W), bool)
        sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
        bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]; valid[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = True
        base_L = Ls(bg)
    rest = quads(f'rest_{g}')[0]
    stat = over_rgb(bg, raster(rest['quads'], view, W, H, only=lambda s: s in ('basepatch', 'bastion')))
    static_L = Ls(stat)
    return W, H, view, bg, base_L, valid, static_L


def frame_layers(g, f, W, H, view):
    q = f['quads']
    r = lambda pred: raster(q, view, W, H, only=pred)
    d = dict(gun=r(lambda s: s in GUN)[..., 3], muz=r(lambda s: s.startswith('muzzle'))[..., 3], sha=r(lambda s: s == 'shadow')[..., 3])
    if g == 'phone' and PHONE_OCC == 'new':
        P = occ_new(); d['occ'] = P[..., 3]
        base = raster(q, view, W, H, skip=lambda s: s == 'occluder' or s.startswith('muzzle'))
        full = over(np.zeros((H, W, 3)) + 0.1, base); full = over(full, P); full = over(full, r(lambda s: s.startswith('muzzle')))
    else:
        d['occ'] = r(lambda s: s == 'occluder')[..., 3]
        full = None
    return d, full


def measure(g):
    W, H, view, bg, base_L, valid, static_L = setup(g)
    rest = quads(f'rest_{g}')[0]
    RF = raster(rest['quads'], view, W, H, only=lambda s: s in GUN)[..., 3] > 0.5
    dout = cv2.distanceTransform((~RF).astype(np.uint8), cv2.DIST_L2, 5)
    ring = (dout >= 4) & (dout <= 16)
    out = []
    for f in quads(f'normal_{g}'):
        tf = f['t'] - 60
        if not (-2 <= tf <= 252): continue
        d, full = frame_layers(g, f, W, H, view)
        if full is None:
            full = over_rgb(bg, raster(f['quads'], view, W, H))
        L = Ls(full)
        REV = RF & (d['gun'] < 0.5) & (d['occ'] < 0.5) & (d['muz'] < 0.05)
        near_gun = cv2.dilate((d['gun'] > 0.02).astype(np.uint8), k5).astype(bool)
        OPEN = ~RF & ~near_gun & (d['occ'] < 1 / 255) & (d['muz'] < 0.05) & valid
        uns = d['sha'] <= 0.1
        cand = OPEN & ring & uns
        med = float(np.median(base_L[cand])) if cand.sum() else np.nan
        notAO = base_L >= med - 8
        BAND = cand & notAO
        revU = REV & uns
        revF = revU & (static_L >= med - 8)
        OK = OPEN & uns & notAO
        inS = revF & (cv2.dilate(OK.astype(np.uint8), k9) > 0)
        outS = OK & (cv2.dilate(REV.astype(np.uint8), k9) > 0)
        inN = revU & (cv2.dilate(OPEN.astype(np.uint8), k9) > 0)
        m = lambda a: float(L[a].mean()) if a.sum() >= 20 else None
        dif = lambda a, b: None if (a is None or b is None) else round(a - b, 2)
        mb, mr, mru, mra, mi, mo, mn = m(BAND), m(revF), m(revU), m(REV), m(inS), m(outS), m(inN)
        out.append(dict(t_fire_ms=round(tf, 1), rev_px=int(REV.sum()), rev_unshadowed_px=int(revU.sum()), rev_floor_px=int(revF.sum()),
                        rev_dark_dropped_share=round(float(1 - revF.sum() / max(1, revU.sum())), 3), band_px=int(BAND.sum()),
                        band_AO_dropped_px=int((cand & ~notAO).sum()), band_Lstar=None if mb is None else round(mb, 2),
                        mean_dL=dif(mr, mb), step_D=dif(mi, mo), strip_in_px=int(inS.sum()), strip_out_px=int(outS.sum()),
                        mean_dL_naive=dif(mru, mb), mean_dL_incl_shadow_naive=dif(mra, mb), step_D_naive=dif(mn, mo)))
    vals = lambda k: [o[k] for o in out if o[k] is not None]
    summ = dict(frames=len(out), frames_measured_mean=len(vals('mean_dL')), frames_measured_step=len(vals('step_D')),
                mean_dL_min=min(vals('mean_dL'), default=None), mean_dL_max=max(vals('mean_dL'), default=None),
                step_D_min=min(vals('step_D'), default=None), step_D_max=max(vals('step_D'), default=None),
                mean_dL_naive_min=min(vals('mean_dL_naive'), default=None), mean_dL_naive_max=max(vals('mean_dL_naive'), default=None),
                step_D_naive_min=min(vals('step_D_naive'), default=None), step_D_naive_max=max(vals('step_D_naive'), default=None),
                rev_dark_dropped_share_max=max(vals('rev_dark_dropped_share'), default=None))
    summ['PASS_mean'] = all(abs(v) <= 4 for v in vals('mean_dL'))
    summ['PASS_step'] = all(abs(v) <= 3 for v in vals('step_D'))
    return dict(summary=summ, frames=out)


def main():
    gs = sys.argv[1:] or ['bl', 'br', 'phone']
    res = {g: measure(g) for g in gs}
    res['_meta'] = dict(phone_occluder=PHONE_OCC, plates=PLATE_PATHS, clip='normal (fire), frames fire-1.7 ... +248.3 at 8.33 ms')
    json.dump(res, open(os.path.join(OUT, f'numbers_floor_gate_v2{("_" + TAG) if TAG else ""}.json'), 'w'), indent=1)
    for g in gs:
        print(g, json.dumps(res[g]['summary']))


if __name__ == '__main__':
    main()
