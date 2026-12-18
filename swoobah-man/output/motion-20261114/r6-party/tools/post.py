"""r6-party post (lead, 2026-11-20): measure the fal takes, trim, pick per cue by numbers, fit a tempo grid to every
music take, cut a 16-bar loop at the best seam, mix two real rounds on the recorded r4b cue timelines, report sizes.
Nobody listens here: the picks are measurements, not a quality verdict. python -B post.py
Cue screen: events = envelope regions (5 ms RMS, 35 dB under the loudest; gaps under 60 ms merged for one-event cues,
under 300 ms for jingles); attack = onset (-30 dB under the event peak) to peak; fails: silent, clip, events (a
one-event cue with more or fewer than one), slow (a hit with an attack over 30 ms), short, long (a jingle over 1.1 x
its maximum, the trim would cut it mid-phrase), lowonly (< 15 % of power at or above 250 Hz), hiss (> 50 % at or above 8 kHz).
Music: high-band (> 1.5 kHz) spectral-flux peaks; scan the tempo +-8 % around the asked BPM for the largest weighted
circular resultant R on the eighth-note period (memory: audio-tempo-fit-circular-stats); loop = 16 bars at that tempo,
start 45 ms before an eighth-note grid point, 40 ms equal-power crossfade; the start is the grid point whose bar before and after the seam
looks most like the bar it replaces (48 log bands, mean absolute dB difference)."""
import json, os
import numpy as np
from lib import ROOT, SR, CUE, MUS_RMS_DB, dec, db, wr, level, stereo, rms_to, mix, row, enc

RAW, TRIM, MIX, ENC = (os.path.join(ROOT, d) for d in ('raw', 'trim', 'mix', 'enc'))
for d in (TRIM, MIX, ENC):
    os.makedirs(d, exist_ok=True)
BARS, PRE_S, XF_S = 16, 0.045, 0.040

def spectrum(m):
    n = max(8192, 1 << int(np.ceil(np.log2(len(m)))))
    P = np.abs(np.fft.rfft(m * np.hanning(len(m)), n)) ** 2; fr = np.fft.rfftfreq(n, 1 / SR)
    return float(P[fr >= 250].sum() / (P.sum() + 1e-20)), float(P[fr >= 8000].sum() / (P.sum() + 1e-20)), float(fr[int(np.argmax(P))])

def measure(x, cue):
    mx, tgt, _, single, hit = CUE[cue]
    m = x.mean(axis=1); pk_native = float(np.abs(x).max()); clip = int((np.abs(x) >= 0.999).sum())
    H = 240; nf = len(m) // H
    if nf < 4 or pk_native < 1e-4:
        return None, {'fail': ['silent'], 'peak_db': round(db(pk_native), 1), 'rank': (9, 0, 0)}
    env = np.sqrt((m[:nf * H].reshape(nf, H) ** 2).mean(axis=1)); act = env >= env.max() * 10 ** (-35 / 20)
    def regions(gap):
        regs = []; i = 0
        while i < nf:
            if act[i]:
                j = i
                while j + 1 < nf and (act[j + 1] or act[j + 1:j + 1 + gap].any()):
                    j += 1
                regs.append((i, j)); i = j + 1
            else:
                i += 1
        return regs
    ev = [r for r in regions(12) if env[r[0]:r[1] + 1].max() >= env.max() * 0.1]
    regs = regions(12 if single else 60); pf = int(np.argmax(env)); a, b = next(r for r in regs if r[0] <= pf <= r[1])
    seg = np.abs(m[max(0, (a - 1) * H):(b + 1) * H]); pk = seg.max()
    on = max(0, (a - 1) * H) + int(np.argmax(seg >= pk * 10 ** (-30 / 20)))
    s = max(0, on - 144); full = (b + 1) * H - s; e = min((b + 1) * H, s + int(mx * SR / 1000))
    t = m[s:e].copy(); fo = int(min(0.03 * SR, len(t) * 0.25)); t[:48] *= np.linspace(0, 1, 48)[:len(t[:48])]
    t[-fo:] *= 0.5 * (1 + np.cos(np.linspace(0, np.pi, fo)))
    first = s + int(np.argmax(np.abs(m[s:e]) >= np.abs(m[s:e]).max() * 0.5)); attack = (first - on) / SR * 1000
    p250, p8k, f0 = spectrum(t)
    r = {'peak_db': round(db(pk_native), 1), 'clip': clip, 'events': len(ev), 'len_ms': round(full / SR * 1000), 'kept_ms': round(len(t) / SR * 1000),
         'attack_ms': round(attack, 1), 'f0': round(f0), 'p250': round(p250 * 100), 'p8k': round(p8k * 100, 1)}
    f = []
    if db(pk_native) < -40: f.append('silent')
    if clip > 2: f.append('clip')
    if single and len(ev) != 1: f.append('events')
    if hit and attack > 30: f.append('slow')
    if r['len_ms'] < 20: f.append('short')
    if not single and not hit and r['len_ms'] > mx * 1.1: f.append('long')
    if p250 < 0.15: f.append('lowonly')
    if p8k > 0.5: f.append('hiss')
    r['fail'] = f; r['rank'] = (len(f), abs(r['len_ms'] - tgt), 0)
    return t, r

# ---------------- music ----------------
def stft(m):
    W, H = 1024, 240; nf = (len(m) - W) // H
    idx = np.arange(W)[None, :] + H * np.arange(nf)[:, None]
    return np.abs(np.fft.rfft(m[idx] * np.hanning(W), axis=1)), (np.arange(nf) * H + W / 2) / SR, np.fft.rfftfreq(W, 1 / SR)

def onsets(S, tt, fr):
    lg = np.log1p(100 * S[:, fr >= 1500]); d = np.maximum(lg[1:] - lg[:-1], 0).sum(axis=1); t = tt[1:]
    k = np.arange(3, len(d) - 3); pk = k[(d[k] >= np.max([d[k + j] for j in range(-3, 4)], axis=0)) & (d[k] > d.mean() + 0.5 * d.std())]
    return t[pk], d[pk]

def fit(t, w, bpm_req):
    best = (0, bpm_req)
    for bpm in np.arange(bpm_req * 0.92, bpm_req * 1.08, 0.01):
        R = abs((w * np.exp(2j * np.pi * t / (30 / bpm))).sum()) / w.sum()
        best = max(best, (R, bpm))
    R, bpm = best; E = 30 / bpm   # the grid is the eighth note: on-beat and off-beat onsets cancel on the beat period, so its phase is unreliable
    z = (w * np.exp(2j * np.pi * t / E)).sum(); t0 = (np.angle(z) / (2 * np.pi) * E) % E
    return float(bpm), float(R), float(t0), float(abs((w * np.exp(2j * np.pi * t / (2 * E))).sum()) / w.sum())

def bands(S, fr):
    edges = np.geomspace(80, 8000, 49); P = S ** 2
    return 10 * np.log10(np.stack([P[:, (fr >= a) & (fr < b)].sum(axis=1) for a, b in zip(edges[:-1], edges[1:])], axis=1) + 1e-9)

def loop_of(x, bpm_req, bars=BARS):
    m = x.mean(axis=1); S, tt, fr = stft(m); t, w = onsets(S, tt, fr); bpm, R, t0, Rb = fit(t, w, bpm_req)
    B = 60 / bpm; bar = 4 * B; L = bars * bar; Bd = bands(S, fr); fps = SR / 240
    win = lambda sec: Bd[int(max(0, sec * fps - 2.1)):][:int(bar * fps)]
    cands = []
    for k in range(int(len(m) / SR / (B / 2)) + 1):
        bt = t0 + k * B / 2; s = bt - PRE_S
        if s - bar < 0 or s + L + bar + XF_S > len(m) / SR:
            continue
        a1, b1, a2, b2 = win(s - bar), win(s + L - bar), win(s), win(s + L); n = min(len(a1), len(b1), len(a2), len(b2))
        cands.append((float((np.abs(a1[:n] - b1[:n]).mean() + np.abs(a2[:n] - b2[:n]).mean()) / 2), s))
    info = {'bpm': round(bpm, 2), 'R8': round(R, 3), 'Rbeat': round(Rb, 3), 'sec': round(len(m) / SR, 1), 'clip': int((np.abs(x) >= 0.999).sum()), 'cands': len(cands)}
    if not cands:
        info['fail'] = ['tooshort']; return None, info
    seam, s = min(cands); info.update(seam_db=round(seam, 2), seam_median_db=round(float(np.median([c[0] for c in cands])), 2), start_s=round(s, 3), loop_s=round(L, 3))
    drift = []
    for q in range(4):
        sel = (t >= s + q * L / 4) & (t < s + (q + 1) * L / 4)
        if sel.sum() > 4:
            drift.append(float(np.angle((w[sel] * np.exp(2j * np.pi * (t[sel] - t0) / (B / 2))).sum()) / (2 * np.pi) * (B / 2) * 1000))
    info['drift_ms'] = [round(d, 1) for d in drift]
    i, n, xf = int(s * SR), int(round(L * SR)), int(XF_S * SR); y = stereo(x)[i:i + n].copy(); th = np.linspace(0, np.pi / 2, xf)[:, None]
    y[:xf] = y[:xf] * np.sin(th) + stereo(x)[i + n:i + n + xf] * np.cos(th)
    w5 = m[i:i + n][:n // (SR // 2) * (SR // 2)].reshape(-1, SR // 2); r5 = 20 * np.log10(np.sqrt((w5 ** 2).mean(axis=1)) + 1e-12); info['rms_spread_db'] = round(float(r5.max() - r5.min()), 1)
    f = []
    if info['clip'] > 2: f.append('clip')
    if R < 0.15: f.append('notempo')
    if drift and max(abs(d) for d in drift) > 25: f.append('drift')
    if info['rms_spread_db'] > 12: f.append('uneven')
    info['fail'] = f; info['rank'] = (len(f), info['rms_spread_db'] > 8, seam / (info['seam_median_db'] + 1e-9))   # steady level first, then the seam against this take's own median
    return y, info

if __name__ == '__main__':
    led = json.load(open(os.path.join(ROOT, 'ledger.json'), encoding='utf-8'))
    L = ['# r6-party SCREEN (post.py; measurements, nobody listened)', '']
    # control: the sketch tune is exactly 120.00 BPM and loops by construction, so the fit must return it
    sk = os.path.join(ROOT, 'sketch', 'music_loop_8bars.wav')
    if os.path.exists(sk):
        x = dec(sk); _, ci = loop_of(np.vstack([x] * 4), 120, 8)
        L += ['## Control: the sketch tune (written at 120.00 BPM, loops by construction) through the music fit', '', f'- fitted {ci["bpm"]} BPM, R {ci["R8"]}, seam {ci.get("seam_db")} dB against a median of {ci.get("seam_median_db")} dB, drift per quarter {ci.get("drift_ms")} ms', '']
    rows, clips = {}, {}
    for key, v in sorted(led.items()):
        for fn in v.get('files') or []:
            cue = key.split('__')[0]
            if cue in CUE:
                t, r = measure(dec(os.path.join(RAW, fn)), cue); r['model'] = v['endpoint']; rows.setdefault(cue, {})[fn] = r; clips[fn] = t
    picks, game = {}, {}
    for cue in CUE:
        rs = sorted(rows.get(cue, {}).items(), key=lambda kv: kv[1]['rank']); ok = [fn for fn, r in rs if not r['fail']]
        picks[cue] = {'pick': (ok or [fn for fn, _ in rs] or [None])[0], 'passed': len(ok), 'of': len(rs), 'second': ok[1] if len(ok) > 1 else None}
        L += [f'## {cue}: {len(ok)} of {len(rs)} pass; pick {picks[cue]["pick"]}' + ('' if ok or not rs else ' (NO take passed: least bad)'), '',
              '| take | fails | events | event ms | kept ms | attack ms | loudest partial Hz | >=250 Hz % | >=8 kHz % | raw peak dBFS | clip |', '|---|---|---|---|---|---|---|---|---|---|---|']
        L += ['| %s | %s | %s | %s | %s | %s | %s | %s | %s | %s | %s |' % (fn, ' '.join(r['fail']) or '-', r.get('events', '-'), r.get('len_ms', '-'), r.get('kept_ms', '-'), r.get('attack_ms', '-'),
                                                                        r.get('f0', '-'), r.get('p250', '-'), r.get('p8k', '-'), r.get('peak_db', '-'), r.get('clip', '-')) for fn, r in rs] + ['']
        if picks[cue]['pick'] and clips.get(picks[cue]['pick']) is not None:
            game[cue] = level(clips[picks[cue]['pick']], CUE[cue][2]); wr(os.path.join(TRIM, cue + '.wav'), game[cue])
    if picks['step']['second']:
        game['step_b'] = level(clips[picks['step']['second']], CUE['step'][2]); wr(os.path.join(TRIM, 'step_b.wav'), game['step_b'])
    # music
    mus = {}; L += ['## Music takes', '', '| take | asked BPM | fitted BPM | R (eighths) | seconds | seam dB | median seam dB | drift per quarter ms | RMS spread dB | clip | fails |', '|---|---|---|---|---|---|---|---|---|---|---|']
    for key, v in sorted(led.items()):
        if not key.startswith('mus'):
            continue
        bpm_req = 120 if key.startswith('musBoard') else 140
        for fn in v.get('files') or []:
            y, info = loop_of(dec(os.path.join(RAW, fn)), bpm_req); mus[fn] = (y, info, key.split('__')[0])
            L.append('| %s | %s | %s | %s | %s | %s | %s | %s | %s | %s | %s |' % (fn, bpm_req, info['bpm'], info['R8'], info['sec'], info.get('seam_db', '-'), info.get('seam_median_db', '-'),
                                                                                  info.get('drift_ms', '-'), info.get('rms_spread_db', '-'), info['clip'], ' '.join(info['fail']) or '-'))
    L += ['', '## Loops and mixes (music at %s dBFS RMS under the cues)' % MUS_RMS_DB, '']; sizes = {}; best = {}
    for style in ('musBoard', 'musChase'):
        c = sorted(((i['rank'], fn) for fn, (y, i, s) in mus.items() if s == style and y is not None))
        if not c:
            L.append(f'- {style}: no usable take'); continue
        fn = c[0][1]; y = rms_to(mus[fn][0], MUS_RMS_DB); best[style] = fn
        wr(os.path.join(TRIM, f'{style}_loop.wav'), y); wr(os.path.join(MIX, f'{style}_loop_twice_loud.wav'), np.vstack([y, y]) * 10 ** (9 / 20))
        L.append(f'- {style} = {fn}: loop {len(y) / SR:.2f} s, peak at mix level {db(np.abs(y).max()):.1f} dBFS; the seam in the "twice" file sits at {len(y) / SR:.2f} s')
        for kind in ('cash', 'catch'):
            r = mix(game, y, kind, os.path.join(MIX, f'round_{kind}_{style}.wav')); L.append(f'- {r["file"]}: {r["sec"]} s, {r["cues"]} cues, peak {r["peak_db"]} dBFS, samples at or over 1.0: {r["over"]}')
            enc(os.path.join(MIX, f'round_{kind}_{style}.wav'), os.path.join(MIX, f'round_{kind}_{style}.mp3'), 'mp3', '160k', 2)
        enc(os.path.join(MIX, f'{style}_loop_twice_loud.wav'), os.path.join(MIX, f'{style}_loop_twice_loud.mp3'), 'mp3', '160k', 2)
        sizes[style] = {'opus_48k_mono': enc(os.path.join(TRIM, f'{style}_loop.wav'), os.path.join(ENC, f'{style}_loop_48k_mono.opus'), 'opus', '48k', 1),
                        'opus_64k_stereo': enc(os.path.join(TRIM, f'{style}_loop.wav'), os.path.join(ENC, f'{style}_loop_64k_stereo.opus'), 'opus', '64k', 2)}
    if not best and game:
        r = mix(game, None, 'cash', os.path.join(MIX, 'round_cash_cues_only.wav')); L.append(f'- {r["file"]}: {r["sec"]} s, {r["cues"]} cues, peak {r["peak_db"]} dBFS (no music take yet)')
    row(game, os.path.join(MIX, 'all_picks_in_a_row.wav'))
    if os.path.exists(os.path.join(MIX, 'all_picks_in_a_row.wav')):
        enc(os.path.join(MIX, 'all_picks_in_a_row.wav'), os.path.join(MIX, 'all_picks_in_a_row.mp3'), 'mp3', '160k', 2)
    sfx = sum(enc(os.path.join(TRIM, c + '.wav'), os.path.join(ENC, c + '.opus'), 'opus', '48k', 1) for c in game)
    L += ['', '## Weight on the wire', '', f'- the {len(game)} cue clips as mono opus 48 kbps: {sfx} B'] + [f'- {s} loop: {z["opus_48k_mono"]} B mono 48 kbps, {z["opus_64k_stereo"]} B stereo 64 kbps' for s, z in sizes.items()]
    got = [v for v in led.values() if v.get('files')]
    L += ['', f'Estimated spend for the takes that came back: {sum(v.get("est_usd", 0) for v in got):.3f} USD ({len(got)} of {len(led)} jobs in the ledger).']
    json.dump({'picks': picks, 'music': {fn: i for fn, (y, i, s) in mus.items()}, 'best_music': best, 'size': {'sfx': sfx, 'music': sizes}}, open(os.path.join(ROOT, 'picks.json'), 'w', encoding='utf-8'), indent=1, default=str)
    open(os.path.join(ROOT, 'SCREEN.md'), 'w', encoding='utf-8', newline='\n').write('\n'.join(L) + '\n')
    print('\n'.join(l for l in L if l.startswith('## ') or l.startswith('- ') or l.startswith('Estimated')))
