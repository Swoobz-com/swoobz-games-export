"""S11b round 4 · before/after numbers per artotty R4 item. States: OLD (M3g art) · R3 (renders/objects-r3, art rebuilt from r11) · R4 (this set,
renders/objects + art/s11/objects/crop; raft = R2 files). Game-size readings from the real forced-round renders (right cell = new).
Usage (from preview-s11-harbour/): python _s11/objects_measure_r4.py -> renders/objects/MEASURE-R4.json + ALPHA-FOOTPRINT-R4.json"""
import json, numpy as np, cv2
from PIL import Image
OUT = {}; LAYS = ['d1920', 'd1440', 'pixel7', 'iphone14pro', 'phone360']
rgb = lambda p: np.array(Image.open(p).convert('RGB')).astype(np.float32)
Y = np.array([.299, .587, .114])


def hsvs(C):
    h = cv2.cvtColor(np.clip(C, 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); return h[..., 0] * 360 / 256, h[..., 1] / 255


def cellbox(J, kind, idx, k, pad_top=0.9):
    r = J['rects'][kind][idx]['rect']; S = r[2] - r[0]; return [int(v * k) for v in (r[0] - 0.1 * S, r[1] - pad_top * S, r[2] + 0.1 * S, r[3] + 0.1 * S)]


# ---- 1 gold at game size (gold-hued px of the Blender gold mask, gems excluded by hue) ----
gold = {}
for lay in LAYS:
    res = {}
    for tag, src, idx in [('OLD', 'renders/objects', 0), ('R3', 'renders/objects-r3', 1), ('R4', 'renders/objects', 1)]:
        J = json.load(open(f'{src}/objects.json'))[lay]; M = rgb(f'{src}/{lay}-goldmask.png'); k = M.shape[1] / J['vw']
        mag = (M[..., 0] > 200) & (M[..., 1] < 70) & (M[..., 2] > 200)
        x0, y0, x1, y1 = cellbox(J, 'chestOpen', idx, k); m = np.zeros_like(mag); m[y0:y1, x0:x1] = mag[y0:y1, x0:x1]
        I = rgb(f'{src}/{lay}.png'); C = I[m]; L = C @ Y; hu, _ = hsvs(C[None]); gh = (hu[0] > 25) & (hu[0] < 65); Cg = C[gh]; Lg = L[gh]
        res[tag] = {'n': int(gh.sum()), 'G/R': round(float(Cg[:, 1].mean() / Cg[:, 0].mean()), 3), 'blueMean': round(float(Cg[:, 2].mean()), 1),
                    'p95': round(float(np.percentile(Lg, 95)), 1), 'share>225': round(float((Lg > 225).mean()), 4), 'lumaStd': round(float(Lg.std()), 1),
                    'median': round(float(np.median(Lg)), 1), 'hueStd': round(float(hu[0][gh].std()), 2)}
    gold[lay] = res
OUT['1_gold_game_size'] = {'target': 'G/R 0.68-0.72 · blue 55-70 · p95 >= 215 · share>225 >= 2 % · lumaStd >= 27',
                           'note': 'OLD row = the left cell read through the right cell mask position (same as MEASURE-R3: OLD art has no gold mask)', **gold}

# ---- 2 sail at game size: dark cloth px of the boat cell's sail region; left cell (today's art) as reference ----
sail = {}
for lay in LAYS:
    res = {}
    for tag, src, idx in [('neighbour OLD', 'renders/objects', 0), ('R3', 'renders/objects-r3', 1), ('R4', 'renders/objects', 1)]:
        J = json.load(open(f'{src}/objects.json'))[lay]; I = rgb(f'{src}/{lay}.png'); k = I.shape[1] / J['vw']
        r = J['rects']['boat'][idx]['rect']; S = r[2] - r[0]
        x0, y0, x1, y1 = [int(v * k) for v in (r[0] + 0.15 * S, r[1] - 0.9 * S, r[2] - 0.05 * S, r[1] + 0.35 * S)]
        C = I[max(y0, 0):y1, x0:x1].reshape(-1, 3); L = C @ Y; _, sat = hsvs(C[None]); cl = (L < 110) & (sat[0] < 0.5) & (L > 8)
        md = np.median(C[cl], 0)
        res[tag] = {'n': int(cl.sum()), 'median RGB': md.round(0).tolist(), 'lumaMedian': round(float(np.median(L[cl])), 1), 'R-B': round(float(md[0] - md[2]), 1)}
    sail[lay] = res
a = np.array(Image.open('art/s11/objects/crop/boat_rig.png').convert('RGBA')).astype(np.float32); C = a[..., :3]; L = C @ Y; _, sat = hsvs(C)
cl = (a[..., 3] > 200) & (L < 70) & (sat < 0.5); md = np.median(C[cl], 0)
sail['sprite R4 (boat_rig.png, cloth px)'] = {'n': int(cl.sum()), 'median RGB': md.round(0).tolist(), 'lumaMedian': round(float(np.median(L[cl])), 1),
                                             'R-B': round(float(md[0] - md[2]), 1), 'creamSkullPx(L>150,s<0.4)': int(((a[..., 3] > 200) & (L > 150) & (sat < 0.4)).sum())}
OUT['2_sail'] = {'target': 'luma <= 50, R-B <= 10 (other boats ~48,44,40)', **sail}

# ---- 3 rig box + sway ----
rep = json.load(open('art/s11/objects/crop/CROP-REPORT.json'))
OUT['3_rig'] = {'rigAlphaOutsideBox_px': rep['boat_rig_spill_to_hull']['rigAlphaOutsideBox_px'], 'box': [124, 15, 232, 305],
                'fit (tripo_setup boat_rig_fit)': 'yaw -8 deg, scale 0.91 about the mast foot, lift 0.105 BU, seam 29 canvas px above the pivot (behind the cloth)',
                'sway -4/-0.8/0/+0.8/+2 deg (hull + rotated rig, canvas px)': 'enclosed holes 115 at every angle (static rope/rail gaps; sway adds 0) · weak interior px 201-209 (edge AA)'}

# ---- 4 footprint vs OLD (alpha >= 26), per frame ----
man = json.load(open('../art/s8/crop/manifest.json'))['files']


def fp(name, d):
    n = man[name].get('frames', 1); A = np.array(Image.open('../art/s8/crop/' + name).convert('RGBA'))[..., 3] >= 26
    B = np.array(Image.open(d + name).convert('RGBA'))[..., 3] >= 26; w = A.shape[1] // n; out = []
    for i in range(n):
        a_, b_ = A[:, i * w:(i + 1) * w], B[:, i * w:(i + 1) * w]
        if not a_.any() or not b_.any():
            out.append(None); continue
        ya, yb = np.where(a_.any(1))[0], np.where(b_.any(1))[0]
        out.append([round(float((a_ & b_).sum() / (a_ | b_).sum()), 3), int(yb[0] - ya[0]), int(yb[-1] - ya[-1])])
    return {'size': list(Image.open(d + name).size), 'perFrame(IoU,dTop,dBottom)': out}


FP = {f: fp(f, 'art/s11/objects/crop/') for f in ['raft_b_idle.png', 'raft_b_break_strip.png', 'boat_hull.png', 'boat_rig.png', 'chest_closed.png', 'chest_lid_open_strip.png']}
json.dump(FP, open('renders/objects/ALPHA-FOOTPRINT-R4.json', 'w'), indent=1); OUT['4_footprint_vs_OLD'] = FP

# ---- 5 numeral / wood under the numeral (raft pair; R4 raft = R2 files) ----
num = {}
for lay in LAYS:
    J = json.load(open('renders/objects/objects.json'))[lay]; I = rgb(f'renders/objects/{lay}.png'); k = I.shape[1] / J['vw']; res = {}
    for tag, idx in [('OLD', 0), ('R4 (=R2 raft)', 1)]:
        b = J['rects']['raft'][idx]['num']; x0, y0, x1, y1 = [int(v * k) for v in b]; C = I[y0:y1, x0:x1].reshape(-1, 3)
        hu, sat = hsvs(C[None]); L = C @ Y; wood = (hu[0] > 5) & (hu[0] < 45) & (sat[0] > 0.35) & (L > 40); cream = (sat[0] < 0.30) & (L > 190)
        wm = float(np.median(L[wood])); cm = float(np.median(L[cream])) if cream.any() else float('nan')
        res[tag] = {'woodMedian': round(wm, 1), 'numeralMedian': round(cm, 1), 'ratio': round(cm / wm, 2)}
    num[lay] = res
OUT['5_numeral'] = num

# ---- 6 lid table (swap-test copy outside OneDrive, R4 set swapped + LID_GEOM regenerated; _s10-game-lid-check.mjs) ----
OUT['6_lid_table'] = {'rest angle': '50 deg (unchanged, strip frame f2)', 'rest-frame top (canvas px, alpha >= 0.1)': {'today': 105, 'R4': 107},
                      'min CSS px step D (today -> R4)': {'desktop 1440x900': [10.27, 10.62], 'phone 360x780': [6.75, 7.00], 'phone 393x852': [7.55, 7.82], 'phone 412x915': [8.51, 8.81]},
                      'controls': 'must-fail x3 FAIL (good); must-PASS lid raised by (min-7) PASS; font-order + geometry cross-checks PASS; RESULT PASS',
                      'note': 'frames f3-f5 (85/110/100 deg) reach 2-6 px higher than today, so the unused caps A-C drop (360: A 0.14 -> -0.13); the game plays step D on every layout before and after',
                      'log': 'C:/Users/Erstr/swoobz-archive/keno-s11-swapgate/lid-check-r4.txt'}
json.dump(OUT, open('renders/objects/MEASURE-R4.json', 'w'), indent=1)
print(json.dumps(OUT))
