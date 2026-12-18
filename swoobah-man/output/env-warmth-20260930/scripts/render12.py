"""render12.py -- rough 12 s batch (720 f @ 60 fps, clock k*1000/60 = 0..11983.3 ms), streamed, same camera/cast/pellets/crop/encode.

    set PYTHONDONTWRITEBYTECODE=1
    python scripts/render12.py current   # 'huidige instellingen, 12s': the frozen livelier stack. f0000-0599 decoded from its FFV1 lossless
                                         # (exact frames, sha256 in env-livelier REVIEW-READY.json), f0600-0719 rendered with the same
                                         # unchanged functions; f0599 is ALSO re-rendered and must equal the lossless frame (continuity proof)
    python scripts/render12.py new       # warmth.install_warm: ONE motion render -> glowOFF, glowON (same pixels + local light only),
                                         # RM (r3 reduced board + STATIC warmth, same cast/pellets)
Resumable per stage: an existing finished MP4 set is skipped; a STOP marker aborts cleanly (encoders killed, .part files left).
"""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wm_common as L
import json, time, hashlib
import numpy as np
from PIL import Image
from scipy import ndimage

CROP = (1000, 0, 1368, 458)                  # desktop px; whole P1 plume (steam window y 8..150) + fB + E1 arcs + R-a + the shown route
CSS = 3.2157 / 3.0
CW, CH = int(round((CROP[2] - CROP[0]) * CSS)) // 2 * 2, int(round((CROP[3] - CROP[1]) * CSS)) // 2 * 2
CHECK_K = [0, 120, 153, 160, 175, 180, 185, 190, 219, 240, 300, 468, 531, 540, 560, 600, 660, 719]
W, H = 1568, 846


def crop_css(img):
    return np.asarray(Image.fromarray(img).crop(CROP).resize((CW, CH), Image.LANCZOS))


def md5a(a):
    return hashlib.md5(np.ascontiguousarray(a).tobytes()).hexdigest()


def run_current():
    t0 = time.time()
    H0 = L.hash_all()
    I3 = L.load_candidate()
    C, M1, B2 = I3.C, I3.M1, I3.B2
    import warmth as WM                                           # only for its path to the frozen livelier.py (no warm patch here)
    WM.LVm.install_livelier(I3)
    B2.globals2()
    amb = B2.Ambient2('desktop'); cast = M1.Cast('desktop'); pel = B2.Pellets('desktop', cast); cave = C.Cave('desktop')
    ref = json.loads((L.LIVE / 'evidence' / 'livelier-frames.json').read_text(encoding='utf8'))['frames']
    enc = json.loads((L.LIVE / 'evidence' / 'encode-recipe.json').read_text(encoding='utf8'))['ENC']
    assert enc == list(B2.ENC)
    V = L.LV / 'media' / 'video'; KF = L.LV / 'media' / 'keyframes'
    outs = {'full': (V / 'current-desktop-12s', W, H), 'crop': (V / 'current-phonecrop-12s', CW, CH)}
    ffs = {}
    per = []
    L.log('- %s render current start (candidate hash %s; frames 0-599 from the frozen livelier lossless)' % (time.strftime('%H:%M'), L.candidate_hash(H0)))
    try:
        for key, (p, w, h) in outs.items():
            ffs[key] = L.FF(w, h, enc, str(p) + '.part.mp4')
        dec = L.decode_lossless(L.LIVE / 'media' / 'lossless' / 'livelier-desktop-10s.ffv1.mkv', W, H)
        for k in range(L.NF12):
            L.stop_check('current/k=%d' % k)
            if k < 600:
                full = next(dec).copy()
                src = 'lossless'
                assert md5a(full) == ref[k]['full'], 'lossless frame %d != frozen md5' % k
            else:
                src = 'rendered'
            if k == 599 or k >= 600:
                clock = k * 1000.0 / 60
                ov = cast.overlay(k)
                b2, _ = cave.apply(amb.frame(clock), clock)
                r = M1.composite(pel.apply(b2, k), ov)
                if k == 599:
                    per_599 = {'rerender_equals_lossless': bool(np.array_equal(r, full)), 'md5': md5a(r)}
                else:
                    full = r
            ffs['full'].write(full); ffs['crop'].write(crop_css(full))
            per.append({'k': k, 'src': src, 'full': md5a(full)})
            if k in CHECK_K:
                Image.fromarray(full).save(KF / ('current-f%04d.png' % k))
            if k % 120 == 119:
                L.log('  - %s current k=%d %.0f s' % (time.strftime('%H:%M:%S'), k, time.time() - t0))
        for f in ffs.values():
            f.close()
        for key, (p, w, h) in outs.items():
            os.replace(str(p) + '.part.mp4', str(p) + '.mp4')
    finally:
        for f in ffs.values():
            f.kill()
    H1 = L.hash_all()
    (L.LV / 'evidence' / 'current-12s-frames.json').write_text(json.dumps({'f0599_continuity': per_599, 'frames': per,
                                                                          'deps_changed': sorted(k for k in H0 if H1.get(k) != H0[k])}, indent=0), encoding='utf8')
    L.log('- %s render current DONE %.0f s; f0599 re-render == frozen lossless: %s' % (time.strftime('%H:%M'), time.time() - t0, per_599['rerender_equals_lossless']))


def run_new():
    t0 = time.time()
    H0 = L.hash_all()
    I3 = L.load_candidate()
    C, M1, B2 = I3.C, I3.M1, I3.B2
    import warmth as WM
    WM.install_warm(I3)
    B2.globals2()
    amb = B2.Ambient2('desktop'); cast = M1.Cast('desktop'); pel = B2.Pellets('desktop', cast); cave = C.Cave('desktop')
    warm = WM.Warm(cave)
    np.savez_compressed(L.LV / 'masks' / 'warm-field.npz', W=warm.W.astype(np.float32), recv=warm.recv.astype(np.float32), walk_free=warm.walk_free.astype(np.float32),
                        static_gain=warm.static_gain.astype(np.float32), ev_field=warm.ev_field.astype(np.float32))
    enc = list(B2.ENC)
    V = L.LV / 'media' / 'video'; KF = L.LV / 'media' / 'keyframes'
    names = {'off': 'new-glowOFF', 'on': 'new-glowON', 'rm': 'new-RM-staticwarm'}
    outs = {}
    for c, n in names.items():
        outs[c + '_full'] = (V / (n + '-desktop-12s'), W, H); outs[c + '_crop'] = (V / (n + '-phonecrop-12s'), CW, CH)
    ffs = {}
    per = []
    union = {k: np.zeros((H, W), bool) for k in ('rock', 'erupt', 'plume', 'fungi', 'spark')}
    ref = json.loads((L.LIVE / 'evidence' / 'livelier-frames.json').read_text(encoding='utf8'))['frames']
    lu = np.load(L.LIVE / 'masks' / 'livelier-own-union-10s.npz')
    L.log('- %s render new start (WARMTH=%.2f; one motion render -> glowOFF/glowON/RM)' % (time.strftime('%H:%M'), WM.WARMTH))
    rm_board_md5 = set()
    try:
        for key, (p, w, h) in outs.items():
            ffs[key] = L.FF(w, h, enc, str(p) + '.part.mp4')
        dec = L.decode_lossless(L.LIVE / 'media' / 'lossless' / 'livelier-desktop-10s.ffv1.mkv', W, H)
        for k in range(L.NF12):
            L.stop_check('new/k=%d' % k)
            clock = k * 1000.0 / 60
            ov = cast.overlay(k)
            board = amb.frame(clock)
            b2, own = cave.apply(board, clock)
            red = amb.frame(clock, reduced=True)
            off = M1.composite(pel.apply(b2, k), ov)
            onb = warm.board(b2, clock, dynamic=True)
            on = warm.cast(M1.composite(pel.apply(onb, k), ov), ov)
            rmb = warm.board(red, clock, dynamic=False)
            rm_board_md5.add(md5a(rmb))
            rm = warm.cast(M1.composite(pel.apply(rmb, k), ov), ov)
            for c, img in (('off', off), ('on', on), ('rm', rm)):
                ffs[c + '_full'].write(img); ffs[c + '_crop'].write(crop_css(img))
            for kk in union:
                union[kk] |= own[kk]
            castm = warm.last_cast_gain > 1e-4
            d_on = np.abs(on.astype(int) - off).max(-1) > 0
            rec = {'k': k, 'off': md5a(off), 'on': md5a(on), 'rm': md5a(rm), 'sparks': cave.last_sparks, 'guard': dict(cave.hot_fix),
                   'on_vs_off_px_changed': int(d_on.sum()), 'on_vs_off_changed_outside_warm_support_and_cast': int((d_on & ~warm.support & ~castm).sum()),
                   'event_level': round(warm.event_level(clock), 4), 'R-a_nudge': round(WM.LVm.nudge_Ra(clock), 3)}
            if k < 600:
                cur = next(dec)
                newl = ndimage.binary_dilation(lu['rock'] | lu['erupt'] | lu['plume'] | lu['fungi'] | own['rock'] | own['erupt'] | own['plume'] | own['fungi'] | own['spark'], iterations=1)
                rec['off_vs_current_px_diff_outside_layers'] = int((np.abs(cur.astype(int) - off).max(-1)[~newl] > 0).sum())
            if k % 10 == 0:
                Lf, Ln = warm.Lof(warm.lin(off)), warm.Lof(warm.lin(on))
                dL = Ln - Lf
                rec['on_dL_mean'] = round(float(dL.mean()), 3); rec['on_px_dL>2'] = int((dL > 2).sum()); rec['on_dL_max'] = round(float(dL.max()), 2)
            per.append(rec)
            if k in CHECK_K:
                for c, img in (('glowOFF', off), ('glowON', on), ('RM', rm)):
                    Image.fromarray(img).save(KF / ('new-%s-f%04d.png' % (c, k)))
            if k % 60 == 59:
                print('new', k, round(time.time() - t0, 1), flush=True)
                L.log('  - %s new k=%d %.0f s' % (time.strftime('%H:%M:%S'), k, time.time() - t0))
        for f in ffs.values():
            f.close()
        for key, (p, w, h) in outs.items():
            os.replace(str(p) + '.part.mp4', str(p) + '.mp4')
    finally:
        for f in ffs.values():
            f.kill()
    np.savez_compressed(L.LV / 'masks' / 'new-own-union-12s.npz', **union)
    H1 = L.hash_all()
    (L.LV / 'evidence' / 'new-12s-frames.json').write_text(json.dumps({'params': WM.params(), 'rm_board_distinct_md5_over_720f': len(rm_board_md5),
                                                                      'deps_changed': sorted(k for k in H0 if H1.get(k) != H0[k]), 'frames': per}, indent=0, default=float), encoding='utf8')
    L.log('- %s render new DONE %.0f s: 6 MP4 (glowOFF/glowON/RM x desktop/crop); RM warm board distinct md5 over 720 f: %d' % (
        time.strftime('%H:%M'), time.time() - t0, len(rm_board_md5)))


if __name__ == '__main__':
    try:
        {'current': run_current, 'new': run_new}[sys.argv[1]]()
    except L.Stop as e:
        print('STOPPED', e); sys.exit(3)
