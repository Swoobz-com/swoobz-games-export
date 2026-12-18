"""validation-5s/render-validation.py -- compose the FROZEN isolated-r3 candidate into a 5 s validation set (codotty, 2026-09-29).

    set PYTHONDONTWRITEBYTECODE=1, then  python validation-5s/render-validation.py [hash] [frames] [encode] [details] [replay] [verify]

A render/encode ADAPTER only: it imports isolated-r3/build-isolated-r3.py unchanged, calls its install3(), and composes exactly as the
r2/r3 preview pipeline does (r3 ambient + r3 sparks -> candidate layers -> r3 pellets -> r1 cast composite). No parameter, mask, plate
or threshold is changed; no candidate asset stage is run. All output under validation-5s/.
"""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
import json, time, hashlib, importlib.util, subprocess
from pathlib import Path
import numpy as np
from PIL import Image

VAL = Path(__file__).resolve().parent
WORK = VAL.parent
GAME = WORK.parents[1]
OUT = GAME / 'output'
LOGF = VAL / 'VALIDATION-BUILD-LOG.md'
NF, FPS = 300, 60
STOPS = [WORK / 'STOP', OUT / 'env-motion-20260929' / 'STOP', OUT / 'perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt']


def vlog(msg):
    with open(LOGF, 'a', encoding='utf8') as f:
        f.write(msg.rstrip() + '\n')


def md5(p):
    return hashlib.md5(Path(p).read_bytes()).hexdigest()


def deps():
    L = []
    L += [WORK / 'isolated-r3' / 'build-isolated-r3.py', WORK / 'build-cave-life-r2.py', WORK / 'build-cave-life.py', WORK / 'build-r2' / 'e1-site.json']
    L += sorted((WORK / 'isolated-r3' / 'masks').glob('*')) + sorted((WORK / 'isolated-r3' / 'plates').glob('*')) + [WORK / 'isolated-r3' / 'asset-manifest.json']
    M = OUT / 'env-motion-20260929'
    L += [M / 'build-motion-preview.py', M / 'build-motion-preview-r2.py', M / 'build-motion-preview-r3.py', M / 'build-r3' / 'phases-r3.json',
          M / 'build-r3' / 'pellet-schedule-r3.json', M / 'build-r3' / 'hot-desktop.npy', M / 'build-r3' / 'hot-phone.npy']
    Lt = OUT / 'env-light-20260928'
    L += [Lt / 'build-light-compare.py', Lt / 'build-light-compare-r2.py', Lt / 'build-light-compare-r3.py']
    for v in ('desktop', 'phone'):
        L += [Lt / 'img-r3' / ('board-%s-C.png' % v), Lt / 'build-r3' / ('masks-%s.npz' % v), Lt / 'build-r3' / ('figures-%s.npz' % v),
              Lt / 'build' / ('geometry-%s.json' % v), Lt / 'build' / ('pellets-%s.npz' % v), Lt / 'build-r3' / ('masks-%s.npz' % v)]
    L += [Lt / 'build' / 'page-phone-noactors.png', OUT / 'cast-s49-sheets-r4' / 'sheets.json', OUT / 'cast-s49-sheets-r4' / 'tools' / 's49_sim.py']
    sh = json.loads((OUT / 'cast-s49-sheets-r4' / 'sheets.json').read_text(encoding='utf8'))
    files = set()
    def walk(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k == 'file' and isinstance(v, str):
                    files.add(v)
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk(sh)
    L += [OUT / 'cast-s49-sheets-r4' / f for f in sorted(files)]
    L += [GAME / 'js' / 'xlplay.js', GAME / 'js' / 'boardxl.js', GAME / 'js' / 'boardxl-map.js', Path(__file__)]
    seen, out = set(), []
    for p in L:
        if p not in seen and p.exists():
            seen.add(p); out.append(p)
    return out


def hash_all():
    return {p.relative_to(GAME).as_posix(): md5(p) for p in deps()}


def candidate_hash(h):
    keys = [k for k in sorted(h) if not k.startswith('js/')]
    return hashlib.md5(''.join(k + h[k] for k in keys).encode()).hexdigest()


class Stop(Exception):
    pass


def stop_check(where):
    hit = [str(p) for p in STOPS if p.exists()]
    if hit:
        vlog('- STOP at %s (%s): %s. Resume = rerun the same command; finished chunks are skipped.' % (where, time.strftime('%H:%M:%S'), hit[0]))
        raise Stop(hit[0])


# ------------------------------------------------------------------ import the frozen candidate, then redirect every output global
_H0 = None


def load_candidate():
    global _H0
    _H0 = hash_all()
    argv = list(sys.argv); sys.argv = ['x']
    spec = importlib.util.spec_from_file_location('iso3', WORK / 'isolated-r3' / 'build-isolated-r3.py')
    I3 = importlib.util.module_from_spec(spec); sys.modules['iso3'] = I3; spec.loader.exec_module(I3)
    sys.argv = argv
    X, C, M1, B2 = I3.X, I3.C, I3.M1, I3.B2
    reuse = VAL / 'reuse'; reuse.mkdir(exist_ok=True)
    for mod in (B2, M1):
        mod.BUILD = mod.FRAMES = mod.VIDEO = mod.IMGD = reuse
        mod.LOG = reuse / 'reused-helpers.log'
    for mod in (X, C):
        for k in ('BUILD', 'MASKS', 'PLATES', 'PROOF', 'FRAMES', 'STILLS'):
            setattr(mod, k, reuse)
    I3.EVD = reuse
    C.LOG = LOGF
    M1.STOPS = STOPS; C.STOPS = STOPS
    I3.install3()
    return I3


def stage_frames(I3, view, H):
    C, M1, B2 = I3.C, I3.M1, I3.B2
    ch = candidate_hash(H)[:10]
    B2.globals2()
    amb = B2.Ambient2(view); cast = M1.Cast(view); pel = B2.Pellets(view, cast); cave = C.Cave(view)
    page = None
    if view == 'phone':
        gp = json.loads((C.LIGHT / 'build' / 'geometry-phone.json').read_text(encoding='utf8'))
        page = np.asarray(Image.open(C.LIGHT / 'build' / 'page-phone-noactors.png').convert('RGB')).copy()
        rect = gp['capture']['rect']; dpr = gp['capture']['dpr']
        ox, oy = int(round(rect[0] * dpr)), int(round(rect[1] * dpr))
    for mode in ('full', 'reduced'):
        (VAL / 'frames' / ('%s-%s' % (view, mode))).mkdir(parents=True, exist_ok=True)
    (VAL / 'chunks').mkdir(exist_ok=True)
    for c0 in range(0, NF, 60):
        mk = VAL / 'chunks' / ('%s-%04d-%s.json' % (view, c0, ch))
        if mk.exists():
            continue
        t0 = time.time(); hs = {}; guards = []
        for k in range(c0, min(NF, c0 + 60)):
            stop_check('frames/%s/k=%d' % (view, k))
            clock = k * 1000.0 / FPS
            ov = cast.overlay(k)
            board = amb.frame(clock)
            b2, own = cave.apply(board, clock)
            guards.append(dict(cave.hot_fix, k=k))
            for mode, bd in (('full', b2), ('reduced', amb.frame(clock, reduced=True))):
                img = M1.composite(pel.apply(bd, k), ov)
                if page is not None:
                    full = page.copy(); full[oy:oy + img.shape[0], ox:ox + img.shape[1]] = img; img = full
                p = VAL / 'frames' / ('%s-%s' % (view, mode)) / ('f%04d.png' % k)
                Image.fromarray(img).save(p, compress_level=1)
                hs['%s/f%04d' % (mode, k)] = hashlib.md5(img.tobytes()).hexdigest()
        mk.write_text(json.dumps({'view': view, 'k0': c0, 'candidate_hash': candidate_hash(H), 's': round(time.time() - t0, 1), 'pixel_md5': hs,
                                  'hotspot_guard': guards}, indent=0), encoding='utf8')
        print(view, c0, round(time.time() - t0, 1), flush=True)
    vlog('- %s frames %s: 300 full + 300 reduced PNG (chunk markers keyed by candidate hash %s)' % (time.strftime('%H:%M'), view, ch))


def ffmpeg(args):
    p = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y'] + args)
    try:
        while p.poll() is None:
            try:
                p.wait(timeout=5)
            except subprocess.TimeoutExpired:
                if any(s.exists() for s in STOPS):
                    p.kill(); p.wait(); raise Stop('STOP during ffmpeg')
    finally:
        if p.poll() is None:
            p.kill(); p.wait()
    if p.returncode != 0:
        raise RuntimeError('ffmpeg rc %s' % p.returncode)


FIXED = (996, 40, 1360, 440)
CSS = 3.2157 / 3.0


def stage_encode(I3):
    enc = list(I3.B2.ENC)
    cw, chh = int(round((FIXED[2] - FIXED[0]) * CSS)) // 2 * 2, int(round((FIXED[3] - FIXED[1]) * CSS)) // 2 * 2
    for mode in ('full', 'reduced'):
        d = VAL / 'frames' / ('fixed-crop-%s' % mode); d.mkdir(parents=True, exist_ok=True)
        for k in range(NF):
            p = d / ('f%04d.png' % k)
            if not p.exists():
                if k % 60 == 0:
                    stop_check('crop/%s/%d' % (mode, k))
                Image.open(VAL / 'frames' / ('desktop-%s' % mode) / ('f%04d.png' % k)).crop(FIXED).resize((cw, chh), Image.LANCZOS).save(p, compress_level=1)
    (VAL / 'video').mkdir(exist_ok=True)
    for view in ('desktop', 'phone', 'fixed-crop'):
        for mode in ('full', 'reduced'):
            stop_check('encode/%s-%s' % (view, mode))
            out = VAL / 'video' / ('%s-%s.mp4' % (view, mode))
            if out.exists():
                continue
            d = VAL / 'frames' / ('%s-%s' % (view, mode))
            if len(list(d.glob('f*.png'))) != NF:
                vlog('- encode SKIPPED %s-%s: frames incomplete' % (view, mode)); continue
            ffmpeg(['-framerate', str(FPS), '-i', str(d / 'f%04d.png')] + enc + [str(out)])
    vlog('- %s encode: 6 MP4 in video/ with the r3 recipe: %s' % (time.strftime('%H:%M'), ' '.join(enc)))
    return enc, (cw, chh)


DETAILS = {'fE-root-orb': (26, 530, 148, 672), 'P1-steam': (1302, 36, 1356, 110)}


def stage_details(I3):
    """cut from the ENCODED desktop-full.mp4: the crop is decoded and scaled x3 nearest, then re-encoded with the same recipe."""
    enc = list(I3.B2.ENC)
    vf_i = enc.index('-vf')
    for name, (x0, y0, x1, y1) in DETAILS.items():
        stop_check('details/%s' % name)
        out = VAL / 'video' / ('detail-%s-from-desktop-full-x3-nearest.mp4' % name)
        if out.exists():
            continue
        w, h = (x1 - x0), (y1 - y0)
        e2 = list(enc)
        e2[vf_i + 1] = ('scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24,crop=%d:%d:%d:%d,scale=%d:%d:flags=neighbor,' % (w, h, x0, y0, w * 3, h * 3)) + enc[vf_i + 1]
        ffmpeg(['-i', str(VAL / 'video' / 'desktop-full.mp4')] + e2 + [str(out)])
    vlog('- %s details: 2 clips cut from video/desktop-full.mp4 (x3 nearest): %s' % (time.strftime('%H:%M'), json.dumps(DETAILS)))


def stage_replay(I3, H):
    """fresh re-render of sample frames in a new process state -> pixel md5 must equal the saved frames (determinism)."""
    C, M1, B2 = I3.C, I3.M1, I3.B2
    res = {}
    for view in ('desktop', 'phone'):
        B2.globals2()
        amb = B2.Ambient2(view); cast = M1.Cast(view); pel = B2.Pellets(view, cast); cave = C.Cave(view)
        page = None
        if view == 'phone':
            gp = json.loads((C.LIGHT / 'build' / 'geometry-phone.json').read_text(encoding='utf8'))
            page = np.asarray(Image.open(C.LIGHT / 'build' / 'page-phone-noactors.png').convert('RGB')).copy()
            rect = gp['capture']['rect']; dpr = gp['capture']['dpr']
            ox, oy = int(round(rect[0] * dpr)), int(round(rect[1] * dpr))
        for k in (0, 150, 299):
            stop_check('replay/%s/%d' % (view, k))
            clock = k * 1000.0 / FPS
            b2, _ = cave.apply(amb.frame(clock), clock)
            img = M1.composite(pel.apply(b2, k), cast.overlay(k))
            if page is not None:
                full = page.copy(); full[oy:oy + img.shape[0], ox:ox + img.shape[1]] = img; img = full
            saved = np.asarray(Image.open(VAL / 'frames' / ('%s-full' % view) / ('f%04d.png' % k)).convert('RGB'))
            res['%s/f%04d' % (view, k)] = {'replay_md5': hashlib.md5(img.tobytes()).hexdigest(), 'saved_md5': hashlib.md5(saved.tobytes()).hexdigest(),
                                           'identical': bool(np.array_equal(img, saved))}
    # the in-memory candidate assets equal the saved isolated-r3 masks (no asset stage re-run)
    cave = C.Cave('desktop')
    groups = dict(cave.fungi); groups['fB'] = cave.plume.fB
    for name, A in groups.items():
        z = np.load(WORK / 'isolated-r3' / 'masks' / ('%s.npz' % name))
        res['assets/%s' % name] = {k: bool(np.array_equal(getattr(A, k2), z[k])) if getattr(A, k2).dtype == bool else bool(np.allclose(getattr(A, k2), z[k], atol=1e-6))
                                   for k, k2 in (('a', 'a'), ('s', 's'), ('anchors', 'anchors'), ('stem_anchor', 'stem_anchor'))}
    (VAL / 'replay.json').write_text(json.dumps(res, indent=1), encoding='utf8')
    vlog('- %s replay: %s' % (time.strftime('%H:%M'), json.dumps({k: (v['identical'] if 'identical' in v else all(v.values())) for k, v in res.items()})))
    print(json.dumps(res, indent=1))


def decode(path, W, H):
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(path), '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24',
           '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    try:
        while True:
            b = p.stdout.read(W * H * 3)
            if len(b) < W * H * 3:
                break
            yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
    finally:
        p.stdout.close()
        if p.poll() is None:
            p.kill()
        p.wait()


def stage_verify(I3, H, enc, crop_wh):
    """producer-side facts only (no pass/fail on acceptance): frame counts, tags, decoded-vs-PNG error, hashes before/after."""
    v = {}
    for f in sorted((VAL / 'video').glob('*.mp4')):
        o = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries',
                            'stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,nb_read_frames,color_range,color_space,color_transfer,color_primaries',
                            '-of', 'json', str(f)], capture_output=True, text=True)
        st = json.loads(o.stdout)['streams'][0]
        kf = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-skip_frame', 'nokey', '-count_frames', '-show_entries',
                             'stream=nb_read_frames', '-of', 'csv=p=0', str(f)], capture_output=True, text=True).stdout.strip()
        st['keyframes'] = kf
        st['md5'] = md5(f); st['bytes'] = f.stat().st_size
        v[f.name] = st
    dec = {}
    for view, (W, Hh) in (('desktop', (1568, 846)), ('phone', (1170, 2532)), ('fixed-crop', crop_wh)):
        for mode in ('full', 'reduced'):
            stop_check('verify/%s-%s' % (view, mode))
            mx, mean, n = 0, 0.0, 0
            for k, fr in enumerate(decode(VAL / 'video' / ('%s-%s.mp4' % (view, mode)), W, Hh)):
                if k % 10:
                    continue
                png = np.asarray(Image.open(VAL / 'frames' / ('%s-%s' % (view, mode)) / ('f%04d.png' % k)).convert('RGB')).astype(int)
                d = np.abs(fr.astype(int) - png)
                mx = max(mx, int(d.max())); mean += float(d.mean()); n += 1
            dec['%s-%s' % (view, mode)] = {'decoded_vs_png_max_abs_rgb_every_10th_frame': mx, 'mean_abs_rgb': round(mean / max(n, 1), 3), 'frames_compared': n}
    H1 = hash_all()
    changed = sorted(k for k in H if H1.get(k) != H[k])
    return v, dec, H1, changed


def main():
    stages = sys.argv[1:] or ['frames', 'encode', 'details', 'replay', 'verify']
    t0 = time.time()
    I3 = load_candidate()
    H = _H0
    vlog('- %s start stages %s; candidate hash %s over %d dependency files (md5 in MANIFEST.json)' % (time.strftime('%H:%M'), stages, candidate_hash(H), len(H)))
    try:
        enc, cwh = list(I3.B2.ENC), (int(round((FIXED[2] - FIXED[0]) * CSS)) // 2 * 2, int(round((FIXED[3] - FIXED[1]) * CSS)) // 2 * 2)
        for s in stages:
            stop_check(s)
            if s == 'frames':
                for view in ('desktop', 'phone'):
                    stage_frames(I3, view, H)
            elif s == 'encode':
                enc, cwh = stage_encode(I3)
            elif s == 'details':
                stage_details(I3)
            elif s == 'replay':
                stage_replay(I3, H)
            elif s == 'verify':
                vids, dec, H1, changed = stage_verify(I3, H, enc, cwh)
                man = {'what': 'frozen isolated-r3 candidate composed, 5 s validation (no tuning)', 'generated': time.strftime('%Y-%m-%d %H:%M:%S'),
                       'model_runtime_reported': 'claude-opus-5-5[1m] (session environment string)',
                       'candidate_hash': candidate_hash(H), 'dependency_md5_before': H, 'dependency_md5_after_changed': changed,
                       'clock': {'frames': NF, 'fps': FPS, 'source_clock_ms': 'frame k -> clockMs = k * 1000 / 60 (0 .. 4983.3); same clock as the r3 preview '
                                 'frames 0-299 and its cast/pellet schedule; nonlooping, no reset'},
                       'views': {'desktop': {'px': [1568, 846], 'css_scale': 1.0, 'camera': 'desktop capture dpr 1, full board'},
                                 'phone': {'px': [1170, 2532], 'css_scale': '1/3 (dpr 3)', 'camera': 'existing phone framing (focusCell 42,6) pasted into the '
                                           'captured phone page; not a device capture'},
                                 'fixed-crop': {'px': list(cwh), 'source_desktop_px': list(FIXED), 'scale': round(CSS, 4),
                                                'label': 'FIXED PREVIEW CROP of the desktop frames, resampled (Lanczos) to the phone CSS scale 3.2157/3; not a follow '
                                                         'camera, not newly captured phone art'},
                                 'details': {k: {'desktop_px': list(b), 'scale': 'x3 nearest', 'source': 'decoded video/desktop-full.mp4'} for k, b in DETAILS.items()}},
                       'composition': 'r3 ambient lava + r3 sparks (Ambient2) -> candidate layers (isolated-r3 install3: Cave3.apply) -> r3 pellets (Pellets3) '
                                      '-> r1 cast composite (r4 sheets + s49_sim); reduced = r3 reduced board (no new layers) with the same cast/pellets',
                       'encode': enc, 'videos': vids, 'decoded_vs_lossless': dec,
                       'frames_png': {d.name: len(list(d.glob('f*.png'))) for d in sorted((VAL / 'frames').iterdir()) if d.is_dir()},
                       'seconds_total_this_run': round(time.time() - t0, 1)}
                (VAL / 'MANIFEST.json').write_text(json.dumps(man, indent=1, default=str), encoding='utf8')
                vlog('- %s verify: MANIFEST.json written; dependency files changed during the run: %s' % (time.strftime('%H:%M'), changed or 'none'))
                print(json.dumps({'videos': {k: (x['nb_read_frames'], x['width'], x['height'], x['color_space'], x['color_range'], x['keyframes']) for k, x in vids.items()},
                                  'decoded_vs_png': dec, 'changed': changed}, indent=1))
    except Stop as e:
        print('STOPPED', e); sys.exit(3)


if __name__ == '__main__':
    main()
