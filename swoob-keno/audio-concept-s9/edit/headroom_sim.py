"""SWOOB KENO S10 M3 · headroom: the loudest reachable output (every slider at 1.0) of a full round, offline.

Browser captures of a full round vary by 1-3 dB run to run, because cue coincidences (the hit at L+10 next to the following boom)
depend on timer jitter and on the bed phase. So this renders the game timelines from the source files with the module's exact
linear gain structure (CUE GAIN x bus slider^2 x master trim; draw duck on the beds during the round) and takes the WORST of N
trials. Jitter as in the game: the cannon is scheduled on the exact shot time, every landing (the anchor of HIT, CHEST and SINK)
comes 0..JIT ms late (the measured landing is frame-quantised), cues sharing an anchor keep their exact relative offsets, the lids
and the pick beats are exact. The bed phase is random. True peak = 4x oversampled (scipy resample_poly).
Worst case: every pick is a hit (10 hits back to back). Ducks as in the module: draw duck (music -4, amb -2 dB) during a round, key
duck (music -2 dB, 5 ms attack, 150 ms hold, 120 ms release) on every HIT / HINGE. Every cue plays (S10 M3b caps).
Mode suffix '_stall': one main-thread stall of 0..LATE_PLAY_MS (100 ms) per 500 ms at a random moment; every cue due inside it
starts at its end (the module plays a late cue at once), which can stack cues on one sample.

Run from this folder:  python headroom_sim.py [trials] [ceil]  ->  headroom.json (or headroom-ceil.json with the module's OUT_CEIL 0.51)
"""
import json, os, sys, wave
import numpy as np
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__)); SR = 48000
N = int(sys.argv[1]) if len(sys.argv) > 1 else 200; CEIL = 0.51 if 'ceil' in sys.argv[2:] else None; JIT = 17.0; rng = np.random.default_rng(7)
db = lambda d: 10 ** (d / 20)


def rd(name):
    with wave.open(os.path.join(HERE, name + '.wav'), 'rb') as w:
        x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float64) / 32768
        return x.reshape(-1, w.getnchannels())


GAIN = {'CANNON': 0.80, 'HIT': 0.75, 'CHEST': 0.55, 'SINK': 0.40, 'HINGE': 0.45, 'JINGLE': 0.50, 'DRAWN': 0.30, 'PRESS': 0.35, 'BREAK': 0.55, 'LAND': 0.55}
FILE = {'CANNON': 'sfx_04_cannon', 'HIT': 'sfx_05_boat_hit', 'CHEST': 'sfx_07_chest_surface', 'SINK': 'sfx_06_boat_sink',
        'HINGE': 'sfx_08a_lid_hinge', 'HINGE_T': 'sfx_08c_lid_hinge_turbo', 'JINGLE': 'sfx_08b_coin_jingle', 'DRAWN': 'sfx_03_boat_land',
        'PRESS': 'sfx_01_raft_press', 'BREAK': 'sfx_02_raft_break', 'LAND': 'sfx_03_boat_land'}
ONSET = {'sfx_01_raft_press': 5, 'sfx_02_raft_break': 5, 'sfx_03_boat_land': 5, 'sfx_04_cannon': 0, 'sfx_05_boat_hit': 5, 'sfx_06_boat_sink': 1,
         'sfx_07_chest_surface': 1, 'sfx_08a_lid_hinge': 1, 'sfx_08b_coin_jingle': 1, 'sfx_08c_lid_hinge_turbo': 1}
S = {k: rd(v)[:, 0] for k, v in FILE.items()}
BEDS = {'A': rd('mus_a_cozy_harbour_loop'), 'B': rd('mus_b_playful_adventure_loop')}; AMB = rd('amb_harbour_loop')


def timeline(mode):
    ev = []
    if mode == 'picks':                                     # outside a round: no draw duck
        for k in range(10):
            t = 300 * k; ev += [('PRESS', t), ('BREAK', t + 90), ('LAND', t + 140)]
        return ev, 3500, False
    turbo = mode == 'turbo'
    step, first, flight, chest, sink, gap, stag, hoff, coins = (150, 40, 140, 90, 114, 420, 40, 20, 120) if turbo else (340, 60, 320, 110, 150, 610, 70, 30, 180)
    for k in range(10):
        f = first + step * k; L = f + flight + rng.uniform(0, JIT); ev += [('CANNON', f), ('HIT', L + 10), ('CHEST', L + chest), ('SINK', L + sink)]
    lid0 = first + step * 9 + flight + gap
    for i in range(10):
        ev.append(('HINGE_T' if turbo else 'HINGE', lid0 + stag * i + hoff))
    ev.append(('JINGLE', lid0 + coins))
    return ev, lid0 + stag * 9 + 700, True


def render(mode, music, sl, jitter=True):
    stall = mode.endswith('_stall'); mode = mode.replace('_stall', '')
    ev, dur, duck = timeline(mode)
    if stall:
        wins = [(a, a + rng.uniform(0, 100)) for a in np.arange(0, dur, 500) + rng.uniform(0, 500, len(np.arange(0, dur, 500)))]
        ev = [(nm, next((b for a, b in wins if a <= t < b), t)) for nm, t in ev]
    n = int(dur * SR / 1000); mono = np.zeros(n); kd = np.ones(n)
    for name, t in ev:
        f = FILE[name]; key = name.replace('_T', ''); x = S[name]
        t = t - ONSET[f]; i = int(round(t * SR / 1000)); j = min(n, i + len(x))
        if i < n: mono[max(i, 0):j] += GAIN[key] * x[max(0, -i):j - i]
        if key in ('HIT', 'HINGE'):                        # key duck: attack tc 5 ms to -2 dB, hold 150 ms, release tc 120 ms
            a = max(i, 0); tt = np.arange(n - a) / SR; g = np.where(tt < 0.15, db(-2) + (1 - db(-2)) * np.exp(-tt / 0.005), 1 - (1 - db(-2)) * np.exp(-(tt - 0.15) / 0.12))
            kd[a:] = np.minimum(kd[a:], g)
    bed = BEDS[music]; p = rng.integers(0, len(bed)); pa = rng.integers(0, len(AMB))
    mus = np.take(bed, np.arange(p, p + n) % len(bed), axis=0); amb = np.take(AMB, np.arange(pa, pa + n) % len(AMB), axis=0)
    gm, ga, gs = sl
    out = mono[:, None] * gs + mus * (gm * kd)[:, None] * (db(-4) if duck else 1) + amb * ga * (db(-2) if duck else 1)
    m = max(sl); return out * db(-1) * (min(1, CEIL / m) if CEIL else 1)   # master trim x the output ceiling (js/keno-audio.js MIX.OUT_CEIL)


def peaks(y):
    tp = np.abs(resample_poly(y, 4, 1, axis=0)).max()
    return 20 * np.log10(np.abs(y).max()), 20 * np.log10(tp)


SLIDERS = {'max': (1.0, 1.0, 1.0), 'default': (0.55 ** 2, 0.6 ** 2, 0.85 ** 2)}
res = {'trials': N, 'jitter_ms': JIT, 'out_ceil': CEIL, 'cases': {}}
for sl in ('max', 'default'):
    for mode in ('turbo', 'normal', 'picks', 'turbo_stall', 'normal_stall'):
        for music in ('A', 'B'):
            tps = []
            for _ in range(N):
                sp, tp = peaks(render(mode, music, SLIDERS[sl])); tps.append(tp)
            tps = np.array(tps); k = f'{mode}_{music}_{sl}'
            res['cases'][k] = {'true_peak_worst_dBTP': round(float(tps.max()), 2), 'p99': round(float(np.percentile(tps, 99)), 2), 'median': round(float(np.median(tps)), 2)}
            print(k, res['cases'][k])
worst = max(v['true_peak_worst_dBTP'] for k, v in res['cases'].items() if k.endswith('_max'))
res['worst_all_max_dBTP'] = worst
json.dump(res, open(os.path.join(HERE, 'headroom-ceil.json' if CEIL else 'headroom.json'), 'w'), indent=1)
print('worst all-max', worst)
