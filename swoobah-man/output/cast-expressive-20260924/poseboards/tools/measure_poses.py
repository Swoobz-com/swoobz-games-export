"""Self-check of the key poses AT THE KEYED VALUES, on the renders (rigotty's own instrument; gateotty re-measures).

Layers / denominators (every number is labelled with them in selfcheck.json):
- geometry is read on the 4x clean composite (box 4 of the 16x render, alpha >= 0.5), reported in GAME px
  (thief figure 45 px tall; cyan cell 60x56 = board px). Thief values are also given in SPEC board px (x 55/45).
- tears: holes = transparent px enclosed by the silhouette; notch = px a radius-3 (4x) closing adds, minus the same
  count on that view's rest render; seam = px >= 1 game px inside the silhouette with alpha < 0.9;
  exposure (thief) = hidden-at-rest texels that the pose uncovers, read on the marker-texture render at 16x, by part
  class; eye-cross (cyan) = eye/pupil/lid/mouth px (alpha >= .5) outside the body+hem dome (alpha < .5).
- must-read = the spec Part A check rows, each mapped to one landmark/gaze metric against the row's reference pose.
usage: python measure_poses.py <renderDir>
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
RD = Path(sys.argv[1])
F4 = 4
MARK = {'body': (255, 0, 255), 'stub': (0, 255, 255), 'cloak': (255, 255, 0), 'hood': (0, 0, 255)}
GEOM = {'thief': dict(rootx=28, rooty=54, b2g=45 / 55), 'cyan': dict(rootx=30, rooty=58, b2g=1.0)}


def load(p):
    return np.array(Image.open(p).convert('RGBA')).astype(np.float64) / 255.0


def box(a, f):
    h, w = a.shape[0] // f, a.shape[1] // f
    p = a[:h * f, :w * f, :3] * a[:h * f, :w * f, 3:4]
    P = p.reshape(h, f, w, f, 3).mean((1, 3))
    A = a[:h * f, :w * f, 3].reshape(h, f, w, f).mean((1, 3))
    return np.dstack([np.where(A[..., None] > 1e-6, P / np.maximum(A[..., None], 1e-6), 0), A])


DISK3 = np.hypot(*np.mgrid[-3:4, -3:4]) <= 3.0


def feats(rig, key):
    g = GEOM[rig]
    a = box(load(RD / rig / f'{key}__full.png'), F4)
    A = a[..., 3]
    M = A >= 0.5
    ys, xs = np.nonzero(M)
    y0 = ys.min()
    top_rows = M[y0:y0 + 4]
    tx = np.nonzero(top_rows)[1].mean()
    to_g = lambda px, py: ((px - g['rootx'] * F4) / F4, (g['rooty'] * F4 - py) / F4)   # 4x px -> game px, y up
    f = {'top': to_g(tx, y0)}
    # side hood TIP = the top-back corner (thief side faces screen-left, so back = +x): argmax(y_up + x)
    score = (-ys) + xs
    j = np.argmax(score)
    f['tip'] = to_g(xs[j], ys[j])
    # hem band: lowest 10 board px
    band_h = int(round(10 * g['b2g'] * F4))
    yb = ys.max()
    band = M[yb - band_h:yb + 1]
    cols = np.nonzero(band.any(0))[0]
    xl, xr = cols.min(), cols.max()
    yl = (yb - band_h) + np.nonzero(band[:, xl])[0].mean()
    yr = (yb - band_h) + np.nonzero(band[:, xr])[0].mean()
    f['hemL'], f['hemR'] = to_g(xl, yl), to_g(xr, yr)
    lo = int(round(0.5 * g['b2g'] * F4)); hi = int(round(3 * g['b2g'] * F4))
    f['hemw'] = (xr - xl + 1) / F4          # hem span: x extent of the lowest 10 board px (stride / hem width)
    f['width'] = max(M[y].sum() for y in range(M.shape[0])) / F4
    bb = M[yb - 3:yb + 1]
    bys, bxs = np.nonzero(bb)
    f['bot'] = to_g(bxs.mean(), yb)
    f['botw'] = max(M[y].sum() for y in range(yb - 4 * F4, yb + 1)) / F4   # widest row in the lowest 4 game px
    # tears
    filled = ndimage.binary_fill_holes(M)
    holes = filled & ~M
    f['holes'] = int(holes.sum())
    f['holes_cc'] = int(ndimage.label(holes)[1])
    clo = ndimage.binary_closing(np.pad(M, 6), structure=DISK3)[6:-6, 6:-6]
    f['notch_raw'] = int((clo & ~filled).sum())
    inside = ndimage.distance_transform_edt(M) >= F4
    f['seam'] = int((inside & (A < 0.9)).sum())
    return f, M


def iso_centroid(rig, key, var):
    p = RD / rig / f'{key}__{var}.png'
    if not p.exists():
        return None
    g = GEOM[rig]
    a = box(load(p), F4)[..., 3]
    if a.sum() < 1:
        return dict(c=None, h=0.0, area=0.0)
    ys, xs = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    cx, cy = (a * xs).sum() / a.sum(), (a * ys).sum() / a.sum()
    rows = np.nonzero((a >= 0.5).any(1))[0]
    h = (rows.max() - rows.min() + 1) / F4 if len(rows) else 0.0
    return dict(c=((cx - g['rootx'] * F4) / F4, (g['rooty'] * F4 - cy) / F4), h=h, area=float((a >= 0.5).sum()) / F4 ** 2)


def stub_tips(key, view, bones):
    p = RD / 'thief' / f'{key}__stubs.png'
    a = box(load(p), F4)[..., 3] >= 0.5
    g = GEOM['thief']
    unit4 = F4 * 45 / 55
    ys, xs = np.nonzero(a)
    out = {}
    piv = {}
    for s in ('stub-R', 'stub-L'):
        b = bones.get(f'{view}_{s}')
        if b is None or (view == 'S' and s == 'stub-R'):
            continue
        piv[s] = (g['rootx'] * F4 + b[0] * unit4, g['rooty'] * F4 - b[1] * unit4)
    if not piv or not len(xs):
        return out
    names = list(piv)
    d = np.stack([np.hypot(xs - piv[n][0], ys - piv[n][1]) for n in names])
    own = d.argmin(0)
    for i, n in enumerate(names):
        sel = own == i
        if not sel.any():
            continue
        j = np.argmax(np.where(sel, d[i], -1))
        out[n] = ((xs[j] - g['rootx'] * F4) / F4, (g['rooty'] * F4 - ys[j]) / F4)
    return out


def exposure(key):
    p = RD / 'thief' / f'{key}__marked.png'
    a = np.array(Image.open(p).convert('RGBA')).astype(int)
    ok = a[..., 3] >= 128
    out = {}
    for k, c in MARK.items():
        d = np.abs(a[..., :3] - np.array(c)).sum(2)
        out[k] = round(float((ok & (d < 90)).sum()) / 256.0, 2)     # 16x px -> game px^2
    return out


def eye_white(key):
    """cyan: visible eye-white area (game px^2: eye iso px with L > 200 and low chroma that the composite still shows) and
    pupil px outside the eye-white shape."""
    pe, pp, pf = RD / 'cyan' / f'{key}__eyes.png', RD / 'cyan' / f'{key}__pupils.png', RD / 'cyan' / f'{key}__full.png'
    if not pe.exists():
        return None
    e = box(load(pe), F4); pu = box(load(pp), F4)[..., 3] >= 0.5; fu = box(load(pf), F4)
    em = e[..., 3] >= 0.5
    L = fu[..., :3].mean(2) * 255
    ch = fu[..., :3].max(2) - fu[..., :3].min(2)
    white = em & (L > 200) & (ch < 0.12)
    return dict(white=round(float(white.sum()) / F4 ** 2, 2), pupil_out=round(float((pu & ~em).sum()) / F4 ** 2, 2),
                eye_rows=round(float(np.nonzero(em.any(1))[0].size) / F4, 2))


def eye_cross(key):
    pf, pd = RD / 'cyan' / f'{key}__face.png', RD / 'cyan' / f'{key}__dome.png'
    if not pf.exists():
        return None
    fa = box(load(pf), F4)[..., 3] >= 0.5
    da = box(load(pd), F4)[..., 3] >= 0.5
    return int((fa & ~da).sum())


def dist(a, b):
    return float(np.hypot(a[0] - b[0], a[1] - b[1]))


def metric(name, F, R):
    if name == 'tip_d': return dist(F['tip'], R['tip'])
    if name == 'pupE_d':   # pupil-in-eye only (counterfactual with just the pupil bones at setup)
        if not (F.get('pup') and R.get('pup')):
            return None
        gF = (F['pup']['c'][0] - F['pupE0']['c'][0], F['pup']['c'][1] - F['pupE0']['c'][1])
        gR = (R['pup']['c'][0] - R['pupE0']['c'][0], R['pup']['c'][1] - R['pupE0']['c'][1])
        return dist(gF, gR)
    if name == 'top_dx': return abs(F['top'][0] - R['top'][0])
    if name == 'top_dy': return abs(F['top'][1] - R['top'][1])
    if name == 'top_d': return dist(F['top'], R['top'])
    if name == 'hem_d': return max(dist(F['hemL'], R['hemL']), dist(F['hemR'], R['hemR']))
    if name == 'hemw_d': return abs(F['hemw'] - R['hemw'])
    if name == 'width_d': return abs(F['width'] - R['width'])
    if name == 'bot_d': return dist(F['bot'], R['bot'])
    if name == 'botw_d': return abs(F['botw'] - R['botw'])
    if name == 'tilt_d': return abs((F['top'][0] - F['bot'][0]) - (R['top'][0] - R['bot'][0]))
    if name in ('stub_d', 'stubR_d', 'stubL_d'):
        ks = {'stub_d': ('stub-R', 'stub-L'), 'stubR_d': ('stub-R',), 'stubL_d': ('stub-L',)}[name]
        vals = [dist(F['stubs'][k], R['stubs'][k]) for k in ks if k in F['stubs'] and k in R['stubs']]
        return max(vals) if vals else None
    if name == 'vis_d':   # gaze = visor offset the GAZE keys make (pose - same pose with the visor bone at setup), vs the ref's
        if not (F['vis'] and F['vis']['c'] and R['vis'] and R['vis']['c']):
            return None
        gF = (F['vis']['c'][0] - F['vis0']['c'][0], F['vis']['c'][1] - F['vis0']['c'][1])
        gR = (R['vis']['c'][0] - R['vis0']['c'][0], R['vis']['c'][1] - R['vis0']['c'][1])
        return dist(gF, gR)
    if name == 'vis_h':
        return abs(F['vis']['h'] - R['vis']['h']) if F['vis'] and R['vis'] else None
    if name == 'pup_d':   # gaze = pupil-pair offset made by the face + pupil keys (counterfactual render), vs the ref's
        if not (F.get('pup') and R.get('pup')):
            return None
        gF = (F['pup']['c'][0] - F['pup0']['c'][0], F['pup']['c'][1] - F['pup0']['c'][1])
        gR = (R['pup']['c'][0] - R['pup0']['c'][0], R['pup']['c'][1] - R['pup0']['c'][1])
        return dist(gF, gR)
    raise KeyError(name)


def C(rig, pose, views, m, ref, spec, kind='must', note=''):
    return [dict(rig=rig, pose=pose, view=v, metric=m, ref=ref, spec=spec, kind=kind, note=note) for v in views]


def checklist():
    L = []
    T = lambda *a, **k: L.extend(C('thief', *a, **k))
    Y = lambda *a, **k: L.extend(C('cyan', *a, **k))
    # ---- thief (A2.* check tables)
    T('idle.I1', 'F', 'top_dx', 'setup', 3.2, note='hood top off the base axis'); T('idle.I1', 'F', 'stubR_d', 'setup', 2.5, note='stub-R akimbo')
    T('idle.I1', 'F', 'vis_d', 'setup', 2.5, note='held side-eye'); T('idle.I1', 'S', 'tip_d', 'setup', 3.7, note='hood tip behind setup')
    T('idle.I1', 'S', 'vis_h', 'setup', 3.2, note='glow stack h 0.75'); T('idle.I1', 'B', 'top_dx', 'setup', 3.2); T('idle.I1', 'B', 'stubR_d', 'setup', 2.5)
    T('idle.I2', 'FSB', 'top_d', 'idle.I1', 1.3, kind='info', note='breath loop, calm by design')
    T('breakA.A1', 'FSB', 'top_dx', 'idle.I1', 1.3, kind='antic', note='toward the centre, opposite the first peek')
    T('breakA.A2a', 'F', 'top_dx', 'setup', 4.7); T('breakA.A2a', 'F', 'top_dx', 'breakA.A1', 3.5); T('breakA.A2a', 'F', 'vis_d', 'setup', 3.0)
    T('breakA.A2a', 'S', 'tip_d', 'setup', 4.7); T('breakA.A2a', 'S', 'vis_h', 'setup', 5.2)
    T('breakA.A2a', 'B', 'top_dx', 'setup', 4.7); T('breakA.A2a', 'B', 'stub_d', 'setup', 3.1, note='counter-stub')
    T('breakA.A2b', 'F', 'top_dx', 'breakA.A2a', 9.4); T('breakA.A2b', 'F', 'vis_d', 'setup', 3.0)
    T('breakA.A2b', 'S', 'tip_d', 'breakA.A2a', 9.5); T('breakA.A2b', 'S', 'vis_h', 'setup', 5.2)
    T('breakA.A2b', 'B', 'top_dx', 'breakA.A2a', 9.4); T('breakA.A2b', 'B', 'stub_d', 'setup', 3.1)
    T('breakA.A3', 'F', 'top_dx', 'breakA.A2b', 7.9, note='recovery catch'); T('breakA.A3', 'F', 'vis_d', 'setup', 2.5)
    T('breakA.A3', 'S', 'tip_d', 'breakA.A2b', 8.0); T('breakA.A3', 'S', 'vis_h', 'setup', 3.2)
    T('breakA.A3', 'B', 'top_dx', 'breakA.A2b', 7.9); T('breakA.A3', 'B', 'stubR_d', 'setup', 2.5)
    T('breakB.B1', 'FB', 'stubL_d', 'idle.I1', 5.8, note='stub leaves its low slot, tip above the shoulder')
    T('breakB.B1', 'F', 'vis_d', 'setup', 2.7); T('breakB.B1', 'S', 'stubL_d', 'idle.I1', 9.0, note='stub reaches the brim'); T('breakB.B1', 'S', 'vis_h', 'setup', 3.2)
    T('breakB.B2', 'FSB', 'top_dy', 'setup', 3.5, note='hood pulled down')
    T('breakB.B2', 'F', 'vis_h', 'setup', 3.7, note='eyes half covered by the brim (clip)'); T('breakB.B2', 'S', 'vis_h', 'setup', 3.5, note='glow clipped by the brim')
    T('breakB.B3', 'FSB', 'top_dy', 'breakB.B2', 4.3, note='release spring'); T('breakB.B3', 'F', 'vis_d', 'setup', 2.5); T('breakB.B3', 'S', 'vis_h', 'setup', 3.2)
    T('move.W3', 'F', 'hem_d', 'move.W1', 4.2, note='hem tilt flip W1<->W3'); T('move.W1', 'F', 'vis_d', 'setup', 2.5, note='eyes down the lane')
    T('move.W1', 'S', 'hemw_d', 'move.W2', 5.6, note='stride opens'); T('move.W3', 'S', 'hemw_d', 'move.W4', 5.6, note='stride opens (2nd half)')
    T('move.W1', 'S', 'vis_h', 'setup', 2.6); T('move.W3', 'B', 'hem_d', 'move.W1', 4.2); T('move.W3', 'B', 'top_dx', 'move.W1', 2.6, note='hood counter-tilt')
    T('move.W2', 'FSB', 'top_dy', 'move.W1', 1.6, kind='info', note='the dip, under the S36 ceiling')
    T('start.S1', 'F', 'top_dy', 'move.W1', 3.4); T('start.S1', 'F', 'vis_d', 'setup', 2.5); T('start.S1', 'S', 'tip_d', 'idle.I1', 7.1)
    T('start.S1', 'S', 'vis_h', 'setup', 2.6); T('start.S1', 'B', 'top_dy', 'move.W1', 3.4)
    T('start.S2', 'FB', 'hemw_d', 'start.S1', 3.3, note='hem swings in -> past-out'); T('start.S2', 'S', 'tip_d', 'start.S1', 3.4)
    T('start.S3', 'FSB', 'top_d', 'move.W2', 0.0, kind='handoff', note='<= 1 px into the walk')
    T('stop.X1', 'F', 'top_dy', 'setup', 3.1); T('stop.X1', 'S', 'tip_d', 'move.W1', 5.7); T('stop.X1', 'B', 'top_dy', 'setup', 2.7)
    T('stop.X1', 'F', 'vis_d', 'setup', 2.5); T('stop.X1', 'S', 'vis_h', 'setup', 2.6)
    T('stop.X2', 'F', 'hemw_d', 'stop.X1', 4.2); T('stop.X2', 'F', 'vis_d', 'setup', 3.0); T('stop.X2', 'S', 'tip_d', 'stop.X1', 2.9)
    T('stop.X2', 'S', 'vis_h', 'setup', 5.2); T('stop.X2', 'B', 'hemw_d', 'stop.X1', 3.3)
    T('stop.X3', 'FB', 'top_dy', 'stop.X2', 3.3); T('stop.X3', 'FB', 'hem_d', 'stop.X2', 3.8); T('stop.X3', 'F', 'vis_d', 'setup', 2.5)
    T('stop.X3', 'S', 'tip_d', 'stop.X2', 4.9); T('stop.X3', 'S', 'vis_h', 'setup', 3.2)
    T('turn.Q0-L', 'F', 'vis_d', 'move.W1', 3.0, note='visor lead toward want'); T('turn.Q0-U', 'F', 'vis_d', 'move.W1', 1.0, kind='info')
    T('turn.Q0s-D', 'S', 'vis_h', 'move.W1', 6.5, note='eyes drop and narrow'); T('turn.Q0s-U', 'S', 'vis_d', 'move.W1', 1.8, kind='info')
    T('turn.Q0s-rev', 'S', 'vis_h', 'move.W1', 2.6, kind='info', note='face edge-on h 0.4')
    T('turn.Q1', 'FB', 'hem_d', 'move.W1', 3.2, note='hem corners toward o'); T('turn.Q1', 'S', 'hemw_d', 'move.W1', 4.8, note='billow')
    T('turn.Q2', 'FB', 'hem_d', 'turn.Q1', 4.7, note='through to the inside'); T('turn.Q2', 'S', 'hemw_d', 'turn.Q1', 3.4)
    T('turn.Te-Q1', 'S', 'hem_d', 'move.W1', 3.8, kind='info'); T('turn.Tf-Q1', 'FB', 'hem_d', 'move.W1', 3.2, kind='info')
    T('celebrate.K1', 'FB', 'top_dy', 'setup', 3.8, note='dip'); T('celebrate.K1', 'F', 'vis_h', 'setup', 4.1, note='slit')
    T('celebrate.K1', 'S', 'top_dy', 'setup', 2.75); T('celebrate.K1', 'S', 'vis_h', 'setup', 7.1)
    T('celebrate.spin', 'S', 'hem_d', 'setup', 4.7, note='hems lag the spin'); T('celebrate.spin', 'S', 'stub_d', 'setup', 4.7)
    T('celebrate.K2', 'B', 'hem_d', 'setup', 5.7, note='cape flick corner (5.7 out, 6.3 up)')
    T('celebrate.K3', 'F', 'top_dx', 'setup', 4.0, note='head cocked'); T('celebrate.K3', 'F', 'stubR_d', 'setup', 3.2); T('celebrate.K3', 'F', 'vis_d', 'setup', 3.0)
    # ---- cyan (A4.* check rows)
    Y('idle.C4', 'FSB', 'top_dx', 'idle.C2', 2.4, note='sway'); Y('idle.C2', 'FS', 'pup_d', 'setup', 2.2, note='eyes up at the camera')
    Y('scan.SC1', 'F', 'pup_d', 'idle.C1', 1.2, kind='antic', note='eyes drop to the horizon')
    Y('scan.SC2a', 'FB', 'tilt_d', 'setup', 3.0); Y('scan.SC2a', 'F', 'pup_d', 'setup', 2.5); Y('scan.SC2a', 'S', 'tilt_d', 'setup', 2.2, note='pitch (top vs hem)')
    Y('scan.SC2a', 'S', 'pupE_d', 'setup', 2.0, note='pupils -2.0 (in the eye)')
    Y('scan.SC2b', 'FB', 'tilt_d', 'scan.SC2a', 6.0, note='tilt flip'); Y('scan.SC2b', 'F', 'pup_d', 'scan.SC2a', 5.0)
    Y('scan.SC2b', 'S', 'tilt_d', 'scan.SC2a', 2.2, note='pitch flip (top vs hem)'); Y('scan.SC2b', 'S', 'pup_d', 'setup', 3.0)
    Y('scan.SC3', 'FB', 'tilt_d', 'scan.SC2b', 2.3); Y('scan.SC3', 'F', 'pup_d', 'setup', 2.2)
    Y('perk.P1', 'FSB', 'top_dy', 'setup', 1.65, kind='antic', note='crouch down')
    Y('perk.P2', 'FSB', 'top_dy', 'setup', 2.6); Y('perk.P2', 'F', 'top_dy', 'perk.P1', 3.95); Y('perk.P2', 'FS', 'pup_d', 'setup', 4.25)
    Y('perk.P3', 'FB', 'top_dy', 'perk.P2', 2.6); Y('perk.P3', 'F', 'pup_d', 'setup', 2.4)
    Y('float.F3', 'FSB', 'top_dy', 'float.F1', 4.75); Y('float.F2', 'FSB', 'width_d', 'float.F1', 4.3); Y('float.F0', 'FSB', 'top_dy', 'float.F1', 4.25)
    Y('float.F0', 'F', 'pupE_d', 'setup', 2.0, note='pupils lead down (in the eye)'); Y('float.F0', 'F', 'pup_d', 'setup', 2.0, kind='info', note='pupils + face vs setup'); Y('float.F0', 'S', 'pup_d', 'setup', 3.8, note='skin fwd 3.0 + face 0.8')
    Y('start.T1', 'FB', 'top_dy', 'setup', 3.6); Y('start.T1', 'S', 'width_d', 'setup', 3.5); Y('start.T1', 'F', 'pupE_d', 'setup', 2.0, note='pupils lead (in the eye)')
    Y('start.T2', 'F', 'bot_d', 'start.T1', 2.0, note='hem snap'); Y('start.T2', 'S', 'bot_d', 'start.T1', 2.5); Y('start.T2', 'B', 'bot_d', 'start.T1', 2.0)
    Y('stop.B1', 'FSB', 'top_dy', 'setup', 2.7); Y('stop.B1', 'F', 'pupE_d', 'setup', 2.0, note='pupils lead (in the eye)')
    Y('stop.B2', 'F', 'bot_d', 'setup', 2.0); Y('stop.B2', 'S', 'bot_d', 'setup', 2.5); Y('stop.B2', 'B', 'bot_d', 'setup', 2.0)
    Y('stop.B3', 'F', 'bot_d', 'stop.B2', 2.8); Y('stop.B3', 'S', 'bot_d', 'stop.B2', 3.5); Y('stop.B3', 'B', 'bot_d', 'stop.B2', 2.8)
    Y('stop.B3', 'F', 'pup_d', 'stop.B2', 2.4)
    Y('turn.N1', 'FB', 'bot_d', 'setup', 2.0, note='hem trails the old travel'); Y('turn.N1', 'S', 'botw_d', 'setup', 2.6, note='hem flare')
    Y('turn.N1', 'F', 'pupE_d', 'setup', 2.0, note='pupils on the new heading (in the eye)'); Y('turn.N2', 'FSB', 'top_dy', 'setup', 3.6); Y('turn.N3', 'FSB', 'top_dy', 'turn.N2', 5.4)
    Y('taunt.U1', 'FSB', 'top_dy', 'setup', 3.6); Y('taunt.U1', 'F', 'pup_d', 'setup', 2.5, note='locked on the thief')
    Y('taunt.hop1', 'FSB', 'top_dy', 'setup', 6.6, note='hop')
    Y('taunt.U2', 'F', 'top_dy', 'taunt.land2', 2.5); Y('taunt.U2', 'FS', 'pup_d', 'setup', 4.0)
    Y('taunt.U3', 'F', 'top_dy', 'taunt.U2', 2.75); Y('taunt.U3', 'F', 'pup_d', 'taunt.U2', 2.0)
    return L


def main():
    out = {'thief': {}, 'cyan': {}}
    masks_rest = {}
    for rig in ('thief', 'cyan'):
        man = json.loads((ROOT / rig / 'poses.json').read_text())
        log = json.loads((RD / f'render-log-{rig}.json').read_text())
        for m in man:
            for v in m['views']:
                key = f"{m['anim']}__{v}"
                if not (RD / rig / f'{key}__full.png').exists():
                    continue
                f, M = feats(rig, key)
                if rig == 'thief':
                    f['vis'] = iso_centroid(rig, key, 'visor') if v != 'B' else None
                    f['vis0'] = iso_centroid(rig, key, 'visor0') if v != 'B' else None
                    f['stubs'] = stub_tips(key, v, log['bones'][key])
                    f['expo'] = exposure(key)
                else:
                    f['pup'] = iso_centroid(rig, key, 'pupils') if v != 'B' else None
                    f['pup0'] = iso_centroid(rig, key, 'pupils0') if v != 'B' else None
                    f['pupE0'] = iso_centroid(rig, key, 'pupilsE0') if v != 'B' else None
                    f['eyecross'] = eye_cross(key)
                    f['eyewhite'] = eye_white(key)
                    f['overflow'] = round(max(0.0, f['top'][1] - 52.0), 2)   # px above the 60x56 contract cell (root 30,52)
                out[rig][key] = f
                if m['anim'] == 'setup':
                    masks_rest[(rig, v)] = f
    # notch excess vs the view's rest, exposure excess vs rest
    for rig in out:
        for key, f in out[rig].items():
            v = key.split('__')[1]
            r = masks_rest[(rig, v)]
            f['notch'] = max(0, f['notch_raw'] - r['notch_raw'])
            if rig == 'thief':
                f['expo_d'] = {k: round(f['expo'][k] - r['expo'][k], 2) for k in f['expo']}
            else:
                f['eyecross_d'] = None if f['eyecross'] is None else f['eyecross'] - (r['eyecross'] or 0)
    rows = []
    for c in checklist():
        rig, v = c['rig'], c['view']
        F = out[rig].get(f"{c['pose']}__{v}")
        R = out[rig].get(f"{c['ref']}__{v}")
        if F is None or R is None:
            c.update(value_game=None, verdict='MISSING'); rows.append(c); continue
        val = metric(c['metric'], F, R)
        b = GEOM[rig]['b2g']
        c['value_game'] = None if val is None else round(val, 2)
        c['value_board'] = None if val is None else round(val / b, 2)
        if val is None:
            c['verdict'] = 'n/a'
        elif c['kind'] == 'must':
            c['verdict'] = 'PASS' if val >= 2.0 else 'FAIL'
            if rig == 'thief':
                c['target_2p5_board'] = bool(val / b >= 2.5)
        elif c['kind'] == 'handoff':
            c['verdict'] = 'PASS' if val <= 1.0 else 'FAIL'
        else:
            c['verdict'] = c['kind']
        rows.append(c)
    # anticipation direction: A1 vs I1 opposite to A2a vs I1 (thief), P1 vs setup opposite to P2 vs setup (cyan)
    for c in rows:
        if c['kind'] != 'antic' or c.get('value_game') is None:
            continue
        rig, v = c['rig'], c['view']
        if c['pose'] == 'breakA.A1':
            a = out[rig][f'breakA.A1__{v}']['top'][0] - out[rig][f'idle.I1__{v}']['top'][0]
            b = out[rig][f'breakA.A2a__{v}']['top'][0] - out[rig][f'idle.I1__{v}']['top'][0]
            c['direction_ok'] = bool(np.sign(a) == -np.sign(b))
        elif c['pose'] == 'perk.P1':
            a = out[rig][f'perk.P1__{v}']['top'][1] - out[rig][f'setup__{v}']['top'][1]
            c['direction_ok'] = bool(a < 0)
        elif c['pose'] == 'scan.SC1':
            a = out[rig][f'scan.SC1__{v}']['pup']['c'][1] - out[rig][f'idle.C1__{v}']['pup']['c'][1]
            c['direction_ok'] = bool(a < 0)
    json.dump(dict(features=out, checks=rows), open(ROOT / 'selfcheck.json', 'w'), indent=1, default=float)
    n = {k: sum(1 for r in rows if r['verdict'] == k) for k in ('PASS', 'FAIL', 'n/a', 'MISSING')}
    print(n)


if __name__ == '__main__':
    main()
