"""AUDIO CONCEPT S9 loop tool: tempo + downbeat grid -> loop points -> zero-crossing refine -> baked equal-power
crossfade -> sample-level seam metrics. usage: python loop.py <raw> <out_id> <bars|seconds> <F_ms> <music|amb> [steady_end_s]"""
import numpy as np, json, sys
from scipy.signal import stft, butter, sosfilt
from au import *
from music_an import flux, tempo

def downbeats(x, bpm):
    m = x.mean(1); beat = 60 / bpm
    d, hop = flux(m)
    lo = sosfilt(butter(4, 200, 'low', fs=SR, output='sos'), m); dl, _ = flux(lo)
    n = len(d); t = np.arange(n) * hop
    best = None
    for ph in np.arange(0, beat, 0.005):                       # beat phase
        idx = ((np.arange(ph, t[-1], beat)) / hop).round().astype(int); idx = idx[idx < n]
        sc = d[idx].sum()
        if best is None or sc > best[0]: best = (sc, ph)
    ph = best[1]; beats = np.arange(ph, t[-1], beat)
    scores = []
    for k in range(4):                                       # which beat of 4 is the downbeat: low-band onset energy
        idx = (beats[k::4] / hop).round().astype(int); idx = idx[idx < n]; scores.append(dl[idx].mean())
    k = int(np.argmax(scores)); return beats[k::4], ph, scores

def zc_pair(x, i, rad):
    """the sample within +-rad where |L| + |R| is smallest and both slopes point the same way (a stereo near-zero-crossing)"""
    j = np.arange(max(1, i - rad), min(len(x), i + rad))
    L1, R1 = x[j, 0], x[j, 1]; sl = np.sign(x[j, 0] - x[j - 1, 0]) == np.sign(x[j, 1] - x[j - 1, 1])
    c = np.abs(L1) + np.abs(R1) + np.where(sl, 0, 1.0)
    k = int(np.argmin(c)); return int(j[k]), bool(sl[k]) and float(np.abs(L1[k]) + np.abs(R1[k])) < 0.01

def spec(a):
    f, _, Z = stft(a.mean(1), SR, nperseg=2048, noverlap=1024); M = np.log1p(np.abs(Z) * 100); return M
def sim(a, b):
    A, B = spec(a), spec(b); n = min(A.shape[1], B.shape[1]); A, B = A[:, :n].ravel(), B[:, :n].ravel()
    return float(np.dot(A - A.mean(), B - B.mean()) / (np.linalg.norm(A - A.mean()) * np.linalg.norm(B - B.mean())))

def natural(x, y, s2, e2, bpm):
    """the seam against the music's OWN transition into the loop-start downbeat, plus self-similarity"""
    W = 9600; rms = lambda a: db(np.sqrt(np.mean(a ** 2)))
    out = {}
    if s2 >= W: out['level_end_vs_natural_leadin_dB'] = round(float(rms(y[-W:]) - rms(x[s2 - W:s2])), 2)
    out['level_after_end_vs_after_start_dB'] = round(float(rms(x[e2:e2 + W]) - rms(x[s2:s2 + W])), 2) if e2 + W <= len(x) else None
    D = 2 * SR
    if e2 + D <= len(x): out['sim_after_end_vs_after_start'] = round(sim(x[e2:e2 + D], x[s2:s2 + D]), 3)
    if s2 >= D: out['sim_before_end_vs_before_start'] = round(sim(x[e2 - D:e2], x[s2 - D:s2]), 3)
    if bpm:
        bar = int(round(4 * 60 / bpm * SR))
        ref = [sim(x[s2 + k * bar:s2 + k * bar + D], x[s2 + (k + 8) * bar:s2 + (k + 8) * bar + D]) for k in range(0, 8) if s2 + (k + 8) * bar + D <= len(x)]
        out['sim_reference_same_phrase_8_bars_apart_median'] = round(float(np.median(ref)), 3)
    return out

def metrics(y, bpm=None):
    n = len(y); W = np.concatenate([y[-SR:], y[:SR]])        # wrapped: seam at index SR
    dx = np.abs(np.diff(y, axis=0)); p999 = np.percentile(dx, 99.9, axis=0)
    step = np.abs(y[0] - y[-1])                              # the sample-level jump across the seam
    near = np.abs(np.diff(W[SR - 240:SR + 240], axis=0)).max(0)
    rms = lambda a: db(np.sqrt(np.mean(a ** 2)))
    lv = rms(W[SR - 9600:SR]) - rms(W[SR:SR + 9600])
    def cen(a):
        f, _, Z = stft(a.mean(1), SR, nperseg=4096); P = (np.abs(Z) ** 2).sum(1); return (f * P).sum() / P.sum()
    c0, c1 = cen(W[SR - 9600:SR]), cen(W[SR:SR + 9600])
    e3, _ = rms_env(y.mean(1), 3000, 1000); st = db(e3)
    out = {'seam_step_L_R': [round(float(v), 5) for v in step], 'seam_maxdx_5ms_L_R': [round(float(v), 5) for v in near],
           'p99_9_dx_L_R': [round(float(v), 5) for v in p999], 'click_ratio': round(float((near / p999).max()), 3),
           'rms_before_minus_after_dB': round(float(lv), 2), 'centroid_before_after_Hz': [round(c0), round(c1)],
           'centroid_diff_pct': round(abs(c0 - c1) / max(c0, c1) * 100, 1),
           'st3s_range_dB': round(float(st.max() - st.min()), 1), 'st3s_max_over_mean_dB': round(float(st.max() - db(np.mean(10 ** (st / 20)))), 1)}
    if bpm:
        m = W.mean(1); d, hop = flux(m); beat = 60 / bpm
        seam = SR / SR                                        # seam at 1.0 s in W
        pk = lambda t: t + (np.argmax(d[int((t - 0.06) / hop):int((t + 0.06) / hop)]) * hop - 0.06)
        b_before, b_after = pk(seam - beat), pk(seam)       # onsets one beat before and at the seam
        out['beat_interval_across_seam_ms'] = round((b_after - b_before) * 1000, 1); out['beat_ms_expected'] = round(beat * 1000, 1)
    return out

if __name__ == '__main__':
    raw, oid, length, F_ms, kind = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), sys.argv[5]
    steady_end = float(sys.argv[6]) if len(sys.argv) > 6 else None
    x = load('../raw/' + raw); n = len(x); info = {'raw': raw, 'kind': kind, 'crossfade_ms': F_ms}
    F = int(F_ms * SR / 1000)
    if kind == 'music':
        bpm = tempo(flux(x.mean(1))[0], 0.01); bars = int(length); db_, ph, sc = downbeats(x, bpm)
        L = int(round(bars * 4 * 60 / bpm * SR)); end_lim = (steady_end or n / SR) * SR - F
        cands = [int(t * SR) for t in db_ if t * SR + L <= end_lim]
        pick = [c for c in cands if c >= 60 / bpm * 4 * SR * 0.95] or cands   # >= ~1 bar in if possible
        import os
        if os.environ.get('LOOP_START_S'): pick = [min(cands, key=lambda c: abs(c / SR - float(os.environ['LOOP_START_S'])))]
        s = pick[0]; info.update({'bpm_measured': round(bpm, 3), 'beat_phase_s': round(ph, 3), 'downbeat_scores': [round(float(v), 1) for v in sc],
                                 'bars': bars, 'loop_len_samples_grid': L, 'candidate_starts_s': [round(c / SR, 3) for c in cands[:6]]})
    else:
        bpm = None; L = int(float(length) * SR); s = 0 if n >= L + F else 0
    e = s + L
    s2, ok1 = zc_pair(x, s, 144); e2, ok2 = zc_pair(x, e, 144)
    info.update({'loop_start_grid_s': round(s / SR, 5), 'loop_start_s': round(s2 / SR, 5), 'loop_end_s': round(e2 / SR, 5),
                 'loop_len_samples': e2 - s2, 'loop_len_s': round((e2 - s2) / SR, 5), 'zero_cross_found': [ok1, ok2],
                 'zc_shift_ms': [round((s2 - s) / 48, 2), round((e2 - e) / 48, 2)]})
    y = x[s2:e2].copy()
    import os
    if os.environ.get('DETREND') == '1':      # level automation: flatten a slow loudness drift (fit on 3 s RMS in dB)
        e3, _ = rms_env(y.mean(1), 3000, 1000); tt = np.arange(len(e3)) + 1.5; k, c = np.polyfit(tt, db(e3), 1)
        tg = np.arange(len(y)) / SR; g = 10 ** (-(k * (tg - tg.mean())) / 20)
        y *= g[:, None]; x = x.copy(); x[:s2] *= g[0]; x[e2:] *= g[-1]          # lead-in at the start gain, tail at the end gain
        info['detrend_dB_per_s'] = round(float(k), 4); info['detrend_total_dB'] = round(float(-k * tg[-1]), 2)
    info['before_bake'] = metrics(y, bpm)
    if e2 + F <= n:                                           # bake: overlap the material after the loop end onto the start
        r = np.linspace(0, 1, F)[:, None]
        y[:F] = x[s2:s2 + F] * np.sqrt(r) + x[e2:e2 + F] * np.sqrt(1 - r)
        info['baked'] = True
    else:
        info['baked'] = False
    info['after_bake'] = metrics(y, bpm); info['after_bake'].update(natural(x, y, s2, e2, bpm))
    save_wav('../edit/%s.wav' % oid, y); info['lufs'] = lufs('../edit/%s.wav' % oid)
    json.dump(info, open('../edit/%s.json' % oid, 'w'), indent=1, default=float)
    print(json.dumps(info, default=float))
