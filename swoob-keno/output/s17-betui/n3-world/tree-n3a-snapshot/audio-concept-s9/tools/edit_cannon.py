"""AUDIO CONCEPT S9 cannon round 2 edit (identical for A/B/C): causal 40 Hz high-pass (4th order; removes the 5-40 Hz
swell no speaker plays), onset at file 0 (the takes start ON the attack: no silence to trim) with a 0.5 ms raised-cosine
fade-in, cut at the first point <= -30 dB below the loudest 10 ms (clamped to 200-260 ms), cos^2 tail fade over the last
80 ms. Then ALL four variants (A, B, C and the CURRENT cannon, untouched in edit/) are loudness-matched on BS.1770
momentary loudness (400 ms window from the onset, mono, K-weighted, ungated): target = the current cannon's -14.9 LUFS-M,
lowered for everyone if any candidate would peak above -1 dBFS. The current file stays untouched; its comparison copy only
gets the common gain."""
import numpy as np, json
from cannon_an import *
OUT = '../cannon/edit/'
res = {}
cur = load('../edit/sfx_04_cannon.wav', 1)[:, 0].astype(np.float64)
target = lufs_m(cur)
proc = {}
for k in 'abc':
    raw = load('../cannon/raw/cannon_%s_take1.wav' % k).mean(1).astype(np.float64)
    h = hp(raw, 40)
    e10 = db(np.array([np.sqrt(np.mean(h[i:i + 480] ** 2)) for i in range(0, len(h) - 480, 48)]))
    ip = int(np.argmax(e10)); below = np.where(e10[ip:] < e10[ip] - 30)[0]
    t30 = ip + int(below[0]) if len(below) else len(e10)
    L = int(min(260, max(200, t30 + 20)))
    y = h[:L * 48].copy(); fi = 24; y[:fi] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, fi))
    nf = 80 * 48; y[-nf:] *= np.cos(np.linspace(0, np.pi / 2, nf)) ** 2
    proc[k] = y; res['cannon_' + k] = {'raw': 'cannon_%s_take1.wav' % k, 'onset_raw_ms': 0.0, 'onset_in_file_ms': 0.0,
        'minus30dB_at_ms': t30, 'length_ms': L, 'loudest_10ms_at_ms': ip + 5}
# common gain: everyone to the target, unless a peak would exceed -1 dBFS -> lower the target for all
g = {k: 10 ** ((target - lufs_m(y)) / 20) for k, y in proc.items()}
over = max(db(np.abs(proc[k] * g[k]).max()) for k in proc) + 1.0
tgt = target - max(0.0, over)
for k, y in proc.items():
    gg = 10 ** ((tgt - lufs_m(y)) / 20); z = y * gg
    save_wav(OUT + 'cannon_%s.wav' % k, z[:, None])
    res['cannon_' + k].update({'lufs_m_before': round(lufs_m(y), 2), 'gain_dB': round(20 * np.log10(gg), 2), 'lufs_m_after': round(lufs_m(z), 2), 'peak_dBFS': round(db(np.abs(z).max()), 2)})
cg = 10 ** ((tgt - target) / 20)
res['current'] = {'file': 'edit/sfx_04_cannon.wav (untouched)', 'lufs_m_before': round(target, 2), 'compare_gain_dB': round(20 * np.log10(cg), 2),
                  'lufs_m_after': round(lufs_m(cur * cg), 2), 'peak_dBFS': round(db(np.abs(cur * cg).max()), 2), 'length_ms': round(len(cur) / 48, 1), 'onset_in_file_ms': 1.0}
save_wav(OUT + 'current_compare.wav', (cur * cg)[:, None])
res['_match'] = {'method': 'BS.1770 K-weighted momentary loudness, 400 ms from onset, mono, ungated', 'target_LUFS_M': round(tgt, 2), 'current_native_LUFS_M': round(target, 2)}
json.dump(res, open(OUT + 'match.json', 'w'), indent=1)
print(json.dumps(res, indent=1))
