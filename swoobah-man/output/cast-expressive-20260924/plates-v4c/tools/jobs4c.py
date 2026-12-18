"""plateotty v4c: scratch COPY of the proof-r3b thief export (md5 asserted) + render/probe jobs over every FRONT pose.
usage: python jobs4c.py <scratch> <tag> [<replacement front/stub-L.png>]
  tag old: the export as shipped; tag new: the same copy with front/stub-L.png swapped (the only change).
Writes <scratch>/src/<tag>/ and <scratch>/jobs/<tag>-{ex,probe}.json. Never writes outside <scratch>."""
import json, sys, shutil, hashlib
from pathlib import Path
S = Path(sys.argv[1]); tag = sys.argv[2]; repl = Path(sys.argv[3]) if len(sys.argv) > 3 else None
CAST = Path(__file__).resolve().parents[2]; P = CAST / 'proof-r3b'
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
src = S / 'src' / tag
if src.exists(): shutil.rmtree(src)
shutil.copytree(P / 'export' / 'thief', src)
for f in (P / 'export' / 'thief').rglob('*'):
    if f.is_file(): assert md5(f) == md5(src / f.relative_to(P / 'export' / 'thief')), f
assert md5(src / 'thief-proof.json') == '83aee9ebdee29dd29ea70f74bf7dfe45'
assert md5(src / 'images' / 'front' / 'stub-L.png') == '7ac776206d23510111d666fb25c8e3c7'
if repl is not None:
    shutil.copyfile(repl, src / 'images' / 'front' / 'stub-L.png')
PT = json.loads((P / 'build' / 'poses-thief.json').read_text()); REST = json.loads((P / 'build' / 'rest-pids.json').read_text())
dt = json.loads((src / 'thief-proof.json').read_text())
front = [n[2:] for n in dt['animations'] if n.startswith('p_') and PT[n[2:]]['skin'] == 'front']
vis = {'front': [REST['thief']['F']] + REST['thief_idle_all']['F']}
assert all(p in front for p in vis['front'])
CT = {'W': 140, 'H': 128, 'rx': 70, 'ry': 108}; UT = 12 * 45 / 55   # gateotty r3b canvas + unit (jobs_r3b.py)
(S / 'jobs').mkdir(parents=True, exist_ok=True)
base = dict(rig='thief', json=str(src / 'thief-proof.json'), images=str(src / 'images'), unit=UT, SS=12, canvas=CT)
(S / 'jobs' / f'{tag}-ex.json').write_text(json.dumps(dict(base, out=str(S / 'r' / f'{tag}-ex'), vis=vis, bits=True,
                                                         poses=[{'pid': p, 'skin': 'front'} for p in front])))
(S / 'jobs' / f'{tag}-probe.json').write_text(json.dumps(dict(base, out=str(S / 'r' / f'{tag}-probe'), slots=['F_stub-L'],
                                                            poses=[{'pid': p, 'skin': 'front'} for p in front])))
(S / 'jobs' / 'front.json').write_text(json.dumps({'front': front, 'vis': vis['front'], 'rest': REST['thief']['F']}))
print(tag, 'front poses', len(front), 'vis', len(vis['front']))
