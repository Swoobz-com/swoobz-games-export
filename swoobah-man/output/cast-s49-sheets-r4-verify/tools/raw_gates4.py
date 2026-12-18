"""gateotty s49 r4 verify (raw_gates.py with ONLY the job tags re-pointed: thief-new = r4 poses of the changed records, thief-r3ctl = the r3 poses of the same records; cyan dropped, its json is byte-identical): gate text v5 on MY raw renders (render_s49r3.mjs: RAW export json, stock pose(), no bone written, SS 12 hi-res px
per game px) of every NEW pose (thief 224, cyan 119 + rest) and the r2 D4 pose (control).
G5-1 islands  8-components of the composite alpha other than the largest: a>=64 always counts; an a>=128 island counts only if it is also
              separate at a>=64 or covers >= 9 hi-res px (r3b ruling a)
X1 holes      enclosed background of the a>=128 mask, largest, game px^2 (<= 0.5)
X4 ground     thief: lowest a>=64 row below the root line (game px, <= 0.40); cyan: the same (hem never > 0.40 below)
X5 clip       composite a>=26 outside the SHEET cell box (thief x +-26.18, up 49.09, down 1.64; cyan x +-26.18, up 56.45, down 0.82 game px)
G5-3 cut edge STRAIGHT runs (line RMS <= 1 hi-res px, extent >= 2 game px) of COMP-hidden soft texels (flag 8: texel alpha x slot alpha x
              transmittance >= 26/255 never reached in rest + every idle cell of the view) on the a>=128 outline; the run's owning slot = the
              top slot; R11 rim = median over outline px of L(edge) - L(inside at EDT depth k) (Rec.709 luma, straight RGB; inside px must share
              the top slot), run vs the rest of that slot's silhouette outline (> 36 hi-res px = 3 game px from the run). DEFECT iff
              median(rest) - median(run) > 10 at k = 5 (k = 6 reported). Swapped attachments (no rest reference) are INCLUDED (every texel
              hidden, the literal G5-2) and tagged.
X6            thief: visor slot a>=64 px outside its clip polygon (dilated 1 hi-res px), every view with a clip; cyan: pupil off eye,
              eye off dome (body | bottom-wave | body-skirt), mouth off dome, a>=64 and a>=128
X7 / X9       side: any S_stub-R pixel / attachment; any hood-34-notip / visor-34 attachment
X8            side tip P (hood-tip right-most minus the rest of the figure, row-wise), <= 5.0
X10 A7 W3     side poses with an exposed near stub: my r3c a7_w3.judge (imported)
usage: python raw_gates.py <scratch> <out json>"""
import json, sys, importlib.util
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
HERE = Path(__file__).parent; sys.path.insert(0, str(HERE)); from vlib import RD, components, rows_extreme
spec = importlib.util.spec_from_file_location('a7', HERE / 'a7_judge.py'); A7 = importlib.util.module_from_spec(spec); spec.loader.exec_module(A7)
S = Path(sys.argv[1]); OUT = Path(sys.argv[2]); EI = np.ones((3, 3), bool); SS = 12
IDX = json.loads((S / 'jobs' / 'index.json').read_text())
luma = lambda rgb: 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
PH = [(x, y) for x in (0, 3, 6, 9) for y in (0, 3, 6, 9)]
def peak1x(m):
    pk = 0.0
    for px, py in PH:
        sub = m[py:, px:].astype(np.float32); h2, w2 = sub.shape[0] // SS, sub.shape[1] // SS
        pk = max(pk, float(sub[:h2 * SS, :w2 * SS].reshape(h2, SS, w2, SS).mean((1, 3)).max()))
    return pk
def islands(a):
    out = []
    l64, n64, s64 = components(a >= 64); main64 = int(np.argmax(s64)) + 1 if n64 else 0
    for i in range(1, n64 + 1):
        if i == main64: continue
        m = l64 == i; out.append({'th': 64, 'hires_px': int(m.sum()), 'max_a': int(a[m].max()), 'counts': True})
    l128, n128, s128 = components(a >= 128)
    if n128 > 1:
        main = int(np.argmax(s128)) + 1
        for i in range(1, n128 + 1):
            if i == main: continue
            m = l128 == i; sep64 = bool((l64[m] != main64).all())
            out.append({'th': 128, 'hires_px': int(m.sum()), 'max_a': int(a[m].max()), 'separate_at_64': sep64, 'counts': sep64 or int(m.sum()) >= 9})
    return out
def straight(lab, i):
    ys, xs = np.nonzero(lab == i)
    if len(xs) < 2 * SS: return None
    P = np.stack([xs, ys], 1).astype(float); P -= P.mean(0); u, s, vt = np.linalg.svd(P, full_matrices=False)
    ext = np.ptp(P @ vt[0]) / SS; rms = s[1] / np.sqrt(len(P)) / SS
    return (ext, rms) if ext >= 2.0 and rms <= 1.0 / SS else None
def rim(L, sil, topm, run, k):
    dist = ndi.distance_transform_edt(sil_region := topm)
    ring = topm & (dist >= k - 0.5) & (dist < k + 0.5)
    if not ring.any(): return None, None
    _, idx = ndi.distance_transform_edt(~ring, return_indices=True)
    edge = sil & topm; ey, ex = np.nonzero(edge)
    c = np.full(L.shape, np.nan, np.float32); c[ey, ex] = L[ey, ex] - L[idx[0][ey, ex], idx[1][ey, ex]]
    far = ~ndi.binary_dilation(run, iterations=36)
    rv, ov = c[run & edge], c[edge & far]; rv, ov = rv[~np.isnan(rv)], ov[~np.isnan(ov)]
    if not rv.size or not ov.size: return None, None
    return float(np.median(rv)), float(np.median(ov))
def cut_runs(D, key, rgba, rest_att):
    a = rgba[..., 3]; b128, b64, top, fl = D.bits(key); mk = a >= 128; sil = mk & ~ndi.binary_erosion(mk, structure=EI)
    r = D.rec[key]; sw = {s for s, v in r['atts'].items() if s in D.sidx and rest_att.get(s) != v}
    outl = sil & ((fl & 8) > 0); lab, n = ndi.label(outl, structure=EI); L = luma(rgba.astype(np.float32)); runs = []
    for i in range(1, n + 1):
        st = straight(lab, i)
        if not st: continue
        run = lab == i; t = top[run]; t = t[t >= 0]
        if not len(t): continue
        sidx = int(np.bincount(t).argmax()); slot = D.slots[sidx]; topm = top == sidx
        r5, o5 = rim(L, sil, topm, run, 5); r6, o6 = rim(L, sil, topm, run, 6)
        ys, xs = np.nonzero(run)
        d5 = None if r5 is None else round(o5 - r5, 1); d6 = None if r6 is None else round(o6 - r6, 1)
        runs.append({'slot': slot, 'att': r['atts'].get(slot), 'swapped': slot in sw, 'len': round(st[0], 2), 'rms': round(st[1], 3),
                     'xy_game': [round((xs.mean() - D.RX) / SS, 1), round((D.RY - ys.mean()) / SS, 1)],
                     'rim_run_k5': None if r5 is None else round(r5, 1), 'rim_rest_k5': None if o5 is None else round(o5, 1), 'drop_k5': d5, 'drop_k6': d6,
                     'DEFECT': bool(d5 is not None and d5 > 10), 'DEFECT_k6': bool(d6 is not None and d6 > 10)})
    return runs
def poly(D, verts):
    pts = [D.to_img(verts[i], verts[i + 1]) for i in range(0, len(verts), 2)]
    im = Image.new('L', (D.W, D.H), 0); ImageDraw.Draw(im).polygon(pts, fill=1); return np.asarray(im) > 0
def common(D, key, rgba, box):
    a = rgba[..., 3]; m = {}
    ys = np.nonzero((a >= 64).any(1))[0]; m['ground_below_a64_game_px'] = round((ys.max() + 1 - D.RY) / SS, 4)
    m['islands'] = islands(a); m['island_defects'] = sum(1 for x in m['islands'] if x['counts'])
    mk = a >= 128; hl = ndi.binary_fill_holes(mk) & ~mk; lab, n = ndi.label(hl)
    m['hole_max_game_px2'] = round(float(ndi.sum(hl, lab, range(1, n + 1)).max()) / SS ** 2, 4) if n else 0.0
    o = a >= 26; x0, x1 = int(round(D.RX + box[0] * SS)), int(round(D.RX + box[1] * SS)); y0, y1 = int(round(D.RY - box[2] * SS)), int(round(D.RY + box[3] * SS))
    o[max(0, y0):y1, max(0, x0):x1] = False; m['clip_game_px2'] = round(float(o.sum()) / SS ** 2, 4)
    r128 = np.nonzero((a >= 128).any(1))[0]; m['height_a128'] = round((r128.max() - r128.min() + 1) / SS, 3); m['top_a128'] = round((D.RY - r128.min()) / SS, 3)
    return m
res = {'thief': {}, 'r3ctl': {}}
_rt = RD(S / 'r' / 'thief-rest'); REST_ATTS = {r['skin']: r['atts'] for r in _rt.rec.values()}
REST_ATTS_C = {}
print('rest atts thief', {k: len(v) for k, v in REST_ATTS.items()})
G = 2.444444
BOXT = (-64 / G, 64 / G, 120 / G, 4 / G); BOXC = (-64 / G, 64 / G, 138 / G, 2 / G)
for tag, fig, box in (('thief-new', 'thief', BOXT), ('thief-r3ctl', 'thief', BOXT)):
    D = RD(S / 'r' / tag)
    rest = IDX['restT'] if fig == 'thief' else IDX['restC']
    Dref = D if fig == 'cyan' else None
    for key, r in D.rec.items():
        rgba = D.rgba(key); m = common(D, key, rgba, box); m['skin'] = r['skin']
        m['atts'] = {k: v for k, v in r['atts'].items() if any(t in k for t in ('hood', 'visor', 'stub', 'mouth'))}
        b128, b64, top, fl = D.bits(key)
        if fig == 'thief':
            ra = REST_ATTS[r['skin']]
            m['cut_runs'] = cut_runs(D, key, rgba, ra); m['cut_defects'] = [x for x in m['cut_runs'] if x['DEFECT']]
            viol = {}
            for vs, cs in (('F_visor', 'F_visor-clip'), ('S_visor', 'S_visor-clip')):
                if cs in r['clips'] and vs in D.sidx:
                    pm = ndi.binary_dilation(poly(D, r['clips'][cs]), iterations=1); v = D.m(b64, [vs])
                    viol[vs] = int((v & ~pm).sum())
            m['X6_visor_outside_clip_hires'] = viol
            if r['skin'] == 'side':
                m['X7_far_arm_px'] = int(D.m(b128, ['S_stub-R']).sum()) + int(D.m(b64, ['S_stub-R']).sum()); m['X7_far_att'] = r['atts'].get('S_stub-R')
                m['X9_34_atts'] = [v for v in r['atts'].values() if v in ('hood-34-notip', 'visor-34')]
                tip = D.m(b128, ['S_hood-tip']); oth = D.mnot(b128, ['S_hood-tip', 'bounds_anchor'])
                if tip.any():
                    xt, xo = rows_extreme(tip, 'max'), rows_extreme(oth, 'max'); ok = ~np.isnan(xt) & ~np.isnan(xo)
                    m['X8_tip_P'] = round(float(np.nanmax(xt[ok] - xo[ok])) / SS, 3) if ok.any() else None
                near, figm = D.m(b128, ['S_stub-L']), D.mnot(b128, ['S_stub-L', 'S_stub-R', 'bounds_anchor'])
                vis = near & (top == D.sidx['S_stub-L'])
                if (near & ~figm).any(): m['X10_A7'] = A7.judge(near.copy(), figm.copy(), vis.copy())
        else:
            if r['skin'] != 'back':
                for t, b in (('128', b128), ('64', b64)):
                    pup, eye, dome = D.m(b, ['pupil-L', 'pupil-R']), D.m(b, ['eye-L', 'eye-R']), D.m(b, ['body', 'bottom-wave', 'body-skirt'])
                    m[f'pupil_off_eye_{t}_hires'] = int((pup & ~eye).sum()); m[f'eye_off_dome_{t}_hires'] = int((eye & ~dome).sum())
                    m[f'mouth_off_dome_{t}_hires'] = int((D.m(b, ['mouth']) & ~dome).sum())
            mb = r['bones'].get('mouth'); m['mouth_scale'] = [round(mb[9], 4), round(mb[10], 4)] if mb else None
            m['mouth_att'] = r['atts'].get('mouth')
            m['cut_runs'] = cut_runs(D, key, rgba, REST_ATTS_C[r['skin']]); m['cut_defects'] = [x for x in m['cut_runs'] if x['DEFECT']]
        res['r3ctl' if tag == 'thief-r3ctl' else fig][key] = m
OUT.write_text(json.dumps(res, indent=0, default=lambda o: o.item() if hasattr(o, 'item') else str(o)))
