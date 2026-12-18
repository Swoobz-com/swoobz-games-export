"""S11b · measurements for the example objects (old = art/s8/crop, new = art/s11/objects/crop) against the S11 plate.
Usage (from preview-s11-harbour/): python _s11/objects_measure.py   -> prints + writes renders/objects/MEASURE.json
1. Light: (a) shadow offset direction = centroid(shadow) - centroid(caster footprint), screen axes, deg (0 = right, 90 = down);
   plate casters = beach rocks + barrel (shadow = sand px darker than local sand), sprites = the Blender shadow-catcher pass.
   (b) lit-side: luma(left half) / luma(right half) of the object's opaque px (> 1 = lit from the left, as the plate).
2. Colour: wood lit (top 20 % luma) / shade (bottom 20 %) mean RGB, warm-top R-B, shade B-R; brass/iron; gold; vs plate wood.
3. Numeral: WCAG contrast of the numeral cream #F6E8C6 vs the raft-b inner top quad mean (behind the numeral), old vs new.
4. Badge: chip #3A2416 vs the ring 2-6 css px around the badge in the real renders (all layouts), old vs new."""
import json, math, numpy as np, cv2
from PIL import Image
OUT = {}
def lum(c):
    c = np.asarray(c, float) / 255; c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
def cr(a, b): la, lb = lum(a), lum(b); return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)
RGBA = lambda p: np.array(Image.open(p).convert('RGBA')).astype(np.float32)
# ---- 1a plate shadows ----
P = np.array(Image.open('art/s11/backdrop/desktop-s11.png').convert('RGB')).astype(np.float32); PL = P @ [.299, .587, .114]
hsv = cv2.cvtColor(P.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); hue = hsv[..., 0] * 360 / 256
plate = {}
for nm, (x0, y0, x1, y1) in {'rock_a': (1540, 320, 1615, 385), 'rock_b': (1590, 325, 1640, 370), 'barrel': (1450, 200, 1530, 285), 'rock_c': (1372, 244, 1420, 275)}.items():
    s = np.s_[y0:y1, x0:x1]; h = hue[s]; sat = hsv[s][..., 1]; L = PL[s]
    caster = (((h > 230) | (h < 20)) & (sat < 150) & (L < 140)) if nm != 'barrel' else ((h < 45) & (sat > 90) & (L < 200))
    caster = cv2.morphologyEx(caster.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
    sand = (h > 20) & (h < 50) & (sat > 40) & ~caster; ref = np.median(L[sand]) if sand.any() else L.mean()
    shade = sand & (L < ref - 18)
    if caster.sum() < 20 or shade.sum() < 10: plate[nm] = None; continue
    cy, cx = np.argwhere(caster).mean(0); sy, sx = np.argwhere(shade).mean(0)
    plate[nm] = {'offsetDeg': round(math.degrees(math.atan2(sy - cy, sx - cx)) % 360, 1), 'px': [round(sx - cx, 1), round(sy - cy, 1)], 'casterPx': int(caster.sum()), 'shadePx': int(shade.sum())}
OUT['plateShadowOffsets'] = plate
# ---- 1a sprite catcher shadows (canvas px, same camera as the game) ----
R = 'C:/Users/Erstr/swoobz-archive/keno-s11-objects/r8/'
spr = {}
for nm, catch, full in [('raft_b', 'raft/b/catch.png', 'raft/b/break_full/000.png'), ('boat', 'boat/catch.png', 'boat/_boat_full_nowater.png'), ('chest', 'chest/catch.png', 'chest/lid_full/000.png')]:
    c = RGBA(R + catch)[..., 3] / 255; f = RGBA(R + full)[..., 3] > 128
    ys, xs = np.nonzero(f); by = ys.max(); foot = f & (np.mgrid[0:488, 0:432][0] > by - 40)       # the waterline band of the caster
    c = c * (~f)                                                                                       # shadow outside the object
    w = c.sum(); sy = (np.mgrid[0:488, 0:432][0] * c).sum() / w; sx = (np.mgrid[0:488, 0:432][1] * c).sum() / w
    fy, fx = np.argwhere(foot).mean(0)
    spr[nm] = {'offsetDeg': round(math.degrees(math.atan2(sy - fy, sx - fx)) % 360, 1), 'px': [round(sx - fx, 1), round(sy - fy, 1)]}
OUT['spriteShadowOffsets(new, canvas px)'] = spr
# ---- 1b lit side + 2 colours ----
def stats(p, frame=None, nframes=1):
    a = RGBA(p)
    if frame is not None: w = a.shape[1] // nframes; a = a[:, frame * w:(frame + 1) * w]
    m = a[..., 3] > 230; C = a[..., :3]; L = C @ [.299, .587, .114]; ys, xs = np.nonzero(m); mx = np.median(xs)
    lr = L[m & (np.mgrid[0:m.shape[0], 0:m.shape[1]][1] < mx)].mean() / L[m & (np.mgrid[0:m.shape[0], 0:m.shape[1]][1] >= mx)].mean()
    h = cv2.cvtColor(C.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); hu = h[..., 0] * 360 / 256; sat = h[..., 1] / 255
    wood = m & (hu > 5) & (hu < 45) & (sat > 0.35); Lw = L[wood]; px = C[wood]
    lit = px[Lw >= np.percentile(Lw, 80)].mean(0); sh = px[Lw <= np.percentile(Lw, 20)].mean(0)
    gold = m & (hu > 38) & (hu < 60) & (sat > 0.45) & (L > 120)
    return {'leftRightLuma': round(float(lr), 3), 'woodLit': lit.round(0).tolist(), 'woodShade': sh.round(0).tolist(), 'warmTop R-B': round(float(lit[0] - lit[2]), 0),
            'shade B-R (cool>0)': round(float(sh[2] - sh[0]), 0), 'shade G/R': round(float(sh[1] / max(sh[0], 1)), 3), 'goldMean': C[gold].mean(0).round(0).tolist() if gold.sum() > 50 else None}
cols = {}
for nm, f, fr, nf in [('raft_b_idle', 'raft_b_idle.png', None, 1), ('boat_hull', 'boat_hull.png', None, 1), ('chest_closed', 'chest_closed.png', None, 1), ('chest_open(rest f2)', 'chest_lid_open_strip.png', 2, 6)]:
    cols[nm] = {'old': stats('../art/s8/crop/' + f, fr, nf), 'new': stats('art/s11/objects/crop/' + f, fr, nf)}
OUT['objects'] = cols
def pwood(nm, x0, y0, x1, y1):
    s = np.s_[y0:y1, x0:x1]; m = (hue[s] > 8) & (hue[s] < 45) & (hsv[s][..., 1] > 90); px = P[s][m]; L = PL[s][m]
    lit = px[L >= np.percentile(L, 80)].mean(0); sh = px[L <= np.percentile(L, 20)].mean(0)
    return {'woodLit': lit.round(0).tolist(), 'woodShade': sh.round(0).tolist(), 'warmTop R-B': round(float(lit[0] - lit[2])), 'shade B-R (cool>0)': round(float(sh[2] - sh[0])), 'shade G/R': round(float(sh[1] / max(sh[0], 1)), 3)}
OUT['plateWood'] = {'jetty_L': pwood('jl', 250, 740, 600, 860), 'palisade_back': pwood('pb', 1000, 40, 1700, 180), 'bigship_L_hull': pwood('sh', 780, 330, 1145, 447)}
# ---- 3 numeral cream vs raft top ----
q = json.load(open('../art/s8/v4/out/raft_top_quads.json'))['b']['inner']['canvas']; box = json.load(open('../art/s8/crop/manifest.json'))['files']['raft_b_idle.png']['box']
num = {}
for tag, p in [('old', '../art/s8/crop/raft_b_idle.png'), ('new', 'art/s11/objects/crop/raft_b_idle.png')]:
    a = RGBA(p); m = np.zeros(a.shape[:2], np.uint8); cv2.fillPoly(m, [np.array([[x - box[0], y - box[1]] for x, y in q], np.int32)], 1)
    top = a[..., :3][m > 0]; mean = top.mean(0); p10 = np.percentile(top @ [.299, .587, .114], 90)
    num[tag] = {'topMean': mean.round(0).tolist(), 'creamContrast(mean)': round(cr([246, 232, 198], mean), 2), 'creamContrast(brightest 10%)': round(cr([246, 232, 198], top[(top @ [.299, .587, .114]) >= p10].mean(0)), 2)}
OUT['numeral'] = num
# ---- 4 badge vs surroundings in the real renders ----
bad = {}
for lay in ['d1920', 'd1440', 'pixel7', 'iphone14pro', 'phone360']:
    for tag, d in [('old', 'renders/objects-old'), ('new', 'renders/objects')]:
        J = json.load(open(f'{d}/objects.json'))[lay]; im = np.array(Image.open(f'{d}/{lay}.png').convert('RGB')).astype(np.float32); k = im.shape[1] / J['vw']
        for kind in ['boat', 'chestClosed', 'chestOpen']:
            b = J['rects'][kind][1]['badge']
            if not b: continue
            x0, y0, x1, y1 = [int(v * k) for v in b]; pad = int(5 * k)
            ring = np.zeros(im.shape[:2], bool); ring[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad] = True; ring[y0 - int(2 * k):y1 + int(2 * k), x0 - int(2 * k):x1 + int(2 * k)] = False
            bg = im[ring].mean(0); bad.setdefault(lay, {}).setdefault(kind, {})[tag] = {'surround': bg.round(0).tolist(), 'chipVsSurround': round(cr([58, 36, 22], bg), 2), 'badgeCssPx': [round((b[2] - b[0]), 1), round(b[3] - b[1], 1)]}
OUT['badge'] = bad
json.dump(OUT, open('renders/objects/MEASURE.json', 'w'), indent=1)
print(json.dumps({k: OUT[k] for k in ['plateShadowOffsets', 'spriteShadowOffsets(new, canvas px)', 'numeral']}, indent=0))
for k, v in OUT['objects'].items(): print(k, 'OLD', v['old']); print(' ' * len(k), 'NEW', v['new'])
print('plate wood', OUT['plateWood'])
for lay, v in bad.items(): print(lay, {k: (x['old']['chipVsSurround'], x['new']['chipVsSurround'], x['new']['badgeCssPx']) for k, x in v.items()})
