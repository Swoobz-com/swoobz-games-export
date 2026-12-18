# verotty: decoded desktop checks, validation-5s vs same-clock approved r3 frames 0-299
import os, sys, json
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy import ndimage
from vcommon import *
W_, H_ = 1568, 846
M = dict(np.load(os.path.join(LIGHT, 'build-r3', 'masks-desktop.npz')))
hot = np.load(os.path.join(MOT, 'build-r3', 'hot-desktop.npy'))
still = rd(os.path.join(LIGHT, 'img-r3', 'board-desktop-C.png')); Ls = Lstar(still)
walk = M['route'] | M['lane'] | M['pellets']; d_walk = ndimage.distance_transform_edt(~walk)
lane = M['lane'] & ~ndimage.binary_dilation(M['pellets'], iterations=2); wall = M['wall']
C4 = ndimage.generate_binary_structure(2, 1)
rockroi = np.zeros(hot.shape, bool)
for n in ('R-a', 'R-b', 'R-c'):
    x0, y0, x1, y1 = [int(v) for v in np.load(os.path.join(WORK, 'isolated-r3', 'masks', 'rock-%s-desktop.npz' % n))['roi']]
    rockroi[y0:y1, x0:x1] = True
S = {}; ex = {}
def mx(k, v):
    S[k] = max(S.get(k, v), v)
def mn(k, v):
    S[k] = min(S.get(k, v), v)
prev = None; newunion = np.zeros(hot.shape, bool)
G = [dec(os.path.join(VAL, 'video', 'desktop-full.mp4'), W_, H_), dec(os.path.join(VAL, 'video', 'desktop-reduced.mp4'), W_, H_),
     dec(os.path.join(MOT, 'video-r3', 'desktop-full.mp4'), W_, H_), dec(os.path.join(MOT, 'video-r3', 'desktop-reduced.mp4'), W_, H_)]
for k in range(N):
    if k % 30 == 0: stop()
    dnf, dnr, drf, drr = [next(g) for g in G]
    pnf = rd(os.path.join(VAL, 'frames', 'desktop-full', 'f%04d.png' % k)); pnr = rd(os.path.join(VAL, 'frames', 'desktop-reduced', 'f%04d.png' % k))
    prf = rd(os.path.join(MOT, 'frames-r3', 'desktop-full', 'f%04d.png' % k)); prr = rd(os.path.join(MOT, 'frames-r3', 'desktop-reduced', 'f%04d.png' % k))
    act = ndimage.binary_dilation(np.abs(prr.astype(np.int16) - still).max(-1) > 0, iterations=1)
    newset = np.abs(pnf.astype(np.int16) - prf).max(-1) >= 1; newunion |= newset
    mx('rm_png_new_vs_r3_max', int(np.abs(pnr.astype(np.int16) - prr).max())); mx('rm_dec_new_vs_r3_max', int(np.abs(dnr.astype(np.int16) - drr).max()))
    Ldn, Ldr, Lpn, Lpr = Lstar(dnf), Lstar(drf), Lstar(pnf), Lstar(prf)
    h = hot & ~act; dd = (Ldn - Ldr)
    mx('hot_dec_new_minus_r3_max', float(dd[h].max())); mx('hot_dec_new_minus_r3_gt0.5_px_per_frame', int((dd[h] > 0.5).sum()))
    mx('hot_dec_new_minus_r3_where_png_identical_max', float(dd[h & ~newset].max()))
    an, ar = Ldn - Ls, Ldr - Ls
    base = h & (ar > 1); newc = h & (an > 1) & (ar <= 1)
    mx('hot_dec_abs_gt1_baseline_r3_px_per_frame', int(base.sum())); mx('hot_dec_abs_gt1_newcaused_px_per_frame', int(newc.sum()))
    mx('hot_dec_baseline_worsened_gt0.5_px_per_frame', int((base & (dd > 0.5)).sum()))
    if newc.any() and float(an[newc].max()) > S.get('hot_dec_abs_newcaused_max', -99):
        S['hot_dec_abs_newcaused_max'] = float(an[newc].max()); yy, xx = np.nonzero(newc & (an == an[newc].max())); y, x = yy[0], xx[0]
        ex['newcaused_abs'] = dict(k=k, x=int(x), y=int(y), dec_new=round(float(an[y, x]), 2), dec_r3=round(float(ar[y, x]), 2),
                                   png_new=round(float(Lpn[y, x] - Ls[y, x]), 2), png_r3=round(float(Lpr[y, x] - Ls[y, x]), 2),
                                   png_changed=bool(newset[y, x]), png_changed_within2px=bool(ndimage.binary_dilation(newset, iterations=2)[y, x]), in_rock_roi=bool(rockroi[y, x]))
    pn = h & (Lpn - Ls > 1) & (Lpr - Ls <= 1); mx('hot_png_abs_gt1_newcaused_px_per_frame', int(pn.sum()))
    if pn.any(): mx('hot_png_abs_newcaused_max', float((Lpn - Ls)[pn].max()))
    mx('hot_png_occluded_darker_gt2_px_per_frame', int((h & newset & (Lpn - Lpr < -2)).sum()))
    br = h & (Lpn - Lpr > 0.5); mx('hot_png_brighter_gt0.5_rockroi_px', int((br & rockroi).sum())); mx('hot_png_brighter_gt0.5_elsewhere_px', int((br & ~rockroi).sum()))
    glow = ~hot & newset & (Lpn - Lpr > 3); holes = h & ~newset & ndimage.binary_dilation(glow, structure=C4)
    if holes.any():
        mx('guard_hole_px_per_frame', int(holes.sum()))
        gl = ndimage.maximum_filter(np.where(glow, Lpn, -1e9), footprint=C4); v = float((gl - Lpn)[holes].max())
        if v > S.get('guard_hole_step_max', 0):
            S['guard_hole_step_max'] = v; yy, xx = np.nonzero(holes & ((gl - Lpn) == v)); y, x = yy[0], xx[0]
            ex['hole'] = dict(k=k, x=int(x), y=int(y), hole_png_L=round(float(Lpn[y, x]), 2), glow_nb_png_L=round(float(gl[y, x]), 2),
                              r3_4nb_step=round(float(ndimage.maximum_filter(Lpr, footprint=C4)[y, x] - Lpr[y, x]), 2), dec_minus_png=round(float(Ldn[y, x] - Lpn[y, x]), 2))
    if prev is not None:
        jn = np.abs(Ldn - prev[0]); jr = np.abs(Ldr - prev[1]); exc = h & (jn > jr + 2) & (jn > 3)
        if exc.any():
            mx('hot_dec_temporal_jump_excess_px_per_frame', int(exc.sum())); v = float((jn - jr)[exc].max())
            if v > S.get('hot_dec_temporal_jump_excess_max', 0):
                S['hot_dec_temporal_jump_excess_max'] = v; yy, xx = np.nonzero(exc & ((jn - jr) == v)); y, x = yy[0], xx[0]
                ex['jump'] = dict(k=k, x=int(x), y=int(y), jump_new=round(float(jn[y, x]), 2), jump_r3=round(float(jr[y, x]), 2), png_changed=bool(newset[y, x]), in_rock_roi=bool(rockroi[y, x]))
    prev = (Ldn, Ldr)
    en = np.abs(dnf.astype(np.int16) - pnf).max(-1); er = np.abs(drf.astype(np.int16) - prf).max(-1)
    if int(en.max()) > S.get('dec_err_new_max_rgb', -1):
        S['dec_err_new_max_rgb'] = int(en.max()); yy, xx = np.nonzero(en == en.max()); y, x = yy[0], xx[0]
        ex['dec_err_new'] = dict(k=k, x=int(x), y=int(y), err=int(en[y, x]), r3_err_same_px_same_clock=int(er[y, x]), png_changed=bool(newset[y, x]),
                                 actor_or_pellet=bool(act[y, x]), png_rgb=pnf[y, x].tolist(), dec_rgb=dnf[y, x].tolist())
    mx('dec_err_r3_max_rgb', int(er.max()))
    nd = ndimage.binary_dilation(newset, iterations=2)
    if newset.any():
        mx('dec_err_new_near_newlayers_max_rgb', int(en[nd].max())); mx('dec_err_r3_same_px_max_rgb', int(er[nd].max()))
    ln = lane & ~act & ~nd
    mx('lane_dec_new_minus_r3_max', float(np.abs(Ldn - Ldr)[ln].max())); mx('lane_dec_new_vs_still_max', float(np.abs(Ldn - Ls)[ln].max())); mx('lane_dec_r3_vs_still_max', float(np.abs(Ldr - Ls)[ln].max()))
    far = ~act & ~ndimage.binary_dilation(newset, iterations=4); d8 = np.abs(dnf.astype(np.int16) - drf).max(-1)[far]
    mx('outside_new_dec_new_vs_r3_max_rgb', int(d8.max())); mx('outside_new_dec_new_vs_r3_px_gt3', int((d8 > 3).sum()))
    mx('wall_dec_new_vs_r3_max_L', float(np.abs(Ldn - Ldr)[wall & far].max()))
    mx('png_new_vs_r3_outside_newlayers_max', int(np.abs(pnf.astype(np.int16) - prf).max(-1)[~newset].max()))
    sup = newset & ~act
    if sup.any():
        mn('newlayer_min_dist_walk_px', float(d_walk[sup].min())); mn('newlayer_min_dist_actor_or_pellet_px', float(ndimage.distance_transform_edt(~act)[sup].min()))
for g in G: g.close()
S['newlayer_union_px'] = int(newunion.sum()); S['hot_in_newlayer_union'] = int((newunion & hot).sum()); S['hot_total'] = int(hot.sum())
S = {k: (round(v, 3) if isinstance(v, float) else v) for k, v in S.items()}
json.dump({'summary': S, 'examples': ex}, open(os.path.join(V, 'va_desktop.json'), 'w'), indent=1)
np.save(os.path.join(V, 'newlayer_union_desktop.npy'), newunion)
print(json.dumps({'summary': S, 'examples': ex}, indent=0))
