"""isolated-r3/build-isolated-r3.py -- final bounded ROI-only correction (codotty, 2026-09-29).

    set PYTHONDONTWRITEBYTECODE=1, then  python isolated-r3/build-isolated-r3.py [assets] [roots] [orb] [wisps] [hotspot] [clips]

Imports build-cave-life-r2.py (-> r1 -> r3 preview) READ-ONLY; all output under isolated-r3/. Patches, in the r2 namespace only:
  roots    per-stem origin: height is measured from each component's OWN bottom; s = 0 on the saved anchor pixels.
  orb/caps rigid pieces are drawn as separate sprites (source RGBA x piece weight) translated as a whole; only the rest is warped.
  steam    P1 = 3 discrete wisps (spawn every 1.7 s, 7 px/s, fade out 22-35 px above the vent, texture fixed to the wisp).
  hotspot  after sRGB + uint8 quantisation: a source hotspot pixel outside the moved opaque rock body that a new layer made brighter than
           still + 0.7 L*, or shifted by dE76 > 6 without darkening, gets the exact same-clock baseline pixel back (counted, per pixel).
"""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
import json, math, time, hashlib, importlib.util, subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage.graph import MCP_Geometric

ISO = Path(__file__).resolve().parent
WORK = ISO.parent
_argv = list(sys.argv); sys.argv = ['x']
_s = importlib.util.spec_from_file_location('cave2', WORK / 'build-cave-life-r2.py')
X = importlib.util.module_from_spec(_s); sys.modules['cave2'] = X; _s.loader.exec_module(X)
sys.argv = _argv
C, M1, B2 = X.C, X.M1, X.B2
for d in ('reuse', 'masks', 'plates', 'evidence', 'frames'):
    (ISO / d).mkdir(exist_ok=True)
B2.BUILD = B2.FRAMES = B2.VIDEO = B2.IMGD = ISO / 'reuse'
M1.BUILD = M1.FRAMES = M1.VIDEO = M1.IMGD = ISO / 'reuse'
B2.LOG = M1.LOG = ISO / 'reuse' / 'reused-helpers.log'
C.LOG = ISO / 'LOG.md'
X.BUILD = X.MASKS = X.PLATES = X.PROOF = X.FRAMES = X.STILLS = ISO / 'reuse'
C.BUILD = C.MASKS = C.PLATES = C.PROOF = C.FRAMES = C.STILLS = ISO / 'reuse'
EVD = ISO / 'evidence'
lab_of, rgb_safe, smoothstep, disk = C.lab_of, C.rgb_safe, C.smoothstep, C.disk
log, stop_check = C.log, C.stop_check
PHI = M1.PHI
R2F = {k: getattr(X, k) for k in ('segment_plants', 'render_fungus2', 'plume_alpha2')}


def u8(a):
    return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)


def zoom(a8, s):
    im = Image.fromarray(a8)
    return im.resize((im.width * s, im.height * s), Image.NEAREST)


def L8(img8):
    return lab_of(img8.astype(np.float64) / 255)[..., 0]


# ================================================================== 1 roots: per-stem origin
def segment_plants3(A, kind):
    core = A.core
    H, W_ = core.shape
    yy = np.arange(H)[:, None] * np.ones((1, W_))
    lbl, n = ndimage.label(core, np.ones((3, 3)))
    bottoms = ndimage.maximum(yy, lbl, range(1, n + 1)) if n else []
    bmap = np.zeros(core.shape)
    for j, b in zip(range(1, n + 1), bottoms):
        bmap[lbl == j] = b
    gb = max(bottoms) if n else 0
    anch = np.zeros_like(core); riders = []
    for j, b in zip(range(1, n + 1), bottoms):
        if kind == 'vertical' and b < gb - 10:
            riders.append(j); continue
        anch |= (lbl == j) & (yy >= b - 1)                         # each component's OWN bottom 2 rows
    al, na = ndimage.label(ndimage.binary_dilation(anch, np.ones((1, 2))) & core, np.ones((3, 3)))
    seed_row = None
    if kind == 'vertical':
        best = (0, None)
        for r in range(int(gb) - 12, int(gb) - 2):
            rl, rn = ndimage.label(core[r])
            if rn > best[0]:
                best = (rn, r)
        if best[1] is not None and best[0] > na:
            seed_row = best[1]
            rl, rn = ndimage.label(core[seed_row])
            al = np.zeros(core.shape, int); al[seed_row] = rl; na = rn
    stem_id = np.zeros(core.shape, int); geo = np.full(core.shape, np.inf)
    cost = np.where(core, 1.0, 1e6)
    for i in range(1, na + 1):
        g, _ = MCP_Geometric(cost, fully_connected=True).find_costs(list(zip(*np.nonzero(al == i))))
        better = core & (g < geo)
        geo = np.where(better, g, geo); stem_id = np.where(better, i, stem_id)
    anchored = core & np.isfinite(geo) & (geo < 1e5)
    if seed_row is not None:
        r = seed_row
        # r2 BUG (triage): below the seed row the height was gb - y (GROUP bottom). Now: each STEM's own bottom b_i, and the
        # anchors are that stem's own bottom 2 rows.
        smap = np.zeros(core.shape)
        anch = np.zeros_like(core)
        for i in range(1, na + 1):
            m = anchored & (stem_id == i)
            if not m.any():
                continue
            b_i = float(yy[m].max())
            smap[m] = b_i
            anch |= m & (yy >= b_i - 1)
        for j in riders:
            anch &= ~(lbl == j)
        geo = np.where(anchored & (yy <= r), geo + np.maximum(0.0, smap - r), geo)
        geo = np.where(anchored & (yy > r), np.maximum(0.0, smap - yy), geo)
    geo = np.where(anch, 0.0, geo)                                  # the saved anchor pixels never move
    rad = 2 if kind == 'vertical' else 3
    thick = ndimage.binary_opening(core, disk(rad)) & anchored
    pl, npc = ndimage.label(thick, np.ones((3, 3)))
    if kind != 'vertical':
        # stacked orbs touch after the opening: split them at their necks (watershed on the distance map, one seed per orb)
        from skimage.segmentation import watershed
        from skimage.feature import peak_local_max
        dm = ndimage.distance_transform_edt(thick)
        pk = peak_local_max(dm, min_distance=5, threshold_abs=3.0, labels=pl)
        mk = np.zeros(core.shape, int)
        for q, (py_, px_) in enumerate(pk, 1):
            mk[py_, px_] = q
        pl = watershed(-dm, mk, mask=thick)
        npc = int(pl.max())
        # grow every orb back to its FULL painted outline (beak/notch included): core pixels within 4 px of an orb join the nearest orb
        near_d = ndimage.distance_transform_edt(pl == 0)
        pl = watershed(near_d, pl, mask=core & (near_d <= 4))
    h_stem = np.ones(na + 1)
    for i in range(1, na + 1):
        m = anchored & (stem_id == i)
        h_stem[i] = max(float(geo[m].max()) if m.any() else 1.0, 4.0)
    pieces = []
    for p in range(1, npc + 1):
        m = pl == p
        if m.sum() < (8 if kind == 'vertical' else 30):
            continue
        ids, cnt = np.unique(stem_id[m], return_counts=True)
        sid = int(ids[np.argmax(cnt)])
        gmin = float(geo[m].min())
        pieces.append((m, sid, gmin))
        if kind == 'vertical':
            h_stem[sid] = min(h_stem[sid], max(gmin, 4.0))
    s = np.zeros(core.shape); ph = np.zeros(core.shape)
    phases = {i: 1.6 * (((i * PHI) % 1.0) - 0.5) for i in range(1, na + 1)}
    hs = h_stem if kind == 'vertical' else np.maximum(h_stem, 30.0)
    for i in range(1, na + 1):
        m = anchored & (stem_id == i)
        s = np.where(m, np.clip(geo / hs[i], 0, 1), s); ph = np.where(m, phases[i], ph)
    for m, sid, gmin in pieces:
        s = np.where(m, min(1.0, gmin / hs[sid]), s); ph = np.where(m, phases[sid], ph)
    if riders:
        _, (iy, ix) = ndimage.distance_transform_edt(~anchored, return_indices=True)
        for j in riders:
            m = lbl == j
            ry, rx = np.unravel_index(np.argmax(np.where(m, yy, -1)), m.shape)
            s = np.where(m, s[iy[ry, rx], ix[ry, rx]], s); ph = np.where(m, ph[iy[ry, rx], ix[ry, rx]], ph)
    s = np.where(anch, 0.0, s)
    seg = anchored | np.isin(lbl, riders)
    _, (iy, ix) = ndimage.distance_transform_edt(~seg, return_indices=True)
    A.s = s[iy, ix]; A.phi = ph[iy, ix]
    A.s = np.where(anch, 0.0, A.s)
    A.stem_id = np.where(seg, stem_id, 0)[iy, ix] * 1
    A.pieces = [(m, sid) for m, sid, _ in pieces]
    A.n_stems = na; A.phases = phases; A.anchors = anch & core; A.seg = seg
    A.stem_anchor = np.where(A.anchors, stem_id, 0)
    # rigid piece weights: 1 on the piece and 1 px beyond, fading to 0 at 3.5 px; overlapping pixels go to the nearest piece
    A.piece_w = []
    if pieces:
        lab_p = np.zeros(core.shape, int)
        for q, (m, sid, _) in enumerate(pieces, 1):
            lab_p[m] = q
        dist, (iy2, ix2) = ndimage.distance_transform_edt(lab_p == 0, return_indices=True)
        near = lab_p[iy2, ix2]
        for q, (m, sid, _) in enumerate(pieces, 1):
            w = np.clip(1.0 - (dist - 1.0) / 2.5, 0, 1) * (near == q) * (A.a > 0.003) * ~ndimage.binary_dilation(A.anchors, iterations=1)
            A.piece_w.append((w, m))


def render_fungus3(A, t_ms, under, amp=None, plate=None):
    dx, dy = X.fungus_disp2(A, t_ms, amp)
    H, W_ = A.a.shape
    yy, xx = np.mgrid[0:H, 0:W_].astype(np.float64)
    wsum = np.zeros(A.a.shape)
    for w, m in A.piece_w:
        wsum += w
    wrest = np.clip(1 - wsum, 0, 1)
    ex, ey = dx.copy(), dy.copy()
    for _ in range(2):
        co = np.stack([yy - ey, xx - ex])
        ex = ndimage.map_coordinates(dx, co, order=0, mode='nearest'); ey = ndimage.map_coordinates(dy, co, order=0, mode='nearest')
    co = np.stack([yy - ey, xx - ex])
    ar = A.a * wrest
    pa = ndimage.map_coordinates(ar, co, order=1, mode='constant', cval=0.0)
    pf = np.stack([ndimage.map_coordinates(A.F[..., c] * ar, co, order=1, mode='constant', cval=0.0) for c in range(3)], -1)
    A.last_piece_shift = []
    for w, m in A.piece_w:                                          # rigid: the whole piece sprite translated by its attachment displacement
        ys, xs = np.nonzero(m)
        sx, sy = float(dx[ys, xs].mean()), float(dy[ys, xs].mean())
        aw = A.a * w
        pa += ndimage.shift(aw, (sy, sx), order=1, mode='constant', cval=0.0)
        pf += np.stack([ndimage.shift(A.F[..., c] * aw, (sy, sx), order=1, mode='constant', cval=0.0) for c in range(3)], -1)
        A.last_piece_shift.append((sx, sy))
    sc = 1.0 / np.maximum(1.0, pa)                                  # where a moved piece overlaps a differently moved neighbour: no additive overshoot
    pa = pa * sc; pf = pf * sc[..., None]
    return under * (1 - pa[..., None]) + pf, pa


# ================================================================== 3 steam: three discrete wisps
WISP = dict(spawn_ms=1700.0, life_ms=5000.0, v=7.0, a0=0.55, sig0=(3.0, 2.4), sig_k=(0.12, 0.08), sway=0.12, sway_ms=4000.0,
            fade_h=(22.0, 35.0), start=(1331.0, 90.0), lean=0.05)


def wisp_states(t_ms):
    P = WISP
    out = []
    first = int(math.floor((t_ms - P['life_ms']) / P['spawn_ms'])) - 1
    for i in range(first, int(math.floor(t_ms / P['spawn_ms'])) + 1):
        ts = i * P['spawn_ms']
        age = (t_ms - ts) / 1000.0
        if age < 0 or age * 1000 > P['life_ms']:
            continue
        h = P['v'] * age
        cx = P['start'][0] + P['lean'] * h + P['sway'] * h * math.sin(2 * math.pi * age * 1000 / P['sway_ms'] + 2.1 * i)
        cy = P['start'][1] - h
        amp = P['a0'] * smoothstep(0.0, 0.5, age) * (1 - smoothstep(P['fade_h'][0], P['fade_h'][1], h))
        out.append({'i': i, 'cx': cx, 'cy': cy, 'h': h, 'amp': amp, 'age': age})
    return out


def plume_alpha3(A, t_ms, on=True):
    if not on:
        t_ms = 0.0
    nt = X.noise_tile()
    trans = np.ones(A.yy.shape)
    for w in wisp_states(t_ms):
        sx, sy = WISP['sig0'][0] + WISP['sig_k'][0] * w['h'], WISP['sig0'][1] + WISP['sig_k'][1] * w['h']
        g = np.exp(-((A.xx - w['cx']) ** 2 / (2 * sx ** 2) + (A.yy - w['cy']) ** 2 / (2 * sy ** 2)))
        ox, oy = int((w['i'] * 37) % 96), int((w['i'] * 53) % 96)
        tex = nt[(np.round(A.yy - w['cy']).astype(int) + oy) % 96, (np.round(A.xx - w['cx']).astype(int) + ox) % 96]   # texture rides WITH the wisp
        a = np.clip(w['amp'] * g * (0.6 + 0.8 * tex), 0, 0.9)
        trans *= 1 - a
    al = 1 - trans
    X0, Y0, X1, Y1 = A.roi
    al *= smoothstep(X0, X0 + 4, A.xx) * smoothstep(X1 - 1, X1 - 5, A.xx) * smoothstep(Y0, Y0 + 8, A.yy)
    return al, A.S2[None, None, :] * al[..., None]


# ================================================================== 4 hotspot identity after quantisation
def render_rock3(A, t_ms, under, on=True, plate=None, lip=True):
    out, pa = X.render_rock2(A, t_ms, under, on=on, plate=plate, lip=lip)
    A.last_pa = pa
    return out, pa


class Cave3(X.Cave2):
    def apply(self, board_u8, t_ms, on=None, plates=None):
        Ls = self.Ls
        self.Ls = Ls + 1000.0                                          # r2's float-L* clamp disabled: it caused the hue shift
        try:
            out8, own = super().apply(board_u8, t_ms, on, plates)
        finally:
            self.Ls = Ls
        hot = self.hot
        # physical occlusion/uncover = the MOVED rock sprite (body + its dark rim + carried lit ring, alpha > 0.5) or its SOURCE
        # silhouette (alpha > 0.5): pixels a moving rock legitimately covers or reveals. Reported separately, still L-capped below.
        phys = np.zeros(hot.shape, bool)
        for name, A in self.rocks.items():
            x0, y0, x1, y1 = A.roi
            phys[y0:y1, x0:x1] |= (getattr(A, 'last_pa', A.a) > 0.5) | (A.a > 0.5)
        phys = ndimage.binary_dilation(phys, iterations=1)
        self.last_phys = phys
        ownu = own['rock'] | own['erupt'] | own['plume'] | own['fungi']
        changed = np.abs(out8.astype(int) - board_u8).max(-1) > 0
        strict = hot & ownu & ~phys & changed                          # every other change on a source hotspot: exact baseline back
        self.hot_fix = {'identity_reset_px_non_occlusion': int(strict.sum())}
        if strict.any():
            out8 = out8.copy(); out8[strict] = board_u8[strict]
        cand = hot & ownu & phys & (np.abs(out8.astype(int) - board_u8).max(-1) > 0)
        self.hot_fix.update({'physical_changed_hot_px': int(cand.sum()), 'reset_px': 0, 'max_L_over_still_before': None, 'max_dE_before': None})
        if cand.any():
            ys, xs = np.nonzero(cand)
            lo = lab_of(out8[ys, xs][None].astype(np.float64) / 255)[0]
            lb = lab_of(board_u8[ys, xs][None].astype(np.float64) / 255)[0]
            over = lo[:, 0] - (self.Ls[ys, xs] + 0.7)
            dE = np.linalg.norm(lo - lb, axis=-1)
            bad = over > 0                                             # inside the physical class only the still+0.7 cap (after uint8) applies
            self.hot_fix.update(max_L_over_still_before=round(float((lo[:, 0] - self.Ls[ys, xs]).max()), 3), max_dE_before=round(float(dE.max()), 2),
                                reset_px=int(bad.sum()))
            if bad.any():
                out8 = out8.copy()
                out8[ys[bad], xs[bad]] = board_u8[ys[bad], xs[bad]]     # the exact same-clock baseline pixel
        self.last_own = own
        return out8, own


def install_r2():
    X.segment_plants, X.render_fungus2, X.plume_alpha2 = R2F['segment_plants'], R2F['render_fungus2'], R2F['plume_alpha2']
    X.install()


def install3():
    install_r2()
    X.segment_plants = segment_plants3
    C.render_fungus = render_fungus3
    X.render_fungus2 = render_fungus3                                # used inside render_plume_site2 for fB
    X.plume_alpha2 = plume_alpha3
    C.plume_alpha = plume_alpha3
    C.Cave = Cave3
    C.render_rock = render_rock3


# ================================================================== stages
def md5b(b):
    return hashlib.md5(b).hexdigest()


def stage_assets():
    install3()
    cave = C.Cave('desktop'); cph = C.Cave('phone')
    man = {'files': {}, 'transforms': {'desktop_to_phone_px': 'x_p = %.4f x_d %+.4f, y_p = %.4f y_d' % (M1.ZOOM_PHONE, M1.OFF_PHONE[0], M1.ZOOM_PHONE),
                                       'roi': 'every array is in the ROI frame; ROI origin (x0, y0) in desktop px is stored as roi'},
           'e1_site': json.loads(X.SITE_FILE.read_text(encoding='utf8')), 'wisp_params': WISP}
    groups = dict(cave.fungi); groups['fB'] = cave.plume.fB
    for name, A in groups.items():
        p = ISO / 'masks' / ('%s.npz' % name)
        np.savez_compressed(p, roi=np.array(A.roi), a=A.a.astype(np.float32), F=A.F.astype(np.float32), hole=A.hole, s=A.s.astype(np.float32),
                            phi=A.phi.astype(np.float32), stem_id=A.stem_id.astype(np.int16), anchors=A.anchors, stem_anchor=A.stem_anchor.astype(np.int16),
                            pieces=np.array([m for m, _ in A.pieces]) if A.pieces else np.zeros((0,) + A.a.shape, bool),
                            piece_stem=np.array([sid for _, sid in A.pieces]), period=A.P['period'], amp=A.P['amp'], lag=A.P['lag'], phase=A.P['phase'], h=A.h)
        Image.fromarray(u8(A.B)).save(ISO / 'plates' / ('%s-plate.png' % name))
        Image.fromarray(np.concatenate([u8(A.F), u8(A.a)[..., None]], -1), 'RGBA').save(ISO / 'masks' / ('%s-cutout-rgba.png' % name))
        an = np.zeros(A.a.shape + (3,), np.uint8); an[..., :] = u8(A.I) // 3; an[A.anchors] = (255, 255, 0)
        for m, _ in A.pieces:
            an[m & ~A.anchors] = (an[m & ~A.anchors] // 2 + np.array([0, 60, 120])).astype(np.uint8)
        zoom(an, 5).save(EVD / ('%s-anchors-yellow-pieces-blue-x5.png' % name))
        man['fungi_%s' % name] = {'roi': list(map(int, A.roi)), 'stems': A.n_stems, 'anchor_px': int(A.anchors.sum()), 'rigid_pieces': len(A.pieces),
                                  'anchor_px_per_stem': {int(i): int((A.stem_anchor == i).sum()) for i in np.unique(A.stem_anchor) if i}}
    for view, cv_ in (('desktop', cave), ('phone', cph)):
        for name, A in cv_.rocks.items():
            np.savez_compressed(ISO / 'masks' / ('rock-%s-%s.npz' % (name, view)), roi=np.array(A.roi), a=A.a.astype(np.float32), F=A.F.astype(np.float32),
                                hole=A.hole, comp=A.comp, centroid=np.array(A.c), feather=A.feather.astype(np.float32))
            Image.fromarray(u8(A.B)).save(ISO / 'plates' / ('rock-%s-%s-plate.png' % (name, view)))
    Pm = cave.plume
    np.savez_compressed(ISO / 'masks' / 'P1.npz', roi=np.array(Pm.roi), bake_alpha=Pm.al.astype(np.float32), hole=Pm.hole, S2=Pm.S2)
    Image.fromarray(u8(Pm.W)).save(ISO / 'plates' / 'P1-wall-plate.png')
    for f in sorted((ISO / 'masks').glob('*')) + sorted((ISO / 'plates').glob('*')):
        man['files'][f.relative_to(ISO).as_posix()] = md5b(f.read_bytes())
    (ISO / 'asset-manifest.json').write_text(json.dumps(man, indent=1, default=float), encoding='utf8')
    log('- %s assets: masks/ + plates/ written and hashed (asset-manifest.json, %d files)' % (time.strftime('%H:%M'), len(man['files'])))
    print(json.dumps({k: v for k, v in man.items() if k.startswith('fungi')}, indent=1))


def roi_render(A, t, rend):
    under = np.where(A.hole[..., None], A.B, A.I)
    out, pa = rend(A, t, under)
    return np.where(A.hole[..., None], out, A.I), pa


def stage_roots():
    """per-stem anchors: emitted displacement (the field actually sampled) and colour delta over a full period; r2 group-origin must-fail."""
    res = {}
    for label, seg, rend in (('candidate', segment_plants3, render_fungus3), ('CONTROL_r2_group_origin', R2F['segment_plants'], R2F['render_fungus2'])):
        (install3 if label == 'candidate' else install_r2)()
        cave = C.Cave('desktop')
        groups = dict(cave.fungi); groups['fB'] = cave.plume.fB
        # the anchor set is always the CANDIDATE's saved per-stem anchors (identical source pixels for both)
        for name, A in groups.items():
            z = np.load(ISO / 'masks' / ('%s.npz' % name))
            anc = z['anchors']; sa = z['stem_anchor']
            per = A.P['period']
            H, W_ = A.a.shape
            yy, xx = np.mgrid[0:H, 0:W_].astype(np.float64)
            stems = {}
            worst_d, worst_c = 0.0, 0.0
            for t in np.arange(0, per, per / 60):
                dx, dy = X.fungus_disp2(A, t)
                out, _ = roi_render(A, t, rend)
                dcol = np.abs(u8(out).astype(int) - u8(A.I)).max(-1)
                for i in np.unique(sa):
                    if not i:
                        continue
                    m = sa == i
                    q = stems.setdefault(int(i), {'px': int(m.sum()), 'max_disp_px': 0.0, 'max_rgb_delta': 0})
                    q['max_disp_px'] = max(q['max_disp_px'], round(float(np.hypot(dx, dy)[m].max()), 3))
                    q['max_rgb_delta'] = max(q['max_rgb_delta'], int(dcol[m].max()))
            res.setdefault(name, {})[label] = {'per_stem_anchor': stems, 'worst_disp_px': max(v['max_disp_px'] for v in stems.values()),
                                               'worst_rgb_delta': max(v['max_rgb_delta'] for v in stems.values())}
            if label == 'candidate':
                # delayed tip / per-stem phase kept: apex of each stem top over the period (field actually used)
                ts = np.arange(0, per, per / 120); ap = {}
                for sid in range(1, A.n_stems + 1):
                    m = (A.stem_id == sid) & A.core
                    if not m.any():
                        continue
                    top = m & (A.s >= 0.7 * A.s[m].max()); mid = m & (A.s > 0.25) & (A.s < 0.55)
                    if top.sum() < 3:
                        continue
                    xt = [float(X.fungus_disp2(A, t)[0][top].mean()) for t in ts]
                    xm = [float(X.fungus_disp2(A, t)[0][mid].mean()) for t in ts] if mid.sum() >= 2 else None
                    ap[sid] = {'top_apex_ms': round(float(ts[int(np.argmax(xt))]), 0), 'top_amp_px': round(max(xt), 2),
                               'mid_apex_ms': round(float(ts[int(np.argmax(xm))]), 0) if xm else None}
                res[name]['candidate_per_stem_apex'] = ap
    install3()
    (EVD / 'roots.json').write_text(json.dumps(res, indent=1), encoding='utf8')
    log('- %s roots: evidence/roots.json' % time.strftime('%H:%M'))
    print(json.dumps({g: {k: (v['worst_disp_px'], v['worst_rgb_delta']) for k, v in d.items() if isinstance(v, dict) and 'worst_disp_px' in v} for g, d in res.items()}))


def outline_metric(A, rend, piece_idx, ts):
    """inverse-rigid check: the emitted ROI shifted BACK by the piece's displacement must equal the source on the piece (its own weight
    >= 0.99, alpha > 0.05, i.e. outline + interior). -> (max RGB error, p95 RGB error) over the sampled period."""
    m = A.pieces[piece_idx][0]
    w = A.piece_w[piece_idx][0] if hasattr(A, 'piece_w') and len(A.piece_w) > piece_idx else m.astype(float)
    others = np.zeros(m.shape)
    for q, (wq, mq) in enumerate(A.piece_w):
        if q != piece_idx:
            others = np.maximum(others, wq)
    wsum = sum(wq for wq, _ in A.piece_w)
    rest = A.a * np.clip(1 - wsum, 0, 1)
    foreign = (others * A.a > 0.01) | (rest > 0.05)
    # the piece's painted OUTLINE ring (+-1 px round its full mask), away (> 2 px) from the other orbs; tendrils joined to the orb are part of it
    oth_p = np.zeros(m.shape, bool)
    for q, (_, mq) in enumerate(A.piece_w):
        if q != piece_idx:
            oth_p |= mq
    ring = ndimage.binary_dilation(m, iterations=1) & ~ndimage.binary_erosion(m, iterations=1)
    sel = ring & (A.a > 0.05) & (ndimage.distance_transform_edt(~oth_p) > 2) & (w > 0.5)
    ys, xs = np.nonzero(m)
    src = u8(A.I).astype(int)
    worst, p95 = 0, 0.0
    if sel.sum() < 5:
        return None, None, int(sel.sum())
    for t in ts:
        dx, dy = X.fungus_disp2(A, t)
        sx, sy = float(dx[ys, xs].mean()), float(dy[ys, xs].mean())
        out, _ = roi_render(A, t, rend)
        back = u8(np.stack([ndimage.shift(out[..., c], (-sy, -sx), order=1, mode='nearest') for c in range(3)], -1)).astype(int)
        e = np.abs(back - src).max(-1)[sel]
        worst = max(worst, int(e.max())); p95 = max(p95, float(np.quantile(e, 0.95)))
    return worst, round(p95, 1), int(sel.sum())


def outline_metric_alpha(A, rend, piece_idx, ts):
    """rigid congruence of one piece: emitted alpha vs the SOURCE alpha translated by the piece's own displacement, on the piece band."""
    m = A.pieces[piece_idx][0]
    band = ndimage.binary_dilation(m, disk(3))
    lab_p = np.zeros(m.shape, int)
    for q, (mm, _) in enumerate(A.pieces, 1):
        lab_p[mm] = q
    _, (iy, ix) = ndimage.distance_transform_edt(lab_p == 0, return_indices=True)
    band &= lab_p[iy, ix] == piece_idx + 1
    ys, xs = np.nonzero(m)
    worst_err, worst_iou = 0.0, 1.0
    for t in ts:
        dx, dy = X.fungus_disp2(A, t)
        sx, sy = float(dx[ys, xs].mean()), float(dy[ys, xs].mean())
        _, pa = roi_render(A, t, rend)
        exp = ndimage.shift(A.a, (sy, sx), order=1, mode='constant', cval=0.0)
        bm = ndimage.shift(band.astype(float), (sy, sx), order=0) > 0.5
        e = float(np.abs(pa - exp)[bm].max())
        a1, a2 = (pa > 0.5) & bm, (exp > 0.5) & bm
        iou = float((a1 & a2).sum() / max((a1 | a2).sum(), 1))
        worst_err, worst_iou = max(worst_err, e), min(worst_iou, iou)
    return round(worst_err, 3), round(worst_iou, 3)


def stage_orb():
    install3()
    cave = C.Cave('desktop')
    A = cave.fungi['fE']
    install_r2()
    A2 = C.Cave('desktop').fungi['fE']
    install3()
    order = sorted(range(len(A.pieces)), key=lambda q: np.nonzero(A.pieces[q][0])[0].min())
    ts = np.arange(0, A.P['period'], A.P['period'] / 40)
    res = {'pieces': len(A.pieces)}
    for rank, q in enumerate(order):
        res['piece_%d_top_rank_%d' % (q, rank)] = {'px': int(A.pieces[q][0].sum()), 'top_y': int(np.nonzero(A.pieces[q][0])[0].min() + A.roi[1]),
                                                    'candidate_inverse_rigid_rgb_err_max_p95': outline_metric(A, render_fungus3, q, ts),
                                                    'CONTROL_r2_warp_inverse_rigid_rgb_err_max_p95': outline_metric(A, R2F['render_fungus2'], q, ts)}
    top = A.core & (A.s > 0.8)
    xs_ = [float(X.fungus_disp2(A, t)[0][top].mean()) for t in ts]
    tmax, tmin = float(ts[int(np.argmax(xs_))]), float(ts[int(np.argmin(xs_))])
    # 1x and x4: source | r1 | r2 | candidate at both extremes (ROI of fE)
    rows = []
    for t in (tmax, tmin):
        c3, _ = roi_render(A, t, render_fungus3)
        c2, _ = roi_render(A2, t, R2F['render_fungus2'])
        rows.append([A.I, c2, c3])
    install3()
    tiles = [A.I, rows[0][1], rows[0][2], rows[1][1], rows[1][2]]
    names = ['source', 'r2 ext+', 'candidate ext+', 'r2 ext-', 'candidate ext-']
    for s_, tag in ((1, '1x'), (4, 'x4')):
        ims = [zoom(u8(t_), s_) for t_ in tiles]
        W_ = sum(i.width + 6 for i in ims); S = Image.new('RGB', (W_, ims[0].height + 14), (8, 8, 10)); d = ImageDraw.Draw(S); x = 0
        for i, nm in zip(ims, names):
            S.paste(i, (x, 14)); d.text((x + 1, 1), nm if s_ > 1 else nm[:4], fill=(230, 230, 230)); x += i.width + 6
        S.save(EVD / ('fE-source-r2-candidate-extremes-%s.png' % tag))
    res['extremes_ms'] = [tmax, tmin]
    (EVD / 'orb.json').write_text(json.dumps(res, indent=1), encoding='utf8')
    log('- %s orb: evidence/orb.json + fE-source-r2-candidate-extremes-{1x,x4}.png' % time.strftime('%H:%M'))
    print(json.dumps(res, indent=1))


def stage_wisps():
    install3()
    cave = C.Cave('desktop')
    Pm = cave.plume
    X0, Y0, X1, Y1 = Pm.roi
    I = cave.I
    Dn = Pm.S2[None, None, :] - Pm.W; den = np.maximum((Dn * Dn).sum(-1), 1e-4)
    fm = np.zeros(Pm.W.shape[:2], bool); fx0, fy0, fx1, fy1 = Pm.fB.roi; fm[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0] = Pm.fB.hole

    def est(win):
        return np.clip(((win - Pm.W) * Dn).sum(-1) / den, 0, 1)

    def run(alpha_fn, label, n_ms=6000, step=500):
        X.plume_alpha2 = alpha_fn; C.plume_alpha = alpha_fn
        al = []
        for t in range(0, n_ms + 1, step):
            win, _ = C.render_plume_site(Pm, float(t), I[Y0:Y1, X0:X1].copy())
            al.append(ndimage.gaussian_filter(np.where(fm, 0, est(win)), 1.0))
        tracks, live = [], []
        for k, a in enumerate(al):
            mx = ndimage.maximum_filter(a, size=7)
            pk = [(float(x), float(y), float(a[y, x])) for y, x in zip(*np.nonzero((a == mx) & (a > 0.08)))]
            used = set()
            for tr in live:
                px, py = tr['pts'][-1][1], tr['pts'][-1][2]
                cand = [(math.hypot(p[0] - px, p[1] - py), j) for j, p in enumerate(pk) if j not in used and math.hypot(p[0] - px, p[1] - py) < 8]
                if cand:
                    _, j = min(cand); used.add(j); tr['pts'].append((k, pk[j][0], pk[j][1], pk[j][2])); tr['miss'] = 0
                else:
                    tr['miss'] += 1
            for j, p in enumerate(pk):
                if j not in used:
                    live.append({'pts': [(k, p[0], p[1], p[2])], 'miss': 0})
            tracks += [t_ for t_ in live if t_['miss'] > 0]; live = [t_ for t_ in live if t_['miss'] == 0]
        tracks += live
        good = []
        for tr in tracks:
            if len(tr['pts']) >= 3:
                p = np.array(tr['pts'])
                vy = (p[-1, 2] - p[0, 2]) / ((p[-1, 0] - p[0, 0]) * step / 1000.0)
                good.append({'samples': len(p), 'start_y': round(p[0, 2] + Y0, 1), 'end_y': round(p[-1, 2] + Y0, 1), 'vy_px_s': round(float(vy), 2),
                             'x_path': [round(v + X0, 1) for v in p[:, 1]]})
        tops = []
        for a, b in zip(al[:-1], al[1:]):
            ca = [np.nonzero(a[:, c] > 0.1)[0].min() for c in range(a.shape[1]) if (a[:, c] > 0.1).any() and (b[:, c] > 0.1).any()]
            cb = [np.nonzero(b[:, c] > 0.1)[0].min() for c in range(b.shape[1]) if (a[:, c] > 0.1).any() and (b[:, c] > 0.1).any()]
            tops.append(float(np.mean(np.abs(np.array(ca) - np.array(cb)))) if ca else 0.0)
        return {'tracks_>=3_samples(1.5s)': good, 'rising_tracks': sum(1 for g in good if g['vy_px_s'] < -3),
                'top_outline_mean_abs_change_per_0.5s_px': round(float(np.median(tops)), 2), 'mean_alpha': round(float(np.mean([a.mean() for a in al])), 3)}
    res = {'candidate': run(plume_alpha3, 'candidate'), 'CONTROL_r2_texture_scroll': run(R2F['plume_alpha2'], 'r2'),
           'CONTROL_static_bake': run(lambda A, t, on=True: (A.al, A.Fp * A.al[..., None]), 'bake'),
           'model_wisps': {t: [(round(w['cx'], 1), round(w['cy'], 1), round(w['amp'], 2)) for w in wisp_states(float(t))] for t in (0, 1000, 2000, 3000)}}
    install3()
    # strip at 1x and x4 every 500 ms (candidate top, r2 bottom)
    for s_ in (1, 4):
        rows = []
        for fn in (plume_alpha3, R2F['plume_alpha2']):
            X.plume_alpha2 = fn; C.plume_alpha = fn
            rows.append([zoom(u8(C.render_plume_site(Pm, float(t), I[Y0:Y1, X0:X1].copy())[0]), s_) for t in range(0, 3001, 500)])
        install3()
        W_ = sum(i.width + 4 for i in rows[0]); S = Image.new('RGB', (W_, rows[0][0].height * 2 + 20), (0, 0, 0)); d = ImageDraw.Draw(S)
        for r_, row in enumerate(rows):
            x = 0
            for i in row:
                S.paste(i, (x, 10 + r_ * (row[0].height + 10))); x += i.width + 4
        d.text((2, 0), 'P1 0-3000 ms / 500 ms: TOP candidate wisps, BOTTOM r2' if s_ > 1 else 'top cand/bottom r2', fill=(230, 230, 230))
        S.save(EVD / ('P1-wisps-vs-r2-500ms-%s.png' % ('x4' if s_ > 1 else '1x')))
    (EVD / 'wisps.json').write_text(json.dumps(res, indent=1, default=float), encoding='utf8')
    log('- %s wisps: evidence/wisps.json + P1-wisps-vs-r2-500ms-{1x,x4}.png' % time.strftime('%H:%M'))
    print(json.dumps({k: (v['rising_tracks'], v['top_outline_mean_abs_change_per_0.5s_px'], [g['vy_px_s'] for g in v['tracks_>=3_samples(1.5s)']])
                      for k, v in res.items() if isinstance(v, dict) and 'rising_tracks' in v}))


def stage_hotspot():
    """complete single composites at the named frames: (a) absolute vs still incl. baseline, (b) NEW vs the exact same-clock r3 frame,
    (c) true physical occlusion (moved opaque body) reported separately. Must-fail: r2 layers (float guard) and r1 frames."""
    install3()
    B2.globals2()
    amb = B2.Ambient2('desktop'); cast = M1.Cast('desktop'); pel = B2.Pellets('desktop', cast)
    Ls = X.Lstill('desktop'); hot = X.HOT['desktop']
    frames = [34, 41, 43, 44, 172, 295]
    # the prior worst event frame: r1 frames, the largest hotspot raise vs r3 in the old E1 window
    best = (0, None)
    for k in range(150, 200):
        a = np.asarray(Image.open(WORK / 'frames-proof' / 'desktop-full' / ('f%04d.png' % k)).convert('RGB'))[330:375, 1100:1160]
        b = np.asarray(Image.open(C.MOT / 'frames-r3' / 'desktop-full' / ('f%04d.png' % k)).convert('RGB'))[330:375, 1100:1160]
        h = hot[330:375, 1100:1160]
        d = (L8(a) - L8(b))[h].max()
        if d > best[0]:
            best = (float(d), k)
    frames.append(best[1])
    res = {'prior_worst_event_frame': {'k': best[1], 'r1_max_dL_vs_r3_on_hot': round(best[0], 2)}, 'frames': {}}
    hy, hx = np.nonzero(hot)
    for label in ('candidate', 'CONTROL_r2'):
        if label == 'CONTROL_r2':
            install_r2()
        cave = C.Cave('desktop')
        for k in frames:
            stop_check('hotspot/%s/%d' % (label, k))
            clock = k * 1000.0 / 60
            board = amb.frame(clock)
            out8, own = cave.apply(board, clock)
            ov = cast.overlay(k)
            img = M1.composite(pel.apply(out8, k), ov)
            r3 = np.asarray(Image.open(C.MOT / 'frames-r3' / 'desktop-full' / ('f%04d.png' % k)).convert('RGB'))
            base_id = int(np.abs(M1.composite(pel.apply(board, k), ov).astype(int) - r3).max())
            shadow, ring, layers = ov
            occ = (shadow > 0.002) | (ring > 0.002)
            for rgb, a, (dx, dy) in layers:
                h, w = a.shape
                ya, xa, yb, xb = max(0, dy), max(0, dx), min(occ.shape[0], dy + h), min(occ.shape[1], dx + w)
                if yb > ya and xb > xa:
                    occ[ya:yb, xa:xb] |= a[ya - dy:yb - dy, xa - dx:xb - dx] > 0.002
            body = cave.last_phys if label == 'candidate' else ndimage.binary_dilation(own['rock_opaque'], iterations=1)
            ex = ndimage.binary_dilation(occ, iterations=1)
            sel = ~ex[hy, hx] & ~body[hy, hx]
            Ln, L3 = L8(img[hy, hx][None])[0], L8(r3[hy, hx][None])[0]
            dRGB = np.abs(img[hy, hx].astype(int) - r3[hy, hx]).max(-1)
            ln, l3 = lab_of(img[hy, hx][None].astype(float) / 255)[0], lab_of(r3[hy, hx][None].astype(float) / 255)[0]
            dE = np.linalg.norm(ln - l3, axis=-1)
            ob = ~ex[hy, hx] & body[hy, hx]
            q = {'baseline_identity_board_vs_r3_png_max_rgb': base_id,
                 'a_abs_max_L_over_still_incl_baseline': round(float((Ln - Ls[hy, hx])[sel].max()), 3),
                 'a_r3_baseline_max_L_over_still': round(float((L3 - Ls[hy, hx])[sel].max()), 3),
                 'b_new_vs_same_clock_r3_max_dL': round(float((Ln - L3)[sel].max()), 3), 'b_new_px_changed_vs_r3': int((dRGB[sel] > 0).sum()),
                 'b_new_max_rgb_delta': int(dRGB[sel].max()), 'b_new_max_dE76': round(float(dE[sel].max()), 2),
                 'c_physical_occlusion_px (candidate: moved+source rock sprite alpha>0.5, +1; control: body +1)': int(ob.sum()), 'c_occluded_max_dL_vs_r3': round(float((Ln - L3)[ob].max()), 2) if ob.any() else None,
                 'c_occluded_max_L_over_still': round(float((Ln - Ls[hy, hx])[ob].max()), 2) if ob.any() else None,
                 'guard': getattr(cave, 'hot_fix', None) if label == 'candidate' else getattr(cave, 'guard', None)}
            res['frames'].setdefault(str(k), {})[label] = q
            if label == 'candidate' and k in (41, 43, 172):
                ys, xs = {41: (673, 331), 43: (689, 310), 172: (419, 1141)}[k]
                crop = lambda im: im[ys - 14:ys + 15, xs - 14:xs + 15]
                ims = [zoom(crop(r3), 6), zoom(crop(img), 6)]
                S = Image.new('RGB', (ims[0].width * 2 + 6, ims[0].height), (0, 0, 0)); S.paste(ims[0], (0, 0)); S.paste(ims[1], (ims[0].width + 6, 0))
                S.save(EVD / ('hotspot-f%03d-r3-vs-candidate-x6.png' % k))
    install3()
    (EVD / 'hotspot.json').write_text(json.dumps(res, indent=1, default=float), encoding='utf8')
    log('- %s hotspot: evidence/hotspot.json (PNG composites; decoded-video pass NOT done)' % time.strftime('%H:%M'))
    for k, v in res['frames'].items():
        print(k, {l: (q['b_new_vs_same_clock_r3_max_dL'], q['b_new_max_rgb_delta'], q['b_new_max_dE76'], q['a_abs_max_L_over_still_incl_baseline'],
                      q['a_r3_baseline_max_L_over_still']) for l, q in v.items()})


def stage_clips():
    """two small 1x clips (ROI only, still board underneath, no cast): P1 wisps 6 s and fA+fE roots/orb 6 s; left 1x, right x3."""
    install3()
    cave = C.Cave('desktop')
    Pm = cave.plume; I = cave.I
    X0, Y0, X1, Y1 = Pm.roi
    fA, fE = cave.fungi['fA'], cave.fungi['fE']
    for name, fn in (('P1-wisps', None), ('fA-fE-roots-orb', None)):
        d = ISO / 'frames' / name; d.mkdir(exist_ok=True)
        for k in range(360):
            if k % 60 == 0:
                stop_check('clips/%s/%d' % (name, k))
            p = d / ('f%04d.png' % k)
            if p.exists():
                continue
            t = k * 1000.0 / 60
            if name == 'P1-wisps':
                w8 = u8(C.render_plume_site(Pm, t, I[Y0:Y1, X0:X1].copy())[0])
            else:
                a8 = u8(roi_render(fA, t, render_fungus3)[0]); e8 = u8(roi_render(fE, t, render_fungus3)[0])
                w8 = np.zeros((max(a8.shape[0], e8.shape[0]), a8.shape[1] + e8.shape[1] + 4, 3), np.uint8)
                w8[:a8.shape[0], :a8.shape[1]] = a8; w8[:e8.shape[0], a8.shape[1] + 4:] = e8
            big = np.asarray(zoom(w8, 3))
            H = big.shape[0] + (big.shape[0] % 2); Wd = w8.shape[1] + 6 + big.shape[1]; Wd += Wd % 2
            fr = np.zeros((H, Wd, 3), np.uint8); fr[:w8.shape[0], :w8.shape[1]] = w8; fr[:big.shape[0], w8.shape[1] + 6:w8.shape[1] + 6 + big.shape[1]] = big
            Image.fromarray(fr).save(p, compress_level=1)
        M1.ffmpeg(['-framerate', '60', '-i', str(d / 'f%04d.png')] + list(B2.ENC) + [str(EVD / ('%s-6s-1x-and-x3.mp4' % name))])
    log('- %s clips: evidence/P1-wisps-6s-1x-and-x3.mp4, evidence/fA-fE-roots-orb-6s-1x-and-x3.mp4 (ROI only, still board, no cast)' % time.strftime('%H:%M'))


if __name__ == '__main__':
    try:
        for s in sys.argv[1:]:
            stop_check(s)
            {'assets': stage_assets, 'roots': stage_roots, 'orb': stage_orb, 'wisps': stage_wisps, 'hotspot': stage_hotspot, 'clips': stage_clips}[s]()
    except C.Stop as e:
        print('STOPPED:', e); sys.exit(3)
