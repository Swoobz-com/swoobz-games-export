"""S13-T3 · measurement tables + contact sheets for the full object set. Run from preview-s11-harbour/:
  python _s11/s13_measure.py   -> renders/s13/MEASURE-S13.json, art/s11/objects/crop/MANIFEST.json, compare/s13/*.png
Instruments (all in code, no eye): alpha centroid / bbox per frame, pixel diffs on the shared 432x488 canvas, phase correlation
for the static chest body, enclosed-hole count for the hull<->rig join, luma (Rec.601) / hue / G:R medians for wood and gold."""
import json, os, colorsys, hashlib, numpy as np, cv2
from PIL import Image, ImageDraw
NEW, LIVE, R4 = 'art/s11/objects/crop/', '../art/s8/crop/', 'art/s11/objects/crop_r4/'
MAN = json.load(open(LIVE + 'manifest.json'))['files']; Q = json.load(open('../art/s8/v4/out/raft_top_quads.json'))
LUM = np.array([.299, .587, .114]); WATER = np.array([120, 228, 244], np.float32)
os.makedirs('compare/s13', exist_ok=True); OUT = {}
A = lambda p: np.array(Image.open(p).convert('RGBA')).astype(np.float32)
def frames(p, n): a = A(p); w = a.shape[1] // n; return [a[:, i * w:(i + 1) * w] for i in range(n)]
def canvas(tile, box): c = np.zeros((488, 432, 4), np.float32); x, y, w, h = box; c[y:y + h, x:x + w] = tile; return c
def cen(a, thr=128):
    m = a[..., 3] >= thr
    if not m.any(): return None
    ys, xs = np.nonzero(m); w = a[..., 3][m]
    return [round(float((xs * w).sum() / w.sum()), 2), round(float((ys * w).sum() / w.sum()), 2), int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()), int(m.sum())]
def stat(C):
    C = C.astype(np.float32); L = C @ LUM; m = np.median(C, 0); h = colorsys.rgb_to_hsv(*(m / 255))
    return {'n': int(len(C)), 'medRGB': [int(v) for v in m], 'luma': round(float(np.median(L)), 1), 'p10': round(float(np.percentile(L, 10)), 1), 'p90': round(float(np.percentile(L, 90)), 1), 'hue': round(h[0] * 360, 1), 'sat': round(h[1], 2), 'G/R': round(float(m[1] / m[0]), 3)}
def hsv(C): h = cv2.cvtColor(np.clip(C, 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); return h[..., 0] * 360 / 256, h[..., 1] / 255
def md5(p): return hashlib.md5(open(p, 'rb').read()).hexdigest()

# ---------------- 0. inventory / MANIFEST ----------------
TARGET = {'chest_coins.png': 'art/r3/deck/chest_coins.png'}
GAME = ['boat_foam.png', 'boat_hull.png', 'boat_rig.png', 'boat_ripple.png', 'boat_water_shadow.png', 'boat_wreck_strip.png', 'chest_foam.png', 'chest_lid_open_strip.png',
        'chest_surface_foam_strip.png', 'chest_water_shadow.png', 'pick_splash_strip.png'] + [f'raft_{v}_{k}.png' for v in 'abc' for k in ('idle', 'break_strip', 'foam')] + ['chest_coins.png']
EXTRA = ['chest_closed.png', 'boat_idle.png'] + [f'raft_{v}_return_strip.png' for v in 'abc']
ANCH = {'boat': 'waterline centre canvas (222.5, 364.0); rig pivot canvas (225.1, 283.0)', 'raft': 'raft waterline canvas (216, 446); tile frame (40,168) 352x320', 'chest': 'tile frame (40,168) 352x320; lid rest frame f2 (50 deg)',
        'pick': 'boat waterline centre canvas (222.5, 364.0)', 'coins': 'CSS .coins box over the chest (352x352 sprite, flight translateY 0 -> -34 %)'}
man = {'generated': 'S13-T3 2026-10-01 by _s11/s13_measure.py', 'canvas': [432, 488], 'tileFrame': [40, 168, 352, 320],
       'note': 'box = [x,y,w,h] canvas px, identical to art/s8/crop/manifest.json. Strips: frames left to right, frameW = box w. js/s8-art-data.js: CROP and WATER_MASK need no change, LID_GEOM MUST be regenerated (see install).',
       'install': ['1. copy every file with loadedByGame:true over its "replaces" path (20 files into art/s8/crop/, chest_coins.png into art/r3/deck/); the 5 loadedByGame:false files may be copied too (never requested).',
                   '2. LID_GEOM (chest f0-f5, hull, rig, rafts a/b/c hulls changed): from swoob-keno/ run `python tools/s9_lid_geom.py` (rebuilds preview-s8/lid-geom.js from art/s8/crop; expected output = _measure/lid_geom_s13.js byte for byte) and then `node tools/s10_art_modules.mjs` (regenerates js/s8-art-data.js; CROP and WATER_MASK are re-read from preview-s8/crop-manifest.js and preview-s8/water-mask.js). If the water mask is being changed by the rig round, run step 2 AFTER that round, or replace only line 3 of js/s8-art-data.js with _measure/s8-art-data.LID_GEOM.s13.line.js (the exact `export const LID_GEOM = Object.freeze(...);` line in the live module format).',
                   '3. check: `node _s10-game-lid-check.mjs` must print 10.64 / 7.01 / 7.83 / 8.82 (desktop 1440, 360, 393, 412; R4 table 10.62 / 7.00 / 7.82 / 8.81). A stale LID_GEOM prints 10.27 / 6.75 / 7.55 / 8.51.',
                   '4. md5sum -c HASHES.txt (paths relative to preview-s11-harbour/).'],
       'knownLatent': 'chest_lid_open_strip.png f4 and f5 (110 / 100 deg) touch the top of the strip box with alpha 255 (R4 art). Unreachable today: the lid ladder plays step D (frames 0,1,2, rest f2) on every supported layout; re-cut the lid strip before any layout is allowed step A-C.',
       'raftAB': 'art/s11/objects/crop-raft-mid/ holds a second raft set (sprite luma ~124, hue ~20, G/R ~0.54) for Tim to choose; same boxes, same frames. NOT installed here.', 'files': {}}
inv_ok = True
for n in GAME + EXTRA:
    live = TARGET.get(n, 'art/s8/crop/' + n); im = Image.open(NEW + n); lv = Image.open('../' + live)
    m = MAN.get(n); fr = m['frames'] if m else 1
    same = im.size == lv.size and im.mode == lv.mode; inv_ok &= same
    man['files'][n] = {'replaces': live, 'loadedByGame': n in GAME, 'frames': fr, 'box': m['box'] if m else None, 'size': list(im.size), 'liveSize': list(lv.size), 'sizeEqual': same, 'mode': im.mode,
                       'anchor': ANCH[n.split('_')[0]], 'md5': md5(NEW + n), 'unchangedSinceR4': os.path.exists(R4 + n) and md5(R4 + n) == md5(NEW + n)}
man['timing'] = {'raft_break': '8 f, steps(8,end) over RAFT_BREAK 240 ms (pick); the return plays the SAME break strip at frames 6,4,2,1,0 over RAFT_RET 180 ms (board-fx returnKF)', 'wreck': '5 f, steps(5,end) over --hit-wreck-ms 150/90 ms',
                 'lid': '6 f (0/20/50/85/110/100 deg), ladder step D = frames 0,1,2,2,2,2, rest f2', 'pick_splash': '6 f, steps(6,end) over SPLASH 200 ms at +140 ms', 'chest_surface_foam': '6 f, steps(6,end) over --chest-breach-ms 240/160 ms',
                 'coins': '1 f, flight --coin-flight-ms 440/280 ms'}
man['notLoadedByGame'] = 'chest_closed.png (closed = lid strip f0), boat_idle.png (manifest runtime:false) and raft_<v>_return_strip.png (board-fx plays .ret from the break strip) exist in art/s8/crop but no js/css requests them (network log of the running preview: 20 crop files + chest_coins.png)'
json.dump(man, open(NEW + 'MANIFEST.json', 'w'), indent=1)
OUT['0_inventory'] = {'files': len(man['files']), 'loadedByGame': len(GAME), 'allSizesEqualLive': bool(inv_ok)}

# ---------------- 1. raft top surface (sprite level) ----------------
def top(img, v, which='full'):
    m = np.zeros(img.shape[:2], np.uint8); cv2.fillPoly(m, [np.array(Q[v][which]['canvas'], np.int32)], 1); m = cv2.erode(m, np.ones((9, 9), np.uint8))
    return stat(img[..., :3][(m > 0) & (img[..., 3] > 240)])
raft = {}
for v in 'abc':
    raft[v] = {'S13 (this set)': top(canvas(A(NEW + f'raft_{v}_idle.png'), MAN[f'raft_{v}_idle.png']['box']), v), 'S8 live': top(canvas(A(LIVE + f'raft_{v}_idle.png'), MAN[f'raft_{v}_idle.png']['box']), v)}
raft['b']['R2 example (approved direction, 2026-09-30)'] = top(canvas(A(R4 + 'raft_b_idle.png'), MAN['raft_b_idle.png']['box']), 'b')
P = np.array(Image.open('art/s11/backdrop/desktop-s11.png').convert('RGB')).astype(np.float32); hu, sat = hsv(P); Lp = P @ LUM
wood = (hu > 12) & (hu < 45) & (sat > 0.35)
plate = {'warm wood, all': stat(P[wood]), 'warm wood, lit top 30 %': stat(P[wood & (Lp > np.percentile(Lp[wood], 70))]), 'board water': stat(P[600:1300, 900:1850].reshape(-1, 3))}
OUT['1_raft_top_sprite'] = {'rafts': raft, 'plate': plate, 'spread_abc_luma': round(max(raft[v]['S13 (this set)']['luma'] for v in 'abc') - min(raft[v]['S13 (this set)']['luma'] for v in 'abc'), 1),
                            'spread_abc_hue': round(max(raft[v]['S13 (this set)']['hue'] for v in 'abc') - min(raft[v]['S13 (this set)']['hue'] for v in 'abc'), 1)}

# ---------------- 2. frame-to-frame registration ----------------
drift = {}
def cen26(a):
    m = a[..., 3] >= 26; ys, xs = np.nonzero(m); w = a[..., 3][m]; return np.array([(xs * w).sum() / w.sum(), (ys * w).sum() / w.sum()])
def f0_vs_idle(d, v):
    fr = frames(d + f'raft_{v}_break_strip.png', 8); f0 = canvas(fr[0], MAN[f'raft_{v}_break_strip.png']['box']); idle = canvas(A(d + f'raft_{v}_idle.png'), MAN[f'raft_{v}_idle.png']['box'])
    da = np.abs(f0[..., 3] - idle[..., 3]); pm = np.abs(f0[..., :3] * f0[..., 3:] / 255 - idle[..., :3] * idle[..., 3:] / 255).max(-1)
    return {'maxAlphaDiff': float(da.max()), 'maxPremultRGBDiff': round(float(pm.max()), 2), 'px_diff>2': int((np.maximum(da, pm) > 2).sum())}
for v in 'abc':
    bn, bl = frames(NEW + f'raft_{v}_break_strip.png', 8), frames(LIVE + f'raft_{v}_break_strip.png', 8); bb = MAN[f'raft_{v}_break_strip.png']['box']
    cn = [cen26(canvas(f, bb)) for f in bn[:7]]; cl = [cen26(canvas(f, bb)) for f in bl[:7]]
    step = [[round(float(a), 2), round(float(b_), 2)] for a, b_ in ((cn[i] - cn[i - 1]) - (cl[i] - cl[i - 1]) for i in range(1, 7))]
    rn = frames(NEW + f'raft_{v}_return_strip.png', 5); rbx = MAN[f'raft_{v}_return_strip.png']['box']; x, y, w, h = rbx; inner = (slice(y + 5, y + h - 5), slice(x + 5, x + w - 5))
    ret = [float(np.abs(canvas(rn[k], rbx)[inner] - canvas(bn[f], bb)[inner]).max()) for k, f in enumerate((6, 4, 2, 1, 0))]
    drift[f'raft_{v}'] = {'break f0 vs idle, WHOLE 432x488 canvas': f0_vs_idle(NEW, v), 'live control (same instrument)': f0_vs_idle(LIVE, v), 'r1 set (before this fix)': f0_vs_idle('art/s11/objects/crop_s13r1/', v) if os.path.exists('art/s11/objects/crop_s13r1/') else None,
                          'centroid step f(k-1)->f(k), NEW minus LIVE, px (alpha >= 26, alpha-weighted), f1..f6': step, 'f1 step |d| max px': round(max(abs(step[0][0]), abs(step[0][1])), 2),
                          'f2-f5 step |d| max px': round(max(max(abs(a), abs(b_)) for a, b_ in step[1:5]), 2), 'note f6': 'f6 is the last faint ghost frame; its alpha >= 26 mask is a threshold effect (same value before and after this round)',
                          'f0 centroid NEW minus LIVE px': [round(float(v_), 2) for v_ in (cn[0] - cl[0])], 'return strip frames vs break (6,4,2,1,0), inner box (file not loaded by the game)': ret}
# wreck
wn, wl = frames(NEW + 'boat_wreck_strip.png', 5), frames(LIVE + 'boat_wreck_strip.png', 5); wb = MAN['boat_wreck_strip.png']['box']
hull = canvas(A(NEW + 'boat_hull.png'), MAN['boat_hull.png']['box']); rig = canvas(A(NEW + 'boat_rig.png'), MAN['boat_rig.png']['box'])
def over(t, b):
    ta, ba = t[..., 3:] / 255, b[..., 3:] / 255; a = ta + ba * (1 - ta); c = (t[..., :3] * ta + b[..., :3] * ba * (1 - ta)) / np.maximum(a, 1e-6); return np.dstack([c, a * 255])
stack = over(rig, hull); f0 = canvas(wn[0], wb)
rows = []
for f in range(5):
    cn, cl = cen(canvas(wn[f], wb), 230), cen(canvas(wl[f], wb), 230)
    rows.append({'f': f, 'aboveWater(a>=.9)': {'centroid': cn[:2], 'bbox': cn[2:6], 'px': cn[6]} if cn else None, 'live': {'centroid': cl[:2], 'bbox': cl[2:6], 'px': cl[6]} if cl else None})
edge = lambda a: [int(a[..., 3][:, 0].max()), int(a[..., 3][:, -1].max()), int(a[..., 3][0].max())]
drift['boat_wreck'] = {'f0_vs_hull+rig_stack_maxDiff_8bit': float(np.round(np.abs(f0 - stack)).max()), 'f0_vs_stack_px>1': int((np.abs(f0 - stack).max(-1) > 1).sum()), 'frames': rows,
                       'alpha at the box left/right/top edge per frame (0 = nothing cut)': [edge(w) for w in wn], 'shareVisible vs f0': [round(r['aboveWater(a>=.9)']['px'] / rows[0]['aboveWater(a>=.9)']['px'], 3) if r['aboveWater(a>=.9)'] else 0 for r in rows],
                       'live shareVisible vs f0': [round(r['live']['px'] / rows[0]['live']['px'], 3) if r['live'] else 0 for r in rows]}
# boat layers vs R4 / live anchors
drift['boat_layers'] = {'hull bbox canvas': cen(hull)[2:6], 'rig bbox canvas': cen(rig)[2:6], 'live hull bbox': cen(canvas(A(LIVE + 'boat_hull.png'), MAN['boat_hull.png']['box']))[2:6], 'live rig bbox': cen(canvas(A(LIVE + 'boat_rig.png'), MAN['boat_rig.png']['box']))[2:6],
                        'hull == R4 bytes': md5(NEW + 'boat_hull.png') == md5(R4 + 'boat_hull.png'), 'rig px changed vs R4 (the pennant skull)': int((np.abs(A(NEW + 'boat_rig.png') - A(R4 + 'boat_rig.png')).max(-1) > 2).sum())}
# chest lid: static body registration between frames (lower 38 % of the frame = body below the hinge), phase correlation
lf = frames(NEW + 'chest_lid_open_strip.png', 6); H = lf[0].shape[0]; y0 = int(H * 0.62)
g = lambda a: (a[y0:, :, :3] @ LUM) * (a[y0:, :, 3] / 255)
sh = []
for f in range(1, 6):
    (dx, dy), resp = cv2.phaseCorrelate(g(lf[f - 1]).astype(np.float32), g(lf[f]).astype(np.float32)); sh.append([round(dx, 3), round(dy, 3)])
drift['chest_lid'] = {'body shift f(k-1)->f(k) px': sh, 'maxAbs': round(max(max(abs(a), abs(b)) for a, b in sh), 3), 'bottom row of opaque px per frame': [int(np.nonzero((f[..., 3] > 128).any(1))[0].max()) for f in lf], 'file == R4 bytes': md5(NEW + 'chest_lid_open_strip.png') == md5(R4 + 'chest_lid_open_strip.png')}
# FX strips: centroid new vs live, per frame (alpha >= 0.1 weighted)
for n, k in (('pick_splash_strip.png', 6), ('chest_surface_foam_strip.png', 6), ('boat_ripple.png', 1)):
    fn, fl = frames(NEW + n, k), frames(LIVE + n, k); rows = []
    for f in range(k):
        cn, cl = cen(fn[f], 26), cen(fl[f], 26)
        rows.append({'f': f, 'd centroid new-live px': [round(cn[0] - cl[0], 2), round(cn[1] - cl[1], 2)] if cn and cl else None, 'bbox': cn[2:6] if cn else None, 'liveBbox': cl[2:6] if cl else None})
    cw = lambda a: float(np.abs(((a[..., :3] * (a[..., 3:] / 255) + WATER * (1 - a[..., 3:] / 255)) @ LUM) - WATER @ LUM)[fn[0][..., 3] > 0].mean()) if (fn[0][..., 3] > 0).any() else 0
    m0 = cv2.dilate((np.concatenate([f[..., 3] for f in fl], 1) > 38).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0   # the LIVE foam px + 4 px around: one region for both
    def contrast(fs):
        a = np.concatenate(fs, 1); Lc = (a[..., :3] * (a[..., 3:] / 255) + WATER * (1 - a[..., 3:] / 255)) @ LUM
        return {'rmsContrast(std luma)': round(float(Lc[m0].std()), 2), 'p1': round(float(np.percentile(Lc[m0], 1)), 1), 'p99': round(float(np.percentile(Lc[m0], 99)), 1)}
    drift[n] = {'intendedChange': {'pick_splash_strip.png': 'r2: f1-f4 masked out of the hull silhouette -> the centroid of those frames moves on purpose; f0 and f5 = live alpha', 'chest_surface_foam_strip.png': 'r2: re-authored at the chest waterline (no pixel inside the chest silhouette) -> not comparable to the live ring', 'boat_ripple.png': 'alpha = live'}[n], 'frames': rows, 'maxAbs d centroid px': round(max(max(abs(r['d centroid new-live px'][0]), abs(r['d centroid new-live px'][1])) for r in rows if r['d centroid new-live px']), 2),
                'luma over board water 120,228,244 (luma 197.5), region = live foam px + 4 px': {'live': contrast(fl), 'S13': contrast(fn)}}
cn_, cl_ = A(NEW + 'chest_coins.png'), A('../art/r3/deck/chest_coins.png')
drift['chest_coins'] = {'alpha maxDiff vs live': float(np.abs(cn_[..., 3] - cl_[..., 3]).max())}
OUT['2_registration'] = drift

# ---------------- 3. hull <-> rig join through the pick / sway angles ----------------
# r2 (artotty note 7): the r1 window was constant at every angle (vacuous). Now: SEAM = top of the static mast stub in the hull
# layer (render report seamCanvas 224.0, 253.9). The join is invisible while the rig's cloth covers that point. Per angle:
# cover margin = distance (px) from the seam to the nearest transparent rig pixel, rig px inside the mast-foot window
# (x 205-245, y 250-300, rig layer alone; must differ between angles), enclosed holes of the composite. Must-fail control:
# the same rig moved up by (margin at 0 deg + 6) px must report an exposed seam.
PIV = (225.1, 283.0); SEAM = (224, 254)
def holes(alpha):
    n, lab, st, _ = cv2.connectedComponentsWithStats((alpha < 128).astype(np.uint8), connectivity=4)
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]).tolist()); return sum(1 for i in range(1, n) if i not in border and st[i, 4] >= 3)
def rigstat(r):
    op = (r[..., 3] >= 128).astype(np.uint8); dt = cv2.distanceTransform(op, cv2.DIST_L2, 5)
    return {'seamCoverMarginPx': round(float(dt[SEAM[1], SEAM[0]]), 1), 'seamExposed': bool(op[SEAM[1], SEAM[0]] == 0), 'rigPxInMastFootWindow': int(op[250:300, 205:245].sum())}
join = []
for th in (-4, -2, -0.8, 0, 0.8, 2):
    M = cv2.getRotationMatrix2D(PIV, -th, 1.0); r = cv2.warpAffine(rig, M, (432, 488), flags=cv2.INTER_LINEAR); comb = over(r, hull)
    join.append({'rigDeg': th, **rigstat(r), 'enclosedHoles': holes(comb[..., 3]), 'rigBBox': cen(r)[2:6]})
m0 = next(j_ for j_ in join if j_['rigDeg'] == 0)['seamCoverMarginPx']; col = np.nonzero(rig[SEAM[1]:, SEAM[0], 3] < 128)[0]; down = int(col[0]) if len(col) else 0
ctrl = rigstat(cv2.warpAffine(rig, np.float32([[1, 0, 0], [0, 1, -(down + 6)]]), (432, 488)))
OUT['3_hull_rig_join'] = {'angles = board-fx RIG_DEG (0,-4,2,-0.8,0) + idle sway +-0.8, CSS rotation about the rig pivot (225.1,283.0)': join,
                          'seamCoveredAtEveryAngle': all(not j_['seamExposed'] for j_ in join), 'minCoverMarginPx': min(j_['seamCoverMarginPx'] for j_ in join),
                          'windowVariesWithAngle': len({j_['rigPxInMastFootWindow'] for j_ in join}) > 1, 'holesConstant': len({j_['enclosedHoles'] for j_ in join}) == 1,
                          'mustFailControl (rig moved up %d px)' % (down + 6): ctrl, 'controlFailsAsItShould': ctrl['seamExposed']}

# ---------------- 4. gold ramp ----------------
s = A(NEW + 'chest_lid_open_strip.png'); gm = A(NEW + '_measure/gold_mask_strip.png'); fw = s.shape[1] // 6
def gstat(C):
    L = C @ LUM; return {'n': int(len(C)), 'mean': [int(v) for v in C.mean(0)], 'G/R': round(float(C[:, 1].mean() / C[:, 0].mean()), 3), 'blue': round(float(C[:, 2].mean()), 1), 'median': round(float(np.median(L)), 1), 'p5': round(float(np.percentile(L, 5)), 1), 'p95': round(float(np.percentile(L, 95)), 1), 'lumaStd': round(float(L.std()), 1)}
m2 = (gm[:, 2 * fw:3 * fw, 0] > 200) & (gm[:, 2 * fw:3 * fw, 1] < 70) & (s[:, 2 * fw:3 * fw, 3] > 200)
beach = P[190:320, 1200:1340]; bh, bs = hsv(beach); bg = (bh > 28) & (bh < 58) & (bs > 0.6) & (beach @ LUM > 90)
OUT['4_gold'] = {'ramp stops': '160,90,25 / 235,170,55 / 255,235,170', 'chest heap (lid strip f2, R4, unchanged)': gstat(s[:, 2 * fw:3 * fw, :3][m2]), 'coin spray S13': gstat(cn_[..., :3][cn_[..., 3] > 200]), 'coin spray live (TEMPORARY art)': gstat(cl_[..., :3][cl_[..., 3] > 200]),
                 'plate beach treasure gold (x1200-1340, y190-320)': gstat(beach[bg])}

# ---------------- 5. game size: raft tops in the real renders ----------------
LAYS = ['d1440', 'phone360', 'iphone14pro', 'pixel7']; gs = {}
J = json.load(open('renders/s13/s13.json'))
for lay in LAYS:
    res = {}
    for tag, d in (('S13', 'renders/s13'), ('today', 'renders/s13-old')):
        I = np.array(Image.open(f'{d}/{lay}-idle.png').convert('RGB')).astype(np.float32); k = I.shape[1] / J[lay]['vw']; per = {}
        for v in 'abc':
            px = []
            for c in J[lay]['cells']:
                if c['raft'] != v: continue
                x0, y0, x1, y1 = c['rect']; w, h = x1 - x0, y1 - y0
                T_ = I[int((y0 + 0.08 * h) * k):int((y0 + 0.62 * h) * k), int((x0 + 0.12 * w) * k):int((x1 - 0.12 * w) * k)].reshape(-1, 3)
                hh, ss = hsv(T_[None]); Lt = T_ @ LUM; px.append(T_[(hh[0] > 5) & (hh[0] < 45) & (ss[0] > 0.35) & (Lt > 40)])
            per[v] = stat(np.concatenate(px))
        res[tag] = per
    I = np.array(Image.open(f'renders/s13/{lay}-idle.png').convert('RGB')).astype(np.float32); k = I.shape[1] / J[lay]['vw']
    cs = J[lay]['cells']; a, b = cs[0]['rect'], cs[1]['rect']; gap = I[int(a[1] * k):int(a[3] * k), int((a[2] + 1) * k):int((b[0] - 1) * k)].reshape(-1, 3)
    res['water between cells 1-2'] = stat(gap) if len(gap) else None
    gs[lay] = res
OUT['5_raft_top_game_size'] = gs
json.dump(OUT, open('renders/s13/MEASURE-S13.json', 'w'), indent=1, default=float)

# ---------------- contact sheets ----------------
def tile(a): return (a[..., :3] * (a[..., 3:] / 255) + WATER * (1 - a[..., 3:] / 255)).astype(np.uint8)
def sheet(name, n, k, scale=1.0, live=None, title=''):
    fn = frames(NEW + name, k); fl = frames(live or (LIVE + name), k); fw, fh = fn[0].shape[1], fn[0].shape[0]
    W, Hh = int(fw * scale) * k + 8 * (k + 1), int(fh * scale) * 2 + 74
    S = Image.new('RGB', (W, Hh), (24, 24, 24)); d = ImageDraw.Draw(S)
    d.text((8, 4), f'{name} · {k} frame(s) · frame {fw}x{fh} px · {title}', fill=(255, 220, 150))
    for r, (fs, lab) in enumerate(((fn, 'S13 (new)'), (fl, 'live game today'))):
        y = 22 + r * (int(fh * scale) + 26); d.text((8, y), lab, fill=(220, 220, 220))
        for i, f in enumerate(fs):
            im = Image.fromarray(tile(f)); im = im.resize((int(fw * scale), int(fh * scale)), Image.LANCZOS) if scale != 1 else im
            S.paste(im, (8 + i * (int(fw * scale) + 8), y + 14)); d.text((12 + i * (int(fw * scale) + 8), y + 16), f'f{i}', fill=(20, 20, 20))
    S.save(f'compare/s13/sheet-{name[:-4]}.png')
for v in 'abc':
    sheet(f'raft_{v}_break_strip.png', v, 8, 0.5, title='break on pick; return = frames 6,4,2,1,0 of this strip'); sheet(f'raft_{v}_idle.png', v, 1); sheet(f'raft_{v}_foam.png', v, 1)
sheet('boat_wreck_strip.png', 0, 5, 0.75, title='f0 = hull + rig stack'); sheet('boat_hull.png', 0, 1); sheet('boat_rig.png', 0, 1); sheet('boat_water_shadow.png', 0, 1); sheet('boat_foam.png', 0, 1); sheet('boat_ripple.png', 0, 1)
sheet('chest_lid_open_strip.png', 0, 6, 0.6, title='R4 file, unchanged'); sheet('chest_surface_foam_strip.png', 0, 6); sheet('pick_splash_strip.png', 0, 6); sheet('chest_water_shadow.png', 0, 1); sheet('chest_foam.png', 0, 1)
sheet('chest_coins.png', 0, 1, live='../art/r3/deck/chest_coins.png')
# sway sheet (sprite level, 2x): hull + rig at the pick-beat angles
row = []
for th in (-4, -2, -0.8, 0, 0.8, 2):
    M = cv2.getRotationMatrix2D(PIV, -th, 1.0); r = cv2.warpAffine(rig, M, (432, 488), flags=cv2.INTER_LINEAR); im = Image.fromarray(tile(over(r, hull))); d = ImageDraw.Draw(im); d.text((6, 6), f'rig {th:+} deg', fill=(20, 20, 20)); row.append(im)
S = Image.new('RGB', (432 * 6, 488)); [S.paste(im, (432 * i, 0)) for i, im in enumerate(row)]; S.save('compare/s13/sheet-boat-sway.png')
S.crop((0, 0, 432 * 6, 488)); z = [im.crop((180, 215, 270, 305)).resize((360, 360), Image.LANCZOS) for im in row]; S2 = Image.new('RGB', (360 * 6, 360)); [S2.paste(im, (360 * i, 0)) for i, im in enumerate(z)]; S2.save('compare/s13/sheet-boat-sway-seam4x.png')
# game-size pages
def board_clip(lay, extra_top=1.35):
    cs = J[lay]['cells']; S_ = cs[0]['rect'][2] - cs[0]['rect'][0]
    x0 = min(c['rect'][0] for c in cs) - 0.4 * S_; y0 = min(c['rect'][1] for c in cs) - extra_top * S_; x1 = max(c['rect'][2] for c in cs) + 0.4 * S_; y1 = max(c['rect'][3] for c in cs) + 0.3 * S_
    return [max(0, x0), max(0, y0), x1, y1]
for lay in LAYS:
    k = J[lay]['dpr']; b = [int(v * k) for v in board_clip(lay)]
    for shot in ('idle', 'strips', 'settled', 'lid', 'sfoam-coins'):
        n = Image.open(f'renders/s13/{lay}-{shot}.png').convert('RGB').crop(b); o = Image.open(f'renders/s13-old/{lay}-{shot}.png').convert('RGB').crop(b)
        S = Image.new('RGB', (n.width * 2 + 12, n.height + 22), (24, 24, 24)); d = ImageDraw.Draw(S); d.text((6, 4), f'{lay} {J[lay]["vw"]}x{J[lay]["vh"]} CSS, DPR {k} · {shot} · LEFT today / RIGHT S13 set · device px 1:1', fill=(255, 220, 150))
        S.paste(o, (0, 22)); S.paste(n, (n.width + 12, 22)); S.save(f'compare/s13/{lay}-{shot}.png')
    T_ = J[lay]['pick']['times']; rows = []
    for d_ in ('renders/s13', 'renders/s13-old'):
        ims = [Image.open(f'{d_}/{lay}-pick-t{t:03d}.png').convert('RGB') for t in T_]; z = 3 if k == 1 else 1
        ims = [im.resize((im.width * z, im.height * z), Image.NEAREST) for im in ims]; R_ = Image.new('RGB', (sum(i.width for i in ims) + 4 * len(ims), ims[0].height), (24, 24, 24)); x = 0
        for im, t in zip(ims, T_):
            R_.paste(im, (x, 0)); ImageDraw.Draw(R_).text((x + 4, 4), f't={t}', fill=(255, 255, 255)); x += im.width + 4
        rows.append(R_)
    S = Image.new('RGB', (rows[0].width, rows[0].height * 2 + 26), (24, 24, 24)); ImageDraw.Draw(S).text((6, 4), f'{lay} · PICK BEAT scrubbed on the real kit animations (raft break, boat drop, splash, rig sway 0/-4/+2/-0.8/0 deg), ms · top S13, bottom today' + (' · 3x' if k == 1 else ' · device px'), fill=(255, 220, 150))
    S.paste(rows[0], (0, 22)); S.paste(rows[1], (0, 26 + rows[0].height)); S.save(f'compare/s13/{lay}-pick-beat.png')
# Tim's raft A/B: current S13 rafts vs the midpoint set, same plate, same screen, device px 1:1 (+ 2x for desktop)
if os.path.exists('renders/s13-mid/s13.json'):
    for lay in ('phone360', 'd1440'):
        k = J[lay]['dpr']; bx = [int(v * k) for v in board_clip(lay, 0.5)]
        cur = Image.open(f'renders/s13/{lay}-idle.png').convert('RGB').crop(bx); mid = Image.open(f'renders/s13-mid/{lay}-idle.png').convert('RGB').crop(bx); old = Image.open(f'renders/s13-old/{lay}-idle.png').convert('RGB').crop(bx)
        z = 2 if k == 1 else 1; ims = [im.resize((im.width * z, im.height * z), Image.LANCZOS) if z > 1 else im for im in (cur, mid, old)]
        S = Image.new('RGB', (ims[0].width * 3 + 24, ims[0].height + 40), (24, 24, 24)); d = ImageDraw.Draw(S)
        for i, (im, lab) in enumerate(zip(ims, ('A = S13 set now (sprite top luma 141, hue 25, G/R 0.60)', 'B = midpoint (luma 124, hue 20, G/R 0.54, towards the dock wood)', 'for reference: the live game today (luma 127, hue 24)'))):
            S.paste(im, (i * (im.width + 12), 40)); d.text((i * (im.width + 12) + 6, 6), lab, fill=(255, 220, 150)); d.text((i * (im.width + 12) + 6, 22), f'{lay} {J[lay]["vw"]}x{J[lay]["vh"]} CSS, DPR {k}' + (' (shown 2x)' if z > 1 else ' (device px)'), fill=(200, 200, 200))
        S.save(f'renders/s13/raft-ab-{lay}.png')
    Jm = json.load(open('renders/s13-mid/s13.json')); ab = {}
    for lay in ('phone360', 'd1440'):
        I = np.array(Image.open(f'renders/s13-mid/{lay}-idle.png').convert('RGB')).astype(np.float32); k = I.shape[1] / J[lay]['vw']; px = []
        for c in J[lay]['cells']:
            x0, y0, x1, y1 = c['rect']; w, h = x1 - x0, y1 - y0
            T_ = I[int((y0 + 0.08 * h) * k):int((y0 + 0.62 * h) * k), int((x0 + 0.12 * w) * k):int((x1 - 0.12 * w) * k)].reshape(-1, 3)
            hh, ss = hsv(T_[None]); Lt = T_ @ LUM; px.append(T_[(hh[0] > 5) & (hh[0] < 45) & (ss[0] > 0.35) & (Lt > 40)])
        ab[lay] = {'midpoint, all 40 rafts': stat(np.concatenate(px)), 'S13': {v: OUT['5_raft_top_game_size'][lay]['S13'][v] for v in 'abc'}, 'today': {v: OUT['5_raft_top_game_size'][lay]['today'][v] for v in 'abc'}}
    midq = {v: top(canvas(A(f'art/s11/objects/crop-raft-mid/raft_{v}_idle.png'), MAN[f'raft_{v}_idle.png']['box']), v) for v in 'abc'}
    OUT['6_raft_AB'] = {'midpoint sprite top (full quad)': midq, 'game size (wood px in the cell)': ab, 'images': ['renders/s13/raft-ab-phone360.png', 'renders/s13/raft-ab-d1440.png']}
    json.dump(OUT, open('renders/s13/MEASURE-S13.json', 'w'), indent=1, default=float)
print(json.dumps({k_: OUT[k_] for k_ in ('0_inventory', '3_hull_rig_join', '4_gold')}, default=float))
print(json.dumps(OUT['1_raft_top_sprite'], default=float)); print(json.dumps(OUT['5_raft_top_game_size'], default=float))
for k_, v in OUT['2_registration'].items(): print(k_, json.dumps({a: b for a, b in v.items() if a != 'frames'}, default=float))
