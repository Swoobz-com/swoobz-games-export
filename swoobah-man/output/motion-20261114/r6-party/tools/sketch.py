"""r6-party free sketch (lead, 2026-11-20): the party direction rendered with numpy while the fal account is out of
credit. NOT fal output. An original 8-bar tune (120 BPM, C major, written here) and 12 cartoon cues from plain
oscillators and noise, mixed on the two recorded r4b round timelines. Everything is a module constant: no cue takes a
parameter, the cash-out jingle is one fixed clip. python -B sketch.py"""
import os
import numpy as np
from lib import ROOT, SR, CUE, MUS_RMS_DB, wr, db, level, rms_to, mix, row, enc

OUT = os.path.join(ROOT, 'sketch'); os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
N = {n: i for i, n in enumerate(('C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'))}
def midi(s):
    return 12 * (int(s[-1]) + 1) + N[s[:-1]]

def tone(f, dur, parts, attack=0.002):
    """parts: (frequency multiple, amplitude, decay seconds)."""
    t = np.arange(int(dur * SR)) / SR; y = np.zeros(len(t))
    for mult, amp, tau in parts:
        if f * mult < SR * 0.45:
            y += amp * np.sin(2 * np.pi * f * mult * t) * np.exp(-t / tau)
    a = int(attack * SR); y[:a] *= np.linspace(0, 1, a); r = min(len(y), int(0.01 * SR)); y[-r:] *= np.linspace(1, 0, r)
    return y

marimba = lambda m, d=0.45: tone(hz(m), d, [(1, 1.0, 0.16), (4, 0.28, 0.035), (10, 0.06, 0.012)])
xylo = lambda m, d=0.30: tone(hz(m), d, [(1, 1.0, 0.085), (3, 0.42, 0.035), (6.2, 0.10, 0.015)], 0.001)
glock = lambda m, d=0.70: tone(hz(m), d, [(1, 1.0, 0.24), (2.76, 0.30, 0.10), (5.4, 0.12, 0.05)], 0.001)
pizz = lambda m, d=0.28: tone(hz(m), d, [(k, 1 / k ** 1.3, 0.11 / k ** 0.5) for k in range(1, 9)], 0.003)
uke = lambda m, d=0.25: tone(hz(m), d, [(k, 1 / k ** 1.1, 0.07 / k ** 0.4) for k in range(1, 7)], 0.002)
def tuba(m, d=0.20, roll=1.4):
    t = np.arange(int(d * SR)) / SR; f = hz(m)
    y = sum(np.sin(2 * np.pi * f * k * t) / k ** roll for k in range(1, 9))
    e = np.minimum(1, t / 0.015) * (0.55 + 0.45 * np.exp(-t / 0.06)) * np.minimum(1, (d - t) / 0.04)
    return y * e
def noise(d, lo, hi, tau):
    n = int(d * SR); X = np.fft.rfft(rng.standard_normal(n)); fr = np.fft.rfftfreq(n, 1 / SR); X[(fr < lo) | (fr > hi)] = 0
    y = np.fft.irfft(X, n); return y / (np.abs(y).max() + 1e-12) * np.exp(-np.arange(n) / SR / tau)
def chirp(f0, f1, d, tau=None, vib=0.0, vib_hz=0.0):
    t = np.arange(int(d * SR)) / SR; f = f0 * (f1 / f0) ** (t / d) * (1 + vib * np.sin(2 * np.pi * vib_hz * t))
    y = np.sin(2 * np.pi * np.cumsum(f) / SR); e = np.sin(np.pi * np.minimum(1, t / d)) ** 0.5 if tau is None else np.exp(-t / tau)
    a = int(0.003 * SR); y[:a] *= np.linspace(0, 1, a); return y * e
def boing(f, d, depth=0.45, rate=26.0):
    t = np.arange(int(d * SR)) / SR; fm = f * (1 + depth * np.exp(-t / (d * 0.5)) * np.sin(2 * np.pi * rate * t))
    y = np.sin(2 * np.pi * np.cumsum(fm) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(fm) / SR)
    return y * np.exp(-t / (d * 0.35)) * np.minimum(1, t / 0.002)
def seq(items, total):
    """items: (seconds, clip, gain) -> one mono clip."""
    y = np.zeros(int(total * SR))
    for t, c, g in items:
        i = int(t * SR); k = min(len(c), len(y) - i); y[i:i + k] += g * c[:k]
    return y

# ---- the 12 cues (fixed clips) ----
woodblock = lambda f=900: tone(f, 0.09, [(1, 1.0, 0.022), (2.4, 0.4, 0.012)], 0.0005) + 0.25 * noise(0.09, 1500, 7000, 0.004)
RAW = {
    'start': seq([(0.00, xylo(midi('C5')), 0.8), (0.07, xylo(midi('E5')), 0.8), (0.14, xylo(midi('G5')), 0.9), (0.23, glock(midi('C6'), 0.42), 1.0), (0.23, glock(midi('C7'), 0.3), 0.25)], 0.66),
    'dot': chirp(620, 1250, 0.05),
    'power': seq([(i * 0.036, glock(midi(n), 0.3), 0.55 + 0.05 * i) for i, n in enumerate(('C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6'))] + [(0.30, noise(0.3, 6000, 14000, 0.07), 0.12)], 0.62),
    'rope': seq([(0.0, chirp(1500, 480, 0.30, vib=0.02, vib_hz=18), 0.8), (0.30, boing(210, 0.30), 1.0)], 0.62),
    'ropeLive': seq([(0.0, glock(midi('G5'), 0.3), 0.85), (0.12, glock(midi('C6'), 0.36), 1.0)], 0.48),
    'cashout': seq([(i * 0.062, marimba(midi(n), 0.3), 0.75) for i, n in enumerate(('C5', 'E5', 'G5', 'C6'))] + [(i * 0.062, glock(midi(n), 0.25), 0.3) for i, n in enumerate(('C6', 'E6', 'G6', 'C7'))]
                   + [(0.27, glock(midi(n), 0.58), g) for n, g in (('C6', 0.8), ('E6', 0.7), ('G6', 0.7), ('C7', 0.4))] + [(0.27, noise(0.4, 7000, 15000, 0.10), 0.07)], 0.86),
    'strike': seq([(0.0, woodblock(820), 1.0), (0.012, boing(330, 0.24, 0.5, 31), 0.7)], 0.27),
    'step': tuba(midi('C4'), 0.12, 1.0),      # an octave above a real tuba: a phone speaker plays almost nothing under 250 Hz
    'step_b': tuba(midi('G3'), 0.12, 1.0),
    'search': seq([(0.0, pizz(midi('G4')), 0.85), (0.14, pizz(midi('C5')), 1.0)], 0.42),
    'lunge': seq([(0.0, chirp(500, 3200, 0.19), 0.5), (0.0, noise(0.21, 1200, 9000, 0.5) * np.sin(np.pi * np.linspace(0, 1, int(0.21 * SR))) ** 2, 0.8)], 0.22),
    'caught': seq([(0.0, woodblock(520), 1.0), (0.0, tone(196, 0.2, [(1, 1.0, 0.05), (2, 0.4, 0.03)], 0.001), 0.8), (0.02, boing(260, 0.22, 0.35, 22), 0.45)], 0.26),
    'withdraw': seq([(i * 0.105, pizz(midi(n), 0.2), 1.0 - 0.2 * i) for i, n in enumerate(('G4', 'E4', 'D4', 'C4'))], 0.55),
}
game = {c: level(RAW[c], CUE['step' if c == 'step_b' else c][2]) for c in RAW}
for c, g in game.items():
    wr(os.path.join(OUT, f'cue_{c}.wav'), g)

# ---- the tune: 8 bars of 4/4 at 120 BPM; every tail wraps, so the loop is seamless by construction ----
BPM = 120; BEAT = 60 / BPM; BARS = 8; LEN = int(BARS * 4 * BEAT * SR); E8 = BEAT / 2
L_, R_ = np.zeros(LEN), np.zeros(LEN)
def put(t, clip, gain, pan=0.0):
    i = int(round(t * SR)) % LEN; idx = (i + np.arange(len(clip))) % LEN
    np.add.at(L_, idx, clip * gain * (1 - max(0, pan))); np.add.at(R_, idx, clip * gain * (1 + min(0, pan)))
CH = [('C', 'C3', ('E4', 'G4', 'C5')), ('C', 'C3', ('E4', 'G4', 'C5')), ('F', 'F2', ('F4', 'A4', 'C5')), ('G', 'G2', ('D4', 'G4', 'B4')),
      ('C', 'C3', ('E4', 'G4', 'C5')), ('Am', 'A2', ('E4', 'A4', 'C5')), ('FG', 'F2', ('F4', 'A4', 'C5')), ('C', 'C3', ('E4', 'G4', 'C5'))]
MEL = [{0: 'E5', 1: 'G5', 3: 'E5', 4: 'C5', 6: 'D5', 7: 'E5'}, {0: 'G5', 3: 'E5', 4: 'G5', 6: 'C6'}, {0: 'A5', 2: 'F5', 3: 'A5', 4: 'C6', 6: 'A5'},
       {0: 'B5', 2: 'G5', 4: 'D5', 5: 'E5', 6: 'F5', 7: 'G5'}, {0: 'E5', 1: 'G5', 3: 'E5', 4: 'C5', 6: 'D5', 7: 'E5'}, {0: 'C6', 2: 'A5', 4: 'E5', 6: 'A5', 7: 'C6'},
       {0: 'A5', 2: 'C6', 3: 'A5', 4: 'B5', 6: 'D6'}, {0: 'C6', 2: 'G5', 3: 'E5', 4: 'C5'}]
kick = chirp(130, 52, 0.11, tau=0.035); clap = sum(np.roll(noise(0.09, 900, 3500, 0.018), int(k * 0.009 * SR)) for k in range(3)); shaker = noise(0.05, 5000, 12000, 0.012)
for b in range(BARS):
    t0 = b * 4 * BEAT; name, root, chord = CH[b]
    for e, n in MEL[b].items():
        put(t0 + e * E8, marimba(midi(n)), 0.50); put(t0 + e * E8, xylo(midi(n) + 12), 0.14 if b >= 4 else 0.0, 0.2)
    for q in range(4):
        r = midi(root) + (0 if q % 2 == 0 else 7)
        if name == 'FG' and q >= 2:
            r = midi('G2') + (0 if q == 2 else 7); chord = ('D4', 'G4', 'B4')
        put(t0 + q * BEAT, tuba(r, 0.19), 0.20)
        for s, n in enumerate(chord):
            put(t0 + q * BEAT + E8 + s * 0.008, uke(midi(n)), 0.13, -0.35)
        put(t0 + q * BEAT, kick, 0.30 if q % 2 == 0 else 0.0); put(t0 + q * BEAT, clap, 0.10 if q % 2 == 1 else 0.0, 0.25)
        put(t0 + q * BEAT, shaker, 0.035); put(t0 + q * BEAT + E8, shaker, 0.07)
    if b % 4 == 3:
        for k, n in enumerate(('G5', 'C6') if b == 7 else ('D5', 'G5')):
            put(t0 + (6 + k) * E8, woodblock(700 + 250 * k), 0.16, 0.3); put(t0 + (6 + k) * E8, glock(midi(n) + 12, 0.4), 0.12 if b == 7 else 0.0, -0.2)
for b in (1, 5):   # a pizzicato answer in the gaps of the melody
    for e, n in ((5, 'C5'), (7, 'E5')):
        put(b * 4 * BEAT + e * E8, pizz(midi(n)), 0.22, 0.35)
music = rms_to(np.stack([L_, R_], axis=1), MUS_RMS_DB)
wr(os.path.join(OUT, 'music_loop_8bars.wav'), music)
wr(os.path.join(OUT, 'music_loop_twice_loud.wav'), np.vstack([music, music]) * 10 ** (9 / 20))

rep = [mix(game, music, 'cash', os.path.join(OUT, 'round_cash_party_sketch.wav')), mix(game, music, 'catch', os.path.join(OUT, 'round_catch_party_sketch.wav')),
       mix(game, None, 'cash', os.path.join(OUT, 'round_cash_party_sketch_no_music.wav'))]
row(game, os.path.join(OUT, 'all_cues_in_a_row.wav'))
for r in rep:
    print(r)
print('music: %.2f s, peak %.1f dBFS, RMS %.1f dBFS' % (len(music) / SR, db(np.abs(music).max()), db(np.sqrt((music ** 2).mean()))))
for c, g in game.items():
    P = np.abs(np.fft.rfft(g)) ** 2; fr = np.fft.rfftfreq(len(g), 1 / SR)
    print('%-9s %4d ms  peak %6.1f dBFS  >=250 Hz %3d %%' % (c, len(g) / SR * 1000, db(np.abs(g).max()), P[fr >= 250].sum() / P.sum() * 100))
for fn in ('round_cash_party_sketch', 'round_catch_party_sketch', 'music_loop_twice_loud', 'all_cues_in_a_row'):
    enc(os.path.join(OUT, fn + '.wav'), os.path.join(OUT, fn + '.mp3'), 'mp3', '160k', 2)
print('loop as opus 48k mono:', enc(os.path.join(OUT, 'music_loop_8bars.wav'), os.path.join(OUT, 'music_loop_8bars.opus'), 'opus', '48k', 1), 'B')
