"""PROOF ROUND 2 self-check (rigotty's own instrument; gateotty re-measures). Extends proof-v1 measure.py.

HARD (v2 §0.1 + v3 §5), per R2 panel, over every distinct pose shown (12 px/game-px renders):
  tears / ground / cell clip / pupil-eye (cyan iso)  as proof-v1
  input      control.json counterfactual rows + pixel confirmation: first changed frame == the input frame
  LA-off     la-identity.json (root, walk index, turn frame, every non-head bone/slot identical on every frame) + PIXEL check:
             the body-only renders (head slots hidden) of the LA-on pose and its LA-off twin must be byte-identical
  mouths     M1-M5 on every R2 cyan timeline (script check on the timeline + the mouth-bone scale read back from cyan-proof.json)
DIAGNOSTICS (never gated): whole-body share, side-walk step outline delta (W1 vs W3), half-cycle silhouette energy ratio, lean
  (silhouette axis hem-bottom midpoint -> hood top), rear hem corner height, near stub tip / hood-tip tip peak-to-peak (bone world
  transforms of the rendered poses), part lags measured on the rendered bone locals vs the spec, stop settle, celebrate timing.
usage: python measure.py <scratch>
"""
import json, sys, math
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
import cv2

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
BUILD = PROOF / 'build'
TMP = Path(sys.argv[1])
FR = TMP / 'frames'
SS = 12
GPX = 45.0 / 55.0                                   # thief game px per rig unit
TL = json.loads((BUILD / 'timeline.json').read_text())
CTL = json.loads((BUILD / 'control.json').read_text())
REST = json.loads((BUILD / 'rest-pids.json').read_text())
IDENT = json.loads((BUILD / 'la-identity.json').read_text())
RS = {r: json.loads((TMP / f'render-{r}.json').read_text())['stats'] for r in ('thief', 'cyan', 'thief_v1', 'cyan_v1')}
CELLR = {'thief': (14, 20, 70, 78), 'cyan': (15, 20, 75, 80)}
CY_DOC = json.loads((PROOF / 'rigs' / 'cyan' / 'cyan-proof.json').read_text())
TH_DOC = json.loads((PROOF / 'rigs' / 'thief' / 'thief-proof.json').read_text())
_cache = {}


def alpha(rig, pid):
    k = (rig, pid)
    if k not in _cache:
        _cache[k] = np.asarray(Image.open(FR / rig / f'{pid}.png').convert('RGBA'))[..., 3]
    return _cache[k]


def pose_metrics(rig, pid):
    a = alpha(rig, pid)
    m = a >= 128
    holes = ndimage.binary_fill_holes(m) & ~m
    lab, n = ndimage.label(holes)
    sizes = ndimage.sum(holes, lab, range(1, n + 1)) / SS ** 2 if n else []
    x0, y0, x1, y1 = (v * SS for v in CELLR[rig.split('_')[0]])
    out = a >= 26
    out[y0:y1, x0:x1] = False
    rec = {'holes_max_game_px2': float(max(sizes) if len(sizes) else 0.0), 'clip_game_px2': float(out.sum() / SS ** 2),
           'below_ground_game_px': RS[rig][pid]['lowest_below_ground_game_px'],
           'ground_lift_board_px': RS[rig][pid]['ground_lift_board_px'], 'cloak_rot_scale': RS[rig][pid].get('cloak_rot_scale', 1)}
    if rig == 'cyan' and RS[rig][pid]['skin'] != 'back':
        iso = np.asarray(Image.open(FR / rig / f'{pid}__iso.png').convert('RGB'))
        dome, eye, pup = iso[..., 0] >= 128, iso[..., 1] >= 128, iso[..., 2] >= 128
        rec['pupil_off_eye_game_px2'] = float((pup & ~eye).sum() / 16)
        rec['eye_off_dome_game_px2'] = float((eye & ~dome).sum() / 16)
    return rec


def confirm(rig, r):
    out = {'event': r['event'], 'input_frame': r['input_frame'], 'first_changed_frame': r['first_changed_frame']}
    if 'note' in r:
        out['note'] = r['note']
    if 'cf_pid' in r:
        (cp0, cp1), (ap0, ap1) = r['cf_pid'], r['act_pid']
        d_prev = (cp0 != ap0) or r['cf_pos'][0] != r['act_pos'][0]
        a1, c1 = alpha(rig, ap1).astype(np.int16), alpha(rig, cp1).astype(np.int16)
        pose_px = float((np.abs(a1 - c1) > 25).sum() / SS ** 2)
        rgb_px = 0.0
        if pose_px == 0:     # a head swap inside the silhouette changes colour, not alpha: count RGB px too
            A1 = np.asarray(Image.open(FR / rig / f'{ap1}.png').convert('RGBA')).astype(np.int16)
            C1 = np.asarray(Image.open(FR / rig / f'{cp1}.png').convert('RGBA')).astype(np.int16)
            rgb_px = float((np.abs(A1 - C1).max(axis=2) > 25).sum() / SS ** 2)
        move = math.hypot(r['act_pos'][1][0] - r['cf_pos'][1][0], r['act_pos'][1][1] - r['cf_pos'][1][1])
        out.update(changed_before_input=bool(d_prev), pixel_alpha_change_game_px2=round(pose_px, 2), pixel_rgb_change_game_px2=round(rgb_px, 2),
                   root_offset_plate_px=round(move, 2), pixel_confirmed=bool(pose_px > 0 or rgb_px > 0 or move > 1e-3) and not d_prev)
    return out


def clip_rows():
    rows = []
    for name, t in TL.items():
        for p, fr in t['panels'].items():
            if not fr or 'pid' not in fr[0] or fr[0]['rig'].endswith('_v1'):
                continue
            rig = fr[0]['rig']
            pids = sorted({r['pid'] for r in fr})
            M = [pose_metrics(rig, q) for q in pids]
            row = {'clip': name, 'panel': p, 'rig': rig, 'frames': len(fr), 'distinct_poses': len(pids),
                   'tears_max_hole_game_px2': round(max(m['holes_max_game_px2'] for m in M), 3),
                   'below_ground_max_game_px': round(max(m['below_ground_game_px'] for m in M), 3),
                   'cell_clip_max_game_px2': round(max(m['clip_game_px2'] for m in M), 3),
                   'ground_postpass_lifted_poses': sum(m['ground_lift_board_px'] > 0 for m in M),
                   'ground_postpass_cloak_reduced_poses': sum(m['cloak_rot_scale'] < 1 for m in M)}
            if rig == 'cyan':
                row['pupil_off_eye_max_game_px2'] = round(max(m.get('pupil_off_eye_game_px2', 0) for m in M), 3)
                row['eye_off_dome_max_game_px2'] = round(max(m.get('eye_off_dome_game_px2', 0) for m in M), 3)
                offenders = [(q, m['eye_off_dome_game_px2']) for q, m in zip(pids, M) if m.get('eye_off_dome_game_px2', 0) > 0]
                if offenders:
                    st = {r['pid']: r['state'] for r in fr}
                    row['eye_off_dome_poses'] = [(st[q], v) for q, v in offenders][:6]
            c = CTL.get(name, {}).get(p)
            if c is not None:
                row['input_rows'] = [confirm(rig, r) for r in c]
            rows.append(row)
    return rows


# --------------------------------------------------------------------------------------------- LA identity (pixel)
def la_pixels():
    out = {}
    for k, v in IDENT.items():
        worst = 0
        n = 0
        for kk, a, b in v['pairs']:
            A1 = np.asarray(Image.open(FR / 'thief_body' / f'{a}.png').convert('RGBA')).astype(np.int16)
            B1 = np.asarray(Image.open(FR / 'thief_body' / f'{b}.png').convert('RGBA')).astype(np.int16)
            worst = max(worst, int(np.abs(A1 - B1).max())); n += 1
        out[k] = {'la_frames': v['frames_with_look_ahead'], 'frames_with_a_different_pose': n,
                  'body_channels_identical_every_frame': v['identical'], 'frames_differing_outside_head': v['frames_differing_outside_the_head'],
                  'body_only_render_max_abs_diff_0_255': worst, 'PASS': v['identical'] and worst == 0}
    return out


# --------------------------------------------------------------------------------------------- mouths M1-M5
def mouth_scale(pid):
    b = CY_DOC['animations']['p_' + pid]['bones'].get('mouth', {})
    sc = b.get('scale', [{'x': 1, 'y': 1}])[0]
    return sc['x'], sc['y']


def mouth_check():
    res = {}
    for name, t in TL.items():
        fr = t['panels'].get('R2')
        if not fr or fr[0].get('rig') != 'cyan':
            continue
        runs = []
        for r in fr:
            m = r.get('mouth') or '(back: none)'
            if runs and runs[-1]['mouth'] == m:
                runs[-1]['n'] += 1; runs[-1]['k1'] = r['k']; runs[-1]['clips'].add(r['clip'])
            else:
                runs.append({'mouth': m, 'k0': r['k'], 'k1': r['k'], 'n': 1, 'clips': {r['clip']}, 'clip_at_start': r['clip']})
        fails = []
        for i, rn in enumerate(runs):
            rn['ms'] = round(rn['n'] * 1000 / 60, 1)
            last = i == len(runs) - 1
            if i > 0 and rn['clip_at_start'] not in ('perk', 'taunt') and not (runs[i - 1]['mouth'] == 'mouth-grin' and runs[i - 1]['clip_at_start'] == 'taunt'
                                                                                and rn['mouth'] == 'mouth-smile'):
                if not (runs[i - 1]['mouth'].startswith('(back') or rn['mouth'].startswith('(back')):
                    fails.append(f'M5: mouth change at k{rn["k0"]} outside perk/taunt ({rn["clip_at_start"]})')
            if rn['mouth'] in ('mouth-smile', 'mouth-grin') and rn['n'] < 16 and not last and i > 0:
                fails.append(f'M3: {rn["mouth"]} held {rn["ms"]} ms < 267 at k{rn["k0"]}')
            if rn['mouth'] == 'mouth-o':
                if not (6 <= rn['n'] <= 10):
                    fails.append(f'M4: o {rn["ms"]} ms at k{rn["k0"]}')
                nx = runs[i + 1] if not last else None
                if nx is None or nx['mouth'] not in ('mouth-smile', 'mouth-grin') or nx['n'] < 16:
                    fails.append(f'M4: o at k{rn["k0"]} not followed by a >= 267 ms smile/grin')
        os_ = [rn['k0'] for rn in runs if rn['mouth'] == 'mouth-o']
        for a_, b_ in zip(os_, os_[1:]):
            if b_ - a_ < 60:
                fails.append(f'M4: o -> x -> o within 1 s (k{a_}, k{b_})')
        # M2: scale 1,1 except ONE monotonic ramp inside a taunt grin hold
        sc = [(r['k'], mouth_scale(r['pid'])[1], r['clip']) for r in fr]
        bad = [(k, s, c) for k, s, c in sc if abs(s - 1.0) > 1e-6 and c != 'taunt']
        if bad:
            fails.append(f'M2: mouth scale != 1 outside the taunt at k{bad[0][0]} ({bad[0][1]})')
        tv = [s for k, s, c in sc if c == 'taunt']
        dirs = [np.sign(b - a) for a, b in zip(tv, tv[1:]) if abs(b - a) > 1e-9]
        sign_changes = sum(1 for a, b in zip(dirs, dirs[1:]) if a != b)
        if sign_changes > 1 or (sign_changes == 1 and not (dirs and dirs[0] > 0 and tv[-1] == 1.0)):
            fails.append(f'M2: taunt mouth scale oscillates ({sign_changes} direction changes)')
        res[name] = {'runs': [{k: (sorted(v) if isinstance(v, set) else v) for k, v in rn.items()} for rn in runs],
                     'taunt_mouth_scale_range': [round(min(tv), 3), round(max(tv), 3)] if tv else None,
                     'taunt_scale_direction_changes': sign_changes, 'fails': fails, 'PASS': not fails}
    return res


# --------------------------------------------------------------------------------------------- diagnostics
def moments(mask):
    m = cv2.moments(mask.astype(np.uint8), True)
    if m['m00'] < 20: return None
    cx, cy = m['m10'] / m['m00'], m['m01'] / m['m00']
    mu20, mu02, mu11 = m['mu20'] / m['m00'], m['mu02'] / m['m00'], m['mu11'] / m['m00']
    th = 0.5 * np.arctan2(2 * mu11, mu20 - mu02)
    ev = np.linalg.eigvalsh(np.array([[mu20, mu11], [mu11, mu02]]))
    return cx, cy, th, np.sqrt(np.maximum(ev, 1e-6)), m['m00']


def iou(a, b):
    u = np.logical_or(a, b).sum(); return np.logical_and(a, b).sum() / u if u else 1.0


def warp(m0, M0, Mi, shape):
    cx0, cy0, th0, s0, _ = M0; cxi, cyi, thi, si, _ = Mi
    dth = ((thi - th0) + np.pi / 2) % np.pi - np.pi / 2
    R0 = np.array([[np.cos(th0), -np.sin(th0)], [np.sin(th0), np.cos(th0)]])
    S = np.diag(si[::-1] / s0[::-1]); Rd = np.array([[np.cos(dth), -np.sin(dth)], [np.sin(dth), np.cos(dth)]])
    A = Rd @ R0 @ S @ R0.T; t = np.array([cxi, cyi]) - A @ np.array([cx0, cy0])
    return cv2.warpAffine(m0.astype(np.uint8) * 255, np.hstack([A, t[:, None]]).astype(np.float32), (shape[1], shape[0]), flags=cv2.INTER_NEAREST) > 127


def share(masks):
    Ms = [moments(m) for m in masks]
    raw = [1 - iou(masks[0], m) for m in masks]
    res = [1 - iou(warp(masks[0], Ms[0], M, m.shape), m) for m, M in zip(masks, Ms)]
    R = float(np.mean(raw))
    return {'raw_change': round(R, 4), 'whole_body_share': round(1 - float(np.mean(res)) / R, 3) if R > 0.005 else None}


def game_mask(rig, pid, f=SS):
    a = alpha(rig, pid).astype(np.float32)
    h, w = a.shape[0] // f * f, a.shape[1] // f * f
    return a[:h, :w].reshape(h // f, f, w // f, f).mean(axis=(1, 3)) >= 128


def hausdorff(m1, m2, scale):
    e1 = m1 & ~ndimage.binary_erosion(m1); e2 = m2 & ~ndimage.binary_erosion(m2)
    d1 = ndimage.distance_transform_edt(~e2); d2 = ndimage.distance_transform_edt(~e1)
    return round(max(d1[e1].max(), d2[e2].max()) / scale, 2)


def centred(m):
    ys, xs = np.nonzero(m); cy, cx = int(round(ys.mean())), int(round(xs.mean()))
    return np.roll(np.roll(m, m.shape[0] // 2 - cy, 0), m.shape[1] // 2 - cx, 1)


def walk_frames(rig_filter, tag):
    d = {}
    for name, t in TL.items():
        for p, fr in t['panels'].items():
            for r in fr:
                if r.get('rig') == rig_filter and r['state'].startswith(tag) and '+' not in r['state']:
                    d.setdefault(int(r['state'][len(tag):].split()[0]), r['pid'])
    return d


def axis_and_rear(rig, pid):
    """side L: silhouette axis = hem-bottom midpoint (midpoint of the 45-degree front/rear bottom corners; the lowest band alone is the
    front corner once the body leans) -> centroid of the top 25 % of the silhouette height (the hood mass; the topmost
    row alone is the tip / dome corner and swings the reading by +-6 deg), degrees, + = top toward travel (screen-left);
    rear hem corner = lowest opaque row in the rearmost 25 % of the silhouette width, height above the ground (game px)."""
    a = alpha(rig, pid) >= 128
    ys, xs = np.nonzero(a)
    y0, y1 = ys.min(), ys.max()
    iF, iR = int(np.argmax(ys - xs)), int(np.argmax(ys + xs))          # 45-degree bottom extremes = front / rear hem corners
    xb, yb = (xs[iF] + xs[iR]) / 2, (ys[iF] + ys[iR]) / 2
    top = a[y0:y0 + int(0.25 * (y1 - y0))]; ty, tx = np.nonzero(top); xh, yh = tx.mean(), y0 + ty.mean()
    ang = math.degrees(math.atan2(xb - xh, (yb - yh)))
    x0, x1 = xs.min(), xs.max()
    rear = a[:, int(x1 - 0.25 * (x1 - x0)):x1 + 1]
    ry = np.nonzero(rear.any(axis=1))[0].max()
    RY = 74 * SS
    return round(ang, 2), round((RY - (ry + 1)) / SS, 2)


def tip_local(doc, skin, slot, att):
    """bone-local point of the attachment's opaque pixel farthest from the bone origin."""
    sk = next(s for s in doc['skins'] if s['name'] == skin)
    a = sk['attachments'][slot][att]
    img = np.asarray(Image.open(PROOF / 'rigs' / 'thief' / 'images' / f"{a['path']}.png").convert('RGBA'))[..., 3]
    v, u = np.nonzero(img >= 128)
    sc = a.get('scaleX', 1.0)
    lx = a['x'] + (u + 0.5 - a['width'] / 2) * sc
    ly = a['y'] + (a['height'] / 2 - v - 0.5) * sc
    i = int(np.argmax(lx * lx + ly * ly))
    return float(lx[i]), float(ly[i])


def world_pt(bone, p):
    wx, wy, a, b, c, d = bone
    return wx + a * p[0] + b * p[1], wy + c * p[0] + d * p[1]


def local_rot(bones, name, parent):
    def ang(bb): return math.degrees(math.atan2(bb[4], bb[2]))
    return ang(bones[name]) - ang(bones[parent])


def diagnostics():
    D = {}
    sets = {'R2 side walk (L)': ('thief', walk_frames('thief', 'walk L wf')), 'v1 side walk (L)': ('thief_v1', walk_frames('thief_v1', 'walk L wf')),
            'R2 front walk (D)': ('thief', walk_frames('thief', 'walk D wf')), 'v1 front walk (D)': ('thief_v1', walk_frames('thief_v1', 'walk D wf'))}
    for lab, (rig, d) in sets.items():
        ks = sorted(d)
        rec = {'walk_frames_available': len(ks)}
        if len(ks) < 16:
            rec['note'] = 'not every walk frame occurs in the rendered timelines'
        for tag, f in (('game size (1x)', SS), ('4x', 3)):
            rec[f'share {tag}'] = share([game_mask(rig, d[k], f) for k in ks])
        if 0 in d and 8 in d:
            m0, m8 = game_mask(rig, d[0], 3), game_mask(rig, d[8], 3)
            rec['outline_HD_W1_vs_W3_game_px'] = hausdorff(m0, m8, 4)
            rec['outline_HD_W1_vs_W3_centroid_aligned_game_px'] = hausdorff(centred(m0), centred(m8), 4)
        if len(ks) == 16:
            for tag, f in (('1x', SS), ('4x', 3)):
                ms = [game_mask(rig, d[k], f) for k in range(16)] + [game_mask(rig, d[0], f)]
                x = [float((ms[i] ^ ms[i + 1]).sum()) / (SS // f) ** 2 for i in range(16)]
                h1, h2 = sum(x[:8]), sum(x[8:])
                rec[f'half_cycle_silhouette_energy_{tag}'] = {'W1->W3_game_px2': round(h1, 1), 'W3->W1_game_px2': round(h2, 1),
                                                             'ratio': round(h1 / h2, 3) if h2 else None, 'in_0.85_1.15': bool(h2 and 0.85 <= h1 / h2 <= 1.15)}
        if 'side' in lab and len(ks) == 16:
            ax = [axis_and_rear(rig, d[k]) for k in range(16)]
            rec['silhouette_axis_deg_mean'] = round(float(np.mean([a for a, _ in ax])), 2)
            rec['silhouette_axis_deg_range'] = [min(a for a, _ in ax), max(a for a, _ in ax)]
            rec['rear_hem_corner_above_ground_game_px_max'] = max(r for _, r in ax)
            rec['rear_hem_corner_per_wf'] = [r for _, r in ax]
            base = axis_and_rear('thief', REST['thief']['S']) if rig == 'thief' else None
            if base:
                rec['REST_setup_side_axis_deg_and_rear_corner_px'] = list(base)
                rec['attitude_vs_rest_deg'] = round(rec['silhouette_axis_deg_mean'] - base[0], 2)
                rec['rear_hem_corner_minus_rest_game_px_max'] = round(rec['rear_hem_corner_above_ground_game_px_max'] - base[1], 2)
            if rig == 'thief':
                st = RS['thief']
                tipS = tip_local(TH_DOC, 'side', 'S_stub-L', 'stub-L')
                tipH = tip_local(TH_DOC, 'side', 'S_hood-tip', 'hood-tip')
                P = [world_pt(st[d[k]]['bones']['S_stub-L'], tipS) for k in range(16)]
                Q = [world_pt(st[d[k]]['bones']['S_hood-tip'], tipH) for k in range(16)]
                rec['near_stub_tip_peak_to_peak_game_px'] = {'x': round((max(p[0] for p in P) - min(p[0] for p in P)) * GPX, 2),
                                                             'y': round((max(p[1] for p in P) - min(p[1] for p in P)) * GPX, 2)}
                rec['hood_tip_tip_peak_to_peak_game_px'] = {'x': round((max(p[0] for p in Q) - min(p[0] for p in Q)) * GPX, 2),
                                                            'y': round((max(p[1] for p in Q) - min(p[1] for p in Q)) * GPX, 2)}
                # part lags: rendered bone local rotation vs the spec curve without lag (circular cross-correlation, walk frames)
                import anim_r2 as R
                import anim as A
                lags = {}
                for part, parent in (('hood', 'S_body'), ('hood-tip', 'S_hood'), ('cloak-L', 'S_body'), ('cloak-R', 'S_body'),
                                     ('cloak-L-hem', 'S_cloak-L'), ('cloak-R-hem', 'S_cloak-R'), ('stub-L', 'S_body')):
                    meas = np.array([local_rot(st[d[k]]['bones'], f'S_{part}', parent) for k in range(16)])
                    ref = np.array([A.sample(R._SWK[part], k, None, loop=16)[f'S_{part}'][2] for k in range(16)])
                    meas = meas - meas.mean(); ref = ref - ref.mean()
                    if np.allclose(ref, 0):
                        continue
                    sc = [float(np.dot(meas, np.roll(ref, L))) for L in range(16)]
                    L = int(np.argmax(sc)); L = L if L <= 8 else L - 16
                    lags[part] = {'spec_walk_frames': R.SW_LAG[part], 'measured_walk_frames': L, 'measured_ms': round(L * 556 / 16, 1),
                                  'match': L == R.SW_LAG[part]}
                rec['part_lags_rendered_bones'] = lags
        D[lab] = rec
    return D


def event_diags():
    out = {}
    # stop settle: stop f9 == idle f0 (pose id), stop f8 vs idle f0 outline HD (1x px) on the R2 main + I-6/7/8
    for name in ('thief-main', 'I-6', 'I-7', 'I-8'):
        for p, fr in TL[name]['panels'].items():
            if not fr or fr[0].get('rig') != 'thief':
                continue
            ks = [r['k'] for r in fr if any(e[0] == 'release' for e in r['events'])]
            if not ks:
                continue
            k = ks[0]
            idle0 = next((r for r in fr[k:] if r['state'].startswith('idle f0')), None)
            f8 = [r for r in fr[k:] if r['state'].startswith('stop f8')]
            rec = {'release_k': k, 'idle_f0_k': idle0['k'] if idle0 else None, 'stop_ms': round((idle0['k'] - k) * 1000 / 60, 1) if idle0 else None}
            if idle0 and f8:
                rec['stop_f8_vs_idle_f0_outline_HD_game_px'] = hausdorff(game_mask('thief', f8[-1]['pid'], 3), game_mask('thief', idle0['pid'], 3), 4)
            out[f'stop {name} {p}'] = rec
    # celebrate: first frame, facing away, grin hold, f0 vs pre-event xor (1x)
    for name in ('thief-main', 'I-9', 'I-16'):
        for p, fr in TL[name]['panels'].items():
            if not fr or 'pid' not in fr[0] or fr[0].get('rig') not in ('thief', 'thief_v1'):
                continue
            rig = fr[0]['rig']
            ks = [r['k'] for r in fr if any(e[0] == 'cashout' for e in r['events'])]
            if not ks:
                continue
            k = ks[0]
            cel = [r for r in fr[k:] if r['state'].startswith('celebrate')]
            away = sum(1 for r in cel if '(back)' in r['state'])
            grin = sum(1 for r in cel if r['state'].startswith('celebrate') and (' f' in r['state']) and r['view'] == 'F'
                       and 8 <= int(r['state'].split(' f')[1].split(' ')[0]) <= 24) if rig == 'thief' else None
            xor = float((game_mask(rig, fr[k]['pid']) ^ game_mask(rig, fr[k - 1]['pid'])).sum())
            out[f'celebrate {name} {p}'] = {'event_k': k, 'event_frame_state': fr[k]['state'], 'facing_away_ms': round(away * 1000 / 60, 1),
                                            'grin_hold_f8_f24_ms': round(grin * 1000 / 60, 1) if grin is not None else None,
                                            'xor_event_frame_vs_previous_1x_game_px2': xor,
                                            'note': 'mask xor ignores the root move; the pre-event frame is the walk / idle pose'}
    return out


def size_pin():
    out = {}
    for rig, views in REST.items():
        for v, pid in views.items():
            h = RS[rig][pid]['height_game_px']
            out[f'{rig} {v}'] = {'rest_height_game_px': h, 'tiles': round(h / 22.5, 4), 'delta_tiles_vs_2.00': round(h / 22.5 - 2.0, 4),
                                 'pass_0.03': abs(h / 22.5 - 2.0) <= 0.03}
    return out


if __name__ == '__main__':
    res = {'clips': clip_rows(), 'la_identity': la_pixels(), 'mouths': mouth_check(), 'size_pin': size_pin(),
           'diagnostics': diagnostics(), 'events': event_diags()}
    (BUILD / 'selfcheck.json').write_text(json.dumps(res, indent=1))
    for r in res['clips']:
        print(r['clip'], r['panel'], {k: v for k, v in r.items() if k not in ('clip', 'panel', 'input_rows', 'rig')})
        for i in r.get('input_rows', []):
            print('    ', {k: v for k, v in i.items() if k in ('event', 'input_frame', 'first_changed_frame', 'pixel_confirmed', 'note')})
    print(json.dumps(res['la_identity'], indent=0))
    print(json.dumps({k: (v['PASS'], v['fails'], [(r['mouth'], r['ms'], r['clip_at_start']) for r in v['runs']]) for k, v in res['mouths'].items()}, indent=0))
    print(json.dumps(res['size_pin'], indent=0))
    print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk != 'rear_hem_corner_per_wf'} for k, v in res['diagnostics'].items()}, indent=0))
    print(json.dumps(res['events'], indent=0))
