# CHECK 3b: the pose pairs each action NEEDS to read (adjacent keys / named extremes), scored with c3's metrics.
# An action FAILS "distinct at 45 px" in a view when any required pair has raw Hausdorff < 2.0 game px or largest flipped blob < 4 px.
# The centroid-aligned Hausdorff is reported beside it: < 2.0 means the pair differs by a whole-body shift, not a pose.
import json
from c3_silhouette import P, iou, hausdorff, hd_aligned  # reuses the same metric code (no maker code)
import numpy as np
from scipy import ndimage as ndi
REQ = {'thief': {'breakA': [('idle.I1', 'breakA.A1'), ('breakA.A1', 'breakA.A2a'), ('breakA.A2a', 'breakA.A2b'), ('breakA.A2b', 'breakA.A3')],
                 'breakB': [('idle.I1', 'breakB.B1'), ('breakB.B1', 'breakB.B2'), ('breakB.B2', 'breakB.B3')],
                 'move': [('move.W1', 'move.W3'), ('move.W1', 'move.W2'), ('move.W2', 'move.W3')],
                 'start': [('idle.I1', 'start.S1'), ('start.S1', 'start.S2')],
                 'stop': [('move.W1', 'stop.X1'), ('stop.X1', 'stop.X2'), ('stop.X2', 'stop.X3')],
                 'turn': [('move.W1', 'turn.Q1'), ('turn.Q1', 'turn.Q2'), ('move.W1', 'turn.Te-Q1'), ('move.W1', 'turn.Tf-Q1')],
                 'celebrate': [('idle.I1', 'celebrate.K1'), ('celebrate.K1', 'celebrate.spin'), ('celebrate.spin', 'celebrate.K2'), ('idle.I1', 'celebrate.K3')],
                 'idle(loop)': [('idle.I1', 'idle.I2')]},
       'cyan': {'idle(loop)': [('idle.C2', 'idle.C4'), ('idle.C1', 'idle.C3')], 'scan': [('idle.C1', 'scan.SC2a'), ('scan.SC2a', 'scan.SC2b')],
                'perk': [('idle.C1', 'perk.P1'), ('perk.P1', 'perk.P2'), ('perk.P2', 'perk.P3')], 'float': [('float.F1', 'float.F3'), ('float.F1', 'float.F2')],
                'start': [('float.F0', 'start.T1'), ('start.T1', 'start.T2')], 'stop': [('stop.B1', 'stop.B2'), ('stop.B2', 'stop.B3')],
                'turn': [('float.F0', 'turn.N1'), ('turn.N1', 'turn.N2'), ('turn.N2', 'turn.N3')],
                'taunt': [('float.F0', 'taunt.U1'), ('taunt.U1', 'taunt.hop1'), ('taunt.hop1', 'taunt.land1'), ('taunt.land2', 'taunt.U2'), ('taunt.U2', 'taunt.U3')]}}
rows = []
for rig, acts in REQ.items():
    for act, pairs in acts.items():
        for v in 'FSB':
            for a, b in pairs:
                A, B = P(rig, a, v), P(rig, b, v)
                if A is None or B is None: continue
                (ha, ga, SS), (hb, gb, _) = A, B
                flip = ga ^ gb; lab, n = ndi.label(flip); blob = int(np.bincount(lab.ravel())[1:].max()) if n else 0
                hd = hausdorff(ha, hb) / SS; hda = hd_aligned(ha, hb) / SS
                rows.append(dict(rig=rig, action=act, view=v, pair=f"{a.split('.')[1]}-{b.split('.')[1]}", iou_game=round(iou(ga, gb), 3), hd=round(hd, 2),
                                 hd_aligned=round(hda, 2), blob=blob, distinct=bool(hd >= 2.0 and blob >= 4), shape=bool(hda >= 2.0)))
json.dump(rows, open('../data/c3b_required.json', 'w'), indent=0)
for r in rows:
    flag = 'OK ' if r['distinct'] else 'NOT'
    print(f"{r['rig']:5s} {r['action']:10s} {r['view']} {r['pair']:12s} IoU {r['iou_game']:.3f} HD {r['hd']:5.2f} HDalign {r['hd_aligned']:5.2f} blob {r['blob']:3d} {flag} {'shape' if r['shape'] else 'shift-only'}")
