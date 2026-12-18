"""probe3.py -- variant keyframes at 1x (+x3) against the frozen 5 s baseline PNGs at the same clock, and the decisive numbers:
fE piece travel/lag/rotation, stone poses, spark apexes, steam quantity vs the static bake. Writes evidence/probe3.json + media/keyframes/."""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lv_common as L
import json, math, time
import numpy as np
from PIL import Image, ImageDraw

t0 = time.time()
I3 = L.load_candidate()
X, C, M1, B2 = I3.X, I3.C, I3.M1, I3.B2
import livelier as LVm
LVm.install_livelier(I3)
EVD = L.LV / 'evidence'; KF = L.LV / 'media' / 'keyframes'; KF.mkdir(parents=True, exist_ok=True)
cave = C.Cave('desktop')
res = {}

# ---------------- fE numbers (ROI render on its own plate/source, full period)
A = cave.fungi['fE']
under = np.where(A.hole[..., None], A.B, A.I)
ts = np.arange(0, 8000, 50.0)
tr = []
for t in ts:
    LVm.render_fE(A, t, under)
    tr.append(A.last_piece)
tr = np.array(tr)                                                  # T x pieces x (sx, sy, deg)
fe = {'orb_stem': int(A.orb_stem), 'pieces': {}}
for q, pm in enumerate(A.piece_meta):
    sx = tr[:, q, 0]
    fe['pieces'][q] = {'px': pm['px'], 'stem': pm['stem'], 'delay_ms': round(pm['delay'], 0), 'pp_x_px': round(float(sx.max() - sx.min()), 2),
                       'max_deg': round(float(np.abs(tr[:, q, 2]).max()), 2), 't_max_ms': float(ts[int(np.argmax(sx))]), 't_min_ms': float(ts[int(np.argmin(sx))])}
# top-edge travel of the top orb (pivot + rotation): the piece's top-most pixel row centre
q2 = max(range(len(A.pieces)), key=lambda q: A.pieces[q][0].sum() if A.piece_meta[q]['stem'] == A.orb_stem and np.nonzero(A.pieces[q][0])[0].min() < 40 else 0)
m = A.pieces[q2][0]; ys, xs = np.nonzero(m); top_y = ys.min(); px, py = A.piece_meta[q2]['pivot']
topx = [float(tr[i, q2, 0] + (-(top_y - py)) * math.sin(math.radians(tr[i, q2, 2]))) for i in range(len(ts))]
fe['top_orb'] = {'q': int(q2), 'top_edge_pp_x_px': round(max(topx) - min(topx), 2)}
# stem part just below the top orb (s between .45 and .6 on the orb stem, not a piece): its apex time vs the orb's
mid = (A.stem_id == A.orb_stem) & A.core & (A.s > 0.40) & (A.s < 0.60)
for mm, _ in A.pieces:
    mid &= ~mm
xm = [float(LVm.disp_fE(A, t)[0][mid].mean()) for t in ts] if mid.sum() > 3 else None
if xm:
    fe['stem_below_top_orb'] = {'px': int(mid.sum()), 't_max_ms': float(ts[int(np.argmax(xm))]), 'pp_x_px': round(max(xm) - min(xm), 2)}
    fe['top_orb_follow_delay_ms'] = float(fe['pieces'][q2]['t_max_ms'] - fe['stem_below_top_orb']['t_max_ms'])
res['fE'] = fe
t_ext = [fe['pieces'][q2]['t_max_ms'], fe['pieces'][q2]['t_min_ms']]

# ---------------- stones
res['R-c'] = {t: [round(v, 3) for v in (LVm.pose_Rc(t)[0], math.degrees(LVm.pose_Rc(t)[1]))] for t in range(0, 10001, 500)}
res['R-a_nudge'] = {t: round(LVm.nudge_Ra(t), 3) for t in range(2400, 6001, 300)}

# ---------------- steam quantity vs static bake (on the still board; ROI box = the judge's P1 box 1302,36,1356,110)
Pm = cave.plume
X0, Y0, X1, Y1 = Pm.roi
Iw = cave.I[Y0:Y1, X0:X1]
bx = (1302 - X0, 36 - Y0, 1356 - X0, 110 - Y0)
ext = (1296 - X0, 8 - Y0, 1364 - X0, 110 - Y0)


def luma(a):
    return (0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]) * 255


still_box = float(luma(Iw[bx[1]:bx[3], bx[0]:bx[2]]).mean())
wall = float(luma(Pm.W[bx[1]:bx[3], bx[0]:bx[2]]).mean())
bake_area = int((Pm.al > 0.2).sum())
rows = []
for t in np.arange(0, 10001, 250.0):
    w, al = LVm.render_plume_site_L(Pm, t, Iw.copy())
    rows.append((float(t), float(luma(w[bx[1]:bx[3], bx[0]:bx[2]]).mean()), int((al > 0.2).sum()), float(al.sum()),
                 int((al[:48 - Y0] > 0.1).sum())))
rows = np.array(rows)
# current r3 wisps on the same still (baseline process functions kept by I3: plume_alpha3 via X.plume_alpha2 before patch)
res['steam'] = {'box': [1302, 36, 1356, 110], 'still_bake_box_luma': round(still_box, 2), 'clean_wall_plate_box_luma': round(wall, 2),
                'bake_area_a>0.2': bake_area, 'bake_alpha_sum': round(float(Pm.al.sum()), 1),
                'livelier_box_luma_min_mean_max': [round(float(rows[:, 1].min()), 2), round(float(rows[:, 1].mean()), 2), round(float(rows[:, 1].max()), 2)],
                'livelier_area_a>0.2_min_mean': [int(rows[:, 2].min()), round(float(rows[:, 2].mean()), 1)],
                'livelier_alpha_sum_min_mean': [round(float(rows[:, 3].min()), 1), round(float(rows[:, 3].mean()), 1)],
                'livelier_px_above_bake_top_y48_a>0.1_min_max': [int(rows[:, 4].min()), int(rows[:, 4].max())],
                'frames_below_still_box_luma': int((rows[:, 1] < still_box).sum()), 'samples': len(rows)}

# ---------------- sparks
arcs = {}
for sp in LVm.spark_list_L(None):
    p = np.array([LVm.spark_pos_L(sp, tt / 1000, 1.0) for tt in np.arange(0, sp['life'] + 1, 5.0)])
    ia = int(np.argmin(p[:, 1]))
    arcs[sp['i']] = {'apex_up_px': round(-float(p[ia, 1]), 1), 'apex_ms_after_launch': ia * 5, 'x_apex': round(float(p[ia, 0]), 1),
                     'x_end': round(float(p[-1, 0]), 1), 'up_end': round(-float(p[-1, 1]), 1), 'life': sp['life'], 'launch_clock_ms': 1500 + sp['t_launch']}
res['sparks'] = {'site': list(C.ERUPT[0]['xy']), 'window': list(C.erupt_window('desktop', C.ERUPT[0])), 'arcs': arcs}

# ---------------- keyframes: full stack, variant vs the frozen 5 s baseline PNG (same k) where k < 300
B2.globals2()
amb = B2.Ambient2('desktop'); cast = M1.Cast('desktop'); pel = B2.Pellets('desktop', cast)
ROIS = {'fE': (20, 524, 154, 678), 'Rc': (262, 632, 356, 712), 'E1': (1096, 330, 1192, 446), 'P1': (1280, 6, 1368, 124)}
keys = {'fE': [int(round(t_ext[0] * 60 / 1000)), int(round(t_ext[1] * 60 / 1000))], 'Rc': [0, 150, 180], 'E1': [186, 204, 219, 240, 258],
        'P1': [0, 30, 60, 90, 120]}
cache = {}


def frame(k):
    if k not in cache:
        clock = k * 1000.0 / 60
        b2, _ = cave.apply(amb.frame(clock), clock)
        cache[k] = M1.composite(pel.apply(b2, k), cast.overlay(k))
    return cache[k]


for name, ks in keys.items():
    x0, y0, x1, y1 = ROIS[name]
    tiles = []
    for k in ks:
        L.stop_check('keys/%s/%d' % (name, k))
        new = frame(k)[y0:y1, x0:x1]
        bp = L.VAL / 'frames' / 'desktop-full' / ('f%04d.png' % k)
        old = np.asarray(Image.open(bp).convert('RGB'))[y0:y1, x0:x1] if k < 300 else np.zeros_like(new)
        tiles.append((k, old, new))
    for s_ in (1, 3):
        w, h = (x1 - x0) * s_, (y1 - y0) * s_
        S = Image.new('RGB', (len(tiles) * (w + 4), 2 * h + 30), (0, 0, 0)); d = ImageDraw.Draw(S)
        for i, (k, o, n) in enumerate(tiles):
            S.paste(Image.fromarray(o).resize((w, h), Image.NEAREST), (i * (w + 4), 12))
            S.paste(Image.fromarray(n).resize((w, h), Image.NEAREST), (i * (w + 4), 18 + h))
            d.text((i * (w + 4) + 2, 0), '%d ms' % round(k * 1000 / 60), fill=(230, 230, 230))
        d.text((2, 2 * h + 19), 'top: current r3 (frozen 5 s PNG)  bottom: livelier  %dx' % s_, fill=(230, 230, 230))
        S.save(KF / ('probe-%s-current-top-livelier-bottom-%dx.png' % (name, s_)))
res['keyframes_k'] = keys
res['s'] = round(time.time() - t0, 1)
(EVD / 'probe3.json').write_text(json.dumps(res, indent=1, default=float), encoding='utf8')
print(json.dumps({k: v for k, v in res.items() if k not in ('R-c', 'R-a_nudge')}, indent=1, default=float))
