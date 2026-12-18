"""SWOOB KENO S10 - null tests for the five comparison WAVs. Independent of render.py (imports nothing from it).

python nulltest.py        exit code 0 = every check PASS, 1 = any FAIL

It re-derives the cannon stem and the impact stem from the source files (../edit/sfx_04_cannon.wav, ../edit/sfx_05_boat_hit.wav),
the event list in timeline.json and the gains parsed from ../web/s9audio.js (cue GAIN, sfx slider default^2, master dB), then:
 1. all five files: 48 kHz, 24-bit, stereo, identical length
 2. cannonC_+0dB and impact_+0dB are sample-identical
 3. (cannonC_+2dB - cannonC_+0dB) - cannon_stem * (10^(2/20) - 1) * trim   -> residual peak <= -90 dBFS   (same for +4, and impact pair)
    trim = the value claimed in measurements.json; it is ALSO estimated by least squares from each difference and must agree
 4. the impact boost is one constant: per-impact gain estimated in every impact window, spread <= 0.001 dB
 5. true peak (4x oversampled) of every file <= -1.0 dBTP

python nulltest.py --controls   must-fail controls: the same checks on in-memory mutations (cannon +2.1 dB instead of +2,
one impact boosted 3 dB instead of 2, a -60 dB leak of the bed into one file). Each control must FAIL; exit 0 = all failed.
"""
import json, os, re, sys, wave
import numpy as np
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__)); S9 = os.path.normpath(os.path.join(HERE, '..')); SR = 48000
LIMIT_DBFS, TP_LIMIT = -90.0, -1.0
FILES = ['cannonC_+0dB', 'cannonC_+2dB', 'cannonC_+4dB', 'impact_+0dB', 'impact_+2dB']


def rd(path):
    with wave.open(path) as w:
        p = (w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()); raw = w.readframes(p[3])
    if p[1] == 2:
        x = np.frombuffer(raw, '<i2').astype(np.float64) / 32768.0
    else:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3).astype(np.int64)
        v = b[:, 0] + (b[:, 1] << 8) + (b[:, 2] << 16); v[v >= 1 << 23] -= 1 << 24
        x = v.astype(np.float64) / 8388608.0
    return x.reshape(-1, p[0]), p


def dbfs(v): return float(20 * np.log10(max(float(v), 1e-20)))


def main(mutate=None, quiet=False):
    js = open(os.path.join(S9, 'web', 's9audio.js'), encoding='utf-8').read()
    gain = {m.group(1): float(m.group(2)) for m in re.finditer(r"(\w+):\s*C\(\{\s*file:\s*'\w+',\s*GAIN:\s*([\d.]+)", js)}
    sfx_def = float(re.search(r'SFX_DEFAULT:\s*([\d.]+)', js).group(1)); master_db = float(re.search(r'MASTER_DB:\s*(-?[\d.]+)', js).group(1))
    chain = sfx_def ** 2 * 10 ** (master_db / 20)
    tl = json.load(open(os.path.join(HERE, 'timeline.json'))); meas = json.load(open(os.path.join(HERE, 'measurements.json')))
    trim = meas['_render']['master_trim_linear']

    X, P = {}, {}
    for f in FILES:
        X[f], P[f] = rd(os.path.join(HERE, f + '.wav'))
    if mutate: mutate(X, tl, trim)
    n = len(X[FILES[0]]); ok = True; rep = {}

    def check(name, cond, detail):
        nonlocal ok
        ok &= bool(cond); rep[name] = {'pass': bool(cond), **detail}
        if not quiet: print(('PASS ' if cond else 'FAIL ') + name, json.dumps(detail))

    check('format_and_length', all(P[f][:3] == (2, 3, SR) for f in FILES) and len({P[f][3] for f in FILES}) == 1,
          {'formats': {f: list(P[f]) for f in FILES}})
    check('impact+0_equals_cannonC+0', np.array_equal(X['cannonC_+0dB'], X['impact_+0dB']), {})

    def stem(cue, file_id):
        s = rd(os.path.join(S9, 'edit', file_id + '.wav'))[0][:, 0] * gain[cue] * chain; y = np.zeros(n)
        for e in tl['events']:
            if e['cue'] == cue:
                i = int(round(e['file_start_ms'] * SR / 1000)); m = min(len(s), n - i); y[i:i + m] += s[:m]
        return np.stack([y, y], 1)
    cannon, hit = stem('CANNON', 'sfx_04_cannon'), stem('HIT', 'sfx_05_boat_hit')

    for a, b, st, g_db, label in (('cannonC_+2dB', 'cannonC_+0dB', cannon, 2.0, 'null_cannon+2'), ('cannonC_+4dB', 'cannonC_+0dB', cannon, 4.0, 'null_cannon+4'),
                                  ('impact_+2dB', 'impact_+0dB', hit, 2.0, 'null_impact+2')):
        d = X[a] - X[b]; k = 10 ** (g_db / 20) - 1; r = d - st * k * trim
        est_trim = float(np.sum(d * st) / (k * np.sum(st * st)))
        check(label, dbfs(np.abs(r).max()) <= LIMIT_DBFS and abs(20 * np.log10(est_trim / trim)) < 1e-3,
              {'residual_peak_dBFS': round(dbfs(np.abs(r).max()), 1), 'residual_rms_dBFS': round(dbfs(np.sqrt(np.mean(r ** 2))), 1),
               'difference_peak_dBFS': round(dbfs(np.abs(d).max()), 1), 'trim_claimed_dB': round(20 * np.log10(trim), 4),
               'trim_least_squares_dB': round(20 * np.log10(est_trim), 4)})

    # the impact boost is ONE constant: estimate it separately in every impact window
    d = X['impact_+2dB'] - X['impact_+0dB']; per = []
    for e in tl['events']:
        if e['cue'] == 'HIT':
            i = int(round(e['file_start_ms'] * SR / 1000)); w = slice(i, i + int(0.346 * SR))
            s = hit[w] * trim; per.append(round(20 * np.log10(1 + np.sum(d[w] * s) / np.sum(s * s)), 5))
    check('impact_boost_one_constant', max(per) - min(per) <= 1e-3 and abs(np.mean(per) - 2.0) <= 1e-3,
          {'per_impact_boost_dB': per, 'n_impacts': len(per)})

    tp = {f: round(dbfs(np.abs(resample_poly(X[f], 4, 1, axis=0)).max()), 3) for f in FILES}
    check('true_peak_le_-1dBTP', max(tp.values()) <= TP_LIMIT, {'true_peak_dBTP': tp})
    if mutate: return ok, rep
    json.dump(rep, open(os.path.join(HERE, 'nulltest.result.json'), 'w'), indent=1)
    print('ALL PASS' if ok else 'SOME FAIL'); sys.exit(0 if ok else 1)


def controls():
    def cannon_21(X, tl, trim):      # cannon at +2.1 dB instead of +2.0 (the step is 1.2 % off)
        d = X['cannonC_+2dB'] - X['cannonC_+0dB']; X['cannonC_+2dB'] = X['cannonC_+0dB'] + d * (10 ** (2.1 / 20) - 1) / (10 ** (2 / 20) - 1)
    def one_impact_3db(X, tl, trim):  # the 3rd impact boosted 3 dB, the others 2 dB (an outcome-dependent boost)
        e = [e for e in tl['events'] if e['cue'] == 'HIT'][2]; i = int(round(e['file_start_ms'] * SR / 1000)); w = slice(i, i + int(0.346 * SR))
        d = X['impact_+2dB'][w] - X['impact_+0dB'][w]; X['impact_+2dB'][w] = X['impact_+0dB'][w] + d * (10 ** (3 / 20) - 1) / (10 ** (2 / 20) - 1)
    def bed_leak(X, tl, trim):        # something else changed: the +4 file carries a -60 dB copy of the +0 mix
        X['cannonC_+4dB'] = X['cannonC_+4dB'] + 1e-3 * X['cannonC_+0dB']
    res = {}
    for name, m in (('cannon_+2.1dB', cannon_21), ('one_impact_+3dB', one_impact_3db), ('bed_leak_-60dB', bed_leak)):
        ok, rep = main(m, quiet=True); failed = [k for k, v in rep.items() if not v['pass']]
        res[name] = {'caught': not ok, 'failed_checks': failed}; print(('CAUGHT ' if not ok else 'MISSED ') + name, failed)
    allc = all(v['caught'] for v in res.values())
    json.dump(res, open(os.path.join(HERE, 'nulltest.controls.json'), 'w'), indent=1)
    print('ALL CONTROLS CAUGHT' if allc else 'A CONTROL WAS MISSED'); sys.exit(0 if allc else 1)


if __name__ == '__main__':
    controls() if '--controls' in sys.argv else main()
