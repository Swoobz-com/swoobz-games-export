"""SWOOB KENO B1: the S11b headroom sum check (audio-concept-s9/edit/headroom_sim_s11b.py, UNCHANGED copy) run PAIRED on the beds the
browser really plays: the CURRENT decoded beds vs the B1 decoded beds, per format, same seed, same trials. The SFX are the approved WAVs in
both (B1 keeps them bit-exact), so any difference comes from the bed encode only. The sim of record reads the master WAVs.

  python hr_pair.py <cur_dir> <work_dir> <trials> <seed> <modes> <out_json>
"""
import json, os, shutil, subprocess, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import au_measure as M

HERE = os.path.dirname(os.path.abspath(__file__)); B1 = os.path.dirname(HERE); TREE = os.path.dirname(B1)
EDIT = os.path.join(TREE, 'audio-concept-s9', 'edit')
CUR, WORK, N, SEED, MODES, OUT = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5], sys.argv[6]
BEDS = ['mus_a_cozy_harbour_loop', 'mus_b_playful_adventure_loop', 'amb_harbour_loop']; PRE = 9600
LEN = {b: sf.info(os.path.join(EDIT, b + '.wav')).frames for b in BEDS}
SETS = {'current-opus': lambda b: (os.path.join(CUR, 'opus', b + '.ogg'), 0), 'b1-opus': lambda b: (os.path.join(B1, 'opus', b + '.opus'), 0),
        'current-aac': lambda b: (os.path.join(CUR, 'aac', b + '.m4a'), PRE), 'b1-aac': lambda b: (os.path.join(B1, 'aac', b + '.m4a'), PRE),
        'masters': None}
ONLY = sys.argv[7] if len(sys.argv) > 7 else None   # run one set only (parallel runs), merged by --merge
if CUR == '--merge':
    res = {}
    for name in SETS:
        f = os.path.join(WORK, 'hr-' + name, 'pair.json')
        if os.path.exists(f): res[name] = json.load(open(f))
    json.dump({'trials': N, 'seed': SEED, 'modes': MODES, 'sim': 'audio-concept-s9/edit/headroom_sim_s11b.py (unchanged copy)', 'result': res}, open(OUT, 'w'), indent=1)
    print(json.dumps({k: v['worst_all_max_choke_dBTP'] for k, v in res.items()})); sys.exit(0)
res = {}
for name, src in SETS.items():
    if ONLY and name != ONLY: continue
    d = os.path.join(WORK, 'hr-' + name); os.makedirs(d, exist_ok=True)
    shutil.copyfile(os.path.join(EDIT, 'headroom_sim_s11b.py'), os.path.join(d, 'headroom_sim_s11b.py'))
    for f in os.listdir(EDIT):
        if f.startswith('sfx_') and f.endswith('.wav'): shutil.copyfile(os.path.join(EDIT, f), os.path.join(d, f))
    for b in BEDS:
        if src is None: shutil.copyfile(os.path.join(EDIT, b + '.wav'), os.path.join(d, b + '.wav')); continue
        p, lo = src(b); x = M.decode(p)[lo:lo + LEN[b]]
        assert len(x) == LEN[b], (name, b, len(x))
        sf.write(os.path.join(d, b + '.wav'), np.clip(x, -1, 32767 / 32768), 48000, subtype='PCM_16')
    r = subprocess.run([sys.executable, 'headroom_sim_s11b.py', N, SEED, 'out.json', MODES], cwd=d, capture_output=True, text=True)
    if r.returncode: print(r.stderr[-2000:]); sys.exit(1)
    j = json.load(open(os.path.join(d, 'out.json')))
    res[name] = {k: j[k] for k in ('worst_all_max_choke_dBTP', 'budget_dBTP', 'within_budget')}
    res[name]['cases_max'] = {k: (v.get('true_peak_worst_dBTP') if isinstance(v, dict) else v) for k, v in j['cases'].items() if '_choke_' in k}
    json.dump(res[name], open(os.path.join(d, 'pair.json'), 'w'), indent=1)
    print(name, json.dumps(res[name])[:400], flush=True)
json.dump({'trials': N, 'seed': SEED, 'modes': MODES, 'sim': 'audio-concept-s9/edit/headroom_sim_s11b.py (unchanged copy)', 'result': res}, open(OUT, 'w'), indent=1)
