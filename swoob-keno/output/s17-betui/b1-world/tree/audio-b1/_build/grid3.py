import os, sys, subprocess, json
sys.path.insert(0, '.'); import au_measure as M
EDIT = '../../audio-concept-s9/edit'; W = sys.argv[1]; out = []
bed = 'mus_a_cozy_harbour_loop'
for vbr in ['on', 'constrained']:
    for k in [72, 76, 80, 84, 88, 92]:
        d = f'{W}/{bed}.i{k}{vbr[0]}.opus'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{EDIT}/{bed}.wav', '-c:a', 'libopus', '-b:a', f'{k}k', '-vbr', vbr, '-compression_level', '10', '-application', 'audio', '-frame_duration', '20', '-map_metadata', '-1', d], check=True)
        x = M.decode(d)
        out.append({'cue': bed, 'step': f'opus {k}k vbr={vbr}', 'bytes': os.path.getsize(d), 'lufs': round(M.loudness(x), 3), 'dbtp': round(M.true_peak(x), 4), 'seam': round(M.seam_ratio(x, 0, len(x))[0], 3)})
        print(json.dumps(out[-1]), flush=True)
json.dump(out, open(sys.argv[2], 'w'), indent=1)
