"""build-light-compare.py -- env light comparison now / A / B / C x warden bronze / obsidian (codotty, 2026-09-28).

    python output/env-light-20260928/build-light-compare.py [stage ...] [--force]

Stages (each writes build/<stage>.json when done, so a stop or a 429 loses nothing):
    masks     lane / lava pool / lava seam / mass / cave wall / pellets per view (desktop, phone) + debug PNGs
    figures   the fixed cast frames at engine scale per placement (RGBA layers + shadows), bronze + obsidian warden
    variants  board grade + cast light pass per variant, composited, full board PNGs (desktop + phone)
    crops     context crops 1:1 and 3x nearest, the warden strip, the phone crop
    measure   build/measurements.json (+ the must-fail controls)
    html      LIGHT-COMPARE.html

WORKS IN LAYERS. The board layer is the engine's own paint with the actor pass removed (tools/capture.mjs);
the cast is composited on top from the sheets. Grading the board never touches a cast pixel, and the cast
light pass runs on the sprite's own RGBA before it is composited, so the approved r4 pixels are the input of a
documented, parametric pass (never a repaint). Read-only on the game: nothing outside this folder is written.
"""
import sys, os, json, math, hashlib, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.interpolate import RegularGridInterpolator
from skimage import color as sk

WORK = Path(__file__).resolve().parent
GAME = WORK.parents[1]
BUILD = WORK / 'build'
IMG = WORK / 'img'
MASKS = WORK / 'masks'
LOG = WORK / 'BUILD-LOG.md'
STOPS = [GAME / 'output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt', WORK / 'STOP']
R4 = GAME / 'output/cast-s49-sheets-r4'
FORCE = '--force' in sys.argv

VARIANTS = ['now', 'A', 'B', 'C']
WARDENS = ['bronze', 'obsidian']
TILE_BOARD_PX = 27.5
RUNGS = np.array([0.015 * 1.95 ** i for i in range(7)])

# ---------------------------------------------------------------- engine constants (js/xlplay.js, read-only)
ENG = {
    'PLAYER_SHADOW_RX_CELLS': 0.62, 'PLAYER_SHADOW_RY_CELLS': 0.26, 'SHADOW_ALPHA': 0.42,   # :343-345, GHOST_SHADOW_ALPHA :1174
    'GHOST_ART_RADIUS_CELLS': 1.8889, 'GHOST_ART_LIFT_CELLS': 0.5659, 'GHOST_SHADOW_SIZE_FRAC': 1.0,  # :1155-1175
    'HUNTER_ART_RADIUS_CELLS': 1.9806, 'HUNTER_ART_LIFT_CELLS': 0.1595, 'HUNTER_SHADOW_MUL': 1.2,    # :985-1010, drawHunter
    'ART_FOOT_FRAC': {'ghost': {'D': 0.8086}, 'hunter': {'D': 0.7031}},                             # :1223
    'GHOST_SHADOW_DROP_CELLS': 0.90, 'HUNTER_ART_SHADOW_DROP_CELLS': 0.97,
    'LAVA_BOUNCE_RGB': (255, 106, 42), 'LAVA_BOUNCE_ALPHA': 0.45, 'LAVA_BOUNCE_BANDS': [1.0, 0.45, 0.0],  # :3645-3700
}


def shadow_drop(fam, lift, radius, ry, fallback):
    f = ENG['ART_FOOT_FRAC'].get(fam, {}).get('D')
    if f is None:
        return fallback
    return (-lift + (2 * f - 1) * radius) + ry                                     # shadowDrop() :1247


# ---------------------------------------------------------------- plumbing
def log(msg):
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(msg.rstrip() + '\n')


def stop_check(where):
    hit = [str(p) for p in STOPS if p.exists()]
    if hit:
        log('\n### STOP at %s (%s)\n- flag: %s\n- resume: rerun `python output/env-light-20260928/build-light-compare.py` '
            '(finished stages are skipped via build/<stage>.json).\n' % (where, time.strftime('%Y-%m-%d %H:%M:%S'), hit[0]))
        print('STOP flag present:', hit[0]); sys.exit(3)


def stage_done(name):
    return (BUILD / (name + '.json')).exists() and not FORCE


def mark_done(name, payload):
    payload = dict(payload); payload['stage'] = name; payload['done_at'] = time.strftime('%Y-%m-%dT%H:%M:%S')
    (BUILD / (name + '.json')).write_text(json.dumps(payload, indent=1), encoding='utf8')


def load_rgb(p):
    return np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255


def load_rgba(p):
    return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255


def save_rgb(a, p):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(p, optimize=True)


def save_mask(m, p, color=(255, 255, 255)):
    im = np.zeros(m.shape + (3,), np.uint8); im[m] = color
    Image.fromarray(im).save(p, optimize=True)


def md5(p):
    return hashlib.md5(Path(p).read_bytes()).hexdigest()


def rel_lum(rgb):
    x = np.clip(rgb, 0, 1)
    lin = np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
    return 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]


def lab_of(rgb):
    return sk.rgb2lab(np.clip(rgb, 0, 1))


def rgb_of(lab):
    return np.clip(sk.lab2rgb(lab), 0, 1)


def lch(lab):
    return lab[..., 0], np.hypot(lab[..., 1], lab[..., 2]), np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360


def from_lch(L, C, h):
    hr = np.radians(h)
    return np.stack([L, C * np.cos(hr), C * np.sin(hr)], -1)


def rgb_safe(lab):
    """Lab -> sRGB with out-of-gamut pixels brought in by reducing CHROMA at constant L* and hue (8-step bisection),
    so a hot orange never drifts to pink/red the way a per-channel clip does."""
    rgb = sk.lab2rgb(lab)
    bad = ((rgb < -1e-4) | (rgb > 1 + 1e-4)).any(-1)
    if bad.any():
        L = lab[..., 0][bad]; a = lab[..., 1][bad]; b = lab[..., 2][bad]
        lo = np.zeros_like(L); hi = np.ones_like(L)
        for _ in range(8):
            mid = (lo + hi) / 2
            t = sk.lab2rgb(np.stack([L, a * mid, b * mid], -1)[:, None, :])[:, 0, :]
            ok = ((t >= -1e-4) & (t <= 1 + 1e-4)).all(-1)
            lo = np.where(ok, mid, lo); hi = np.where(ok, hi, mid)
        rgb[bad] = sk.lab2rgb(np.stack([L, a * lo, b * lo], -1)[:, None, :])[:, 0, :]
    return np.clip(rgb, 0, 1)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def premul_resize(rgba, size):
    """rgba float [0,1] HxWx4 -> premultiplied LANCZOS resize -> straight alpha float."""
    a = rgba[..., 3:4]
    pre = np.concatenate([rgba[..., :3] * a, a], -1)
    chans = [np.asarray(Image.fromarray(pre[..., k].astype(np.float32), 'F').resize(size, Image.LANCZOS)) for k in range(4)]
    p = np.clip(np.stack(chans, -1), 0, 1)
    a2 = p[..., 3:4]
    rgb = np.where(a2 > 1e-4, p[..., :3] / np.maximum(a2, 1e-4), 0)
    return np.concatenate([np.clip(rgb, 0, 1), a2], -1)


# ---------------------------------------------------------------- geometry
class View:
    def __init__(self, name):
        self.name = name
        g = json.loads((BUILD / ('geometry-%s.json' % name)).read_text(encoding='utf8'))
        self.g = g
        self.cols, self.rows = g['cols'], g['rows']
        self.cells = {(c['c'], c['r']): c for c in g['cells']}
        xs = np.zeros((self.rows, self.cols)); ys = np.zeros((self.rows, self.cols))
        for (c, r), k in self.cells.items():
            xs[r, c] = k['x']; ys[r, c] = k['y']
        rr, cc = np.arange(self.rows, dtype=float), np.arange(self.cols, dtype=float)
        self.ix = RegularGridInterpolator((rr, cc), xs, bounds_error=False, fill_value=None)
        self.iy = RegularGridInterpolator((rr, cc), ys, bounds_error=False, fill_value=None)
        self.on = load_rgb(BUILD / ('board-%s.png' % name))
        self.off = load_rgb(BUILD / ('board-%s-nomarks.png' % name))
        self.H, self.W = self.on.shape[:2]
        walk = [min(k['sw'], k['sh']) for k in g['cells'] if k['walk']]
        # every pixel-sized grade parameter is authored at the desktop board (median walk square 18.9 px) and scaled by this
        self.k = float(np.median(walk)) / 18.9

    def to_screen(self, col, row):
        """movement-grid centre coords (col,row may be fractional) -> canvas px (bilinear on the engine's own centres)."""
        p = np.array([[row, col]], float)
        return float(self.ix(p)[0]), float(self.iy(p)[0])

    def cell(self, c, r):
        k = self.cells[(c, r)]
        return k['x'], k['y'], min(k['sw'], k['sh'])

    def poly_mask(self, polys):
        im = Image.new('L', (self.W, self.H), 0); d = ImageDraw.Draw(im)
        for p in polys:
            d.polygon([tuple(q) for q in p], fill=255)
        return np.asarray(im) > 127


# ---------------------------------------------------------------- stage: masks
def build_masks(v):
    on, off = v.on, v.off
    # board quad = the movement grid bounds (the rim squares included) + 0.35 square for the platform's front face
    e = 0.85
    quad = [v.to_screen(-e, -e), v.to_screen(v.cols - 1 + e, -e), v.to_screen(v.cols - 1 + e, v.rows - 1 + e), v.to_screen(-e, v.rows - 1 + e)]
    board = v.poly_mask([quad])
    # route (lane) = the engine's walkable squares, exact quads from cellToScreen(c +- 0.5, r +- 0.5)
    route = v.poly_mask([k['quad'] for k in v.g['cells'] if k['walk']])
    # lava grid: B.MAP.grid_rows '0' cells on the 40x22 lava grid, mapped to movement coords like lavaBounceAt
    gr = v.g['grid_rows']; LR, LC = len(gr), len(gr[0])
    kx, ky = LC / v.cols, LR / v.rows
    polys = []
    for j in range(LR):
        for i in range(LC):
            if gr[j][i] == '0':
                u0, u1, w0, w1 = i / kx - 0.5, (i + 1) / kx - 0.5, j / ky - 0.5, (j + 1) / ky - 0.5
                polys.append([v.to_screen(u0, w0), v.to_screen(u1, w0), v.to_screen(u1, w1), v.to_screen(u0, w1)])
    lavagrid = v.poly_mask(polys)
    lab = lab_of(off); L, C, h = lch(lab)
    warm = (C >= 30) & (h >= 12) & (h <= 80) & (L >= 18)
    pool = ndimage.binary_dilation(lavagrid, iterations=2) & warm
    pool = ndimage.binary_closing(pool, np.ones((3, 3), bool)) & board
    seam = board & ~pool & (C >= 40) & (h >= 12) & (h <= 80) & (L >= 30)      # glowing cracks in playfield stone
    # pellets: what the marks pass adds (engine on vs off), grown by 1 px for the AA edge
    d = np.abs(on - off).max(-1)
    pel = ndimage.binary_dilation(d > 4 / 255, iterations=1)
    lane = route & ~pool
    mass = board & ~route & ~pool
    wall = ~board
    return dict(board=board, route=route, lavagrid=lavagrid, pool=pool, seam=seam, pellets=pel, lane=lane, mass=mass, wall=wall)


def pellet_layer(v, pel):
    """un-composite the marks pass: per dot blob, P = its brightest pixel, alpha = |on-off| / |P-off|."""
    on, off = v.on, v.off
    labm, n = ndimage.label(pel)
    Y = rel_lum(on)
    P = np.zeros_like(on); A = np.zeros(on.shape[:2], np.float32)
    objs = ndimage.find_objects(labm)
    for k, sl in enumerate(objs, 1):
        if sl is None:
            continue
        m = labm[sl] == k
        yy = np.where(m, Y[sl], -1)
        iy, ix = np.unravel_index(np.argmax(yy), yy.shape)
        pc = on[sl][iy, ix]
        num = np.linalg.norm(on[sl] - off[sl], axis=-1)
        den = np.linalg.norm(pc[None, None, :] - off[sl], axis=-1)
        a = np.clip(num / np.maximum(den, 1e-3), 0, 1) * m
        P[sl][m] = pc
        A[sl] = np.maximum(A[sl], a)
    return P, A


def stage_masks():
    if stage_done('masks'):
        print('masks: done (skip)'); return
    out = {}
    for name in ('desktop', 'phone'):
        stop_check('masks/' + name)
        v = View(name)
        M = build_masks(v)
        np.savez_compressed(BUILD / ('masks-%s.npz' % name), **M)
        P, A = pellet_layer(v, M['pellets'])
        np.savez_compressed(BUILD / ('pellets-%s.npz' % name), P=P.astype(np.float16), A=A.astype(np.float16))
        dbg = np.zeros((v.H, v.W, 3), np.uint8)
        dbg[M['wall']] = (40, 30, 55); dbg[M['mass']] = (90, 80, 90); dbg[M['lane']] = (70, 120, 170)
        dbg[M['pool']] = (255, 110, 20); dbg[M['seam']] = (255, 210, 60); dbg[M['pellets']] = (255, 255, 255)
        Image.fromarray(dbg).save(MASKS / ('zones-%s.png' % name), optimize=True)
        for k in ('lane', 'pool', 'seam', 'mass', 'wall', 'pellets'):
            save_mask(M[k], MASKS / ('%s-%s.png' % (k, name)))
        out[name] = {k: int(m.sum()) for k, m in M.items()}
        if name == 'desktop':
            b = load_rgb(BUILD / 'board-desktop-nomarks-t2600.png')
            breath = np.abs(v.off - b).max(-1) > 2 / 255
            lab_, n = ndimage.label(breath); sz = ndimage.sum(breath, lab_, range(1, n + 1))
            breath = np.isin(lab_, 1 + np.where(sz > 1500)[0])
            inter = (breath & M['lavagrid']).sum(); uni = (breath | M['lavagrid']).sum()
            out['lavagrid_vs_engine_breath_IoU'] = round(float(inter / uni), 4)
            save_mask(breath, MASKS / 'lava-breath-engine-desktop.png', (255, 150, 40))
    mark_done('masks', {'pixels': out})
    log('### stage masks — DONE\n- zones per view in masks/zones-<view>.png (lane blue, pool orange, seam yellow, mass grey, wall violet, pellets white); '
        'lava grid (B.MAP.grid_rows) vs the engine\'s own lava-breath pixels IoU %s.\n' % out.get('lavagrid_vs_engine_breath_IoU'))
    print('masks', json.dumps(out))


# ---------------------------------------------------------------- stage: figures
def r4_cell(fig, anim='idle', view='front', n=0):
    rec = json.loads((R4 / 'sheets.json').read_text(encoding='utf8'))['figures'][fig]['clips'][anim][view]
    sheet = load_rgba(R4 / rec['file'])
    cw, ch = rec['cell']
    return sheet[0:ch, n * cw:(n + 1) * cw].copy(), rec


def engine_tile(path, frame=0, box=128, cols=6):
    sheet = load_rgba(path)
    sx, sy = (frame % cols) * box, (frame // cols) * box
    return sheet[sy:sy + box, sx:sx + box].copy()


def obsidian_tile():
    """the S38 probe render (#2A2230, w_dark 0.05) cut exactly as output/cast-s38/warden-picture.py does."""
    a = load_rgba(GAME / 'output/fal/s38wob_wardenD/f000-k.png')
    X0, Y0, X1, Y1 = 34, 62, 478, 506
    side = max(X1 - X0, Y1 - Y0); s = 111 / side
    tw, th = round((X1 - X0) * s), round((Y1 - Y0) * s)
    t = premul_resize(a[Y0:Y1, X0:X1], (tw, th))
    im = np.zeros((128, 128, 4), np.float32)
    ox, oy = (128 - tw) // 2, (128 - th) // 2
    im[oy:oy + th, ox:ox + tw] = t
    return im


def ellipse_alpha(W, H, cx, cy, rx, ry, alpha, ss=4):
    """anti-aliased filled ellipse (canvas ctx.ellipse + fill) as an alpha field."""
    x0, x1 = int(math.floor(cx - rx - 2)), int(math.ceil(cx + rx + 2))
    y0, y1 = int(math.floor(cy - ry - 2)), int(math.ceil(cy + ry + 2))
    x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(W, x1), min(H, y1)
    out = np.zeros((H, W), np.float32)
    if x1 <= x0 or y1 <= y0:
        return out
    yy, xx = np.mgrid[y0:y1:1.0 / ss, x0:x1:1.0 / ss]
    inside = (((xx + 0.5 / ss - cx) / rx) ** 2 + ((yy + 0.5 / ss - cy) / ry) ** 2) <= 1
    cov = inside.reshape(y1 - y0, ss, x1 - x0, ss).mean((1, 3))
    out[y0:y1, x0:x1] = cov * alpha
    return out


def place_sprite(W, H, tile, dx, dy, dw, dh):
    """blit `tile` (straight RGBA) into a WxH layer at the (rounded) rect; returns (rgb, alpha) full-size layers."""
    w, h = max(1, int(round(dw))), max(1, int(round(dh)))
    x, y = int(round(dx)), int(round(dy))
    t = premul_resize(tile, (w, h))
    rgb = np.zeros((H, W, 3), np.float32); a = np.zeros((H, W), np.float32)
    xs0, ys0 = max(0, x), max(0, y); xs1, ys1 = min(W, x + w), min(H, y + h)
    if xs1 > xs0 and ys1 > ys0:
        rgb[ys0:ys1, xs0:xs1] = t[ys0 - y:ys1 - y, xs0 - x:xs1 - x, :3]
        a[ys0:ys1, xs0:xs1] = t[ys0 - y:ys1 - y, xs0 - x:xs1 - x, 3]
    return rgb, a, (x, y, w, h)


def lava_bounce(rgb, a, rect, cell_key, probe, view_axes):
    """drawLavaBounce() for the S38 walk sheets (ghosts, warden): the warm copy (sprite alpha filled #ff6a2a,
    litSprite source-atop) blitted in three bands along the lava axis at 0.45 x flicker x s x band."""
    pb = probe['cells'].get(cell_key)
    if not pb or pb['bounce']['s'] <= 0:
        return rgb, 0.0
    lb = pb['bounce']; ex, ey = view_axes
    vx = ex[0] * lb['dx'] + ey[0] * lb['dy']; vy = ex[1] * lb['dx'] + ey[1] * lb['dy']
    horiz = abs(vx) >= abs(vy)
    sign = (1 if vx >= 0 else -1) if horiz else (1 if vy >= 0 else -1)
    x, y, w, h = rect
    warm = np.array(ENG['LAVA_BOUNCE_RGB'], np.float32) / 255
    flick = probe['flicker']['mul']
    out = rgb.copy(); n = len(ENG['LAVA_BOUNCE_BANDS'])
    band_w = np.zeros(a.shape, np.float32)
    for k, bw in enumerate(ENG['LAVA_BOUNCE_BANDS']):
        al = ENG['LAVA_BOUNCE_ALPHA'] * flick * lb['s'] * bw
        if al <= 0.002:
            continue
        t0, t1 = k / n, (k + 1) / n
        if horiz:
            bx0 = x + w * (1 - t1) if sign > 0 else x + w * t0
            sl = (slice(max(0, y), max(0, y + h)), slice(max(0, int(round(bx0))), max(0, int(round(bx0 + w / n)))))
        else:
            by0 = y + h * (1 - t1) if sign > 0 else y + h * t0
            sl = (slice(max(0, int(round(by0))), max(0, int(round(by0 + h / n)))), slice(max(0, x), max(0, x + w)))
        band_w[sl] = al
    # warm copy over the sprite (source-atop: only where the sprite is): colour -> warm with coverage band_w
    out = out * (1 - band_w[..., None]) + warm[None, None, :] * band_w[..., None]
    return out, float(ENG['LAVA_BOUNCE_ALPHA'] * flick * lb['s'])


def build_figures(v, placement, probe):
    """-> dict fig_id -> {rgb, a (sprite), shadow (alpha), rect, kind, bounce}; warden twice (bronze/obsidian)."""
    W, H = v.W, v.H
    figs = {}
    tiles = {
        'thief': r4_cell('thief'), 'cyan': r4_cell('cyan'),
        'violet': engine_tile(GAME / 'assets/ghosts-small/violet_D.png'),
        'pink': engine_tile(GAME / 'assets/ghosts-small/pink_D.png'),
        'white': engine_tile(GAME / 'assets/ghosts-small/white_D.png'),
        'warden_bronze': engine_tile(GAME / 'assets/hunter/walk_D.png'),
        'warden_obsidian': obsidian_tile(),
    }
    for f in placement['figures']:
        fid, (c, r) = f['id'], f['cell']
        x, y, s = v.cell(c, r)
        k0 = v.to_screen(c, r); k1 = v.to_screen(c + 1, r); k2 = v.to_screen(c, r + 1)
        axes = ((k1[0] - k0[0], k1[1] - k0[1]), (k2[0] - k0[0], k2[1] - k0[1]))
        base = fid.split('_')[0]
        ids = ['warden_bronze', 'warden_obsidian'] if base == 'warden' else [fid]
        for gid in ids:
            if base in ('thief', 'cyan'):
                tile, rec = tiles[base]
                k = s / TILE_BOARD_PX
                w, h = rec['cell_board'][0] * k, rec['cell_board'][1] * k
                rw, rh = round(w), round(h)
                rx, ry = rw / rec['cell_board'][0], rh / rec['cell_board'][1]
                dx, dy = x - rec['root_board'][0] * rx, y - rec['root_board'][1] * ry          # s41Blit / s41DispGeom
                rgb, a, rect = place_sprite(W, H, tile, dx, dy, rw, rh)
                sh = ellipse_alpha(W, H, x, y + ENG['PLAYER_SHADOW_RY_CELLS'] * s,               # s41Shadow
                                   ENG['PLAYER_SHADOW_RX_CELLS'] * s, ENG['PLAYER_SHADOW_RY_CELLS'] * s, ENG['SHADOW_ALPHA'])
                kind, bounce = 'r4', 0.0
            elif base in ('violet', 'pink', 'white'):
                ra = ENG['GHOST_ART_RADIUS_CELLS'] * s
                rgb, a, rect = place_sprite(W, H, tiles[base], x - ra, y - ENG['GHOST_ART_LIFT_CELLS'] * s - ra, 2 * ra, 2 * ra)
                drop = shadow_drop('ghost', ENG['GHOST_ART_LIFT_CELLS'], ENG['GHOST_ART_RADIUS_CELLS'],
                                   ENG['PLAYER_SHADOW_RY_CELLS'] * ENG['GHOST_SHADOW_SIZE_FRAC'], ENG['GHOST_SHADOW_DROP_CELLS'])
                sh = ellipse_alpha(W, H, x, y + drop * s, ENG['PLAYER_SHADOW_RX_CELLS'] * s, ENG['PLAYER_SHADOW_RY_CELLS'] * s, ENG['SHADOW_ALPHA'])
                rgb, bounce = lava_bounce(rgb, a, rect, '%d,%d' % (c, r), probe, axes)
                kind = 's38-ghost'
            else:
                ra = ENG['HUNTER_ART_RADIUS_CELLS'] * s; lift = ENG['HUNTER_ART_LIFT_CELLS'] * s
                rgb, a, rect = place_sprite(W, H, tiles[gid], x - ra, y - lift - ra, 2 * ra, 2 * ra)
                m = ENG['HUNTER_SHADOW_MUL']
                drop = shadow_drop('hunter', ENG['HUNTER_ART_LIFT_CELLS'], ENG['HUNTER_ART_RADIUS_CELLS'],
                                   ENG['PLAYER_SHADOW_RY_CELLS'] * m, ENG['HUNTER_ART_SHADOW_DROP_CELLS'])
                sh = ellipse_alpha(W, H, x, y + drop * s, ENG['PLAYER_SHADOW_RX_CELLS'] * s * m, ENG['PLAYER_SHADOW_RY_CELLS'] * s * m, ENG['SHADOW_ALPHA'])
                rgb, bounce = lava_bounce(rgb, a, rect, '%d,%d' % (c, r), probe, axes)
                kind = 'hunter'
            figs[gid] = dict(rgb=rgb, a=a, shadow=sh, rect=rect, kind=kind, bounce=bounce, xy=(x, y), s=s,
                             context=f['context'], cell=(c, r))
    return figs


def stage_figures():
    if stage_done('figures'):
        print('figures: done (skip)'); return
    placement = json.loads((BUILD / 'placement.json').read_text(encoding='utf8'))
    probe = json.loads((BUILD / 'probe-bounce.json').read_text(encoding='utf8'))
    info = {}
    for name in ('desktop', 'phone'):
        stop_check('figures/' + name)
        v = View(name)
        figs = build_figures(v, placement, probe)
        np.savez_compressed(BUILD / ('figures-%s.npz' % name),
                            **{'%s__rgb' % k: f['rgb'].astype(np.float16) for k, f in figs.items()},
                            **{'%s__a' % k: f['a'].astype(np.float16) for k, f in figs.items()},
                            **{'%s__sh' % k: f['shadow'].astype(np.float16) for k, f in figs.items()})
        info[name] = {k: {kk: (list(vv) if isinstance(vv, tuple) else vv) for kk, vv in f.items() if kk not in ('rgb', 'a', 'shadow')}
                      for k, f in figs.items()}
    mark_done('figures', {'figures': info, 'frames': {
        'thief': 'r4 thief/idle-front.png n=0 (the idle mean pose, s41 rule t=0)', 'cyan': 'r4 cyan/idle-front.png n=0',
        'violet/pink/white': 'assets/ghosts-small/<c>_D.png frame 0 (S38 walk sheet, standing = holds its frame)',
        'warden': 'assets/hunter/walk_D.png frame 0 (bronze) | output/fal/s38wob_wardenD/f000-k.png cut as warden-picture.py (obsidian)'},
        'not_reproduced': ['ghost 0.9 Hz breath scale (+-3%) at clock 0', 'warden loom/visor glow (no Buster in flight)',
                           'the s49 thief/cyan have no engine lava-bounce rule yet (ENGINE-DELTAS r4 names none) -> none drawn']})
    log('### stage figures — DONE\n- r4 thief/cyan idle-front n=0 at s/27.5 (s41Blit root rule) + s41Shadow; S38 ghosts + warden at engine box radius/lift + '
        'shadowDrop() ellipse + the engine lava bounce for S38 sheets from the engine\'s own __lavaBounce answer (build/probe-bounce.json).\n')
    print('figures ok')


# ---------------------------------------------------------------- variant grades
def zone_weights(M, k=1.0):
    """soft zone weights (sum 1) so no grade ever shows a polygon edge: lava 0.7 px feather (its edge is a real art edge),
    cave wall 6 px (board -> cave), route 3.5 px (a soft lit path down the middle of the walkway stone)."""
    g = lambda m, s: ndimage.gaussian_filter(m.astype(np.float32), s)
    w_pool = g(M['pool'], 0.7 * k)
    w_wall = g(M['wall'], 6.0 * k) * (1 - w_pool)
    w_lane = g(ndimage.binary_dilation(M['lane'], iterations=max(1, int(round(2 * k)))), 3.5 * k) * (1 - w_pool) * (1 - w_wall)
    w_mass = np.clip(1 - w_pool - w_wall - w_lane, 0, 1)
    w_seam = g(M['seam'], 0.6 * k) * (1 - w_pool)
    return w_pool, w_wall, w_lane, w_mass, w_seam


def masked_base(L, mask, sigma):
    m = mask.astype(np.float32)
    num = ndimage.gaussian_filter(L * m, sigma); den = ndimage.gaussian_filter(m, sigma)
    return np.where(den > 1e-3, num / np.maximum(den, 1e-3), L)


def grade_board(v, M, variant, P, A):
    """the board grade: each zone gets its own L*/C*/h rule over the whole frame, blended with the soft zone weights."""
    off = v.off
    if variant == 'now':
        return v.on.copy(), {}
    lab = lab_of(off); L, C, h = lch(lab)
    k = v.k
    w_pool, w_wall, w_lane, w_mass, w_seam = zone_weights(M, k)
    pool = M['pool']
    stone = M['board'] & ~pool
    if variant == 'A':
        z = {'lane': (L * 0.74, C * 0.90, h), 'mass': (L * 0.70, C * 0.90, h), 'wall': (L * 0.72, C * 0.85, h),
             'pool': (L, C, h), 'seam': (L * 0.92, C, h)}
        notes = {'lane': 'L* x0.74, C* x0.90', 'mass': 'L* x0.70, C* x0.90', 'wall': 'L* x0.72, C* x0.85', 'lava': 'unchanged', 'seam': 'L* x0.92'}
    elif variant == 'B':
        base = masked_base(L, pool, 4.0 * k)
        edge = 1 - smoothstep(0.0, 5.0 * k, ndimage.distance_transform_edt(pool))
        Lb = np.clip(np.maximum(base, 55.0) + 0.62 * (L - base), 42, 84) * (1 - 0.30 * edge)
        Cb = np.clip(C * 1.04, 80, 104)
        hb = np.clip(46.0 + 0.5 * (h - 46.0), 40, 60)
        z = {'lane': (np.minimum(L * 1.16 + 5.0, 64), C * 0.95, h), 'mass': (L * 1.06 + 1.5, C, h), 'wall': (L * 0.90, C, h),
             'pool': (Lb, Cb, hb), 'seam': (L, C, h)}
        notes = {'lane': 'L* x1.16 + 5 (cap 64), C* x0.95', 'mass': 'L* x1.06 + 1.5', 'wall': 'L* x0.90',
                 'lava': 'texture amplitude x0.62 around a 4 px local base floored at L* 55 (never darker), the 5 px crust kept (-30 %); '
                         'C* x1.04 clamped 80-104; hue pulled halfway to 46 (hot orange), 40-60'}
    else:  # C
        base = masked_base(L, pool, 6.0 * k)
        detail = L - base
        Ls = masked_base(L, pool, 3.0 * k)                                   # blob scale, not vein scale
        thr = float(np.quantile(Ls[pool], 0.92))
        core = (Ls >= thr) & pool
        ko = max(3, int(round(5 * k)) | 1)
        core = ndimage.binary_opening(core, np.ones((ko, ko), bool))       # only blobs >= 5 px survive: concentrated spots
        # two-level hotspot: an orange-yellow RING (soft glow round each blob) and a white-hot CORE that is brightest at the
        # blob's centre (distance transform), so a big blob reads as one glowing spot, not a flat pale patch
        ring = np.clip(ndimage.gaussian_filter(core.astype(np.float32), 2.6 * k) * 1.7, 0, 1) * pool
        dt = ndimage.distance_transform_edt(core)
        cw = smoothstep(0.5 * k, 3.5 * k, dt) * np.clip(ndimage.gaussian_filter(core.astype(np.float32), 1.0 * k), 0, 1)
        hot = np.maximum(ring, cw)
        edge = 1 - smoothstep(0.0, 5.0 * k, ndimage.distance_transform_edt(pool))
        Lp = 58.0 + 0.30 * (base - 55.0) + 0.26 * detail - 10.0 * edge
        Lring = 74.0 + 0.2 * detail
        Lpool = Lp * (1 - ring) + Lring * ring
        Lpool = Lpool * (1 - cw) + 91.0 * cw
        Cpool = (np.clip(C * 1.06, 86, 106) * (1 - ring) + 98.0 * ring) * (1 - cw) + 70.0 * cw
        hpool = (np.clip(45.0 + 0.4 * (h - 45.0), 40, 52) * (1 - ring) + 60.0 * ring) * (1 - cw) + 80.0 * cw
        lbase = masked_base(L, stone, 2.5 * k)
        Llane = np.clip((lbase + 0.70 * (L - lbase)) * 1.02 + 3.0, 0, 60)
        dh = ((h - 322 + 180) % 360) - 180
        hlane = h - np.clip(dh, -10, 10) * 0.45 * (np.abs(dh) < 70)
        yy, xx = np.mgrid[0:v.H, 0:v.W]
        rad = np.hypot((xx - v.W / 2) / (v.W * 0.62), (yy - v.H * 0.52) / (v.H * 0.70))
        vig = 1 - 0.25 * smoothstep(0.55, 1.15, rad)
        z = {'lane': (Llane, C * 0.78, hlane), 'mass': (L * 0.80, C * 0.82, hlane), 'wall': (L * 0.58 * vig, C * 0.50, h),
             'pool': (Lpool, Cpool, hpool), 'seam': (L * 0.86, C * 0.92, h)}
        notes = {'lava': 'saturated plateau: L* 58 + 0.30 (base - 55) + 0.26 detail (6 px base), crust -10 within 5 px of the stone; C* x1.06 clamped 86-106; '
                         'hue pulled to 45 (x0.4 of the offset, 40-52). Hotspots = top 8 % of the 3 px-smoothed L*, opened 5x5 so only blobs survive, '
                         'ring = 2.6 px glow round each blob -> L* 74 / hue 60 / C* 98 (orange-yellow); core = blob interior by distance transform (0.5-3.5 px) -> L* 91 / hue 80 / C* 70 (white-hot yellow)',
                 'lane': 'texture x0.70 (2.5 px base) then x1.02 + 3 (cap 60), C* x0.78, hue nudged <= 4.5 deg toward 322 (cooler plum)',
                 'mass': 'L* x0.80, C* x0.82', 'seam': 'L* x0.86, C* x0.92', 'wall': 'L* x0.58 x vignette (to -25 %), C* x0.50'}
    labs = {k: from_lch(*z[k]) for k in ('lane', 'mass', 'wall', 'pool', 'seam')}
    lab2 = (labs['lane'] * w_lane[..., None] + labs['mass'] * w_mass[..., None] + labs['wall'] * w_wall[..., None] + labs['pool'] * w_pool[..., None])
    # the glowing cracks in the playfield stone: their own rule on top, by their own soft weight
    lab2 = lab2 * (1 - w_seam[..., None]) + labs['seam'] * w_seam[..., None]
    graded = rgb_safe(lab2)
    # the pellets back on, unchanged: on = off (1-a) + P a  =>  graded_on = on + (graded_off - off) (1 - a).
    # exact for any alpha estimate at a = 1 (the dot core stays byte-identical) and at a = 0 (additive glow keeps its hue).
    Af = A.astype(np.float32)[..., None]
    pm = M['pellets'][..., None]
    graded = np.where(pm, np.clip(v.on + (graded - off) * (1 - Af), 0, 1), graded)
    return graded, notes


def cast_pass(rgb, a, variant, kind):
    """the documented light pass ON TOP of the approved pixels. Returns new rgb (same alpha)."""
    if variant in ('now', 'B'):
        return rgb, {}
    m = a > 0.02
    lab = lab_of(rgb); L, C, h = lch(lab)
    if variant == 'A':
        gain, off, cm, knee, cap = 1.10, 7.0, 1.12, 78.0, 90.0
    else:  # C
        gain, off, cm, knee, cap = 1.06, 4.0, 1.10, 80.0, 90.0
    Ln = L * gain + off
    over = np.maximum(Ln - knee, 0)
    Ln = np.where(Ln > knee, knee + (cap - knee) * (1 - np.exp(-over / (cap - knee))), Ln)   # soft shoulder: never past `cap`
    # authored highlights (eyes/teeth/visor glints) keep their source value
    hl = L > 85
    Ln = np.where(hl, L, Ln)
    Cn = C * cm
    out = rgb.copy()
    out[m] = rgb_safe(from_lch(Ln, Cn, h))[m]
    return out, {'gain': gain, 'offset': off, 'chroma': cm, 'soft_knee': knee, 'cap': cap, 'authored_highlights_kept': 'L* > 85'}


def separation(a_union, variant, k=1.0):
    """C only: a thin dark separation contour 1-3 px OUTSIDE the silhouettes (the cast pixels are not touched)."""
    if variant != 'C':
        return None
    m = a_union > 0.5
    d = ndimage.distance_transform_edt(~m)
    ring = np.clip(1 - (d - 1.0 * k) / (2.2 * k), 0, 1) * (d > 0)
    ring = ndimage.gaussian_filter(ring, 0.6 * k)
    return (ring * 0.38).astype(np.float32)


def composite(v, board, figs, variant, warden, order):
    out = board.copy()
    ids = [i for i in order if i in figs and (not i.startswith('warden') or i == 'warden_' + warden)]
    # shadows first (the engine draws each shadow under its own sprite; all on the board plane)
    for i in ids:
        sh = figs[i]['shadow'][..., None]
        out = out * (1 - sh)
    a_union = np.zeros(out.shape[:2], np.float32)
    for i in ids:
        a_union = np.maximum(a_union, figs[i]['a'])
    sep = separation(a_union, variant, v.k)
    if sep is not None:
        out = out * (1 - sep[..., None]) + np.array([0.05, 0.03, 0.06])[None, None, :] * sep[..., None]
    params = {}
    for i in ids:
        rgb, p = cast_pass(figs[i]['rgb'], figs[i]['a'], variant, figs[i]['kind'])
        params = p or params
        al = figs[i]['a'][..., None]
        out = out * (1 - al) + rgb * al
    return out, params, sep


def load_figs(name):
    z = np.load(BUILD / ('figures-%s.npz' % name))
    ids = sorted({k.split('__')[0] for k in z.files})
    return {i: dict(rgb=z[i + '__rgb'].astype(np.float32), a=z[i + '__a'].astype(np.float32),
                    shadow=z[i + '__sh'].astype(np.float32)) for i in ids}


DRAW_ORDER = ['violet', 'pink', 'white', 'cyan_b', 'cyan_c', 'thief_a', 'thief_c', 'warden_bronze', 'warden_obsidian']  # ghosts idle layer, player, hunter


def stage_variants():
    if stage_done('variants'):
        print('variants: done (skip)'); return
    finfo = json.loads((BUILD / 'figures.json').read_text(encoding='utf8'))['figures']
    rec = {}
    for name in os.environ.get('ENVLIGHT_VIEWS', 'desktop,phone').split(','):
        v = View(name)
        Mz = np.load(BUILD / ('masks-%s.npz' % name)); M = {k: Mz[k] for k in Mz.files}
        Pz = np.load(BUILD / ('pellets-%s.npz' % name)); P, A = Pz['P'], Pz['A']
        figs = load_figs(name)
        for k in figs:
            figs[k]['kind'] = finfo[name][k]['kind']
        for var in VARIANTS:
            stop_check('variants/%s/%s' % (name, var))
            board, notes = grade_board(v, M, var, P, A)
            save_rgb(board, IMG / ('board-%s-%s.png' % (name, var)))
            for wd in WARDENS:
                comp, params, sep = composite(v, board, figs, var, wd, DRAW_ORDER)
                p = IMG / ('full-%s-%s-%s.png' % (name, var, wd))
                save_rgb(comp, p)
                rec['%s/%s/%s' % (name, var, wd)] = {'file': p.name, 'md5': md5(p)}
            rec['%s/%s/grade' % (name, var)] = notes
            rec['%s/%s/cast_pass' % (name, var)] = params
            log('- variants %s %s written' % (name, var))
    mark_done('variants', {'outputs': rec})
    log('### stage variants — DONE\n')
    print('variants ok')


# ---------------------------------------------------------------- stage: crops
def ctx_boxes(v, finfo, pad=(46, 70)):
    """one crop box per context = the union of its figures' sprite rects + padding, in canvas px."""
    boxes = {}
    for gid, f in finfo.items():
        c = f['context']
        x, y, w, h = f['rect']
        b = boxes.get(c, [1e9, 1e9, -1e9, -1e9])
        boxes[c] = [min(b[0], x), min(b[1], y), max(b[2], x + w), max(b[3], y + h)]
    out = {}
    for c, (x0, y0, x1, y1) in boxes.items():
        x0 -= pad[0]; x1 += pad[0]; y0 -= pad[0] * 0.6; y1 += pad[0] * 0.5
        out[c] = [int(max(0, x0)), int(max(0, y0)), int(min(v.W, x1)), int(min(v.H, y1))]
    return out


def stage_crops():
    if stage_done('crops'):
        print('crops: done (skip)'); return
    finfo = json.loads((BUILD / 'figures.json').read_text(encoding='utf8'))['figures']
    v = View('desktop')
    boxes = ctx_boxes(v, finfo['desktop'])
    rec = {'boxes': boxes}
    for var in VARIANTS:
        stop_check('crops/' + var)
        for wd in WARDENS:
            im = Image.open(IMG / ('full-desktop-%s-%s.png' % (var, wd)))
            for c, b in boxes.items():
                cr = im.crop(tuple(b))
                cr.save(IMG / ('ctx-%s-%s-%s-1x.png' % (c, var, wd)), optimize=True)
                cr.resize((cr.width * 3, cr.height * 3), Image.NEAREST).save(IMG / ('ctx-%s-%s-%s-3x.png' % (c, var, wd)), optimize=True)
            # warden strip: the same spot, tight
            wr = finfo['desktop']['warden_' + wd]['rect']
            wb = (wr[0] - 14, wr[1] - 8, wr[0] + wr[2] + 14, wr[1] + wr[3] + 10)
            cr = im.crop(wb)
            cr.resize((cr.width * 3, cr.height * 3), Image.NEAREST).save(IMG / ('warden-%s-%s-3x.png' % (var, wd)), optimize=True)
            cr.save(IMG / ('warden-%s-%s-1x.png' % (var, wd)), optimize=True)
        # phone: the page chrome from the real portrait screenshot with the graded + composited canvas pasted in
        vp = View('phone')
        page = Image.open(BUILD / 'page-phone-noactors.png').convert('RGB')
        rect = vp.g['capture']['rect']; dpr = vp.g['capture'].get('dpr', 3)
        for wd in WARDENS:
            canvas = Image.open(IMG / ('full-phone-%s-%s.png' % (var, wd))).convert('RGB')
            pg = page.copy()
            pg.paste(canvas, (int(round(rect[0] * dpr)), int(round(rect[1] * dpr))))
            pg.save(IMG / ('phone-%s-%s-device.png' % (var, wd)), optimize=True)
            pg.resize((390, 844), Image.LANCZOS).save(IMG / ('phone-%s-%s-css.png' % (var, wd)), optimize=True)
            # 1:1 device-pixel crop around the thief, and a 3x nearest of the CSS view there
            fx, fy = finfo['phone']['thief_c']['xy']
            X, Y = int(fx + rect[0] * dpr), int(fy + rect[1] * dpr)
            pg.crop((X - 200, Y - 170, X + 200, Y + 130)).save(IMG / ('phone-%s-%s-dev1x.png' % (var, wd)), optimize=True)
            css = pg.resize((390, 844), Image.LANCZOS)
            cx, cy = X // 3, Y // 3
            cc = css.crop((cx - 60, cy - 50, cx + 60, cy + 40))
            cc.resize((cc.width * 3, cc.height * 3), Image.NEAREST).save(IMG / ('phone-%s-%s-css3x.png' % (var, wd)), optimize=True)
    mark_done('crops', rec)
    log('### stage crops — DONE (boxes %s)\n' % json.dumps(boxes))
    print('crops ok')


# ---------------------------------------------------------------- stage: measure
def trimmed_mean(x, lo=0.15, hi=0.90):
    if x.size == 0:
        return float('nan')
    a, b = np.quantile(x, [lo, hi]); x = x[(x >= a) & (x <= b)]
    return float(x.mean()) if x.size else float('nan')


def rung(yv):
    if not (yv > 0):
        return None
    return int(np.argmin(np.abs(np.log(RUNGS) - math.log(yv))))


def wcag(y1, y2):
    hi, lo = max(y1, y2), min(y1, y2)
    return (hi + 0.05) / (lo + 0.05)


def de00(l1, l2):
    return float(sk.deltaE_ciede2000(np.asarray(l1).reshape(1, 1, 3), np.asarray(l2).reshape(1, 1, 3))[0, 0])


BROWN = {'hue': (25.0, 80.0), 'L_max': 48.0, 'C_range': (12.0, 68.0)}


def brown_check(rgb, pool):
    """BROWN = lava pixels in the warm hue window whose L* <= 48 and C* in 12-68 (a dull warm dark: brown/umber, not hot orange).
    FAIL if > 45 % of the lava is brown OR the big-surface median L* < 30 OR its median C* < 60.
    CALIBRATION (stated, not hidden): the first definition (30 % / L* 45 / C* 62) put the SHIPPED lava at L* 44.9 = a fail on
    a look nobody calls brown; the thresholds were moved to the midpoints between the shipped lava (good: 22 % / 44.9 / 87)
    and the old option ii (bad: 76 % / 16.2 / 34.9). Both results are recorded."""
    lab = lab_of(rgb); L, C, h = lch(lab)
    Lp, Cp, hp = L[pool], C[pool], h[pool]
    brown = (hp >= BROWN['hue'][0]) & (hp <= BROWN['hue'][1]) & (Lp <= BROWN['L_max']) & (Cp >= BROWN['C_range'][0]) & (Cp <= BROWN['C_range'][1])
    q = np.quantile(Lp, 0.87)
    big = Lp < q
    frac = float(brown.mean()); medL = float(np.median(Lp[big])); medC = float(np.median(Cp[big]))
    ok = (frac <= 0.45) and (medL >= 30) and (medC >= 60)
    first = (frac <= 0.30) and (medL >= 45) and (medC >= 62)       # the first, uncalibrated definition (kept for the record)
    return {'brown_frac': round(frac, 3), 'big_surface_median_L': round(medL, 1), 'big_surface_median_C': round(medC, 1), 'pass': bool(ok),
            'pass_first_definition': bool(first)}


def clip_check(rgb_sprite, a, src_rgb):
    """% of body pixels (alpha > 0.5) with L* > 92, EXCLUDING the authored highlights = pixels already L* > 85 in the approved source
    (eye whites, teeth, visor glints, specular dots). A pass that blows the body out fails; the authored whites do not count."""
    m = a > 0.5
    L = lab_of(rgb_sprite)[..., 0]; Ls = lab_of(src_rgb)[..., 0]
    body = m & ~(Ls > 85)
    if body.sum() == 0:
        return 0.0
    return float(100 * (L[body] > 92).mean())


def measure_view(img, board, M, figs, ids, src_figs, warden):
    lab = lab_of(img); Y = rel_lum(img)
    L, C, h = lch(lab)
    cast = np.zeros(img.shape[:2], bool)
    for i in ids:
        cast |= figs[i]['a'] > 0.5
    shadow = np.zeros(img.shape[:2], bool)
    for i in ids:
        shadow |= figs[i]['shadow'] > 0.05
    free = ~cast & ~ndimage.binary_dilation(cast, iterations=2) & ~shadow
    lane = M['lane'] & ~M['pellets'] & ~M['seam'] & free
    pool = M['pool'] & free
    Lpool = L[pool]; q = np.quantile(Lpool, 0.87)
    hot = pool & (L >= q); big = pool & (L < q)
    out = {'zones': {}, 'figures': {}}
    for zname, zm in (('lane', lane), ('lava_big', big), ('lava_hotspots', hot), ('mass', M['mass'] & ~M['seam'] & free),
                      ('wall', M['wall']), ('playfield', M['board'] & free)):
        yv = trimmed_mean(Y[zm])
        out['zones'][zname] = {'Y': round(yv, 4), 'rung': rung(yv), 'L_mean': round(float(L[zm].mean()), 1),
                               'C_mean': round(float(C[zm].mean()), 1)}
    out['lava'] = {'median_C': round(float(np.median(C[pool])), 1), 'median_hue': round(float(np.median(h[pool])), 1),
                   'big_L': round(float(np.median(L[big])), 1), 'hotspot_L': round(float(L[hot].mean()), 1),
                   'hot_minus_big_L': round(float(L[hot].mean() - np.median(L[big])), 1),
                   'big_texture_sd_L': round(float(np.std(L[big])), 2),
                   'brown': brown_check(img, pool)}
    # dots vs lane: dot cores = pellet pixels with the top 30 % luminance of the pellet mask
    pm = M['pellets'] & free
    ycore = Y[pm]; core = pm & (Y >= np.quantile(ycore, 0.70))
    out['dots_vs_lane_wcag'] = round(wcag(trimmed_mean(Y[core], 0.1, 0.95), out['zones']['lane']['Y']), 2)
    out['wall_vs_playfield'] = {'wall_L': out['zones']['wall']['L_mean'], 'playfield_L': out['zones']['playfield']['L_mean'],
                                'wall_C': out['zones']['wall']['C_mean'], 'playfield_C': out['zones']['playfield']['C_mean']}
    ghost_labs = {}
    for i in ids:
        a = figs[i]['a']; m = a > 0.5
        body = m & ~(lab_of(src_figs[i]['rgb'])[..., 0] > 85)
        yv = trimmed_mean(Y[body], 0.10, 0.95)
        d = ndimage.distance_transform_edt(~m)
        ring = (d >= 6) & (d <= 12) & ~cast
        yr = trimmed_mean(Y[ring], 0.05, 0.95)
        lb = np.median(lab[body], axis=0); lr = np.median(lab[ring], axis=0)
        Lb = L[body]
        out['figures'][i] = {
            'Y': round(yv, 4), 'rung': rung(yv), 'ring_Y': round(yr, 4),
            'wcag_vs_ring': round(wcag(yv, yr), 2), 'dL_vs_ring': round(abs(float(lb[0] - lr[0])), 1), 'dE00_vs_ring': round(de00(lb, lr), 1),
            'clip_pct': round(clip_check(img, a, src_figs[i]['rgb']), 2),
            'median_C': round(float(np.median(C[body])), 1), 'form_p10_p90_L': round(float(np.quantile(Lb, 0.9) - np.quantile(Lb, 0.1)), 1),
        }
        if i in ('violet', 'pink', 'white', 'cyan_c', 'cyan_b'):
            ch = np.hypot(lab[body][:, 1], lab[body][:, 2])
            keep = ch >= np.quantile(ch, 0.45)
            ghost_labs[i] = np.median(lab[body][keep], axis=0)
    names = ['cyan_c', 'violet', 'pink', 'white']
    pairs = [(a, b, de00(ghost_labs[a], ghost_labs[b])) for k, a in enumerate(names) for b in names[k + 1:]]
    mn = min(pairs, key=lambda t: t[2])
    out['ghost_min_dE00'] = {'value': round(mn[2], 1), 'pair': [mn[0], mn[1]]}
    return out


def stage_measure():
    if stage_done('measure'):
        print('measure: done (skip)'); return
    stop_check('measure')
    v = View('desktop')
    Mz = np.load(BUILD / 'masks-desktop.npz'); M = {k: Mz[k] for k in Mz.files}
    figs = load_figs('desktop')
    res = {'ladder': [round(float(x), 4) for x in RUNGS], 'definitions': {
        'ladder': 'relative luminance Y (sRGB), rung i = 0.015 x 1.95^i, nearest in log; zone value = trimmed mean (15-90 %) outside cast + 2 px + shadows',
        'ring': 'the IMMEDIATE surround: 6-12 board px outside the figure silhouette (alpha > 0.5), other figures excluded, shadows included (they are what the eye sees there)',
        'body': 'figure pixels alpha > 0.5 minus authored highlights (L* > 85 in the approved source)',
        'clipping': 'body pixels with L* > 92 (authored highlights excluded, see body); pass <= 1 %',
        'brown': 'lava pixels with Lab hue 25-80, L* <= 48 and C* 12-68; FAIL if > 45 % brown OR big-surface median L* < 30 OR median C* < 60 (midpoints between shipped lava and old option ii; the first definition 30 % / 45 / 62 failed the shipped lava at L* 44.9 and is kept as pass_first_definition)',
        'hotspots': 'lava pixels in the top 13 % of L*; big surface = the other 87 %',
        'chroma_retention': 'median body C* / median body C* in `now`', 'form_spread': 'body L* p90 - p10 (form shadows kept if >= now)',
        'ghost_min_dE00': 'min CIEDE2000 between the high-chroma body medians of cyan_c, violet, pink, white'}}
    base = {}
    for var in VARIANTS:
        for wd in WARDENS:
            stop_check('measure/%s/%s' % (var, wd))
            img = load_rgb(IMG / ('full-desktop-%s-%s.png' % (var, wd)))
            board = load_rgb(IMG / ('board-desktop-%s.png' % var))
            ids = [i for i in DRAW_ORDER if i in figs and (not i.startswith('warden') or i == 'warden_' + wd)]
            r = measure_view(img, board, M, figs, ids, figs, wd)
            res['%s/%s' % (var, wd)] = r
            if var == 'now':
                base[wd] = r
    for var in VARIANTS:
        for wd in WARDENS:
            r = res['%s/%s' % (var, wd)]
            for i, f in r['figures'].items():
                b = base[wd]['figures'][i]
                f['chroma_retention'] = round(f['median_C'] / max(b['median_C'], 1e-3), 3)
                f['form_spread_vs_now'] = round(f['form_p10_p90_L'] - b['form_p10_p90_L'], 1)
    # ---- must-fail controls
    ctrl = {}
    old = GAME / 'output/for-tim-20260915/b0'
    oi = load_rgb(old / 'option-ii-lane-light.png'); oc = load_rgb(old / 'current-board.png')
    # the old capture is the same camera (1568 wide canvas crop); its own lava pool = our pool mask where it overlaps, AND warm in the OLD current board
    Hh = min(oi.shape[0], M['pool'].shape[0])
    lab_c = lab_of(oc[:Hh]); Lc, Cc, hc = lch(lab_c)
    pool_old = M['lavagrid'][:Hh] & (Cc >= 30) & (hc >= 12) & (hc <= 80) & (Lc >= 18)
    pool_old = ndimage.binary_dilation(M['lavagrid'][:Hh], iterations=2) & pool_old
    ctrl['old_option_ii_lava'] = brown_check(oi[:Hh], pool_old)
    ctrl['old_current_lava_same_mask'] = brown_check(oc[:Hh], pool_old)
    ctrl['old_option_ii_lava']['expected'] = 'FAIL'
    # blown-out cast: the thief + cyan pushed L* +38 with no shoulder (what "white, overexposed bodies" means)
    blow = {}
    for i in ('thief_c', 'cyan_c', 'white'):
        f = figs[i]; lab = lab_of(f['rgb']); lab2 = lab.copy(); lab2[..., 0] = np.clip(lab[..., 0] * 1.05 + 38, 0, 100)
        rgb2 = rgb_of(lab2)
        blow[i] = round(clip_check(rgb2, f['a'], f['rgb']), 2)
    ctrl['blown_cast_clip_pct'] = {k: v_ for k, v_ in blow.items()}
    ctrl['blown_cast_expected'] = 'FAIL (> 1 %)'
    ctrl['blown_cast_pass'] = bool(all(x <= 1.0 for x in blow.values()))
    res['controls'] = ctrl
    (BUILD / 'measurements.json').write_text(json.dumps(res, indent=1), encoding='utf8')
    mark_done('measure', {'file': 'build/measurements.json', 'md5': md5(BUILD / 'measurements.json'),
                          'controls': {'old_option_ii_brown_pass': ctrl['old_option_ii_lava']['pass'], 'blown_cast_pass': ctrl['blown_cast_pass']}})
    log('### stage measure — DONE (controls: old option ii brown check pass=%s [must be False]; blown cast clip pass=%s [must be False])\n'
        % (ctrl['old_option_ii_lava']['pass'], ctrl['blown_cast_pass']))
    print('measure ok', json.dumps(ctrl))


if __name__ == '__main__':
    for d in (BUILD, IMG, MASKS):
        d.mkdir(exist_ok=True)
    want = [a for a in sys.argv[1:] if not a.startswith('--')] or ['masks', 'figures', 'variants', 'crops', 'measure', 'html']
    fns = {'masks': stage_masks, 'figures': stage_figures, 'variants': stage_variants, 'crops': stage_crops, 'measure': stage_measure}
    for s in want:
        if s == 'html':
            import importlib.util
            spec = importlib.util.spec_from_file_location('mkhtml', WORK / 'tools' / 'make_html.py')
            mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
            stop_check('html'); mod.main()
        else:
            fns[s]()
