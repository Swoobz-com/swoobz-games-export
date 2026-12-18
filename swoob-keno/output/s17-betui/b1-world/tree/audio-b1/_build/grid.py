import os, sys, subprocess, json
import numpy as np, soundfile as sf
sys.path.insert(0, '.'); import au_measure as M
EDIT = '../../audio-concept-s9/edit'; W = sys.argv[1]; out = []
for bed in ['mus_a_cozy_harbour_loop', 'mus_b_playful_adventure_loop', 'amb_harbour_loop']:
    m, _ = sf.read(f'{EDIT}/{bed}.wav', dtype='float64', always_2d=True)
    out.append({'cue': bed, 'step': 'master', 'lufs': round(M.loudness(m), 3), 'dbtp': round(M.true_peak(m), 3)})
    for vbr in ['on', 'constrained']:
        for k in [56, 64, 72, 80, 96, 112, 128, 160]:
            d = f'{W}/{bed}.g{k}{vbr[0]}.opus'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{EDIT}/{bed}.wav', '-c:a', 'libopus', '-b:a', f'{k}k', '-vbr', vbr, '-compression_level', '10', '-application', 'audio', '-frame_duration', '20', '-map_metadata', '-1', d], check=True)
            x = M.decode(d)
            out.append({'cue': bed, 'step': f'opus {k}k vbr={vbr}', 'bytes': os.path.getsize(d), 'lufs': round(M.loudness(x), 3), 'dbtp': round(M.true_peak(x), 3), 'seam': round(M.seam_ratio(x, 0, len(x))[0], 3)})
            print(json.dumps(out[-1]), flush=True)
    print(json.dumps(out[-17]))
json.dump(out, open(sys.argv[2], 'w'), indent=1)
