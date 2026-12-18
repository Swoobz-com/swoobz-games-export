"""SWOOB KENO B1 audio: shared measurement helpers (no gain is ever applied to a cue here).

  loudness   BS.1770-4 K-weighting at 48 kHz. Beds: gated integrated loudness (abs -70 LUFS, rel -10 LU, 400 ms blocks, 75 %
             overlap). SFX are shorter than one 400 ms block, so for SFX we report the UNGATED K-weighted mean over the whole
             file (same filter, same channel sum), labelled 'LUFS-ungated'. Both sides of every comparison use the same method.
  true peak  4x oversampled (scipy resample_poly), max |x| over all channels, dBTP.
  bandwidth  Welch PSD (8192), channel mean; the highest frequency whose PSD is within 60 dB of the PSD maximum.
  null       new - reference after a cross-correlation alignment search (+-4096 samples), residual energy / reference energy, dB.
"""
import json, os, subprocess, tempfile
import numpy as np
from scipy.signal import lfilter, resample_poly, welch, fftconvolve

SR = 48000
# BS.1770-4 K-weighting biquads for 48 kHz
_B1 = [1.53512485958697, -2.69169618940638, 1.19839281085285]; _A1 = [1.0, -1.69065929318241, 0.73248077421585]
_B2 = [1.0, -2.0, 1.0]; _A2 = [1.0, -1.99004745483398, 0.99007225036621]


def decode(path, start_s=None, tmpdir=None):
    """decode any file with ffmpeg to float32 48 kHz, keeping channels; returns (n, ch) array"""
    fd, out = tempfile.mkstemp(suffix='.f32', dir=tmpdir); os.close(fd)
    try:
        info = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', path],
                              capture_output=True, text=True, check=True).stdout.strip()
        ch = int(info.split(',')[0])
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-f', 'f32le', '-acodec', 'pcm_f32le', '-ar', str(SR), out], check=True)
        x = np.fromfile(out, dtype='<f4').astype(np.float64)
        return x.reshape(-1, ch)
    finally:
        os.remove(out)


def kweight(x):
    return lfilter(_B2, _A2, lfilter(_B1, _A1, x, axis=0), axis=0)


def loudness(x, gated=True):
    y = kweight(x)
    if not gated:
        ms = np.mean(y ** 2, axis=0).sum()
        return -0.691 + 10 * np.log10(ms + 1e-20)
    blk, hop = int(0.4 * SR), int(0.1 * SR)
    if len(y) < blk:
        return loudness(x, False)
    z = np.array([np.mean(y[i:i + blk] ** 2, axis=0).sum() for i in range(0, len(y) - blk + 1, hop)])
    l = -0.691 + 10 * np.log10(z + 1e-20)
    z1 = z[l > -70]
    if not len(z1):
        return -70.0
    rel = -0.691 + 10 * np.log10(np.mean(z1)) - 10
    z2 = z[(l > -70) & (l > rel)]
    return -0.691 + 10 * np.log10(np.mean(z2))


def true_peak(x):
    up = resample_poly(x, 4, 1, axis=0)
    return 20 * np.log10(np.max(np.abs(up)) + 1e-20)


def bandwidth(x, rel_db=60.0):
    f, p = welch(x, fs=SR, nperseg=min(8192, len(x)), axis=0)
    p = p.mean(axis=1) if p.ndim > 1 else p
    pd = 10 * np.log10(p + 1e-30)
    ok = np.where(pd >= pd.max() - rel_db)[0]
    return float(f[ok[-1]])


def align(ref, new, maxlag=4096):
    """lag L such that new[i + L] ~ ref[i]; computed on the channel sum"""
    a = ref.sum(axis=1); b = new.sum(axis=1)
    n = min(len(a), len(b), 10 * SR)
    a = a[:n]; b = b[:n + maxlag] if len(b) >= n + maxlag else b
    c = fftconvolve(b, a[::-1], mode='full')
    mid = len(a) - 1
    lo, hi = max(0, mid - maxlag), min(len(c), mid + maxlag + 1)
    return int(np.argmax(c[lo:hi]) + lo - mid)


def null_db(ref, new, lag=None, lo=0, hi=None):
    """residual of new vs ref (window [lo, hi) of ref), dB re ref energy; ref/new (n, ch)"""
    if lag is None:
        lag = align(ref, new)
    hi = len(ref) if hi is None else hi
    if new.shape[1] != ref.shape[1]:               # mono vs stereo: compare against the channel mean
        if new.shape[1] == 1: new = np.repeat(new, ref.shape[1], axis=1)
        else: new = np.repeat(new.mean(axis=1, keepdims=True), ref.shape[1], axis=1)
    i0, i1 = max(lo, -lag), min(hi, len(new) - lag)
    r = ref[i0:i1]; d = new[i0 + lag:i1 + lag] - r
    return 10 * np.log10(np.sum(d ** 2) / (np.sum(r ** 2) + 1e-30) + 1e-30), lag


def side_ratio_db(x):
    if x.shape[1] < 2: return None
    m = (x[:, 0] + x[:, 1]) / 2; s = (x[:, 0] - x[:, 1]) / 2
    return 10 * np.log10(np.sum(s ** 2) / (np.sum(m ** 2) + 1e-30) + 1e-30)


def seam_ratio(x, s0, s1):
    """loop seam click test, the module-test.html rule: |x[s0] - x[s1-1]| / p99.9 of |dx| over the last 0.5 s, worst channel (<1 = clean).
    Plus a high-pass energy check: 3 kHz+ energy in the 5 ms around the seam (stitched end->start) vs the median over the loop, dB."""
    worst = 0.0
    for ch in range(x.shape[1]):
        y = x[:, ch]; n = min(24000, s1 - 1)
        dx = np.abs(np.diff(y[s1 - n:s1])); p = np.sort(dx)[int(0.999 * (len(dx) - 1))] or 1e-9
        worst = max(worst, abs(y[s0] - y[s1 - 1]) / p)
    from scipy.signal import butter, sosfilt
    sos = butter(4, 3000, 'hp', fs=SR, output='sos')
    st = np.concatenate([x[s1 - 4800:s1], x[s0:s0 + 4800]], axis=0)
    h = sosfilt(sos, st, axis=0).sum(axis=1) ** 2
    w = 240                                         # 5 ms windows
    e = np.array([h[i:i + w].mean() for i in range(0, len(h) - w, w // 2)])
    seam = h[4800 - w // 2:4800 + w // 2].mean()
    return worst, 10 * np.log10(seam / (np.median(e) + 1e-30) + 1e-30)


def preecho_db(ref, new, onset_ms, lag):
    """energy in the 20 ms before the onset, new vs ref (dB increase; > +6 dB and above -60 dBFS = smeared ahead of the hit)"""
    o = int(onset_ms * SR / 1000); a = max(0, o - int(0.02 * SR))
    if o - a < 48: return None, None
    r = ref[a:o]; nw = new[a + lag:o + lag]
    er = 10 * np.log10(np.mean(r ** 2) + 1e-20); en = 10 * np.log10(np.mean(nw ** 2) + 1e-20)
    return en - er, en


def env_dev_db(ref, new, lag, band=(4000, 16000)):
    """smearing check: 2 ms band envelope (4-16 kHz), max |dB difference| over frames louder than -50 dB re the band peak"""
    from scipy.signal import butter, sosfilt
    sos = butter(4, band, 'bp', fs=SR, output='sos')
    n = min(len(ref), len(new) - lag)
    r = sosfilt(sos, ref[:n].sum(axis=1)); w = sosfilt(sos, new[lag:lag + n].sum(axis=1))
    f = 96
    er = np.array([np.mean(r[i:i + f] ** 2) for i in range(0, n - f, f)]); ew = np.array([np.mean(w[i:i + f] ** 2) for i in range(0, n - f, f)])
    if not len(er): return None
    top = er.max(); m = er > top * 1e-5
    d = np.abs(10 * np.log10((ew[m] + 1e-20) / (er[m] + 1e-20)))
    return float(np.percentile(d, 95))
