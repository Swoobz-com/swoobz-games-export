"""P3b: I-frame pops, hotspot codec baseline, colour-matrix interpretation (BT.601 vs BT.709) of the untagged MP4."""
import json, subprocess
import numpy as np
from scipy import ndimage
from skimage import color as skc
from vm_common import *
W, H = 1568, 846
M = masks()
still = load_u8(LIGHT / 'img-r3' / 'board-desktop-C.png'); Ls, _ = Lstar_u8(still)
hot = M['pool'] & (Ls >= 64.89); lane = M['lane'] & ~M['pool']

def frames(path, ks, vf=None):
    sel = '+'.join('eq(n\,%d)' % k for k in ks)
    chain = 'select=' + sel + ((',' + vf) if vf else '')
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(path), '-vf', chain, '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    try:
        out = p.stdout.read()
    finally:
        if p.poll() is None: p.kill()
        p.wait()
    return np.frombuffer(out, np.uint8).reshape(-1, H, W, 3)

res = {}
ks = [248, 249, 250, 251, 499, 500, 501, 719, 0, 1]
R = frames(WORK / 'video-r3' / 'desktop-reduced.mp4', sorted(set(ks)))
idx = {k: i for i, k in enumerate(sorted(set(ks)))}
Rp = {k: load_u8(WORK / 'frames-r3' / 'desktop-reduced' / ('f%04d.png' % k)) for k in ks}
def zone(k): return ndimage.binary_dilation((Rp[k] != still).any(-1), iterations=4)
pops = {}
for a, b in ((249, 250), (248, 249), (499, 500), (719, 0), (0, 1)):
    La, _ = Lstar_u8(R[idx[a]]); Lb, _ = Lstar_u8(R[idx[b]])
    z = zone(a) | zone(b)
    d = np.abs(La - Lb)[~z]
    dl = np.abs(La - Lb)[lane & ~z]
    pops['%d->%d' % (a, b)] = {'share_pct_gt1L': round(float((d > 1).mean() * 100), 2), 'share_pct_gt2L': round(float((d > 2).mean() * 100), 2),
                               'mean': round(float(d.mean()), 3), 'lane_share_pct_gt1L': round(float((dl > 1).mean() * 100), 2), 'lane_max': round(float(dl.max()), 2)}
res['reduced_decoded_pops'] = pops
# colour-matrix: frame 0 of the FULL video decoded as BT.601 (ffmpeg default for untagged) vs forced BT.709 (what many browsers assume for HD)
F601 = frames(WORK / 'video-r3' / 'desktop-full.mp4', [0])[0]
F709 = frames(WORK / 'video-r3' / 'desktop-full.mp4', [0], vf='scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24')[0]
Fp = load_u8(WORK / 'frames-r3' / 'desktop-full' / 'f0000.png')
lab_p = skc.rgb2lab(Fp / 255.0); lab6 = skc.rgb2lab(F601 / 255.0); lab7 = skc.rgb2lab(F709 / 255.0)
cm = {}
for name, m in (('lava_pool', M['pool']), ('lane', lane), ('hotspots', hot)):
    d6 = skc.deltaE_ciede2000(lab_p[m], lab6[m]); d7 = skc.deltaE_ciede2000(lab_p[m], lab7[m])
    C = lambda L: np.hypot(L[m][:, 1], L[m][:, 2]); hh = lambda L: np.degrees(np.arctan2(L[m][:, 2], L[m][:, 1]))
    cm[name] = {'dE00_png_vs_bt601_median': round(float(np.median(d6)), 2), 'dE00_png_vs_bt709_median': round(float(np.median(d7)), 2),
                'dE00_png_vs_bt709_p90': round(float(np.quantile(d7, .9)), 2),
                'C_png_median': round(float(np.median(C(lab_p))), 1), 'C_bt709_median': round(float(np.median(C(lab7))), 1),
                'hue_png_median': round(float(np.median(hh(lab_p))), 1), 'hue_bt709_median': round(float(np.median(hh(lab7))), 1),
                'L_png_median': round(float(np.median(lab_p[m][:, 0])), 1), 'L_bt709_median': round(float(np.median(lab7[m][:, 0])), 1)}
res['colour_matrix_frame0'] = cm
# hotspot codec baseline: decoded full vs decoded reduced on hotspot pixels at the same frames (what the MOTION adds after encoding)
Fk = frames(WORK / 'video-r3' / 'desktop-full.mp4', list(range(0, 720, 20)))
Rk = frames(WORK / 'video-r3' / 'desktop-reduced.mp4', list(range(0, 720, 20)))
dd = []
for i, k in enumerate(range(0, 720, 20)):
    Lf, _ = Lstar_u8(Fk[i]); Lr, _ = Lstar_u8(Rk[i]); Rp_ = load_u8(WORK / 'frames-r3' / 'desktop-reduced' / ('f%04d.png' % k))
    z = ndimage.binary_dilation((Rp_ != still).any(-1), iterations=4)
    dd.append((Lf - Lr)[hot & ~z])
dd = np.concatenate(dd)
res['hot_decoded_full_minus_decoded_reduced'] = {'max': round(float(dd.max()), 2), 'p999': round(float(np.quantile(dd, .999)), 2), 'p99': round(float(np.quantile(dd, .99)), 2)}
Lr0, _ = Lstar_u8(Rk[0]); z0 = ndimage.binary_dilation((load_u8(WORK / 'frames-r3' / 'desktop-reduced' / 'f0000.png') != still).any(-1), iterations=4)
res['hot_decoded_reduced_minus_still'] = {'max': round(float((Lr0 - Ls)[hot & ~z0].max()), 2), 'p99': round(float(np.quantile((Lr0 - Ls)[hot & ~z0], .99)), 2)}
(HERE / 'p3b-codec.json').write_text(json.dumps(res, indent=1)); print(json.dumps(res))
