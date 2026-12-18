"""r6-party shared helpers (lead, 2026-11-20): decode, write, level, the round mixer on the recorded r4b cue timelines."""
import json, os, subprocess, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..'))
R4B = os.path.normpath(os.path.join(ROOT, '..', 'r4b'))
SR = 48000
# cue -> (max ms kept, target ms, peak dBFS in the mix, must be ONE event, is a hit with a fast attack)
# Maxima for the jingles were raised on 2026-11-25 after the first fal run: nearly every take of start, power, rope and
# cashout ran 0.85-1.25 s, and a trim at the old 650-900 ms would cut the phrase. The sketch cues are shorter and unaffected.
CUE = {'start': (900, 600, -11.0, False, False), 'dot': (90, 50, -17.0, True, True), 'power': (900, 600, -11.0, False, False),
       'rope': (900, 650, -12.0, False, False), 'ropeLive': (600, 400, -12.0, False, False), 'cashout': (1300, 1000, -9.0, False, False),
       'strike': (300, 180, -11.0, False, True), 'step': (180, 110, -17.0, True, True), 'search': (550, 400, -15.0, False, False),
       'lunge': (320, 220, -14.0, True, False), 'caught': (300, 220, -9.0, False, True), 'withdraw': (800, 550, -19.0, False, False)}
PLAY = {'playStart': 'start', 'playDot': 'dot', 'playPower': 'power', 'playRopeDrop': 'rope', 'playRopeLive': 'ropeLive', 'playCashout': 'cashout',
        'playStrike': 'strike', 'playStep': 'step', 'playSearch': 'search', 'playLunge': 'lunge', 'playCatch': 'caught', 'playWithdraw': 'withdraw'}
MUS_RMS_DB, CATCH_HOLD, CUT = -25.0, 0.26, 0.006
LOGS = {'cash': ('probe_b_4242_5.json', 'log_cash_min'), 'catch': ('probe_b_4242_6.json', 'log_bust_min')}

def dec(path):
    ch = int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', path],
                            capture_output=True, text=True).stdout.strip().split(',')[0] or 1)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ar', str(SR), '-'], capture_output=True).stdout
    return np.frombuffer(raw, '<f4').astype(np.float64).reshape(-1, ch)

def db(v):
    return 20 * np.log10(max(float(v), 1e-12))

def wr(path, x):
    x = x[:, None] if x.ndim == 1 else x
    with wave.open(path, 'wb') as f:
        f.setnchannels(x.shape[1]); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((np.clip(x, -1, 1) * 32767).round().astype('<i2').tobytes())

def level(t, peak_db):
    return t * (10 ** (peak_db / 20) / (np.abs(t).max() + 1e-12))

def stereo(x):
    x = x[:, None] if x.ndim == 1 else x
    return np.repeat(x, 2, axis=1) if x.shape[1] == 1 else x[:, :2]

def rms_to(x, rms_db):
    return x * 10 ** (rms_db / 20) / (np.sqrt((x ** 2).mean()) + 1e-12)

def log(kind):
    fn, key = LOGS[kind]
    return json.load(open(os.path.join(R4B, fn)))[key]

def mix(game, music, kind, path):
    """game: cue -> mono clip at mix level (+ 'step_b'); music: stereo loop at mix level or None. The catch cuts every
    voice and the music in 6 ms and plays the caught cue for CATCH_HOLD, as playCatch does in js/xlsfx.js."""
    ev = [(e[0] / 60, PLAY[e[2]]) for e in log(kind) if e[1] == 'cue']; secs = ev[-1][0] + 1.5; n = int(secs * SR)
    out = np.zeros((n, 2)); tc = next((t for t, c in ev if c == 'caught'), None); rd = rs_ = 0
    if music is not None:
        out += np.vstack([music] * int(np.ceil(n / len(music))))[:n]
    for t, c in ev:
        if c == 'caught' or game.get(c) is None:
            continue
        g = game[c]
        if c == 'dot':
            rate = (1.0, 1.06, 0.94, 1.12)[rd % 4]; rd += 1; g = np.interp(np.arange(0, len(g) - 1, rate), np.arange(len(g)), g)
        if c == 'step' and game.get('step_b') is not None:
            g = (game['step'], game['step_b'])[rs_ % 2]; rs_ += 1
        i = int(t * SR); k = min(len(g), n - i); out[i:i + k] += g[:k, None]
    if tc is not None and game.get('caught') is not None:
        i = int(tc * SR); c6 = int(CUT * SR); out[i:i + c6] *= np.linspace(1, 0, c6)[:, None]; out[i + c6:] = 0
        g = game['caught'][:int(CATCH_HOLD * SR)].copy(); g[-c6:] *= np.linspace(1, 0, c6); out[i:i + len(g)] += g[:, None]
    wr(path, out)
    return {'file': os.path.basename(path), 'sec': round(secs, 1), 'cues': len(ev), 'peak_db': round(db(np.abs(out).max()), 1), 'over': int((np.abs(out) >= 1).sum())}

def row(game, path):
    r = []
    for c in ('start', 'dot', 'dot', 'dot', 'power', 'rope', 'ropeLive', 'cashout', 'strike', 'step', 'step_b', 'search', 'lunge', 'caught', 'withdraw'):
        if game.get(c) is not None:
            r += [game[c], np.zeros(int((0.25 if c == 'dot' else 0.9) * SR))]
    if r:
        wr(path, np.concatenate(r))

def enc(src, dst, codec, br, ch):
    args = ['-c:a', 'libopus'] if codec == 'opus' else ['-c:a', 'libmp3lame', '-ar', '44100']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ac', str(ch)] + args + ['-b:a', br, dst])
    return os.path.getsize(dst)
