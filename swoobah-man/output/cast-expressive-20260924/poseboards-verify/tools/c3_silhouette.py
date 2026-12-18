# CHECK 3: silhouette distinctness between the key poses of each action, per view.
# layer = full composite alpha>128; hi-res 12 px/game px and game size (premultiplied box /12); denominator = pose pair.
# Metrics: IoU at game size, flipped game px (alpha>128 differs), largest 4-connected flipped blob (game px),
# symmetric Hausdorff of the hi-res outlines (game px), IoU after the best integer-game-px translation (discounts pure shifts).
# DISTINCT at 45 px := Hausdorff >= 2.0 game px AND largest flipped blob >= 4 game px. Else NOT DISTINCT.
import json, itertools, numpy as np
from scipy import ndimage as ndi
from vlib import *
ACT = {'thief': {'idle': ['idle.I1', 'idle.Ip', 'idle.I2'], 'breakA': ['idle.I1', 'breakA.A1', 'breakA.A2a', 'breakA.A2b', 'breakA.A3'],
                 'breakB': ['idle.I1', 'breakB.B1', 'breakB.B2', 'breakB.B3'], 'move': ['move.W1', 'move.W2', 'move.W3', 'move.W4'],
                 'start': ['move.W1', 'start.S1', 'start.S2', 'start.S3'], 'stop': ['stop.X1', 'stop.X2', 'stop.X3', 'idle.I1'],
                 'turn': ['move.W1', 'turn.Q1', 'turn.Q2', 'turn.Te-Q1', 'turn.Te-Q2', 'turn.Tf-Q1', 'turn.Tf-Q2'],
                 'celebrate': ['celebrate.K1', 'celebrate.spin', 'celebrate.K2', 'celebrate.K3']},
       'cyan': {'idle': ['idle.C1', 'idle.C2', 'idle.C3', 'idle.C4'], 'scan': ['scan.SC1', 'scan.SC2a', 'scan.SC2b', 'scan.SC3'],
                'perk': ['perk.P1', 'perk.P2', 'perk.P3'], 'float': ['float.F0', 'float.F1', 'float.F2', 'float.F3'],
                'start': ['start.T1', 'start.T2', 'start.T3'], 'stop': ['stop.B1', 'stop.B2', 'stop.B3'], 'turn': ['turn.N1', 'turn.N2', 'turn.N3'],
                'taunt': ['taunt.U1', 'taunt.hop1', 'taunt.land1', 'taunt.hop2', 'taunt.land2', 'taunt.U2', 'taunt.U3']}}
def gmask(p):
    return p.game()[..., 3] > 128
def best_shift_iou(a, b, r=3):
    best = 0
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            best = max(best, iou(np.roll(np.roll(a, dy, 0), dx, 1), b))
    return best
def hd_aligned(a, b):
    # symmetric Hausdorff after moving a's outline onto b's area centroid (sub-pixel, nearest EDT lookup)
    ca, cb = contour(a), contour(b)
    ya, xa = np.nonzero(a); yb, xb = np.nonzero(b)
    d = (yb.mean() - ya.mean(), xb.mean() - xa.mean())
    Eb = ndi.distance_transform_edt(~cb); Ea = ndi.distance_transform_edt(~ca)
    py, px = np.nonzero(ca); qy, qx = np.nonzero(cb)
    def look(E, y, x):
        y = np.clip(np.round(y).astype(int), 0, E.shape[0] - 1); x = np.clip(np.round(x).astype(int), 0, E.shape[1] - 1); return E[y, x]
    return max(look(Eb, py + d[0], px + d[1]).max(), look(Ea, qy - d[0], qx - d[1]).max())
cache = {}
def P(rig, anim, v):
    k = (rig, anim, v)
    if k not in cache:
        try:
            p = Pose(rig, anim, v); cache[k] = (p.mask(), gmask(p), p.SS)
        except FileNotFoundError:
            cache[k] = None
    return cache[k]
out = []
for rig, acts in ACT.items():
    for act, poses in acts.items():
        for v in 'FSB':
            for a, b in itertools.combinations(poses, 2):
                A, B = P(rig, a, v), P(rig, b, v)
                if A is None or B is None: continue
                (ha, ga, SS), (hb, gb, _) = A, B
                flip = ga ^ gb
                lab, n = ndi.label(flip); blob = int(np.bincount(lab.ravel())[1:].max()) if n else 0
                hd = hausdorff(ha, hb) / SS
                row = dict(rig=rig, action=act, view=v, a=a.split('.')[1], b=b.split('.')[1], iou_game=round(iou(ga, gb), 4),
                           iou_hires=round(iou(ha, hb), 4), flipped_px=int(flip.sum()), max_blob_px=blob, hausdorff_game_px=round(hd, 2),
                           iou_game_best_shift=round(best_shift_iou(ga, gb), 4), area_game_px=int(ga.sum()))
                row['hausdorff_centroid_aligned_game_px'] = round(hd_aligned(ha, hb) / SS, 2)
                row['distinct'] = bool(hd >= 2.0 and blob >= 4)
                row['distinct_shape'] = bool(row['hausdorff_centroid_aligned_game_px'] >= 2.0)
                out.append(row)
json.dump(out, open('../data/c3_silhouette.json', 'w'), indent=0)
# summary: per action x view, how many pose pairs are NOT distinct, and the adjacent-key pairs
for rig, acts in ACT.items():
    for act in acts:
        for v in 'FSB':
            rows = [r for r in out if r['rig'] == rig and r['action'] == act and r['view'] == v]
            if not rows: continue
            nd = [f"{r['a']}-{r['b']}" for r in rows if not r['distinct']]
            nds = [f"{r['a']}-{r['b']}" for r in rows if not r['distinct_shape']]
            print(f"{rig:5s} {act:9s} {v} pairs {len(rows):2d} not-distinct {len(nd):2d} {nd} shape-not-distinct {len(nds)} {nds} | min IoU {min(r['iou_game'] for r in rows):.3f} max IoU {max(r['iou_game'] for r in rows):.3f} | HD range {min(r['hausdorff_game_px'] for r in rows):.2f}-{max(r['hausdorff_game_px'] for r in rows):.2f}")
for r in out:
    if (r['rig'], r['action']) in (('thief', 'move'), ('thief', 'idle'), ('cyan', 'idle'), ('cyan', 'float')):
        print(r['rig'], r['action'], r['view'], r['a'], r['b'], 'IoU', r['iou_game'], 'HD', r['hausdorff_game_px'], 'HDalign', r['hausdorff_centroid_aligned_game_px'], 'blob', r['max_blob_px'])
