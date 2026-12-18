"""build-light-compare-r2.py -- fix round r2 of the env light comparison (codotty, 2026-09-28).

    python output/env-light-20260928/build-light-compare-r2.py [stage ...] [--force]
    stages: probe masks figures variants crops measure html

Reuses the r1 module read-only (helpers, View, the engine-accurate sprite placement) and the r1 board captures in build/.
Writes ONLY build-r2/, img-r2/, masks-r2/, LIGHT-COMPARE-R2.html, BUILD-LOG-R2.md. r1 outputs are never touched.

What r2 changes (verotty VERDICT r1 + game-art-director JUDGEMENT):
  1 lava mask = the PAINTED molten surface (C* >= 50, L* >= 25, warm hue, inside the lava grid), holes < 80 px filled (veins),
    boulders stay out; graded only on the core pulled back ~2 px from the painted rim; the stone band 0-7 px round the lava
    and the boulders keep their `now` pixels in B and C (an identity zone, not a lava or stone grade).
  2 lava keeps its paint: L* = compressed LOW band (8 px) + the full fine band; warmth/saturation pushed; hotspots are the
    painting's own brightest veins, boosted only >= ~1 tile from a lane; bright veins inside that margin are calmed.
  3 boulders = identity (dark, solid).
  4 walls darker by VALUE, hue kept, chroma x0.85; warm accents (mushrooms, cracks) stay orange; the wrap-tunnel mouths and
    their approach are playfield.
  5 cast pass = monotone sine lift (L + A sin(pi L/95), no highlight switch) -> no kink at L* 85; exposure gate that can fail.
  6 warden contrast by body MEDIAN and trimmed mean; a second warden spot next to bright lava.
  7 brown check = first definition on the painted-lava mask + a graded darkening probe.
"""
import sys, os, json, math, time, importlib.util
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage import morphology

WORK = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location('r1', WORK / 'build-light-compare.py')
R = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(R)
GAME = R.GAME
B1 = WORK / 'build'
BUILD = WORK / 'build-r2'
IMG = WORK / 'img-r2'
MASKS = WORK / 'masks-r2'
LOG = WORK / 'BUILD-LOG-R2.md'
FORCE = '--force' in sys.argv
VARIANTS = ['now', 'A', 'B', 'C']
WARDENS = ['bronze', 'obsidian']
lab_of, lch, from_lch, rgb_safe, smoothstep = R.lab_of, R.lch, R.from_lch, R.rgb_safe, R.smoothstep
masked_base, rel_lum, save_rgb, load_rgb, md5 = R.masked_base, R.rel_lum, R.save_rgb, R.load_rgb, R.md5
TILE_DESK = 18.9


def log(msg):
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(msg.rstrip() + '\n')


def stop_check(where):
    hit = [str(p) for p in R.STOPS if p.exists()]
    if hit:
        log('\n### STOP at %s (%s)\n- flag: %s\n- resume: rerun `python output/env-light-20260928/build-light-compare-r2.py` '
            '(finished stages are skipped via build-r2/<stage>.json).\n' % (where, time.strftime('%Y-%m-%d %H:%M:%S'), hit[0]))
        print('STOP flag present:', hit[0]); sys.exit(3)


def stage_done(name):
    return (BUILD / (name + '.json')).exists() and not FORCE


def mark_done(name, payload):
    payload = dict(payload); payload['stage'] = name; payload['done_at'] = time.strftime('%Y-%m-%dT%H:%M:%S')
    (BUILD / (name + '.json')).write_text(json.dumps(payload, indent=1), encoding='utf8')


# ---------------------------------------------------------------- probe: the engine's lava bounce, recomputed + checked
def lava_bounce_at(g, col, row, reach=2.2, norm=3.2):
    """lavaBounceAt() (js/xlplay.js) in Python, over B.MAP.grid_rows '0' on the 40x22 lava grid."""
    gr = g['grid_rows']; LR, LC = len(gr), len(gr[0]); W, H = g['cols'], g['rows']
    kx, ky = LC / W, LR / H
    px, py = col + 0.5, row + 0.5
    lc, lr = px * kx, py * ky
    span = math.ceil(reach * max(kx, ky)) + 2
    wx = wy = sw = 0.0
    for j in range(math.floor(lr) - span, math.floor(lr) + span + 1):
        if j < 0 or j >= LR: continue
        for i in range(math.floor(lc) - span, math.floor(lc) + span + 1):
            if i < 0 or i >= LC or gr[j][i] != '0': continue
            x0, x1, y0, y1 = i / kx, (i + 1) / kx, j / ky, (j + 1) / ky
            nx, ny = min(max(px, x0), x1), min(max(py, y0), y1)
            dx, dy = nx - px, ny - py
            d = math.hypot(dx, dy)
            if d >= reach: continue
            w = 1 - d / reach
            if d < 1e-6:
                dx, dy = (x0 + x1) / 2 - px, (y0 + y1) / 2 - py
                d = math.hypot(dx, dy) or 1
            wx += w * dx / d; wy += w * dy / d; sw += w
    ln = math.hypot(wx, wy)
    return {'s': max(0, min(1, sw / norm)), 'dx': wx / ln if ln > 1e-6 else 0, 'dy': wy / ln if ln > 1e-6 else 0}


def stage_probe():
    if stage_done('probe'):
        print('probe: done (skip)'); return
    stop_check('probe')
    g = json.loads((B1 / 'geometry-desktop.json').read_text(encoding='utf8'))
    p1 = json.loads((B1 / 'probe-bounce.json').read_text(encoding='utf8'))
    worst = 0.0
    for key, v in p1['cells'].items():
        c, r = map(int, key.split(','))
        mine = lava_bounce_at(g, c, r)
        worst = max(worst, max(abs(mine[k] - v['bounce'][k]) for k in ('s', 'dx', 'dy')))
    assert worst < 1e-9, 'python lavaBounceAt disagrees with the engine by %g' % worst
    pl = json.loads((B1 / 'placement.json').read_text(encoding='utf8'))
    pl['figures'].append({'id': 'wardenlava', 'context': 'd_warden_lava', 'cell': [28, 23],
                          'source': 'same warden tiles as `warden`, second spot: a lane square 6 px from a bright pool (r2, judge item: never tested next to lava)'})
    pl['contexts']['d_warden_lava'] = {'label_nl': 'bewaker direct naast fel lava', 'cells': [[28, 23]]}
    (BUILD / 'placement-r2.json').write_text(json.dumps(pl, indent=1), encoding='utf8')
    cells = dict(p1['cells'])
    k0, k1, k2 = [next(k for k in g['cells'] if (k['c'], k['r']) == cc) for cc in ((28, 23), (29, 23), (28, 24))]
    cells['28,23'] = {'bounce': lava_bounce_at(g, 28, 23), 'ex': [k1['x'] - k0['x'], k1['y'] - k0['y']], 'ey': [k2['x'] - k0['x'], k2['y'] - k0['y']],
                      'note': 'computed by the python port (matches the engine __lavaBounce on the 8 r1 cells, max |diff| %.1e)' % worst}
    (BUILD / 'probe-bounce.json').write_text(json.dumps({'cells': cells, 'flicker': p1['flicker']}, indent=1), encoding='utf8')
    mark_done('probe', {'python_vs_engine_max_abs_diff': worst, 'new_cell': [28, 23], 'bounce': cells['28,23']['bounce']})
    log('### stage probe — DONE\n- lavaBounceAt ported to Python; equals the engine\'s own answers on the 8 r1 cells (max |diff| %.1e), used for the new warden spot (28,23).\n' % worst)
    print('probe ok', worst)


# ---------------------------------------------------------------- masks r2
def paint_mask(rgb, lavagrid, k):
    lab = lab_of(rgb); L, C, h = lch(lab)
    zone = ndimage.binary_dilation(lavagrid, iterations=max(1, int(round(3 * k))))
    paint = zone & (C >= 50) & (L >= 25) & (h >= 15) & (h <= 80)
    paint = ndimage.binary_closing(paint, np.ones((3, 3), bool))
    paint = morphology.remove_small_objects(paint, int(30 * k * k))
    filled = morphology.remove_small_holes(paint, int(80 * k * k))           # veins inside the pool are part of the painting
    boulders = ndimage.binary_fill_holes(filled) & ~filled & zone            # bigger dark holes = boulders
    return filled, boulders


def build_masks_r2(v):
    k = v.k
    M1 = dict(np.load(B1 / ('masks-%s.npz' % v.name)))
    board = M1['board']
    pool, boulders = paint_mask(v.off, M1['lavagrid'], k)
    core = ndimage.binary_erosion(pool, iterations=max(1, int(round(2 * k))))
    near = ndimage.distance_transform_edt(~pool)
    rim = (near > 0) & (near <= 7 * k) & board                             # stone within 7 px of the painted lava
    lab = lab_of(v.off); L, C, h = lch(lab)
    seam = board & ~ndimage.binary_dilation(pool, iterations=2) & (C >= 40) & (h >= 12) & (h <= 80) & (L >= 30)
    # wrap tunnels: the mouths and their approach (rows 12.5-15.5 beyond both board edges) are playfield
    tun = v.poly_mask([[v.to_screen(-9.5, 11.8), v.to_screen(-0.5, 11.8), v.to_screen(-0.5, 15.9), v.to_screen(-9.5, 15.9)],
                       [v.to_screen(v.cols - 0.5, 11.8), v.to_screen(v.cols + 8.5, 11.8), v.to_screen(v.cols + 8.5, 15.9), v.to_screen(v.cols - 0.5, 15.9)]])
    play = board | tun
    wall = ~play
    accent = wall & (C >= 35) & (h >= 15) & (h <= 80) & (L >= 30)           # glowing mushrooms + lava cracks in the cave
    route = M1['route']
    lane = route & ~pool
    mass = play & ~route & ~pool
    return dict(board=board, play=play, tunnel=tun & ~board, route=route, lavagrid=M1['lavagrid'], pool=pool, core=core, boulders=boulders,
                rim=rim, seam=seam, pellets=M1['pellets'], lane=lane, mass=mass, wall=wall, accent=accent)


def stage_masks():
    if stage_done('masks'):
        print('masks: done (skip)'); return
    out = {}
    for name in ('desktop', 'phone'):
        stop_check('masks/' + name)
        v = R.View(name)
        M = build_masks_r2(v)
        np.savez_compressed(BUILD / ('masks-%s.npz' % name), **M)
        dbg = np.zeros((v.H, v.W, 3), np.uint8)
        dbg[M['wall']] = (40, 30, 55); dbg[M['accent']] = (200, 120, 40); dbg[M['tunnel']] = (60, 90, 60)
        dbg[M['mass']] = (90, 80, 90); dbg[M['lane']] = (70, 120, 170); dbg[M['rim']] = (150, 150, 150)
        dbg[M['pool']] = (255, 110, 20); dbg[M['core']] = (255, 150, 60); dbg[M['boulders']] = (20, 20, 20)
        dbg[M['seam']] = (255, 210, 60); dbg[M['pellets']] = (255, 255, 255)
        Image.fromarray(dbg).save(MASKS / ('zones-%s.png' % name), optimize=True)
        base = (v.on * 255).astype(np.uint8)
        Image.blend(Image.fromarray(base), Image.fromarray(dbg), 0.45).save(MASKS / ('zones-over-%s.png' % name), optimize=True)
        out[name] = {kk: int(m.sum()) for kk, m in M.items()}
        out[name]['k'] = v.k
    mark_done('masks', {'pixels': out})
    log('### stage masks — DONE\n- painted lava %d px desktop (r1 pool 214951); boulders %d; stone rim band (<= 7 px) %d; tunnel playfield %d. Debug: masks-r2/zones-*.png, zones-over-*.png.\n'
        % (out['desktop']['pool'], out['desktop']['boulders'], out['desktop']['rim'], out['desktop']['tunnel']))
    print('masks', json.dumps({n: {kk: out[n][kk] for kk in ('pool', 'boulders', 'rim', 'tunnel')} for n in out}))


# ---------------------------------------------------------------- figures r2 (r1 placement + the lava warden spot)
def build_figures(v, placement, probe):
    W, H = v.W, v.H
    E = R.ENG
    tiles = {'thief': R.r4_cell('thief'), 'cyan': R.r4_cell('cyan'),
             'violet': R.engine_tile(GAME / 'assets/ghosts-small/violet_D.png'),
             'pink': R.engine_tile(GAME / 'assets/ghosts-small/pink_D.png'),
             'white': R.engine_tile(GAME / 'assets/ghosts-small/white_D.png'),
             'bronze': R.engine_tile(GAME / 'assets/hunter/walk_D.png'), 'obsidian': R.obsidian_tile()}
    figs = {}
    for f in placement['figures']:
        fid, (c, r) = f['id'], f['cell']
        x, y, s = v.cell(c, r)
        k0 = v.to_screen(c, r); k1 = v.to_screen(c + 1, r); k2 = v.to_screen(c, r + 1)
        axes = ((k1[0] - k0[0], k1[1] - k0[1]), (k2[0] - k0[0], k2[1] - k0[1]))
        base = fid.split('_')[0]
        ids = [fid + '_bronze', fid + '_obsidian'] if base in ('warden', 'wardenlava') else [fid]
        for gid in ids:
            if base in ('thief', 'cyan'):
                tile, rec = tiles[base]
                kk = s / R.TILE_BOARD_PX
                rw, rh = round(rec['cell_board'][0] * kk), round(rec['cell_board'][1] * kk)
                rx, ry = rw / rec['cell_board'][0], rh / rec['cell_board'][1]
                rgb, a, rect = R.place_sprite(W, H, tile, x - rec['root_board'][0] * rx, y - rec['root_board'][1] * ry, rw, rh)
                sh = R.ellipse_alpha(W, H, x, y + E['PLAYER_SHADOW_RY_CELLS'] * s, E['PLAYER_SHADOW_RX_CELLS'] * s, E['PLAYER_SHADOW_RY_CELLS'] * s, E['SHADOW_ALPHA'])
                kind = 'r4'
            elif base in ('violet', 'pink', 'white'):
                ra = E['GHOST_ART_RADIUS_CELLS'] * s
                rgb, a, rect = R.place_sprite(W, H, tiles[base], x - ra, y - E['GHOST_ART_LIFT_CELLS'] * s - ra, 2 * ra, 2 * ra)
                drop = R.shadow_drop('ghost', E['GHOST_ART_LIFT_CELLS'], E['GHOST_ART_RADIUS_CELLS'], E['PLAYER_SHADOW_RY_CELLS'], E['GHOST_SHADOW_DROP_CELLS'])
                sh = R.ellipse_alpha(W, H, x, y + drop * s, E['PLAYER_SHADOW_RX_CELLS'] * s, E['PLAYER_SHADOW_RY_CELLS'] * s, E['SHADOW_ALPHA'])
                rgb, _ = R.lava_bounce(rgb, a, rect, '%d,%d' % (c, r), probe, axes)
                kind = 's38-ghost'
            else:
                colour = gid.split('_')[1]
                ra = E['HUNTER_ART_RADIUS_CELLS'] * s; lift = E['HUNTER_ART_LIFT_CELLS'] * s
                rgb, a, rect = R.place_sprite(W, H, tiles[colour], x - ra, y - lift - ra, 2 * ra, 2 * ra)
                m = E['HUNTER_SHADOW_MUL']
                drop = R.shadow_drop('hunter', E['HUNTER_ART_LIFT_CELLS'], E['HUNTER_ART_RADIUS_CELLS'], E['PLAYER_SHADOW_RY_CELLS'] * m, E['HUNTER_ART_SHADOW_DROP_CELLS'])
                sh = R.ellipse_alpha(W, H, x, y + drop * s, E['PLAYER_SHADOW_RX_CELLS'] * s * m, E['PLAYER_SHADOW_RY_CELLS'] * s * m, E['SHADOW_ALPHA'])
                rgb, _ = R.lava_bounce(rgb, a, rect, '%d,%d' % (c, r), probe, axes)
                kind = 'hunter'
            figs[gid] = dict(rgb=rgb, a=a, shadow=sh, rect=rect, kind=kind, xy=(x, y), s=s, context=f['context'], cell=(c, r))
    return figs


def stage_figures():
    if stage_done('figures'):
        print('figures: done (skip)'); return
    placement = json.loads((BUILD / 'placement-r2.json').read_text(encoding='utf8'))
    probe = json.loads((BUILD / 'probe-bounce.json').read_text(encoding='utf8'))
    info = {}
    for name in ('desktop', 'phone'):
        stop_check('figures/' + name)
        v = R.View(name)
        figs = build_figures(v, placement, probe)
        np.savez_compressed(BUILD / ('figures-%s.npz' % name),
                            **{'%s__rgb' % kk: f['rgb'].astype(np.float16) for kk, f in figs.items()},
                            **{'%s__a' % kk: f['a'].astype(np.float16) for kk, f in figs.items()},
                            **{'%s__sh' % kk: f['shadow'].astype(np.float16) for kk, f in figs.items()})
        info[name] = {kk: {q: (list(w) if isinstance(w, tuple) else w) for q, w in f.items() if q not in ('rgb', 'a', 'shadow')} for kk, f in figs.items()}
    mark_done('figures', {'figures': info})
    log('### stage figures — DONE (r1 placement + wardenlava at (28,23), both colours)\n')
    print('figures ok')


def load_figs(name):
    z = np.load(BUILD / ('figures-%s.npz' % name))
    ids = sorted({kk.split('__')[0] for kk in z.files})
    return {i: dict(rgb=z[i + '__rgb'].astype(np.float32), a=z[i + '__a'].astype(np.float32), shadow=z[i + '__sh'].astype(np.float32)) for i in ids}


DRAW_ORDER = ['violet', 'pink', 'white', 'cyan_b', 'cyan_c', 'thief_a', 'thief_c',
              'warden_bronze', 'warden_obsidian', 'wardenlava_bronze', 'wardenlava_obsidian']


def ids_for(figs, warden):
    return [i for i in DRAW_ORDER if i in figs and (not i.startswith('warden') or i.endswith('_' + warden))]


# ---------------------------------------------------------------- grades r2
def grade_board(v, M, variant, P, A):
    off = v.off
    if variant == 'now':
        return v.on.copy(), {}
    k = v.k
    lab = lab_of(off); L, C, h = lch(lab)
    g = lambda m, s: ndimage.gaussian_filter(m.astype(np.float32), s)
    pool = M['pool']
    w_pool = np.clip(g(M['core'], 1.0 * k) * pool, 0, 1)
    # within 3 px of the painted rim only pixels that ARE lava-coloured in `now` may take the lava grade, so a dark
    # crust pixel at the edge can never be pushed over the lava threshold onto the stone side (edge-band gate)
    lc_now = (C >= 50) & (L >= 25) & (h >= 15) & (h <= 80)
    interior = ndimage.distance_transform_edt(pool) > 3 * k
    w_pool = w_pool * np.maximum(g(lc_now & pool, 0.6 * k), interior.astype(np.float32))
    keep = pool | M['boulders'] | (M['rim'] | M['tunnel'] if variant in ('B', 'C') else np.zeros_like(pool))
    w_keep = np.clip(g(keep, 1.2 * k), 0, 1) * (1 - w_pool)
    free = 1 - w_pool - w_keep
    w_wall = g(M['wall'], 6.0 * k) * free
    w_lane = g(ndimage.binary_dilation(M['lane'], iterations=max(1, int(round(2 * k)))), 3.5 * k) * (free - w_wall)
    w_mass = np.clip(free - w_wall - w_lane, 0, 1)
    # every warm-saturated stone pixel (glowing cracks AND their dim lava-lit edges, any L*) takes the seam rule, which never
    # lifts L*: a lighter lane must not push a crack edge over the lava threshold (edge-band gate)
    seam_any = M['play'] & ~pool & (C >= 40) & (h >= 12) & (h <= 80)
    w_seam = np.clip(g(seam_any, 0.6 * k) * 1.5, 0, 1) * (1 - w_pool - w_keep)
    acc = g(M['accent'], 0.8 * k) * w_wall
    tile = TILE_DESK * k
    notes = {}
    ident = (L, C, h)
    if variant == 'A':
        z = {'lane': (L * 0.74, C * 0.90, h), 'mass': (L * 0.70, C * 0.90, h), 'wall': (L * 0.72, C * 0.85, h),
             'pool': ident, 'seam': (L * 0.92, C, h), 'accent': (L * 0.90, C, h)}
        notes = {'lane': 'L* x0.74, C* x0.90', 'mass (incl. the lava-lit rims: A darkens all stone)': 'L* x0.70, C* x0.90',
                 'wall': 'L* x0.72, C* x0.85, hue kept', 'lava + boulders': 'unchanged (identity)', 'seam': 'L* x0.92'}
    else:
        low = masked_base(L, pool, 8.0 * k)
        det = L - low
        dist_lane = ndimage.distance_transform_edt(~M['route'])
        margin = 1 - smoothstep(0.8 * tile, 1.3 * tile, dist_lane)          # 1 within ~1 tile of a lane
        q = np.quantile(L[M['core']], [0.93, 0.985])
        vein = smoothstep(q[0], q[1], L) * pool                              # the painting's own brightest veins
        dh = ((h - 45 + 180) % 360) - 180
        if variant == 'B':
            Lp = 56.0 + 0.45 * (low - 56.0) + 0.85 * det - 0.35 * margin * np.maximum(det, 0)
            Cp = C * 1.05
            hp = h - 0.40 * dh
            z = {'lane': (np.minimum(L * 1.16 + 5.0, 64), C * 0.95, h), 'mass': (L * 1.06 + 1.5, C, h), 'wall': (L * 0.90, C, h),
                 'pool': (Lp, Cp, hp), 'seam': ident, 'accent': ident}
            notes = {'lava': 'painted pixels kept: low band (8 px) compressed x0.45 around L* 56, fine band x0.85; bright veins within ~1 tile of a lane '
                             'calmed by 35 %; C* x1.05 (gamut-safe); hue pulled 40 % toward 45 (hot orange). Rim stone (<= 7 px) + boulders = now.',
                     'lane': 'L* x1.16 + 5 (cap 64), C* x0.95', 'mass': 'L* x1.06 + 1.5', 'wall': 'L* x0.90'}
        else:
            Lp = 55.0 + 0.60 * (low - 55.0) + 2.0 + 1.0 * det - 0.45 * margin * np.maximum(det, 0) + 6.0 * vein * (1 - margin)
            Cp = C * 1.10 * (1 - 0.10 * vein * (1 - margin))
            hp = (h - 0.35 * dh) * (1 - 0.6 * vein * (1 - margin)) + 62.0 * 0.6 * vein * (1 - margin)
            lbase = masked_base(L, M['play'] & ~pool, 2.5 * k)
            Llane = np.clip((lbase + 0.70 * (L - lbase)) * 1.02 + 3.0, 0, 60)
            dl = ((h - 322 + 180) % 360) - 180
            hlane = h - np.clip(dl, -10, 10) * 0.45 * (np.abs(dl) < 70)
            yy, xx = np.mgrid[0:v.H, 0:v.W]
            rad = np.hypot((xx - v.W / 2) / (v.W * 0.62), (yy - v.H * 0.52) / (v.H * 0.70))
            vig = 1 - 0.20 * smoothstep(0.55, 1.15, rad)
            z = {'lane': (Llane, C * 0.78, hlane), 'mass': (L * 0.80, C * 0.82, hlane), 'wall': (L * 0.66 * vig, C * 0.85, h),
                 'pool': (Lp, Cp, hp), 'seam': (L * 0.86, C * 0.92, h), 'accent': (L * 0.88, C, h)}
            notes = {'lava': 'painted pixels kept: low band (8 px) compressed x0.60 around L* 55 (+2), fine band x1.0 (crack art intact); '
                             'hotspots = the painting\'s own top 1.5-7 % veins, +6 L*, toward hue 62, ONLY >= ~1 tile from a lane; inside that margin '
                             'bright veins are calmed 45 %; C* x1.10 gamut-safe; hue pulled 35 % toward 45. Rim stone (<= 7 px) + boulders = now.',
                     'lane': 'texture x0.70 then x1.02 + 3 (cap 60), C* x0.78, hue nudged <= 4.5 deg toward 322', 'mass': 'L* x0.80, C* x0.82',
                     'wall': 'L* x0.66 x vignette (to -20 %), C* x0.85, hue kept (no olive)', 'accent (mushrooms, cave cracks)': 'L* x0.88, C* and hue kept',
                     'tunnels': 'mouths + approach = playfield, kept at their `now` pixels (not darkened)'}
    labs = {kk: from_lch(*z[kk]) for kk in z}
    lab2 = (labs['lane'] * w_lane[..., None] + labs['mass'] * w_mass[..., None] + labs['wall'] * w_wall[..., None]
            + labs['pool'] * w_pool[..., None] + lab * w_keep[..., None])
    lab2 = lab2 * (1 - w_seam[..., None]) + labs['seam'] * w_seam[..., None]
    lab2 = lab2 * (1 - acc[..., None]) + labs['accent'] * acc[..., None]
    graded = rgb_safe(lab2)
    keepm = (w_keep > 0.999)
    graded[keepm] = off[keepm]                     # identity zone = the captured pixels exactly
    Af = A.astype(np.float32)[..., None]
    pm = M['pellets'][..., None]
    graded = np.where(pm, np.clip(v.on + (graded - off) * (1 - Af), 0, 1), graded)
    return graded, notes


CAST_AMP = {'A': 9.0, 'C': 4.0}
CAST_CHROMA = {'A': 1.10, 'C': 1.06}


def tone(L, amp):
    """monotone lift: L + amp sin(pi L / 95) for L in [0, 95], identity above; d/dL >= 1 - amp pi / 95 > 0."""
    Lc = np.clip(L, 0, 95)
    return np.where(L <= 95, L + amp * np.sin(np.pi * Lc / 95.0), L)


def cast_pass(rgb, a, variant):
    if variant not in CAST_AMP:
        return rgb, {}
    m = a > 0.02
    lab = lab_of(rgb); L, C, h = lch(lab)
    out = rgb.copy()
    out[m] = rgb_safe(from_lch(tone(L, CAST_AMP[variant]), C * CAST_CHROMA[variant], h))[m]
    return out, {'curve': 'L + %.0f sin(pi L/95) (monotone, identity at 0 and >= 95)' % CAST_AMP[variant], 'chroma': CAST_CHROMA[variant]}


def composite(v, board, figs, variant, warden):
    out = board.copy()
    ids = ids_for(figs, warden)
    for i in ids:
        out = out * (1 - figs[i]['shadow'][..., None])
    a_union = np.zeros(out.shape[:2], np.float32)
    for i in ids:
        a_union = np.maximum(a_union, figs[i]['a'])
    sep = R.separation(a_union, variant, v.k)
    if sep is not None:
        out = out * (1 - sep[..., None]) + np.array([0.05, 0.03, 0.06])[None, None, :] * sep[..., None]
    params = {}
    for i in ids:
        rgb, p = cast_pass(figs[i]['rgb'], figs[i]['a'], variant)
        params = p or params
        al = figs[i]['a'][..., None]
        out = out * (1 - al) + rgb * al
    return out, params


def stage_variants():
    if stage_done('variants'):
        print('variants: done (skip)'); return
    Lt = np.linspace(0, 100, 20001)
    for amp in CAST_AMP.values():
        assert np.all(np.diff(tone(Lt, amp)) > 0), 'tone curve not monotone'
    rec = {'tone_monotone': True}
    for name in ('desktop', 'phone'):
        v = R.View(name)
        M = dict(np.load(BUILD / ('masks-%s.npz' % name)))
        Pz = np.load(B1 / ('pellets-%s.npz' % name)); P, A = Pz['P'], Pz['A']
        figs = load_figs(name)
        for var in VARIANTS:
            stop_check('variants/%s/%s' % (name, var))
            board, notes = grade_board(v, M, var, P, A)
            save_rgb(board, IMG / ('board-%s-%s.png' % (name, var)))
            for wd in WARDENS:
                comp, params = composite(v, board, figs, var, wd)
                p = IMG / ('full-%s-%s-%s.png' % (name, var, wd))
                save_rgb(comp, p)
                rec['%s/%s/%s' % (name, var, wd)] = {'file': p.name, 'md5': md5(p)}
            rec['%s/%s/grade' % (name, var)] = notes
            rec['%s/%s/cast_pass' % (name, var)] = params
            log('- variants %s %s written' % (name, var))
    mark_done('variants', {'outputs': rec})
    log('### stage variants — DONE\n')
    print('variants ok')


# ---------------------------------------------------------------- crops r2
def stage_crops():
    if stage_done('crops'):
        print('crops: done (skip)'); return
    finfo = json.loads((BUILD / 'figures.json').read_text(encoding='utf8'))['figures']
    v = R.View('desktop')
    fd = {kk: f for kk, f in finfo['desktop'].items()}
    boxes = R.ctx_boxes(v, fd)
    rec = {'boxes': boxes}
    vp = R.View('phone')
    page = Image.open(B1 / 'page-phone-noactors.png').convert('RGB')
    rect = vp.g['capture']['rect']; dpr = vp.g['capture'].get('dpr', 3)
    for var in VARIANTS:
        stop_check('crops/' + var)
        for wd in WARDENS:
            im = Image.open(IMG / ('full-desktop-%s-%s.png' % (var, wd)))
            for c, b in boxes.items():
                cr = im.crop(tuple(b))
                cr.save(IMG / ('ctx-%s-%s-%s-1x.png' % (c, var, wd)), optimize=True)
                cr.resize((cr.width * 3, cr.height * 3), Image.NEAREST).save(IMG / ('ctx-%s-%s-%s-3x.png' % (c, var, wd)), optimize=True)
            for spot in ('warden', 'wardenlava'):
                wr = fd['%s_%s' % (spot, wd)]['rect']
                wb = (wr[0] - 16, wr[1] - 8, wr[0] + wr[2] + 16, wr[1] + wr[3] + 14)
                cr = im.crop(wb)
                cr.save(IMG / ('%s-%s-%s-1x.png' % (spot, var, wd)), optimize=True)
                cr.resize((cr.width * 3, cr.height * 3), Image.NEAREST).save(IMG / ('%s-%s-%s-3x.png' % (spot, var, wd)), optimize=True)
            canvas = Image.open(IMG / ('full-phone-%s-%s.png' % (var, wd))).convert('RGB')
            pg = page.copy(); pg.paste(canvas, (int(round(rect[0] * dpr)), int(round(rect[1] * dpr))))
            pg.save(IMG / ('phone-%s-%s-device.png' % (var, wd)), optimize=True)
            css = pg.resize((390, 844), Image.LANCZOS); css.save(IMG / ('phone-%s-%s-css.png' % (var, wd)), optimize=True)
            fx, fy = finfo['phone']['thief_c']['xy']
            X, Y = int(fx + rect[0] * dpr), int(fy + rect[1] * dpr)
            pg.crop((X - 200, Y - 170, X + 200, Y + 130)).save(IMG / ('phone-%s-%s-dev1x.png' % (var, wd)), optimize=True)
    mark_done('crops', rec)
    log('### stage crops — DONE (boxes %s)\n' % json.dumps(boxes))
    print('crops ok')


# ---------------------------------------------------------------- measure r2
def lava_col(rgb):
    lab = lab_of(rgb); L, C, h = lch(lab)
    return (C >= 50) & (L >= 25) & (h >= 15) & (h <= 80)


def band_pass(L, m, s1, s2):
    lo1 = masked_base(L, m, s1); lo2 = masked_base(L, m, s2)
    return lo1 - lo2


def brown_first(rgb, pool):
    lab = lab_of(rgb); L, C, h = lch(lab)
    Lp, Cp, hp = L[pool], C[pool], h[pool]
    brown = (hp >= 25) & (hp <= 80) & (Lp <= 48) & (Cp >= 12) & (Cp <= 68)
    big = Lp < np.quantile(Lp, 0.87)
    frac, medL, medC = float(brown.mean()), float(np.median(Lp[big])), float(np.median(Cp[big]))
    return {'brown_frac': round(frac, 3), 'big_median_L': round(medL, 1), 'big_median_C': round(medC, 1),
            'pass': bool(frac <= 0.30 and medL >= 45 and medC >= 62)}


def exposure(rgb_now, rgb_var, a):
    m = a > 0.5
    Ln = lab_of(rgb_now)[..., 0][m]; Lv = lab_of(rgb_var)[..., 0][m]
    s80n, s80v = float(100 * (Ln > 80).mean()), float(100 * (Lv > 80).mean())
    spn = float(np.quantile(Ln, 0.9) - np.quantile(Ln, 0.1)); spv = float(np.quantile(Lv, 0.9) - np.quantile(Lv, 0.1))
    ok = (s80v - s80n <= 5.0) and (spv >= 0.90 * spn)
    return {'L80_now': round(s80n, 1), 'L80': round(s80v, 1), 'L80_growth': round(s80v - s80n, 1),
            'spread_now': round(spn, 1), 'spread': round(spv, 1), 'spread_ratio': round(spv / max(spn, 1e-3), 3), 'pass': bool(ok)}


def r1_cast_curve(rgb, a, variant):
    """the r1 A/C cast pass, verbatim, as a must-fail control for the new exposure gate."""
    m = a > 0.02
    lab = lab_of(rgb); L, C, h = lch(lab)
    gain, off, cm, knee, cap = (1.10, 7.0, 1.12, 78.0, 90.0) if variant == 'A' else (1.06, 4.0, 1.10, 80.0, 90.0)
    Ln = L * gain + off
    over = np.maximum(Ln - knee, 0)
    Ln = np.where(Ln > knee, knee + (cap - knee) * (1 - np.exp(-over / (cap - knee))), Ln)
    Ln = np.where(L > 85, L, Ln)
    out = rgb.copy(); out[m] = rgb_safe(from_lch(Ln, C * cm, h))[m]
    return out


def contrast_fig(img, lab, Y, fa, cast, r0, r1_):
    m = fa > 0.5
    d = ndimage.distance_transform_edt(~m)
    ring = (d >= r0) & (d <= r1_) & ~cast
    yb_med = float(np.median(Y[m])); yr_med = float(np.median(Y[ring]))
    yb_tm = R.trimmed_mean(Y[m], 0.10, 0.95); yr_tm = R.trimmed_mean(Y[ring], 0.05, 0.95)
    lb = np.median(lab[m], axis=0); lr = np.median(lab[ring], axis=0)
    return {'wcag_median': round(R.wcag(yb_med, yr_med), 2), 'wcag_trimmed_mean': round(R.wcag(yb_tm, yr_tm), 2),
            'body_darker_than_ring': bool(yb_med < yr_med), 'dL_median': round(float(abs(lb[0] - lr[0])), 1), 'dE00': round(R.de00(lb, lr), 1)}


def measure_img(img, M, figs, wd, now_img, now_lava, bands, tile):
    lab = lab_of(img); Y = rel_lum(img); L, C, h = lch(lab)
    ids = ids_for(figs, wd)
    cast = np.zeros(img.shape[:2], bool); shadow = np.zeros_like(cast)
    for i in ids:
        cast |= figs[i]['a'] > 0.5; shadow |= figs[i]['shadow'] > 0.05
    free = ~ndimage.binary_dilation(cast, iterations=3) & ~shadow & ~M['pellets']
    out = {}
    lc = lava_col(img)
    for bn, bm in bands.items():
        mm = bm & free
        out['lavacol_%s_pct' % bn] = round(float(100 * lc[mm].mean()), 2)
    region = M['play'] & free
    inter = (lc & now_lava & region).sum(); uni = ((lc | now_lava) & region).sum()
    out['lava_IoU_vs_now'] = round(float(inter / max(uni, 1)), 4)
    core = M['core'] & free
    Ln_ = lab_of(now_img)[..., 0]
    bn_ = band_pass(Ln_, M['pool'], 1.0 * tile / TILE_DESK, 4.0 * tile / TILE_DESK)[core]
    bv_ = band_pass(L, M['pool'], 1.0 * tile / TILE_DESK, 4.0 * tile / TILE_DESK)[core]
    out['crack_corr_vs_now'] = round(float(np.corrcoef(bn_, bv_)[0, 1]), 3)
    out['crack_gain_vs_now'] = round(float(np.std(bv_) / max(np.std(bn_), 1e-6)), 3)
    lowv = masked_base(L, M['pool'], 8.0); lown = masked_base(Ln_, M['pool'], 8.0)
    out['lava_lowband_sd'] = round(float(np.std(lowv[core])), 2); out['lava_lowband_sd_now'] = round(float(np.std(lown[core])), 2)
    Lp = L[M['pool'] & free]
    out['lava_median_L'] = round(float(np.median(Lp)), 1); out['lava_median_C'] = round(float(np.median(C[M['pool'] & free])), 1)
    out['lava_median_hue'] = round(float(np.median(h[M['pool'] & free])), 1)
    # hotspots: the top 2 % of `now`'s lava L* level; how many of them sit within 1 tile of a lane
    thr = float(np.quantile(Ln_[M['pool']], 0.98))
    hot = M['pool'] & free & (L >= thr)
    near = ndimage.distance_transform_edt(~M['route']) <= tile
    out['hot_px'] = int(hot.sum()); out['hot_within_1_tile_of_lane_pct'] = round(float(100 * (hot & near).sum() / max(hot.sum(), 1)), 1)
    bo = M['boulders'] & free
    out['boulder_median_L'] = round(float(np.median(L[bo])), 1) if bo.any() else None
    wall = M['wall'] & ~M['accent']
    out['wall_median_L'] = round(float(np.median(L[wall])), 1); out['wall_median_C'] = round(float(np.median(C[wall])), 1)
    out['wall_median_hue'] = round(float(np.median(h[wall & (C > 6)])), 1)
    out['wall_olive_pct'] = round(float(100 * ((h[wall] >= 70) & (h[wall] <= 115) & (C[wall] >= 6)).mean()), 2)
    ac = M['accent']
    out['accent_median_hue'] = round(float(np.median(h[ac])), 1); out['accent_median_C'] = round(float(np.median(C[ac])), 1)
    out['tunnel_median_L'] = round(float(np.median(L[M['tunnel']])), 1)
    out['brown_first_def'] = brown_first(img, M['pool'] & free)
    lane = M['lane'] & free & ~M['seam']
    out['lane_median_L'] = round(float(np.median(L[lane])), 1)
    figs_out = {}
    for i in ids:
        f1 = contrast_fig(img, lab, Y, figs[i]['a'], cast, 6, 12)
        f2 = contrast_fig(img, lab, Y, figs[i]['a'], cast, 3, 9)
        figs_out[i] = {'ring6_12': f1, 'ring3_9': f2}
    out['figures'] = figs_out
    gl = {}
    for i in ('cyan_c', 'violet', 'pink', 'white'):
        mm = figs[i]['a'] > 0.5
        ch = np.hypot(lab[mm][:, 1], lab[mm][:, 2]); keep = ch >= np.quantile(ch, 0.45)
        gl[i] = np.median(lab[mm][keep], axis=0)
    names = list(gl)
    pairs = [(a_, b_, R.de00(gl[a_], gl[b_])) for kk, a_ in enumerate(names) for b_ in names[kk + 1:]]
    mn = min(pairs, key=lambda t: t[2]); out['ghost_min_dE00'] = {'value': round(mn[2], 1), 'pair': [mn[0], mn[1]]}
    return out


def stage_measure():
    if stage_done('measure'):
        print('measure: done (skip)'); return
    stop_check('measure')
    v = R.View('desktop'); tile = TILE_DESK * v.k
    M = dict(np.load(BUILD / 'masks-desktop.npz'))
    figs = load_figs('desktop')
    now_board = v.on
    now_lava = lava_col(now_board) & M['play']
    dist = ndimage.distance_transform_edt(~now_lava)
    stone = M['play'] & ~now_lava & ~M['boulders'] & ~M['pool']      # stone OUTSIDE the painted lava (dark veins inside a pool are paint, not stone)
    bands = {'band1_3': stone & (dist >= 1) & (dist <= 3), 'band4_7': stone & (dist >= 4) & (dist <= 7)}
    res = {'definitions': {
        'lava-coloured': 'C* >= 50, L* >= 25, hue 15-80 (the painted molten surface; verotty lead)',
        'bands': 'stone 1-3 px / 4-7 px outside the lava-coloured area of `now`, painted-pool interior (dark veins) and boulders excluded; cast + 3 px, shadows and pellets excluded. Gate: lava-coloured share within +1 point of `now`. (First r2 run counted the dark veins INSIDE the pools as stone: C 1.56 / B 1.28 points, the veins brightening past the lava threshold; with them excluded see the numbers.)',
        'IoU': 'lava-coloured area vs `now` inside the playfield (cast/shadow/pellets excluded). Gate >= 0.97',
        'crack_corr': 'correlation of the fine band (1-4 px difference of gaussians, desktop px, pool-masked) with `now` on the lava core. Gate >= 0.85',
        'hotspots': 'lava px at or above the top-2 % L* level of `now`; share within 1 tile (18.9 px) of a lane square',
        'contrast': 'WCAG from body MEDIAN Y vs ring MEDIAN Y (ring 6-12 px = r1 definition, ring 3-9 px = verotty\'s), plus the r1 trimmed mean; below 2:1 is flagged',
        'exposure': 'per figure, all body px (alpha > 0.5): share above L* 80 may grow <= 5 points AND p10-p90 L* spread must keep >= 90 % of `now`',
        'brown_first_def': 'brown = hue 25-80, L* <= 48, C* 12-68; FAIL if > 30 % brown OR big-surface median L* < 45 OR C* < 62, on the painted-lava mask'}}
    for tag, folder in (('r1', WORK / 'img'), ('r2', IMG)):
        for var in VARIANTS:
            for wd in WARDENS:
                stop_check('measure/%s/%s/%s' % (tag, var, wd))
                if tag == 'r1' and (wd == 'obsidian' or var == 'now'):
                    continue
                img = load_rgb(folder / ('full-desktop-%s-%s.png' % (var, wd)))
                # r1 images have no lava warden: measure them with the r1 figure set (the lava spot is plain board there)
                fset = figs if tag == 'r2' else {kk: f for kk, f in figs.items() if not kk.startswith('wardenlava')}
                res['%s/%s/%s' % (tag, var, wd)] = measure_img(img, M, fset, wd, now_board, now_lava, bands, tile)
    # exposure gate per figure (cast only: the pass is on the sprite, so measure it on the sprite)
    expo = {}
    for var in ('A', 'C'):
        for i, f in figs.items():
            rgb2, _ = cast_pass(f['rgb'], f['a'], var)
            expo['%s/%s' % (var, i)] = exposure(f['rgb'], rgb2, f['a'])
    ctrl = {}
    for var in ('A', 'C'):
        for i in ('white', 'thief_c', 'violet'):
            f = figs[i]
            ctrl['r1_curve_%s/%s' % (var, i)] = exposure(f['rgb'], r1_cast_curve(f['rgb'], f['a'], var), f['a'])
    for i in ('white', 'thief_c'):
        f = figs[i]; lab = lab_of(f['rgb']); lab2 = lab.copy(); lab2[..., 0] = np.clip(lab[..., 0] * 1.05 + 38, 0, 100)
        ctrl['blown/%s' % i] = exposure(f['rgb'], rgb_safe(lab2), f['a'])
    res['exposure'] = expo
    res['exposure_controls'] = ctrl
    # brown: first definition on the painted mask + graded darkening probe + option ii
    pool = M['pool']
    probe = {}
    lab0 = lab_of(now_board)
    for s in (1.0, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.6):
        lab2 = lab0.copy(); lab2[..., 0] = np.where(pool, lab0[..., 0] * s, lab0[..., 0])
        lab2[..., 1] = np.where(pool, lab0[..., 1] * (0.5 + 0.5 * s), lab0[..., 1]); lab2[..., 2] = np.where(pool, lab0[..., 2] * (0.5 + 0.5 * s), lab0[..., 2])
        probe['L x%.2f, C x%.3f' % (s, 0.5 + 0.5 * s)] = brown_first(rgb_safe(lab2), pool)
    res['brown_darkening_probe'] = probe
    old = GAME / 'output/for-tim-20260915/b0'
    oi = load_rgb(old / 'option-ii-lane-light.png'); oc = load_rgb(old / 'current-board.png')
    Hh = min(oi.shape[0], pool.shape[0])
    pool_old, _ = paint_mask(oc[:Hh], M['lavagrid'][:Hh], 1.0)
    res['brown_controls'] = {'old_option_ii': brown_first(oi[:Hh], pool_old), 'old_current_same_mask': brown_first(oc[:Hh], pool_old),
                             'expected': 'old_option_ii FAIL, old_current PASS'}
    (BUILD / 'measurements.json').write_text(json.dumps(res, indent=1), encoding='utf8')
    mark_done('measure', {'file': 'build-r2/measurements.json', 'md5': md5(BUILD / 'measurements.json')})
    log('### stage measure — DONE\n')
    print('measure ok')


if __name__ == '__main__':
    for d in (BUILD, IMG, MASKS):
        d.mkdir(exist_ok=True)
    want = [a for a in sys.argv[1:] if not a.startswith('--')] or ['probe', 'masks', 'figures', 'variants', 'crops', 'measure', 'html']
    fns = {'probe': stage_probe, 'masks': stage_masks, 'figures': stage_figures, 'variants': stage_variants, 'crops': stage_crops, 'measure': stage_measure}
    for s in want:
        if s == 'html':
            spec = importlib.util.spec_from_file_location('mkhtml2', WORK / 'tools' / 'make_html_r2.py')
            mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
            stop_check('html'); mod.main()
        else:
            fns[s]()
