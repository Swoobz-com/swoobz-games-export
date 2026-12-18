"""gateotty proof-r3c verify (byte copy of my r3b thief_metrics_r3b.py, REST path -> proof-r3c; rest-pids.json md5 identical r3b==r3c) (from r3 thief_metrics.py; REST from proof-r3b; cut runs in two R9 readings: TOP flag 2, COMP flag 8): per-pose HARD metrics for the thief from MY raw renders (no post-pass). Units: game px (SS = 12 hi-res px).
ground   lowest composite row at alpha >= 64 / >= 128 / >= 1 below the root line (rows of 1/12 px, and px)
islands  8-connected components of the composite alpha mask other than the largest (a>=64, a>=128, a>=16 diag): area game px^2, peak alpha
         after a 1x box-down (max over 16 sub-px phases), owning slot(s) (my rasterizer's top slot)
holes    enclosed background in the a>=128 (and 64) mask, largest, game px^2
clip     composite a>=26 outside the bake cell (x -28..28, up 54, down 4 game px around the root), game px^2
cut      STRAIGHT runs of the hidden-at-rest soft-texel flag on the a>=128 outline (line RMS <= 1 hi-res px, extent >= 2 game px), swapped
         attachments excluded (their rest reference does not exist)
side poses also: tip (B1 P, B2 exposed, B4 height/droop, B5 overlap + components), arms (C near/far, A4-A9), eye (E2, E4, opening area),
bone locals of the stubs (A10).  usage: python thief_metrics.py <render dir> <out json> <rig json>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent))
from vlib import RD, down, components, rows_extreme
D = RD(sys.argv[1]); OUT = Path(sys.argv[2]); DOC = json.loads(Path(sys.argv[3]).read_text())
SS = D.SS; BOX = (-28, 28, 54, 4)
SETUP = {b['name']: b for b in DOC['bones']}
PH = [(x, y) for x in (0, 3, 6, 9) for y in (0, 3, 6, 9)]
rest_att = {}
for key, r in D.rec.items():
    pass
REST = json.loads((Path(__file__).resolve().parents[2] / 'proof-r3c' / 'build' / 'rest-pids.json').read_text())
restT = {{'F': 'front', 'S': 'side', 'B': 'back'}[v]: p for v, p in REST['thief'].items()}
import collections
for skin, pid in restT.items():
    if pid in D.rec: rest_att[skin] = D.rec[pid]['atts']
    else:   # the rest pose is not among the rendered poses (R2 lanes): the most common attachment per slot over that skin's poses
        cnt = collections.defaultdict(collections.Counter)
        for r in D.rec.values():
            if r['skin'] == skin:
                for s, v in r['atts'].items(): cnt[s][v] += 1
        rest_att[skin] = {s: c.most_common(1)[0][0] for s, c in cnt.items()}


def straight_runs(outl_flag, top):
    lab, n = ndi.label(outl_flag, structure=np.ones((3, 3))); runs = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < 2 * SS: continue
        P = np.stack([xs, ys], 1).astype(float); P -= P.mean(0)
        u, s, vt = np.linalg.svd(P, full_matrices=False)
        ext = np.ptp(P @ vt[0]) / SS; rms = s[1] / np.sqrt(len(P)) / SS
        if ext >= 2.0 and rms <= 1.0 / SS:
            t = top[lab == i]; t = t[t >= 0]
            runs.append([round(float(ext), 2), round(float(rms), 3), D.slots[int(np.bincount(t).argmax())] if len(t) else None,
                         [int(xs.mean() + P[:, 0].mean()), int(ys.mean())]])
    return runs


def island_info(a, th, top, rgba):
    m = a >= th; lab, n, sz = components(m)
    if n <= 1: return []
    main = int(np.argmax(sz)) + 1; out = []
    for i in range(1, n + 1):
        if i == main: continue
        isl = lab == i; ys, xs = np.nonzero(isl)
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        # peak alpha at 1x: the island alone, box-down over 16 phases
        pk = 0.0
        for ph in PH:
            yy0 = (y0 - ph[1]) // SS * SS + ph[1]; xx0 = (x0 - ph[0]) // SS * SS + ph[0]
            yy0 = max(yy0, 0); xx0 = max(xx0, 0)
            sub = (a[yy0:y1 + SS, xx0:x1 + SS].astype(float) * isl[yy0:y1 + SS, xx0:x1 + SS])
            h2, w2 = sub.shape[0] // SS, sub.shape[1] // SS
            if h2 and w2: pk = max(pk, float(sub[:h2 * SS, :w2 * SS].reshape(h2, SS, w2, SS).mean((1, 3)).max()))
        t = top[isl]; t = t[t >= 0]
        out.append({'area_px2': round(float(isl.sum()) / SS ** 2, 4), 'hires_px': int(isl.sum()), 'max_alpha_hires': int(a[isl].max()),
                    'peak_alpha_1x': round(pk, 1), 'slot': D.slots[int(np.bincount(t).argmax())] if len(t) else None,
                    'xy_game': [round((xs.mean() - D.RX) / SS, 2), round((D.RY - ys.mean()) / SS, 2)]})
    return out


def poly_mask(verts):
    pts = [D.to_img(verts[i], verts[i + 1]) for i in range(0, len(verts), 2)]
    im = Image.new('L', (D.W, D.H), 0); ImageDraw.Draw(im).polygon(pts, fill=1)
    P = np.array(pts); x, y = P[:, 0], P[:, 1]
    A = 0.5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)
    cx = np.sum((x + np.roll(x, -1)) * (x * np.roll(y, -1) - np.roll(x, -1) * y)) / (6 * A)
    return np.asarray(im) > 0, abs(A) / SS ** 2 / 1.0 * 1.0, cx, x.min()


res = {}
for key, r in D.rec.items():
    rgba = D.rgba(key); a = rgba[..., 3]; b128, b64, top, fl = D.bits(key)
    m = {'skin': r['skin'], 'atts': {k: v for k, v in r['atts'].items() if k.startswith(('S_hood', 'S_visor', 'F_hood', 'F_visor'))}}
    for th in (64, 128, 1):
        ys = np.nonzero((a >= th).any(1))[0]
        m[f'below_a{th}_rows'] = int(ys.max() + 1 - D.RY); m[f'top_a{th}'] = round((D.RY - ys.min()) / SS, 4)
    m['height_a128'] = round((np.ptp(np.nonzero((a >= 128).any(1))[0]) + 1) / SS, 4)
    for th in (64, 128, 16):
        m[f'islands_a{th}'] = island_info(a, th, top, rgba)
    for th in (128, 64):
        mk = a >= th; hl = ndi.binary_fill_holes(mk) & ~mk; lab, n = ndi.label(hl)
        m[f'hole_max_a{th}'] = round(float(ndi.sum(hl, lab, range(1, n + 1)).max()) / SS ** 2, 4) if n else 0.0
    out = a >= 26; x0, x1 = int(D.RX + BOX[0] * SS), int(D.RX + BOX[1] * SS); y0, y1 = int(D.RY - BOX[2] * SS), int(D.RY + BOX[3] * SS)
    out[max(0, y0):y1, max(0, x0):x1] = False; m['clip_px2'] = round(float(out.sum()) / SS ** 2, 4)
    edge = (a[0] > 0).any() or (a[-1] > 0).any() or (a[:, 0] > 0).any() or (a[:, -1] > 0).any(); m['canvas_edge'] = bool(edge)
    # cut runs
    ra = rest_att.get(r['skin'], {})
    sw = [D.sidx[s] for s, v in r['atts'].items() if s in D.sidx and ra.get(s) != v]
    mk = a >= 128; edge_ = mk & ~ndi.binary_erosion(mk)
    for tag, bit in (('cut_runs_top', 2), ('cut_runs_comp', 8)):
        outl = edge_ & ((fl & bit) > 0)
        if sw: outl &= ~np.isin(top, sw)
        m[tag] = straight_runs(outl, top)
        m[tag.replace('cut_runs', 'flag_px')] = int(outl.sum())
    m['cut_runs'] = m['cut_runs_comp']; m['swapped_excluded'] = [D.slots[i] for i in sw]
    if r['skin'] == 'side':
        oth_all = D.mnot(b128, ['bounds_anchor'])
        # ---------------- tip
        tip = D.m(b128, ['S_hood-tip']); oth = D.mnot(b128, ['S_hood-tip', 'bounds_anchor'])
        if tip.any():
            xt, xo = rows_extreme(tip, 'max'), rows_extreme(oth, 'max'); ok = ~np.isnan(xt) & ~np.isnan(xo)
            m['tip_P'] = round(float(np.nanmax(xt[ok] - xo[ok])) / SS, 4) if ok.any() else None
            rows = np.nonzero(tip.any(1))[0]
            m['tip_P_band'] = round(float(np.nanmax(xt) - np.nanmax(xo[rows])) / SS, 4)
            m['tip_rows_without_other'] = int((~np.isnan(xt) & np.isnan(xo)).sum())
            m['tip_exposed_px2'] = round(float((tip & ~oth).sum()) / SS ** 2, 4)
            m['tip_exposed_vs_o64_px2'] = round(float((tip & ~D.mnot(b64, ['S_hood-tip', 'bounds_anchor'])).sum()) / SS ** 2, 4)
            hood = D.m(b128, ['S_hood'])
            fx, fy = D.to_img(*D.bone(key, 'S_hood-tip')[:2])
            ys, xs = np.nonzero(tip); dd = (xs - fx) ** 2 + (ys - fy) ** 2; j = int(np.argmax(dd)); px_, py_ = xs[j], ys[j]
            m['tip_len'] = round(float(np.sqrt(dd[j])) / SS, 3)
            m['tip_above_hood_top'] = round(float(np.nonzero(hood.any(1))[0].min() - ys.min()) / SS, 4) if hood.any() else None
            m['tip_point_below_fold'] = round(float(py_ - fy) / SS, 4)
            u = np.array([px_ - fx, py_ - fy], float); u /= np.linalg.norm(u) + 1e-9
            ov = tip & hood; oy, ox = np.nonzero(ov)
            if len(ox):
                pr = (ox - fx) * u[0] + (oy - fy) * u[1]; perp = np.abs(-(ox - fx) * u[1] + (oy - fy) * u[0])
                sel = perp <= SS
                m['tip_overlap_along_axis'] = round(float(pr[sel].max()) / SS, 3) if sel.any() else 0.0
                m['tip_overlap_along_axis_span'] = round(float(np.ptp(pr[sel])) / SS, 3) if sel.any() else 0.0
            else:
                m['tip_overlap_along_axis'] = 0.0; m['tip_overlap_along_axis_span'] = 0.0
            m['tip_union_hood_components'] = int(components(tip | hood)[1])
        # ---------------- arms
        nearS, farS = D.m(b128, ['S_stub-L']), D.m(b128, ['S_stub-R'])
        fig = D.mnot(b128, ['S_stub-L', 'S_stub-R', 'bounds_anchor'])
        xf_min, xf_max = rows_extreme(fig, 'min'), rows_extreme(fig, 'max')
        if nearS.any():
            xn, xnM = rows_extreme(nearS, 'min'), rows_extreme(nearS, 'max'); ok = ~np.isnan(xn) & ~np.isnan(xf_min)
            m['C_near'] = round(float(np.nanmax(xf_min[ok] - xn[ok])) / SS, 4)
            m['near_behind_rear'] = round(float(np.nanmax(xnM[ok] - xf_max[ok])) / SS, 4)
            m['near_rows_without_fig'] = int((~np.isnan(xn) & np.isnan(xf_min)).sum())
            E = nearS & ~fig; m['near_exposed_px2'] = round(float(E.sum()) / SS ** 2, 4)
            m['A6_covered_share'] = round(float((nearS & fig).sum()) / nearS.sum(), 4)
            fx, fy = D.to_img(*D.bone(key, 'S_stub-L')[:2]); ys, xs = np.nonzero(nearS)
            dd = (xs - fx) ** 2 + (ys - fy) ** 2; j = int(np.argmax(dd)); u = np.array([xs[j] - fx, ys[j] - fy], float); u /= np.linalg.norm(u)
            pr = (xs - fx) * u[0] + (ys - fy) * u[1]; root = pr <= 3.0 * SS
            cov = D.m(b128, ['S_cloak-L', 'S_body'])
            m['A5_root_cover'] = round(float(cov[ys[root], xs[root]].mean()), 4) if root.any() else None
            if E.any():
                cross = (nearS & fig) & ndi.binary_dilation(E, structure=np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]))
                lab, n = ndi.label(cross, structure=np.ones((3, 3))); runs = []
                for i in range(1, n + 1):
                    cy, cx = np.nonzero(lab == i); runs.append(round(float(max(np.ptp(cy), np.ptp(cx)) + 1) / SS, 3))
                m['A7_runs'] = runs; m['A7_E_components'] = int(components(E)[1])
                m['A7_E_max_width'] = round(float(E.sum(1).max()) / SS, 3)   # widest row of the exposed part
        if farS.any():
            oth2 = D.mnot(b128, ['S_stub-R', 'bounds_anchor']); E = farS & ~oth2
            xfr = rows_extreme(farS, 'min'); oxm = rows_extreme(oth2, 'min'); ok = ~np.isnan(xfr) & ~np.isnan(oxm)
            m['C_far'] = round(float(np.nanmax(oxm[ok] - xfr[ok])) / SS, 4) if ok.any() else None
            m['far_exposed_px2'] = round(float(E.sum()) / SS ** 2, 4)
            if E.any():
                lab, n, sz = components(E); m['far_exposed_components'] = int(n)
                att = E & ndi.binary_dilation(oth2, structure=np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]))
                ay, ax = np.nonzero(att); m['far_attach_len'] = round(float(max(np.ptp(ay), np.ptp(ax)) + 1) / SS, 3) if len(ay) else 0.0
                oxM = rows_extreme(oth2, 'max'); ey, ex = np.nonzero(E); m['far_exposed_behind_rear'] = int((ex > oxM[ey]).sum())
        for bn in [x for x in ('S_stub-L', 'S_stub-R', 'S_hood-tip', 'S_body', 'S_hood', 'S_visor') if x in r['bones']]:
            bb = D.bone(key, bn); sb = SETUP[bn]
            m[f'loc_{bn}'] = {'rf': round(bb[8] - sb.get('rotation', 0.0), 3), 'dx': round(bb[6] - sb.get('x', 0.0), 4), 'dy': round(bb[7] - sb.get('y', 0.0), 4),
                              'sx': round(bb[9] / sb.get('scaleX', 1.0), 4), 'sy': round(bb[10] / sb.get('scaleY', 1.0), 4), 'shy': round(bb[12] - sb.get('shearY', 0.0), 3)}
        # ---------------- eye (profile and LA)
        clip = r['clips'].get('S_visor-clip')
        if clip:
            pm, parea, pcx, pxmin = poly_mask(clip)
            m['opening_px2'] = round(parea, 3)
            vis64 = D.m(b64, ['S_visor'])
            m['E4_visor_a64_outside_clip_hires'] = int((vis64 & ~ndi.binary_dilation(pm, iterations=1)).sum())
            g = rgba.astype(int); cy_ = (g[..., 1] >= 150) & (g[..., 2] >= 150) & (g[..., 0] <= 110) & (a >= 128) & (top == D.sidx['S_visor'])
            if cy_.any():
                ey, ex = np.nonzero(cy_)
                m['E2_centroid_forward'] = round(float(pcx - ex.mean()) / SS, 4)
                m['E2_front_edge_gap'] = round(float(ex.min() - pxmin) / SS, 4)
                m['eye_hires_px2'] = round(float(cy_.sum()) / SS ** 2, 3)
            eyes = []
            for ph in [(0, 0), (6, 0), (0, 6), (6, 6), (3, 9)]:
                g1 = down(rgba, SS, ph); mm = (g1[..., 3] >= 128) & (g1[..., 1] >= 150) & (g1[..., 2] >= 150) & (g1[..., 0] <= 110)
                lab, n, sz = components(mm)
                if n == 0: eyes.append([0, 0, 0]); continue
                i = int(np.argmax(sz)) + 1; yy, xx = np.nonzero(lab == i); eyes.append([int(np.ptp(xx) + 1), int(np.ptp(yy) + 1), int(len(yy))])
            m['eye1x_full_composite'] = eyes
    res[key] = m
OUT.write_text(json.dumps(res))
print('poses', len(res))
