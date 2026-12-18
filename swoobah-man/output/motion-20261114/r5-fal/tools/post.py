"""r5-fal post (lead, 2026-11-20): measure every raw take, trim the one event, pick per cue by numbers, loop the bed,
mix two real rounds on the recorded r4b cue timelines, and report compressed sizes. Nobody listens here: the picks are
measurements, not a quality verdict. python -B post.py
Measures (mine, modelled on the STANDOFF screen in memory, not the same code): events = envelope regions within 20 dB of
the loudest (5 ms RMS, gaps under 60 ms merged); attack = start of the event (-30 dB under its peak) to its peak;
hiss = over half the power at or above 8 kHz; lowonly = under 15 % at or above 250 Hz; flatness = geometric / arithmetic mean of the power spectrum 100 Hz - 4 kHz; share = power within +-12 % of the
strongest partial / all power; clip = samples at or above 0.999 in the file's own channels (no downmix)."""
import json, os, subprocess, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..'))
RAW, TRIM, MIX, ENC = (os.path.join(ROOT, d) for d in ('raw', 'trim', 'mix', 'enc'))
R4B = os.path.normpath(os.path.join(ROOT, '..', 'r4b'))
SR = 48000
for d in (TRIM, MIX, ENC):
    os.makedirs(d, exist_ok=True)
# cue -> (max ms kept, target ms, peak dBFS in the game = the synth cue's measured peak + 3 dB, is a hit, tonal is wanted)
CUE = {'start': (350, 250, -16.6, False, True), 'dot': (80, 40, -22.5, True, False), 'power': (450, 270, -16.8, False, False),
       'rope': (420, 300, -15.4, False, False), 'ropeLive': (450, 250, -16.1, False, True), 'cashout': (900, 680, -11.9, False, True),
       'strike': (220, 110, -16.0, True, False), 'step': (160, 75, -17.7, True, False), 'search': (380, 200, -21.3, False, False),
       'lunge': (240, 100, -19.6, False, False), 'caught': (300, 210, -9.2, True, False), 'withdraw': (420, 200, -27.1, False, False)}
PLAY = {'playStart': 'start', 'playDot': 'dot', 'playPower': 'power', 'playRopeDrop': 'rope', 'playRopeLive': 'ropeLive', 'playCashout': 'cashout',
        'playStrike': 'strike', 'playStep': 'step', 'playSearch': 'search', 'playLunge': 'lunge', 'playCatch': 'caught', 'playWithdraw': 'withdraw'}
BED_RMS_DB, XF_S, CATCH_HOLD, CUT = -34.0, 1.5, 0.26, 0.006

def dec(path):
    ch = int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', path],
                            capture_output=True, text=True).stdout.strip().split(',')[0] or 1)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ar', str(SR), '-'], capture_output=True).stdout
    return np.frombuffer(raw, '<f4').astype(np.float64).reshape(-1, ch)

def db(v):
    return 20 * np.log10(max(float(v), 1e-12))

def wr(path, x):
    x = np.atleast_2d(x.T).T if x.ndim == 1 else x
    with wave.open(path, 'wb') as f:
        f.setnchannels(x.shape[1]); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((np.clip(x, -1, 1) * 32767).round().astype('<i2').tobytes())

def spectrum(m):
    n = max(8192, 1 << int(np.ceil(np.log2(len(m)))))
    P = np.abs(np.fft.rfft(m * np.hanning(len(m)), n)) ** 2; fr = np.fft.rfftfreq(n, 1 / SR)
    b = (fr >= 100) & (fr <= 4000); flat = float(np.exp(np.mean(np.log(P[b] + 1e-20))) / (np.mean(P[b]) + 1e-20))
    k = int(np.argmax(P[fr >= 40])) + int(np.searchsorted(fr, 40)); f0 = fr[k]
    share = float(P[(fr >= f0 * .88) & (fr <= f0 * 1.12)].sum() / (P.sum() + 1e-20))
    return flat, f0, share, float(P[fr >= 250].sum() / (P.sum() + 1e-20)), float(P[fr >= 8000].sum() / (P.sum() + 1e-20))

def measure(x, cue):
    mx, tgt, _, hit, tonal_ok = CUE[cue]
    m = x.mean(axis=1); pk_native = float(np.abs(x).max()); clip = int((np.abs(x) >= 0.999).sum())
    H = 240; nf = len(m) // H
    if nf < 4 or pk_native < 1e-4:
        return None, {'fail': ['silent'], 'peak_db': db(pk_native)}
    env = np.sqrt((m[:nf * H].reshape(nf, H) ** 2).mean(axis=1)); act = env >= env.max() * 10 ** (-35 / 20)
    regs = []; i = 0
    while i < nf:
        if act[i]:
            j = i
            while j + 1 < nf and (act[j + 1] or act[j + 1:j + 13].any()):
                j += 1
            regs.append((i, j)); i = j + 1
        else:
            i += 1
    big = [r for r in regs if env[r[0]:r[1] + 1].max() >= env.max() * 0.1]
    pf = int(np.argmax(env)); a, b = next(r for r in regs if r[0] <= pf <= r[1])
    seg = np.abs(m[max(0, (a - 1) * H):(b + 1) * H]); pk = seg.max()
    on = max(0, (a - 1) * H) + int(np.argmax(seg >= pk * 10 ** (-30 / 20)))
    s = max(0, on - 144); e = min((b + 1) * H, s + int(mx * SR / 1000)); cutlen = (b + 1) * H - s > int(mx * SR / 1000)
    t = m[s:e].copy(); fo = int(min(0.03 * SR, len(t) * 0.25)); t[:48] *= np.linspace(0, 1, 48)[:len(t[:48])]
    t[-fo:] *= 0.5 * (1 + np.cos(np.linspace(0, np.pi, fo)))
    attack = (int(np.argmax(np.abs(t))) - (on - s)) / SR * 1000; flat, f0, share, p250, p8k = spectrum(t)
    tonal = flat < 0.01 and share > 0.6
    r = {'peak_db': round(db(pk_native), 1), 'clip': clip, 'events': len(big), 'len_ms': round(((b + 1) * H - s) / SR * 1000), 'kept_ms': round(len(t) / SR * 1000),
         'attack_ms': round(attack, 1), 'flat': round(flat, 4), 'f0': round(f0), 'share': round(share, 2), 'p250': round(p250 * 100), 'p8k': round(p8k * 100, 1), 'cut': cutlen}
    f = []
    if db(pk_native) < -40: f.append('silent')
    if clip > 2: f.append('clip')
    if len(big) != 1: f.append('events')
    if tonal and not tonal_ok: f.append('tonal')
    if hit and attack > 25: f.append('slow')
    if r['len_ms'] < 20: f.append('short')
    if p250 < 0.15: f.append('lowonly')
    if p8k > 0.5: f.append('hiss')
    r['fail'] = f; r['rank'] = (len(f), abs(r['len_ms'] - tgt), -flat)
    return t, r

led = json.load(open(os.path.join(ROOT, 'ledger.json'), encoding='utf-8'))
rows = {}; clips = {}
for key, v in sorted(led.items()):
    for fn in v.get('files') or []:
        cue = key.split('__')[0]
        if cue not in CUE:
            continue
        t, r = measure(dec(os.path.join(RAW, fn)), cue); r['model'] = v['endpoint']; rows.setdefault(cue, {})[fn] = r; clips[fn] = t
# positive control: the synth cues are sines, so the tonal screen must fire on them
ctl = {}
for cue, name in (('dot', 'dot_tick'), ('strike', 'ghost_strike'), ('step', 'warden_step'), ('caught', 'catch'), ('lunge', 'warden_lunge')):
    _, r = measure(dec(os.path.join(R4B, 'wav', name + '.wav')), cue); ctl[name] = r

picks = {}; L = ['# r5-fal SCREEN (post.py; measurements, nobody listened)', '']
for cue in CUE:
    rs = sorted(rows.get(cue, {}).items(), key=lambda kv: kv[1].get('rank', (9, 0, 0)))
    ok = [fn for fn, r in rs if not r['fail']]
    picks[cue] = {'pick': (ok or [rs[0][0]])[0] if rs else None, 'passed': len(ok), 'of': len(rs), 'clean': bool(ok),
                  'second': ok[1] if len(ok) > 1 else (rs[1][0] if len(rs) > 1 else None)}
    L += [f'## {cue}: {len(ok)} of {len(rs)} pass; pick {picks[cue]["pick"]}' + ('' if ok else ' (NO take passed: least bad)'), '',
          '| take | fails | events | event ms | kept ms | attack ms | flatness | top partial Hz | share | >=250 Hz % | >=8 kHz % | raw peak dBFS | clip |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|']
    for fn, r in rs:
        L.append('| %s | %s | %s | %s | %s | %s | %s | %s | %s | %s | %s | %s | %s |' % (fn, ' '.join(r['fail']) or '-', r.get('events', '-'), r.get('len_ms', '-'), r.get('kept_ms', '-'),
                 r.get('attack_ms', '-'), r.get('flat', '-'), r.get('f0', '-'), r.get('share', '-'), r.get('p250', '-'), r.get('p8k', '-'), r.get('peak_db', '-'), r.get('clip', '-')))
    L.append('')
L += ['## Control: the synth cues through the same screen', '', '| synth cue | fails | flatness | share |', '|---|---|---|---|']
L += ['| %s | %s | %s | %s |' % (n, ' '.join(r['fail']) or '-', r.get('flat'), r.get('share')) for n, r in ctl.items()]

def level(t, peak_db):
    return t * (10 ** (peak_db / 20) / (np.abs(t).max() + 1e-12))
game = {}
for cue, p in picks.items():
    if p['pick']:
        game[cue] = level(clips[p['pick']], CUE[cue][2]); wr(os.path.join(TRIM, cue + '.wav'), game[cue])
st2 = picks['step']['second']
game['step_b'] = level(clips[st2], CUE['step'][2]) if st2 and clips.get(st2) is not None else game.get('step')
if game.get('step_b') is not None:
    wr(os.path.join(TRIM, 'step_b.wav'), game['step_b'])

# bed: steadiness, then an equal-power crossfade loop
beds = {}; L += ['', '## Ambience bed', '', '| take | seconds | RMS spread dB (0.5 s windows) | loudest 50 ms over median dB | <120 Hz % | >=250 Hz % | raw peak dBFS | clip |', '|---|---|---|---|---|---|---|---|']
for key, v in sorted(led.items()):
    if not key.startswith('amb'):
        continue
    for fn in v.get('files') or []:
        x = dec(os.path.join(RAW, fn)); m = x.mean(axis=1)
        w = m[:len(m) // 24000 * 24000].reshape(-1, 24000); r5 = 20 * np.log10(np.sqrt((w ** 2).mean(axis=1)) + 1e-12)
        s = m[:len(m) // 2400 * 2400].reshape(-1, 2400); r05 = 20 * np.log10(np.sqrt((s ** 2).mean(axis=1)) + 1e-12)
        P = np.abs(np.fft.rfft(m)) ** 2; fr = np.fft.rfftfreq(len(m), 1 / SR)
        b = {'sec': round(len(m) / SR, 1), 'spread': round(float(r5.max() - r5.min()), 1), 'jump': round(float(r05.max() - np.median(r05)), 1),
             'lo': round(float(P[fr < 120].sum() / P.sum()) * 100), 'p250': round(float(P[fr >= 250].sum() / P.sum()) * 100), 'peak': round(db(np.abs(x).max()), 1), 'clip': int((np.abs(x) >= 0.999).sum())}
        beds[fn] = (x, b); L.append('| %s | %s | %s | %s | %s | %s | %s | %s |' % (fn, b['sec'], b['spread'], b['jump'], b['lo'], b['p250'], b['peak'], b['clip']))
def bedrank(kv):
    b = kv[1][1]; return (b['clip'] > 2, b['jump'] > 8, b['p250'] < 15, b['jump'] + b['spread'])   # under 15 % at or above 250 Hz = a phone speaker plays almost nothing
order = sorted(beds.items(), key=bedrank)
loops = {}
for n, (fn, (x, b)) in enumerate(order[:3]):
    xf = int(XF_S * SR); y = x[xf:].copy(); th = np.linspace(0, np.pi / 2, xf)[:, None]
    y[-xf:] = x[-xf:] * np.cos(th) + x[:xf] * np.sin(th)
    y *= 10 ** (BED_RMS_DB / 20) / (np.sqrt((y ** 2).mean()) + 1e-12)
    if y.shape[1] == 1:
        y = np.repeat(y, 2, axis=1)
    loops[fn] = y; wr(os.path.join(TRIM, f'bed_{n + 1}_loop.wav'), y); wr(os.path.join(MIX, f'bed_{n + 1}_twice_at_plus14dB.wav'), np.vstack([y, y]) * 10 ** (14 / 20))
    L.append(f'- bed_{n + 1} = {fn}: loop {len(y) / SR:.1f} s, peak at game level {db(np.abs(y).max()):.1f} dBFS')
bed = loops[order[0][0]] if order else None

def mix(log, name):
    ev = [(e[0] / 60, PLAY[e[2]]) for e in log if e[1] == 'cue']; secs = ev[-1][0] + 1.5; n = int(secs * SR)
    out = np.zeros((n, 2)); tc = next((t for t, c in ev if c == 'caught'), None); rd = rs_ = 0
    if bed is not None:
        reps = int(np.ceil(n / len(bed))); out += np.vstack([bed] * reps)[:n]
    for t, c in ev:
        if c == 'caught' or game.get(c) is None:
            continue
        g = game[c]
        if c == 'dot':
            rate = (1.0, 1.03, 0.985, 1.015)[rd % 4]; rd += 1; g = np.interp(np.arange(0, len(g) - 1, rate), np.arange(len(g)), g)
        if c == 'step':
            g = (game['step'], game['step_b'])[rs_ % 2]; rs_ += 1
        i = int(t * SR); k = min(len(g), n - i); out[i:i + k] += g[:k, None]
    if tc is not None:
        i = int(tc * SR); c6 = int(CUT * SR); out[i:i + c6] *= np.linspace(1, 0, c6)[:, None]; out[i + c6:] = 0
        g = game['caught'][:int(CATCH_HOLD * SR)].copy(); g[-c6:] *= np.linspace(1, 0, c6); out[i:i + len(g)] += g[:, None]
    wr(os.path.join(MIX, name + '.wav'), out)
    return f'- {name}.wav: {secs:.1f} s, {len(ev)} cues, peak {db(np.abs(out).max()):.1f} dBFS, samples at or over 1.0: {int((np.abs(out) >= 1).sum())}'
L += ['', '## Mixes on the recorded r4b cue timelines (bed ' + (order[0][0] if order else 'none') + f' at {BED_RMS_DB} dBFS RMS)', '']
L.append(mix(json.load(open(os.path.join(R4B, 'probe_b_4242_5.json')))['log_cash_min'], 'round_cash_fal'))
L.append(mix(json.load(open(os.path.join(R4B, 'probe_b_4242_6.json')))['log_bust_min'], 'round_catch_fal'))
row = []
for c in ('start', 'dot', 'dot', 'dot', 'power', 'rope', 'ropeLive', 'cashout', 'strike', 'step', 'step_b', 'search', 'lunge', 'caught', 'withdraw'):
    if game.get(c) is not None:
        row += [game[c], np.zeros(int((0.25 if c == 'dot' else 0.9) * SR))]
wr(os.path.join(MIX, 'all_picks_in_a_row.wav'), np.concatenate(row))

# what the picks would weigh on the wire
tot = {'opus': 0, 'mp3': 0}; L += ['', '## Compressed size of the picks (mono; SFX 48 kbps, bed 32 kbps)', '', '| file | opus B | mp3 B |', '|---|---|---|']
for fn in sorted(os.listdir(TRIM)):
    if fn.startswith('bed_') and not fn.startswith('bed_1'):
        continue
    src = os.path.join(TRIM, fn); br = '32k' if fn.startswith('bed') else '48k'; sz = {}
    for ext, args in (('opus', ['-c:a', 'libopus', '-b:a', br]), ('mp3', ['-c:a', 'libmp3lame', '-b:a', br, '-ar', '44100'])):
        dst = os.path.join(ENC, fn[:-4] + '.' + ext)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ac', '1'] + args + [dst]); sz[ext] = os.path.getsize(dst); tot[ext] += sz[ext]
    L.append(f'| {fn} | {sz["opus"]} | {sz["mp3"]} |')
L.append(f'| TOTAL | {tot["opus"]} | {tot["mp3"]} |')
units = sum(v.get('est_usd', 0) for v in led.values() if v.get('files')); L += ['', f'Estimated spend for the takes that came back: {units:.3f} USD ({sum(1 for v in led.values() if v.get("files"))} of {len(led)} jobs).']
json.dump({'picks': picks, 'bed_order': [fn for fn, _ in order], 'size': tot}, open(os.path.join(ROOT, 'picks.json'), 'w', encoding='utf-8'), indent=1)
open(os.path.join(ROOT, 'SCREEN.md'), 'w', encoding='utf-8', newline='\n').write('\n'.join(L) + '\n')
print('\n'.join(l for l in L if l.startswith('## ') or l.startswith('- ') or l.startswith('| TOTAL') or l.startswith('Estimated')))
