"""cave_stages.py -- stages poses / frames / encode / checks for build-cave-life.py (imported by it; never run directly)."""
import sys, json, math, time, os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

C = sys.modules['cave']
M1, B2, R3M = C.M1, C.B2, C.R3M
WORK, BUILD, PROOF, STILLS, FRAMES = C.WORK, C.BUILD, C.PROOF, C.STILLS, C.FRAMES
MOT = C.MOT
FPS, NP = C.FPS, C.NPROOF
CHUNK = 60
lab_of = C.lab_of


def u8(a):
    return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)


def zoom(arr8, s):
    im = Image.fromarray(arr8)
    return im.resize((im.width * s, im.height * s), Image.NEAREST)


def save_pair(arr, name, s=6):
    a8 = u8(arr) if arr.dtype != np.uint8 else arr
    Image.fromarray(a8).save(STILLS / (name + '-1x.png'))
    zoom(a8, s).save(STILLS / (name + '-x%d.png' % s))
    return a8


# =================================================================== poses
def fungus_extremes(A):
    ts = np.arange(0, A.P['period'], A.P['period'] / 240.0)
    top = A.core & (A.s > 0.8)
    m = [float(C.fungus_disp(A, t)[0][top].mean()) for t in ts]
    return float(ts[int(np.argmax(m))]), float(ts[int(np.argmin(m))])


def cleanliness(out, A_I, a_rest, pa, plate, thr=0.35):
    """uncovered = source-alpha > 0.5 now alpha < 0.1; r = how much the uncovered pixels still look like the moved object (0 = plate/wall, 1 = object)."""
    unc = (a_rest > 0.5) & (pa < thr)
    if unc.sum() == 0:
        return {'uncovered_px': 0, 'r': None}
    Lo, Li, Lp = lab_of(out)[..., 0], lab_of(A_I)[..., 0], lab_of(plate)[..., 0]
    obj = float(np.median(Li[unc])); wall = float(np.median(Lp[unc])); now = float(np.median(Lo[unc]))
    r = (now - wall) / (obj - wall) if abs(obj - wall) > 1e-6 else 0.0
    return {'uncovered_px': int(unc.sum()), 'L_object_median': round(obj, 2), 'L_plate_median': round(wall, 2), 'L_emitted_median': round(now, 2),
            'r': round(r, 3)}


def stage_poses():
    STILLS.mkdir(parents=True, exist_ok=True)
    res = {}
    tiles = []
    cave = C.Cave('desktop')
    I = cave.I
    # ---- fungi (on the still board; plume at rest for fB)
    groups = dict(cave.fungi); groups['fB'] = cave.plume.fB
    for name, A in groups.items():
        C.stop_check('poses/%s' % name)
        x0, y0, x1, y1 = A.roi
        tmax, tmin = fungus_extremes(A)
        rows = []
        rest_under = A.B
        src = save_pair(A.I, '%s-source' % name)
        save_pair(A.B, '%s-naked-plate' % name)
        cut = np.concatenate([u8(A.F), u8(A.a)[..., None]], -1)
        Image.fromarray(cut, 'RGBA').save(STILLS / ('%s-cutout-rgba-1x.png' % name))
        res[name] = {'t_extreme_ms': [round(tmax, 1), round(tmin, 1)]}
        for tag, t in (('ext+', tmax), ('ext-', tmin)):
            if name == 'fB':
                win, _ = C.render_plume_site(cave.plume, t, cave.I[cave.plume.roi[1]:cave.plume.roi[3], cave.plume.roi[0]:cave.plume.roi[2]], plume_on=False)
                X0, Y0 = cave.plume.roi[:2]
                out = win[y0 - Y0:y1 - Y0, x0 - X0:x1 - X0]
                _, pa = C.render_fungus(A, t, A.B)
            else:
                under = np.where(A.hole[..., None], A.B, A.I)
                out, pa = C.render_fungus(A, t, under)
                out = np.where(A.hole[..., None], out, A.I)
            save_pair(out, '%s-%s' % (name, tag))
            cl = cleanliness(out, A.I, A.a, pa, A.B)
            # unrepaired control: the source itself left under the moved cutout
            bad, _ = C.render_fungus(A, t, A.I)
            bad = np.where(A.hole[..., None], bad, A.I)
            save_pair(bad, '%s-%s-CONTROL-unrepaired' % (name, tag))
            clb = cleanliness(bad, A.I, A.a, pa, A.B)
            res[name][tag] = {'clean': cl, 'control_unrepaired': clb}
            rows.append(out)
        tiles.append((name, [A.I, A.B, rows[0], rows[1]]))
    # ---- rocks (desktop + phone)
    for view in ('desktop', 'phone'):
        cv_ = cave if view == 'desktop' else C.Cave('phone')
        for name, A in cv_.rocks.items():
            C.stop_check('poses/%s/%s' % (name, view))
            P = A.P
            per = P['period']
            # extremes: deepest sink, highest bob, max tilt +/-
            w0 = P['phase']
            t_sink = ((math.pi / 2 - w0) % (2 * math.pi)) / (2 * math.pi) * per
            t_rise = ((3 * math.pi / 2 - w0) % (2 * math.pi)) / (2 * math.pi) * per
            t_tilt = ((math.pi / 2 - w0 - P['lead']) % (2 * math.pi)) / (2 * math.pi) * per
            tag0 = '%s-%s' % (name, view)
            s = 6 if view == 'desktop' else 2
            save_pair(A.I, tag0 + '-source', s)
            save_pair(A.B, tag0 + '-naked-plate', s)
            res[tag0] = {}
            outs = []
            for tag, t in (('sink', t_sink), ('rise', t_rise), ('tilt', t_tilt)):
                out, pa = C.render_rock(A, t, A.I)
                save_pair(out, '%s-%s' % (tag0, tag), s)
                cl = cleanliness(out, A.I, A.comp.astype(float), pa, A.B, thr=0.5)
                bad, pab = C.render_rock(A, t, A.I, plate=A.I)
                save_pair(bad, '%s-%s-CONTROL-unrepaired' % (tag0, tag), s)
                clb = cleanliness(bad, A.I, A.comp.astype(float), pa, A.B, thr=0.5)
                dy, th = C.rock_pose(A, t)
                res[tag0][tag] = {'t_ms': round(t, 1), 'dy_px': round(dy, 3), 'tilt_deg': round(math.degrees(th), 3), 'clean': cl, 'control_unrepaired': clb}
                outs.append(out)
            if view == 'desktop':
                tiles.append((tag0, [A.I, A.B, outs[0], outs[2]]))
    # ---- eruption E1 (desktop + phone) on the still board
    E = C.ERUPT[0]
    for view in ('desktop', 'phone'):
        cv_ = cave if view == 'desktop' else C.Cave('phone')
        x0, y0, x1, y1 = C.erupt_window(view, E)
        er = []
        for tag, u in (('growth', 450), ('tension', 1000), ('burst', 1110), ('apex', 1650), ('fade', 2250), ('end', 2650)):
            C.stop_check('poses/E1/%s' % tag)
            out = cv_.I.copy()
            cen = C.render_eruption(out, view, E['t0'] + u, cv_.lab)
            a8 = save_pair(out[y0:y1, x0:x1], 'E1-%s-%s-u%04d' % (view, tag, u), 6 if view == 'desktop' else 2)
            er.append(out[y0:y1, x0:x1])
            res.setdefault('E1-' + view, {})[tag] = {'u_ms': u, 'sparks_alive': len(cen)}
        if view == 'desktop':
            tiles.append(('E1', er[1:5]))
    # ---- plume P1
    Pm = cave.plume
    X0, Y0, X1, Y1 = Pm.roi
    save_pair(Pm.I, 'P1-source', 4)
    save_pair(Pm.W, 'P1-naked-wall-plate', 4)
    pl = []
    for t in (0.0, 600.0, 1200.0, 1800.0):
        win, al = C.render_plume_site(Pm, t, cave.I[Y0:Y1, X0:X1])
        save_pair(win, 'P1-t%04d' % t, 4)
        pl.append(win)
    tiles.append(('P1', [Pm.I, Pm.W, pl[1], pl[3]]))
    # ---- collage: every row = source | naked plate | pose A | pose B at x4 (eruption: tension | burst | apex | fade)
    rows = []
    for name, ims in tiles:
        s = 4
        ims8 = [zoom(u8(i), s) for i in ims]
        h = max(i.height for i in ims8); w = sum(i.width for i in ims8) + 8 * 4 + 150
        r = Image.new('RGB', (w, h), (12, 10, 14)); d = ImageDraw.Draw(r)
        d.text((4, 4), name, fill=(235, 235, 235))
        d.text((4, 18), 'src|plate|poseA|poseB' if name != 'E1' else 'tension|burst|apex|fade', fill=(170, 170, 170))
        x = 150
        for i in ims8:
            r.paste(i, (x, 0)); x += i.width + 8
        rows.append(r)
    W_ = max(r.width for r in rows); H_ = sum(r.height + 6 for r in rows)
    col = Image.new('RGB', (W_, H_), (0, 0, 0)); y = 0
    for r in rows:
        col.paste(r, (0, y)); y += r.height + 6
    col.save(PROOF / 'extremes.png')
    (BUILD / 'poses.json').write_text(json.dumps(res, indent=1), encoding='utf8')
    C.log('- %s poses DONE: proof/extremes.png + proof/stills/ (1x and zoomed; source, naked plate, poses, unrepaired controls); build/poses.json'
          % time.strftime('%H:%M'))
    print(json.dumps(res, indent=1)[:3000])


# =================================================================== frames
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
    E = C.ERUPT[0]
    ew = C.erupt_window(view, E)
    for c0 in range(0, NP, CHUNK):
        marker = BUILD / 'chunks' / ('%s-%04d.npz' % (view, c0))
        marker.parent.mkdir(exist_ok=True)
        if marker.exists():
            continue
        t0 = time.time()
        own_l, occ_l, eb_l = [], [], []
        for k in range(c0, min(NP, c0 + CHUNK)):
            C.stop_check('frames/%s/k=%d' % (view, k))
            clock = k * 1000.0 / FPS
            ov = cast.overlay(k)
            board = amb.frame(clock)
            x0, y0, x1, y1 = ew
            eb_l.append(board[y0:y1, x0:x1].copy())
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
            own_l.append(np.packbits(own)); occ_l.append(np.packbits(occ))
        np.savez_compressed(marker, own=np.array(own_l), occ=np.array(occ_l), eb=np.array(eb_l), shape=np.array(own.shape), ew=np.array(ew))
        print(view, 'chunk', c0, round(time.time() - t0, 1), 's', flush=True)
    C.log('- %s frames %s: %d frames (clock 0-%d ms)%s' % (time.strftime('%H:%M'), view, NP, (NP - 1) * 1000 // FPS,
                                                            ' + reduced' if view == 'desktop' else ''))


# =================================================================== encode
def label_bar(img, text, h=18):
    bar = Image.new('RGB', (img.width, h), (18, 14, 20)); d = ImageDraw.Draw(bar); d.text((4, 3), text, fill=(235, 225, 210))
    out = Image.new('RGB', (img.width, img.height + h)); out.paste(bar, (0, 0)); out.paste(img, (0, h))
    return out


def stage_encode():
    enc = list(B2.ENC)
    vids = [('desktop-5s.mp4', FRAMES / 'desktop-full'), ('reduced-5s.mp4', FRAMES / 'desktop-reduced'), ('phone-5s.mp4', FRAMES / 'phone-full')]
    # fixed crop at the phone CSS scale (390 CSS px wide) and the 1:1 current-vs-new site
    fx0, fy0, fx1, fy1 = C.FIXED_CROP
    cw, ch = int(round((fx1 - fx0) * C.CSS_SCALE)) // 2 * 2, int(round((fy1 - fy0) * C.CSS_SCALE)) // 2 * 2
    d_fc = FRAMES / 'fixed-crop'; d_fc.mkdir(exist_ok=True)
    d_sb = FRAMES / 'current-vs-new'; d_sb.mkdir(exist_ok=True)
    sx0, sy0, sx1, sy1 = C.SITE_CROP
    for k in range(NP):
        C.stop_check('encode-prep/%d' % k)
        p1, p2 = d_fc / ('f%04d.png' % k), d_sb / ('f%04d.png' % k)
        if p1.exists() and p2.exists():
            continue
        new = Image.open(FRAMES / 'desktop-full' / ('f%04d.png' % k))
        c = new.crop(C.FIXED_CROP).resize((cw, ch), Image.LANCZOS)
        label_bar(c, 'FIXED PREVIEW CROP - not a follow camera - phone CSS scale').save(p1, compress_level=1)
        old = Image.open(MOT / 'frames-r3' / 'desktop-full' / ('f%04d.png' % k)).crop(C.SITE_CROP)
        nw = new.crop(C.SITE_CROP)
        s = Image.new('RGB', (old.width * 2 + 6, old.height), (14, 11, 18)); s.paste(old, (0, 0)); s.paste(nw, (old.width + 6, 0))
        label_bar(s, 'CURRENT (r3 approved)  |  NEW (cave life)   1:1 desktop px').save(p2, compress_level=1)
    vids += [('fixed-crop-5s.mp4', d_fc), ('current-vs-new-pool-or-site.mp4', d_sb)]
    for name, d in vids:
        C.stop_check('encode/%s' % name)
        out = PROOF / name
        if out.exists():
            continue
        n = len(list(d.glob('f*.png')))
        if n != NP:
            print('skip', name, n); continue
        M1.ffmpeg(['-framerate', str(FPS), '-i', str(d / 'f%04d.png')] + enc + [str(out)])
        print('encoded', name, os.path.getsize(out))
    C.log('- %s encode: %s' % (time.strftime('%H:%M'), ' '.join(enc)))


# =================================================================== checks
def main_checks():
    import cave_checks
    return cave_checks


def run(stage, view):
    if stage == 'poses':
        stage_poses()
    elif stage == 'frames':
        for v in ([view] if view else ['desktop', 'phone']):
            stage_frames(v)
    elif stage == 'encode':
        stage_encode()
    elif stage == 'checks':
        import importlib.util
        spec = importlib.util.spec_from_file_location('cave_checks', WORK / 'cave_checks.py')
        m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); m.main()
    elif stage == 'addenda':
        import importlib.util
        spec = importlib.util.spec_from_file_location('cave_addenda', WORK / 'cave_addenda.py')
        m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); m.main()
    else:
        raise SystemExit('unknown stage %s' % stage)
