"""SWOOB KENO S10 · AAC/M4A fallback for the three beds (Safari/iOS may not decode Ogg Opus).

Source = the installed loop masters edit/*.wav (the same files the Ogg Opus beds were cut from). No gain, no limiting,
no EQ: the samples go into the encoder as they are.

Loop-safe wrap: an AAC decoder may or may not trim the encoder priming (1024-2112 samples) and always pads the tail.
So each file is written as  [last PRE samples of the loop] + [the whole loop] + [first POST samples of the loop].
That buffer is periodic with the loop length, so ANY window of exactly LEN samples inside it loops seamlessly.
The engine plays loopStart = PRE/48000, loopEnd = (PRE+LEN)/48000; if a decoder leaves the priming in, the window
simply sits up to 44 ms earlier in the same periodic signal and is still seamless. PRE/POST = 200 ms >> 2112 samples.

Run from this folder:  python build_aac.py   ->  *.m4a + wrap.json (PRE, POST, LEN per bed)
"""
import json, os, subprocess, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
EDIT = os.path.dirname(HERE)
BEDS = {'mus_a_cozy_harbour_loop': '160k', 'mus_b_playful_adventure_loop': '160k', 'amb_harbour_loop': '128k'}  # music = the Opus rate; amb 128k (96k AAC overshot to +0.2 dBFS sample peak, null -10.6 dB)
PRE = POST = 9600  # 200 ms at 48 kHz

out = {'PRE': PRE, 'POST': POST, 'SR': 48000, 'codec': 'AAC-LC (ffmpeg 8.1.1 native aac, -aac_pns 0), MP4/M4A, +faststart', 'beds': {}}
for bed, rate in BEDS.items():
    with wave.open(os.path.join(EDIT, bed + '.wav'), 'rb') as w:
        ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
        assert sw == 2 and sr == 48000, (bed, sw, sr)
        x = np.frombuffer(w.readframes(n), dtype='<i2').reshape(-1, ch)
    y = np.concatenate([x[-PRE:], x, x[:POST]])
    tmp = os.path.join(HERE, '_wrap_' + bed + '.wav')
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(ch); w.setsampwidth(2); w.setframerate(sr); w.writeframes(y.astype('<i2').tobytes())
    m4a = os.path.join(HERE, bed + '.m4a')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-c:a', 'aac', '-aac_pns', '0', '-b:a', rate, '-movflags', '+faststart', m4a], check=True)
    os.remove(tmp)
    out['beds'][bed] = {'LEN': int(n), 'channels': ch, 'bitrate': rate, 'bytes': os.path.getsize(m4a), 'wrapped_samples': int(len(y))}
    print(bed, rate, os.path.getsize(m4a), 'bytes', n, 'loop samples')
json.dump(out, open(os.path.join(HERE, 'wrap.json'), 'w'), indent=1)
