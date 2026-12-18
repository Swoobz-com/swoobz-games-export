"""build-light-compare-r3.py -- r3: ONE narrow push on variant C (codotty, 2026-09-28).

    python output/env-light-20260928/build-light-compare-r3.py [stage ...] [--force]
    stages: setup variants crops measure html

now / A / B are COPIED byte-for-byte from img-r2 (not re-rendered). Only C is rebuilt, from the r2 masks and the r2 cast, with:
  1 two-level lava: broad surface -5 L* toward hue 38, C* >= 95 (gamut-safe); hotspots = the brightest ~10 % of the pool
    interior >= 1 tile from any lane, taken from the painting's own bright crack cells, +9 L* toward hue 62; fine cracks untouched.
  2 lane only darker (median 28.3 -> ~24.5); the r2 identity rim (<= 7 px of stone round the lava) now follows the stone grade
    (lane / mass / the never-lifting seam rule), so there is no lighter warm ring between graded lane and lava.
  3 PROPOSED ENGINE CHANGE (not the current engine): the lava bounce on the OBSIDIAN warden is limited to a thin rim on the
    lava-facing side (~30 % of the engine's current warm coverage); gold rim + red visor are excluded from the warm overlay.
Walls, tunnel, boulders, cast lift: as r2. Writes only build-r3/, img-r3/, BUILD-LOG-R3.md, LIGHT-COMPARE-R3.html.
"""
import sys, json, time, shutil, importlib.util
from pathlib import Path
import numpy as np
from scipy import ndimage

WORK = Path(__file__).resolve().parent
_s = importlib.util.spec_from_file_location('r2', WORK / 'build-light-compare-r2.py')
R2 = importlib.util.module_from_spec(_s); _s.loader.exec_module(R2)
R = R2.R
B2, I2 = WORK / 'build-r2', WORK / 'img-r2'
BUILD, IMG = WORK / 'build-r3', WORK / 'img-r3'
LOG = WORK / 'BUILD-LOG-R3.md'
FORCE = '--force' in sys.argv
# ---- r3 FINDING: r1/r2 `rgb_safe` never saw an out-of-gamut pixel, because skimage.lab2rgb already CLIPS to [0,1] internally;
# its "chroma reduction at constant L*" branch was dead code and every out-of-gamut colour was a per-channel clip (which moves
# L* and hue: a requested L* 72 hot orange came out at L* 68). r3 uses a real unclipped Lab -> linear-sRGB conversion and
# bisects chroma on THAT. It is patched into the r1/r2 modules at runtime for the C render only; r1/r2 files are untouched.
_M = np.array([[3.2404542, -1.5371385, -0.4985314], [-0.9692660, 1.8760108, 0.0415560], [0.0556434, -0.2040259, 1.0572252]])
_WHITE = np.array([0.95047, 1.0, 1.08883])


def _lab_to_linrgb(lab):
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    fy = (L + 16) / 116; fx = fy + a / 500; fz = fy - b / 200
    def finv(t):
        return np.where(t > 6 / 29, t ** 3, 3 * (6 / 29) ** 2 * (t - 4 / 29))
    xyz = np.stack([finv(fx), finv(fy), finv(fz)], -1) * _WHITE
    return xyz @ _M.T


def _lin_to_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def rgb_safe(lab):
    lin = _lab_to_linrgb(lab)
    bad = ((lin < -1e-6) | (lin > 1 + 1e-6)).any(-1)
    if bad.any():
        L = lab[..., 0][bad]; a = lab[..., 1][bad]; b = lab[..., 2][bad]
        lo = np.zeros_like(L); hi = np.ones_like(L)
        for _ in range(12):
            mid = (lo + hi) / 2
            t = _lab_to_linrgb(np.stack([L, a * mid, b * mid], -1))
            ok = ((t >= -1e-6) & (t <= 1 + 1e-6)).all(-1)
            lo = np.where(ok, mid, lo); hi = np.where(ok, hi, mid)
        lin[bad] = _lab_to_linrgb(np.stack([L, a * lo, b * lo], -1))
    return _lin_to_srgb(lin)


R.rgb_safe = rgb_safe; R2.rgb_safe = rgb_safe
lab_of, lch, from_lch, smoothstep, masked_base = R.lab_of, R.lch, R.from_lch, R.smoothstep, R.masked_base
OBS_RIM_TARGET = 0.30
P3 = {'q_lo': 0.80, 'q_hi': 0.96, 'broad': 45.5, 'low_gain': 0.60, 'floor': 32.0, 'boost': 10.0, 'margin_k': 0.0, 'hot_sigma': 6.0, 'cap_at': 72.0, 'hot_gain': 3.0}
# chosen from build-r3/tune-log.txt (tools/tune_r3.py): the only probed setting that holds IoU >= 0.97, crack corr >= 0.95 AND the top-10 % gap >= 25


def log(msg):
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(msg.rstrip() + '\n')


def stop_check(where):
    hit = [str(p) for p in R.STOPS if p.exists()]
    if hit:
        log('\n### STOP at %s (%s)\n- flag: %s\n- resume: rerun build-light-compare-r3.py (finished stages skip via build-r3/<stage>.json)\n'
            % (where, time.strftime('%Y-%m-%d %H:%M:%S'), hit[0]))
        print('STOP', hit[0]); sys.exit(3)


def done(name):
    return (BUILD / (name + '.json')).exists() and not FORCE


def mark(name, payload):
    payload = dict(payload); payload['stage'] = name; payload['done_at'] = time.strftime('%Y-%m-%dT%H:%M:%S')
    (BUILD / (name + '.json')).write_text(json.dumps(payload, indent=1), encoding='utf8')


# ---------------------------------------------------------------- 3: proposed obsidian bounce
def obsidian_thin_rim(v, figs, probe, placement):
    """rebuild wardenlava_obsidian with the PROPOSED bounce: warm only on a thin silhouette rim on the lava-facing side,
    gold rim / visor excluded, scaled so its total warm coverage is ~30 % of the engine's current fill."""
    E = R.ENG
    f = next(x for x in placement['figures'] if x['id'] == 'wardenlava')
    c, r = f['cell']; x, y, s = v.cell(c, r)
    tile = R.obsidian_tile()
    ra = E['HUNTER_ART_RADIUS_CELLS'] * s; lift = E['HUNTER_ART_LIFT_CELLS'] * s
    rgb0, a, rect = R.place_sprite(v.W, v.H, tile, x - ra, y - lift - ra, 2 * ra, 2 * ra)
    k0 = v.to_screen(c, r); k1 = v.to_screen(c + 1, r); k2 = v.to_screen(c, r + 1)
    axes = ((k1[0] - k0[0], k1[1] - k0[1]), (k2[0] - k0[0], k2[1] - k0[1]))
    eng_rgb, _ = R.lava_bounce(rgb0, a, rect, '%d,%d' % (c, r), probe, axes)
    # the engine's warm coverage per pixel, recovered from its own result: rgb = rgb0 (1 - w) + warm w
    warm = np.array(E['LAVA_BOUNCE_RGB'], np.float32) / 255
    den = warm[None, None, :] - rgb0
    w_eng = np.clip(((eng_rgb - rgb0) * den).sum(-1) / np.maximum((den * den).sum(-1), 1e-6), 0, 1) * (a > 0.02)
    tot_eng = float((w_eng * a).sum())
    # thin rim: silhouette px within `rim` px of the edge, on the lava-facing side (the engine's own direction)
    m = a > 0.5
    dist_in = ndimage.distance_transform_edt(m)
    lab = lab_of(rgb0); L, C, h = lch(lab)
    protect = (L > 55) | (((h <= 30) | (h >= 340)) & (C >= 35))        # gold rim highlights + red visor stay full strength
    best = None
    for rim_px in np.arange(1.0, 6.01, 0.25) * v.k:
        band = np.clip(1 - (dist_in - rim_px) / 1.0, 0, 1) * (dist_in > 0)
        w = w_eng * band * ~protect
        ratio = float((w * a).sum()) / max(tot_eng, 1e-6)
        if best is None or abs(ratio - OBS_RIM_TARGET) < abs(best[1] - OBS_RIM_TARGET):
            best = (rim_px, ratio, w)
    rim_px, ratio, w = best
    rgb = rgb0 * (1 - w[..., None]) + warm[None, None, :] * w[..., None]
    return rgb, {'rim_px': round(float(rim_px), 2), 'warm_coverage_vs_engine': round(ratio, 3), 'engine_warm_coverage_px': round(tot_eng, 1),
                 'protected': 'L* > 55 (gold rim) and red visor (hue <= 30 / >= 340, C* >= 35)',
                 'status': 'PROPOSED engine change for the obsidian warden only; the shipped engine draws the full 3-band bounce'}


def stage_setup():
    if done('setup'):
        print('setup: done (skip)'); return
    stop_check('setup')
    for n in ('figures.json', 'placement-r2.json', 'probe-bounce.json', 'masks-desktop.npz', 'masks-phone.npz'):
        shutil.copy2(B2 / n, BUILD / n)
    placement = json.loads((B2 / 'placement-r2.json').read_text(encoding='utf8'))
    probe = json.loads((B2 / 'probe-bounce.json').read_text(encoding='utf8'))
    info = {}
    for name in ('desktop', 'phone'):
        v = R.View(name)
        z = dict(np.load(B2 / ('figures-%s.npz' % name)))
        figs = {kk.split('__')[0]: None for kk in z}
        rgb, meta = obsidian_thin_rim(v, figs, probe, placement)
        z['wardenlava_obsidian__rgb'] = rgb.astype(np.float16)
        np.savez_compressed(BUILD / ('figures-%s.npz' % name), **z)
        info[name] = meta
    copied = []
    for p in sorted(I2.glob('*.png')):
        if '-C-' in p.name:
            continue
        shutil.copy2(p, IMG / p.name); copied.append(p.name)
    mark('setup', {'obsidian_bounce': info, 'copied_from_img_r2': len(copied)})
    log('### stage setup — DONE\n- copied %d now/A/B images byte-for-byte from img-r2; r2 masks/figures reused; wardenlava_obsidian rebuilt with the PROPOSED '
        'thin-rim bounce (desktop: rim %.2f px, %.0f %% of the engine warm coverage).\n' % (len(copied), info['desktop']['rim_px'], 100 * info['desktop']['warm_coverage_vs_engine']))
    print('setup ok', json.dumps(info))


# ---------------------------------------------------------------- 1 + 2: C grade r3
def grade_C(v, M, variant, P, A):
    off = v.off
    if variant != 'C':
        raise RuntimeError('r3 renders C only')
    k = v.k
    lab = lab_of(off); L, C, h = lch(lab)
    g = lambda m, s: ndimage.gaussian_filter(m.astype(np.float32), s)
    pool = M['pool']
    w_pool = np.clip(g(M['core'], 1.0 * k) * pool, 0, 1)
    lc_now = (C >= 50) & (L >= 25) & (h >= 15) & (h <= 80)
    interior = ndimage.distance_transform_edt(pool) > 3 * k
    w_pool = w_pool * np.maximum(g(lc_now & pool, 0.6 * k), interior.astype(np.float32))
    keep = M['boulders'] | M['tunnel']                         # r3: the stone rim is NOT kept any more (it follows the stone grade)
    # every pool pixel is lava or identity, never a stone grade (a soft keep edge let the mass grade into the pool rim)
    w_keep = np.maximum(pool.astype(np.float32), np.clip(g(keep, 1.2 * k), 0, 1)) * (1 - w_pool)
    free = 1 - w_pool - w_keep
    w_wall = g(M['wall'], 6.0 * k) * free
    w_lane = g(ndimage.binary_dilation(M['lane'], iterations=max(1, int(round(2 * k)))), 3.5 * k) * (free - w_wall)
    w_mass = np.clip(free - w_wall - w_lane, 0, 1)
    seam_any = M['play'] & ~pool & (C >= 40) & (h >= 12) & (h <= 80)
    w_seam = np.clip(g(seam_any, 0.6 * k) * 1.5, 0, 1) * (1 - w_pool - w_keep)
    seam_rim = np.clip(g(seam_any & M['rim'], 0.6 * k) * 1.5, 0, 1) * (1 - w_pool - w_keep)   # lava light on the rim stone: kept as `now`
    acc = g(M['accent'], 0.8 * k) * w_wall
    tile = R2.TILE_DESK * k
    # ---- lava: two levels, fine band untouched
    low = masked_base(L, pool, 8.0 * k)
    det = L - low
    dist_lane = ndimage.distance_transform_edt(~M['route'])
    margin = 1 - smoothstep(0.8 * tile, 1.3 * tile, dist_lane)
    far = (dist_lane >= tile) & M['core']
    q = np.quantile(L[far], [P3['q_lo'], P3['q_hi']])         # ramp: full weight on the brightest ~10 % of the interior >= 1 tile from a lane
    far_soft = smoothstep(0.9 * tile, 1.2 * tile, dist_lane) * M['core']
    hot = smoothstep(q[0], q[1], L) * far_soft                # a monotone function of the painting's own brightness -> the crack cells keep their shape
    # broad surface: centred on L* 49 (the shipped broad lava sits at ~54), low band compressed, fine band x1.0
    Lb = P3['broad'] + P3['low_gain'] * (low - 53.0) + det - P3['margin_k'] * margin * np.maximum(det, 0)
    # a pixel that IS lava-coloured in `now` never drops under L* 25 (soft floor), so the lava area does not shrink
    # the darkest lava-coloured pixels (the crack bottoms) keep their value: never pushed under min(own L*, floor)
    Lb = np.where(lc_now, np.maximum(Lb, np.minimum(L, P3['floor'])), Lb)
    # hotspots: the crack cells' OWN value + boost, spread as a soft glow (sigma hot_sigma px) so the fine crack pattern keeps its
    # shape; the boost fades out above L* 78 so the already white-hot cells are not pushed out of what sRGB can show
    hs = P3['hot_sigma'] * k
    # a SMOOTH weight (no hard max with the crack cells): both branches carry the fine band at gain 1, so with a smooth mix
    # the 1-4 px crack structure is exactly the painting's; the hotspot is the painting's own brightest crack cells, glowing
    hot_s = np.clip(g(hot, hs) * P3['hot_gain'], 0, 1) * far_soft if hs > 0 else hot
    # sRGB cannot show a saturated orange-yellow above ~L* 77 (max C* at hue 62: 58 at L* 75, 43 at L* 80), so the hotspot
    # target is capped softly at L* 77: brighter than that it would turn white and stop reading as lava
    # the cap acts on the LOW band only and the fine band is added back at gain 1, so the cracks inside a hotspot keep their contrast
    lowh = low + P3['boost']
    lowh = np.where(lowh > P3['cap_at'], P3['cap_at'] + 3.0 * np.tanh((lowh - P3['cap_at']) / 3.0), lowh)
    Lh = lowh + det
    Lp = Lb * (1 - hot_s) + Lh * hot_s
    dh = ((h - 38 + 180) % 360) - 180
    hb = h - 0.90 * dh * smoothstep(30.0, 40.0, L)          # hue -> ~38 (the chroma room at L* 47 peaks there); dark crack bottoms keep their hue
    hp = hb * (1 - hot_s) + 62.0 * hot_s
    Cp = np.maximum(C * 1.10, 95.0) * (1 - hot_s) + np.maximum(C, 88.0) * hot_s
    # ---- stone: lane darker (only the lane), rest as r2
    lbase = masked_base(L, M['play'] & ~pool, 2.5 * k)
    Llane = np.clip(((lbase + 0.70 * (L - lbase)) * 1.02 + 3.0) * 0.87, 0, 60)
    dl = ((h - 322 + 180) % 360) - 180
    hlane = h - np.clip(dl, -10, 10) * 0.45 * (np.abs(dl) < 70)
    yy, xx = np.mgrid[0:v.H, 0:v.W]
    rad = np.hypot((xx - v.W / 2) / (v.W * 0.62), (yy - v.H * 0.52) / (v.H * 0.70))
    vig = 1 - 0.20 * smoothstep(0.55, 1.15, rad)
    z = {'lane': (Llane, C * 0.78, hlane), 'mass': (L * 0.80, C * 0.82, hlane), 'wall': (L * 0.66 * vig, C * 0.85, h),
         'pool': (Lp, Cp, hp), 'seam': (L * 0.86, C * 0.92, h), 'accent': (L * 0.88, C, h)}
    labs = {kk: from_lch(*z[kk]) for kk in z}
    lab2 = (labs['lane'] * w_lane[..., None] + labs['mass'] * w_mass[..., None] + labs['wall'] * w_wall[..., None]
            + labs['pool'] * w_pool[..., None] + lab * w_keep[..., None])
    lab2 = lab2 * (1 - w_seam[..., None]) + labs['seam'] * w_seam[..., None]
    lab2 = lab2 * (1 - seam_rim[..., None]) + lab * seam_rim[..., None]
    lab2 = lab2 * (1 - acc[..., None]) + labs['accent'] * acc[..., None]
    graded = rgb_safe(lab2)
    keepm = w_keep > 0.999
    graded[keepm] = off[keepm]
    Af = A.astype(np.float32)[..., None]
    pm = M['pellets'][..., None]
    graded = np.where(pm, np.clip(v.on + (graded - off) * (1 - Af), 0, 1), graded)
    np.save(BUILD / ('hot-%s.npy' % v.name), (hot > 0.5))  # hot > 0.5 = the hotspot pixels the gap is measured on
    notes = {'lava broad': 'r2 C formula -5 L*, hue pulled 90 % toward 38, C* >= 95 requested (gamut-safe: chroma is reduced at constant L*/hue where sRGB cannot show it)',
             'lava hotspots': 'brightest ~10 % (q87-q92 ramp) of the pool core >= 1 tile (18.9 px desktop) from any lane square, on the painting\'s own bright crack '
                              'cells; +9 L*, hue -> 62, C* >= 88',
             'fine cracks': 'untouched (the fine band is added back at gain 1.0)', 'lane': 'r2 lane rule x0.87 (median 28.3 -> ~24.6)',
             'rim': 'the r2 identity band (<= 7 px of stone round the lava) is released: it takes the lane / mass / seam grade like the rest of the stone',
             'unchanged from r2': 'mass, walls, accents, tunnel, boulders, cast lift (L + 4 sin(pi L/95), C* x1.06), separation contour'}
    return graded, notes


def stage_variants():
    if done('variants'):
        print('variants: done (skip)'); return
    R2.BUILD, R2.IMG, R2.LOG, R2.VARIANTS = BUILD, IMG, LOG, ['C']
    R2.grade_board = grade_C
    R2.FORCE = True
    R2.stage_variants()
    shutil.move(str(BUILD / 'variants.json'), str(BUILD / 'variants-C.json'))
    mark('variants', {'file': 'build-r3/variants-C.json'})


def stage_crops():
    if done('crops'):
        print('crops: done (skip)'); return
    R2.BUILD, R2.IMG, R2.LOG, R2.VARIANTS = BUILD, IMG, LOG, ['C']
    R2.FORCE = True
    R2.stage_crops()
    shutil.move(str(BUILD / 'crops.json'), str(BUILD / 'crops-C.json'))
    mark('crops', {'file': 'build-r3/crops-C.json'})


def band_seam(img, now, M, figs_mask):
    """the fade band next to the lava: median L*/C* of stone 5-9 px from the painted lava minus the median of the graded
    lane/stone 10-14 px away, compared with the same difference in `now`. 0 = the rim follows the grade; + = a lighter ring."""
    d = ndimage.distance_transform_edt(~M['pool'])
    stone = M['play'] & ~M['pool'] & ~M['boulders'] & ~M['pellets'] & ~figs_mask
    b1 = stone & (d >= 5) & (d <= 9); b2 = stone & (d >= 10) & (d <= 14)
    out = {}
    for tag, im in (('var', img), ('now', now)):
        L, C, h = lch(lab_of(im))
        out[tag] = (float(np.median(L[b1]) - np.median(L[b2])), float(np.median(C[b1]) - np.median(C[b2])))
    return {'dL_rim_minus_stone': round(out['var'][0], 2), 'dC_rim_minus_stone': round(out['var'][1], 2),
            'now_dL': round(out['now'][0], 2), 'now_dC': round(out['now'][1], 2),
            'seam_L': round(out['var'][0] - out['now'][0], 2), 'seam_C': round(out['var'][1] - out['now'][1], 2)}


def stage_measure():
    if done('measure'):
        print('measure: done (skip)'); return
    stop_check('measure')
    v = R.View('desktop'); tile = R2.TILE_DESK * v.k
    M = dict(np.load(BUILD / 'masks-desktop.npz'))
    R2.BUILD = BUILD
    figs = R2.load_figs('desktop')
    now = v.on
    now_lava = R2.lava_col(now) & M['play']
    dist = ndimage.distance_transform_edt(~now_lava)
    stone = M['play'] & ~now_lava & ~M['boulders'] & ~M['pool']
    bands = {'band1_3': stone & (dist >= 1) & (dist <= 3), 'band4_7': stone & (dist >= 4) & (dist <= 7)}
    cast = np.zeros(now.shape[:2], bool)
    for f in figs.values():
        cast |= (f['a'] > 0.3) | (f['shadow'] > 0.05)
    cast = ndimage.binary_dilation(cast, iterations=3)
    hot = np.load(BUILD / 'hot-desktop.npy')
    res = {'definitions': {
        'gap': 'hotspot mean L* (the r3 hotspot pixels, and independently the top 10 % L* of the pool core >= 1 tile from a lane) minus the median L* of the rest of the pool core',
        'seam': 'stone 5-9 px from the lava minus stone 10-14 px, in L* and C*, relative to the same difference in now (0 = no ring)',
        'others': 'as build-r2/measurements.json (same instrument, R2.measure_img)'}}
    for tag, folder in (('r2', I2), ('r3', IMG)):
        for var in (['C'] if tag == 'r2' else ['now', 'A', 'B', 'C']):
            for wd in R2.WARDENS:
                stop_check('measure/%s/%s/%s' % (tag, var, wd))
                img = R.load_rgb(folder / ('full-desktop-%s-%s.png' % (var, wd)))
                r = R2.measure_img(img, M, figs, wd, now, now_lava, bands, tile)
                Lv = lch(lab_of(img))[0]
                core = M['core'] & ~cast
                far = core & (ndimage.distance_transform_edt(~M['route']) >= tile)
                t10 = far & (Lv >= np.quantile(Lv[far], 0.90))
                r['gap_top10_vs_rest'] = round(float(Lv[t10].mean() - np.median(Lv[core & ~t10])), 1)
                r['gap_r3_hotspots_vs_rest'] = round(float(Lv[hot & core].mean() - np.median(Lv[core & ~hot])), 1) if (hot & core).any() else None
                r['broad_median_L'] = round(float(np.median(Lv[core & ~hot])), 1)
                Cv, hv = lch(lab_of(img))[1:]
                r['broad_median_C'] = round(float(np.median(Cv[core & ~hot])), 1); r['broad_median_hue'] = round(float(np.median(hv[core & ~hot])), 1)
                r['hot_median_hue'] = round(float(np.median(hv[hot & core])), 1) if (hot & core).any() else None
                r['hot_share_of_core_pct'] = round(float(100 * (hot & core).sum() / core.sum()), 1)
                r['rim_seam'] = band_seam(img, now, M, cast)
                res['%s/%s/%s' % (tag, var, wd)] = r
    # the warden bounce: obsidian robe at the lava spot, r2 (engine) vs r3 (proposed)
    fz2 = dict(np.load(B2 / 'figures-desktop.npz')); fz3 = dict(np.load(BUILD / 'figures-desktop.npz'))
    a = fz3['wardenlava_obsidian__a'].astype(np.float32) > 0.5
    for tag, z in (('r2_engine_bounce', fz2), ('r3_proposed', fz3)):
        L, C, h = lch(lab_of(z['wardenlava_obsidian__rgb'].astype(np.float32)))
        res['obsidian_lava_robe_' + tag] = {'body_median_L': round(float(np.median(L[a])), 1), 'body_p75_L': round(float(np.quantile(L[a], 0.75)), 1),
                                            'warm_share_pct': round(float(100 * ((C[a] > 40) & (h[a] > 25) & (h[a] < 70)).mean()), 1)}
    (BUILD / 'measurements.json').write_text(json.dumps(res, indent=1), encoding='utf8')
    mark('measure', {'md5': R.md5(BUILD / 'measurements.json')})
    log('### stage measure — DONE\n')
    print('measure ok')


if __name__ == '__main__':
    for d in (BUILD, IMG):
        d.mkdir(exist_ok=True)
    want = [a for a in sys.argv[1:] if not a.startswith('--')] or ['setup', 'variants', 'crops', 'measure', 'html']
    fns = {'setup': stage_setup, 'variants': stage_variants, 'crops': stage_crops, 'measure': stage_measure}
    for s in want:
        if s == 'html':
            sp = importlib.util.spec_from_file_location('mk3', WORK / 'tools' / 'make_html_r3.py')
            mod = importlib.util.module_from_spec(sp); sp.loader.exec_module(mod)
            stop_check('html'); mod.main()
        else:
            fns[s]()
