"""ROUGH MOVING PROOF v1 self-check (rigotty's own instrument; gateotty re-measures).

HARD DEFECTS per clip (every distinct pose shown in that clip, measured on the 12 px/game-px renders):
  tears      holes = pixels enclosed by the alpha>=128 silhouette that are not covered (binary_fill_holes - mask), game px^2
  ground     lowest alpha>=128 row below the ground line (the root), game px (> 0.5 = defect)
  cell clip  alpha >= 26 outside the bake cell: thief 56x58 (root 28,54); cyan contract 120x112 rig at the pinned size + 4 px
             top headroom (v2 §4.3), game px^2
  pupil/eye  cyan isolation masks (4 px/game px): pupil pixels outside the eye plate, eye pixels outside the dome, game px^2
  input      control.json (counterfactual runs) + a pixel confirmation: first changed frame == the input frame
SIZE PIN     rest (setup) height per view, tiles at 22.5 px/tile; |delta| > 0.03 tiles = FAIL (v2 §2 d)
DIAGNOSTICS (never gated): whole-body share by the audit method (rigid_audit.py moments fit, re-implemented as
             poseboards-verify/tools/c6_rigid.py), outline Hausdorff between the walk extremes (wf0 = W1 vs wf8 = W3).
usage: python measure.py <scratch>
"""
import json, sys, math
from pathlib import Path
import numpy as np
import cv2
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
BUILD = PROOF / 'build'
TMP = Path(sys.argv[1])
FR = TMP / 'frames'
SS = 12
TL = json.loads((BUILD / 'timeline.json').read_text())
CTL = json.loads((BUILD / 'control.json').read_text())
REST = json.loads((BUILD / 'rest-pids.json').read_text())
RS = {r: json.loads((TMP / f'render-{r}.json').read_text())['stats'] for r in ('thief', 'cyan')}
CELLR = {'thief': (14, 20, 70, 78), 'cyan': (15, 20, 75, 80)}      # game px in the render canvas (x0, y0, x1, y1)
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
    x0, y0, x1, y1 = (v * SS for v in CELLR[rig])
    out = a >= 26
    out[y0:y1, x0:x1] = False
    rec = {'holes_max_game_px2': float(max(sizes) if len(sizes) else 0.0), 'holes_total_game_px2': float(holes.sum() / SS ** 2),
           'clip_game_px2': float(out.sum() / SS ** 2), 'below_ground_game_px': RS[rig][pid]['lowest_below_ground_game_px'],
           'ground_lift_board_px': RS[rig][pid]['ground_lift_board_px'], 'cloak_rot_scale': RS[rig][pid].get('cloak_rot_scale', 1)}
    if rig == 'cyan' and RS[rig][pid]['skin'] != 'back':
        iso = np.asarray(Image.open(FR / rig / f'{pid}__iso.png').convert('RGB'))
        dome, eye, pup = iso[..., 0] >= 128, iso[..., 1] >= 128, iso[..., 2] >= 128
        rec['pupil_off_eye_game_px2'] = float((pup & ~eye).sum() / 16)
        rec['eye_off_dome_game_px2'] = float((eye & ~dome).sum() / 16)
    return rec


def clip_rows():
    rows = []
    for name, t in TL.items():
        for p, fr in t['panels'].items():
            if not fr or 'pid' not in fr[0]:
                continue
            rig = fr[0]['rig']
            pids = sorted({r['pid'] for r in fr})
            M = [pose_metrics(rig, q) for q in pids]
            row = {'clip': name, 'panel': p, 'rig': rig, 'frames': len(fr), 'distinct_poses': len(pids),
                   'tears_max_hole_game_px2': round(max(m['holes_max_game_px2'] for m in M), 3),
                   'tears_poses_over_0.5': sum(m['holes_max_game_px2'] > 0.5 for m in M),
                   'below_ground_max_game_px': round(max(m['below_ground_game_px'] for m in M), 3),
                   'cell_clip_max_game_px2': round(max(m['clip_game_px2'] for m in M), 3),
                   'ground_postpass_lifted_poses': sum(m['ground_lift_board_px'] > 0 for m in M),
                   'ground_postpass_cloak_reduced_poses': sum(m['cloak_rot_scale'] < 1 for m in M)}
            if rig == 'cyan':
                row['pupil_off_eye_max_game_px2'] = round(max(m.get('pupil_off_eye_game_px2', 0) for m in M), 3)
                row['eye_off_dome_max_game_px2'] = round(max(m.get('eye_off_dome_game_px2', 0) for m in M), 3)
            c = CTL.get(name, {}).get(p)
            if c is not None:
                row['input_rows'] = [confirm(rig, r) for r in c]
            rows.append(row)
    return rows


def confirm(rig, r):
    out = {'event': r['event'], 'input_frame': r['input_frame'], 'first_changed_frame': r['first_changed_frame']}
    if 'cf_pid' in r:
        (cp0, cp1), (ap0, ap1) = r['cf_pid'], r['act_pid']
        d_prev = (cp0 != ap0) or r['cf_pos'][0] != r['act_pos'][0]
        a1, c1 = alpha(rig, ap1).astype(np.int16), alpha(rig, cp1).astype(np.int16)
        pose_px = float((np.abs(a1 - c1) > 25).sum() / SS ** 2)
        move = math.hypot(r['act_pos'][1][0] - r['cf_pos'][1][0], r['act_pos'][1][1] - r['cf_pos'][1][1])
        out.update(changed_before_input=bool(d_prev), pixel_pose_change_game_px2_on_input_frame=round(pose_px, 2),
                   root_offset_plate_px_on_input_frame=round(move, 2),
                   pixel_confirmed=bool(pose_px > 0 or move > 1e-3) and not d_prev)
    return out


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
    c1 = np.argwhere(m1 & ~ndimage.binary_erosion(m1)); c2 = np.argwhere(m2 & ~ndimage.binary_erosion(m2))
    d1 = ndimage.distance_transform_edt(~(m2 & ~ndimage.binary_erosion(m2)))
    d2 = ndimage.distance_transform_edt(~(m1 & ~ndimage.binary_erosion(m1)))
    return round(max(d1[tuple(c1.T)].max(), d2[tuple(c2.T)].max()) / scale, 2)


def centred(m):
    ys, xs = np.nonzero(m); cy, cx = int(round(ys.mean())), int(round(xs.mean()))
    return np.roll(np.roll(m, m.shape[0] // 2 - cy, 0), m.shape[1] // 2 - cx, 1)


def walk_sets():
    out = {}
    fr = TL['thief-main']['panels']['A'] + TL['thief-main']['panels']['B'] + TL['I-4']['panels']['a'] + TL['I-8']['panels']['a']
    for view, tag in (('S', 'walk L wf'), ('F', 'walk D wf')):
        d = {}
        for r in fr:
            st = r['state']
            if st.startswith(tag) and '+' not in st:
                d.setdefault(int(st[len(tag):].split()[0]), r['pid'])
        out[('thief', view)] = d
    cf = TL['cyan-main']['panels']['A']
    for view in ('S', 'F'):
        d = {}
        for r in cf:
            if r['state'].startswith('float ff') and r['view'] == view:
                d.setdefault(int(r['state'][8:]), r['pid'])
        out[('cyan', view)] = d
    return out


def diagnostics():
    D = {}
    for (rig, view), d in walk_sets().items():
        ks = sorted(d)
        rec = {'frames_available': ks}
        for lab, f in (('game size (1x)', SS), ('4x', 3)):
            masks = [game_mask(rig, d[k], f) for k in ks]
            rec[f'share {lab}'] = share(masks)
        if rig == 'thief' and 0 in d and 8 in d:
            m0, m8 = game_mask(rig, d[0], 3), game_mask(rig, d[8], 3)
            rec['outline_HD_W1_vs_W3_game_px'] = hausdorff(m0, m8, 4)
            rec['outline_HD_W1_vs_W3_centroid_aligned_game_px'] = hausdorff(centred(m0), centred(m8), 4)
            if 4 in d:
                rec['outline_HD_W1_vs_W2_game_px'] = hausdorff(m0, game_mask(rig, d[4], 3), 4)
        if rig == 'cyan' and 4 in d and 8 in d:
            rec['outline_HD_F1_vs_F3_game_px'] = hausdorff(game_mask(rig, d[4], 3), game_mask(rig, d[8], 3), 4)
        D[f'{rig} {"walk" if rig == "thief" else "float"} {view}'] = rec
    return D


def size_pin():
    out = {}
    for rig, views in REST.items():
        for v, pid in views.items():
            h = RS[rig][pid]['height_game_px']
            out[f'{rig} {v}'] = {'rest_height_game_px': h, 'tiles': round(h / 22.5, 4), 'delta_tiles_vs_2.00': round(h / 22.5 - 2.0, 4),
                                 'pass_0.03': abs(h / 22.5 - 2.0) <= 0.03}
    return out


if __name__ == '__main__':
    res = {'clips': clip_rows(), 'size_pin': size_pin(), 'diagnostics': diagnostics()}
    (BUILD / 'selfcheck.json').write_text(json.dumps(res, indent=1))
    for r in res['clips']:
        print(r['clip'], r['panel'], {k: v for k, v in r.items() if k not in ('clip', 'panel', 'input_rows')})
        for i in r.get('input_rows', []):
            print('    ', i)
    print(json.dumps(res['size_pin'], indent=0))
    print(json.dumps(res['diagnostics'], indent=0))
