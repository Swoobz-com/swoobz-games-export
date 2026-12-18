# verotty independent technical delta review, pass 1 (lockstep stream). Writes ONLY reviews/technical/.
import os, sys
sys.dont_write_bytecode = True
assert os.environ.get('PYTHONDONTWRITEBYTECODE') == '1'
import subprocess, hashlib, json, time
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
LV = Path(__file__).resolve().parents[2]; OUT = LV.parent; RT = LV / 'reviews' / 'technical'; TMP = RT / '_tmp'
VAL = OUT / 'env-cave-life-20260929' / 'validation-5s'
W, H = 1568, 846
STOPS = [LV / 'STOP', OUT / 'env-cave-life-20260929' / 'STOP', OUT / 'env-motion-20260929' / 'STOP',
         OUT / 'perf-s45-20260913' / 'round20' / 'QUIET-BOX-CONFIRMED.txt', RT / 'STOP']
def stopchk():
    for s in STOPS:
        if s.exists(): raise SystemExit('STOP marker ' + str(s))
procs = []
def dec(path, bt709):
    vf = ['-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24'] if bt709 else []
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', str(path)] + vf + ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    procs.append(p)
    n = W * H * 3
    while True:
        b = p.stdout.read(n)
        if len(b) < n: break
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
def Lstar(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27).astype(np.float32)
M = np.load(OUT / 'env-light-20260928' / 'build-r3' / 'masks-desktop.npz')
hot = np.load(OUT / 'env-motion-20260929' / 'build-r3' / 'hot-desktop.npy')
still = np.asarray(Image.open(OUT / 'env-light-20260928' / 'img-r3' / 'board-desktop-C.png').convert('RGB'))
uc = np.load(LV / 'masks' / 'current-own-union-10s.npz'); ul = np.load(LV / 'masks' / 'livelier-own-union-10s.npz')
lay = np.zeros((H, W), bool); layl = np.zeros((H, W), bool)
for k in ('rock', 'erupt', 'plume', 'fungi'):
    lay |= uc[k] | ul[k]; layl |= ul[k]
walk = ndimage.binary_dilation(M['route'] | M['lane'] | M['pellets'], iterations=2)
hy, hx = np.nonzero(hot); Ls = Lstar(still[hy, hx])
chunk_md5 = {}
for f in sorted((VAL / 'chunks').glob('desktop-*.json')):
    chunk_md5.update(json.loads(f.read_text())['pixel_md5'])
SAMPLE = {0, 41, 150, 227, 299}
CROPS = {'erupt': (1100, 330, 1180, 462), 'rc': (258, 626, 360, 716), 'fe': (18, 522, 156, 680), 'steam': (1280, 2, 1370, 156)}
KEYS = ('lc', 'll', 'lr', 'dc', 'dl')
store = {s: {c: [] for c in CROPS} for s in KEYS}
LVm = LV / 'media'
S = {'lc': dec(LVm / 'lossless/current-desktop-10s.ffv1.mkv', False), 'll': dec(LVm / 'lossless/livelier-desktop-10s.ffv1.mkv', False),
     'lr': dec(LVm / 'lossless/current-desktop-reduced-10s.ffv1.mkv', False),
     'dc': dec(LVm / 'video/current-desktop-10s.mp4', True), 'dl': dec(LVm / 'video/livelier-desktop-10s.mp4', True)}
diffu = np.zeros((H, W), bool); diffu2 = np.zeros((H, W), bool); codecu = np.zeros((H, W), bool); decdiffu = np.zeros((H, W), bool)
rows = []; t0 = time.time()
try:
    for k, fr in enumerate(zip(*S.values())):
        if k % 60 == 0: stopchk()
        f = dict(zip(S.keys(), fr))
        lc, ll = f['lc'], f['ll']
        d = np.abs(lc.astype(np.int16) - ll).max(-1)
        diffu |= d > 0; diffu2 |= d > 2
        dd = np.abs(f['dc'].astype(np.int16) - f['dl']).max(-1)
        decdiffu |= dd > 0; codecu |= (dd > 0) & (d == 0)
        r = {'k': k}
        if k < 300:
            r['cur_md5_eq_val_chunk'] = hashlib.md5(lc.tobytes()).hexdigest() == chunk_md5['full/f%04d' % k]
            r['red_md5_eq_val_chunk'] = hashlib.md5(f['lr'].tobytes()).hexdigest() == chunk_md5['reduced/f%04d' % k]
        if k in SAMPLE:
            v = np.asarray(Image.open(VAL / 'frames' / 'desktop-full' / ('f%04d.png' % k)).convert('RGB'))
            r['cur_vs_val_png_maxabs'] = int(np.abs(v.astype(np.int16) - lc).max())
            vr = np.asarray(Image.open(VAL / 'frames' / 'desktop-reduced' / ('f%04d.png' % k)).convert('RGB'))
            r['red_vs_val_png_maxabs'] = int(np.abs(vr.astype(np.int16) - f['lr']).max())
        Lc, Ll = Lstar(lc[hy, hx]), Lstar(ll[hy, hx])
        r['a_cur_n'] = int((Lc - Ls > 1).sum()); r['a_liv_n'] = int((Ll - Ls > 1).sum())
        r['a_cur_max'] = float((Lc - Ls).max()); r['a_liv_max'] = float((Ll - Ls).max())
        dL = Ll - Lc
        r['hot_changed_n'] = int((np.abs(dL) > 0).sum()); r['hot_brighter1_n'] = int((dL > 1).sum()); r['hot_darker2_n'] = int((dL < -2).sum())
        r['hot_max_dL'] = float(dL.max()); r['hot_min_dL'] = float(dL.min())
        r['liv_hot_new_over_still1_not_in_cur'] = int(((Ll - Ls > 1) & ~(Lc - Ls > 1)).sum())
        r['walk_lossless_maxdiff'] = int(d[walk].max()); r['walk_dec_maxdiff'] = int(dd[walk].max())
        rows.append(r)
        for s in KEYS:
            for c, (x0, y0, x1, y1) in CROPS.items():
                store[s][c].append(f[s][y0:y1, x0:x1].copy())
finally:
    for p in procs:
        try:
            p.stdout.close()
        except Exception:
            pass
        if p.poll() is None:
            p.kill()
        p.wait()
n = len(rows)
lay1 = ndimage.binary_dilation(lay, iterations=1); layl1 = ndimage.binary_dilation(layl, iterations=1)
lab, nl = ndimage.label(ndimage.binary_dilation(diffu, iterations=2))
comps = []
for i, s in enumerate(ndimage.find_objects(lab)):
    comps.append(dict(bbox=[int(s[1].start), int(s[0].start), int(s[1].stop), int(s[0].stop)], px=int((diffu[s] & (lab[s] == i + 1)).sum())))
agg = {'frames': n, 'elapsed_s': round(time.time() - t0, 1)}
agg['cur_first300_md5_eq_validation_chunks'] = sum(1 for r in rows if r.get('cur_md5_eq_val_chunk'))
agg['reduced_first300_md5_eq_validation_chunks'] = sum(1 for r in rows if r.get('red_md5_eq_val_chunk'))
agg['sample_png_compare_cur_red_maxabs'] = [[r['k'], r['cur_vs_val_png_maxabs'], r['red_vs_val_png_maxabs']] for r in rows if 'cur_vs_val_png_maxabs' in r]
agg['lossless_diff_union_px'] = int(diffu.sum())
agg['lossless_diff_union_outside_both_unions_plus1_px'] = int((diffu & ~lay1).sum())
agg['lossless_diff_union_outside_livelier_union_plus1_px'] = int((diffu & ~layl1).sum())
agg['lossless_diff_components'] = comps
agg['decoded_diff_union_px'] = int(decdiffu.sum()); agg['codec_only_diff_union_px'] = int(codecu.sum())
agg['hot_px_total'] = int(hot.sum()); agg['hot_changed_px_any_frame_max'] = max(r['hot_changed_n'] for r in rows)
for key in ('a_cur_n', 'a_liv_n', 'a_cur_max', 'a_liv_max', 'hot_brighter1_n', 'hot_darker2_n', 'hot_max_dL', 'liv_hot_new_over_still1_not_in_cur', 'walk_lossless_maxdiff', 'walk_dec_maxdiff'):
    agg[key + '_max'] = max(r[key] for r in rows)
agg['hot_min_dL_min'] = min(r['hot_min_dL'] for r in rows)
agg['a_n_equal_every_frame'] = all(r['a_cur_n'] == r['a_liv_n'] for r in rows)
agg['a_worst_frame_cur'] = max(rows, key=lambda r: r['a_cur_n'])['k']
np.save(TMP / 'diffu.npy', diffu); np.save(TMP / 'diffu2.npy', diffu2); np.save(TMP / 'codecu.npy', codecu)
for s in KEYS:
    np.savez_compressed(TMP / ('crops-' + s + '.npz'), **{c: np.stack(v) for c, v in store[s].items()})
(RT / 'vt_pass1.json').write_text(json.dumps({'aggregate': agg, 'per_frame': rows}, indent=0, default=float))
print(json.dumps(agg, default=float)[:6000])
