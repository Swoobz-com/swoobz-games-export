"""SWOOB KENO S10 - cannon C level + impact boost comparison renders (offline, $0, re-runnable).

python render.py      (run from anywhere; paths are relative to this file)

What it does
- Reads the cue table of record from ../web/s9audio.js (CUE gains, offsets, voice caps, DUCK, MIX) - nothing is retyped.
- Builds ONE fixed scene timeline (timeline.json): music A + harbour ambience, 5 picks, two rounds of the 10-shot draw at the
  340 ms cadence (round 1 = the preview demo draw, hits k=1,5,9; round 2 = hits k=2,6), with impact, chest, sink, hinge and
  one jingle per round. Timing rules: CUES.md sections 2 and 5 (draw.js FIRST 60, CADENCE 340, FLIGHT 320, SETTLE 330+200,
  CEREMONY_STOP 80, LID_STAGGER 70, COINS_AT 180, COIN_FLIGHT 440, REARM_TAIL 32).
- Mixes in float64 exactly like the engine: cue GAIN -> sfx bus (slider 0.85^2) ; music bus (0.55^2) -> draw duck -> key duck ;
  amb bus (0.6^2) -> draw duck ; all -> master -1 dB. No limiter, no compressor, no clip on any bus.
- Five files differ ONLY in one scalar on one stem: the cannon stem (x1, x10^(2/20), x10^(4/20)) or the impact stem (x1, x10^(2/20)).
  The impact boost is ONE module-level constant, applied to every impact the same way (RG-C5: never depends on the outcome).
- ONE common master trim (<= 0 dB) so the loudest file's true peak (4x oversampled) is <= -1.0 dBTP. No per-file normalising.
- Writes 48 kHz / 24-bit PCM WAVs (no dither), timeline.json and measurements.json.
"""
import json, os, re, wave, subprocess, hashlib
import numpy as np
from scipy.signal import lfilter, resample_poly, butter, sosfilt

HERE = os.path.dirname(os.path.abspath(__file__))
S9 = os.path.normpath(os.path.join(HERE, '..'))
SR = 48000
DUR_S = 21.0
TP_CEILING_DBTP = -1.0

# ---- the only things that differ between the five files (module-level consts) ----
CANNON_STEP_DB = (0.0, 2.0, 4.0)
IMPACT_BOOST_DB = 2.0                                  # ONE fixed constant, the same for every impact (RG-C5)
VARIANTS = {                                            # name: (cannon stem multiplier, impact stem multiplier)
    'cannonC_+0dB': (1.0, 1.0),
    'cannonC_+2dB': (10 ** (2.0 / 20), 1.0),
    'cannonC_+4dB': (10 ** (4.0 / 20), 1.0),
    'impact_+0dB': (1.0, 1.0),
    'impact_+2dB': (1.0, 10 ** (IMPACT_BOOST_DB / 20)),
}


# ---------------------------------------------------------------- io
def read_wav(path):
    with wave.open(path) as w:
        ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
        raw = w.readframes(n)
    assert sr == SR, (path, sr)
    if sw == 2:
        x = np.frombuffer(raw, '<i2').astype(np.float64) / 32768.0
    elif sw == 3:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3).astype(np.int32)
        v = b[:, 0] | (b[:, 1] << 8) | (b[:, 2] << 16)
        x = np.where(v >= 1 << 23, v - (1 << 24), v).astype(np.float64) / 8388608.0
    else:
        raise ValueError('unsupported sample width %d in %s' % (sw, path))
    return x.reshape(-1, ch)


def write_wav24(path, x):
    q = np.round(x * 8388608.0)
    assert q.max() <= 8388607 and q.min() >= -8388608, 'would clip'
    q = q.astype(np.int32).reshape(-1)
    b = np.empty((q.size, 3), np.uint8)
    b[:, 0] = q & 0xFF; b[:, 1] = (q >> 8) & 0xFF; b[:, 2] = (q >> 16) & 0xFF
    with wave.open(path, 'wb') as w:
        w.setnchannels(x.shape[1]); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b.tobytes())


# ---------------------------------------------------------------- the cue table of record (parsed, not retyped)
def parse_engine():
    src = open(os.path.join(S9, 'web', 's9audio.js'), encoding='utf-8').read()
    cue = {}
    for m in re.finditer(r"(\w+):\s*C\(\{\s*file:\s*'(\w+)',\s*GAIN:\s*([\d.]+),\s*MAX:\s*(\d+),\s*SPACING:\s*(\d+),\s*OFF:\s*(\d+),\s*OFF_RM:\s*(\w+)", src):
        cue[m.group(1)] = dict(file=m.group(2), GAIN=float(m.group(3)), MAX=int(m.group(4)), SPACING=float(m.group(5)), OFF=float(m.group(6)))
    def block(name):
        b = re.search(r'var %s = C\(\{(.*?)\}\);' % name, src, re.S).group(1)
        return {k: float(v) for k, v in re.findall(r'(\w+):\s*(-?[\d.]+)', b)}
    duck, mix = block('DUCK'), block('MIX')
    assert len(cue) == 11 and cue['CANNON']['GAIN'] == 0.80 and cue['CANNON']['file'] == 'sfx_04_cannon', cue.get('CANNON')
    return cue, duck, mix, hashlib.sha256(src.encode('utf-8')).hexdigest()


def onset_ms(file_id):
    return float(json.load(open(os.path.join(S9, 'edit', file_id + '.json')))['onset_in_file_ms'])


# ---------------------------------------------------------------- the ONE scene timeline
PICKS_MS = (2000, 2700, 3400, 4100, 4800)               # 5 taps on 5 tiles (tiles 14, 38, 33, 7, 21)
ROUNDS = ((6000, (1, 5, 9)), (12000, (2, 6)))           # (commit ms, drawn index k of the hits); round 1 = preview demo draw
D = dict(FIRST=60, CADENCE=340, FLIGHT=320, SETTLE=330 + 200, CEREMONY_STOP=80, LID_STAGGER=70, COINS_AT=180, COIN_FLIGHT=440, REARM_TAIL=32)


def build_timeline(cue):
    ev, ctl = [], []
    def add(name, anchor, **tag):
        ev.append(dict(cue=name, t_doc_ms=anchor + cue[name]['OFF'], **tag))
    for i, t in enumerate(PICKS_MS):
        add('PRESS', t, pick=i); add('BREAK', t, pick=i); add('LAND', t, pick=i)
    for r, (c, hits) in enumerate(ROUNDS):
        ctl.append(dict(kind='commit', t_ms=c, round=r))
        L = None
        for k in range(10):
            s = c + D['FIRST'] + D['CADENCE'] * k
            add('CANNON', s, round=r, k=k)
            L = s + D['FLIGHT']
            if k in hits:
                add('HIT', L, round=r, k=k); add('CHEST', L, round=r, k=k); add('SINK', L, round=r, k=k)   # anchor = hit beat start L; OFF 10/110/150
            else:
                add('DRAWN', L, round=r, k=k)
        lids = [L + D['SETTLE'] + D['CEREMONY_STOP'] + D['LID_STAGGER'] * i for i in range(len(hits))]
        for lid in lids:
            add('HINGE', lid, round=r)
        add('JINGLE', lids[0], round=r)
        ctl.append(dict(kind='rearm', t_ms=lids[-1] + D['COINS_AT'] + D['COIN_FLIGHT'] + D['REARM_TAIL'], round=r))
    for e in ev:
        e['file'] = cue[e['cue']]['file']; e['onset_in_file_ms'] = onset_ms(e['file'])
        e['file_start_ms'] = e['t_doc_ms'] - e['onset_in_file_ms']
    ev.sort(key=lambda e: (e['file_start_ms'], e['cue']))
    return ev, ctl


def engine_drop_check(ev, cue, mix, lengths):
    """The engine's drop rules (spacing, per-cue MAX, global voice cap). The fixed timeline must play every event."""
    last, active = {}, []
    for e in ev:
        w = e['file_start_ms'] / 1000.0; c = cue[e['cue']]
        if e['cue'] in last and (w - last[e['cue']]) * 1000 < c['SPACING'] - 0.5:
            raise AssertionError('spacing drop: %r' % e)
        active = [v for v in active if v[1] > w]
        if sum(1 for v in active if v[0] == e['cue']) >= c['MAX']:
            raise AssertionError('voice-cap drop: %r' % e)
        if len(active) >= mix['SFX_VOICES']:
            raise AssertionError('global-voice drop: %r' % e)
        active.append((e['cue'], w + lengths[e['file']] / SR)); last[e['cue']] = w


# ---------------------------------------------------------------- AudioParam.setTargetAtTime simulation
def automation(n, calls):
    """calls: chronological list of ('cancel', t) / ('target', t, value, tc). Returns the per-sample gain (start value 1)."""
    evs = []
    for c in calls:
        if c[0] == 'cancel':
            evs = [e for e in evs if e[0] < c[1]]
        else:
            evs.append((c[1], c[2], c[3])); evs.sort(key=lambda e: e[0])
    g = np.ones(n); t = np.arange(n) / SR; v = 1.0; prev_t = 0.0; prev = None
    for i, (t0, tgt, tc) in enumerate(evs):
        if prev is not None:                                  # value at t0 from the previous event
            pt0, ptgt, ptc, pv = prev
            v = ptgt + (pv - ptgt) * np.exp(-(t0 - pt0) / ptc)
        a = int(np.ceil(t0 * SR)); b = int(np.ceil(evs[i + 1][0] * SR)) if i + 1 < len(evs) else n
        a, b = max(a, 0), min(b, n)
        if b > a:
            g[a:b] = tgt + (v - tgt) * np.exp(-(t[a:b] - t0) / tc)
        prev = (t0, tgt, tc, v)
    return g


# ---------------------------------------------------------------- loudness / peak
KB1, KA1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
KB2, KA2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
def kw(x): return lfilter(KB2, KA2, lfilter(KB1, KA1, x, axis=0), axis=0)
def db(v): return float(20 * np.log10(max(v, 1e-15)))
def true_peak_dbtp(x): return db(np.abs(resample_poly(x, 4, 1, axis=0)).max())
def sample_peak_dbfs(x): return db(np.abs(x).max())


def lufs_integrated(x):
    k = kw(x); blk, hop = int(0.4 * SR), int(0.1 * SR)
    z = np.array([np.sum(np.mean(k[i:i + blk] ** 2, axis=0)) for i in range(0, len(k) - blk + 1, hop)])
    l = -0.691 + 10 * np.log10(np.maximum(z, 1e-20))
    z1 = z[l > -70]; rel = -0.691 + 10 * np.log10(np.mean(z1)) - 10
    return float(-0.691 + 10 * np.log10(np.mean(z[l > rel])))


def lufs_window(x, a_ms, win_ms=400):
    """ungated loudness of a window (momentary when win = 400 ms); x = stereo, K-weighting run over the whole signal first."""
    k = kw(x); a = int(round(a_ms * SR / 1000)); seg = k[a:a + int(win_ms * SR / 1000)]
    return float(-0.691 + 10 * np.log10(np.sum(np.mean(seg ** 2, axis=0)) + 1e-20))


def ffmpeg_ebur128(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = r[r.rfind('Summary:'):]; out = {}
    for line in tail.splitlines():
        line = line.strip()
        for key, name in (('I:', 'I_LUFS'), ('Peak:', 'truepeak_dBTP')):
            if line.startswith(key): out[name] = float(line.split()[1])
    return out


# ---------------------------------------------------------------- render
def main():
    cue, duck, mix, js_sha = parse_engine()
    n = int(DUR_S * SR)
    src = {}
    for f in sorted({c['file'] for c in cue.values()}):
        x = read_wav(os.path.join(S9, 'edit', f + '.wav')); assert x.shape[1] == 1, f; src[f] = x[:, 0]
    music = read_wav(os.path.join(S9, 'edit', 'mus_a_cozy_harbour_loop.wav'))
    amb = read_wav(os.path.join(S9, 'edit', 'amb_harbour_loop.wav'))
    assert len(music) >= n
    amb = np.concatenate([amb] * int(np.ceil(n / len(amb))))                 # the engine loops the whole buffer

    ev, ctl = build_timeline(cue)
    engine_drop_check(ev, cue, mix, {f: len(v) for f, v in src.items()})

    sfx_bus = mix['SFX_DEFAULT'] ** 2; mus_bus = mix['MUSIC_DEFAULT'] ** 2; amb_bus = mix['AMB_DEFAULT'] ** 2
    master = 10 ** (mix['MASTER_DB'] / 20); dbg = lambda d: 10 ** (d / 20)

    # beds: fade-in 20 ms (the file starts mid-loop-sample), fade-out over the last 2.5 s; beds only, identical in every file
    bedfade = np.ones(n); fi = int(0.02 * SR); fo = int(2.5 * SR)
    bedfade[:fi] = np.linspace(0, 1, fi); bedfade[-fo:] = 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, fo))
    # draw duck (commit -> rearm) on music + amb, key duck on music at every HIT / HINGE start
    dd_m = [('target', c['t_ms'] / 1000, dbg(duck['DRAW_MUSIC_DB']) if c['kind'] == 'commit' else 1.0,
             duck['DRAW_ATTACK_TC'] if c['kind'] == 'commit' else duck['DRAW_RELEASE_TC']) for c in ctl]
    dd_a = [('target', c['t_ms'] / 1000, dbg(duck['DRAW_AMB_DB']) if c['kind'] == 'commit' else 1.0,
             duck['DRAW_ATTACK_TC'] if c['kind'] == 'commit' else duck['DRAW_RELEASE_TC']) for c in ctl]
    kd = []
    for e in ev:
        if e['cue'] in ('HIT', 'HINGE'):
            t = e['file_start_ms'] / 1000
            kd += [('cancel', t), ('target', t, dbg(duck['KEY_MUSIC_DB']), duck['KEY_ATTACK_TC']),
                   ('target', t + duck['KEY_HOLD_S'], 1.0, duck['KEY_RELEASE_TC'])]
    g_music = automation(n, dd_m) * automation(n, kd); g_amb = automation(n, dd_a)
    stem_music = music[:n] * (mus_bus * master * bedfade * g_music)[:, None]
    stem_amb = amb[:n] * (amb_bus * master * bedfade * g_amb)[:, None]

    def place(e):
        y = np.zeros(n); x = src[e['file']] * cue[e['cue']]['GAIN'] * sfx_bus * master
        i = int(round(e['file_start_ms'] * SR / 1000)); m = min(len(x), n - i); y[i:i + m] += x[:m]; return y
    mono = {'CANNON': np.zeros(n), 'HIT': np.zeros(n), 'OTHER': np.zeros(n)}
    for e in ev:
        mono[e['cue'] if e['cue'] in ('CANNON', 'HIT') else 'OTHER'] += place(e)
    st = lambda m: np.stack([m, m], 1)                                         # mono buffer -> stereo bus (speakers up-mix: L = R)
    stem_cannon, stem_hit, stem_other = st(mono['CANNON']), st(mono['HIT']), st(mono['OTHER'])
    base = stem_music + stem_amb + stem_other

    pre = {v: base + cm * stem_cannon + im * stem_hit for v, (cm, im) in VARIANTS.items()}
    tp_pre = {v: true_peak_dbtp(x) for v, x in pre.items()}
    loud = max(tp_pre, key=tp_pre.get)
    trim_db = min(0.0, np.floor((TP_CEILING_DBTP - tp_pre[loud]) * 100) / 100)
    trim = 10 ** (trim_db / 20)

    out = {}
    for v, x in pre.items():
        y = x * trim; write_wav24(os.path.join(HERE, v + '.wav'), y); out[v] = read_wav(os.path.join(HERE, v + '.wav'))

    # ------------------------------------------------ measurements
    meas = {'_render': {
        'sample_rate': SR, 'bit_depth': 24, 'dither': 'none', 'length_samples': n, 'length_s': DUR_S,
        'music': 'A mus_a_cozy_harbour_loop.wav (edit/ WAV master; the web build plays an Ogg Opus 160k copy)', 'ambience': 'amb_harbour_loop.wav',
        'engine_source': 'web/s9audio.js sha256 ' + js_sha,
        'bus_gains': {'sfx': sfx_bus, 'music': mus_bus, 'amb': amb_bus, 'engine_master_dB': mix['MASTER_DB']},
        'cue_gains_of_record': {k: c['GAIN'] for k, c in cue.items()},
        'processing_on_bus': 'none (no limiter, no compressor, no clip)',
        'true_peak_method': '4x oversampling, scipy resample_poly (Kaiser FIR), max |x|',
        'loudest_file_before_trim': loud, 'loudest_truepeak_before_trim_dBTP': round(tp_pre[loud], 3),
        'master_trim_dB': trim_db, 'master_trim_linear': trim,
        'master_trim_note': 'ONE trim for all five files, on top of the engine master -1 dB; 0 dB would mean the in-game level at default sliders',
        'impact_boost_dB': IMPACT_BOOST_DB, 'impact_boost_linear': 10 ** (IMPACT_BOOST_DB / 20),
        'variants': {v: {'cannon_mult': cm, 'impact_mult': im} for v, (cm, im) in VARIANTS.items()}}}

    shots = [e for e in ev if e['cue'] == 'CANNON']; hits = [e for e in ev if e['cue'] == 'HIT']
    bed = (stem_music + stem_amb) * trim
    one_cannon = np.zeros((int(0.4 * SR), 2)); c1 = src['sfx_04_cannon'] * cue['CANNON']['GAIN'] * sfx_bus * master * trim
    one_cannon[:len(c1)] = st(c1)
    bed_at_shots = 10 * np.log10(np.mean([10 ** (lufs_window(bed, e['t_doc_ms']) / 10) for e in shots]))
    bp = lambda y: sosfilt(butter(4, [1000, 6000], 'band', fs=SR, output='sos'), y, axis=0)
    kc, kh = kw(stem_cannon * trim), kw(stem_hit * trim)
    bc, bh = bp(stem_cannon * trim), bp(stem_hit * trim)
    for v, (cm, im) in VARIANTS.items():
        x = out[v]; eb = ffmpeg_ebur128(os.path.join(HERE, v + '.wav'))
        cannon_m = -0.691 + 10 * np.log10(np.sum(np.mean(kw(one_cannon * cm) ** 2, axis=0)))
        rest_k = kw(x - im * stem_hit * trim)
        imp = []
        for e in hits:
            a = int(round(e['t_doc_ms'] * SR / 1000)); b = a + int(0.1 * SR)
            nxt = [s for s in shots if e['t_doc_ms'] < s['t_doc_ms'] < e['t_doc_ms'] + 100]
            E = lambda y: float(np.sum(y[a:b] ** 2))
            row = {'round': e['round'], 'k': e['k'], 'impact_ms': e['t_doc_ms'], 'next_boom_in_window': bool(nxt),
                   'impact_vs_rest_of_mix_Kw_dB': round(10 * np.log10(E(im * kh) / E(rest_k)), 2),
                   'mix_peak_in_window_dBFS': round(db(np.abs(x[a:b]).max()), 2)}
            if nxt:
                row['impact_vs_next_boom_Kw_dB'] = round(10 * np.log10(E(im * kh) / E(cm * kc)), 2)
                row['impact_vs_next_boom_1k6k_dB'] = round(10 * np.log10(E(im * bh) / E(cm * bc)), 2)
            imp.append(row)
        withb = [r for r in imp if r['next_boom_in_window']]
        meas[v] = {
            'integrated_LUFS': round(lufs_integrated(x), 2), 'true_peak_dBTP': round(true_peak_dbtp(x), 2),
            'sample_peak_dBFS': round(sample_peak_dbfs(x), 2), 'ffmpeg_ebur128': eb,
            'cannon_only_momentary_LUFS_M_per_shot': round(float(cannon_m), 2),
            'cannon_over_bed_at_shots_dB': round(float(cannon_m - bed_at_shots), 2),
            'draw_max_momentary_LUFS_M': round(max(lufs_window(x, t) for t in np.arange(ROUNDS[0][0], ROUNDS[1][0] + 4000, 100)), 2),
            'impact': {'per_hit': imp,
                       'mean_impact_vs_next_boom_Kw_dB': round(float(np.mean([r['impact_vs_next_boom_Kw_dB'] for r in withb])), 2),
                       'mean_impact_vs_next_boom_1k6k_dB': round(float(np.mean([r['impact_vs_next_boom_1k6k_dB'] for r in withb])), 2),
                       'mean_impact_vs_rest_of_mix_Kw_dB_with_next_boom': round(float(np.mean([r['impact_vs_rest_of_mix_Kw_dB'] for r in withb])), 2),
                       'impact_vs_rest_of_mix_Kw_dB_no_next_boom': [r['impact_vs_rest_of_mix_Kw_dB'] for r in imp if not r['next_boom_in_window']],
                       'mean_mix_peak_in_impact_window_dBFS': round(float(np.mean([r['mix_peak_in_window_dBFS'] for r in withb])), 2),
                       'window': 'impact contact (t_doc = L+10) to +100 ms; K-weighted energy; 1-6 kHz = 4th-order Butterworth band-pass'}}
    meas['_bed_momentary_at_shots_LUFS_M'] = round(float(bed_at_shots), 2)
    meas['_same_length'] = sorted({len(v) for v in out.values()}) == [n]

    json.dump({'duration_s': DUR_S, 'sample_rate': SR, 'draw_constants_ms': D, 'picks_ms': PICKS_MS,
               'rounds': [{'commit_ms': c, 'hit_k': list(h)} for c, h in ROUNDS], 'controls': ctl, 'events': ev,
               'bed': {'music': 'mus_a_cozy_harbour_loop.wav from 0 s', 'amb': 'amb_harbour_loop.wav from 0 s, looped',
                       'fade_in_ms': 20, 'fade_out_s': 2.5}},
              open(os.path.join(HERE, 'timeline.json'), 'w'), indent=1)
    json.dump(meas, open(os.path.join(HERE, 'measurements.json'), 'w'), indent=1, default=float)
    print('events', len(ev), '| trim', trim_db, 'dB | loudest pre-trim', loud, round(tp_pre[loud], 3))
    for v in VARIANTS:
        m = meas[v]; print(v, m['integrated_LUFS'], 'LUFS', m['true_peak_dBTP'], 'dBTP', m['ffmpeg_ebur128'], 'cannonM', m['cannon_only_momentary_LUFS_M_per_shot'],
                            'imp/boom', m['impact']['mean_impact_vs_next_boom_Kw_dB'], m['impact']['mean_impact_vs_next_boom_1k6k_dB'])


if __name__ == '__main__':
    main()
