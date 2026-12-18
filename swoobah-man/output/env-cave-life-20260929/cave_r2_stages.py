"""cave_r2_stages.py -- r2 stages (imported by build-cave-life-r2.py; never run directly)."""
import sys, json, math, time, os, importlib.util
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

X = sys.modules['cave2']
C, M1, B2 = X.C, X.M1, X.B2
sys.modules['cave'] = C                                   # r1 stage helpers bind to the patched r1 namespace (r2 paths, r2 layers)
_s = importlib.util.spec_from_file_location('cave_stages_r1', X.WORK / 'cave_stages.py')
S1 = importlib.util.module_from_spec(_s); _s.loader.exec_module(S1)
BUILD, PROOF, STILLS, FRAMES = X.BUILD, X.PROOF, X.STILLS, X.FRAMES
NP, FPS, CHUNK = C.NPROOF, C.FPS, 60
u8, zoom, save_pair = S1.u8, S1.zoom, S1.save_pair
lab_of = C.lab_of


def with_r1(fn):
    """run fn() with the r1 layer functions + r1 E1 params restored (for must-fail controls), then put r2 back."""
    keep = {k: getattr(C, k) for k in X.R1}
    keepE, keepEV, keepSL, keepSE = [dict(e) for e in C.ERUPT], dict(C.EV), C.spark_list, C.spark_env
    try:
        for k, v in X.R1.items():
            setattr(C, k, v)
        C.ERUPT[:] = [dict(e) for e in X.R1P['ERUPT']]; C.EV.clear(); C.EV.update(X.R1P['EV'])
        C.spark_list, C.spark_env = X.R1_SPARK_LIST, X.R1_SPARK_ENV
        return fn()
    finally:
        for k, v in keep.items():
            setattr(C, k, v)
        C.ERUPT[:] = keepE; C.EV.clear(); C.EV.update(keepEV); C.spark_list, C.spark_env = keepSL, keepSE


def stage_poses():
    S1.stage_poses()                                                   # r1 pose set, now drawn by the r2 layers into proof-r2/
    cave = C.Cave('desktop')
    cave1 = with_r1(lambda: C.Cave('desktop'))
    res = {}
    # ---- rocks at the frames the reviewers named, r1 vs r2, 1x and x6, plus the naked plate and the swept underplate (rock hidden)
    for name, t in (('R-c', 2716.7), ('R-a', 1000.0), ('R-b', 2500.0)):
        A, A1 = cave.rocks[name], cave1.rocks[name]
        x0, y0, x1, y1 = A.roi
        I = cave.I
        new, pa = C.render_rock(A, t, I[y0:y1, x0:x1])
        old, _ = with_r1(lambda: C.render_rock(A1, t, I[A1.roi[1]:A1.roi[3], A1.roi[0]:A1.roi[2]]))
        oldfull = I.copy(); oldfull[A1.roi[1]:A1.roi[3], A1.roi[0]:A1.roi[2]] = old
        old = oldfull[y0:y1, x0:x1]
        hidden = np.where(A.hole[..., None], A.B, I[y0:y1, x0:x1])                   # diagnostic: rock hidden -> the underplate alone
        swept = np.zeros(A.hole.shape, bool)
        for tt in np.arange(0, A.P['period'], 50):
            swept |= C.render_rock(A, tt, I[y0:y1, x0:x1])[1] > 0.02
        sw = u8(hidden).copy(); sw[swept & ~(A.comp)] = (sw[swept & ~A.comp] * 0.5 + np.array([0, 90, 255]) * 0.5).astype(np.uint8)
        for tag, im in (('source', I[y0:y1, x0:x1]), ('r1', old), ('r2', new), ('naked-plate', A.B), ('underplate-rock-hidden', hidden)):
            save_pair(im, 'rock-%s-t%04d-%s' % (name, t, tag), 6)
        save_pair(sw, 'rock-%s-swept-footprint-blue-on-underplate' % name, 6)
        row = [zoom(u8(I[y0:y1, x0:x1]), 6), zoom(u8(old), 6), zoom(u8(new), 6), zoom(u8(hidden), 6)]
        W_ = sum(r.width for r in row) + 18; s = Image.new('RGB', (W_, row[0].height + 16), (10, 10, 12)); d = ImageDraw.Draw(s); x = 0
        for r, lab in zip(row, ('source', 'r1 (old ring stays)', 'r2', 'underplate, rock hidden')):
            s.paste(r, (x, 16)); d.text((x + 2, 2), lab, fill=(230, 230, 230)); x += r.width + 6
        s.save(PROOF / ('rock-%s-t%04d-source-r1-r2-underplate-x6.png' % (name, t)))
    # ---- plants: fE top orb r1 vs r2 at both extremes; per-stem apex timing sheet for fA and fB
    for name in ('fE', 'fA', 'fB'):
        A = cave.fungi.get(name) or cave.plume.fB
        A1 = cave1.fungi.get(name) or cave1.plume.fB
        tmax, tmin = S1.fungus_extremes(A)
        tiles = []
        for t in (tmax, tmin):
            under = np.where(A.hole[..., None], A.B, A.I)
            n2 = np.where(A.hole[..., None], C.render_fungus(A, t, under)[0], A.I)
            n1 = with_r1(lambda: np.where(A1.hole[..., None], C.render_fungus(A1, t, np.where(A1.hole[..., None], A1.B, A1.I))[0], A1.I))
            tiles += [n1, n2]
        row = [zoom(u8(A.I), 4)] + [zoom(u8(t_), 4) for t_ in tiles]
        W_ = sum(r.width for r in row) + 30; s = Image.new('RGB', (W_, row[0].height + 16), (10, 10, 12)); d = ImageDraw.Draw(s); x = 0
        for r, lab in zip(row, ('source', 'r1 ext+', 'r2 ext+', 'r1 ext-', 'r2 ext-')):
            s.paste(r, (x, 16)); d.text((x + 2, 2), lab, fill=(230, 230, 230)); x += r.width + 6
        s.save(PROOF / ('%s-source-r1-r2-extremes-x4.png' % name))
        # per-stem apex timing: the stem-top x offset over one period, model, per stem
        per = A.P['period']; ts = np.arange(0, per, per / 120)
        rows = {}
        for sid in range(1, A.n_stems + 1):
            m = (A.stem_id == sid) & A.core & (A.s >= 0.7 * A.s[(A.stem_id == sid) & A.core].max() if ((A.stem_id == sid) & A.core).any() else False)
            if m.sum() < 3:
                continue
            xs = [float(C.fungus_disp(A, t)[0][m].mean()) for t in ts]
            rows[sid] = {'px_top': int(m.sum()), 'apex_ms': round(float(ts[int(np.argmax(xs))]), 1), 'amp_px': round(float(max(xs)), 2),
                         'phase_rad': round(A.phases[sid], 3)}
        res[name] = {'stems': A.n_stems, 'rigid_pieces': len(A.pieces), 'per_stem_model_apex': rows}
    (BUILD / 'poses-r2-extra.json').write_text(json.dumps(res, indent=1), encoding='utf8')
    C.log('- %s poses r2 DONE: proof-r2/extremes.png, stills/, rock-*-source-r1-r2-underplate-x6.png, f*-source-r1-r2-extremes-x4.png' % time.strftime('%H:%M'))
    print(json.dumps(res, indent=1)[:2500])


def stage_frames(view):
    B2.globals2()
    amb = B2.Ambient2(view)
    cast = M1.Cast(view)
    pel = B2.Pellets(view, cast)
    cave = C.Cave(view)
    page = None
    if view == 'phone':
        gp = json.loads((C.LIGHT / 'build' / 'geometry-phone.json').read_text(encoding='utf8'))
        page = np.asarray(Image.open(C.LIGHT / 'build' / 'page-phone-noactors.png').convert('RGB')).copy()
        rect = gp['capture']['rect']; dpr = gp['capture']['dpr']
        ox, oy = int(round(rect[0] * dpr)), int(round(rect[1] * dpr))
    modes = ('full', 'reduced') if view == 'desktop' else ('full',)
    for mode in modes:
        (FRAMES / ('%s-%s' % (view, mode))).mkdir(parents=True, exist_ok=True)
    ew = C.erupt_window(view, C.ERUPT[0])
    ew = (max(0, ew[0]), max(0, ew[1]), ew[2], ew[3])
    for c0 in range(0, NP, CHUNK):
        marker = BUILD / 'chunks' / ('%s-%04d.npz' % (view, c0))
        marker.parent.mkdir(exist_ok=True)
        if marker.exists():
            continue
        t0 = time.time()
        L = {k: [] for k in ('own', 'rockop', 'erupt', 'occ', 'eb', 'guard')}
        for k in range(c0, min(NP, c0 + CHUNK)):
            C.stop_check('frames-r2/%s/k=%d' % (view, k))
            clock = k * 1000.0 / FPS
            ov = cast.overlay(k)
            board = amb.frame(clock)
            L['eb'].append(board[ew[1]:ew[3], ew[0]:ew[2]].copy())
            board2, own = cave.apply(board, clock)
            img = M1.composite(pel.apply(board2, k), ov)
            if page is not None:
                full = page.copy(); full[oy:oy + img.shape[0], ox:ox + img.shape[1]] = img; img = full
            Image.fromarray(img).save(FRAMES / ('%s-full' % view) / ('f%04d.png' % k), compress_level=1)
            if view == 'desktop':
                red = M1.composite(pel.apply(amb.frame(clock, reduced=True), k), ov)
                Image.fromarray(red).save(FRAMES / 'desktop-reduced' / ('f%04d.png' % k), compress_level=1)
            shadow, ring, layers = ov
            occ = (shadow > 0.002) | (ring > 0.002)
            for rgb, a, (dx, dy) in layers:
                h, w = a.shape
                ya, xa, yb, xb = max(0, dy), max(0, dx), min(occ.shape[0], dy + h), min(occ.shape[1], dx + w)
                if yb > ya and xb > xa:
                    occ[ya:yb, xa:xb] |= a[ya - dy:yb - dy, xa - dx:xb - dx] > 0.002
            ownu = own['rock'] | own['erupt'] | own['plume'] | own['fungi']
            L['own'].append(np.packbits(ownu)); L['rockop'].append(np.packbits(own['rock_opaque'])); L['erupt'].append(np.packbits(own['erupt']))
            L['occ'].append(np.packbits(occ)); L['guard'].append([cave.guard['px'], cave.guard['max_excess']])
        np.savez_compressed(marker, shape=np.array(occ.shape), ew=np.array(ew), **{k: np.array(v) for k, v in L.items()})
        print(view, 'chunk', c0, round(time.time() - t0, 1), 's', flush=True)
    C.log('- %s frames-r2 %s: %d frames%s' % (time.strftime('%H:%M'), view, NP, ' + reduced' if view == 'desktop' else ''))


def stage_encode():
    S1.stage_encode()
    # r1 -> r2 1:1 site comparison (both new-layer prototypes, same clock) for the reviewers
    d = FRAMES / 'r1-vs-r2'; d.mkdir(exist_ok=True)
    for k in range(NP):
        C.stop_check('encode-prep-r1r2/%d' % k)
        p = d / ('f%04d.png' % k)
        if p.exists():
            continue
        a = Image.open(C.WORK / 'frames-proof' / 'desktop-full' / ('f%04d.png' % k)).crop(C.SITE_CROP)
        b = Image.open(FRAMES / 'desktop-full' / ('f%04d.png' % k)).crop(C.SITE_CROP)
        s = Image.new('RGB', (a.width * 2 + 6, a.height), (14, 11, 18)); s.paste(a, (0, 0)); s.paste(b, (a.width + 6, 0))
        S1.label_bar(s, 'r1 prototype  |  r2 repair   1:1 desktop px').save(p, compress_level=1)
    out = PROOF / 'r1-vs-r2-site-1x.mp4'
    if not out.exists():
        M1.ffmpeg(['-framerate', str(FPS), '-i', str(d / 'f%04d.png')] + list(B2.ENC) + [str(out)])


def run(stage, view):
    if stage == 'poses':
        stage_poses()
    elif stage == 'frames':
        for v in ([view] if view else ['desktop', 'phone']):
            stage_frames(v)
    elif stage == 'encode':
        stage_encode()
    elif stage in ('checks', 'browser'):
        spec = importlib.util.spec_from_file_location('cave_r2_checks', X.WORK / 'cave_r2_checks.py')
        m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
        m.main() if stage == 'checks' else m.browser()
    else:
        raise SystemExit('unknown stage %s' % stage)
