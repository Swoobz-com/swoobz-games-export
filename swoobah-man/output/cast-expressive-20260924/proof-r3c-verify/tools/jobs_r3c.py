"""gateotty proof-r3c verify: scratch COPIES (md5 asserted) of the r3b AND r3c exports + render jobs (renderer = my r3b render_r3bv.mjs, byte copy).
  thief-ex   every p_ pose of the r3c EXPORT thief json (282), bits, 140x128 game px, SS 12, unit 12*45/55, R9 vis maps (rest + 27 idle / view)
  thief-b    every p_ pose of the r3b EXPORT thief json (282), PNG only (render diff)
  thief-det  every 10th r3c pose again from a SECOND byte copy (determinism)
usage: python jobs_r3c.py <scratch>"""
import json, sys, shutil, hashlib
from pathlib import Path
S = Path(sys.argv[1]); CAST = Path(__file__).resolve().parents[2]
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()
def cp(a, b):
    if b.exists(): shutil.rmtree(b)
    shutil.copytree(a, b)
    for f in a.rglob('*'):
        if f.is_file(): assert md5(f) == md5(b / f.relative_to(a)), f
src = S / 'src'
cp(CAST / 'proof-r3c' / 'export' / 'thief', src / 'thief_c'); cp(CAST / 'proof-r3c' / 'export' / 'thief', src / 'thief_c2')
cp(CAST / 'proof-r3b' / 'export' / 'thief', src / 'thief_b')
assert md5(src / 'thief_c' / 'thief-proof.json') == '06d90288ce0cf7aad10ff69a35c83571'
assert md5(src / 'thief_c2' / 'thief-proof.json') == '06d90288ce0cf7aad10ff69a35c83571'
assert md5(src / 'thief_b' / 'thief-proof.json') == '83aee9ebdee29dd29ea70f74bf7dfe45'
REST = json.loads((CAST / 'proof-r3c' / 'build' / 'rest-pids.json').read_text())
SK = {'F': 'front', 'S': 'side', 'B': 'back'}
def poses(j):
    d = json.loads(Path(j).read_text()); out = []
    for n, a in d['animations'].items():
        if not n.startswith('p_'): continue
        sk = next(iter(a.get('attachments', {}) or {}), None)
        out.append(n[2:])
    return out
PT = json.loads((CAST / 'proof-r3c' / 'build' / 'poses-thief.json').read_text()); PB = json.loads((CAST / 'proof-r3b' / 'build' / 'poses-thief.json').read_text())
tc = poses(src / 'thief_c' / 'thief-proof.json'); tb = poses(src / 'thief_b' / 'thief-proof.json')
assert set(tc) == set(PT) and set(tb) == set(PB), 'pose lists'
CT = {'W': 140, 'H': 128, 'rx': 70, 'ry': 108}; UT = 12 * 45 / 55
visT = {SK[v]: [REST['thief'][v]] + REST['thief_idle_all'][v] for v in 'FSB'}
for v, l in visT.items(): assert all(PT[p]['skin'] == v for p in l)
jobs = {}
jobs['thief-ex'] = dict(rig='thief', json=str(src / 'thief_c' / 'thief-proof.json'), images=str(src / 'thief_c' / 'images'), unit=UT, SS=12, canvas=CT,
                        out=str(S / 'r' / 'thief-ex'), vis=visT, bits=True, poses=[{'pid': p, 'skin': PT[p]['skin']} for p in tc])
jobs['thief-b'] = dict(jobs['thief-ex'], json=str(src / 'thief_b' / 'thief-proof.json'), images=str(src / 'thief_b' / 'images'), out=str(S / 'r' / 'thief-b'),
                       vis={}, bits=False, poses=[{'pid': p, 'skin': PB[p]['skin']} for p in tb])
jobs['thief-det'] = dict(jobs['thief-ex'], json=str(src / 'thief_c2' / 'thief-proof.json'), images=str(src / 'thief_c2' / 'images'), out=str(S / 'r' / 'thief-det'),
                         vis={}, bits=False, poses=[{'pid': p, 'skin': PT[p]['skin']} for p in tc[::10]])
(S / 'jobs').mkdir(exist_ok=True)
for k, j in jobs.items():
    (S / 'jobs' / f'{k}.json').write_text(json.dumps(j)); print(k, len(j['poses']))
