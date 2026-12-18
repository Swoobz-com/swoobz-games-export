"""AUDIO CONCEPT S9 cannon round 2: 4 variants x 4 demos + measurements. In-game balance from web/s9audio.js consts:
cannon cue 0.80, hit cue 0.75, drawn cue 0.30, sfx bus 0.85^2, music bus 0.55^2 with the draw duck -4 dB, master -1 dB.
Every variant plays at the CURRENT cannon's in-game loudness (the loudness match, section 2 of edit_cannon.py, + the
current's native offset), then all 16 demos share ONE output gain so the loudest peak is -1 dBFS."""
import numpy as np, json
from cannon_an import *
M = json.load(open('../cannon/edit/match.json')); up = 10 ** ((M['_match']['current_native_LUFS_M'] - M['_match']['target_LUFS_M']) / 20)
V = {'current': ('../cannon/edit/current_compare.wav', 1.0), 'A': ('../cannon/edit/cannon_a.wav', 0.0), 'B': ('../cannon/edit/cannon_b.wav', 0.0), 'C': ('../cannon/edit/cannon_c.wav', 0.0)}
SFXB, MUS, MASTER = 0.85 ** 2, 0.55 ** 2 * 10 ** (-4 / 20), 10 ** (-1 / 20)
hit = load('../edit/sfx_05_boat_hit.wav', 1)[:, 0].astype(np.float64); hit_on = 5.0
drawn = load('../edit/sfx_03_boat_land.wav', 1)[:, 0].astype(np.float64); drawn_on = 5.0
music = load('../edit/mus_a_cozy_harbour_loop.wav').astype(np.float64)
def place(buf, x, t_ms, onset_ms, g):
    i = int(round((t_ms - onset_ms) * 48)); j = max(0, -i); x = x[j:]; i = max(0, i)
    n = min(len(x), buf.shape[0] - i); buf[i:i + n] += (x[:n] * g)[:, None]
def demos(c, on):
    gc = up * 0.80 * SFXB; out = {}
    b = np.zeros((int(0.85 * SR), 2)); place(b, c, 50, on, gc); out['1_single'] = b
    b = np.zeros((int((0.05 + 9 * 0.34 + 0.55) * SR), 2)); [place(b, c, 50 + k * 340, on, gc) for k in range(10)]; out['2_ten_at_340ms'] = b
    b = np.zeros((int((0.05 + 9 * 0.15 + 0.55) * SR), 2)); [place(b, c, 50 + k * 150, on, gc) for k in range(10)]; out['3_ten_at_150ms'] = b
    T = 2.7; b = np.zeros((int(T * SR), 2)); mu = music[int(2.0 * SR):int(2.0 * SR) + b.shape[0]] * MUS
    f = int(0.08 * SR); mu[:f] *= np.linspace(0, 1, f)[:, None]; mu[-f:] *= np.linspace(1, 0, f)[:, None]; b += mu
    for k in range(4):
        s = 300 + k * 340; place(b, c, s, on, gc)
        if k in (0, 2): place(b, hit, s + 320, hit_on, 0.75 * SFXB)       # a picked tile: the impact at the landing
        else: place(b, drawn, s + 320, drawn_on, 0.30 * SFXB)             # not picked: the soft drawn splash
    out['4_draw_with_impact_and_music'] = b
    return out
allD = {}; meas = {}
for v, (p, on) in V.items():
    c = load(p, 1)[:, 0].astype(np.float64); allD[v] = demos(c, on)
    s0 = int(on * 48); x = c[s0:]; E = lambda a, b_: float(np.sum(x[int(a * 48):int(b_ * 48)] ** 2)); Et = E(0, 10000)
    xk = kw(np.concatenate([x, np.zeros(SR)])); Ek = lambda a, b_: float(np.sum(xk[int(a * 48):int(b_ * 48)] ** 2))
    # impact margin at +320 in-game balance: the impact (window 320-420) vs this shot's own tail and vs the NEXT boom (+340)
    hk = kw(np.concatenate([np.zeros(int(320 * 48)), hit[int(hit_on * 48):], np.zeros(SR)])) * 0.75
    ck = xk * up * 0.80
    nk = np.concatenate([np.zeros(int(340 * 48)), xk])[:len(ck)] * up * 0.80
    from scipy.signal import butter, sosfilt
    bp = lambda y: sosfilt(butter(4, [1000, 6000], 'band', fs=SR, output='sos'), y)
    hk_raw = np.concatenate([np.zeros(int(320 * 48)), hit[int(hit_on * 48):], np.zeros(SR)]) * 0.75
    nk_raw = np.concatenate([np.zeros(int(340 * 48)), x, np.zeros(SR)]) * up * 0.80
    n_ = min(len(hk_raw), len(nk_raw)); hk_raw, nk_raw = hk_raw[:n_], nk_raw[:n_]
    w = slice(int(320 * 48), int(420 * 48)); Eh = np.sum(hk[w] ** 2); Etail = np.sum(ck[w] ** 2); Enext = np.sum(nk[w] ** 2)
    dm = lambda a, b_: float(10 * np.log10(a / b_)) if b_ > 0 else float('inf')
    # overlap at 150 ms: the energy one shot still has after 150 ms, relative to its own first 150 ms (K-weighted), and the
    # measured level build-up of the 10 x 150 ms render (slots 3-9) over a single shot's first 150 ms
    r = allD[v]['3_ten_at_150ms'][:, 0]; rk = kw(r)
    slots = [np.sum(rk[int((50 + k * 150) * 48):int((50 + (k + 1) * 150) * 48)] ** 2) for k in range(3, 9)]
    single = np.sum(kw(allD[v]['1_single'][:, 0])[int(50 * 48):int(200 * 48)] ** 2)
    meas[v] = {'onset_in_file_ms': on, 'length_ms': round(len(x) / 48, 1), 'energy_first_120ms_pct': round(100 * E(0, 120) / Et, 1),
               'bands_pct': bands(x), 'phone_loss_dB': round(lufs_m(x) - lufs_m(phone(x)), 2),
               'overlap_150_dB': round(dm(Ek(150, 10000), Ek(0, 150)), 1), 'buildup_10x150_dB': round(float(10 * np.log10(np.mean(slots) / single)), 2),
               'tail_after_300ms': 'silent' if len(x) <= 300 * 48 else round(dm(E(300, 10000), Et), 1),
               'impact_vs_own_tail_dB': 'silent (cannon ended before +320)' if Etail < 1e-9 * Eh else round(dm(Eh, Etail), 1),
               'impact_vs_next_boom_1k6k_320_420_dB': round(dm(np.sum(bp(hk_raw)[w] ** 2), np.sum(bp(nk_raw)[w] ** 2)), 1),
               'impact_vs_next_boom_320_340_dB': 'next boom not started' ,
               'impact_vs_next_boom_320_420_dB': round(dm(Eh, Enext), 1)}
peak = max(np.abs(d).max() for v in allD for d in allD[v].values()); G = MASTER * min(1.0, 10 ** (-1 / 20) / (peak * MASTER))
for v in allD:
    for n, d in allD[v].items(): save_wav('../cannon/demos/%s_%s.wav' % (v, n), d * G)
meas['_render'] = {'common_output_gain_dB': round(20 * np.log10(G), 2), 'note': 'all variants at the current cannon in-game loudness; one common gain for peak -1 dBFS'}
json.dump(meas, open('../cannon/edit/measurements.json', 'w'), indent=1, default=float)
for v in ['current', 'A', 'B', 'C']: print(v, json.dumps(meas[v], default=float))
print(meas['_render'])
