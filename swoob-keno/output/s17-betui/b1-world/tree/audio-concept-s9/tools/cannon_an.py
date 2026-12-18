"""AUDIO CONCEPT S9 cannon round 2: shared analysis (BS.1770 K-weighting, bands, phone proxy)."""
import numpy as np
from scipy.signal import butter, sosfilt, lfilter
from au import *
KB1, KA1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]   # BS.1770 @48k
KB2, KA2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
def kw(m): return lfilter(KB2, KA2, lfilter(KB1, KA1, m))
def lufs_m(m, t0=0, win=0.4):          # momentary loudness, mono, 400 ms window from t0 (ungated)
    seg = np.zeros(int(win * SR)); s = m[int(t0 * SR):int(t0 * SR) + len(seg)]; seg[:len(s)] = s
    return -0.691 + 10 * np.log10(np.mean(kw(seg) ** 2) + 1e-20)
def bands(m):
    S = np.abs(np.fft.rfft(m)) ** 2; f = np.fft.rfftfreq(len(m), 1 / SR); t = S.sum()
    b = lambda a, c: float(100 * S[(f >= a) & (f < c)].sum() / t)
    return {'<150': round(b(0, 150), 1), '150-600': round(b(150, 600), 1), '600-2k': round(b(600, 2000), 1), '>2k': round(b(2000, 24000), 1)}
def hp(m, f, order=4): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), m)
def phone(m): return hp(m, 300, 4)
def energy(m, a_ms, b_ms): return float(np.sum(m[int(a_ms * 48):int(b_ms * 48)] ** 2))
