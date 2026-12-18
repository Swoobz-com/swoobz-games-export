"""S11b round 2 · before/after numbers per artotty item, three states: OLD (M3g art) · R1 (first S11b set) · R2 (this set).
Game-size readings come from the real renders: renders/objects (R2, right cell = new, left cell = M3g art), renders/objects-r1
(R1, right cell = R1 art). Usage (from preview-s11-harbour/): python _s11/objects_measure_r2.py -> renders/objects/MEASURE-R3.json"""
import json, math, sys, numpy as np, cv2
from PIL import Image
sys.path.insert(0, '_s11'); from shadow_angle import sprite_angle, plate_angles
OUT = {}; LAYS = ['d1920', 'd1440', 'pixel7', 'iphone14pro', 'phone360']
rgb = lambda p: np.array(Image.open(p).convert('RGB')).astype(np.float32)
def hsvs(C):
    h = cv2.cvtColor(np.clip(C, 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); return h[..., 0] * 360 / 256, h[..., 1] / 255
def cellbox(J, kind, idx, k, pad_top=0.9):
    r = J['rects'][kind][idx]['rect']; S = r[2] - r[0]; return [int(v * k) for v in (r[0] - 0.1 * S, r[1] - pad_top * S, r[2] + 0.1 * S, r[3] + 0.1 * S)]
# ---- 1 gold at game size ----
gold = {}
for lay in LAYS:
    J = json.load(open('renders/objects/objects.json'))[lay]; M = rgb(f'renders/objects/{lay}-goldmask.png'); k = M.shape[1] / J['vw']
    mag = (M[..., 0] > 200) & (M[..., 1] < 70) & (M[..., 2] > 200); res = {}
    for tag, src, idx in [('OLD', 'renders/objects', 0), ('R2', 'renders/objects-r2', 1), ('R3', 'renders/objects', 1)]:
        x0, y0, x1, y1 = cellbox(J, 'chestOpen', idx, k); m = np.zeros_like(mag); m[y0:y1, x0:x1] = mag[y0:y1, x0:x1]
        if tag == 'OLD':    # left cell's mask lies at the left cell; same geometry
            pass
        I = rgb(f'{src}/{lay}.png'); C = I[m]; L = C @ [.299, .587, .114]; hu, _ = hsvs(C[None])
        gh = (hu[0] > 25) & (hu[0] < 65); Lg = L[gh]
        res[tag + '_goldHuedOnly'] = {'lumaStd': round(float(Lg.std()), 1), 'p95': round(float(np.percentile(Lg, 95)), 1), 'share>225': round(float((Lg > 225).mean()), 4), 'hueStd': round(float(hu[0][gh].std()), 2), 'blueMean': round(float(C[gh][:, 2].mean()), 1)}
        res[tag] = {'n': int(m.sum()), 'lumaStd': round(float(L.std()), 1), 'p95': round(float(np.percentile(L, 95)), 1), 'median': round(float(np.median(L)), 1),
                    'share>225': round(float((L > 225).mean()), 4), 'hueStd': round(float(hu[0].std()), 2), 'blueMean': round(float(C[:, 2].mean()), 1), 'mean': C.mean(0).round(0).tolist()}
    gold[lay] = res
OUT['1_gold_game_size'] = gold
# ---- 2 shadow angle (one instrument) ----
A = 'C:/Users/Erstr/swoobz-archive/keno-s11-objects/'
def angles(r):
    return {'raft': sprite_angle(A + r + '/raft/b/catch.png', A + r + '/raft/b/break_full/000.png'), 'boat': sprite_angle(A + r + '/boat/catch.png', A + r + '/boat/_boat_full_nowater.png'),
            'chest': sprite_angle(A + r + '/chest/catch.png', A + r + '/chest/lid_full/000.png')}
OUT['2_shadow_angle'] = {'plate': plate_angles(), 'R2 (r10)': angles('r10'), 'R3 (r11 Tripo, same light)': angles('r11'), 'target': '298 +- 15'}
# ---- 3 shade saturation (sprite level, bottom-20 % luma wood px) ----
def shade(p, fr=None, n=1):
    a = np.array(Image.open(p).convert('RGBA')).astype(np.float32)
    if fr is not None: w = a.shape[1] // n; a = a[:, fr * w:(fr + 1) * w]
    m = a[..., 3] > 230; C = a[..., :3]; hu, sat = hsvs(C); L = C @ [.299, .587, .114]
    wood = m & (hu > 5) & (hu < 45) & (sat > 0.35); px = C[wood]; Lw = L[wood]; sh = px[Lw <= np.percentile(Lw, 20)].mean(0)
    return {'shade': sh.round(0).tolist(), 'G/R': round(float(sh[1] / sh[0]), 3), 'B-R': round(float(sh[2] - sh[0]), 1)}
sh = {}
for nm, f, fr, n in [('raft_b_idle', 'raft_b_idle.png', None, 1), ('boat_hull', 'boat_hull.png', None, 1), ('chest_closed', 'chest_closed.png', None, 1), ('chest_open(rest f2)', 'chest_lid_open_strip.png', 2, 6)]:
    sh[nm] = {'OLD': shade('../art/s8/crop/' + f, fr, n), 'R2': shade('art/s11/objects/crop_r2/' + f, fr, n), 'R3': shade('art/s11/objects/crop/' + f, fr, n)}
OUT['3_shade'] = sh
# ---- 4 numeral / wood under the numeral (game size, raft pair) ----
num = {}
for lay in LAYS:
    J = json.load(open('renders/objects/objects.json'))[lay]; k = rgb(f'renders/objects/{lay}.png').shape[1] / J['vw']; res = {}
    for tag, src, idx in [('OLD', 'renders/objects', 0), ('R2', 'renders/objects-r2', 1), ('R3', 'renders/objects', 1)]:
        I = rgb(f'{src}/{lay}.png'); b = J['rects']['raft'][idx]['num']; x0, y0, x1, y1 = [int(v * k) for v in b]; C = I[y0:y1, x0:x1].reshape(-1, 3)
        hu, sat = hsvs(C[None]); L = C @ [.299, .587, .114]
        wood = (hu[0] > 5) & (hu[0] < 45) & (sat[0] > 0.35) & (L > 40); cream = (sat[0] < 0.30) & (L > 190)
        wm, cm = float(np.median(L[wood])), float(np.median(L[cream])) if cream.any() else float('nan')
        res[tag] = {'woodMedian': round(wm, 1), 'numeralMedian': round(cm, 1), 'ratio': round(cm / wm, 2)}
    num[lay] = res
OUT['4_numeral'] = num
# ---- 5 trim p99 + lid lit face (sprite level) ----
def trim(p, fr=None, n=1):
    a = np.array(Image.open(p).convert('RGBA')).astype(np.float32)
    if fr is not None: w = a.shape[1] // n; a = a[:, fr * w:(fr + 1) * w]
    m = a[..., 3] > 230; C = a[..., :3]; hu, sat = hsvs(C); L = C @ [.299, .587, .114]
    t = m & (hu > 16) & (hu < 38) & (sat > 0.45); near = cv2.dilate(t.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & m & (hu < 60)
    return {'trimP99': round(float(np.percentile(L[t], 99)), 1), 'trim+glintP99': round(float(np.percentile(L[near], 99)), 1)}
def lidlit(p, fr, n, mask):
    a = np.array(Image.open(p).convert('RGBA')).astype(np.float32); w = a.shape[1] // n; a = a[:, fr * w:(fr + 1) * w]
    box = json.load(open('../art/s8/crop/manifest.json'))['files']['chest_lid_open_strip.png']['box']
    lm = np.array(Image.open(mask).convert('RGBA'))[..., 3][box[1]:box[1] + box[3], box[0]:box[0] + box[2]] > 128
    L = a[..., :3] @ [.299, .587, .114]; v = L[lm & (a[..., 3] > 230)]; return round(float(np.percentile(v, 90)), 1)
tr = {}
for tag, d in [('OLD', '../art/s8/crop/'), ('R2', 'art/s11/objects/crop_r2/'), ('R3', 'art/s11/objects/crop/')]:
    tr[tag] = {'closed': trim(d + 'chest_closed.png'), 'open f2': trim(d + 'chest_lid_open_strip.png', 2, 6),
               'lidLitFace p90 (closed f0 / open f2)': [lidlit(d + 'chest_lid_open_strip.png', 0, 6, A + ('r11' if tag == 'R3' else 'r10') + '/chest/lid_mask/000.png'), lidlit(d + 'chest_lid_open_strip.png', 2, 6, A + ('r11' if tag == 'R3' else 'r10') + '/chest/lid_mask/002.png')]}
OUT['5_trim_lid'] = tr
json.dump(OUT, open('renders/objects/MEASURE-R3.json', 'w'), indent=1)
print(json.dumps(OUT, indent=1))
