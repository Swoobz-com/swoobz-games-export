"""gateotty: every SIDE taunt frame f0..f37 (a state the game reaches when cyan taunts on a horizontal run; I-14 shows f0-f10 in side view)
built with the maker's own samplers (path-only simulator copy) into a scratch illustration doc (write_rigs, export animations untouched).
usage: side_taunt.py <scratch>"""
import sys, json, pickle
from pathlib import Path
W = Path(sys.argv[1]); SIM = W / 'sim'; sys.path.insert(0, str(SIM / 'proof' / 'tools'))
import script_r3 as S
import anim_r3 as R
S.TMP = SIM / 'tmp2'; S.TMP.mkdir(exist_ok=True)
(S.TMP / 'board_geom.json').write_text((SIM / 'tmp' / 'board_geom.json').read_text())
S.main()
ill = json.loads((SIM / 'proof' / 'build' / 'illustration-poses.json').read_text())['cyan']
poses = []
for n in range(38):
    pid, mo = S.cpose('S', R.cyan_taunt(n, 'S'), None, 'taunt', n); poses.append([n, pid, mo])
extra = sorted(set(ill) | {p for _, p, _ in poses if p not in {r['pid'] for v in json.loads((SIM / 'proof' / 'build' / 'timeline.json').read_text()).values() for f in v['panels'].values() for r in f}})
with open(S.TMP / 'store.pkl', 'wb') as f:
    pickle.dump({'poses': S.STORE.poses, 'gen': S.STORE.gen, 'twin': S.STORE.twin, 'illustration': {'cyan': extra}}, f)
import write_rigs as WR
WR.PROOF = W / 'sim2'; (W / 'sim2' / 'rigs' / 'cyan').mkdir(parents=True, exist_ok=True); (W / 'sim2' / 'rigs' / 'thief').mkdir(parents=True, exist_ok=True)
for rig in ('cyan', 'thief'):
    (W / 'sim2' / 'rigs' / rig / f'{rig}-structure.json').write_text((SIM / 'proof' / 'rigs' / rig / f'{rig}-structure.json').read_text())
WR.write(str(S.TMP))
json.dump(poses, open(W / 'side_taunt_poses.json', 'w')); print(poses[:3], len(poses))
