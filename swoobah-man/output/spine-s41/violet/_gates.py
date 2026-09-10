"""S44 GATES -- the maker's own instrument, on the RENDERED pixels (8x frames in
_seq/, the shipped 2x sheets) and on the JSON keys where the rule is about keys.

    python output/spine-s41/<figure>/_gates.py        -> prints the tables, writes _gates.json

Gates (Tim, S44 'unchanged'): idle exactly 1.000 s · t=0 mean pose · hover 6 rig mean ·
0 rows below ground on EVERY sheet (alpha >= 1) · silhouette every cell · IoU >= 0.98 ·
close_loop 0 bone keys · blink 3 distinct cells · head-top travel = bob (the 2-cell
squash dip reported separately) · wave lag ms · eye drag ms · contrast >= 2.0.
"""
import json, math, glob, os, sys
import numpy as np
from PIL import Image

FIGURE = os.path.basename(os.path.dirname(os.path.abspath(__file__)))
CAST = 'output/spine-s41'
ROOT = CAST + '/' + FIGURE
CFG = json.load(open(CAST + '/cast-config.json', encoding='utf-8'))
def _merge(d, o):
    out = dict(d)
    for k, v in o.items():
        out[k] = dict(out[k], **v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out
F = _merge(CFG['defaults'], CFG['figures'][FIGURE])
doc = json.load(open(ROOT + '/%s.json' % FIGURE))
SH = F['sheet']; SS = float(SH['render_scale']); CANVW, CANVH = SH['canvas']
SCALE = int(SH['scale'])
CV = F['curves']
BOB = F['bob_amp_rig_px']; CYC = F['bob_cycles_per_idle']
FPS_IDLE = F['fps']['idle']
R = {}      # the report

def alpha(path):
    return np.asarray(Image.open(path).split()[3])

# ---------- root pixel of the 8x frames (setup bounds, front) --------------
W = {}
for b in doc['bones']:
    p = b.get('parent'); px, py = W[p] if p else (0.0, 0.0)
    W[b['name']] = (px + b.get('x', 0.0), py + b.get('y', 0.0))
SLOTB = {s['name']: s['bone'] for s in doc['slots']}
SKIN = {s['name']: s['attachments'] for s in doc['skins']}
def att_pts(skin, slot, att):
    a = SKIN[skin][slot][att]; bx, by = W[SLOTB[slot]]
    if a.get('type') == 'mesh':
        v = a['vertices']; pts = []; i = 0
        while i < len(v):
            n = int(v[i]); i += 1; x = y = 0.0
            for _ in range(n):
                bi = int(v[i]); lx, ly, wt = v[i+1], v[i+2], v[i+3]; i += 4
                bw = W[doc['bones'][bi]['name']]; x += (bw[0] + lx) * wt; y += (bw[1] + ly) * wt
            pts.append((x, y))
        return pts
    cx = bx + a.get('x', 0.0); cy = by + a.get('y', 0.0); hw = a['width'] / 2.0; hh = a['height'] / 2.0
    return [(cx - hw, cy - hh), (cx + hw, cy + hh)]
pts = []
for s in doc['slots']:
    if 'attachment' in s and s['name'] in SKIN['front']:
        pts += att_pts('front', s['name'], s['attachment'])
xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
CXr, CYr = (min(xs) + max(xs)) / 2.0, (min(ys) + max(ys)) / 2.0
RX, RY = CANVW / 2.0 - CXr * SS, CANVH / 2.0 + CYr * SS
def rig_y_of_row(row):      # device row -> rig y of its BOTTOM edge (clearance above the lane)
    return (RY - (row + 1)) / SS
def rig_y_of_top(row):      # device row -> rig y of its TOP edge
    return (RY - row) / SS

# ---------- 1. idle exactly 1.000 s ---------------------------------------
sheets = json.load(open(ROOT + '/sheets/sheets.json'))['sheets']
idle = sheets['idle-front']
R['idle_seconds'] = idle['cells'] / float(idle['sheet_fps'])
R['idle_cells_fps'] = [idle['cells'], idle['sheet_fps']]
R['idle_json_duration'] = max(k['time'] for tl in doc['animations']['idle']['bones'].values() for ks in tl.values() for k in ks)

# ---------- 2. t = 0 is the mean pose (keys) + frame 0 == setup (pixels) ---
def first_key_value(anim, bone, tl, field='value', default=0.0):
    ks = doc['animations'][anim].get('bones', {}).get(bone, {}).get(tl)
    return ks[0].get(field, default) if ks else default
t0 = {}
for anim in ('idle', 'move'):
    t0[anim] = {
        'hover_ty': first_key_value(anim, 'hover', 'translatey'),
        'face_ty': first_key_value(anim, 'face', 'translatey'),
        'wave_sum': round(sum(first_key_value(anim, 'wave-%d' % i, 'translatey') for i in (1, 2, 3)), 6),
        'wave_each': [first_key_value(anim, 'wave-%d' % i, 'translatey') for i in (1, 2, 3)],
        'body_scale': [first_key_value(anim, 'body', 'scale', 'x', 1.0), first_key_value(anim, 'body', 'scale', 'y', 1.0)],
        'lean_rot': first_key_value(anim, 'lean', 'rotate'),
        'lean_ty': first_key_value(anim, 'lean', 'translatey'),
        'eye_tx': [first_key_value(anim, 'eye-L', 'translatex'), first_key_value(anim, 'eye-R', 'translatex')],
        'brow_ty': first_key_value(anim, 'brow-L', 'translatey'),
    }
R['t0_keys'] = t0
setup_a = alpha(ROOT + '/_seq/setup-front/setup_0000.png')
f0_a = alpha(ROOT + '/_seq/idle-front/idle_0000.png')
def bbox(a, thr=32):
    yy, xx = np.where(a >= thr); return (int(xx.min()), int(yy.min()), int(xx.max()), int(yy.max()))
R['t0_frame0_vs_setup'] = {'setup_bbox': bbox(setup_a), 'idle_frame0_bbox': bbox(f0_a),
    'note': 'the bboxes differ only by the three wave bones at t=0 (they were never individually zero: +-0.866*amp before the lag, %s after); '
            'the crown row is identical when the bob and the drag are 0 at t=0' % [round(v, 2) for v in t0['idle']['wave_each']]}
R['t0_frame0_vs_setup']['crown_row_equal'] = bbox(setup_a)[1] == bbox(f0_a)[1]

# ---------- 3./4. per 8x sequence: clearance (alpha>=1 and >=32), crown, width
def seq_files(name):
    return sorted(glob.glob(ROOT + '/_seq/%s/*.png' % name))
per_seq = {}
for d in sorted(glob.glob(ROOT + '/_seq/*')):
    name = os.path.basename(d)
    if name.startswith('setup'):
        continue
    rows = []
    for f in sorted(glob.glob(d + '/*.png')):
        a = alpha(f)
        r1 = int(np.where(a.max(1) >= 1)[0].max()); r32 = int(np.where(a.max(1) >= 32)[0].max())
        top = int(np.where(a.max(1) >= 32)[0].min())
        cols = np.where(a.max(0) >= 32)[0]
        rows.append({'clr_a1_rig': round(rig_y_of_row(r1), 3), 'clr_a32_rig': round(rig_y_of_row(r32), 3),
                     'crown_rig': round(rig_y_of_top(top), 3), 'width_rig': round((cols.max() - cols.min() + 1) / SS, 2)})
    per_seq[name] = rows
R['clearance_8x'] = {n: {'cells': len(r), 'worst_alpha1_rig': min(x['clr_a1_rig'] for x in r),
                         'worst_alpha32_rig': min(x['clr_a32_rig'] for x in r),
                         'worst_cell': int(np.argmin([x['clr_a1_rig'] for x in r])),
                         'max_width_rig': max(x['width_rig'] for x in r)}
                     for n, r in per_seq.items()}
R['clearance_8x_worst'] = min(v['worst_alpha1_rig'] for v in R['clearance_8x'].values())
R['hover_mean'] = {
    'hover_bone_setup_y_rig': [b for b in doc['bones'] if b['name'] == 'hover'][0].get('y', 0.0),
    'idle_front_t0_hem_bottom_rig_alpha32': per_seq['idle-front'][0]['clr_a32_rig'],
    'idle_front_mean_over_loop_hem_bottom_rig_alpha32': round(float(np.mean([x['clr_a32_rig'] for x in per_seq['idle-front']])), 3),
    'note': 'the hover is the hover bone (a MEAN, t=0 at the mean pose). The hem bottom is the LOWEST ink of the whole hem, so it sits '
            'below the bone by the wave trough at whichever control is lowest; its loop-mean is the geometric hover minus the mean of that minimum.'}

# ---------- 4b. sheets: 0 rows below ground (alpha>=1) on EVERY sheet -----
R['sheets_below_ground'] = {n: {'rows_below_ground_alpha1': v['rows_below_ground_alpha1'],
                                'ground_row_empty_alpha1': v['ground_row_empty_alpha1'],
                                'clearance_board_px_alpha1': v['clearance_board_px_alpha1'],
                                'at_1x_rows_below': v['at_1x']['rows_below_ground_alpha1']}
                            for n, v in sheets.items()}
R['sheets_all_clear'] = all(v['rows_below_ground_alpha1'] == 0 and v['ground_row_empty_alpha1'] for v in sheets.values())
m50 = ROOT + '/' + SH['move50_variant']['folder'] + '/sheets.json'
if os.path.exists(m50):
    s50 = json.load(open(m50))['sheets']
    R['sheets_move50_all_clear'] = all(v['rows_below_ground_alpha1'] == 0 and v['ground_row_empty_alpha1'] for v in s50.values())

# ---------- 5. silhouette EVERY cell at 32 px (1x cells) -------------------
from scipy import ndimage
def cells_1x(name):
    sh = sheets[name]; im = Image.open(ROOT + '/sheets/%s.png' % name)
    cw, ch = sh['cell_px']; out = []
    for i in range(sh['cells']):
        c = im.crop((i * cw, 0, (i + 1) * cw, ch)).resize((sh['cell'][0], sh['cell'][1]), Image.BOX)
        out.append(c)
    return out
sil = {}
for skin in ('front', 'side', 'back'):
    cs = cells_1x('idle-' + skin)
    masks = []
    for c in cs:
        a = c.split()[3].point(lambda v: 255 if v >= 32 else 0).resize((32, 32), Image.LANCZOS)
        masks.append(np.asarray(a) >= 128)
    def aligned(m):
        """the mask shifted so its bbox top-left sits at (0,0): the bob TRANSLATES the silhouette
        (~1 px at 32 px), the test is about SHAPE, so the IoU is bbox-aligned."""
        yy, xx = np.where(m); out = np.zeros_like(m)
        out[yy - yy.min(), xx - xx.min()] = True; return out
    ref = aligned(masks[0])
    res = []
    for m in masks:
        lab, ncomp = ndimage.label(m)
        holes = ndimage.label(~m)[1] - 1          # background counts as one component
        ma = aligned(m)
        iou = float((ma & ref).sum()) / float((ma | ref).sum())
        res.append({'components': int(ncomp), 'holes': int(holes), 'iou_vs_cell0': round(iou, 3), 'fill_px': int(m.sum())})
    sil[skin] = res
R['silhouette_32px'] = {k: {'cells': len(v), 'all_one_component': all(x['components'] == 1 for x in v),
                            'all_no_holes': all(x['holes'] == 0 for x in v),
                            'min_iou_vs_cell0': min(x['iou_vs_cell0'] for x in v),
                            'min_fill_px': min(x['fill_px'] for x in v)} for k, v in sil.items()}
R['silhouette_pass'] = all(v['all_one_component'] and v['all_no_holes'] and v['min_iou_vs_cell0'] >= 0.85 for v in R['silhouette_32px'].values())

# ---------- 6. IoU setup vs tile -------------------------------------------
R['iou_setup_vs_tile'] = json.load(open(ROOT + '/setup-vs-tile.json'))['iou_alpha32']

# ---------- 7. close_loop: every bone timeline of every loop ends on its first value
loops = ('idle', 'move', 'move-front', 'move-back', 'power')
DUR = {'idle': F['idle_loop_s'], 'move': F['move_loop_s'], 'move-front': F['move_loop_s'],
       'move-back': F['move_loop_s'], 'power': F['power']['loop_s']}
cl = {}
for anim in loops:
    bad = []
    for bone, tls in doc['animations'][anim].get('bones', {}).items():
        for tl, ks in tls.items():
            fields = [k for k in ks[0] if k not in ('time', 'curve')]
            if abs(ks[-1]['time'] - DUR[anim]) > 1e-6 or any(abs(ks[-1][f] - ks[0][f]) > 1e-9 for f in fields):
                bad.append('%s.%s' % (bone, tl))
    att = sum(1 for slot, tls in doc['animations'][anim].get('slots', {}).items() for tl, ks in tls.items()
              if tl == 'attachment' and abs(ks[-1]['time'] - DUR[anim]) > 1e-6)
    cl[anim] = {'bone_timelines_needing_a_key': bad, 'attachment_timelines_without_end_key': att}
R['close_loop'] = cl
R['close_loop_bone_keys_needed'] = sum(len(v['bone_timelines_needing_a_key']) for v in cl.values())

# ---------- 8. blink: three distinct cells --------------------------------
bl = Image.open(ROOT + '/sheets/blink-front.png'); cw, ch = sheets['blink-front']['cell_px']
bc = [np.asarray(bl.crop((i * cw, 0, (i + 1) * cw, ch))).astype(int) for i in range(3)]
R['blink_distinct'] = {'diff_px_01': int((np.abs(bc[0] - bc[1]).max(-1) > 0).sum()),
                       'diff_px_12': int((np.abs(bc[1] - bc[2]).max(-1) > 0).sum()),
                       'diff_px_02': int((np.abs(bc[0] - bc[2]).max(-1) > 0).sum())}
R['blink_pass'] = all(v > 0 for v in R['blink_distinct'].values())

# ---------- 9. head-top travel = bob; the squash dip separately -------------
def squash_cells(dur, cycles, fps):
    out = set()
    for k in range(cycles):
        for frac in (0.25, 0.75):
            r = (dur / cycles) * (frac + k); k0 = int(math.floor(r * fps + 1e-6))
            out.update(range(k0, k0 + CV['bob_reversal_squash']['frames']))
    return sorted(c % int(round(dur * fps)) for c in out)
JERK = F.get('jerk')
def jerk_cells(dur, fps):
    out = set()
    if JERK:
        for tj in JERK['idle_times_s']:
            c0 = int(math.floor((tj - JERK['rise_cells'] / fps) * fps + 1e-6))
            out.update(range(c0, c0 + JERK['rise_cells'] + JERK['frames'] + JERK['settle_cells']))
    return sorted(c % int(round(dur * fps)) for c in out)
crown = np.array([x['crown_rig'] for x in per_seq['idle-front']])
sq = squash_cells(F['idle_loop_s'], CYC, FPS_IDLE); jk = jerk_cells(F['idle_loop_s'], FPS_IDLE)
keep = [i for i in range(len(crown)) if i not in sq and i not in jk]
setup_crown = rig_y_of_top(bbox(setup_a)[1])
# THE LAW: the crown carries the bob and nothing else.  The squash sits ON the reversal cells by
# construction, so the extremes of the pure bob are never visible on a non-squash cell; the law is
# therefore checked as the per-cell RESIDUAL crown - (setup crown + bob(t)) on every cell that is
# neither a squash nor a jerk cell, and the squash dip / jerk hop are reported separately.
resid = [round(float(crown[c] - (setup_crown + BOB * math.sin(2 * math.pi * CYC * c / FPS_IDLE))), 3) for c in keep]
R['head_top'] = {
    'crown_rig_per_cell': [round(float(v), 2) for v in crown],
    'squash_cells': sq, 'jerk_cells': jk,
    'bob_pp_rig': 2 * BOB,
    'residual_vs_pure_bob_rig_on_kept_cells': resid,
    'max_abs_residual_rig': max(abs(r) for r in resid),
    'travel_pp_rig_excluding_squash_and_jerk': round(float(crown[keep].max() - crown[keep].min()), 3),
    'travel_pp_rig_all_cells_incl_squash': round(float(crown.max() - crown.min()), 3),
    'pure_bob_pp_on_kept_cells_rig': round(float(max(BOB * math.sin(2 * math.pi * CYC * c / FPS_IDLE) for c in keep)
                                                 - min(BOB * math.sin(2 * math.pi * CYC * c / FPS_IDLE) for c in keep)), 3),
}
# the dip: crown on a squash cell vs the pure-bob expectation at that cell (setup crown + bob)
dips = []
for c in sq:
    expect = setup_crown + BOB * math.sin(2 * math.pi * CYC * c / FPS_IDLE)
    dips.append(round(float(expect - crown[c]), 3))
R['head_top']['squash_dip_rig_per_squash_cell'] = dips
R['head_top']['squash_dip_expected_rig'] = round(F['rig_px'] * (1 - CV['bob_reversal_squash']['scale_y']), 3)
if JERK:
    hops = []
    for c in jk:
        expect = setup_crown + BOB * math.sin(2 * math.pi * CYC * c / FPS_IDLE)
        hops.append(round(float(crown[c] - expect), 3))
    R['head_top']['jerk_hop_rig_per_jerk_cell'] = hops

# ---------- 10. wave lag / eye drag, in ms, from the pixels ----------------
def fit_phase(t, y, hz):
    """least-squares a + b sin(wt) + c cos(wt) -> the time shift tau of A sin(w(t - tau))"""
    w = 2 * math.pi * hz
    A = np.stack([np.ones_like(t), np.sin(w * t), np.cos(w * t)], 1)
    coef, *_ = np.linalg.lstsq(A, y, rcond=None)
    a, b, c = coef
    amp = math.hypot(b, c)
    tau = math.atan2(-c, b) / w
    resid = float(np.sqrt(np.mean((A @ coef - y) ** 2)))
    return tau, amp, resid
t_all = np.arange(FPS_IDLE) / float(FPS_IDLE)
# hem centre: lowest alpha>=32 row within |x| <= 2 rig of the root column, per idle-front frame
hem_c = []
for f in seq_files('idle-front'):
    a = alpha(f)
    x0 = int(round(RX - 2 * SS)); x1 = int(round(RX + 2 * SS))
    col = a[:, x0:x1]
    hem_c.append(rig_y_of_row(int(np.where(col.max(1) >= 32)[0].max())))
hem_c = np.array(hem_c)
sel = np.array([i not in sq and i not in jk for i in range(FPS_IDLE)])
tau_crown, amp_crown, res_crown = fit_phase(t_all[sel], crown[sel], CYC / F['idle_loop_s'])
wave_hz = F['wave_cycles']['idle'] / F['idle_loop_s']
tau_hem, amp_hem, res_hem = fit_phase(t_all[sel], (hem_c - crown)[sel], wave_hz)
R['wave_lag'] = {'config_ms': CV['wave_lag_ms'],
                 'measured_ms': round(tau_hem * 1000, 1),
                 'measured_relative_to_crown_ms': round((tau_hem - tau_crown) * 1000, 1),
                 'hem_centre_minus_crown_amp_rig': round(amp_hem, 3), 'fit_rms_rig': round(res_hem, 3),
                 'crown_phase_ms': round(tau_crown * 1000, 1), 'crown_amp_rig': round(amp_crown, 3),
                 'method': 'hem-centre y (lowest alpha>=32 row within +-2 rig of the root column) minus crown y, per idle-front cell '
                           '(squash/jerk cells excluded), least-squares sinusoid at the wave frequency; tau of A*sin(w(t-tau)) '
                           'is the lag behind the loop clock; the crown\'s own tau (the bob) is the reference and is ~0.'}
# eye drag: the pupils' centroid y from the isolation render
iso = sorted(glob.glob(ROOT + '/_iso/idle-front-pupils/*.png'))
if iso:
    py = []
    for f in iso:
        a = alpha(f); yy, xx = np.where(a >= 32); py.append((RY - yy.mean()) / SS)
    py = np.array(py)
    tau_face, amp_face, res_face = fit_phase(t_all[sel], py[sel], CYC / F['idle_loop_s'])
    R['eye_drag'] = {'config_ms': CV['eye_drag_ms'],
                     'measured_ms': round((tau_face - tau_crown) * 1000, 1),
                     'face_amp_rig': round(amp_face, 3), 'crown_amp_rig': round(amp_crown, 3), 'fit_rms_rig': round(res_face, 3),
                     'face_mean_lift_rig': round(float(py.mean() - py[0]), 3),
                     'expected_lift_rig': round(-BOB * math.sin(-2 * math.pi * CYC * CV['eye_drag_ms'] / 1000.0 / F['idle_loop_s']), 3),
                     'method': 'pupil centroid y from an isolation render of the front skin with only the two pupils (_iso-pupils.json), '
                               'per idle cell, vs the crown y of the full render; sinusoid fit at the bob frequency, tau difference.'}
else:
    R['eye_drag'] = {'config_ms': CV['eye_drag_ms'], 'measured_ms': None, 'note': 'no _iso/idle-front-pupils render'}

# ---------- 11. contrast ----------------------------------------------------
R['contrast'] = json.load(open(ROOT + '/_contrast.json'))

# ---------- verdict ----------------------------------------------------------
R['verdict'] = {
    'idle_1000ms': abs(R['idle_seconds'] - 1.0) < 1e-9,
    't0_mean_pose': all(abs(t0['idle'][k]) < 1e-3 for k in ('hover_ty', 'face_ty', 'wave_sum', 'lean_rot', 'lean_ty', 'brow_ty'))
                    and t0['idle']['body_scale'] == [1.0, 1.0] and t0['idle']['eye_tx'] == [0.0, 0.0] and R['t0_frame0_vs_setup']['crown_row_equal'],
    'hover_6_rig': abs(R['hover_mean']['hover_bone_setup_y_rig'] - 6.0) < 1e-9,
    'nothing_below_ground_8x': R['clearance_8x_worst'] >= 0.0,
    'nothing_below_ground_sheets': R['sheets_all_clear'],
    'silhouette_every_cell': R['silhouette_pass'],
    'iou_ge_0_98': R['iou_setup_vs_tile'] >= 0.98,
    'close_loop_0_bone_keys': R['close_loop_bone_keys_needed'] == 0,
    'blink_3_distinct': R['blink_pass'],
    'head_top_travel_is_bob': R['head_top']['max_abs_residual_rig'] <= 0.3,
    'wave_lag_within_10ms': abs(R['wave_lag']['measured_ms'] - CV['wave_lag_ms']) <= 10,
    'eye_drag_within_10ms': R['eye_drag']['measured_ms'] is not None and abs(R['eye_drag']['measured_ms'] - CV['eye_drag_ms']) <= 10,
    'contrast_ge_2': R['contrast']['pass'],
}
R['verdict']['ALL'] = all(R['verdict'].values())
json.dump(R, open(ROOT + '/_gates.json', 'w'), indent=1)

print('%s GATES' % FIGURE.upper())
print('  idle: %d cells @ %d fps = %.3f s (json duration %.3f)' % (idle['cells'], idle['sheet_fps'], R['idle_seconds'], R['idle_json_duration']))
print('  t=0 keys idle:', {k: v for k, v in t0['idle'].items() if k != 'wave_each'}, '| frame0 crown row == setup:', R['t0_frame0_vs_setup']['crown_row_equal'])
print('  hover bone %.3f rig | idle-front hem bottom (alpha>=32): t=0 %.3f rig, loop mean %.3f rig' % (
    R['hover_mean']['hover_bone_setup_y_rig'], R['hover_mean']['idle_front_t0_hem_bottom_rig_alpha32'], R['hover_mean']['idle_front_mean_over_loop_hem_bottom_rig_alpha32']))
print('  8x clearance (alpha>=1, rig) per sequence:')
for n, v in sorted(R['clearance_8x'].items()):
    print('    %-22s %2d cells  worst %+.3f rig (cell %2d)  a32 %+.3f  width %.2f rig' % (n, v['cells'], v['worst_alpha1_rig'], v['worst_cell'], v['worst_alpha32_rig'], v['max_width_rig']))
print('  sheets: rows below ground (alpha>=1) all 0:', R['sheets_all_clear'], '| move50:', R.get('sheets_move50_all_clear'))
print('  silhouette 32 px:', R['silhouette_32px'])
print('  IoU setup vs tile: %.5f' % R['iou_setup_vs_tile'])
print('  close_loop bone keys needed: %d  %s' % (R['close_loop_bone_keys_needed'], {k: v['attachment_timelines_without_end_key'] for k, v in cl.items()}))
print('  blink diff px:', R['blink_distinct'])
print('  head-top: crown = setup + bob(t) on every kept cell, max |residual| %.3f rig (bob p-p %.1f; kept-cell p-p %.3f vs pure bob on those cells %.3f; all cells incl. squash %.3f)' % (
    R['head_top']['max_abs_residual_rig'], 2 * BOB, R['head_top']['travel_pp_rig_excluding_squash_and_jerk'],
    R['head_top']['pure_bob_pp_on_kept_cells_rig'], R['head_top']['travel_pp_rig_all_cells_incl_squash']))
print('  squash cells %s dip per cell %s rig (expected %.1f)%s' % (
    R['head_top']['squash_cells'], R['head_top']['squash_dip_rig_per_squash_cell'], R['head_top']['squash_dip_expected_rig'],
    (' | jerk cells %s hop per cell %s' % (R['head_top']['jerk_cells'], R['head_top']['jerk_hop_rig_per_jerk_cell'])) if JERK else ''))
print('  crown per cell (rig):', R['head_top']['crown_rig_per_cell'])
print('  wave lag: config %d ms, measured %.1f ms (vs crown %.1f ms; hem-crown amp %.2f rig, rms %.2f)' % (
    CV['wave_lag_ms'], R['wave_lag']['measured_ms'], R['wave_lag']['measured_relative_to_crown_ms'], R['wave_lag']['hem_centre_minus_crown_amp_rig'], R['wave_lag']['fit_rms_rig']))
print('  eye drag:', {k: v for k, v in R['eye_drag'].items() if k != 'method'})
print('  contrast: ratio %.3f (darker plate %.3f) pass %s' % (R['contrast']['ratio'], R['contrast'].get('ratio_vs_darker', 0), R['contrast']['pass']))
print('  VERDICT:', R['verdict'])
