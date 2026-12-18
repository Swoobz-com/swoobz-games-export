"""SWOOB KENO S10 M3 · turbo lid cue (HIT-RULES-D14 §2.2: lid cue #7 drops to 75 ms in turbo so that at a 40 ms stagger at most
two lids overlap). Built offline from the installed sfx_08a_lid_hinge.wav, $0, no generation, no gain change.

The source (120 ms) = click 0-10 · creak 25-45 · near-silence 45-70 (-43..-47 dB RMS) · knock 72-100 (loudest 86.5) · tail.
Turbo variant = [0, 45 ms) + [72, 102 ms) = 75 ms: the click (the sync point, onset 1 ms, unchanged) and the creak stay, the
quiet gap goes, so the knock lands at 59.5 ms. That is 0.66 of the normal knock time, the same ratio as the turbo lid (120 vs 180 ms).
Splice: 3 ms equal-power crossfade inside the quiet region. End: 10 ms raised-cosine fade on the knock's decay (-12..-26 dB).
Samples are copied, never scaled: the peak (the knock) is the source peak, -3.0 dBFS.
Run from this folder: python make_hinge_turbo.py -> sfx_08c_lid_hinge_turbo.wav + .json"""
import json, os, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); SR = 48000
ms = lambda v: int(round(v * SR / 1000))
with wave.open(os.path.join(HERE, 'sfx_08a_lid_hinge.wav'), 'rb') as w:
    assert w.getnchannels() == 1 and w.getsampwidth() == 2 and w.getframerate() == SR
    x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float64)
A_END, B_START, B_END, XF, FADE = ms(45), ms(72), ms(102), ms(3), ms(10)
a = x[:A_END].copy(); b = x[B_START - XF:B_END].copy()
t = np.linspace(0, 1, XF, endpoint=False) + 0.5 / XF
join = a[-XF:] * np.cos(t * np.pi / 2) + b[:XF] * np.sin(t * np.pi / 2)
y = np.concatenate([a[:-XF], join, b[XF:]])
assert len(y) == ms(75), len(y)
f = 0.5 * (1 + np.cos(np.linspace(0, np.pi, FADE)))
y[-FADE:] *= f
y = np.round(y).clip(-32768, 32767).astype('<i2')
out = os.path.join(HERE, 'sfx_08c_lid_hinge_turbo.wav')
with wave.open(out, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
pk = lambda v: round(float(20 * np.log10(np.abs(v).max() / 32768)), 2)
meta = {'source': 'sfx_08a_lid_hinge.wav', 'kept_ms': [[0, 45], [72, 102]], 'crossfade_ms': 3, 'fade_out_ms': 10, 'length_ms': 75.0,
        'samples_48k': int(len(y)), 'onset_in_file_ms': 1.0, 'knock_at_ms': 59.5, 'peak_dBFS': pk(y), 'source_peak_dBFS': pk(x),
        'gain_change_dB': 0.0, 'use': 'CUE HINGE in turbo only (TURBO table in js/keno-audio.js)'}
json.dump(meta, open(out[:-4] + '.json', 'w'), indent=1)
print(meta)
