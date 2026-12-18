"""S13-T3 · Blender passes (render_s13_set.py) + the live FX strips -> the FULL swap set, cropped to the SAME manifest boxes
as art/s8/crop (file-level drop-in). Usage (from preview-s11-harbour/): python _s11/post_s13_set.py <render_dir> <out_dir>
Boat hull / rig / water shadow / foam = the R4 recipe unchanged (post_objects_s11.py with S11_TRIPO_BOAT + S11_SAIL_ANTHRACITE);
the rig now carries the pennant skull. New here:
  - rafts a, b, c with ONE luma-driven wood grade: lit faces lifted toward the plate's honey wood, only the shade goes burnt
    sienna (Tim 2026-10-01: keep the top warm and light, no dark red-brown mass). Same grade on every break frame (no pop);
  - boat wreck strip (5 f): f0 = the intact hull + rig stack built from the two crop files (swap is pixel-identical),
    f1..f4 from the wreck passes with the same sail / hull grades;
  - FX recolour for the bright S11 water: warm-white foam + a deep-teal under-rim (pick splash, boat ripple, chest surface foam);
  - coin spray on the R4 gold ramp (luma-matched).
Chest files are NOT produced here: the R4 chest files stay byte-identical (lid table lid_geom_r4.js stays valid)."""
import sys, os, json, numpy as np, cv2
from PIL import Image
R, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
LIVE = '../art/s8/crop/'
MAN = json.load(open(LIVE + 'manifest.json'))['files']
OLD = '../art/s8/v2/'
LUM = np.array([.299, .587, .114])
L = lambda p: np.array(Image.open(p).convert('RGBA')).astype(np.float32) / 255
TEAL = np.array([40, 140, 160]) / 255.0
SIENNA = np.array([1.0, 0.39, 0.28])
SHADOW_RGB = np.array([0.03, 0.22, 0.28])
report = {}
def hsv(C):
    h = cv2.cvtColor((np.clip(C, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); return h[..., 0] * 360 / 256, h[..., 1] / 255
def shade_grade(img, excl=None, k=0.85):          # R4 (boat hull, wreck hull): wood shade -> burnt sienna at the same luma
    C = np.clip(img[..., :3], 0, 1); hu, sat = hsv(C); Lr = C @ LUM
    wood = ((hu < 50) | (hu > 345)) & (sat > 0.22) & (img[..., 3] > 0.05)
    w = wood * np.clip((170 / 255 - Lr) / (100 / 255), 0, 1) * k
    if excl is not None: w = w * (1 - np.clip(excl, 0, 1))
    tgt = Lr[..., None] * SIENNA / (SIENNA @ LUM)
    out = img.copy(); out[..., :3] = C * (1 - w[..., None]) + np.clip(tgt, 0, 1) * w[..., None]; return out
# raft grade: one luma-driven curve. shade (L < S0) -> sienna with weight k; lit (L > L0..L1) -> honey lift (per-channel gain)
RAFT = dict(k=float(os.environ.get('S13_RAFT_K', '0.55')), s0=105.0, s1=60.0, l0=88.0, l1=118.0,
            gain=[float(v) for v in os.environ.get('S13_RAFT_GAIN', '1.13,1.22,1.20').split(',')])
def raft_grade(img):
    C = np.clip(img[..., :3], 0, 1); hu, sat = hsv(C); Lr = (C @ LUM) * 255
    wood = (((hu < 50) | (hu > 345)) & (sat > 0.22) & (img[..., 3] > 0.05)).astype(np.float32)
    ws = wood * np.clip((RAFT['s0'] - Lr) / (RAFT['s0'] - RAFT['s1']), 0, 1) * RAFT['k']
    tgt = (Lr / 255)[..., None] * SIENNA / (SIENNA @ LUM)
    out = C * (1 - ws[..., None]) + np.clip(tgt, 0, 1) * ws[..., None]
    t = np.clip((Lr - RAFT['l0']) / (RAFT['l1'] - RAFT['l0']), 0, 1); wl = wood * t * t * (3 - 2 * t) * np.clip((165.0 - Lr) / 25.0, 0, 1)   # no lift on px that are already pale (raft b's worn log end)
    g = 1 + (np.array(RAFT['gain']) - 1) * wl[..., None]
    o = img.copy(); o[..., :3] = np.clip(out * g, 0, 1); return o
def over(top, bot):
    a = top[..., 3:] + bot[..., 3:] * (1 - top[..., 3:])
    c = (top[..., :3] * top[..., 3:] + bot[..., :3] * bot[..., 3:] * (1 - top[..., 3:])) / np.maximum(a, 1e-6)
    return np.dstack([c, a])
def underwater(full, above, k=0.42):
    ua = np.clip(full[..., 3] - above[..., 3], 0, 1); return np.dstack([full[..., :3] * 0.35 + TEAL * 0.65, ua * k])
def contact(catch, foot, k, reach=12.0, blur=3.0):
    fa = foot[..., 3] if foot.ndim == 3 else foot
    d = cv2.distanceTransform((1 - (fa > 0.5)).astype(np.uint8), cv2.DIST_L2, 5)
    a = cv2.GaussianBlur(catch[..., 3] * np.exp(-d / reach), (0, 0), blur) * k
    return np.dstack([np.broadcast_to(SHADOW_RGB, a.shape + (3,)), np.clip(a, 0, 0.6)])
def reflection(mirror, full, wl_row, k=0.40, fade=18.0):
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
def to_u8(img): return (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)
def save_crop(name, frames, edge_fade=0, box=None):
    x, y, w, h = box or MAN[name]['box']; tot = 0; out = 0; tiles = []; pre = None
    if edge_fade:
        a0 = sum(fr[..., 3].sum() for fr in frames); a0in = sum(fr[y:y + h, x:x + w, 3].sum() for fr in frames); pre = round(float(1 - a0in / max(a0, 1e-6)), 5)
        yy, xx = np.mgrid[0:frames[0].shape[0], 0:frames[0].shape[1]].astype(np.float32)
        win = np.clip(np.minimum.reduce([xx - x, x + w - 1 - xx, yy - y, y + h - 1 - yy]) / edge_fade, 0, 1)
        frames = [np.dstack([fr[..., :3], fr[..., 3] * win]) for fr in frames]
    for fr in frames:
        a = fr[..., 3]; tot += a.sum(); inside = a[y:y + h, x:x + w].sum(); out += a.sum() - inside
        tiles.append(fr[y:y + h, x:x + w])
    img = np.concatenate(tiles, 1) if len(tiles) > 1 else tiles[0]
    Image.fromarray(to_u8(img)).save(os.path.join(OUT, name))
    report[name] = {'box': [x, y, w, h], 'frames': len(frames), 'alphaOutsideBoxShare': round(float(out / max(tot, 1e-6)), 5), 'spillBeforeEdgeFade': pre}
def on_canvas(path, box):
    a = L(path); c = np.zeros((488, 432, 4), np.float32); x, y, w, h = box; c[y:y + h, x:x + w] = a; return c

# ---------- RAFTS a, b, c ----------
# r2 (verotty MINOR-1/2): the idle sprite and break f0 are ONE image over the whole canvas. The water layer (reflection + contact
# shadow) is windowed to the IDLE box on every frame, f0 of the strip IS the idle canvas (no second fade), frames >= 1 get the
# strip-box fade. WFADE = the water layer's alpha per frame.
SEED = {'a': 14, 'b': 11, 'c': 15}
WFADE = [float(v) for v in os.environ.get('S13_RAFT_WFADE', '1,0.9,0.5,0.15,0,0,0,0').split(',')]
WDIP = float(os.environ.get('S13_RAFT_WDIP', '3.0'))
def boxwin(box, fade):
    x, y, w, h = box; yy, xx = np.mgrid[0:488, 0:432].astype(np.float32)
    return np.clip(np.minimum.reduce([xx - x, x + w - 1 - xx, yy - y, y + h - 1 - yy]) / fade, 0, 1)
def save_strip_exact(name, frames, first_exact):
    """frames[0] is written as is when first_exact (it already carries the idle window); the others get the 4 px strip-box fade"""
    x, y, w, h = MAN[name]['box']; win = boxwin(MAN[name]['box'], 4.0); tiles = []; tot = out = 0
    for k, fr in enumerate(frames):
        f_ = fr if (first_exact and k == 0) else np.dstack([fr[..., :3], fr[..., 3] * win])
        a = f_[..., 3]; tot += a.sum(); out += a.sum() - a[y:y + h, x:x + w].sum(); tiles.append(f_[y:y + h, x:x + w])
    Image.fromarray(to_u8(np.concatenate(tiles, 1))).save(os.path.join(OUT, name))
    report[name] = {'box': [x, y, w, h], 'frames': len(frames), 'alphaOutsideBoxShare': round(float(out / max(tot, 1e-6)), 5), 'f0': 'idle canvas (exact)' if first_exact else 'strip-box fade'}
for v in 'abc':
    rb = os.path.join(R, 'raft', v); fr = []; ibox = MAN[f'raft_{v}_idle.png']['box']; iw = boxwin(ibox, 4.0)
    full0 = L(f'{rb}/break_full/000.png'); ab0 = L(f'{rb}/break_above/000.png')
    wl = wl_of(ab0); shadow = contact(L(f'{rb}/catch.png'), full0, 0.55, reach=9); refl = reflection(L(f'{rb}/mirror.png'), full0, wl)
    water = over(refl, shadow); water[..., 3] *= iw
    for f in range(8):
        full = raft_grade(L(f'{rb}/break_full/{f:03d}.png')); ab = raft_grade(L(f'{rb}/break_above/{f:03d}.png'))
        img = over(ab, underwater(full, ab))
        w2 = water.copy(); w2[..., 3] *= WFADE[f]
        if f >= 1:   # the contact shadow / reflection ride the dip of the logs (f1: -0.018 world z = WDIP canvas px), else the shadow px above the top edge stay put and the frame's centroid lags the live step
            w2 = cv2.warpAffine(w2, np.float32([[1, 0, 0], [0, 1, WDIP]]), (432, 488), flags=cv2.INTER_LINEAR)
        fr.append(over(img, w2))
    idle = np.dstack([fr[0][..., :3], fr[0][..., 3] * iw]); fr[0] = idle      # THE idle image; break f0 and return f4 are this canvas
    save_crop(f'raft_{v}_idle.png', [idle]); save_strip_exact(f'raft_{v}_break_strip.png', fr, True)
    # raft_<v>_return_strip.png: in the folder, never requested by the game (the return plays the break strip); frames 6,4,2,1,0
    x, y, w, h = MAN[f'raft_{v}_return_strip.png']['box']; rw = boxwin(MAN[f'raft_{v}_break_strip.png']['box'], 4.0)
    rt = [np.dstack([fr[i][..., :3], fr[i][..., 3] * (1 if i == 0 else rw)]) for i in (6, 4, 2, 1, 0)]
    Image.fromarray(to_u8(np.concatenate([t[y:y + h, x:x + w] for t in rt], 1))).save(os.path.join(OUT, f'raft_{v}_return_strip.png'))
    foam = L(f'{rb}/foam.png')
    if v == 'a':   # S8 defect kept out: the loose rope end (a CURVE object) rendered into the foam pass -> keep only the white foam px
        hu, sat = hsv(foam[..., :3]); foam[..., 3] *= ((sat < 0.25) & (foam[..., :3] @ LUM > 0.6)).astype(np.float32)
    save_crop(f'raft_{v}_foam.png', [broken(foam, SEED[v])])
if os.environ.get('S13_ONLY') == 'rafts':
    json.dump(report, open(os.path.join(OUT, 'CROP-REPORT-S13.json'), 'w'), indent=1); print('rafts only ->', OUT); sys.exit(0)

# ---------- BOAT (R4 recipe; rig + skull) ----------
b = os.path.join(R, 'boat'); hull = shade_grade(L(f'{b}/boat_hull.png')); rig = L(f'{b}/boat_rig.png'); idle = L(f'{b}/boat_idle.png'); bfull = L(f'{b}/_boat_full_nowater.png')
def fill_holes(img, alpha_src, need=None):
    """enclosed holes (< 900 px) of alpha_src (the sail's skull eyes are real holes in the mesh) filled with the local dark sail colour"""
    a = (alpha_src > 0.5).astype(np.uint8); n_, lab, st, _ = cv2.connectedComponentsWithStats(1 - a, connectivity=4)
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]).tolist())
    ids = [i for i in range(1, n_) if i not in border and st[i, 4] < 900]
    if need is not None:   # only holes whose ring is mostly covered in this image (above-water pass: hole must be above water)
        keep = []
        for i in ids:
            hm = (lab == i).astype(np.uint8); ring = cv2.dilate(hm, np.ones((5, 5), np.uint8)) - hm
            if (need[ring > 0] > 0.5).mean() > 0.7: keep.append(i)
        ids = keep
    holes = np.isin(lab, ids).astype(np.float32)
    ring = cv2.dilate(holes, np.ones((7, 7), np.uint8)) * (1 - holes) * (img[..., 3] > 0.5)
    col = np.median(img[..., :3][ring > 0], 0) * 0.55 if ring.sum() else np.array([0.1, 0.08, 0.08])
    hf = cv2.GaussianBlur(cv2.dilate(holes, np.ones((3, 3), np.uint8)), (0, 0), 0.8)[..., None]
    return np.dstack([img[..., :3] * (1 - hf) + col * hf, np.maximum(img[..., 3], hf[..., 0])]), int(holes.sum())
ANTH_K = None
def anthracite(img, region=None):
    """sail cloth (low-sat, L < 125) -> warm anthracite, luma x k (k from the idle rig: cloth median -> 42), folds kept"""
    global ANTH_K
    Cr = np.clip(img[..., :3], 0, 1) * 255; Lr = Cr @ LUM; hs = cv2.cvtColor(Cr.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    cl = (img[..., 3] > 0.05) & (Lr < 125) & (hs[..., 1] / 255 < 0.55)
    if region is not None: cl = cl & (region > 0.05)
    w = cv2.GaussianBlur(cl.astype(np.float32), (0, 0), 0.7) * (img[..., 3] > 0.05)
    if region is not None: w = w * np.clip(cv2.GaussianBlur(region, (0, 0), 0.7) * 1.5, 0, 1)
    if ANTH_K is None:
        med = float(np.median(Lr[cl])); ANTH_K = 42.0 / med; report['sail'] = {'clothPx': int(cl.sum()), 'medianLumaBefore': round(med, 1), 'lumaGain': round(ANTH_K, 3)}
    tgtL = np.clip(Lr * ANTH_K, 0, 70)[..., None]; tint = np.array([48, 44, 40], np.float32); tint = tint / (tint @ LUM)
    new = np.clip(tgtL * tint, 0, 255) / 255
    return np.dstack([img[..., :3] * (1 - w[..., None]) + new * w[..., None], img[..., 3]])
rig, nh = fill_holes(rig, rig[..., 3]); rig = anthracite(rig)
bx, by, bw, bh = MAN['boat_rig.png']['box']; inside = np.zeros(rig.shape[:2], np.float32); inside[by:by + bh, bx:bx + bw] = 1
spill = np.dstack([rig[..., :3], rig[..., 3] * (1 - inside)]); hull = over(spill, hull)
report['boat_rig_spill_to_hull'] = {'holesFilledPx': nh, 'rigAlphaOutsideBox_px': int((spill[..., 3] > 0.5).sum())}
sk = L(f'{b}/skull_mask.png')[..., 3]; ys, xs = np.nonzero(sk > 0.5)
report['pennant_skull'] = {'px': int((sk > 0.5).sum()), 'bboxCanvas': [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())], 'insideRigBox': bool(xs.min() >= bx and xs.max() < bx + bw and ys.min() >= by and ys.max() < by + bh)}
save_crop('boat_hull.png', [hull]); save_crop('boat_rig.png', [rig])
glow = underwater(bfull, idle, 0.38)
bshadow = contact(L(f'{b}/catch.png'), np.dstack([bfull[..., :3], (bfull[..., 3] > 0.5) * (np.mgrid[0:488, 0:432][0] > 300)]), 0.55, reach=10)
brefl = reflection(L(f'{b}/mirror.png'), bfull, wl_of(hull))
save_crop('boat_water_shadow.png', [over(glow, over(brefl, bshadow))], edge_fade=10)
save_crop('boat_foam.png', [broken(L(OLD + 'boat_foam.png'), 12)])

# ---------- BOAT WRECK (5 f) ----------
# f0 = exactly what the two runtime layers draw (8-bit crops put back on the canvas)
stack = over(on_canvas(os.path.join(OUT, 'boat_rig.png'), MAN['boat_rig.png']['box']), on_canvas(os.path.join(OUT, 'boat_hull.png'), MAN['boat_hull.png']['box']))
wr = [stack]; wk = os.path.join(R, 'wreck'); wrep = []
for f in range(1, 5):
    ab = L(f'{wk}/above/{f:03d}.png'); full = L(f'{wk}/full/{f:03d}.png'); rm = L(f'{wk}/rigmask/{f:03d}.png')[..., 3]
    full, n1 = fill_holes(full, rm); ab, n2 = fill_holes(ab, rm, need=ab[..., 3])
    full = shade_grade(anthracite(full, rm), excl=rm); ab = shade_grade(anthracite(ab, rm), excl=rm)
    wr.append(over(ab, underwater(full, ab))); wrep.append({'f': f, 'holesFull': n1, 'holesAbove': n2, 'abovePx': int((ab[..., 3] > 0.5).sum()), 'fullPx': int((full[..., 3] > 0.5).sum())})
# f1..f4: the sunk ghost may reach the canvas bottom / a plank the box side -> 14 px soft window on those frames only (f0 stays the exact stack)
wx, wy, ww, wh = MAN['boat_wreck_strip.png']['box']; yy, xx = np.mgrid[0:488, 0:432].astype(np.float32)
win = np.clip(np.minimum.reduce([xx - wx, wx + ww - 1 - xx, wy + wh - 1 - yy]) / 14.0, 0, 1)
wr = [wr[0]] + [np.dstack([f_[..., :3], f_[..., 3] * win]) for f_ in wr[1:]]
save_crop('boat_wreck_strip.png', wr); report['wreck_frames'] = wrep
bi = MAN['boat_idle.png']['box']; save_crop('boat_idle.png', [stack], box=bi)   # not a runtime file (manifest runtime:false); kept in step

# ---------- FX recolour for the S11 water (board water 120,228,244) ----------
CREST = np.array([255, 255, 250]) / 255.0; RIM = np.array([36, 168, 200]) / 255.0
def fx_recolor(src, frames, rim_a=0.75, sig=2.4, gain=1.5, cut=None, crest=CREST):
    """white crest kept (alpha = live); a deeper-water trough OUTSIDE the crest on every side:
    halo = clip(G(alpha, sig) * gain - alpha, 0, 1) * rim_a. Isotropic (the alpha centroid stays put) and never under the
    white (semi-transparent white over a dark rim nets out to the water's own luma).
    cut(i, alpha, x0, y0) -> keep-mask in [0,1] (frame i, strip-box origin on the canvas): water FX never draw over the object."""
    a = L(LIVE + src); H, W = a.shape[:2]; fw = W // frames; out = np.zeros_like(a); x0, y0 = MAN[src]['box'][:2]; removed = []
    for i in range(frames):
        t = a[:, i * fw:(i + 1) * fw]; al = t[..., 3]
        if cut is not None:
            keep = cut(i, al, x0, y0); removed.append(round(float((al * (1 - keep)).sum() / max(al.sum(), 1e-6)), 3)); al = al * keep
        sh = np.clip(cv2.GaussianBlur(al, (0, 0), sig) * gain - al, 0, 1) * rim_a
        if cut is not None: sh = sh * keep
        yy, xx = np.mgrid[0:H, 0:fw].astype(np.float32); win = np.clip(np.minimum.reduce([xx, fw - 1 - xx, yy, H - 1 - yy]) / 2.0, 0, 1); sh = sh * win
        top = np.dstack([np.broadcast_to(crest, al.shape + (3,)), al]); bot = np.dstack([np.broadcast_to(RIM, al.shape + (3,)), sh])
        out[:, i * fw:(i + 1) * fw] = over(top, bot)
    Image.fromarray(to_u8(out)).save(os.path.join(OUT, src))
    report[src] = {'frames': frames, 'size': [W, H], 'recolour': 'crest %d,%d,%d (alpha = live) + a deeper-water trough 36,168,200 outside it: clip(G(a, %.1f) x %.1f - a) x %.2f' % (*[int(round(c * 255)) for c in crest], sig, gain, rim_a), 'alphaShareRemovedPerFrame': removed}
# r2 (artotty fix 3): pick splash f1-f4 never over the hull (hull layer at rest, opaque silhouette, 1.5 px soft edge; droplets in front of the sail stay)
BOATSIL = np.clip(cv2.GaussianBlur((hull[..., 3] > 0.5).astype(np.float32), (0, 0), 1.5) * 1.6 - 0.3, 0, 1)
def cut_splash(i, al, x0, y0):
    if i < 1 or i > 4: return np.ones_like(al)      # f0 = the contact flash under the landing boat, left as is
    return 1 - BOATSIL[y0:y0 + al.shape[0], x0:x0 + al.shape[1]]
# r2 (artotty fix 1, BLOCKING): chest surface foam. The live strip is a closed ellipse SMALLER than the chest, drawn over its front
# (even its "front arc" lies on dry wood), and the strip box (y 337-448) has no room for a ring around the chest. Re-authored as
# foam that LEAVES THE WATERLINE: offset curves of the closed chest's opaque silhouette, only on the water side (below the
# waterline of each column), moving out 3 -> 23 px while fading with the live strip's own envelope. Nothing inside the silhouette.
def make_sfoam(name='chest_surface_foam_strip.png', frames=6):
    c0 = on_canvas(os.path.join(os.environ.get('S13_CHEST_DIR', 'art/s11/objects/crop'), 'chest_closed.png'), MAN['chest_closed.png']['box'])
    sil = c0[..., 3] > 0.9; x, y, w, h = MAN[name]['box']
    dist = cv2.distanceTransform((~sil).astype(np.uint8), cv2.DIST_L2, 5)
    cols = np.nonzero(sil.any(0))[0]; wl = np.full(432, np.nan, np.float32)
    for cx_ in cols: wl[cx_] = np.nonzero(sil[:, cx_])[0].max()
    wl[:cols.min()] = wl[cols.min()]; wl[cols.max() + 1:] = wl[cols.max()]
    wl = cv2.GaussianBlur(cv2.dilate(wl[None, :], np.ones((1, 61), np.uint8)), (0, 0), 4)[0]      # running max 61 px: the lid's overhang columns take the base waterline
    yy, xx = np.mgrid[0:488, 0:432].astype(np.float32)
    water = np.clip((yy - (wl[None, :] - 6.0)) / 4.0, 0, 1) * (~sil)                       # below the waterline of this column, outside the chest
    side = np.clip(1 - np.maximum(cols.min() - xx, xx - cols.max()) / 26.0, 0, 1)             # wisps die out 26 px beside the chest
    win = np.clip(np.minimum.reduce([xx - x, x + w - 1 - xx, yy - y, y + h - 1 - yy]) / 3.0, 0, 1)
    live = L(LIVE + name); fw = live.shape[1] // frames; env = [float(live[:, i * fw:(i + 1) * fw, 3].max()) for i in range(frames)]
    tiles = []; rep = []
    for f in range(frames):
        u = f / (frames - 1.0); d = 3.0 + 20.0 * u
        ring = np.exp(-((dist - d) / 2.6) ** 2); sheet = np.exp(-dist / 5.0) * 0.30 * (1 - u) ** 2
        al = np.clip(np.maximum(ring, sheet), 0, 1) * env[f] * water * side * win
        sh = np.clip(cv2.GaussianBlur(al, (0, 0), 2.4) * 1.5 - al, 0, 1) * 0.75 * (~sil) * win
        o = over(np.dstack([np.broadcast_to(CREST, al.shape + (3,)), al]), np.dstack([np.broadcast_to(RIM, al.shape + (3,)), sh]))
        tiles.append(o[y:y + h, x:x + w]); rep.append({'f': f, 'offsetPx': round(d, 1), 'peakAlpha': round(float(al.max()), 3), 'alphaInsideChestSilhouette': round(float((o[..., 3] * sil).sum()), 3)})
    Image.fromarray(to_u8(np.concatenate(tiles, 1))).save(os.path.join(OUT, name))
    report[name] = {'frames': frames, 'box': [x, y, w, h], 're-authored': 'offset curves of the closed-chest waterline (3 -> 23 px), live per-frame peak alpha kept', 'perFrame': rep}
fx_recolor('pick_splash_strip.png', 6, cut=cut_splash); make_sfoam()
fx_recolor('boat_ripple.png', 1, rim_a=float(os.environ.get('S13_RIPPLE_RIM', '0.40')), crest=np.array([239, 249, 246]) / 255.0)

# ---------- COIN SPRAY on the R4 gold ramp ----------
ST = np.array([[160, 90, 25], [235, 170, 55], [255, 235, 170]], np.float32) / 255
def regold_coins(src, dst):
    a = L(src); m = a[..., 3] > 0.5; Lg = a[..., :3] @ LUM
    qs = np.percentile(Lg[m], [2, 50, 90, 99.5]); Lt = np.interp(Lg, [0] + list(qs) + [1.0], [0, 72 / 255, 152 / 255, 225 / 255, 250 / 255, 250 / 255])
    SL = ST @ LUM; ramp = np.stack([np.interp(Lt, SL, ST[:, c]) for c in range(3)], -1); Lr_ = ramp @ LUM
    ramp = np.clip(ramp * (Lt / np.maximum(Lr_, 1e-3))[..., None], 0, 1)
    o = a.copy(); o[..., :3] = ramp; Image.fromarray(to_u8(o)).save(dst)
    report[os.path.basename(dst)] = {'size': list(a.shape[1::-1]), 'ramp': '160,90,25 / 235,170,55 / 255,235,170 (luma-matched), luma curve p2 72 / p50 152 / p90 225 / p99.5 250'}
regold_coins('../art/r3/deck/chest_coins.png', os.path.join(OUT, 'chest_coins.png'))
json.dump(report, open(os.path.join(OUT, 'CROP-REPORT-S13.json'), 'w'), indent=1)
for k, v in report.items(): print(k, v)
