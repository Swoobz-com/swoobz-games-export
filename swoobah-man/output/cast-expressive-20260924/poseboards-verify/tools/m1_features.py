"""CHECK 1 features (gateotty). Every landmark on MY renders; hi-res 12 px/game px; results in GAME px, x right, y UP from the root.
Layer = full composite alpha>128 unless named; slot layers come from MY rasterizer's per-slot coverage (clipping applied).
Definitions (stated once, used everywhere):
  top_y     topmost silhouette row;  top_x = x-centroid of the silhouette in the 2 game px band under top_y
  tip_s     side hood tip = contour point maximising (x + y) (top-back corner; the thief's side faces screen-left)
  bot_y     lowest silhouette row; hemw = x-span of the lowest 3 game px; bot_x = x-centroid of that band
  lowL/lowR lowest y among the leftmost / rightmost 20 % of the silhouette's columns (hem tilt = lowL - lowR)
  hemw      x-span of the silhouette inside the lowest 6 game px (a corner dipping below the others does not shrink it)
  cornL/R   hem corners = the bottom-left / bottom-right 45-degree extremes (argmax -x-y / x-y); tilt = cornL.y - cornR.y
  width     widest row span
  tilt      x-centroid of the top 3 game px minus x-centroid of the lowest 6 game px (lean read of a round dome)
  hem move  (cyan) the lowest-row profile per column; x shift = best alignment of the central 70 % of the profile (+-8 game px),
            y shift = median profile height change over the aligned columns
  stub_tip  per stub slot: the slot pixel farthest from its bone's world origin; stub_out = how far that tip lies OUTSIDE the
            setup silhouette of the same view (EDT)
  visor     visor slot (as clipped): centroid, top, bottom, height, area; gaze = centroid minus the setup centroid carried by the
            HOOD bone (setup->pose affine), i.e. the visor's move inside the hood
  cyan      pupils (pupil-L|R slots) centroid; gaze = centroid minus the setup centroid carried by the BODY bone (removes hover, lean,
            squash); pupil_in_eye = pupil centroid minus eye-slot centroid; eye white = eye-slot px not covered by pupil or lid slots
"""
import json, numpy as np
from scipy import ndimage as ndi
from vlib import Pose, log

def _xy(p, ys, xs):
    gx, gy = p.to_game(xs, ys); return gx, gy

def aff(b):  # bone -> (M, t) in rig units
    return np.array([[b[2], b[3]], [b[4], b[5]]]), np.array([b[0], b[1]])

def carry(p_setup_bones, p_bones, name, pt_rig):
    Ms, ts = aff(p_setup_bones[name]); Mp, tp = aff(p_bones[name])
    local = np.linalg.solve(Ms, np.asarray(pt_rig) - ts)
    return Mp @ local + tp

def features(p, setup=None):
    s = p.SS; m = p.mask(); ys, xs = np.nonzero(m); gx, gy = _xy(p, ys, xs)
    f = {}
    ytop = gy.max(); band = gy >= ytop - 2.0
    f['top_y'] = float(ytop); f['top_x'] = float(gx[band].mean())
    k = np.argmax(gx + gy); f['tip_s'] = [float(gx[k]), float(gy[k])]
    ybot = gy.min(); f['bot_y'] = float(ybot); b3 = gy <= ybot + 3.0
    f['hemw'] = float(gx[b3].max() - gx[b3].min() + 1 / s); f['bot_x'] = float(gx[b3].mean())
    x0, x1 = gx.min(), gx.max(); wd = x1 - x0
    f['lowL'] = float(gy[gx <= x0 + 0.2 * wd].min()); f['lowR'] = float(gy[gx >= x1 - 0.2 * wd].min())
    b6 = gy <= ybot + 6.0
    iL = np.argmin(np.where(b6, gx, 1e9)); iR = np.argmax(np.where(b6, gx, -1e9))
    f['cornL_band'] = [float(gx[iL]), float(gy[iL])]; f['cornR_band'] = [float(gx[iR]), float(gy[iR])]
    f['hemw'] = f['cornR_band'][0] - f['cornL_band'][0] + 1 / s          # hem width = span of the lowest 6 game px
    jL = np.argmax(-gx - gy); jR = np.argmax(gx - gy)                      # hem corners = the 45-degree bottom extremes
    f['cornL'] = [float(gx[jL]), float(gy[jL])]; f['cornR'] = [float(gx[jR]), float(gy[jR])]
    spans = [(r.max() - r.min() + 1) / s for r in (np.nonzero(row)[0] for row in m) if len(r)]
    f['width'] = float(max(spans))
    f['area'] = float(m.sum() / s / s)
    # tilt bands (used for cyan lean rows): top 3 game px vs lowest 6 game px, x-centroids
    f['tilt'] = float(gx[gy >= ytop - 3.0].mean() - gx[gy <= ybot + 6.0].mean())
    # hem profile: lowest filled row per hi-res column (game px), for a shift-robust hem displacement
    cols = np.nonzero(m.any(0))[0]; low = m.shape[0] - 1 - np.argmax(m[::-1, cols], axis=0)
    f['prof_x'] = ((cols + 0.5 - p.RX) / s).tolist(); f['prof_y'] = ((p.RY - (low + 0.5)) / s).tolist()
    L = log(p.rig); slots = L['slots']
    if p.rig == 'thief':
        pre = {'F': 'F_', 'S': 'S_', 'B': 'B_'}[p.view]
        f['stubs'] = {}
        for nm in ('stub-R', 'stub-L'):
            sl = pre + nm
            if sl not in slots: continue
            sm = p.slot(sl)
            if not sm.any(): continue
            yy, xx = np.nonzero(sm); ax, ay = _xy(p, yy, xx)
            bw = p.bones[sl]; bx, by = bw[0] * p.U / s, bw[1] * p.U / s     # bone origin in game px
            d = np.hypot(ax - bx, ay - by); j = np.argmax(d)
            tip = [float(ax[j]), float(ay[j])]; out = None
            if setup is not None:
                E = ndi.distance_transform_edt(~setup.mask()); out = float(E[yy[j], xx[j]] / s)
            # visible share of the stub (its px that are the top slot in the composite)
            vis = float((p.top_is('^' + sl + '$') & sm).sum() / max(1, sm.sum()))
            f['stubs'][nm] = {'tip': tip, 'out_of_setup': out, 'visible_share': round(vis, 3), 'area': float(sm.sum() / s / s)}
        vs = pre + 'visor'
        if vs in slots and p.slot(vs).any():
            vm = p.slot(vs); yy, xx = np.nonzero(vm); ax, ay = _xy(p, yy, xx)
            f['visor'] = {'c': [float(ax.mean()), float(ay.mean())], 'top': float(ay.max()), 'bot': float(ay.min()), 'h': float(ay.max() - ay.min() + 1 / s), 'area': float(vm.sum() / s / s)}
            if setup is not None and 'visor' in setup._f:
                c0 = np.array(setup._f['visor']['c']) * s / p.U     # -> rig units
                cp = carry(setup.bones, p.bones, pre + 'hood', c0) * p.U / s
                f['visor']['gaze'] = [float(f['visor']['c'][0] - cp[0]), float(f['visor']['c'][1] - cp[1])]
                t0 = np.array([setup._f['visor']['c'][0], setup._f['visor']['top']]) * s / p.U
                tp = carry(setup.bones, p.bones, pre + 'visor', t0) * p.U / s
                f['visor']['top_clip'] = float(tp[1] - f['visor']['top'])   # how much of the top the bowl clip removed vs where the visor's own top went
    else:
        if p.view in 'FS':
            pm = p.slots('^pupil-'); em = p.slots('^eye-(L|R)$'); lm = p.slots('^eyelid-')
            if pm.any():
                yy, xx = np.nonzero(pm); ax, ay = _xy(p, yy, xx); f['pupils'] = [float(ax.mean()), float(ay.mean())]
                ye, xe = np.nonzero(em); ex, ey = _xy(p, ye, xe); f['eyes'] = [float(ex.mean()), float(ey.mean())]
                f['pupil_in_eye'] = [f['pupils'][0] - f['eyes'][0], f['pupils'][1] - f['eyes'][1]]
                white = em & ~pm & ~lm
                f['eye_white_area'] = float(white.sum() / s / s); f['eye_area'] = float(em.sum() / s / s)
                f['pupil_off_white'] = float((pm & ~em).sum() / s / s)
                f['lid_area'] = float((lm & em).sum() / s / s)
                if setup is not None and 'pupils' in setup._f:
                    c0 = np.array(setup._f['pupils']) * s / p.U
                    cp = carry(setup.bones, p.bones, 'body', c0) * p.U / s
                    f['gaze'] = [float(f['pupils'][0] - cp[0]), float(f['pupils'][1] - cp[1])]
                    e0 = np.array(setup._f['eyes']) * s / p.U
                    ce = carry(setup.bones, p.bones, 'body', e0) * p.U / s
                    f['face_move'] = [float(f['eyes'][0] - ce[0]), float(f['eyes'][1] - ce[1])]
    return f

_cache = {}
def F(rig, anim, view):
    k = (rig, anim, view)
    if k in _cache: return _cache[k]
    if anim != 'setup':
        s = F(rig, 'setup', view)
    p = Pose(rig, anim, view)
    if anim == 'setup':
        p._f = features(p); _cache[k] = p._f; p._p = p; _setups[(rig, view)] = p; return p._f
    sp = _setups[(rig, view)]
    f = features(p, sp); _cache[k] = f; return f
_setups = {}
