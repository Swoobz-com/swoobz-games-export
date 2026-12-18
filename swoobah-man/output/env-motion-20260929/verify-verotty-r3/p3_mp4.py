"""P3: the MP4s as delivered. Decode with ffmpeg (own process, piped, killed in finally) and compare to the maker's PNG frames."""
import json, subprocess
import numpy as np
from scipy import ndimage
from skimage import color as skc
from vm_common import *

W, H = 1568, 846
M = masks()
still = load_u8(LIGHT / 'img-r3' / 'board-desktop-C.png'); Ls, Ys = Lstar_u8(still)
hot = M['pool'] & (Ls >= 64.89); lane = M['lane'] & ~M['pool']
S = 2

def decode(path, vf=None):
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(path)]
    if vf: cmd += ['-vf', vf]
    cmd += ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    try:
        k = 0
        while True:
            b = p.stdout.read(W * H * 3)
            if len(b) < W * H * 3: break
            yield k, np.frombuffer(b, np.uint8).reshape(H, W, 3)
            k += 1
    finally:
        if p.poll() is None: p.kill()
        p.wait()

res = {}
Dd = np.zeros((NF, (H + 1) // S, (W + 1) // S), np.float16)
Dp = np.load(HERE / '_Dgrid.npy', mmap_mode='r')
lane_dev_full = np.zeros(int(lane.sum()), np.float32)
Lr_dec = np.zeros((NF, (H + 1) // S, (W + 1) // S), np.float16)
hot_dec = np.zeros((NF, int(hot.sum())), np.float32); hot_zone = np.zeros((NF, int(hot.sum())), bool)
psnr = []; kf = []; lane_amb3 = []; lane_amb16 = []; lane_amb3_p999 = []
lane_codec_max = 0.0; lane_codec_vs_png_max = 0.0; lane_p999 = []
genR = decode(WORK / 'video-r3' / 'desktop-reduced.mp4')
for (k, F), (k2, Rr) in zip(decode(WORK / 'video-r3' / 'desktop-full.mp4'), genR):
    if k % 30 == 0: stop_check()
    Fp = load_u8(WORK / 'frames-r3' / 'desktop-full' / ('f%04d.png' % k))
    Rp = load_u8(WORK / 'frames-r3' / 'desktop-reduced' / ('f%04d.png' % k))
    mse = float(((F.astype(np.float32) - Fp) ** 2).mean()); psnr.append(10 * np.log10(255 ** 2 / max(mse, 1e-9)))
    Lf, Yf = Lstar_u8(F); Lr, _ = Lstar_u8(Rr); Lfp, _ = Lstar_u8(Fp)
    zone = ndimage.binary_dilation((Rp != still).any(-1), iterations=3)
    Dd[k] = (Lf - Lr)[::S, ::S]; Lr_dec[k] = Lr[::S, ::S]
    lm = lane & ~zone
    z16 = ndimage.binary_dilation(zone, iterations=13)
    amb = np.abs(Lf - Lr)
    lane_amb3.append(float(amb[lm].max())); lane_amb16.append(float(amb[lane & ~z16].max()))
    lane_amb3_p999.append(float(np.quantile(amb[lm], .999)))
    dv = np.abs(Lf - Lfp)[lm]
    lane_codec_vs_png_max = max(lane_codec_vs_png_max, float(dv.max())); lane_p999.append(float(np.quantile(dv, .999)))
    hot_dec[k] = Lf[hot]; hot_zone[k] = zone[hot]
res['frames_decoded'] = k + 1
res['lane_ambient_decfull_minus_decred_max_zone3'] = round(max(lane_amb3), 2)
res['lane_ambient_decfull_minus_decred_max_zone16'] = round(max(lane_amb16), 2)
res['lane_ambient_zone3_p999_max'] = round(max(lane_amb3_p999), 2)
res['lane_ambient_zone3_frames_gt3'] = int(sum(x > 3 for x in lane_amb3))
res['psnr_full_vs_png_db'] = [round(min(psnr), 2), round(float(np.median(psnr)), 2)]
res['lane_abs_dL_decoded_vs_png_max'] = round(lane_codec_vs_png_max, 2)
res['lane_abs_dL_decoded_vs_png_p999_max'] = round(max(lane_p999), 2)
Dd = Dd.astype(np.float32)
pool = M['pool'][::S, ::S]
a = np.asarray(Dp, np.float32)[:, pool]; b = Dd[:, pool]
res['ambient_field_corr_decoded_vs_png'] = round(float(np.corrcoef(a.ravel()[::7], b.ravel()[::7])[0, 1]), 3)
res['ambient_field_std_ratio_decoded_over_png'] = round(float(b.std() / a.std()), 3)
# temporal: per-pixel loop harmonics preserved?  amplitude of the 3 loop harmonics decoded vs png on pool pixels
fr = np.fft.rfftfreq(NF, 1 / FPS)
def harm(X):
    Z = np.fft.rfft(X - X.mean(0), axis=0) * 2 / NF
    return np.abs(Z[[1, 2, 3]]).sum(0), np.abs(Z[(fr >= 0.5) & (fr <= 3.0)]).max(0), np.abs(Z[fr > 0.3]).max(0)
ha, ba, _ = harm(a[:, ::5]); hb, bb, _ = harm(b[:, ::5])
res['loop_harmonic_amp_ratio_decoded_over_png_median'] = round(float(np.median(hb / np.maximum(ha, 1e-3))), 3)
# vestibular band on the decoded ambient and on the decoded REDUCED (codec only) - whole canvas, stride 2
N = Dd.shape[1] * Dd.shape[2]
band_full = np.zeros(Dd.shape[1:], np.float32); band_red = np.zeros(Dd.shape[1:], np.float32); std_red = np.zeros(Dd.shape[1:], np.float32)
Lr_dec = Lr_dec.astype(np.float32)
for r0 in range(0, Dd.shape[1], 40):
    for X, out in ((Dd[:, r0:r0 + 40], band_full), (Lr_dec[:, r0:r0 + 40], band_red)):
        Z = np.fft.rfft(X - X.mean(0), axis=0) * 2 / NF
        out[r0:r0 + 40] = np.abs(Z[(fr >= 0.5) & (fr <= 3.0)]).max(0)
    std_red[r0:r0 + 40] = Lr_dec[:, r0:r0 + 40].std(0)
# exclude the cast zone on the reduced (cast moves = gameplay): pixels where the PNG reduced frames ever differ from the still
cz = np.zeros(Dd.shape[1:], bool)
for k in range(0, NF, 4):
    Rp = load_u8(WORK / 'frames-r3' / 'desktop-reduced' / ('f%04d.png' % k))
    cz |= ndimage.binary_dilation((Rp != still).any(-1), iterations=4)[::S, ::S]
res['decoded_full_band_0.5_3Hz_share_pct_gt_0.5L'] = round(float((band_full > 0.5).sum() / N * 100), 3)
res['decoded_reduced_band_0.5_3Hz_share_pct_gt_0.5L_outside_cast'] = round(float(((band_red > 0.5) & ~cz).sum() / N * 100), 3)
res['decoded_reduced_ambient_temporal_std_L_p99_outside_cast'] = round(float(np.quantile(std_red[~cz], .99)), 3)
res['decoded_reduced_ambient_temporal_std_L_max_outside_cast'] = round(float(std_red[~cz].max()), 3)
res['decoded_reduced_share_pct_std_gt_0.5L_outside_cast'] = round(float(((std_red > 0.5) & ~cz).sum() / N * 100), 3)
mk = [float(np.abs(Lr_dec[k] - Lr_dec[k - 1])[~cz].mean()) for k in range(1, NF)]
res['decoded_reduced_frame_to_frame_mean_abs_dL'] = {'median': round(float(np.median(mk)), 4), 'max': round(max(mk), 4), 'argmax_k': int(np.argmax(mk) + 1)}
# hotspots in the decoded full: peak over the still and >0.3 Hz amplitude (cast-free)
v = ~hot_zone
dh = hot_dec - Ls[hot][None]
res['decoded_hot_peak_over_still_max'] = round(float(np.where(v, dh, -99).max()), 2)
res['decoded_hot_peak_over_still_p99_of_pixels'] = round(float(np.quantile(np.where(v, dh, -99).max(0), .99)), 2)
cols = v.all(0)
Z = np.fft.rfft(hot_dec[:, cols] - hot_dec[:, cols].mean(0), axis=0) * 2 / NF
res['decoded_hot_amp_above_0.3Hz_max'] = round(float(np.abs(Z[fr > 0.3]).max()), 3)
res['decoded_hot_amp_above_0.3Hz_p99'] = round(float(np.quantile(np.abs(Z[fr > 0.3]).max(0), .99)), 3)
# flashes (WCAG-style per-pixel count) on decoded full, stride 4, general-flash pair = up then down by >= 0.1 Y with the darker < 0.8
(HERE / 'p3-mp4.json').write_text(json.dumps(res, indent=1)); print(json.dumps(res))
