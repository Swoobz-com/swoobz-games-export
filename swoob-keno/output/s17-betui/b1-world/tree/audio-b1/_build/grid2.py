import os, sys, subprocess, json
import numpy as np, soundfile as sf
sys.path.insert(0, '.'); import au_measure as M
EDIT = '../../audio-concept-s9/edit'; W = sys.argv[1]; out = []; PRE = 9600; POST = 9600
def ff(a): subprocess.run(['ffmpeg', '-v', 'error', '-y'] + a, check=True)
for bed in ['mus_a_cozy_harbour_loop', 'mus_b_playful_adventure_loop']:
    for fd in ['20', '40', '60']:
        for vbr in ['on', 'constrained']:
            for k in [64, 68]:
                d = f'{W}/{bed}.h{k}{vbr[0]}{fd}.opus'
                ff(['-i', f'{EDIT}/{bed}.wav', '-c:a', 'libopus', '-b:a', f'{k}k', '-vbr', vbr, '-compression_level', '10', '-application', 'audio', '-frame_duration', fd, '-map_metadata', '-1', d])
                x = M.decode(d)
                out.append({'cue': bed, 'step': f'opus {k}k vbr={vbr} fd={fd}', 'bytes': os.path.getsize(d), 'lufs': round(M.loudness(x), 3), 'dbtp': round(M.true_peak(x), 3), 'seam': round(M.seam_ratio(x, 0, len(x))[0], 3), 'n': len(x)})
                print(json.dumps(out[-1]), flush=True)
for bed, ks in [('amb_harbour_loop', [100, 104, 108]), ('mus_a_cozy_harbour_loop', [88]), ('mus_b_playful_adventure_loop', [88])]:
    wm = f'{W}/{bed}.wrapped.wav'
    for k in ks:
        d = f'{W}/{bed}.a{k}.m4a'
        ff(['-i', wm, '-c:a', 'aac', '-aac_pns', '0', '-b:a', f'{k}k', '-movflags', '+faststart', '-map_metadata', '-1', d])
        x = M.decode(d); LEN = len(x) - PRE - POST - 0; xs = x[PRE:PRE + sf.info(f'{EDIT}/{bed}.wav').frames]
        out.append({'cue': bed, 'step': f'aac-lc {k}k', 'bytes': os.path.getsize(d), 'lufs': round(M.loudness(xs), 3), 'dbtp': round(M.true_peak(xs), 3), 'seam': round(M.seam_ratio(x, PRE, PRE + len(xs))[0], 3)})
        print(json.dumps(out[-1]), flush=True)
json.dump(out, open(sys.argv[2], 'w'), indent=1)
