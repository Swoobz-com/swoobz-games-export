"""plateotty v2fix2 - gates for the phone occluder (RULING-GUNS 'Floor gate v2' (2)), measured on the displayed composite
(gateotty's rasteriser, rig v2 quads for rest_phone / normal_phone / turbo_phone; the new plate composited in the
occluder slot's place). 1 px = 1 bastion px. Must-fail control = the same metrics on today's occluder_bl.

G1 rest overlap : px with 8-bit occluder alpha > 0 AND gun (carriage + barrel) alpha >= 1/255, rest pose. Gate 0.
G2 edge ragged  : the occluder front piece's alpha-0.5 iso-contour (subpixel), on the part a gun layer ever touches
                  (within 2 px of gun alpha > 0.02 in any normal/turbo frame) = the VISIBLE edge. Deviation from a
                  Savitzky-Golay fit along arc length (window 15 px, order 2). Gate RMS <= 1 px. Also: AA band =
                  partial-alpha px / contour length (gate <= 1 px feather).
G3 recoil       : the lower (rear, geometry hub_rear) wheel disc = carriage alpha > 0.5 within 24 px of the mapped hub.
                  Per frame, wheel px inside the painted parapet block (below its traced top edge): fraction hidden
                  (occluder alpha >= 0.5). Reported at the recoil peak (fire+80) and min over fire+40..+160; and the same
                  fraction OUTSIDE the scoop (the block px the occluder leaves open at rest), plus wheel px seen in the scoop.
G4 rest change  : 8-bit rest composite, new vs today: px changed, and how many of them lie outside the old wedge
                  (old occluder alpha > 0 over gun alpha > 0, dilated 2 px).
G5 dead edges   : the polygon's left/bottom/right extension edges: min distance to any gun px (alpha > 0.02), any frame.
"""
import os, json
import numpy as np, cv2
from PIL import Image
from scipy.signal import savgol_filter
from skimage.measure import find_contours
from phonelib import *   # noqa

OUT = os.path.dirname(os.path.abspath(__file__))
PK = os.path.abspath(os.path.join(OUT, '..', '..'))
HUB_REAR_PLATE = (235 - 127, 1308 - 1125)      # geometry_d14 hub_rear - carriage_offset
PLATE_WH = (233, 209)


def plate_to_img(q):
    v = np.array(q['verts']).reshape(4, 2) * [1, -1]
    o, ex, ey = v[1], (v[2] - v[1]) / PLATE_WH[0], (v[0] - v[1]) / PLATE_WH[1]
    return lambda p: o + ex * p[0] + ey * p[1]


def frames():
    fr = [(-1.0, 'rest', quads('rest_phone')[0])]
    fr += [(f['t'] - 60, 'normal', f) for f in quads('normal_phone')]
    fr += [(f['t'] - 40, 'turbo', f) for f in quads('turbo_phone')]
    return fr


def edge_metrics(alpha, touch):
    """TOP boundary as a function of x: per column the first alpha-0.5 crossing from above (subpixel, linear), on
    columns where that crossing lies within the gun sweep (touch). Deviation = y - Savitzky-Golay(y) over x (15 px
    window, order 2) per contiguous run. (An arc-length fit was tried first: its 15-px window spans 2-3 columns of a
    jittered edge and follows the zigzag - the +-3 px jitter control read 0.94 and did not fail. Rejected.)"""
    ys, xs_ = [], []
    for x in range(alpha.shape[1]):
        col = alpha[:, x]
        idx = np.nonzero((col[:-1] < 0.5) & (col[1:] >= 0.5))[0]
        if not len(idx): continue
        i = idx[0]; y = i + (0.5 - col[i]) / max(col[i + 1] - col[i], 1e-6)
        if touch[int(round(y)), x]: ys.append(y); xs_.append(x)
    ys, xs_ = np.array(ys), np.array(xs_)
    if len(xs_) < 15: return dict(visible_columns=int(len(xs_)))
    runs = np.split(np.arange(len(xs_)), np.nonzero(np.diff(xs_) > 1)[0] + 1)
    dv = []
    for r in runs:
        if len(r) < 15: continue
        dv.append(ys[r] - savgol_filter(ys[r], 15, 2, mode='interp'))
    dv = np.abs(np.concatenate(dv))
    return dict(visible_columns=int(len(xs_)), rms_px=round(float(np.sqrt((dv ** 2).mean())), 3),
                p99_px=round(float(np.percentile(dv, 99)), 3), max_px=round(float(dv.max()), 3))


def edge_metrics_arc(alpha, touch):
    cs = find_contours(alpha, 0.5)
    devs, n_vis, lens = [], 0, 0.0
    for c in cs:
        if len(c) < 20: continue
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
        s = np.arange(0, d[-1], 0.5)
        y = np.interp(s, d, c[:, 0]); x = np.interp(s, d, c[:, 1])
        vis = touch[np.clip(np.round(y).astype(int), 0, HB - 1), np.clip(np.round(x).astype(int), 0, WB - 1)]
        if vis.sum() < 10: continue
        win = 31  # 15 px at 0.5 px steps
        fx = savgol_filter(x, win, 2, mode='interp'); fy = savgol_filter(y, win, 2, mode='interp')
        dev = np.hypot(x - fx, y - fy)
        devs.append(dev[vis]); n_vis += int(vis.sum()); lens += float(vis.sum()) * 0.5
    dv = np.concatenate(devs) if devs else np.zeros(1)
    return dict(visible_contour_px=round(lens, 1), rms_px=round(float(np.sqrt((dv ** 2).mean())), 3),
                p99_px=round(float(np.percentile(dv, 99)), 3), max_px=round(float(dv.max()), 3))


def main():
    res = {}
    fr = frames()
    rest = fr[0][2]
    dn, do = layers(rest, 'new'), layers(rest, 'old')
    occn = np.asarray(Image.open(os.path.join(PK, 'r2', 'phone', 'occluder_phone.png')))[..., 3]
    lay = json.load(open(os.path.join(PK, 'r2', 'phone', 'phone_layout_r2.json')))['occluder_phone']
    ox, oy = lay['offset_bastion_local']
    A8 = np.zeros((HB, WB), np.uint8); A8[oy:oy + occn.shape[0], ox:ox + occn.shape[1]] = occn
    gun_r = dn['gun'][..., 3]
    res['G1_rest_overlap_px'] = {'new': int(((A8 > 0) & (gun_r >= 1 / 255)).sum()),
                                 'old (control)': int(((do['occ'][..., 3] >= 1 / 255) & (gun_r >= 1 / 255)).sum())}
    # sweep of every gun layer over every frame
    touch = np.zeros((HB, WB), bool); sweep = np.zeros((HB, WB), bool)
    per = []
    meta = json.load(open(os.path.join(OUT, 'occluder_phone_meta.json')))
    top = np.array(meta['trace_top'])                        # painted top edge (x, y)
    X = np.arange(WB); ytop = np.interp(X, top[:, 0], top[:, 1], left=np.inf, right=np.inf)
    stone_poly = np.zeros((HB, WB), np.uint8)
    sm = np.array(meta['outline_smoothed'])
    cv2.fillPoly(stone_poly, [np.round(np.vstack([[sm[0, 0] - 2, 362], sm, [sm[-1, 0] + 3, 362]]) * 16 - 8).astype(np.int32)], 1, shift=4)
    below = stone_poly.astype(bool)
    # the scoop = block px the new occluder leaves open (alpha < 0.5) at rest; everything else in the block is covered
    SCOOP = below & (A8 < 128)
    yy, xx = np.mgrid[0:HB, 0:WB]
    for t, kind, f in fr:
        d = layers(f, 'new'); dol = layers(f, 'old')
        g = d['gun'][..., 3] > 0.02
        sweep |= g
        car = d['carriage'][..., 3]
        q = [q for q in f['quads'] if q['slot'] == 'carriage'][0]
        hub = plate_to_img(q)(HUB_REAR_PLATE)
        wheel = (car > 0.5) & ((xx - hub[0]) ** 2 + (yy - hub[1]) ** 2 <= 24 ** 2)
        inb = wheel & below
        hid_n = (inb & (d['occ'][..., 3] >= 0.5)).sum(); hid_o = (inb & (dol['occ'][..., 3] >= 0.5)).sum()
        inb_ns = inb & ~SCOOP
        per.append(dict(wheel_in_block_outside_scoop_px=int(inb_ns.sum()),
                        hidden_new_outside_scoop=round(float((inb_ns & (d['occ'][..., 3] >= 0.5)).sum() / max(1, inb_ns.sum())), 3),
                        wheel_visible_in_scoop_px=int((inb & SCOOP & (d['occ'][..., 3] < 0.5)).sum()), kind=kind, t_fire_ms=round(t, 1), wheel_px=int(wheel.sum()), wheel_in_block_px=int(inb.sum()),
                        hidden_new=round(float(hid_n / max(1, inb.sum())), 3), hidden_old=round(float(hid_o / max(1, inb.sum())), 3),
                        hub=[round(float(hub[0]), 1), round(float(hub[1]), 1)]))
    touch = cv2.dilate(sweep.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
    # G2 on the new front piece (exclude the verbatim right piece: separate component, measured separately)
    a = A8.astype(np.float32) / 255
    n, lab, st, _ = cv2.connectedComponentsWithStats((A8 > 0).astype(np.uint8), connectivity=8)
    comp = sorted(range(1, n), key=lambda i: -st[i, 4])
    front_id = [i for i in comp if st[i, 1] + st[i, 3] > 330][0]
    right_id = [i for i in comp if i != front_id][0]
    af = a * (lab == front_id); ar = a * (lab == right_id)
    ao = do['occ'][..., 3]
    no, labo, sto, _ = cv2.connectedComponentsWithStats((ao > 0).astype(np.uint8), connectivity=8)
    fo = max([i for i in range(1, no) if sto[i, 1] + sto[i, 3] > 320], key=lambda i: sto[i, 4])
    res['G2_edge_ragged_visible'] = {'new_front': edge_metrics(af, touch), 'new_right (verbatim occluder_bl piece)': edge_metrics(ar, touch),
                                     'old_front (control)': edge_metrics(ao * (labo == fo), touch)}
    rng = np.random.default_rng(7)
    jit = np.zeros_like(af)
    shift = rng.integers(-2, 3, WB)
    for x in range(WB): jit[:, x] = np.roll(af[:, x], shift[x])
    res['G2_edge_ragged_visible']['control: new_front with per-column +-2 px jitter (must FAIL)'] = edge_metrics(jit, touch)
    shift = rng.integers(-3, 4, WB)
    for x in range(WB): jit[:, x] = np.roll(af[:, x], shift[x])
    res['G2_edge_ragged_visible']['control: new_front with per-column +-3 px jitter (must FAIL)'] = edge_metrics(jit, touch)
    cf = np.vstack(find_contours(af, 0.5))
    tp = top[(top[:, 0] < 180)]                                   # painted top edge left of the scoop
    dd = [np.min(np.hypot(cf[:, 1] - (px - 0.5), cf[:, 0] - (py - 0.5))) for px, py in tp]   # trace is edge convention
    res['G2_painted_edge_fidelity_px'] = dict(n=len(dd), mean=round(float(np.mean(dd)), 3), max=round(float(np.max(dd)), 3),
                                              note='traced painted top-edge points x<180 (outside the scoop) vs the plate alpha-0.5 contour; both in pixel-centre coordinates')
    partial = ((A8 > 0) & (A8 < 255) & (lab == front_id)).sum()
    clen = sum(float(np.hypot(*np.diff(c, axis=0).T).sum()) for c in find_contours(af, 0.5))
    res['G2_aa_band_px'] = round(float(partial / clen), 3)
    # G3
    fire = [p for p in per if p['kind'] == 'normal' and -2 <= p['t_fire_ms'] <= 252]
    peak = min(fire, key=lambda p: abs(p['t_fire_ms'] - 80))
    win = [p for p in fire if 40 <= p['t_fire_ms'] <= 160 and p['wheel_in_block_px'] > 0]
    tpk = min([p for p in per if p['kind'] == 'turbo'], key=lambda p: abs(p['t_fire_ms'] - 40))
    res['G3_rear_wheel_behind_parapet'] = dict(peak_normal=peak, peak_turbo=tpk,
                                               min_hidden_new_fire40_160=min(p['hidden_new'] for p in win),
                                               min_hidden_new_outside_scoop_all_frames=min(p['hidden_new_outside_scoop'] for p in per if p['wheel_in_block_outside_scoop_px'] > 0),
                                               max_wheel_visible_in_scoop_px=max(p['wheel_visible_in_scoop_px'] for p in per),
                                               min_hidden_old_fire40_160=min(p['hidden_old'] for p in win),
                                               rest=per[0])
    # G4 rest composite change
    cn = (np.clip(composite(dn, muzzle=False), 0, 1) * 255 + .5).astype(np.int16)
    co = (np.clip(composite(do, muzzle=False), 0, 1) * 255 + .5).astype(np.int16)
    cx = (np.clip(composite(layers(rest, None), muzzle=False), 0, 1) * 255 + .5).astype(np.int16)
    ch = np.abs(cn - co).max(-1) > 0
    wedge = cv2.dilate(((do['occ'][..., 3] > 0) & (gun_r > 0)).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
    res['G4_rest_change'] = dict(px_changed_vs_today=int(ch.sum()), outside_old_wedge=int((ch & ~wedge).sum()),
                                 max_delta_outside_wedge=int(np.abs(cn - co).max(-1)[~wedge].max()),
                                 px_differ_vs_no_occluder=int((np.abs(cn - cx).max(-1) > 0).sum()))
    # G5 dead edges: contour px of the front piece that are NOT the painted top/left/right trace (y > 340 or the
    # vertical extensions) - min distance to the sweep
    dist = cv2.distanceTransform((~sweep).astype(np.uint8), cv2.DIST_L2, 5)
    cs = np.vstack(find_contours(af, 0.5))
    dead = cs[cs[:, 0] > 338]
    res['G5_dead_edges_min_dist_to_any_gun_px'] = round(float(dist[np.round(dead[:, 0]).astype(int).clip(0, HB - 1), np.round(dead[:, 1]).astype(int).clip(0, WB - 1)].min()), 1)
    res['per_frame'] = per
    json.dump(res, open(os.path.join(OUT, 'numbers_occluder_phone.json'), 'w'), indent=1)
    print(json.dumps({k: v for k, v in res.items() if k != 'per_frame'}, indent=1))


if __name__ == '__main__':
    main()
