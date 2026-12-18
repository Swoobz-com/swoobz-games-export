"""S11 · Blender passes (render_s11_objects.py) -> the game's runtime layers, cropped to the SAME manifest boxes as art/s8/crop.
Usage (from preview-s11-harbour/): python _s11/post_objects_s11.py <render_dir> <out_dir>
Composition = the S8 posts (post_v2/v3/v4: above-water over an underwater tint), with three S11 changes:
  - underwater tint matched to the S11 board water (plate board water mean 119,233,242 -> submerged tint 40,140,160);
  - CONTACT SHADOW from the Cycles shadow catcher, weighted to the waterline footprint (short, soft, deep teal), so it
    falls where the plate's shadows fall (lower right);
  - REFLECTION from the mirrored-geometry render, only below the waterline and outside the object, faded over ~18 canvas px;
  - foam arcs broken with a fixed-seed noise (alpha only, same boxes).
Every layer is cropped to its manifest box; the alpha mass that would fall OUTSIDE the box is reported (must be ~0)."""
import sys, os, json, numpy as np, cv2
from PIL import Image
R, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
MAN = json.load(open('../art/s8/crop/manifest.json'))['files']
OLD = '../art/s8/v2/'                        # unchanged S8 raw foam for the boat
L = lambda p: np.array(Image.open(p).convert('RGBA')).astype(np.float32) / 255
TEAL = np.array([40, 140, 160]) / 255.0
RAFT_GAIN = 1.0           # r2: no global raft darkening; only the top face under the numeral is darkened (TOPFACE below)
SIENNA = np.array([1.0, 0.39, 0.28])          # plate burnt-wood shade ratio (jetty shade 149,58,42): G/R 0.39
def shade_grade(img, excl=None, k=0.85):
    # wood shade toward burnt sienna at the same luma: weight = wood (hue 0-50, sat > .22) x darkness (L 70 -> 170)
    C = np.clip(img[..., :3], 0, 1); u8 = (C * 255).astype(np.uint8); h = cv2.cvtColor(u8, cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    hu = h[..., 0] * 360 / 256; sat = h[..., 1] / 255; Lr = C @ np.array([.299, .587, .114])
    wood = ((hu < 50) | (hu > 345)) & (sat > 0.22) & (img[..., 3] > 0.05)
    w = wood * np.clip((170 / 255 - Lr) / (100 / 255), 0, 1) * k
    if excl is not None: w = w * (1 - np.clip(excl, 0, 1))
    tgt = Lr[..., None] * SIENNA / (SIENNA @ np.array([.299, .587, .114]))
    out = img.copy(); out[..., :3] = C * (1 - w[..., None]) + np.clip(tgt, 0, 1) * w[..., None]; return out
TOPQ = json.load(open('../art/s8/v4/out/raft_top_quads.json'))['b']['full']['canvas']
def topface(img, gain):
    m = np.zeros(img.shape[:2], np.float32); cv2.fillPoly(m, [np.array(TOPQ, np.int32)], 1.0); m = cv2.GaussianBlur(m, (0, 0), 3) * (img[..., 3] > 0.05)
    out = img.copy(); out[..., :3] = img[..., :3] * (1 - (1 - gain) * m[..., None]); return out
SHADOW_RGB = np.array([0.03, 0.22, 0.28])
report = {}
def over(top, bot):
    a = top[..., 3:] + bot[..., 3:] * (1 - top[..., 3:])
    c = (top[..., :3] * top[..., 3:] + bot[..., :3] * bot[..., 3:] * (1 - top[..., 3:])) / np.maximum(a, 1e-6)
    return np.dstack([c, a])
def underwater(full, above, k=0.42):
    ua = np.clip(full[..., 3] - above[..., 3], 0, 1); return np.dstack([full[..., :3] * 0.35 + TEAL * 0.65, ua * k])
def contact(catch, foot, k, reach=12.0, blur=3.0):
    """catch alpha weighted by distance to the waterline footprint (foot = full-render alpha>0.5)."""
    fa = foot[..., 3] if foot.ndim == 3 else foot
    d = cv2.distanceTransform((1 - (fa > 0.5)).astype(np.uint8), cv2.DIST_L2, 5)
    a = cv2.GaussianBlur(catch[..., 3] * np.exp(-d / reach), (0, 0), blur) * k
    return np.dstack([np.broadcast_to(SHADOW_RGB, a.shape + (3,)), np.clip(a, 0, 0.6)])
def reflection(mirror, full, wl_row, k=0.40, fade=18.0):
    """mirror image below the waterline, outside the object; wl_row(x) = waterline y per column (bottom of the above-water part)."""
    H, W = full.shape[:2]; Y = np.mgrid[0:H, 0:W][0].astype(np.float32)
    below = np.clip((Y - wl_row[None, :]) / 2.0, 0, 1) * np.exp(-np.clip(Y - wl_row[None, :], 0, None) / fade)
    a = mirror[..., 3] * (1 - np.clip(full[..., 3] * 1.5, 0, 1)) * below * k
    a = cv2.GaussianBlur(a, (0, 0), 1.4); rgb = cv2.GaussianBlur(mirror[..., :3], (0, 0), 1.4) * 0.62 + TEAL * 0.38
    return np.dstack([rgb, np.clip(a, 0, 0.5)])
def wl_of(above):
    a = above[..., 3] > 0.3; H, W = a.shape; wl = np.full(W, 1e4, np.float32)
    for x in range(W):
        ys = np.nonzero(a[:, x])[0]
        if len(ys): wl[x] = ys.max()
    good = wl < 1e4
    if good.any(): wl[~good] = np.interp(np.nonzero(~good)[0], np.nonzero(good)[0], wl[good])
    return cv2.GaussianBlur(wl[None, :], (0, 0), 6)[0]
def broken(foam, seed):
    n = cv2.GaussianBlur(np.random.default_rng(seed).random(foam.shape[:2]).astype(np.float32), (0, 0), 5)
    n = (n - n.min()) / (np.ptp(n) + 1e-6); f = foam.copy(); f[..., 3] *= np.clip((n - 0.30) * 2.6, 0, 1); return f
def save_crop(name, frames, edge_fade=0):
    m = MAN[name]; x, y, w, h = m['box']; tot = 0; out = 0; tiles = []; pre = None
    if edge_fade:                                   # soft window to the box edge (water-shadow layers): no hard cut where a cast shadow leaves the box
        a0 = sum(fr[..., 3].sum() for fr in frames); a0in = sum(fr[y:y + h, x:x + w, 3].sum() for fr in frames); pre = round(float(1 - a0in / max(a0, 1e-6)), 5)
        yy, xx = np.mgrid[0:frames[0].shape[0], 0:frames[0].shape[1]].astype(np.float32)
        win = np.clip(np.minimum.reduce([xx - x, x + w - 1 - xx, yy - y, y + h - 1 - yy]) / edge_fade, 0, 1)
        frames = [np.dstack([fr[..., :3], fr[..., 3] * win]) for fr in frames]
    for fr in frames:
        a = fr[..., 3]; tot += a.sum(); inside = a[y:y + h, x:x + w].sum(); out += a.sum() - inside
        tiles.append(fr[y:y + h, x:x + w])
    img = np.concatenate(tiles, 1) if len(tiles) > 1 else tiles[0]
    Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, name))
    report[name] = {'box': m['box'], 'frames': len(frames), 'alphaOutsideBoxShare': round(float(out / max(tot, 1e-6)), 5), 'spillBeforeEdgeFade': pre}
# ---------- RAFT b ----------
rb = os.path.join(R, 'raft', 'b'); fr = []
TOPFACE_GAIN = float(os.environ.get('S11_TOPFACE', '0.82'))
full0 = L(f'{rb}/break_full/000.png'); ab0 = L(f'{rb}/break_above/000.png')
wl = wl_of(ab0); shadow = contact(L(f'{rb}/catch.png'), full0, 0.55, reach=9); refl = reflection(L(f'{rb}/mirror.png'), full0, wl)
water = over(refl, shadow)
for f in range(8):
    full = L(f'{rb}/break_full/{f:03d}.png'); ab = L(f'{rb}/break_above/{f:03d}.png'); ab = shade_grade(ab); full = shade_grade(full)
    if f <= 2: ab = topface(ab, TOPFACE_GAIN)
    img = over(ab, underwater(full, ab))
    k = [1, 0.8, 0.4, 0, 0, 0, 0, 0][f]; w2 = water.copy(); w2[..., 3] *= k
    fr.append(over(img, w2))
save_crop('raft_b_idle.png', [fr[0]], edge_fade=4); save_crop('raft_b_break_strip.png', fr, edge_fade=4); save_crop('raft_b_return_strip.png', [fr[i] for i in (6, 4, 2, 1, 0)], edge_fade=4)
save_crop('raft_b_foam.png', [broken(L(f'{rb}/foam.png'), 11)])
# ---------- BOAT ----------
# boat rig untouched by the shade grade: its black sail would read as wood shade
b = os.path.join(R, 'boat'); hull = shade_grade(L(f'{b}/boat_hull.png')); rig = L(f'{b}/boat_rig.png'); idle = L(f'{b}/boat_idle.png'); bfull = L(f'{b}/_boat_full_nowater.png')
if os.environ.get('S11_TRIPO_BOAT'):
    # r3 Tripo boat: (1) the sail's skull eyes are real holes in the mesh -> fill enclosed holes with the local sail colour;
    # (2) rig pixels outside the fixed rig box (mast stub down to the deck, yard end, sail corner) move into the hull layer
    #     (inside the hull box, drawn over the hull: the rig pass already had the hull as holdout)
    a = (rig[..., 3] > 0.5).astype(np.uint8); n_, lab, st, _ = cv2.connectedComponentsWithStats(1 - a, connectivity=4)
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]).tolist())
    holes = np.isin(lab, [i for i in range(1, n_) if i not in border and st[i, 4] < 900]).astype(np.float32)
    ring = cv2.dilate(holes, np.ones((7, 7), np.uint8)) * (1 - holes) * (rig[..., 3] > 0.5)
    col = np.median(rig[..., :3][ring > 0], 0) * 0.55 if ring.sum() else np.array([0.1, 0.08, 0.08])
    hf = cv2.GaussianBlur(cv2.dilate(holes, np.ones((3, 3), np.uint8)), (0, 0), 0.8)[..., None]
    rig = np.dstack([rig[..., :3] * (1 - hf) + col * hf, np.maximum(rig[..., 3], hf[..., 0])])
    if os.environ.get('S11_SAIL_ANTHRACITE'):
        # cloth = low-saturation, darker-than-120 px of the rig (skull cream L>150, wood/rope (sat > .55 or hue-orange bright) and the
        # red patch (sat > .55) are outside it). Luma scaled so the cloth median lands at 42 (folds kept), colour -> warm anthracite
        Cr = np.clip(rig[..., :3], 0, 1) * 255; Lr = Cr @ np.array([.299, .587, .114]); hs = cv2.cvtColor(Cr.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
        cl = (rig[..., 3] > 0.05) & (Lr < 125) & (hs[..., 1] / 255 < 0.55)
        w = cv2.GaussianBlur(cl.astype(np.float32), (0, 0), 0.7) * (rig[..., 3] > 0.05)
        med = float(np.median(Lr[cl])); k = 42.0 / med
        tgtL = np.clip(Lr * k, 0, 70)[..., None]; tint = np.array([48, 44, 40], np.float32); tint = tint / (tint @ np.array([.299, .587, .114]))
        new = np.clip(tgtL * tint, 0, 255) / 255
        rig = np.dstack([rig[..., :3] * (1 - w[..., None]) + new * w[..., None], rig[..., 3]])
        report['sail'] = {'clothPx': int(cl.sum()), 'medianLumaBefore': round(med, 1), 'lumaGain': round(k, 3)}
    bx, by, bw, bh = MAN['boat_rig.png']['box']; inside = np.zeros(rig.shape[:2], np.float32); inside[by:by + bh, bx:bx + bw] = 1
    spill = np.dstack([rig[..., :3], rig[..., 3] * (1 - inside)]); hull = over(spill, hull)
    report['boat_rig_spill_to_hull'] = {'holesFilledPx': int(holes.sum()), 'rigAlphaOutsideBox_px': int((spill[..., 3] > 0.5).sum())}
save_crop('boat_hull.png', [hull]); save_crop('boat_rig.png', [rig])
glow = underwater(bfull, idle, 0.38)
hull_full = np.clip(bfull[..., 3], 0, 1)
bshadow = contact(L(f'{b}/catch.png'), np.dstack([bfull[..., :3], (bfull[..., 3] > 0.5) * (np.mgrid[0:488, 0:432][0] > 300)]), 0.55, reach=10)
brefl = reflection(L(f'{b}/mirror.png'), bfull, wl_of(hull))
save_crop('boat_water_shadow.png', [over(glow, over(brefl, bshadow))], edge_fade=10)
save_crop('boat_foam.png', [broken(L(OLD + 'boat_foam.png'), 12)])
# ---------- CHEST ----------
def fill_interior(ab, full):
    # the chest floats partly below the water plane, so its DRY interior is cut by the water holdout: holes in the above-water alpha
    # that are enclosed by the chest are filled from the full (no-holdout) render
    m = (ab[..., 3] > 0.5).astype(np.uint8); inv = 1 - m; n, lab, st, _ = cv2.connectedComponentsWithStats(inv, connectivity=4)
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]).tolist())
    holes = np.isin(lab, [i for i in range(1, n) if i not in border]).astype(np.float32)
    holes = np.clip(cv2.GaussianBlur(cv2.dilate(holes, np.ones((3, 3), np.uint8)), (0, 0), 0.8) * 1.3, 0, 1)
    out = ab.copy(); out[..., :3] = ab[..., :3] * (1 - holes[..., None]) + full[..., :3] * holes[..., None]; out[..., 3] = np.maximum(ab[..., 3], holes * full[..., 3])
    return out, float(holes.sum())
# ---------- CHEST ----------
def fill_interior(ab, full):
    # the chest floats partly below the water plane, so its DRY interior is cut by the water holdout: holes in the above-water alpha
    # that are enclosed by the chest are filled from the full (no-holdout) render
    m = (ab[..., 3] > 0.5).astype(np.uint8); inv = 1 - m; n, lab, st, _ = cv2.connectedComponentsWithStats(inv, connectivity=4)
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]).tolist())
    holes = np.isin(lab, [i for i in range(1, n) if i not in border]).astype(np.float32)
    holes = np.clip(cv2.GaussianBlur(cv2.dilate(holes, np.ones((3, 3), np.uint8)), (0, 0), 0.8) * 1.3, 0, 1)
    out = ab.copy(); out[..., :3] = ab[..., :3] * (1 - holes[..., None]) + full[..., :3] * holes[..., None]; out[..., 3] = np.maximum(ab[..., 3], holes * full[..., 3])
    return out, float(holes.sum())
GOLD_RAMP = np.array([[0.0, 120, 62, 4], [0.45, 214, 128, 8], [0.72, 253, 171, 13], [1.0, 255, 226, 130]])   # plate beach gold: mean 253,171,13, p90 255,210,40
STOPS = np.array([[0.0, 150, 95, 30], [0.55, 235, 185, 70], [1.0, 255, 245, 190]])
STOPS_LP = np.array([[0.0, 160, 90, 25], [0.55, 235, 170, 55], [1.0, 255, 235, 170]])   # r4 (artotty): warmer
def regold(img, gm):
    """keep the render's luma order: t = (L - p2) / (p98 - p2) over the gold px, 3-stop ramp, top 7 % pushed to the highlight (r2b)"""
    if gm is None or gm.sum() < 50: return img, 0
    if os.environ.get('S11_KEEP_GEMS'):   # r3 Tripo heap: gems (red / green) keep their colour; only gold-hued px get the ramp
        _h = cv2.cvtColor((np.clip(img[..., :3], 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)[..., 0] * 360 / 256
        gm = gm * ((_h > 18) & (_h < 70))
    g = cv2.GaussianBlur(gm, (0, 0), 0.6); Lg = img[..., :3] @ np.array([.299, .587, .114]); v = Lg[gm > 0.5]
    p2, p93, p98 = np.percentile(v, [4, 93, 96]); t = np.clip((Lg - p2) / max(p98 - p2, 1e-3), 0, 1) ** 1.15
    t = np.where(Lg >= p93, 1.0, t * 0.96)   # r2b: the top 7 % pushed to the highlight (desktop downscale softens peaks)
    ST = STOPS_LP if os.environ.get('S11_GOLD_LP') else STOPS
    th = np.clip(t * float(os.environ.get('S11_GOLD_TSCALE', '1.0')), 0, 1) if os.environ.get('S11_GOLD_LP') else t
    ramp = np.stack([np.interp(th, ST[:, 0], ST[:, c] / 255) for c in (1, 2, 3)], -1)
    if os.environ.get('S11_GOLD_LP'):   # keep the render's own luminance; the ramp gives hue/saturation only
        Lr_ = ramp @ np.array([.299, .587, .114]); Lt = np.clip(Lg * float(os.environ.get('S11_GOLD_GAIN', '1.0')), 0, 0.97) ** float(os.environ.get('S11_GOLD_GAMMA', '1.0'))
        if os.environ.get('S11_GOLD_CURVE'):   # r4: monotone luma curve anchored on the gold px percentiles (order kept): p50 -> a, p95 -> b
            cv_ = os.environ['S11_GOLD_CURVE'].split(','); a_, b_ = float(cv_[0]) / 255, float(cv_[1]) / 255; qb = float(cv_[2]) if len(cv_) > 2 else 95.0
            q5, q50, q95, q100 = np.percentile(v, [5, 50, qb, 100])   # q95 = the percentile that maps to b (default 95)
            Lt = np.interp(Lg, [0, q5, q50, q95, q100, 1.0], [0, q5 * a_ / q50, a_, b_, 0.97, 0.97])
        if os.environ.get('S11_GOLD_PCURVE'):   # r4: general monotone curve 'pct:luma,...' on the gold px percentiles (luma order kept)
            Ls = Lg
            if os.environ.get('S11_GOLD_LBLUR'):   # r4: select highlights on a half-blurred luma so they come in coin-sized patches (survive the desktop downscale)
                sg = float(os.environ['S11_GOLD_LBLUR']); Ls = 0.5 * Lg + 0.5 * cv2.GaussianBlur(Lg * gm, (0, 0), sg) / np.maximum(cv2.GaussianBlur(gm, (0, 0), sg), 1e-3)
            pr = [tuple(float(u) for u in x.split(':')) for x in os.environ['S11_GOLD_PCURVE'].split(',')]; qs = np.percentile(Ls[gm > 0.5], [p_ for p_, _ in pr] + [100])
            Lt = np.interp(Ls, [0] + list(qs) + [1.0], [0] + [l_ / 255 for _, l_ in pr] + [0.97, 0.97])
        if os.environ.get('S11_GOLD_TFROM_L'):   # r4: the ramp colour is the one whose own luma equals the target luma (true luma-preserving ramp)
            SL = ST[:, 1:] @ np.array([.299, .587, .114]) / 255; ramp = np.stack([np.interp(Lt, SL, ST[:, c] / 255) for c in (1, 2, 3)], -1); Lr_ = ramp @ np.array([.299, .587, .114])
        ramp = np.clip(ramp * (Lt / np.maximum(Lr_, 1e-3))[..., None], 0, 1)
    out = img.copy(); out[..., :3] = img[..., :3] * (1 - g[..., None]) + ramp * g[..., None]; return out, float(gm.sum())
def trim_glint(img, gm):
    """brass trim (hue 16-38, sat > .45, not gold): its lit top 20 % blends toward a warm-white glint (a brass highlight in this
    render is tinted orange and never passes luma ~205)"""
    C = np.clip(img[..., :3], 0, 1); h = cv2.cvtColor((C * 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); hu = h[..., 0] * 360 / 256; sat = h[..., 1] / 255
    Lg = C @ np.array([.299, .587, .114]); t = (hu > 16) & (hu < 38) & (sat > 0.45) & (img[..., 3] > 0.9) & (gm < 0.2)
    if t.sum() < 50: return img
    p85, p995 = np.percentile(Lg[t], [80, 99.0]); w = t * np.clip((Lg - p85) / max(p995 - p85, 1e-3), 0, 1) ** 1.0 * 1.0
    out = img.copy(); out[..., :3] = C * (1 - w[..., None]) + np.array([1.0, 0.97, 0.88]) * w[..., None]; return out
LIDLIFT = float(os.environ.get('S11_LIDLIFT', '1.15'))
def lidlift(img, lm):
    """lift the lit face of the lid: inside the lid mask, px above the lid's median luma x LIDLIFT (soft ramp over 25 luma)"""
    if lm is None or lm.sum() < 50: return img
    Lg = img[..., :3] @ np.array([.299, .587, .114]); med = np.median(Lg[lm > 0.5])
    w = cv2.GaussianBlur(lm, (0, 0), 0.8) * np.clip((Lg - med) / (25 / 255), 0, 1)
    out = img.copy(); out[..., :3] = np.clip(img[..., :3] * (1 + (LIDLIFT - 1) * w[..., None]), 0, 1); return out
c = os.path.join(R, 'chest'); ch = []; HEAP = None
if os.environ.get('S11_TRIPO_HEAP'):   # r3 A: the Tripo open-chest heap (rendered with the same light, registered on the chest body) fills our gold mask
    _T = L(os.environ['S11_TRIPO_HEAP']); _w = np.load(os.environ['S11_TRIPO_WARP'])
    HEAP = cv2.warpAffine(_T, _w, (432, 488), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
GMS = []
for f in range(6):
    ab = L(f'{c}/lid_above/{f:03d}.png'); full = L(f'{c}/lid_full/{f:03d}.png'); ab, nh = fill_interior(ab, full)
    gm = L(f'{c}/gold_mask/{f:03d}.png')[..., 3]; lm = L(f'{c}/lid_mask/{f:03d}.png')[..., 3]   # exact coverage passes from Blender
    if HEAP is not None:
        hm = np.clip(gm * (HEAP[..., 3] > 0.5), 0, 1); hm = cv2.GaussianBlur(hm, (0, 0), 0.7)[..., None]
        ab = np.dstack([ab[..., :3] * (1 - hm) + HEAP[..., :3] * hm, ab[..., 3:]])
    ab = shade_grade(ab, excl=gm); ab = lidlift(ab, lm); ab = trim_glint(ab, gm); ab, ng = regold(ab, gm); GMS.append(gm * (ab[..., 3] > 0.5))
    report.setdefault('chest_fix', []).append({'frame': f, 'interiorPxFilled': round(nh), 'goldPx': round(ng)})
    ch.append(over(ab, underwater(full, ab)))
save_crop('chest_closed.png', [ch[0]]); save_crop('chest_lid_open_strip.png', ch)
# measurement helper (NOT a game file): the lid strip's alpha with RGB = magenta where gold, black elsewhere
mk = [np.dstack([np.stack([g, np.zeros_like(g), g], -1), c_[..., 3]]) for g, c_ in zip(GMS, ch)]
m = MAN['chest_lid_open_strip.png']; x, y, w, h = m['box']; os.makedirs(os.path.join(OUT, '_measure'), exist_ok=True)
Image.fromarray((np.clip(np.concatenate([f_[y:y + h, x:x + w] for f_ in mk], 1), 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, '_measure', 'gold_mask_strip.png'))
full0 = L(f'{c}/lid_full/000.png'); ab0 = L(f'{c}/lid_above/000.png')
uw = np.clip(full0[..., 3] - ab0[..., 3], 0, 1); sa = np.clip(cv2.GaussianBlur(uw, (0, 0), 10) * 0.5, 0, 0.55)
base = np.dstack([np.full(sa.shape, 0.02), np.full(sa.shape, 0.20), np.full(sa.shape, 0.25), sa])
cshadow = contact(L(f'{c}/catch.png'), full0, 0.55, reach=9); crefl = reflection(L(f'{c}/mirror.png'), full0, wl_of(ab0))
save_crop('chest_water_shadow.png', [over(crefl, over(cshadow, base))], edge_fade=10)
save_crop('chest_foam.png', [broken(L('../art/s8/v4/chest/foam.png'), 13)])
json.dump(report, open(os.path.join(OUT, 'CROP-REPORT.json'), 'w'), indent=1)
for k, v in report.items(): print(k, v)
