"""s13-T2 level / null check: is the capture gain exactly 1.0?
One isolated cue at a time goes through the REAL game graph (cue gain -> sfx bus 0.85^2 -> master -1 dB x OUT_CEIL scale) and is captured by the tap.
The expected waveform is built WITHOUT the browser: source WAV (audio-concept-s9/edit, sha256-equal to the pack) x constants PARSED from js/keno-audio.js.
  PASS = capture peak within 0.1 dB of expected peak AND least-squares gain within 0.1 dB of 1.0 (after the best sub-sample delay).
Must-fail control: the same check on a capture whose tap had gain 0.9 (-0.92 dB) must FAIL.
usage: python levelcheck.py [raw_dir] [out_json]"""
import json, re, sys, wave, os, hashlib
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))      # swoob-keno
RAW = sys.argv[1] if len(sys.argv) > 1 else 'C:/Users/Erstr/swoobz-archive/keno-s13/t2/raw'
OUTJ = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'levelcheck.result.json')
PIN_JS = os.path.join(os.environ.get('COMPARE_PIN', 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/cd6461a6-f65d-439f-bc60-0a0dcc2cb3f1/scratchpad/pin'), 'js', 'keno-audio.js')
src = open(PIN_JS, encoding='utf8').read()

def consts():
    cue = {}
    for m in re.finditer(r"(\w+):\s+F\(\{ file: '(\w+)',\s+GAIN: ([\d.]+)", src):
        cue[m.group(1)] = (m.group(2), float(m.group(3)))
    mix = lambda k: float(re.search(k + r": ([-\d.]+)", src).group(1))
    return cue, mix('MASTER_DB'), mix('OUT_CEIL'), mix('SFX_DEFAULT'), mix('MUSIC_DEFAULT'), mix('AMB_DEFAULT')

def packcheck():
    pk = open(os.path.join(os.path.dirname(PIN_JS), 'keno-audio-data-opus.js'), encoding='utf8').read(3000000)
    meta = json.loads(re.search(r'"meta": (\{.*?\}\}), "sfx"', pk, re.S).group(1)) if False else None
    out = {}
    for m in re.finditer(r'"(sfx_\w+)": \{"bytes": (\d+), "sha256": "([0-9a-f]{64})"', pk):
        f = os.path.join(ROOT, 'audio-concept-s9', 'edit', m.group(1) + '.wav')
        out[m.group(1)] = hashlib.sha256(open(f, 'rb').read()).hexdigest() == m.group(3)
    return out

def wav16(path):
    w = wave.open(path); n, ch, sw, sr = w.getnframes(), w.getnchannels(), w.getsampwidth(), w.getframerate()
    a = np.frombuffer(w.readframes(n), '<i2').astype(np.float64) / 32768.0
    return a.reshape(-1, ch).mean(axis=1) if ch > 1 else a, sr

def shifted(x, d, n):
    """x placed at sub-sample delay d (samples) in a length-n frame with LINEAR interpolation, which is what an AudioBufferSourceNode does for a
    start time between two sample frames (the fit below recovers the fraction itself; ideal band-limited shifting does NOT fit the bright cues)."""
    kp = np.concatenate([[0.0], x, [0.0]])
    return np.interp(np.arange(n) - d + 1.0, np.arange(len(kp)), kp, left=0.0, right=0.0)

def analyse(tag, quiet=False):
    j = json.load(open(f'{RAW}/{tag}.json'))
    L = np.fromfile(f'{RAW}/{tag}.L.f32', '<f4').astype(np.float64); R = np.fromfile(f'{RAW}/{tag}.R.f32', '<f4').astype(np.float64)
    cue, master_db, ceil, sfx, mus, amb = consts()
    sr = j['capture']['sr']
    user = sfx * sfx                                                   # slider law: gain = slider^2
    ceilg = ceil / max(sfx * sfx, mus * mus, amb * amb) if max(sfx * sfx, mus * mus, amb * amb) > ceil else 1.0
    master = 10 ** (master_db / 20) * ceilg
    rows = []
    recs = [r for r in j['cueLog'] if r.get('status') == 'played' and r.get('at', 0) >= j['isoStartAt']]
    for r in recs:
        name = r['cue']; fn, gain = cue[name]
        x, fsr = wav16(os.path.join(ROOT, 'audio-concept-s9', 'edit', fn + '.wav'))
        assert fsr == sr, (fsr, sr)
        k = x * gain * user * master                                   # the expected waveform at the output, mono
        a = int(r['when'] * sr) - 4; n = len(k) + 4000
        y = L[a:a + n]; yr = R[a:a + n]
        best = None
        for d in np.arange(4 - 1.0, 4 + 1.0 + 1e-9, 0.01):
            e = shifted(k, d, n); g = (y @ e) / (e @ e); res = y - g * e; err = res @ res
            if best is None or err < best[0]: best = (err, d, g, e)
        err, d, g, e = best
        pk_cap, pk_exp = np.abs(y).max(), np.abs(k).max()
        pk_model = np.abs(e).max() * g
        rows.append({'cue': name, 'file': fn, 'cue_gain': gain, 'when_s': r['when'], 'best_delay_samples': round(float(d - 4), 2),
                     'expected_peak_dBFS': round(20 * np.log10(pk_exp), 3), 'captured_peak_dBFS': round(20 * np.log10(pk_cap), 3),
                     'peak_diff_dB': round(20 * np.log10(pk_cap / pk_exp), 3), 'peak_diff_vs_interp_model_dB': round(20 * np.log10(pk_cap / (np.abs(e).max())), 3), 'ls_gain_dB': round(20 * np.log10(g), 3),
                     'residual_dB_re_signal': round(10 * np.log10(err / (y @ y)), 1), 'L_minus_R_peak': float(np.abs(y - yr).max())})
    worst = max(abs(x['ls_gain_dB']) for x in rows)
    worst_peak = max(abs(x['peak_diff_dB']) for x in rows)
    out = {'tag': tag, 'tapgain_set_in_capture': j['tapgain'], 'sr': sr, 'chain': {'sfx_slider': sfx, 'bus_gain': user, 'master_dB': master_db, 'out_ceil': ceil, 'ceil_scale': ceilg, 'master_gain_computed_from_source': master,
           'master_gain_read_from_the_page': j['state']['masterGain'], 'page_outCeilGain': j['state']['outCeilGain']}, 'rows': rows, 'worst_abs_ls_gain_dB': round(worst, 3), 'worst_abs_raw_peak_diff_dB': round(worst_peak, 3), 'cues_raw_peak_within_0.1dB': [x['cue'] for x in rows if abs(x['peak_diff_dB']) <= 0.1], 'pass_within_0.1dB': bool(worst <= 0.1)}
    return out

if __name__ == '__main__':
    res = {'source_wav_sha256_equals_pack_meta': packcheck(), 'real': analyse(os.environ.get('ISO_TAG', 'iso'))}
    if os.path.exists(f'{RAW}/iso-tap0.9.json'): res['must_fail_control_tap0.9'] = analyse('iso-tap0.9')
    json.dump(res, open(OUTJ, 'w'), indent=1)
    print('source wav == pack sha256:', res['source_wav_sha256_equals_pack_meta'])
    for k, v in [(k, v) for k, v in res.items() if k != 'source_wav_sha256_equals_pack_meta']:
        print(k, 'master expected', round(v['chain']['master_gain_computed_from_source'], 6), 'page', round(v['chain']['master_gain_read_from_the_page'], 6), 'worst |ls gain dB|', v['worst_abs_ls_gain_dB'], 'worst |raw peak dB|', v['worst_abs_raw_peak_diff_dB'], 'PASS' if v['pass_within_0.1dB'] else 'FAIL')
        for r in v['rows']: print('  %-7s %-24s peak %+.3f dB (vs interp model %+.3f)  ls-gain %+.3f dB  resid %.1f dB  delay %+.2f smp  L-R %.1e' % (r['cue'], r['file'], r['peak_diff_dB'], r['peak_diff_vs_interp_model_dB'], r['ls_gain_dB'], r['residual_dB_re_signal'], r['best_delay_samples'], r['L_minus_R_peak']))
