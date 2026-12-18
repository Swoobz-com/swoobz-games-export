"""SWOOB KENO S11b · headroom with the CHOKE rule (js/keno-audio.js CHOKE), offline, worst of N.

Same renderer and gain structure as headroom_sim.py (CUE GAIN x bus slider^2 x master trim x OUT_CEIL; draw duck; key duck on
HIT/HINGE; 4x oversampled true peak; random bed phase). Two things are new:
 1. The module's scheduling rule is applied to every cue, as js/keno-audio.js schedule() does it:
    - cues in CHOKE (DRAWN, HIT, CHEST, SINK, HINGE): the onset always plays; if the latest same-cue start is less than MIN_GAP (30 ms)
      before it, it moves to that start + 30 ms (later only; more than LATE_PLAY_MS 100 ms after its intended time = dropped-burst);
      every older same-cue voice that started less than SPACING before it is faded linearly to 0 over the last FADE (12 ms) before
      the new onset; a full voice cap steals (fades) the oldest;
    - CANNON / JINGLE: "drop, never shift" on SPACING and MAX as before.
    SPACING / MAX: CUE (normal) or TURBO (turbo). rule 'old' = the S10/S11 "drop, never shift" for every cue (comparison).
 2. S11 timelines: since S11 the landing / chest / wreck cues are handed over after their first VISIBLE frame, so their times follow
    the pictures, not the plan. Modes:
    - turbo / normal: the S10 timelines (landing jitter 0..17 ms), for comparison with headroom-ceil.json;
    - turbo_bunch / normal_bunch: every landing picture is 0..LAG_MAX late (4x CPU: 80-380 ms, verotty S11 r5) with the order kept;
      chest and wreck follow their own landing picture (+ table offsets) plus their own 0..17 ms; plus a SAMEFRAME_P chance per landing
      that it shows in the SAME frame as the previous one (a stall burst: several landings committed on one frame);
    - turbo_stall / normal_stall: as headroom_sim.py (a stall of 0..100 ms per 500 ms, every cue due inside it at its end).
    The cannon stays on its planned shot time (it is not a committed cue).
Worst case = every pick a hit (10 hits back to back), as in S10.

Run from this folder:  python headroom_sim_s11b.py [trials] [seed] [out.json] [modes,comma,separated]  ->  headroom-ceil-s11b.json (OUT_CEIL 0.51 always)
S11b run of record: 6 processes (one mode each, seed 11+i, 400 trials) merged by merge_s11b.py into headroom-ceil-s11b.json.
"""
import json, os, sys, wave
import numpy as np
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__)); SR = 48000
N = int(sys.argv[1]) if len(sys.argv) > 1 else 200; CEIL = 0.51; JIT = 17.0; LAG_MAX = 380.0; SAMEFRAME_P = float(os.environ.get('SIM_SFP', '0.25'))
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 11; rng = np.random.default_rng(SEED)
OUTNAME = sys.argv[3] if len(sys.argv) > 3 else 'headroom-ceil-s11b.json'
FLOORS_ON = os.environ.get('SIM_FLOOR', '1') != '0'
MODES = sys.argv[4].split(',') if len(sys.argv) > 4 else ['turbo', 'normal', 'turbo_bunch', 'normal_bunch', 'turbo_stall', 'normal_stall']   # parallel runs: one mode each, then merge
db = lambda d: 10 ** (d / 20)


def rd(name):
    with wave.open(os.path.join(HERE, name + '.wav'), 'rb') as w:
        x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float64) / 32768
        return x.reshape(-1, w.getnchannels())


GAIN = {'CANNON': 0.80, 'HIT': 0.75, 'CHEST': 0.55, 'SINK': 0.40, 'HINGE': 0.45, 'JINGLE': 0.50, 'DRAWN': 0.30}
FILE = {'CANNON': 'sfx_04_cannon', 'HIT': 'sfx_05_boat_hit', 'CHEST': 'sfx_07_chest_surface', 'SINK': 'sfx_06_boat_sink',
        'HINGE': 'sfx_08a_lid_hinge', 'HINGE_T': 'sfx_08c_lid_hinge_turbo', 'JINGLE': 'sfx_08b_coin_jingle', 'DRAWN': 'sfx_03_boat_land'}
ONSET = {'sfx_03_boat_land': 5, 'sfx_04_cannon': 0, 'sfx_05_boat_hit': 5, 'sfx_06_boat_sink': 1, 'sfx_07_chest_surface': 1,
         'sfx_08a_lid_hinge': 1, 'sfx_08b_coin_jingle': 1, 'sfx_08c_lid_hinge_turbo': 1}
S = {k: rd(v)[:, 0] for k, v in FILE.items()}
BEDS = {'A': rd('mus_a_cozy_harbour_loop'), 'B': rd('mus_b_playful_adventure_loop')}; AMB = rd('amb_harbour_loop')
# js/keno-audio.js CUE / TURBO (MAX, SPACING) and CHOKE
CAP_N = {'CANNON': (2, 150), 'DRAWN': (2, 150), 'HIT': (2, 150), 'CHEST': (3, 150), 'SINK': (2, 150), 'HINGE': (3, 60), 'JINGLE': (1, 0)}
CAP_T = {'CANNON': (3, 100), 'DRAWN': (4, 100), 'HIT': (4, 100), 'CHEST': (5, 100), 'SINK': (4, 100), 'HINGE': (5, 30), 'JINGLE': (1, 0)}
CHOKE = ('DRAWN', 'HIT', 'CHEST', 'SINK', 'HINGE'); MIN_GAP = 30.0; FADE = 12.0; FADE_MIN = 4.0; LATE_PLAY = 100.0
FLOOR = {'DRAWN': 40.0, 'HIT': 120.0, 'CHEST': 150.0, 'SINK': 155.0, 'HINGE': 110.0}   # S11t9 choke floor (js/keno-audio.js CHOKE.FLOOR_MS)
PH = float(os.environ.get('SIM_PH', '0.5'))   # '_mix' modes: chance a landing is a HIT (else a miss: DRAWN only), verotty S11b headroom_mix.py
LEN = {k: len(v) * 1000 / SR for k, v in S.items()}


def timeline(mode):
    mix = mode.endswith('_mix'); mode = mode.replace('_mix', ''); turbo = mode.startswith('turbo'); bunch = mode.endswith('_bunch')
    step, first, flight, chest, sink, gap, stag, hoff, coins = (150, 40, 140, 90, 114, 420, 40, 20, 120) if turbo else (340, 60, 320, 110, 150, 610, 70, 30, 180)
    ev = []; prevL = -1e9
    for k in range(10):
        f = first + step * k
        if bunch:
            L = f + flight + rng.uniform(0, LAG_MAX)
            if rng.random() < SAMEFRAME_P and prevL > 0: L = prevL          # committed on the same frame as the previous landing
            L = max(L, prevL)                                                 # pictures keep their order
        else:
            L = f + flight + rng.uniform(0, JIT)
        prevL = L
        j = (lambda: rng.uniform(0, JIT)) if bunch else (lambda: 0.0)
        if mix and rng.random() >= PH: ev += [('CANNON', f), ('DRAWN', L + 10)]          # a MISS landing (DRAWN 0.30), no chest / wreck
        else: ev += [('CANNON', f), ('HIT', L + 10), ('CHEST', L + chest + j()), ('SINK', L + sink + j())]
    lid0 = first + step * 9 + flight + gap + (LAG_MAX if bunch else 0)
    for i in range(10):
        ev.append(('HINGE_T' if turbo else 'HINGE', lid0 + stag * i + hoff + (rng.uniform(0, JIT) if bunch else 0)))
    ev.append(('JINGLE', lid0 + coins))
    return ev, lid0 + stag * 9 + 900, turbo


def schedule(ev, turbo, rule):
    """Events in intended-time order -> voices {key, nm, start, end, fa, fb} + counts."""
    caps = CAP_T if turbo else CAP_N; voices = []; last = {}; cnt = {'played': 0, 'dropped': 0, 'choked': 0, 'shifted': 0, 'by': {}}
    for nm, t in sorted(ev, key=lambda e: e[1]):
        key = nm.replace('_T', ''); mx, sp = caps[key]; ln = LEN[nm]
        if rule == 'choke' and key in CHOKE:
            when = t
            ls = max([v['start'] for v in voices if v['key'] == key and v['end'] > t] + [-1e9])
            if ls > when - MIN_GAP:
                when = ls + MIN_GAP
                if when - t > LATE_PLAY: cnt['dropped'] += 1; cnt['by'][key] = cnt['by'].get(key, 0) + 1; continue
                cnt['shifted'] += 1
            live = [v for v in voices if v['key'] == key and v['end'] > when]
            ch = [v for v in live if v['start'] < when and when - v['start'] < sp - 0.5]
            left = sorted([v for v in live if v not in ch], key=lambda v: v['start'])
            while len(left) >= mx: ch.append(left.pop(0))
            for v in ch:
                if v.get('fb') is None:
                    fl = v['start'] + (FLOOR[key] if FLOORS_ON else 0.0)
                    if fl >= v['end']: continue                                   # plays out (floor past its end)
                    if fl > when - FADE: a = fl; b = a + FADE                   # S11t9: never before the floor; overlap until then
                    else: a = max(v['start'], when - FADE); b = max(when, a + FADE_MIN)
                    v['fa'], v['fb'], v['end'] = a, b, b; cnt['choked'] += 1
            voices.append({'key': key, 'nm': nm, 'start': when, 'end': when + ln}); cnt['played'] += 1
        else:
            L = last.get(key)
            if L is not None and t - L < sp - 0.5: cnt['dropped'] += 1; cnt['by'][key] = cnt['by'].get(key, 0) + 1; continue
            if len([v for v in voices if v['key'] == key and v['end'] > t]) >= mx: cnt['dropped'] += 1; cnt['by'][key] = cnt['by'].get(key, 0) + 1; continue
            voices.append({'key': key, 'nm': nm, 'start': t, 'end': t + ln}); last[key] = t; cnt['played'] += 1
    return voices, cnt


def render(mode, music, sl, rule):
    stall = '_stall' in mode; base = mode.replace('_stall', '')
    ev, dur, turbo = timeline(base)
    if stall:
        wins = [(a, a + rng.uniform(0, 100)) for a in np.arange(0, dur, 500) + rng.uniform(0, 500, len(np.arange(0, dur, 500)))]
        ev = [(nm, next((b for a, b in wins if a <= t < b), t)) for nm, t in ev]
    voices, cnt = schedule(ev, turbo, rule)
    n = int(dur * SR / 1000); mono = np.zeros(n); kd = np.ones(n)
    for v in voices:
        x = S[v['nm']] * GAIN[v['key']]; f = FILE[v['nm']]
        if v.get('fb') is not None:                                   # the choke: linear fade to 0, silent after
            tt = np.arange(len(x)) * 1000 / SR + v['start']
            g = np.clip((v['fb'] - tt) / max(1e-9, v['fb'] - v['fa']), 0, 1); g[tt < v['fa']] = 1; x = x * g
        i = int(round((v['start'] - ONSET[f]) * SR / 1000)); j = min(n, i + len(x))
        if i < n: mono[max(i, 0):j] += x[max(0, -i):j - i]
        if v['key'] in ('HIT', 'HINGE'):
            a = max(i, 0); tt = np.arange(n - a) / SR
            g = np.where(tt < 0.15, db(-2) + (1 - db(-2)) * np.exp(-tt / 0.005), 1 - (1 - db(-2)) * np.exp(-(tt - 0.15) / 0.12))
            kd[a:] = np.minimum(kd[a:], g)
    bed = BEDS[music]; p = rng.integers(0, len(bed)); pa = rng.integers(0, len(AMB))
    mus = np.take(bed, np.arange(p, p + n) % len(bed), axis=0); amb = np.take(AMB, np.arange(pa, pa + n) % len(AMB), axis=0)
    gm, ga, gs = sl
    out = mono[:, None] * gs + mus * (gm * kd)[:, None] * db(-4) + amb * ga * db(-2)
    return out * db(-1) * min(1, CEIL / max(sl)), cnt, mono


def tp(y): return 20 * np.log10(np.abs(resample_poly(y, 4, 1, axis=0)).max())


SLIDERS = {'max': (1.0, 1.0, 1.0), 'default': (0.55 ** 2, 0.6 ** 2, 0.85 ** 2)}
res = {'trials': N, 'seed': SEED, 'floors': FLOOR if FLOORS_ON else None, 'p_hit_mix': PH, 'jitter_ms': JIT, 'lag_max_ms': LAG_MAX, 'same_frame_p': SAMEFRAME_P, 'out_ceil': CEIL, 'budget_dBTP': -1.0, 'cases': {}}
for sl in ('max', 'default'):
    for mode in MODES:
        for rule in ('choke', 'old'):
            if sl == 'default' and rule == 'old': continue
            for music in ('A', 'B'):
                tps, sfx, drops, shifts, chokes, by = [], [], [], [], [], {}
                for _ in range(N):
                    y, c, mono = render(mode, music, SLIDERS[sl], rule); tps.append(tp(y))
                    sfx.append(20 * np.log10(np.abs(resample_poly(mono, 4, 1)).max()))
                    drops.append(c['dropped']); shifts.append(c['shifted']); chokes.append(c['choked'])
                    for kk, vv in c['by'].items(): by[kk] = by.get(kk, 0) + vv
                tps = np.array(tps); k = f'{mode}_{rule}_{music}_{sl}'
                res['cases'][k] = {'true_peak_worst_dBTP': round(float(tps.max()), 2), 'p99': round(float(np.percentile(tps, 99)), 2), 'median': round(float(np.median(tps)), 2),
                                   'sfx_sum_worst_dBTP_before_bus': round(float(max(sfx)), 2), 'drops_per_round_mean': round(float(np.mean(drops)), 2), 'drops_max': int(max(drops)),
                                   'shifted_mean': round(float(np.mean(shifts)), 2), 'choked_mean': round(float(np.mean(chokes)), 2), 'drops_by_cue_total': by}
                print(k, res['cases'][k], flush=True)
worst = max(v['true_peak_worst_dBTP'] for k, v in res['cases'].items() if k.endswith('_max') and '_choke_' in k)
res['worst_all_max_choke_dBTP'] = worst; res['within_budget'] = worst <= -1.0
json.dump(res, open(os.path.join(HERE, OUTNAME), 'w'), indent=1)
print('worst all-max (choke rule)', worst, 'budget -1.0 ->', 'OK' if worst <= -1.0 else 'OVER')
