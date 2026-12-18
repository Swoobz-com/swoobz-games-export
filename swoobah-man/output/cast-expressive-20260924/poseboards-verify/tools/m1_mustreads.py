# CHECK 1: every must-read row of the spec's check tables (my reading of Part A), re-measured on MY renders with m1_features.
# Reference rule (spec §0 "The 45 px check"): one-shots vs the previous key (first key vs the clip's entry pose); loops: posture vs setup,
# extreme vs extreme; where a row NAMES its reference ("vs setup", "Δ vs A1", "vs X1") that reference is used.
# kind: must = scored at >= 2.0 game px; antic = direction only; hand = <= 1 px hand-off; info/unchecked = reported, not scored.
import json, numpy as np
from m1_features import F
from vlib import Pose, hausdorff
_hd = {}
def HD(rig, a, r, v):
    k = (rig, a, r, v)
    if k not in _hd:
        pa, pr = Pose(rig, a, v), Pose(rig, r, v); _hd[k] = hausdorff(pa.mask(), pr.mask()) / pa.SS
    return _hd[k]
T, C = 'thief', 'cyan'
def top_dx(a, r): return abs(a['top_x'] - r['top_x'])
def top_dy(a, r): return abs(a['top_y'] - r['top_y'])
def tip_d(a, r): return float(np.hypot(a['tip_s'][0] - r['tip_s'][0], a['tip_s'][1] - r['tip_s'][1]))
def stub_d(nm): return lambda a, r: float(np.hypot(a['stubs'][nm]['tip'][0] - r['stubs'][nm]['tip'][0], a['stubs'][nm]['tip'][1] - r['stubs'][nm]['tip'][1]))
def stub_out(nm): return lambda a, r: a['stubs'][nm]['out_of_setup']
def vis_d(a, r):
    ga = a['visor'].get('gaze', [0, 0]); gr = r['visor'].get('gaze', [0, 0]); return float(np.hypot(ga[0] - gr[0], ga[1] - gr[1]))
def vis_h(a, r): return abs(a['visor']['h'] - r['visor']['h'])
def vis_clip(a, r): return a['visor']['top_clip']
def hemw_d(a, r): return abs(a['hemw'] - r['hemw'])
def tilt_flip(a, r): return abs((a['cornL'][1] - a['cornR'][1]) - (r['cornL'][1] - r['cornR'][1]))
def corner_d(a, r): return max(np.hypot(a[c][0] - r[c][0], a[c][1] - r[c][1]) for c in ('cornL', 'cornR'))
def corners_dx(a, r): return float(np.mean([a[c][0] - r[c][0] for c in ('cornL', 'cornR')]))   # signed, +x = screen-right
def cornR_d(a, r): return float(np.hypot(a['cornR'][0] - r['cornR'][0], a['cornR'][1] - r['cornR'][1]))
def cornL_d(a, r): return float(np.hypot(a['cornL'][0] - r['cornL'][0], a['cornL'][1] - r['cornL'][1]))
def width_d(a, r): return abs(a['width'] - r['width'])
def tilt_d(a, r): return abs(a['tilt'] - r['tilt'])
def hem_shift(a, r):
    ax, ay = np.array(a['prof_x']), np.array(a['prof_y']); rx, ry = np.array(r['prof_x']), np.array(r['prof_y'])
    lo, hi = np.percentile(rx, 15), np.percentile(rx, 85); sel = (rx >= lo) & (rx <= hi)
    best = (1e9, 0, 0)
    for sh in np.arange(-8, 8.001, 1 / 12):
        yi = np.interp(rx[sel] + sh, ax, ay, left=np.nan, right=np.nan)
        ok = ~np.isnan(yi)
        if ok.sum() < 0.8 * sel.sum(): continue
        dy = np.median(yi[ok] - ry[sel][ok]); err = np.mean(np.abs(yi[ok] - ry[sel][ok] - dy))
        if err < best[0]: best = (err, sh, dy)
    return best[1], best[2]
def bot_d(a, r):
    sx, sy = hem_shift(a, r); return float(np.hypot(sx, sy))
def botw_d(a, r): return abs(a['hemw'] - r['hemw'])
def pup_d(a, r):
    gr = r.get('gaze', [0, 0]); return float(np.hypot(a['gaze'][0] - gr[0], a['gaze'][1] - gr[1]))
def pupE_d(a, r): return float(np.hypot(a['pupil_in_eye'][0] - r['pupil_in_eye'][0], a['pupil_in_eye'][1] - r['pupil_in_eye'][1]))
def face_d(a, r): return float(np.hypot(a['face_move'][0] - r['face_move'][0], a['face_move'][1] - r['face_move'][1]))
def top_sx(a, r): return a['top_x'] - r['top_x']
def top_sy(a, r): return a['top_y'] - r['top_y']
def gaze_sy(a, r): return a['gaze'][1] - r.get('gaze', [0, 0])[1]
M = dict(top_dx=top_dx, top_dy=top_dy, tip_d=tip_d, vis_d=vis_d, vis_h=vis_h, vis_clip=vis_clip, hemw_d=hemw_d, tilt_flip=tilt_flip, corner_d=corner_d,
         corners_dx=corners_dx, cornR_d=cornR_d, cornL_d=cornL_d, width_d=width_d, tilt_d=tilt_d, bot_d=bot_d, botw_d=botw_d, pup_d=pup_d, pupE_d=pupE_d,
         face_d=face_d, top_sx=top_sx, top_sy=top_sy, gaze_sy=gaze_sy)
for nm in ('stub-R', 'stub-L'):
    M['stub_d:' + nm] = stub_d(nm); M['stub_out:' + nm] = stub_out(nm)
R = [  # rig, anim, view, metric, ref, spec (board px for the thief), kind
 (T,'idle.I1','F','top_dx','setup',3.2,'must'),(T,'idle.I1','F','stub_out:stub-R','setup',2.5,'must'),(T,'idle.I1','F','stub_d:stub-R','setup',2.5,'info'),(T,'idle.I1','F','vis_d','setup',2.5,'must'),
 (T,'idle.I1','S','tip_d','setup',3.7,'must'),(T,'idle.I1','S','vis_h','setup',3.2,'must'),
 (T,'idle.I1','B','top_dx','setup',3.2,'must'),(T,'idle.I1','B','stub_out:stub-R','setup',2.5,'must'),
 (T,'idle.I2','F','top_dy','idle.I1',1.9,'info'),
 (T,'breakA.A1','F','top_sx','idle.I1',-1.3,'antic'),(T,'breakA.A1','S','top_sx','idle.I1',-1.3,'antic'),(T,'breakA.A1','B','top_sx','idle.I1',1.3,'antic'),
 (T,'breakA.A2a','F','top_dx','setup',4.7,'must'),(T,'breakA.A2a','F','top_dx','breakA.A1',3.5,'must'),(T,'breakA.A2a','F','vis_d','setup',3.0,'must'),
 (T,'breakA.A2a','S','tip_d','setup',4.7,'must'),(T,'breakA.A2a','S','vis_h','setup',5.2,'must'),
 (T,'breakA.A2a','B','top_dx','setup',4.7,'must'),(T,'breakA.A2a','B','stub_d:stub-R','setup',3.1,'must'),
 (T,'breakA.A2b','F','top_dx','breakA.A2a',9.4,'must'),(T,'breakA.A2b','F','vis_d','setup',3.0,'must'),
 (T,'breakA.A2b','S','tip_d','breakA.A2a',9.5,'must'),(T,'breakA.A2b','S','vis_h','setup',5.2,'must'),
 (T,'breakA.A2b','B','top_dx','breakA.A2a',9.4,'must'),(T,'breakA.A2b','B','stub_d:stub-L','setup',3.1,'must'),
 (T,'breakA.A3','F','top_dx','breakA.A2b',7.9,'must'),(T,'breakA.A3','F','vis_d','setup',2.5,'must'),
 (T,'breakA.A3','S','tip_d','breakA.A2b',8.0,'must'),(T,'breakA.A3','S','vis_h','setup',3.2,'must'),
 (T,'breakA.A3','B','top_dx','breakA.A2b',7.9,'must'),(T,'breakA.A3','B','stub_out:stub-R','setup',2.5,'must'),
 (T,'breakB.B1','F','stub_d:stub-L','idle.I1',5.8,'must'),(T,'breakB.B1','F','vis_d','setup',2.7,'must'),
 (T,'breakB.B1','S','stub_d:stub-L','idle.I1',9.0,'must'),(T,'breakB.B1','S','vis_h','setup',3.2,'must'),
 (T,'breakB.B1','B','stub_d:stub-L','idle.I1',5.8,'must'),
 (T,'breakB.B2','F','top_dy','breakB.B1',3.5,'must'),(T,'breakB.B2','F','vis_clip','setup',3.7,'must'),
 (T,'breakB.B2','S','top_dy','breakB.B1',3.5,'must'),(T,'breakB.B2','S','vis_clip','setup',3.5,'must'),
 (T,'breakB.B2','B','top_dy','breakB.B1',3.5,'must'),
 (T,'breakB.B3','F','top_dy','breakB.B2',4.3,'must'),(T,'breakB.B3','F','vis_d','setup',2.5,'must'),
 (T,'breakB.B3','S','top_dy','breakB.B2',4.3,'must'),(T,'breakB.B3','S','vis_h','setup',3.2,'must'),
 (T,'breakB.B3','B','top_dy','breakB.B2',4.3,'must'),
 (T,'move.W3','F','tilt_flip','move.W1',4.2,'must'),(T,'move.W1','F','vis_d','setup',2.5,'must'),(T,'move.W1','F','corner_d','move.W2',2.2,'info'),
 (T,'move.W1','S','hemw_d','move.W2',5.6,'must'),(T,'move.W3','S','hemw_d','move.W4',5.6,'must'),(T,'move.W1','S','vis_h','setup',2.6,'must'),
 (T,'move.W3','B','tilt_flip','move.W1',4.2,'must'),(T,'move.W3','B','top_dx','move.W1',2.6,'must'),
 (T,'move.W2','F','top_dy','move.W1',1.6,'info'),
 (T,'start.S1','F','top_dy','move.W1',3.4,'must'),(T,'start.S1','F','vis_d','setup',2.5,'must'),
 (T,'start.S1','S','tip_d','idle.I1',7.1,'must'),(T,'start.S1','S','vis_h','setup',2.6,'must'),
 (T,'start.S1','B','top_dy','move.W1',3.4,'must'),
 (T,'start.S2','F','hemw_d','start.S1',3.3,'must'),(T,'start.S2','B','hemw_d','start.S1',3.3,'must'),(T,'start.S2','S','tip_d','start.S1',3.4,'must'),
 (T,'start.S3','F','top_dy','move.W2',0.0,'hand'),(T,'start.S3','S','top_dy','move.W2',0.0,'hand'),(T,'start.S3','B','top_dy','move.W2',0.0,'hand'),
 (T,'stop.X1','F','top_dy','move.W1',3.1,'must'),(T,'stop.X1','F','vis_d','setup',2.5,'must'),(T,'stop.X1','F','hemw_d','move.W1',1.8,'info'),
 (T,'stop.X1','S','tip_d','move.W1',5.7,'must'),(T,'stop.X1','S','vis_h','setup',2.6,'must'),
 (T,'stop.X1','B','top_dy','move.W1',2.7,'must'),
 (T,'stop.X2','F','hemw_d','stop.X1',4.2,'must'),(T,'stop.X2','F','vis_d','setup',3.0,'must'),
 (T,'stop.X2','S','tip_d','stop.X1',2.9,'must'),(T,'stop.X2','S','cornL_d','stop.X1',3.8,'must'),(T,'stop.X2','S','vis_h','setup',5.2,'must'),
 (T,'stop.X2','B','hemw_d','stop.X1',3.3,'must'),
 (T,'stop.X3','F','top_dy','stop.X2',3.3,'must'),(T,'stop.X3','F','corner_d','stop.X2',3.8,'must'),(T,'stop.X3','F','vis_d','setup',2.5,'must'),
 (T,'stop.X3','S','tip_d','stop.X2',4.9,'must'),(T,'stop.X3','S','vis_h','setup',3.2,'must'),
 (T,'stop.X3','B','top_dy','stop.X2',3.3,'must'),(T,'stop.X3','B','corner_d','stop.X2',3.8,'must'),
 (T,'turn.Q0-L','F','vis_d','move.W1',3.0,'must'),
 (T,'turn.Q0s-D','S','vis_h','setup',6.5,'must'),(T,'turn.Q0s-D','S','vis_h','move.W1',3.9,'info'),
 (T,'turn.Q0s-U','S','vis_d','move.W1',1.8,'must'),(T,'turn.Q0s-rev','S','vis_h','move.W1',5.2,'must'),
 (T,'turn.Q0-U','F','vis_d','move.W1',1.0,'info'),
 (T,'turn.Q1','F','corners_dx','move.W1',-3.2,'must'),(T,'turn.Q1','F','vis_d','setup',2.5,'must'),(T,'turn.Q1','B','corners_dx','move.W1',-3.2,'must'),
 (T,'turn.Q1','S','hemw_d','move.W1',4.8,'must'),(T,'turn.Te-Q1','S','corners_dx','move.W1',3.8,'must'),
 (T,'turn.Q2','F','corners_dx','turn.Q1',4.7,'must'),(T,'turn.Q2','B','corners_dx','turn.Q1',4.7,'must'),(T,'turn.Q2','S','hemw_d','turn.Q1',3.4,'must'),
 (T,'turn.Tf-Q1','F','corner_d','move.W1',3.2,'unchecked'),(T,'turn.Tf-Q1','B','corner_d','move.W1',3.2,'unchecked'),
 (T,'celebrate.K1','F','top_dy','setup',3.8,'must'),(T,'celebrate.K1','F','vis_h','setup',4.1,'must'),
 (T,'celebrate.K1','B','top_dy','setup',3.8,'must'),
 (T,'celebrate.K1','S','top_dy','setup',2.75,'must'),(T,'celebrate.K1','S','stub_d:stub-L','setup',2.0,'must'),(T,'celebrate.K1','S','vis_h','setup',7.1,'must'),
 (T,'celebrate.spin','S','corners_dx','setup',4.7,'must'),(T,'celebrate.spin','S','stub_d:stub-L','setup',4.7,'must'),(T,'celebrate.spin','S','vis_h','setup',7.1,'must'),
 (T,'celebrate.K2','B','cornR_d','setup',8.5,'must'),(T,'celebrate.K2','B','top_dy','setup',1.6,'info'),
 (T,'celebrate.K3','F','top_dx','setup',4.0,'must'),(T,'celebrate.K3','F','stub_out:stub-R','setup',3.2,'must'),(T,'celebrate.K3','F','stub_d:stub-R','setup',3.2,'info'),(T,'celebrate.K3','F','vis_d','setup',3.0,'must'),(T,'celebrate.K3','F','vis_h','setup',4.1,'must'),
 # ---- cyan (board px = game px)
 (C,'idle.C4','F','top_dx','idle.C2',2.4,'must'),(C,'idle.C4','S','top_dx','idle.C2',2.4,'must'),(C,'idle.C4','B','top_dx','idle.C2',2.4,'must'),
 (C,'idle.C2','F','pup_d','setup',2.2,'must'),(C,'idle.C2','S','pup_d','setup',2.2,'must'),
 (C,'scan.SC1','F','gaze_sy','idle.C1',-1.2,'antic'),
 (C,'scan.SC2a','F','hd','scan.SC1',3.0,'must'),(C,'scan.SC2a','F','tilt_d','scan.SC1',3.0,'info'),(C,'scan.SC2a','B','hd','scan.SC1',3.0,'must'),(C,'scan.SC2a','B','tilt_d','scan.SC1',3.0,'info'),(C,'scan.SC2a','F','pup_d','scan.SC1',2.5,'must'),
 (C,'scan.SC2a','S','hd','scan.SC1',2.2,'must'),(C,'scan.SC2a','S','tilt_d','scan.SC1',2.2,'info'),(C,'scan.SC2a','S','pupE_d','scan.SC1',2.0,'must'),
 (C,'scan.SC2b','F','hd','scan.SC2a',6.0,'must'),(C,'scan.SC2b','F','tilt_d','scan.SC2a',6.0,'info'),(C,'scan.SC2b','B','hd','scan.SC2a',6.0,'must'),(C,'scan.SC2b','B','tilt_d','scan.SC2a',6.0,'info'),(C,'scan.SC2b','F','pup_d','scan.SC2a',5.0,'must'),
 (C,'scan.SC2b','S','hd','scan.SC2a',4.4,'must'),(C,'scan.SC2b','S','tilt_d','scan.SC2a',4.4,'info'),(C,'scan.SC2b','S','pup_d','scan.SC2a',3.0,'must'),
 (C,'scan.SC3','F','hd','scan.SC2b',2.3,'must'),(C,'scan.SC3','F','tilt_d','scan.SC2b',2.3,'info'),(C,'scan.SC3','B','hd','scan.SC2b',2.3,'must'),(C,'scan.SC3','B','tilt_d','scan.SC2b',2.3,'info'),(C,'scan.SC3','F','pup_d','setup',2.2,'must'),
 (C,'perk.P1','F','top_sy','idle.C1',-1.65,'antic'),
 (C,'perk.P2','F','top_dy','perk.P1',3.95,'must'),(C,'perk.P2','S','top_dy','perk.P1',3.95,'must'),(C,'perk.P2','B','top_dy','perk.P1',3.95,'must'),
 (C,'perk.P2','F','top_dy','setup',2.6,'must'),(C,'perk.P2','F','pup_d','perk.P1',4.25,'must'),(C,'perk.P2','S','pup_d','perk.P1',4.25,'must'),
 (C,'perk.P3','F','top_dy','perk.P2',2.6,'must'),(C,'perk.P3','S','top_dy','perk.P2',2.6,'must'),(C,'perk.P3','B','top_dy','perk.P2',2.6,'must'),(C,'perk.P3','F','pup_d','setup',2.4,'must'),
 (C,'float.F3','F','top_dy','float.F1',4.75,'must'),(C,'float.F3','S','top_dy','float.F1',4.75,'must'),(C,'float.F3','B','top_dy','float.F1',4.75,'must'),
 (C,'float.F2','F','width_d','float.F1',4.3,'must'),(C,'float.F2','S','width_d','float.F1',4.3,'must'),(C,'float.F2','B','width_d','float.F1',4.3,'must'),
 (C,'float.F0','F','top_dy','float.F1',4.25,'must'),(C,'float.F0','S','top_dy','float.F1',4.25,'must'),(C,'float.F0','B','top_dy','float.F1',4.25,'must'),
 (C,'float.F0','F','pupE_d','setup',2.0,'must'),(C,'float.F0','S','pup_d','setup',3.8,'must'),
 (C,'start.T1','F','top_dy','idle.C1',3.6,'must'),(C,'start.T1','B','top_dy','idle.C1',3.6,'must'),(C,'start.T1','S','width_d','idle.C1',3.5,'must'),
 (C,'start.T1','S','hd','idle.C1',2.0,'must'),(C,'start.T1','S','tilt_d','idle.C1',2.0,'info'),(C,'start.T1','F','pupE_d','setup',2.0,'must'),(C,'start.T1','S','pup_d','setup',4.0,'must'),
 (C,'start.T2','F','bot_d','start.T1',2.0,'must'),(C,'start.T2','S','bot_d','start.T1',2.5,'must'),(C,'start.T2','B','bot_d','start.T1',2.0,'must'),
 (C,'stop.B1','F','top_dy','float.F0',2.7,'must'),(C,'stop.B1','S','top_dy','float.F0',2.7,'must'),(C,'stop.B1','B','top_dy','float.F0',2.7,'must'),(C,'stop.B1','F','pupE_d','setup',2.0,'must'),
 (C,'stop.B2','F','bot_d','stop.B1',2.0,'must'),(C,'stop.B2','S','bot_d','stop.B1',2.5,'must'),(C,'stop.B2','B','bot_d','stop.B1',2.0,'must'),(C,'stop.B2','F','face_d','idle.C1',2.0,'must'),
 (C,'stop.B3','F','bot_d','stop.B2',2.8,'must'),(C,'stop.B3','S','bot_d','stop.B2',3.5,'must'),(C,'stop.B3','B','bot_d','stop.B2',2.8,'must'),(C,'stop.B3','F','pup_d','stop.B2',2.4,'must'),
 (C,'turn.N1','F','bot_d','float.F0',2.0,'must'),(C,'turn.N1','B','bot_d','float.F0',2.0,'must'),(C,'turn.N1','S','botw_d','float.F0',2.6,'must'),(C,'turn.N1','F','pupE_d','setup',2.0,'must'),
 (C,'turn.N2','F','top_dy','turn.N1',3.6,'must'),(C,'turn.N2','S','top_dy','turn.N1',3.6,'must'),(C,'turn.N2','B','top_dy','turn.N1',3.6,'must'),
 (C,'turn.N3','F','top_dy','turn.N2',5.4,'must'),(C,'turn.N3','S','top_dy','turn.N2',5.4,'must'),(C,'turn.N3','B','top_dy','turn.N2',5.4,'must'),
 (C,'taunt.U1','F','top_dy','float.F0',3.6,'must'),(C,'taunt.U1','S','top_dy','float.F0',3.6,'must'),(C,'taunt.U1','B','top_dy','float.F0',3.6,'must'),(C,'taunt.U1','F','pupE_d','float.F0',2.5,'must'),
 (C,'taunt.hop1','B','top_dy','setup',6.6,'must'),(C,'taunt.U1','B','tilt_d','float.F0',1.4,'info'),
 (C,'taunt.U2','F','top_dy','taunt.land2',2.5,'must'),(C,'taunt.U2','S','top_dy','taunt.land2',2.5,'must'),(C,'taunt.U2','F','pup_d','setup',4.0,'must'),(C,'taunt.U2','S','pup_d','setup',4.0,'must'),
 (C,'taunt.U3','F','top_dy','taunt.U2',2.75,'must'),(C,'taunt.U3','S','top_dy','taunt.U2',2.75,'must'),(C,'taunt.U3','B','top_dy','taunt.U2',2.75,'must'),(C,'taunt.U3','F','pup_d','taunt.U2',2.0,'must'),
]
if __name__ == '__main__':
    out = []
    for rig, anim, v, met, ref, spec, kind in R:
        a = F(rig, anim, v); r = F(rig, ref, v)
        val = float(HD(rig, anim, ref, v)) if met == 'hd' else float(M[met](a, r))
        if kind == 'must': ok = abs(val) >= 1.995 and (np.sign(val) == np.sign(spec) if met in ('corners_dx',) else True)
        elif kind == 'antic': ok = bool(np.sign(val) == np.sign(spec) and abs(val) > 0.1)
        elif kind == 'hand': ok = abs(val) <= 1.0
        else: ok = None
        out.append(dict(rig=rig, pose=anim, view=v, metric=met, ref=ref, spec=spec, spec_game=round(spec * 45 / 55, 2) if rig == 'thief' else spec,
                        value=round(val, 2), kind=kind, pass_=None if ok is None else bool(ok)))
    json.dump(out, open('../data/m1_mustreads.json', 'w'), indent=0)
    n = sum(1 for o in out if o['kind'] == 'must'); fl = [o for o in out if o['kind'] == 'must' and not o['pass_']]
    print('must rows', n, 'fail', len(fl))
    for o in out:
        st = 'PASS' if o['pass_'] else ('FAIL' if o['pass_'] is False else '-')
        print(f"{o['rig']:5s} {o['pose']:16s} {o['view']} {o['metric']:15s} vs {o['ref']:12s} spec {o['spec']:5} ({o['spec_game']:5}) -> {o['value']:6} {o['kind']:9s} {st}")
