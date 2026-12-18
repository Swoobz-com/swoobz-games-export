"""render10.py -- 10 s (600 f @ 60 fps, clock k*1000/60 = 0..9983.3 ms) current vs livelier, one variant per process.

    set PYTHONDONTWRITEBYTECODE=1
    python scripts/render10.py current      # unchanged isolated-r3 install3() -> current-desktop-10s (+ reduced)
    python scripts/render10.py livelier     # + livelier.install_livelier()   -> livelier-desktop-10s (+ reduced)

Composition identical to validation-5s/render-validation.py stage_frames (same call order: cast.overlay(k), amb.frame(clock),
cave.apply, amb.frame(clock, reduced=True), pellets, composite). Frames are STREAMED (no PNG sequence) to:
  media/video/<v>-desktop-10s.mp4, <v>-desktop-reduced-10s.mp4, <v>-phonecrop-10s.mp4, <v>-phonecrop-reduced-10s.mp4
      (the r3 delivery recipe B2.ENC, identical for both variants)
  media/lossless/<v>-desktop-10s.ffv1.mkv (+ reduced for the variant pass only if it differs from current: checked by md5)
  media/keyframes/<v>-fNNNN.png (lossless checkpoints)
  evidence/<v>-frames.json (per-frame pixel md5 full/reduced/crop, hotspot guard counts, layer own-mask stats)
"""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lv_common as L
import json, time, hashlib
import numpy as np
from PIL import Image
from scipy import ndimage

FIXED = (996, 40, 1360, 440)
CSS = 3.2157 / 3.0
CW, CH = int(round((FIXED[2] - FIXED[0]) * CSS)) // 2 * 2, int(round((FIXED[3] - FIXED[1]) * CSS)) // 2 * 2
CHECK_K = [0, 60, 150, 153, 186, 204, 219, 240, 258, 299, 300, 336, 360, 420, 480, 510, 540, 599]
FFV1 = ['-c:v', 'ffv1', '-level', '3', '-g', '1', '-slices', '4', '-slicecrc', '1', '-pix_fmt', 'bgr0']


def crop_css(img):
    return np.asarray(Image.fromarray(img).crop(FIXED).resize((CW, CH), Image.LANCZOS))


def main(variant):
    assert variant in ('current', 'livelier')
    t0 = time.time()
    L.stop_check('start/%s' % variant)
    H0 = L.hash_all()
    I3 = L.load_candidate()
    X, C, M1, B2 = I3.X, I3.C, I3.M1, I3.B2
    if variant == 'livelier':
        import livelier as LVm
        LVm.install_livelier(I3)
    L.log('- %s render %s start: candidate hash %s (%d deps), protected game md5 %s' % (time.strftime('%H:%M'), variant, L.candidate_hash(H0), len(H0),
          'OK' if all(H0.get(k) == v for k, v in L.PROTECTED.items()) else 'MISMATCH'))
    B2.globals2()
    amb = B2.Ambient2('desktop'); cast = M1.Cast('desktop'); pel = B2.Pellets('desktop', cast); cave = C.Cave('desktop')
    Hh, Ww = cave.I.shape[:2]
    enc = list(B2.ENC)
    V = L.LV / 'media' / 'video'; LL = L.LV / 'media' / 'lossless'; KF = L.LV / 'media' / 'keyframes'
    for d in (V, LL, KF):
        d.mkdir(parents=True, exist_ok=True)
    tmp = '.part.mp4'
    outs = {'full': (V / ('%s-desktop-10s' % variant), Ww, Hh), 'reduced': (V / ('%s-desktop-reduced-10s' % variant), Ww, Hh),
            'crop': (V / ('%s-phonecrop-10s' % variant), CW, CH), 'crop_reduced': (V / ('%s-phonecrop-reduced-10s' % variant), CW, CH)}
    ffs = {}
    try:
        for key, (p, w, h) in outs.items():
            ffs[key] = L.FF(w, h, enc, str(p) + tmp)
        ffs['lossless'] = L.FF(Ww, Hh, FFV1, LL / ('%s-desktop-10s.ffv1.part.mkv' % variant))
        ffs['lossless_reduced'] = L.FF(Ww, Hh, FFV1, LL / ('%s-desktop-reduced-10s.ffv1.part.mkv' % variant))
        per = []
        union = {k: np.zeros((Hh, Ww), bool) for k in ('rock', 'rock_opaque', 'erupt', 'plume', 'fungi')}
        for k in range(L.NF10):
            L.stop_check('frames/%s/k=%d' % (variant, k))
            clock = k * 1000.0 / L.FPS
            ov = cast.overlay(k)
            board = amb.frame(clock)
            b2, own = cave.apply(board, clock)
            full = M1.composite(pel.apply(b2, k), ov)
            red = M1.composite(pel.apply(amb.frame(clock, reduced=True), k), ov)
            cf, cr = crop_css(full), crop_css(red)
            for key, img in (('full', full), ('reduced', red), ('crop', cf), ('crop_reduced', cr), ('lossless', full), ('lossless_reduced', red)):
                ffs[key].write(np.ascontiguousarray(img))
            for kk in union:
                union[kk] |= own[kk]
            rec = {'k': k, 'full': hashlib.md5(full.tobytes()).hexdigest(), 'reduced': hashlib.md5(red.tobytes()).hexdigest(),
                   'crop': hashlib.md5(cf.tobytes()).hexdigest(), 'guard': dict(cave.hot_fix)}
            if variant == 'livelier':
                rec['R-c_pose'] = [round(v, 3) for v in LVm.pose_Rc(clock)]
                rec['R-a_nudge'] = round(LVm.nudge_Ra(clock), 3)
                rec['puffs'] = cave.plume.last_puffs if hasattr(cave.plume, 'last_puffs') else None
                rec['fE_pieces'] = [[round(a, 2) for a in t] for t in getattr(cave.fungi['fE'], 'last_piece', [])]
            per.append(rec)
            if k in CHECK_K:
                Image.fromarray(full).save(KF / ('%s-f%04d.png' % (variant, k)))
                if k in (0, 300, 599):
                    Image.fromarray(red).save(KF / ('%s-reduced-f%04d.png' % (variant, k)))
            if k % 60 == 59:
                print(variant, k, round(time.time() - t0, 1), flush=True)
                L.log('  - %s %s k=%d  %.0f s' % (time.strftime('%H:%M:%S'), variant, k, time.time() - t0))
        for key in list(ffs):
            ffs[key].close()
        for key, (p, w, h) in outs.items():
            os.replace(str(p) + tmp, str(p) + '.mp4')
        for nm in ('%s-desktop-10s' % variant, '%s-desktop-reduced-10s' % variant):
            os.replace(LL / (nm + '.ffv1.part.mkv'), LL / (nm + '.ffv1.mkv'))
    finally:
        for f in ffs.values():
            f.kill()
    np.savez_compressed(L.LV / 'masks' / ('%s-own-union-10s.npz' % variant), **union)
    H1 = L.hash_all()
    changed = sorted(k for k in H0 if H1.get(k) != H0[k])
    (L.LV / 'evidence' / ('%s-frames.json' % variant)).write_text(json.dumps({'variant': variant, 'candidate_hash': L.candidate_hash(H0), 'deps_changed_during_run': changed,
                                                                             'frames': per, 'seconds': round(time.time() - t0, 1)}, indent=0), encoding='utf8')
    L.log('- %s render %s DONE in %.0f s: 4 MP4 + 2 FFV1 lossless, %d checkpoint PNGs; deps changed during run: %s' % (
        time.strftime('%H:%M'), variant, time.time() - t0, len(CHECK_K), changed or 'none'))


if __name__ == '__main__':
    try:
        main(sys.argv[1])
    except L.Stop as e:
        print('STOPPED', e); sys.exit(3)
